import type { Circular, Procurement, Profile } from "@/lib/types";

/**
 * Builds deterministic member credential codes (`JPG-001`, `JPG-002`, ...) from the canonical unit roster
 * so filtering, searching, or paginating never renumbers a member.
 */
export function buildMemberCodeMap(profiles: Profile[]): Map<string, string> {
  const map = new Map<string, string>();
  profiles.forEach((p, idx) => {
    map.set(p.id, `JPG-${String(idx + 1).padStart(3, "0")}`);
  });
  return map;
}

/**
 * Builds deterministic requisition voucher codes (`REQ-26-01`, `REQ-26-02`, ...) ordered chronologically
 * so items keep their serial code across status columns, event filters, and search queries.
 */
export function buildProcurementCodeMap(procurements: Procurement[]): Map<string, string> {
  const ordered = [...procurements].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime() || a.id.localeCompare(b.id)
  );
  const map = new Map<string, string>();
  ordered.forEach((item, idx) => {
    const yy = String(new Date(item.createdAt).getFullYear()).slice(-2) || "26";
    map.set(item.id, `REQ-${yy}-${String(idx + 1).padStart(2, "0")}`);
  });
  return map;
}

/**
 * Builds deterministic circular reference codes (`LOS/JPG/2026/01`, ...) per calendar year
 * so switching between "All notices" and "Pinned" or searching does not shift circular numbers.
 */
export function buildCircularCodeMap(circulars: Circular[]): Map<string, string> {
  const ordered = [...circulars].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime() || a.id.localeCompare(b.id)
  );
  const perYearCount = new Map<number, number>();
  const map = new Map<string, string>();
  ordered.forEach((notice) => {
    const year = new Date(notice.createdAt).getFullYear() || 2026;
    const seq = (perYearCount.get(year) || 0) + 1;
    perYearCount.set(year, seq);
    map.set(notice.id, `LOS/JPG/${year}/${String(seq).padStart(2, "0")}`);
  });
  return map;
}
