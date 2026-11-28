"use client";

import { CalendarDays, Check, CircleAlert, IdCard, IndianRupee, KeyRound, MessageCircle, Phone, ShieldCheck, Unlink } from "lucide-react";
import { identity } from "@/lib/identity";
import { useI18n } from "@/lib/i18n";
import { getMemberDesignations } from "@/lib/teams";
import type { PerformAction, Profile, WorkspaceData } from "@/lib/types";
import { formatDuesReminderBroadcast, shareViaWhatsApp } from "@/lib/whatsapp";
import { Avatar, Badge, Button, Modal } from "@/components/ui";
import type { OpenModal } from "@/components/overview";

export type MemberDetailRecord = {
  member: Profile;
  memberCode: string;
};

/**
 * Focused Member Detail modal that keeps the Members roster table calm while surfacing
 * credential actions (ID Card, WhatsApp reminder, Invite Code issuance, Google unlink).
 */
export function MemberDetailModal({
  record,
  data,
  close,
  open,
  perform,
}: {
  record: MemberDetailRecord;
  data: WorkspaceData;
  close: () => void;
  open: OpenModal;
  perform: PerformAction;
}) {
  const { locale, t, num, money, fmtDate, roleName } = useI18n();
  const member = record.member;
  const memberCode = record.memberCode;
  const current = data.profiles.find((p) => p.id === data.currentUserId);
  const isExecutive = current?.role === "admin";
  const canCollect = current ? !["member", "guest"].includes(current.role) : false;
  const canViewFinancials = isExecutive || member.id === data.currentUserId;
  const isOverdue = member.status === "inactive" || (member.unpaidMonths || 0) >= 6;
  const designations = getMemberDesignations(member.fullName);

  return (
    <Modal title={member.fullName} subtitle={`${memberCode} · ${roleName(member.role)} · ${t(identity.unit)}`} onClose={close}>
      <div className="member-detail-body">
        <div className="member-detail-hero">
          <Avatar person={member} size="large" />
          <div className="member-detail-identity">
            <div className="member-detail-badges">
              <span className="member-code-tag mono">{memberCode}</span>
              <span className={`role-label role-${member.role}`}>{roleName(member.role)}</span>
              {canViewFinancials && (
                isOverdue ? (
                  <span className="status-stamp-pending">
                    <CircleAlert size={11} />
                    {t("FLAGGED INACTIVE")}
                  </span>
                ) : (member.unpaidMonths || 0) > 0 ? (
                  <Badge tone="yellow">{num(member.unpaidMonths || 0)} {t("mo pending")}</Badge>
                ) : (
                  <span className="status-stamp-ok">
                    <Check size={11} />
                    {t("UP TO DATE")}
                  </span>
                )
              )}
            </div>
            <p className="member-detail-designation">
              {locale === "bn" ? designations.primaryTitleBn : designations.primaryTitleEn}
            </p>
            {designations.teams.length > 0 && (
              <div className="id-card-team-pills mt-1">
                {designations.teams.map((team) => (
                  <span key={team} className="id-card-team-pill">{t(team)}</span>
                ))}
              </div>
            )}
          </div>
        </div>

        <dl className="member-detail-grid">
          <div>
            <dt>{t("PHONE")}</dt>
            <dd className="mono">
              {member.phone ? (
                <span className="inline-flex items-center gap-1.5">
                  <Phone size={12} /> +91 {member.phone}
                </span>
              ) : t("Hidden / Not recorded")}
            </dd>
          </div>
          <div>
            <dt>{t("ENROLLED")}</dt>
            <dd>
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays size={12} /> {fmtDate(member.createdAt, { day: "numeric", month: "short", year: "numeric" })}
              </span>
            </dd>
          </div>
          <div>
            <dt>{t("MONTHLY PLEDGE")}</dt>
            <dd className="mono">
              {canViewFinancials ? t("{amount}/mo", { amount: money(member.monthlyPledge) }) : "—"}
            </dd>
          </div>
          <div>
            <dt>{t("GOOGLE ACCOUNT")}</dt>
            <dd>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck size={12} />
                {member.hasGoogleLinked ? t("Linked & Verified") : t("Not linked yet")}
              </span>
            </dd>
          </div>
        </dl>

        <div className="member-detail-actions-grid">
          {canCollect && (
            <Button
              variant="primary"
              icon={IndianRupee}
              onClick={() => open("dues", { memberId: member.id })}
            >
              {t("Collect dues")}
            </Button>
          )}
          {(isExecutive || member.id === data.currentUserId) && (
            <Button
              variant="secondary"
              icon={IdCard}
              onClick={() => open("idCard", { member, memberCode })}
            >
              {t("View Official ID Card")}
            </Button>
          )}
          {isExecutive && (
            <button
              type="button"
              className="button button-secondary button-whatsapp"
              onClick={() => shareViaWhatsApp(formatDuesReminderBroadcast(member, locale))}
            >
              <MessageCircle size={15} />
              {t("WhatsApp Dues Update")}
            </button>
          )}
          {isExecutive && !member.hasGoogleLinked && (
            <Button
              variant="secondary"
              icon={KeyRound}
              onClick={async () => {
                const res = await perform("issueClaimCode", { memberId: member.id });
                if (res && res.claimCode) {
                  open("showInviteCode", { code: res.claimCode, message: res.message });
                }
              }}
            >
              {t("Issue Invite Code")}
            </Button>
          )}
          {isExecutive && member.hasGoogleLinked && member.id !== data.currentUserId && (
            <Button
              variant="secondary"
              icon={Unlink}
              onClick={() => {
                open("confirm", {
                  title: t("Unlink Google Account"),
                  message: t("Unlink Google account for {fullName}? They will require a new invite code to log in.", { fullName: member.fullName }),
                  confirmLabel: t("Unlink Account"),
                  tone: "rust",
                  onConfirm: async () => {
                    await perform("unlinkGoogle", { memberId: member.id });
                  },
                });
              }}
            >
              {t("Unlink Google Account")}
            </Button>
          )}
        </div>
      </div>

      <div className="modal-actions">
        <Button variant="secondary" onClick={close}>{t("Close")}</Button>
      </div>
    </Modal>
  );
}
