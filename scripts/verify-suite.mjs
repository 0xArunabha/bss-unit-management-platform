#!/usr/bin/env node
/**
 * Light of Science (BSS Jalpaiguri Unit) — Behavioral & Security Verification Suite
 *
 * Executes domain modules and Next.js route handlers directly against an in-memory
 * workspace (isolated from DATABASE_URL), plus an optional live HTTP pass when
 * TEST_BASE_URL is set (e.g. TEST_BASE_URL=http://localhost:3000 npm test).
 */

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { statSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// Ensure in-process tests run strictly against the isolated in-memory workspace
// even if PostgreSQL env vars exist in the shell.
delete process.env.DATABASE_URL;
delete process.env.POSTGRES_URL;
delete process.env.STORAGE_URL;
delete process.env.BETTER_AUTH_SECRET;
delete process.env.BETTER_AUTH_URL;
process.env.NODE_ENV = "test";

const ROOT_DIR = process.cwd();
const SRC_DIR = path.resolve(ROOT_DIR, "src") + path.sep;
const isFile = (p) => {
  try {
    return statSync(p).isFile();
  } catch {
    return false;
  }
};

registerHooks({
  resolve(specifier, context, nextResolve) {
    let base = null;
    if (specifier.startsWith("@/")) {
      base = path.resolve(ROOT_DIR, "src", specifier.slice(2));
    } else if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      context.parentURL?.startsWith("file:")
    ) {
      const parentPath = fileURLToPath(context.parentURL);
      if (parentPath.startsWith(SRC_DIR)) {
        base = path.resolve(path.dirname(parentPath), specifier);
      }
    }
    if (base) {
      for (const ext of [".ts", ".tsx", "/index.ts", "/index.tsx", ""]) {
        if (isFile(base + ext)) {
          return nextResolve(pathToFileURL(base + ext).href, context);
        }
      }
    }
    if ((specifier === "next/server" || specifier === "next/headers") && !specifier.endsWith(".js")) {
      return nextResolve(`${specifier}.js`, context);
    }
    return nextResolve(specifier, context);
  },
});

const { NextRequest } = await import("next/server.js");
const { GET: workspaceGET, POST: workspacePOST } = await import("@/app/api/workspace/route");
const { GET: healthGET } = await import("@/app/api/health/route");
const {
  SESSION_COOKIE_NAME,
  createSession,
  verifySession,
  destroySession,
} = await import("@/lib/session");
const {
  generateClaimCode,
  hashClaimCode,
  normalizeCode,
  checkClaimRateLimit,
} = await import("@/lib/claim-codes");
const { REAL_MEMBERS, DEMO_ADMIN_ID } = await import("@/lib/demo-data");
const uid = (group, n) => `${group}0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const { sendDonationSms } = await import("@/lib/sms");
const { translateServerMessage } = await import("@/lib/i18n-server-messages");

let passed = 0;
let failed = 0;

async function runTest(name, fn) {
  process.stdout.write(`  - ${name} ... `);
  try {
    await fn();
    passed++;
    console.log("PASSED");
  } catch (err) {
    failed++;
    console.log("FAILED");
    console.error(`    ${err instanceof Error ? err.stack || err.message : String(err)}`);
  }
}

function makeWorkspacePost(body, token) {
  const headers = { "content-type": "application/json" };
  if (token) headers.cookie = `${SESSION_COOKIE_NAME}=${token}`;
  return new NextRequest("http://localhost:3000/api/workspace", {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

function makeWorkspaceGet(token) {
  const headers = token ? { cookie: `${SESSION_COOKIE_NAME}=${token}` } : {};
  return new NextRequest("http://localhost:3000/api/workspace", {
    method: "GET",
    headers,
  });
}

function setCookieHeader(res) {
  if (typeof res.headers.getSetCookie === "function") {
    return res.headers.getSetCookie().join("\n");
  }
  return res.headers.get("set-cookie") || "";
}

console.log("\nLight of Science — Verification Suite\n");

await runTest("Session lifecycle validates 64-hex tokens, rejects tampering, and revokes on destroy", async () => {
  const userId = uid(1, 7);
  const token = await createSession(userId);
  assert.match(token, /^[0-9a-f]{64}$/);
  assert.equal(await verifySession(token), userId);

  assert.equal(await verifySession(userId), null);
  assert.equal(await verifySession("not-a-valid-token"), null);
  assert.equal(await verifySession("0".repeat(64)), null);
  assert.equal(await verifySession(null), null);

  await destroySession(token);
  assert.equal(await verifySession(token), null);
});

await runTest("Authenticated POST actions preserve existing session without minting new tokens", async () => {
  const adminToken = await createSession(DEMO_ADMIN_ID);

  const res1 = await workspacePOST(
    makeWorkspacePost({ action: "checkMemberDues", memberId: uid(1, 2) }, adminToken)
  );
  assert.equal(res1.status, 200);
  assert.equal(
    setCookieHeader(res1).includes(`${SESSION_COOKIE_NAME}=`),
    false,
    "POST checkMemberDues must not mint a replacement session cookie"
  );
  assert.equal(await verifySession(adminToken), DEMO_ADMIN_ID);

  const res2 = await workspacePOST(
    makeWorkspacePost(
      { action: "addDonation", donorName: "Session Reuse Patron", amount: 250, paymentMode: "upi" },
      adminToken
    )
  );
  assert.equal(res2.status, 200);
  assert.equal(
    setCookieHeader(res2).includes(`${SESSION_COOKIE_NAME}=`),
    false,
    "POST addDonation must not mint a new session cookie on every action"
  );
  assert.equal(await verifySession(adminToken), DEMO_ADMIN_ID);

  const logoutRes = await workspacePOST(makeWorkspacePost({ action: "logout" }, adminToken));
  assert.equal(logoutRes.status, 200);
  assert.equal(await verifySession(adminToken), null, "logout must revoke the session token");
});

await runTest("Unauthenticated requests cannot mint donation receipts or invoke legacy login/switchUser", async () => {
  const donateRes = await workspacePOST(
    makeWorkspacePost({ action: "addDonation", donorName: "Unauth Guest", amount: 500, paymentMode: "upi" })
  );
  assert.equal(donateRes.status, 401);
  const donateJson = await donateRes.json();
  assert.equal(donateJson.receiptId, undefined);
  assert.equal(donateJson.receiptNo, undefined);

  for (const legacyAction of ["login", "switchUser", "collectDues", "checkMemberDues"]) {
    const res = await workspacePOST(makeWorkspacePost({ action: legacyAction, userId: DEMO_ADMIN_ID }));
    assert.equal(res.status, 401, `${legacyAction} must fail unauthenticated with 401`);
  }
});

await runTest("Regular member role cannot record donations or inspect peer dues", async () => {
  const memberId = uid(1, 16);
  const memberToken = await createSession(memberId);

  const donateRes = await workspacePOST(
    makeWorkspacePost(
      { action: "addDonation", donorName: "Unauthorized Member Attempt", amount: 150, paymentMode: "cash" },
      memberToken
    )
  );
  assert.equal(donateRes.status, 400);
  const donateJson = await donateRes.json();
  assert.match(donateJson.error, /collector/i);

  const snoopRes = await workspacePOST(
    makeWorkspacePost({ action: "checkMemberDues", memberId: DEMO_ADMIN_ID }, memberToken)
  );
  assert.equal(snoopRes.status, 400);
  assert.match((await snoopRes.json()).error, /own dues/i);

  const getRes = await workspaceGET(makeWorkspaceGet(memberToken));
  assert.equal(getRes.status, 200);
  const wsData = await getRes.json();
  assert.equal(wsData.currentUserRole, "member");
  assert.deepEqual(wsData.donations, []);
  assert.deepEqual(wsData.procurements, []);
  assert.ok(wsData.dues.every((d) => d.memberId === memberId));

  await destroySession(memberToken);
});

await runTest("Authorized unit collectors can record donations and issue official receipts", async () => {
  const volunteerToken = await createSession(uid(1, 2));
  const res = await workspacePOST(
    makeWorkspacePost(
      {
        action: "addDonation",
        donorName: "Jalpaiguri High School Patron",
        amount: 1250,
        paymentMode: "bank_transfer",
        transactionRef: "UTR-2026-0091",
      },
      volunteerToken
    )
  );
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.ok(json.receiptId);
  assert.ok(String(json.receiptNo).startsWith("LOS-JPG-"));

  const adminToken = await createSession(DEMO_ADMIN_ID);
  const adminWs = await (await workspaceGET(makeWorkspaceGet(adminToken))).json();
  const recorded = adminWs.donations.find((d) => d.id === json.receiptId);
  assert.ok(recorded);
  assert.equal(recorded.receivedBy, uid(1, 2));
  assert.equal(recorded.amount, 1250);

  await destroySession(volunteerToken);
  await destroySession(adminToken);
});

await runTest("Guest GET /api/workspace hides sensitive registers and member directory", async () => {
  const res = await workspaceGET(makeWorkspaceGet());
  assert.equal(res.status, 200);
  const ws = await res.json();
  assert.equal(ws.currentUserRole, "guest");
  assert.equal(ws.currentUserId, "");
  assert.deepEqual(ws.profiles, []);
  assert.deepEqual(ws.dues, []);
  assert.deepEqual(ws.donations, []);
  assert.deepEqual(ws.procurements, []);
  assert.deepEqual(ws.activities, []);
  assert.equal(ws.openingBalance, 0);
  assert.ok(Array.isArray(ws.events) && ws.events.length > 0);
});

await runTest("Dues collection enforces ₹20 minimum, allocates multi-month lumps, and deduplicates retries", async () => {
  const adminToken = await createSession(DEMO_ADMIN_ID);
  const targetId = uid(1, 16);

  const underMin = await workspacePOST(
    makeWorkspacePost(
      { action: "collectDues", memberId: targetId, amount: 15, monthlyAmount: 20, month: 6, year: 2028 },
      adminToken
    )
  );
  assert.equal(underMin.status, 400);
  assert.match((await underMin.json()).error, /₹20/);

  const key = `test-dues-${Date.now()}`;
  const validRes = await workspacePOST(
    makeWorkspacePost(
      {
        action: "collectDues",
        memberId: targetId,
        amount: 100,
        monthlyAmount: 20,
        month: 1,
        year: 2029,
        paymentMode: "upi",
        idempotencyKey: key,
      },
      adminToken
    )
  );
  assert.equal(validRes.status, 200);
  const firstJson = await validRes.json();
  assert.equal(
    firstJson.data.dues.filter((d) => d.memberId === targetId && d.year === 2029).length,
    5
  );

  const retryRes = await workspacePOST(
    makeWorkspacePost(
      {
        action: "collectDues",
        memberId: targetId,
        amount: 100,
        monthlyAmount: 20,
        month: 1,
        year: 2029,
        paymentMode: "upi",
        idempotencyKey: key,
      },
      adminToken
    )
  );
  assert.equal(retryRes.status, 200);
  const retryJson = await retryRes.json();
  assert.match(retryJson.message, /idempotent/i);
  assert.equal(
    retryJson.data.dues.filter((d) => d.memberId === targetId && d.year === 2029).length,
    5
  );

  await destroySession(adminToken);
});

await runTest("Procurement enforces peer anti-collusion between buyer and verifier", async () => {
  const organizerToken = await createSession(uid(1, 6));
  const volunteerToken = await createSession(uid(1, 2));

  const addRes = await workspacePOST(
    makeWorkspacePost(
      {
        action: "addProcurement",
        eventId: uid(2, 1),
        itemName: "Verify Suite Test Banner",
        quantity: "1",
        estimatedCost: 400,
      },
      organizerToken
    )
  );
  assert.equal(addRes.status, 200);
  const item = (await addRes.json()).data.procurements.find(
    (p) => p.itemName === "Verify Suite Test Banner"
  );
  assert.ok(item);

  const buyRes = await workspacePOST(
    makeWorkspacePost({ action: "purchase", id: item.id, actualCost: 425 }, organizerToken)
  );
  assert.equal(buyRes.status, 200);

  const selfVerify = await workspacePOST(
    makeWorkspacePost({ action: "verify", id: item.id }, organizerToken)
  );
  assert.equal(selfVerify.status, 400);
  assert.match((await selfVerify.json()).error, /different volunteer/i);

  const peerVerify = await workspacePOST(
    makeWorkspacePost({ action: "verify", id: item.id }, volunteerToken)
  );
  assert.equal(peerVerify.status, 200);
  const verifiedItem = (await peerVerify.json()).data.procurements.find((p) => p.id === item.id);
  assert.equal(verifiedItem.status, "verified");
  assert.equal(verifiedItem.verifiedBy, uid(1, 2));

  await destroySession(organizerToken);
  await destroySession(volunteerToken);
});

await runTest("Claim codes normalize, enforce single-use replay protection, and rate limit probes", async () => {
  const { code, hash } = generateClaimCode();
  assert.match(code, /^[23456789A-HJ-NP-Z]{4}-[23456789A-HJ-NP-Z]{4}$/);
  assert.equal(normalizeCode(code.toLowerCase()), code.replace("-", ""));
  assert.equal(hashClaimCode(code), hash);
  assert.equal(hashClaimCode(`  ${code.toLowerCase().replace("-", "")}  `), hash);

  const adminToken = await createSession(DEMO_ADMIN_ID);
  const targetId = uid(1, 18);
  const issueRes = await workspacePOST(
    makeWorkspacePost({ action: "issueClaimCode", memberId: targetId }, adminToken)
  );
  assert.equal(issueRes.status, 200);
  const { claimCode } = await issueRes.json();
  assert.ok(claimCode);

  const claim1 = await workspacePOST(makeWorkspacePost({ action: "claimInviteCode", code: claimCode }));
  assert.equal(claim1.status, 200);
  const claimCookies = setCookieHeader(claim1);
  assert.ok(claimCookies.includes(`${SESSION_COOKIE_NAME}=`), "demo claimInviteCode sets preview session cookie");

  const claim2 = await workspacePOST(makeWorkspacePost({ action: "claimInviteCode", code: claimCode }));
  assert.equal(claim2.status, 400);
  assert.match((await claim2.json()).error, /already been claimed|Invalid/i);

  const rlKey = `test-rate-${Date.now()}`;
  for (let i = 0; i < 5; i++) assert.equal(checkClaimRateLimit(rlKey).allowed, true);
  assert.equal(checkClaimRateLimit(rlKey).allowed, false);

  await destroySession(adminToken);
});

await runTest("SMS normalization handles Indian prefixes and Bengali server translator renders templates", async () => {
  await assert.rejects(
    () => sendDonationSms({ donorName: "Donor", donorPhone: "123", amount: 100, receiptNo: "LOS-JPG-1", receiptUrl: "https://example.org" }),
    /10-digit Indian mobile number/
  );

  const sim = await sendDonationSms({
    donorName: "Test Patron",
    donorPhone: "+91 98320 12345",
    amount: 500,
    receiptNo: "LOS-JPG-TEST",
    receiptId: uid(4, 99),
    origin: "https://example.org",
  });
  assert.equal(sim.simulated, true);
  assert.equal(sim.provider, "simulation");
  assert.equal(sim.phone, "+91 9832012345");

  const bnDenied = translateServerMessage("Only signed-in unit collectors can record donations and issue receipts.");
  assert.ok(bnDenied && bnDenied.includes("রসিদ"));
  const bnDues = translateServerMessage("₹100 recorded across 5 months.");
  assert.ok(bnDues && bnDues.includes("১০০") && bnDues.includes("৫"));
});

await runTest("Privacy & configuration wording: no personal +91 numbers or stale Supabase copy", async () => {
  for (const member of REAL_MEMBERS) {
    assert.equal(/\+91/.test(member.fullName), false, `Member display name must not embed phone numbers: ${member.id}`);
    if (member.id !== DEMO_ADMIN_ID) {
      assert.equal(member.phone, null, `Seeded member ${member.id} must not carry a personal phone number`);
    }
  }

  const healthJson = await (await healthGET()).json();
  assert.equal(healthJson.mode, "preview");
  assert.equal(/supabase/i.test(healthJson.message), false, "/api/health must not mention Supabase");

  const previewJson = await (
    await workspacePOST(makeWorkspacePost({ action: "checkMemberDues", memberId: DEMO_ADMIN_ID }, await createSession(DEMO_ADMIN_ID)))
  ).json();
  assert.equal(/supabase/i.test(previewJson.message), false, "Preview API response must not mention Supabase");
  assert.match(previewJson.message, /PostgreSQL/);
});

await runTest("Production runtime fails closed without database or auth secrets", async () => {
  const runProdProbe = (extraEnv, body) => {
    const code = `
      import { registerHooks } from 'node:module';
      import { statSync } from 'node:fs';
      import { fileURLToPath, pathToFileURL } from 'node:url';
      import path from 'node:path';
      import assert from 'node:assert/strict';

      const ROOT = process.cwd();
      const SRC = path.resolve(ROOT, 'src') + path.sep;
      const isFile = (p) => { try { return statSync(p).isFile(); } catch { return false; } };
      registerHooks({
        resolve(specifier, context, nextResolve) {
          let base = null;
          if (specifier.startsWith('@/')) base = path.resolve(ROOT, 'src', specifier.slice(2));
          else if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL?.startsWith('file:') && fileURLToPath(context.parentURL).startsWith(SRC)) {
            base = path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier);
          }
          if (base) {
            for (const ext of ['.ts', '.tsx', '/index.ts', '/index.tsx', '']) {
              if (isFile(base + ext)) return nextResolve(pathToFileURL(base + ext).href, context);
            }
          }
          if ((specifier === 'next/server' || specifier === 'next/headers') && !specifier.endsWith('.js')) return nextResolve(specifier + '.js', context);
          return nextResolve(specifier, context);
        }
      });
      ${body}
    `;
    const res = spawnSync(process.execPath, ["--input-type=module", "-e", code], {
      cwd: ROOT_DIR,
      env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, NODE_ENV: "production", ...extraEnv },
      encoding: "utf8",
    });
    assert.equal(res.status, 0, res.stderr || res.stdout);
  };

  runProdProbe({}, `
    const health = await import('@/app/api/health/route');
    assert.equal((await health.GET()).status, 503);
    await assert.rejects(() => import('@/lib/auth'), /BETTER_AUTH_SECRET/);
  `);

  runProdProbe(
    { BETTER_AUTH_SECRET: "test-secret-for-prod-no-db-check-32chars", BETTER_AUTH_URL: "https://example.org" },
    `
      const { NextRequest } = await import('next/server.js');
      const workspace = await import('@/app/api/workspace/route');
      assert.equal((await workspace.GET(new NextRequest('http://localhost/api/workspace'))).status, 503);
      assert.equal((await workspace.POST(new NextRequest('http://localhost/api/workspace', { method: 'POST', body: '{}' }))).status, 503);
    `
  );
});

const liveBase = process.env.TEST_BASE_URL?.trim();
if (liveBase) {
  await runTest(`Live HTTP (${liveBase}): health, guest projection, and unauthenticated addDonation reject cleanly`, async () => {
    const h = await fetch(`${liveBase}/api/health`);
    assert.equal(h.status, 200);
    const hJson = await h.json();
    assert.equal(hJson.ok, true);
    assert.equal(/supabase/i.test(String(hJson.message || "")), false);

    const g = await fetch(`${liveBase}/api/workspace`);
    assert.equal(g.status, 200);
    const ws = await g.json();
    assert.equal(ws.currentUserRole, "guest");
    assert.deepEqual(ws.donations, []);
    assert.deepEqual(ws.profiles, []);

    const p = await fetch(`${liveBase}/api/workspace`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "addDonation", donorName: "Live Unauth Probe", amount: 500 }),
    });
    assert.equal(p.status, 401);
  });
}

console.log(`\nResult: ${passed}/${passed + failed} checks passed.\n`);
process.exitCode = failed > 0 ? 1 : 0;
