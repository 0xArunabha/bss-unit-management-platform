"use client";

import React, { useState, useEffect } from "react";
import { identity } from "@/lib/identity";
import { Avatar, Badge, Button, Modal } from "@/components/ui";
import { Lock, ShieldCheck, KeyRound, ChevronRight, HelpCircle, Eye, EyeOff, UserCheck, Sparkles, AlertCircle, ArrowRight, ArrowLeft, CheckCircle2, Compass, AlertTriangle, ExternalLink, X } from "lucide-react";
import type { WorkspaceData, Profile, PerformAction } from "@/lib/types";
import { hapticTap, hapticSuccess, hapticWarning } from "@/lib/haptics";
import { normalizeCode } from "@/lib/claim-format";
import { authClient } from "@/lib/auth-client";
import { useI18n } from "@/lib/i18n";
import { useFirstFlush, FirstFlushLeaves } from "@/components/first-flush-easter-egg";

interface LoginScreenProps {
  data: WorkspaceData;
  perform: PerformAction;
  onContinueAsGuest: () => void;
  initialGoogleEmail?: string | null;
  requireGoogleAuth?: boolean;
}

export function LoginScreen({ data, perform, onContinueAsGuest, initialGoogleEmail, requireGoogleAuth = false }: LoginScreenProps) {
  const { locale, setLocale, t, tx } = useI18n();
  const [mode, setMode] = useState<"login" | "claimCode" | "apply">(() => initialGoogleEmail ? "claimCode" : "login");
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const { leaves, triggerFirstFlush } = useFirstFlush((msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  }, locale);
  const [error, setError] = useState<string>("");
  const [success, setSuccess] = useState<string>(() =>
    initialGoogleEmail ? t("Signed in with Google as {email}. Link your member code below, or submit an application.", { email: initialGoogleEmail }) : ""
  );

  // In-app browser detection (Google OAuth blocks webviews)
  const [isInAppBrowser] = useState(() => {
    if (typeof navigator !== "undefined") {
      const ua = navigator.userAgent || "";
      return /FBAN|FBAV|Instagram|Line|WhatsApp|Snapchat|BytedanceWebview/i.test(ua);
    }
    return false;
  });

  // Claim code state
  const [claimCodeInput, setClaimCodeInput] = useState("");

  // Application form state
  const [appFullName, setAppFullName] = useState("");
  const [appPhone, setAppPhone] = useState("");
  const [appReason, setAppReason] = useState("");
  const [isAdult, setIsAdult] = useState(true);
  const [guardianName, setGuardianName] = useState("");

  // Auto-format code as XXXX-XXXX
  const handleCodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.toUpperCase().replace(/[^23456789ABCDEFGHJKMNPQRSTVWXYZ]/g, "");
    if (raw.length <= 8) {
      if (raw.length > 4) {
        setClaimCodeInput(`${raw.slice(0, 4)}-${raw.slice(4)}`);
      } else {
        setClaimCodeInput(raw);
      }
    }
  };

  const handleGoogleSignIn = async () => {
    hapticTap(10);
    setLoading(true);
    setError("");

    try {
      // Direct integration with Better Auth social sign-in (Google OAuth 2.0)
      await authClient.signIn.social({
        provider: "google",
        callbackURL: window.location.origin,
      });
      return;
    } catch (err) {
      console.error("[Google OAuth Error]", err);
      setError(err instanceof Error ? err.message : t("Google sign-in could not be initiated. Please check your network."));
      setLoading(false);
    }
  };

  const handleClaimCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeCode(claimCodeInput);
    if (normalized.length !== 8) {
      setError(t("Please enter your complete 8-character member code (like XXXX-XXXX)."));
      hapticWarning();
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      // The server reads which Google account is signed in from the session cookie; the browser never sends it.
      const res = await perform("claimInviteCode", { code: normalized });
      if (res) {
        hapticSuccess();
        setSuccess(t("Success! Code verified. Entering unit workspace..."));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Failed to claim code. Check with Secretary Arunabha Ghosh."));
      hapticWarning();
    } finally {
      setLoading(false);
    }
  };

  const handleApplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appFullName.trim()) {
      setError(t("Please enter your full name."));
      return;
    }
    if (!appPhone.trim() || appPhone.trim().length < 10) {
      setError(t("Please enter a valid 10-digit mobile number."));
      return;
    }
    if (!isAdult && !guardianName.trim()) {
      setError(t("Under-18 advocates must provide a parent/guardian name for DPDP Act compliance."));
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const res = await perform("applyToJoin", {
        fullName: appFullName.trim(),
        phone: appPhone.trim(),
        reason: appReason.trim() || "Passionate about scientific temper and anti-superstition advocacy in Jalpaiguri.",
        isMinor: !isAdult,
        guardianName: !isAdult ? guardianName.trim() : null,
      });
      if (res) {
        hapticSuccess();
        setSuccess(t("Application received! Unit executives will review and approve your membership."));
        setTimeout(() => {
          onContinueAsGuest();
        }, 2000);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t("Failed to submit application."));
      hapticWarning();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-screen-wrap">
      <div className="login-card">
        <div className="login-top-controls">
          <div className="lang-toggle-wrap" title="Switch language / ভাষা পরিবর্তন">
            <button
              type="button"
              className={`lang-pill ${locale === "en" ? "lang-pill-active" : ""}`}
              onClick={() => setLocale("en")}
              aria-label={t("Switch language to English")}
            >
              EN
            </button>
            <button
              type="button"
              className={`lang-pill ${locale === "bn" ? "lang-pill-active" : ""}`}
              onClick={() => setLocale("bn")}
              aria-label={t("Switch language to Bengali")}
            >
              বাং
            </button>
          </div>
          <button
            type="button"
            className="login-close-btn"
            onClick={onContinueAsGuest}
            aria-label={t("Close login and return to unit portal")}
            title={t("Return to unit portal")}
          >
            <X size={18} />
          </button>
        </div>
        {/* In-app browser warning pill */}
        {isInAppBrowser && (
          <div className="in-app-browser-alert" role="alert">
            <AlertTriangle size={16} />
            <div>
              {tx("<strong>In-app browser detected:</strong> Google blocks OAuth inside social media apps.")}
              <span> {tx("Tap the menu (⋮ or Share) and choose <strong>Open in Chrome / Safari</strong>.")}</span>
            </div>
          </div>
        )}

        {/* Unit Masthead */}
        <div className="login-header">
          <div className="login-logo-seal">
            <img src="/images/bss-logo.svg" alt={t("BSS Logo")} className="login-logo" />
            <div className="login-seal-stamp">
              <span>{identity.bengali}</span>
              <small>{t("JALPAIGURI")}</small>
            </div>
          </div>
          <h1>
            {t(identity.name)}
            <span
              className="brand-period"
              onClick={(e) => {
                e.stopPropagation();
                triggerFirstFlush(e);
              }}
              title={t("Dooars First Flush 🍃")}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.stopPropagation();
                  e.preventDefault();
                  triggerFirstFlush();
                }
              }}
            >
              .
            </span>
          </h1>
          <p className="login-subtitle">
            {t(`A Unit of ${identity.organisation}`)} · {t(identity.unit)}
          </p>
          <div className="login-tagline">
            “{t(identity.motto)}”
          </div>
        </div>

        {error && (
          <div className="login-error-banner" role="alert">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="login-success-banner" role="status">
            <CheckCircle2 size={16} />
            <span>{success}</span>
          </div>
        )}

        {/* MODE 1: SINGLE MEMBER LOGIN BUTTON (GOOGLE FIRST) */}
        {mode === "login" && (
          <div className="login-body">
            <div className="auth-google-box">
              <p className="auth-instruction">
                {t("Sign in with your Google account. If your account is linked to the unit, you will be taken straight to your workspace.")}
              </p>

              <button
                type="button"
                className="google-oauth-btn"
                onClick={handleGoogleSignIn}
                disabled={loading}
              >
                <svg className="google-icon" viewBox="0 0 24 24" width="20" height="20">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
                <span>{loading ? t("Signing in...") : t("Member Login with Google")}</span>
              </button>

              <div className="login-alt-actions">
                <button
                  type="button"
                  className="login-chip-btn"
                  onClick={() => { setError(""); setMode("apply"); }}
                >
                  <Sparkles size={13} />
                  <span>{t("New to the unit? Apply to join")}</span>
                </button>
              </div>
              <p className="login-invite-hint">
                <KeyRound size={13} />
                <span>{t("Have an 8-character invite code? Sign in with Google above first to link your account.")}</span>
              </p>
            </div>

            <div className="login-dismiss-row">
              <button
                type="button"
                className="login-back-portal-btn"
                onClick={onContinueAsGuest}
              >
                <ArrowLeft size={14} />
                <span>{t("Back to Public Unit Portal")}</span>
              </button>
            </div>
          </div>
        )}

        {/* MODE 2: ONBOARDING — ENTER MEMBER CODE */}
        {mode === "claimCode" && (
          <form className="login-body onboarding-form" onSubmit={handleClaimCodeSubmit}>
            <div className="onboarding-step-header">
              <span className="step-tag">{t("STEP 2 OF 2")}</span>
              <h2>{t("Claim your Member Invite Code")}</h2>
              <p>
                {t("Enter the 8-character single-use code handed over by Secretary Arunabha Ghosh. This links your Google account permanently.")}
              </p>
            </div>

            <div className="code-input-wrap">
              <input
                type="text"
                className="claim-code-input"
                placeholder={t("XXXX-XXXX")}
                value={claimCodeInput}
                onChange={handleCodeChange}
                maxLength={9}
                autoFocus
                autoComplete="one-time-code"
                autoCapitalize="characters"
                spellCheck={false}
                required
              />
              <span className="code-help-text">
                {t("Codes are random 8 characters (Crockford Base32), single-use, and expire in 14 days.")}
              </span>
            </div>

            <div className="onboarding-actions">
              <Button
                type="submit"
                disabled={loading || claimCodeInput.replace(/[^A-Z0-9]/gi, "").length !== 8}
              >
                {loading ? t("Verifying code...") : t("Link Google & Enter Workspace")}
              </Button>
              <button
                type="button"
                className="secondary-btn"
                onClick={() => setMode("login")}
              >
                {t("Back to Sign In")}
              </button>
            </div>

            <div className="onboarding-footer">
              <p>
                {t("Don’t have a code yet?")}
                <button type="button" className="inline-link" onClick={() => setMode("apply")}>
                  {t("Submit a membership application")}
                </button>{t("or contact the unit secretary in person.")}
              </p>
            </div>
          </form>
        )}

        {/* MODE 3: APPLY TO JOIN UNIT */}
        {mode === "apply" && requireGoogleAuth && !initialGoogleEmail ? (
          <div className="login-body onboarding-form">
            <div className="onboarding-step-header">
              <span className="step-tag">{t("STEP 1 OF 2")}</span>
              <h2>{t("Verify your Google account to apply")}</h2>
              <p>
                {t("Sign in with Google first so unit executives can link your membership profile upon approval. You will fill out the application right after.")}
              </p>
            </div>

            <button
              type="button"
              className="google-oauth-btn"
              onClick={handleGoogleSignIn}
              disabled={loading}
            >
              <svg className="google-icon" viewBox="0 0 24 24" width="20" height="20">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              <span>{loading ? t("Signing in...") : t("Continue with Google")}</span>
            </button>

            <button
              type="button"
              className="secondary-btn"
              onClick={() => setMode("login")}
            >
              {t("Back to Sign In")}
            </button>
          </div>
        ) : mode === "apply" && (
          <form className="login-body onboarding-form" onSubmit={handleApplySubmit}>
            <div className="onboarding-step-header">
              <span className="step-tag">{t("MEMBERSHIP")}</span>
              <h2>{t("Apply to Join Jalpaiguri Unit")}</h2>
              <p>
                {t("Join our science movement. Once submitted, unit executives will review your application and issue your member code.")}
              </p>
            </div>

            <div className="form-field-group">
              <label>
                <span>{t("Full Name")}</span>
                <input
                  type="text"
                  autoComplete="name"
                  placeholder={t("e.g. Priyabrata Roy")}
                  value={appFullName}
                  onChange={(e) => setAppFullName(e.target.value)}
                  required
                />
              </label>

              <label>
                <span>{t("Mobile Number (WhatsApp)")}</span>
                <input
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="e.g. 9434012345"
                  value={appPhone}
                  onChange={(e) => setAppPhone(e.target.value)}
                  required
                />
              </label>

              {/* India DPDP Act minor protection */}
              <div className="dpdp-age-box">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={isAdult}
                    onChange={(e) => setIsAdult(e.target.checked)}
                  />
                  <span>{t("I am 18 years of age or older")}</span>
                </label>
                <small className="dpdp-notice text-xs text-muted block mt-1">
                  {t("Compliant with India's Digital Personal Data Protection (DPDP) Act.")}
                </small>
                {!isAdult && (
                  <div className="guardian-field mt-2">
                    <label>
                      <span>{t("Parent / Guardian Name (Required under DPDP Act 2023)")}</span>
                      <input
                        type="text"
                        autoComplete="name"
                        placeholder={t("e.g. Subir Roy (Guardian)")}
                        value={guardianName}
                        onChange={(e) => setGuardianName(e.target.value)}
                        required={!isAdult}
                      />
                    </label>
                  </div>
                )}
              </div>

              <label>
                <span>{t("Why do you want to join Breakthrough Science Society?")}</span>
                <textarea
                  rows={3}
                  placeholder={t("Share your interests (e.g. school science demonstration camps, telescope sessions, debunking miracles)...")}
                  value={appReason}
                  onChange={(e) => setAppReason(e.target.value)}
                  required
                />
              </label>
            </div>

            <div className="onboarding-actions">
              <Button type="submit" disabled={loading}>
                {loading ? t("Submitting application...") : t("Submit Membership Application")}
              </Button>
              <button
                type="button"
                className="secondary-btn"
                onClick={() => setMode("login")}
              >
                {t("Cancel & Return")}
              </button>
            </div>
          </form>
        )}

        {/* Footer info */}
        <div className="login-footer">
          <ShieldCheck size={14} className="security-icon" />
          <span>{t("Zero-Knowledge Server Projection · Zero Plaintext Storage · DPDP Act 2023 Compliant")}</span>
        </div>
      </div>
      {toast && (
        <div className="toast" role="status" style={{ zIndex: 10000 }}>
          <span>{toast}</span>
        </div>
      )}
      <FirstFlushLeaves leaves={leaves} />
    </div>
  );
}
