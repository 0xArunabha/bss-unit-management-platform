import QRCode from "qrcode";

export interface IdCardExportOptions {
  memberName: string;
  memberCode: string;
  roleLabel: string;
  designationText: string;
  teams: string[];
  statusText: string;
  isOverdue: boolean;
  joinedText: string;
  validThroughText: string;
  unitTitle: string;
  orgTitle: string;
  regNo: string;
  cityState: string;
  headquarters: string;
  bengaliMark: string;
  bengaliMotto: string;
  signatoryName: string;
  signatoryTitle: string;
  qrPayload: string;
  filePrefix: string;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function loadLogoImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawCardShell(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  bg: string
) {
  ctx.save();
  ctx.shadowColor = "rgba(17, 23, 13, 0.14)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = bg;
  drawRoundedRect(ctx, x, y, w, h, 24);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = "#cfc5ad";
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, x, y, w, h, 24);
  ctx.stroke();

  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, "#1b4332");
  grad.addColorStop(0.45, "#2d6a4f");
  grad.addColorStop(1, "#4d6632");
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 24);
  ctx.clip();
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, 10);
  ctx.restore();
}

function drawTextWrapped(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 2
): number {
  const words = text.split(/\s+/);
  let line = "";
  let lines = 0;
  let curY = y;

  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      lines++;
      if (lines >= maxLines) {
        let trimmed = line;
        while (ctx.measureText(`${trimmed}...`).width > maxWidth && trimmed.length > 3) {
          trimmed = trimmed.slice(0, -1);
        }
        ctx.fillText(`${trimmed}...`, x, curY);
        return curY + lineHeight;
      }
      ctx.fillText(line, x, curY);
      line = words[i];
      curY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, curY);
    curY += lineHeight;
  }
  return curY;
}

/**
 * Generates and downloads a print-sharp 2x PNG sheet (Front + Back card faces)
 * so members can keep or share their official unit credential outside the app.
 */
export async function downloadIdCardPng(opts: IdCardExportOptions): Promise<boolean> {
  if (typeof document === "undefined") return false;

  const cardW = 880;
  const cardH = 540;
  const pad = 40;
  const gap = 36;
  const canvas = document.createElement("canvas");
  canvas.width = cardW + pad * 2;
  canvas.height = cardH * 2 + pad * 2 + gap;
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;

  // Sheet backdrop
  ctx.fillStyle = "#f4efe4";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // ---------------- FRONT CARD ----------------
  const fx = pad;
  const fy = pad;
  drawCardShell(ctx, fx, fy, cardW, cardH, "#ffffff");

  // Header divider
  ctx.strokeStyle = "#e6decb";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(fx + 32, fy + 106);
  ctx.lineTo(fx + cardW - 32, fy + 106);
  ctx.stroke();

  const logo = await loadLogoImage("/images/bss-logo.svg");
  if (logo) {
    const off = document.createElement("canvas");
    off.width = 52;
    off.height = 52;
    const octx = off.getContext("2d");
    if (octx) {
      octx.drawImage(logo, 0, 0, 52, 52);
      octx.globalCompositeOperation = "source-in";
      octx.fillStyle = "#1b4332";
      octx.fillRect(0, 0, 52, 52);
      ctx.drawImage(off, fx + 34, fy + 34, 52, 52);
    }
  }

  ctx.fillStyle = "#546048";
  ctx.font = "700 16px sans-serif";
  ctx.fillText(opts.orgTitle.toUpperCase(), fx + 100, fy + 52);

  ctx.fillStyle = "#11170d";
  ctx.font = "700 24px sans-serif";
  ctx.fillText(opts.unitTitle, fx + 100, fy + 84);

  ctx.textAlign = "right";
  ctx.fillStyle = "#1b4332";
  ctx.font = "700 14px monospace";
  ctx.fillText("OFFICIAL MEMBER CREDENTIAL", fx + cardW - 34, fy + 54);
  ctx.fillStyle = "#48543c";
  ctx.font = "600 15px monospace";
  ctx.fillText(`REG ${opts.regNo}`, fx + cardW - 34, fy + 82);
  ctx.textAlign = "left";

  // Avatar medallion + standing pill
  const cx = fx + 114;
  const cy = fy + 245;
  ctx.beginPath();
  ctx.arc(cx, cy, 62, 0, Math.PI * 2);
  ctx.fillStyle = "#1b4332";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, 56, 0, Math.PI * 2);
  ctx.fillStyle = "#eef4ea";
  ctx.fill();

  const initials = opts.memberName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] || "")
    .join("")
    .toUpperCase();
  ctx.fillStyle = "#133827";
  ctx.font = "700 36px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(initials || "BSS", cx, cy + 2);
  ctx.textBaseline = "alphabetic";

  // Standing badge
  const statusBg = opts.isOverdue ? "#fdece6" : "#e3eed3";
  const statusFg = opts.isOverdue ? "#8f2d14" : "#1b4332";
  ctx.fillStyle = statusBg;
  drawRoundedRect(ctx, cx - 72, cy + 74, 144, 30, 15);
  ctx.fill();
  ctx.fillStyle = statusFg;
  ctx.font = "700 13px sans-serif";
  ctx.fillText(opts.statusText.toUpperCase(), cx, cy + 94);
  ctx.textAlign = "left";

  // Member identity details
  const ix = fx + 224;
  ctx.fillStyle = "#11170d";
  drawRoundedRect(ctx, ix, fy + 148, 134, 34, 6);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 18px monospace";
  ctx.fillText(opts.memberCode, ix + 16, fy + 171);

  ctx.fillStyle = "#1b4332";
  ctx.font = "700 16px sans-serif";
  ctx.fillText(opts.roleLabel.toUpperCase(), ix + 150, fy + 171);

  ctx.fillStyle = "#11170d";
  ctx.font = "700 34px sans-serif";
  let nextY = drawTextWrapped(ctx, opts.memberName, ix, fy + 222, cardW - 258, 38, 2);

  ctx.fillStyle = "#1b4332";
  ctx.font = "600 20px sans-serif";
  nextY = drawTextWrapped(ctx, opts.designationText, ix, nextY + 6, cardW - 258, 26, 2);

  if (opts.teams.length > 0) {
    ctx.fillStyle = "#48543c";
    ctx.font = "600 16px sans-serif";
    ctx.fillText(opts.teams.slice(0, 3).join(" · "), ix, Math.min(nextY + 12, fy + 388));
  }

  ctx.fillStyle = "#5f6854";
  ctx.font = "500 16px sans-serif";
  ctx.fillText(`${opts.joinedText}   ·   ${opts.cityState}`, ix, fy + 422);

  // Front footer
  ctx.strokeStyle = "#e6decb";
  ctx.beginPath();
  ctx.moveTo(fx + 32, fy + cardH - 72);
  ctx.lineTo(fx + cardW - 32, fy + cardH - 72);
  ctx.stroke();

  ctx.fillStyle = "#6c7560";
  ctx.font = "600 15px monospace";
  ctx.fillText(`VALID THROUGH ${opts.validThroughText.toUpperCase()}`, fx + 34, fy + cardH - 32);

  ctx.textAlign = "right";
  ctx.fillStyle = "#1b4332";
  ctx.font = "700 22px sans-serif";
  ctx.fillText(opts.bengaliMark, fx + cardW - 34, fy + cardH - 30);
  ctx.textAlign = "left";

  // ---------------- BACK CARD ----------------
  const bx = pad;
  const by = pad + cardH + gap;
  drawCardShell(ctx, bx, by, cardW, cardH, "#faf8f1");

  const qrCanvas = document.createElement("canvas");
  await QRCode.toCanvas(qrCanvas, opts.qrPayload, {
    width: 240,
    margin: 1,
    errorCorrectionLevel: "H",
    color: { dark: "#11170d", light: "#ffffff" },
  });

  // QR frame on left
  ctx.fillStyle = "#ffffff";
  drawRoundedRect(ctx, bx + 42, by + 74, 268, 268, 16);
  ctx.fill();
  ctx.strokeStyle = "#d5ccb8";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.drawImage(qrCanvas, bx + 56, by + 88, 240, 240);

  ctx.textAlign = "center";
  ctx.fillStyle = "#11170d";
  ctx.font = "700 16px monospace";
  ctx.fillText(opts.memberCode, bx + 176, by + 372);
  ctx.fillStyle = "#5f6854";
  ctx.font = "600 12px monospace";
  ctx.fillText("SCAN TO VERIFY CREDENTIAL", bx + 176, by + 394);
  ctx.textAlign = "left";

  // Right details on back card
  const rx = bx + 344;
  const rw = cardW - 380;
  ctx.fillStyle = "#11170d";
  ctx.font = "600 20px sans-serif";
  const mottoEnd = drawTextWrapped(ctx, `"${opts.bengaliMotto}"`, rx, by + 98, rw, 28, 2);

  ctx.fillStyle = "#48543c";
  ctx.font = "600 16px sans-serif";
  ctx.fillText("HQ:", rx, mottoEnd + 28);
  ctx.fillStyle = "#11170d";
  const hqEnd = drawTextWrapped(ctx, opts.headquarters, rx + 54, mottoEnd + 28, rw - 54, 24, 2);

  ctx.fillStyle = "#48543c";
  ctx.fillText("Standing:", rx, hqEnd + 16);
  ctx.fillStyle = "#11170d";
  ctx.fillText(opts.statusText, rx + 96, hqEnd + 16);

  ctx.fillStyle = "#48543c";
  ctx.fillText("Valid:", rx, hqEnd + 52);
  ctx.fillStyle = "#11170d";
  ctx.fillText(opts.validThroughText, rx + 64, hqEnd + 52);

  ctx.fillStyle = "#48543c";
  ctx.fillText("Signatory:", rx, hqEnd + 88);
  ctx.fillStyle = "#11170d";
  drawTextWrapped(ctx, `${opts.signatoryName} (${opts.signatoryTitle})`, rx + 96, hqEnd + 88, rw - 96, 22, 2);

  // Back notice footer
  ctx.strokeStyle = "#e6decb";
  ctx.beginPath();
  ctx.moveTo(bx + 32, by + cardH - 76);
  ctx.lineTo(bx + cardW - 32, by + cardH - 76);
  ctx.stroke();

  ctx.fillStyle = "#6c7560";
  ctx.font = "500 14px sans-serif";
  drawTextWrapped(
    ctx,
    `Official credential of ${opts.unitTitle}, ${opts.orgTitle} (${opts.regNo}). Verification QR omits private phone metadata.`,
    bx + 36,
    by + cardH - 44,
    cardW - 72,
    20,
    2
  );

  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = `${opts.filePrefix}-id-${opts.memberCode.toLowerCase()}.png`;
  link.click();
  return true;
}
