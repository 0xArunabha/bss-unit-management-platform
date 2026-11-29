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

function loadLogoImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawPressSlipShell(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  bg: string
) {
  // Crisp flat newsprint card matching .panel / .receipt-slip aesthetic
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();

  ctx.strokeStyle = "#a89d85";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.stroke();

  // Single flat 3px deep-green press rule at top edge
  ctx.fillStyle = "#1b4332";
  ctx.fillRect(x, y, w, 4);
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

function drawRubberStamp(
  ctx: CanvasRenderingContext2D,
  label: string,
  rightX: number,
  topY: number,
  isOverdue: boolean
) {
  ctx.save();
  ctx.font = "700 13px monospace";
  const textW = ctx.measureText(label.toUpperCase()).width;
  const boxW = textW + 20;
  const boxH = 28;
  ctx.translate(rightX - boxW / 2, topY + boxH / 2);
  ctx.rotate(-0.04);

  const color = isOverdue ? "#1b4332" : "#354921";
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.strokeRect(-boxW / 2, -boxH / 2, boxW, boxH);

  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1;
  ctx.strokeRect(-boxW / 2 - 4, -boxH / 2 - 4, boxW + 8, boxH + 8);
  ctx.globalAlpha = 1;

  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label.toUpperCase(), 0, 1);
  ctx.restore();
}

/**
 * Generates a flat, print-authentic two-part newsprint PNG slip (Front + Back verification card)
 * styled consistently with the Light of Science receipt & ledger theme.
 */
export async function downloadIdCardPng(opts: IdCardExportOptions): Promise<boolean> {
  if (typeof document === "undefined") return false;

  const cardW = 860;
  const cardH = 510;
  const pad = 36;
  const gap = 28;
  const canvas = document.createElement("canvas");
  canvas.width = cardW + pad * 2;
  canvas.height = cardH * 2 + pad * 2 + gap;
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;

  // Warm newsprint backing
  ctx.fillStyle = "#f3efe4";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // ---------------- FRONT SLIP ----------------
  const fx = pad;
  const fy = pad;
  drawPressSlipShell(ctx, fx, fy, cardW, cardH, "#fffdf5");

  const logo = await loadLogoImage("/images/bss-logo.svg");
  if (logo) {
    const off = document.createElement("canvas");
    off.width = 48;
    off.height = 48;
    const octx = off.getContext("2d");
    if (octx) {
      octx.drawImage(logo, 0, 0, 48, 48);
      octx.globalCompositeOperation = "source-in";
      octx.fillStyle = "#1b4332";
      octx.fillRect(0, 0, 48, 48);
      ctx.drawImage(off, fx + 32, fy + 28, 48, 48);
    }
  }

  ctx.fillStyle = "#48543c";
  ctx.font = "700 14px sans-serif";
  ctx.fillText(opts.orgTitle.toUpperCase(), fx + 92, fy + 46);

  ctx.fillStyle = "#11170d";
  ctx.font = "700 22px sans-serif";
  ctx.fillText(opts.unitTitle, fx + 92, fy + 74);

  ctx.textAlign = "right";
  ctx.fillStyle = "#1b4332";
  ctx.font = "700 13px monospace";
  ctx.fillText("MEMBER CREDENTIAL", fx + cardW - 32, fy + 46);
  ctx.fillStyle = "#546048";
  ctx.font = "600 14px monospace";
  ctx.fillText(`REG ${opts.regNo}`, fx + cardW - 32, fy + 72);
  ctx.textAlign = "left";

  // Hairline header rule
  ctx.strokeStyle = "#dfd8ca";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(fx + 32, fy + 98);
  ctx.lineTo(fx + cardW - 32, fy + 98);
  ctx.stroke();

  // Plain circular initials avatar
  const cx = fx + 88;
  const cy = fy + 196;
  ctx.beginPath();
  ctx.arc(cx, cy, 48, 0, Math.PI * 2);
  ctx.fillStyle = "#eef4ea";
  ctx.fill();
  ctx.strokeStyle = "#c4d4be";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const initials = opts.memberName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] || "")
    .join("")
    .toUpperCase();
  ctx.fillStyle = "#133827";
  ctx.font = "700 30px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(initials || "BSS", cx, cy + 2);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";

  // Identity block
  const ix = fx + 166;
  ctx.fillStyle = "#11170d";
  ctx.fillRect(ix, fy + 132, 114, 30);
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 16px monospace";
  ctx.fillText(opts.memberCode, ix + 14, fy + 153);

  ctx.fillStyle = "#48543c";
  ctx.font = "600 15px sans-serif";
  ctx.fillText(opts.roleLabel, ix + 128, fy + 153);

  // Authentic angled rubber stamp at top right
  drawRubberStamp(ctx, opts.statusText, fx + cardW - 32, fy + 128, opts.isOverdue);

  ctx.fillStyle = "#11170d";
  ctx.font = "700 32px sans-serif";
  let nextY = drawTextWrapped(ctx, opts.memberName, ix, fy + 206, cardW - 210, 36, 2);

  ctx.fillStyle = "#1b4332";
  ctx.font = "600 19px sans-serif";
  nextY = drawTextWrapped(ctx, opts.designationText, ix, nextY + 4, cardW - 210, 25, 2);

  if (opts.teams.length > 0) {
    ctx.fillStyle = "#546048";
    ctx.font = "500 15px sans-serif";
    drawTextWrapped(ctx, opts.teams.join(" · "), ix, nextY + 8, cardW - 210, 22, 2);
  }

  // Dashed ledger footer
  ctx.save();
  ctx.setLineDash([5, 4]);
  ctx.strokeStyle = "#bfb59d";
  ctx.beginPath();
  ctx.moveTo(fx + 32, fy + cardH - 94);
  ctx.lineTo(fx + cardW - 32, fy + cardH - 94);
  ctx.stroke();
  ctx.restore();

  const cols = [
    { label: "ENROLLED", value: opts.joinedText, x: fx + 32 },
    { label: "UNIT JURISDICTION", value: opts.cityState, x: fx + 270 },
    { label: "VALIDITY", value: opts.validThroughText, x: fx + 600 },
  ];
  for (const col of cols) {
    ctx.fillStyle = "#5f6854";
    ctx.font = "600 12px monospace";
    ctx.fillText(col.label, col.x, fy + cardH - 64);
    ctx.fillStyle = "#11170d";
    ctx.font = "600 16px sans-serif";
    ctx.fillText(col.value, col.x, fy + cardH - 36);
  }

  // ---------------- BACK VERIFICATION SLIP ----------------
  const bx = pad;
  const by = pad + cardH + gap;
  drawPressSlipShell(ctx, bx, by, cardW, cardH, "#faf8f1");

  ctx.fillStyle = "#1b4332";
  ctx.font = "700 13px monospace";
  ctx.fillText("OFFICIAL VERIFICATION & SEAL", bx + 32, by + 44);
  ctx.textAlign = "right";
  ctx.fillStyle = "#546048";
  ctx.fillText(`LOS-JPG-${opts.memberCode}`, bx + cardW - 32, by + 44);
  ctx.textAlign = "left";

  ctx.strokeStyle = "#dfd8ca";
  ctx.beginPath();
  ctx.moveTo(bx + 32, by + 62);
  ctx.lineTo(bx + cardW - 32, by + 62);
  ctx.stroke();

  const qrCanvas = document.createElement("canvas");
  await QRCode.toCanvas(qrCanvas, opts.qrPayload, {
    width: 224,
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#11170d", light: "#ffffff" },
  });

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(bx + 36, by + 88, 248, 248);
  ctx.strokeStyle = "#bfb59d";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(bx + 36, by + 88, 248, 248);
  ctx.drawImage(qrCanvas, bx + 48, by + 100, 224, 224);

  ctx.textAlign = "center";
  ctx.fillStyle = "#11170d";
  ctx.font = "700 15px monospace";
  ctx.fillText(`LOS-JPG-${opts.memberCode}`, bx + 160, by + 362);
  ctx.fillStyle = "#5f6854";
  ctx.font = "600 12px monospace";
  ctx.fillText("SCAN TO VERIFY", bx + 160, by + 382);
  ctx.textAlign = "left";

  const rx = bx + 320;
  const rw = cardW - 352;
  ctx.fillStyle = "#11170d";
  ctx.font = "600 19px sans-serif";
  const mottoEnd = drawTextWrapped(ctx, `"${opts.bengaliMotto}"`, rx, by + 114, rw, 28, 2);

  ctx.fillStyle = "#546048";
  ctx.font = "600 15px sans-serif";
  ctx.fillText("HQ:", rx, mottoEnd + 24);
  ctx.fillStyle = "#11170d";
  const hqEnd = drawTextWrapped(ctx, opts.headquarters, rx + 54, mottoEnd + 24, rw - 54, 22, 2);

  ctx.fillStyle = "#546048";
  ctx.fillText("Standing:", rx, hqEnd + 16);
  ctx.fillStyle = "#11170d";
  ctx.fillText(opts.statusText, rx + 94, hqEnd + 16);

  ctx.fillStyle = "#546048";
  ctx.fillText("Valid:", rx, hqEnd + 48);
  ctx.fillStyle = "#11170d";
  ctx.fillText(opts.validThroughText, rx + 62, hqEnd + 48);

  ctx.fillStyle = "#546048";
  ctx.fillText("Signatory:", rx, hqEnd + 80);
  ctx.fillStyle = "#11170d";
  drawTextWrapped(ctx, `${opts.signatoryName} (${opts.signatoryTitle})`, rx + 94, hqEnd + 80, rw - 94, 22, 2);

  ctx.save();
  ctx.setLineDash([5, 4]);
  ctx.strokeStyle = "#bfb59d";
  ctx.beginPath();
  ctx.moveTo(bx + 32, by + cardH - 72);
  ctx.lineTo(bx + cardW - 32, by + cardH - 72);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = "#5f6854";
  ctx.font = "500 13.5px sans-serif";
  drawTextWrapped(
    ctx,
    `Official membership slip of ${opts.unitTitle}, ${opts.orgTitle} (${opts.regNo}). Verification QR excludes private phone data.`,
    bx + 32,
    by + cardH - 42,
    cardW - 64,
    20,
    2
  );

  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = `${opts.filePrefix}-id-${opts.memberCode.toLowerCase()}.png`;
  link.click();
  return true;
}
