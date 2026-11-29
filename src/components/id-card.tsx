"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { identity } from "@/lib/identity";
import { type Profile } from "@/lib/types";
import { getMemberDesignations } from "@/lib/teams";
import { Avatar } from "@/components/ui";
import { UnitOfficialSeal } from "@/components/unit-seal";
import { shareViaWhatsApp, copyBroadcastText } from "@/lib/whatsapp";
import { downloadIdCardPng } from "@/lib/id-card-export";
import { useI18n } from "@/lib/i18n";
import {
  Check,
  Copy,
  Download,
  MessageCircle,
  Printer,
} from "lucide-react";

interface IdCardProps {
  member: Profile;
  memberCode?: string;
  onClose?: () => void;
}

function buildMemberQrPayload(member: Profile, memberCode: string, designation: string) {
  const isGuest = member.role === "guest";
  const isOverdue = !isGuest && (member.status === "inactive" || (member.unpaidMonths || 0) >= 6);
  const payload = [
    "BSS MEMBER CREDENTIAL",
    `${member.fullName}`,
    `ID: ${memberCode}`,
    `Role: ${member.role.toUpperCase()}`,
    `${designation}`,
    `Reg: ${identity.registrationNo}`,
    `Unit: ${identity.city}`,
    "Validity: Active (Session 2026-27)",
    isOverdue ? "Standing: Dues Pending" : isGuest ? "Standing: Visitor Preview" : "Standing: Verified",
    `${identity.unitContact}`,
  ]
    .filter(Boolean)
    .join("\n");
  return payload;
}

function VerificationQR({ payload, serial }: { payload: string; serial: string }) {
  const { t } = useI18n();
  const [svgMarkup, setSvgMarkup] = useState<string>("");

  useEffect(() => {
    let active = true;
    QRCode.toString(
      payload,
      {
        type: "svg",
        margin: 0,
        errorCorrectionLevel: "M",
        color: {
          dark: "#11170d",
          light: "#ffffff00",
        },
      },
      (err, svg) => {
        if (!err && svg && active) setSvgMarkup(svg);
      }
    );
    return () => {
      active = false;
    };
  }, [payload]);

  return (
    <div className="id-slip-qr-col">
      <div className="id-slip-qr-frame">
        {svgMarkup ? (
          <div className="branded-qr-svg" dangerouslySetInnerHTML={{ __html: svgMarkup }} />
        ) : (
          <div className="branded-qr-loading" />
        )}
      </div>
      <span className="id-slip-qr-serial mono">{serial}</span>
      <span className="id-slip-qr-note mono">{t("SCAN TO VERIFY")}</span>
    </div>
  );
}

export function VirtualIdCard({ member, memberCode = "JPG-001" }: IdCardProps) {
  const [side, setSide] = useState<"front" | "back">("front");
  const [copied, setCopied] = useState(false);
  const [savingPng, setSavingPng] = useState(false);
  const { locale, t, num, money, fmtDate, roleName } = useI18n();

  const designations = getMemberDesignations(member.fullName);
  const joinDate = new Date(member.createdAt);
  const validThrough = t("March 2027");
  const designationText = locale === "bn" ? designations.primaryTitleBn : designations.primaryTitleEn;
  const isGuest = member.role === "guest";
  const unpaid = member.unpaidMonths || 0;
  const isOverdue = !isGuest && (member.status === "inactive" || unpaid >= 6);
  const hasArrears = !isGuest && !isOverdue && unpaid > 0;

  const standing = isGuest
    ? { label: t("VISITOR PREVIEW"), stampClass: "stamp-verified stamp-visitor", overdueFlag: false }
    : isOverdue
    ? { label: t("DUES PENDING"), stampClass: "stamp-verified stamp-needed", overdueFlag: true }
    : hasArrears
    ? { label: t("{count} MO DUE", { count: num(unpaid) }), stampClass: "stamp-verified stamp-needed", overdueFlag: true }
    : { label: t("VERIFIED"), stampClass: "stamp-verified", overdueFlag: false };

  const qrPayload = buildMemberQrPayload(member, memberCode, designationText);
  const qrSerial = `${identity.receiptPrefix}-${memberCode}`;

  const getShareText = () =>
    t("🪪 *LIGHT OF SCIENCE — OFFICIAL MEMBER CREDENTIAL*\nBreakthrough Science Society · Jalpaiguri Unit\n\n👤 *Member:* {name}\n🆔 *ID Code:* {code}\n🎖️ *Role:* {role}\n⭐ *Designation:* {designation}\n🏛️ *Reg No:* {registration}\n✊ *Motto:* {motto}\n📍 *Unit:* {city}, {state}", {
      name: member.fullName,
      code: memberCode,
      role: locale === "bn" ? roleName(member.role) : member.role.toUpperCase(),
      designation: designationText,
      registration: identity.registrationNo,
      motto: identity.bengaliMotto,
      city: t(identity.city),
      state: t(identity.state),
    });

  const handleSavePng = async () => {
    if (savingPng) return;
    setSavingPng(true);
    try {
      await downloadIdCardPng({
        memberName: member.fullName,
        memberCode,
        roleLabel: locale === "bn" ? roleName(member.role) : member.role,
        designationText,
        teams: designations.teams.map((team) => t(team)),
        statusText: standing.label,
        isOverdue: standing.overdueFlag,
        joinedText: fmtDate(joinDate, { month: "short", year: "numeric" }),
        validThroughText: validThrough,
        unitTitle: `${t(identity.name)} · ${t(identity.city)}`,
        orgTitle: t(identity.organisation),
        regNo: identity.registrationNo.split(" ")[0],
        cityState: `${t(identity.city)}, ${t(identity.state)}`,
        headquarters: t(identity.headquarters),
        bengaliMark: identity.bengali,
        bengaliMotto: identity.bengaliMotto,
        signatoryName: t("Pritam Sarkar"),
        signatoryTitle: t("Secretary · Signatory"),
        qrPayload,
        filePrefix: identity.filePrefix,
      });
    } finally {
      setSavingPng(false);
    }
  };

  const handleCopy = async () => {
    const success = await copyBroadcastText(getShareText());
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  return (
    <div className="id-card-modal-content id-slip-modal">
      <div className="id-slip-tabs" role="tablist" aria-label={t("Credential card sides")}>
        <button
          type="button"
          role="tab"
          aria-selected={side === "front"}
          className={`id-slip-tab ${side === "front" ? "is-active" : ""}`}
          onClick={() => setSide("front")}
        >
          {t("Member Front")}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={side === "back"}
          className={`id-slip-tab ${side === "back" ? "is-active" : ""}`}
          onClick={() => setSide("back")}
        >
          {t("QR & Verification Back")}
        </button>
      </div>

      <div className={`id-slip-deck show-${side}`}>
        {/* ===================== FRONT CREDENTIAL SLIP ===================== */}
        <article className="id-slip-card id-slip-front">
          <header className="id-slip-head">
            <div className="id-slip-brand">
              <img src="/images/bss-logo.svg" alt={t("BSS Logo")} className="id-card-logo" />
              <div>
                <p className="id-slip-org">{t(identity.organisation)}</p>
                <h3 className="id-slip-unit">{t(identity.name)} · {t(identity.city)}</h3>
              </div>
            </div>
            <div className="id-slip-reg-block">
              <span className="id-slip-kicker mono">{t("MEMBER CREDENTIAL")}</span>
              <span className="id-slip-reg mono">{t("REG {number}", { number: identity.registrationNo.split(" ")[0] })}</span>
            </div>
          </header>

          <div className="id-slip-body">
            <div className="id-slip-avatar-col">
              <Avatar person={member} size="large" />
            </div>

            <div className="id-slip-identity">
              <div className="id-slip-toprow">
                <div className="id-slip-code-group">
                  <span className="id-slip-code mono">{memberCode}</span>
                  <span className="id-slip-role">{locale === "bn" ? roleName(member.role) : roleName(member.role)}</span>
                </div>
                <span className={standing.stampClass}>{standing.label}</span>
              </div>

              <h4 className="id-slip-name">{member.fullName}</h4>
              <p className="id-slip-designation">{designationText}</p>

              {designations.teams.length > 0 && (
                <p className="id-slip-teams">
                  {designations.teams.map((team) => t(team)).join(" · ")}
                </p>
              )}
            </div>
          </div>

          <dl className="id-slip-ledger-footer">
            <div>
              <dt>{t("ENROLLED")}</dt>
              <dd>{fmtDate(joinDate, { month: "short", year: "numeric" })}</dd>
            </div>
            <div>
              <dt>{member.phone ? t("PHONE") : t("UNIT JURISDICTION")}</dt>
              <dd className={member.phone ? "mono" : ""}>
                {member.phone ? `+91 ${member.phone}` : `${t(identity.city)}, ${t(identity.state)}`}
              </dd>
            </div>
            <div>
              <dt>{t("VALIDITY")}</dt>
              <dd>{validThrough}</dd>
            </div>
          </dl>
        </article>

        {/* ===================== BACK VERIFICATION SLIP ===================== */}
        <article className="id-slip-card id-slip-back">
          <header className="id-slip-back-head">
            <span className="id-slip-kicker mono">{t("OFFICIAL VERIFICATION & SEAL")}</span>
            <span className="id-slip-reg mono">{qrSerial}</span>
          </header>

          <div className="id-slip-back-grid">
            <VerificationQR payload={qrPayload} serial={qrSerial} />

            <div className="id-slip-back-meta">
              <div className="id-slip-motto">
                <p className="id-slip-motto-bn">&ldquo;{identity.bengaliMotto}&rdquo;</p>
                {locale !== "bn" && <p className="id-slip-motto-en">&ldquo;{t(identity.motto)}&rdquo;</p>}
              </div>

              <dl className="id-slip-kv">
                <div>
                  <dt>{t("HQ")}</dt>
                  <dd>{t(identity.headquarters)}</dd>
                </div>
                {!isGuest && (
                  <div>
                    <dt>{t("Pledge")}</dt>
                    <dd>{t("{amount}/mo", { amount: money(member.monthlyPledge) })}</dd>
                  </div>
                )}
                <div>
                  <dt>{t("Standing")}</dt>
                  <dd>{standing.label}</dd>
                </div>
                <div>
                  <dt>{t("Valid")}</dt>
                  <dd>{t("Through {validThrough}", { validThrough })}</dd>
                </div>
              </dl>

              <div className="id-slip-sign-row">
                <div className="id-slip-seal">
                  <UnitOfficialSeal size={46} />
                </div>
                <div className="id-slip-signatory">
                  <strong>{t("Pritam Sarkar")}</strong>
                  <small>{t("Secretary · Signatory")}</small>
                </div>
              </div>
            </div>
          </div>

          <footer className="id-slip-back-notice">
            {t("This card certifies membership of {name}, {organisation} (WB Reg. {registrationNo}). If found, return to unit office or email {unitContact}.", {
              name: t(identity.name),
              organisation: t(identity.organisation),
              registrationNo: identity.registrationNo,
              unitContact: identity.unitContact,
            })}
          </footer>
        </article>
      </div>

      <div className="id-slip-actions">
        <button
          type="button"
          className="button button-secondary"
          onClick={() => void handleSavePng()}
          disabled={savingPng}
        >
          <Download size={14} />
          <span>{savingPng ? t("Saving PNG...") : t("Save PNG")}</span>
        </button>
        <button
          type="button"
          className="button button-secondary button-whatsapp"
          onClick={() => shareViaWhatsApp(getShareText())}
        >
          <MessageCircle size={14} />
          <span>{t("Share")}</span>
        </button>
        <button type="button" className="button button-secondary" onClick={() => void handleCopy()}>
          {copied ? <Check size={14} /> : <Copy size={14} />}
          <span>{copied ? t("Copied!") : t("Copy")}</span>
        </button>
        <button type="button" className="button button-primary" onClick={() => window.print()}>
          <Printer size={14} />
          <span>{t("Print")}</span>
        </button>
      </div>
    </div>
  );
}
