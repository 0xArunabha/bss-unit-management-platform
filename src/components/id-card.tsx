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
  CalendarDays,
  Check,
  CircleAlert,
  Copy,
  Download,
  MapPin,
  MessageCircle,
  Phone,
  Printer,
  RefreshCw,
  ShieldCheck,
  User,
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

function deterministicBarcodeWidths(code: string): number[] {
  const seed = [...code].reduce((acc, ch, i) => acc + ch.charCodeAt(0) * (i + 3), 17);
  return Array.from({ length: 22 }, (_, i) => ((seed + i * 7 + (i % 3) * 5) % 4) + 1);
}

/* Tiny SVG guilloche pattern for security background */
function GuillochePattern() {
  return (
    <svg
      className="id-card-guilloche"
      viewBox="0 0 440 270"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <pattern id="guilloche-dots" x="0" y="0" width="18" height="18" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r="0.6" fill="currentColor" opacity="0.08" />
        </pattern>
        <linearGradient id="card-accent-gradient" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1b4332" stopOpacity="0.06" />
          <stop offset="50%" stopColor="#4d6632" stopOpacity="0.04" />
          <stop offset="100%" stopColor="#1b4332" stopOpacity="0.06" />
        </linearGradient>
      </defs>
      <rect width="440" height="270" fill="url(#guilloche-dots)" />
      <rect width="440" height="270" fill="url(#card-accent-gradient)" />
      {[120, 145, 170, 195, 220].map((r, i) => (
        <circle key={i} cx="420" cy="-20" r={r} stroke="currentColor" strokeWidth="0.5" opacity={0.04 + i * 0.01} />
      ))}
      {[80, 105, 130, 155].map((r, i) => (
        <circle key={`bl${i}`} cx="20" cy="290" r={r} stroke="currentColor" strokeWidth="0.5" opacity={0.03 + i * 0.01} />
      ))}
    </svg>
  );
}

/* Large branded QR with Bengali mark overlaid in center */
function BrandedQR({
  payload,
  memberCode,
}: {
  payload: string;
  memberCode: string;
}) {
  const { t } = useI18n();
  const [svgMarkup, setSvgMarkup] = useState<string>("");

  useEffect(() => {
    let active = true;
    QRCode.toString(
      payload,
      {
        type: "svg",
        margin: 0,
        errorCorrectionLevel: "H", // High — allows center mark overlay
        color: {
          dark: "#11170d",
          light: "#ffffff00",
        },
      },
      (err, svg) => {
        if (!err && svg && active) {
          setSvgMarkup(svg);
        }
      }
    );
    return () => { active = false; };
  }, [payload]);

  return (
    <div className="branded-qr-wrap">
      <div className="branded-qr-frame">
        {svgMarkup ? (
          <div
            className="branded-qr-svg"
            dangerouslySetInnerHTML={{ __html: svgMarkup }}
          />
        ) : (
          <div className="branded-qr-loading" />
        )}
        {/* Bengali mark overlay — sits in the center "quiet zone" */}
        <div className="branded-qr-center-mark" aria-hidden="true">
          <span>{identity.bengali}</span>
        </div>
      </div>
      <div className="branded-qr-caption">
        <span className="branded-qr-scan-label mono">{t("SCAN TO VERIFY")}</span>
        <span className="branded-qr-id mono">{identity.receiptPrefix}-{memberCode}</span>
      </div>
    </div>
  );
}

export function VirtualIdCard({ member, memberCode = "JPG-001" }: IdCardProps) {
  const [flipped, setFlipped] = useState(false);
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
    ? { label: t("VISITOR PREVIEW"), tone: "neutral" as const, Icon: User }
    : isOverdue
    ? { label: t("DUES PENDING"), tone: "orange" as const, Icon: CircleAlert }
    : hasArrears
    ? { label: t("{count} MO DUE", { count: num(unpaid) }), tone: "yellow" as const, Icon: CircleAlert }
    : { label: t("VERIFIED"), tone: "green" as const, Icon: ShieldCheck };

  const qrPayload = buildMemberQrPayload(member, memberCode, designationText);
  const barcodeBars = deterministicBarcodeWidths(memberCode);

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

  const handleShare = () => {
    shareViaWhatsApp(getShareText());
  };

  const handleCopy = async () => {
    const success = await copyBroadcastText(getShareText());
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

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
        isOverdue,
        joinedText: t("Joined {date}", { date: fmtDate(joinDate, { month: "short", year: "numeric" }) }),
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

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="id-card-modal-content">
      <div className="id-card-perspective-wrapper">
        <div className={`id-card-container ${flipped ? "id-card-is-flipped" : ""}`}>

          {/* ===================== FRONT SIDE ===================== */}
          <article
            className="id-card-face id-card-front print-tech-slip"
            aria-hidden={flipped}
            inert={flipped || undefined}
          >
            <GuillochePattern />
            <span className="print-mark print-mark-tl" />
            <span className="print-mark print-mark-tr" />
            <span className="print-mark print-mark-bl" />
            <span className="print-mark print-mark-br" />
            <span className="id-card-watermark" aria-hidden="true">{identity.bengali}</span>

            <div className="id-card-accent-stripe" />
            <div className="id-card-lanyard-slot" />

            {/* Header */}
            <header className="id-card-header">
              <div className="id-card-brand">
                <img src="/images/bss-logo.svg" alt={t("BSS Logo")} className="id-card-logo" />
                <div>
                  <p className="id-card-society-title">{t(identity.organisation)}</p>
                  <h3 className="id-card-unit-title">{t(identity.name)} · {t(identity.city)}</h3>
                </div>
              </div>
              <div className="id-card-header-right">
                <span className="id-card-credential-label">{t("MEMBER CREDENTIAL")}</span>
                <span className="id-card-reg-pill mono">{t("REG {number}", { number: identity.registrationNo.split(" ")[0] })}</span>
              </div>
            </header>

            {/* Card Body */}
            <div className="id-card-body">
              <div className="id-card-photo-column">
                <div className="id-card-avatar-ring">
                  <Avatar person={member} size="large" />
                </div>
                <div className={`id-card-badge-token tone-${standing.tone}`}>
                  <standing.Icon size={11} strokeWidth={2.4} />
                  <span>{standing.label}</span>
                </div>
              </div>

              <div className="id-card-info">
                <div className="id-card-code-row">
                  <span className="id-card-code mono">{memberCode}</span>
                  <span className={`id-card-role-tag role-${member.role}`}>
                    {locale === "bn" ? roleName(member.role) : member.role.toUpperCase()}
                  </span>
                </div>

                <h4 className="id-card-name">{member.fullName}</h4>
                <p className="id-card-designation">{designationText}</p>

                {designations.teams.length > 0 && (
                  <div className="id-card-team-pills">
                    {designations.teams.slice(0, 3).map((team) => (
                      <span key={team} className="id-card-team-pill">
                        {t(team)}
                      </span>
                    ))}
                    {designations.teams.length > 3 && (
                      <span className="id-card-team-pill">
                        +{num(designations.teams.length - 3)}
                      </span>
                    )}
                  </div>
                )}

                <div className="id-card-meta-grid">
                  {member.phone && (
                    <span><Phone size={10} strokeWidth={2} /> +91 {member.phone}</span>
                  )}
                  <span><CalendarDays size={10} strokeWidth={2} /> {t("Joined {date}", { date: fmtDate(joinDate, { month: "short", year: "numeric" }) })}</span>
                  <span><MapPin size={10} strokeWidth={2} /> {t(identity.city)}, {t(identity.state)}</span>
                </div>
              </div>
            </div>

            {/* Footer */}
            <footer className="id-card-footer">
              <div className="id-card-footer-left">
                <div className="id-card-barcode-sim" aria-hidden="true">
                  {barcodeBars.map((w, i) => (
                    <span key={i} className={`barcode-line w-${w}`} />
                  ))}
                </div>
                <span className="mono id-card-session">{t("SESSION 2026–27 · VALID THROUGH {date}", { date: validThrough.toUpperCase() })}</span>
              </div>
              <button
                type="button"
                className="id-card-flip-prompt"
                onClick={() => setFlipped(true)}
              >
                <RefreshCw size={11} />
                <span>{t("Flip to scan QR")}</span>
              </button>
            </footer>
          </article>

          {/* ===================== BACK SIDE ===================== */}
          <article
            className="id-card-face id-card-back print-tech-slip"
            aria-hidden={!flipped}
            inert={!flipped || undefined}
          >
            <GuillochePattern />
            <span className="print-mark print-mark-tl" />
            <span className="print-mark print-mark-tr" />
            <span className="print-mark print-mark-bl" />
            <span className="print-mark print-mark-br" />
            <div className="id-card-accent-stripe id-card-accent-stripe-back" />
            <div className="id-card-lanyard-slot" />

            {/* Back: QR left + details & seal right */}
            <div className="id-card-back-body">
              <BrandedQR payload={qrPayload} memberCode={memberCode} />

              <div className="id-card-back-right">
                <div className="id-card-back-motto">
                  <p className="id-card-back-motto-bn">&ldquo;{identity.bengaliMotto}&rdquo;</p>
                  {locale !== "bn" && <p className="id-card-back-motto-en">&ldquo;{t(identity.motto)}&rdquo;</p>}
                </div>

                <dl className="id-card-back-details">
                  <div className="id-card-back-row">
                    <dt>{t("HQ")}</dt>
                    <dd>{t(identity.headquarters)}</dd>
                  </div>
                  {!isGuest && (
                    <div className="id-card-back-row">
                      <dt>{t("Pledge")}</dt>
                      <dd>{t("{amount}/mo", { amount: money(member.monthlyPledge) })}</dd>
                    </div>
                  )}
                  <div className="id-card-back-row">
                    <dt>{t("Standing")}</dt>
                    <dd>{standing.label}</dd>
                  </div>
                  <div className="id-card-back-row">
                    <dt>{t("Valid")}</dt>
                    <dd>{t("Through {validThrough}", { validThrough })}</dd>
                  </div>
                </dl>

                <div className="id-card-back-seal-row">
                  <div className="id-card-seal-graphic">
                    <UnitOfficialSeal size={40} />
                  </div>
                  <div className="id-card-signatory">
                    <div className="id-card-sign-line" />
                    <strong>{t("Pritam Sarkar")}</strong>
                    <small>{t("Secretary · Signatory")}</small>
                  </div>
                </div>
              </div>
            </div>

            <footer className="id-card-back-notice">
              <span>
                {t("This card certifies membership of {name}, {organisation} (WB Reg. {registrationNo}). If found, return to unit office or email {unitContact}.", { name: t(identity.name), organisation: t(identity.organisation), registrationNo: identity.registrationNo, unitContact: identity.unitContact })}
              </span>
              <button
                type="button"
                className="id-card-flip-prompt"
                onClick={() => setFlipped(false)}
              >
                <RefreshCw size={11} />
                <span>{t("Show Front")}</span>
              </button>
            </footer>
          </article>
        </div>
      </div>

      {/* Action Toolbar */}
      <div className="id-card-actions">
        <button type="button" className="id-action-btn" onClick={() => setFlipped(!flipped)}>
          <RefreshCw size={14} />
          <span>{flipped ? t("Show Front") : t("Flip Card")}</span>
        </button>

        <button
          type="button"
          className="id-action-btn"
          onClick={() => void handleSavePng()}
          disabled={savingPng}
        >
          <Download size={14} />
          <span>{savingPng ? t("Saving PNG...") : t("Save PNG")}</span>
        </button>

        <button type="button" className="id-action-btn id-action-whatsapp" onClick={handleShare}>
          <MessageCircle size={14} />
          <span>{t("Share")}</span>
        </button>

        <button type="button" className="id-action-btn" onClick={() => void handleCopy()}>
          {copied ? <Check size={14} /> : <Copy size={14} />}
          <span>{copied ? t("Copied!") : t("Copy")}</span>
        </button>

        <button type="button" className="id-action-btn id-action-print" onClick={handlePrint}>
          <Printer size={14} />
          <span>{t("Print")}</span>
        </button>
      </div>
    </div>
  );
}
