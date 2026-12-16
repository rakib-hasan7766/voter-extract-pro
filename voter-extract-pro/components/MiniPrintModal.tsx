"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Printer,
  Share2,
  X,
  Check,
  ImagePlus,
  Trash2,
  Sparkles,
  MessageSquarePlus,
  UserCheck,
  Maximize2,
} from "lucide-react";
import { VoterWithSource } from "@/app/page";

interface MiniPrintModalProps {
  voter: VoterWithSource;
  areaName?: string;
  onClose: () => void;
}

type PaperWidth = "58mm" | "80mm";
type CandidateRole = "member" | "chairman" | "mp";

interface PrintFieldOptions {
  serial: boolean;
  fatherOrHusband: boolean;
  motherName: boolean;
  address: boolean;
}

const WATERMARK_STORAGE_KEY = "voter_mini_print_marka_logo_v1";
const WATERMARK_OPACITY_STORAGE_KEY = "voter_mini_print_marka_opacity_v1";
const CUSTOM_BANNER_STORAGE_KEY = "voter_mini_print_custom_banner_v1";
const CUSTOM_BANNER_ENABLED_KEY = "voter_mini_print_custom_banner_enabled_v1";
const CANDIDATE_ROLE_STORAGE_KEY = "voter_mini_print_candidate_role_v1";
const SLIP_SCALE_STORAGE_KEY = "voter_mini_print_slip_scale_v1";

const ROLE_OPTIONS: { id: CandidateRole; label: string; candidateTitle: string }[] = [
  { id: "member", label: "মেম্বার", candidateTitle: "মেম্বার পদপ্রার্থী" },
  { id: "chairman", label: "চেয়ারম্যান", candidateTitle: "চেয়ারম্যান পদপ্রার্থী" },
  { id: "mp", label: "সংসদ সদস্য", candidateTitle: "সংসদ সদস্য পদপ্রার্থী" },
];

function drawRoundedPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number
) {
  const r = Math.min(radius, h / 2, w / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export default function MiniPrintModal({
  voter,
  onClose,
}: MiniPrintModalProps) {
  const [paperWidth, setPaperWidth] = useState<PaperWidth>("58mm");
  const [slipScale, setSlipScale] = useState<number>(1);
  const [isTwoByOneLayout, setIsTwoByOneLayout] = useState<boolean>(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [watermarkUrl, setWatermarkUrl] = useState<string | null>(null);
  const [watermarkOpacity, setWatermarkOpacity] = useState<number>(0.14);

  const [candidateRole, setCandidateRole] = useState<CandidateRole>("member");

  const [customBannerText, setCustomBannerText] = useState<string>("");
  const [isBannerEnabled, setIsBannerEnabled] = useState<boolean>(true);

  const markaInputRef = useRef<HTMLInputElement>(null);

  const [fields, setFields] = useState<PrintFieldOptions>({
    serial: true,
    fatherOrHusband: true,
    motherName: true,
    address: true,
  });

  useEffect(() => {
    if (typeof window === "undefined") return;

    const savedLogo = window.localStorage.getItem(WATERMARK_STORAGE_KEY);
    if (savedLogo) {
      setWatermarkUrl(savedLogo);
    }

    const savedOpacity = window.localStorage.getItem(WATERMARK_OPACITY_STORAGE_KEY);
    if (savedOpacity !== null) {
      const parsed = Number(savedOpacity);
      if (!Number.isNaN(parsed) && parsed >= 0.05 && parsed <= 0.35) {
        setWatermarkOpacity(parsed);
      }
    }

    const savedScale = window.localStorage.getItem(SLIP_SCALE_STORAGE_KEY);
    if (savedScale !== null) {
      const parsedScale = Number(savedScale);
      if (!Number.isNaN(parsedScale) && parsedScale >= 0.75 && parsedScale <= 1.35) {
        setSlipScale(parsedScale);
      }
    }

    const savedRole = window.localStorage.getItem(CANDIDATE_ROLE_STORAGE_KEY);
    if (savedRole === "member" || savedRole === "chairman" || savedRole === "mp") {
      setCandidateRole(savedRole);
    }

    const savedBanner = window.localStorage.getItem(CUSTOM_BANNER_STORAGE_KEY);
    if (savedBanner !== null) {
      setCustomBannerText(savedBanner);
    }

    const savedEnabled = window.localStorage.getItem(CUSTOM_BANNER_ENABLED_KEY);
    if (savedEnabled !== null) {
      setIsBannerEnabled(savedEnabled === "true");
    }
  }, []);

  const handleScaleChange = (value: number) => {
    setSlipScale(value);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(SLIP_SCALE_STORAGE_KEY, String(value));
      } catch {}
    }
  };

  const handleSelectRole = (role: CandidateRole) => {
    setCandidateRole(role);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(CANDIDATE_ROLE_STORAGE_KEY, role);
      } catch {}
    }
  };

  const handleOpacityChange = (value: number) => {
    setWatermarkOpacity(value);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(WATERMARK_OPACITY_STORAGE_KEY, String(value));
      } catch {}
    }
  };

  const handleBannerChange = (value: string) => {
    setCustomBannerText(value);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(CUSTOM_BANNER_STORAGE_KEY, value);
      } catch {}
    }
  };

  const handleToggleBannerEnabled = () => {
    const next = !isBannerEnabled;
    setIsBannerEnabled(next);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(CUSTOM_BANNER_ENABLED_KEY, String(next));
      } catch {}
    }
  };

  const handleMarkaUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith("image/")) return;

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : null;
      if (!result) return;

      const img = new Image();
      img.onload = () => {
        const maxDim = 320;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          const compressedDataUrl = canvas.toDataURL("image/png", 0.9);
          setWatermarkUrl(compressedDataUrl);
          if (typeof window !== "undefined") {
            try {
              window.localStorage.setItem(WATERMARK_STORAGE_KEY, compressedDataUrl);
            } catch {}
          }
          setShareFeedback("মার্কা/লোগো যুক্ত হয়েছে—সব স্লিপে অটো বসবে।");
        }
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleRemoveMarka = () => {
    setWatermarkUrl(null);
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(WATERMARK_STORAGE_KEY);
    }
    setShareFeedback("মার্কা/লোগো সরানো হয়েছে।");
  };

  const toggleField = (key: keyof PrintFieldOptions) => {
    setFields((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const activeCandidateTitle = useMemo(() => {
    return (
      ROLE_OPTIONS.find((r) => r.id === candidateRole)?.candidateTitle ||
      "মেম্বার পদপ্রার্থী"
    );
  }, [candidateRole]);

  const activeBanner = useMemo(() => {
    if (!isBannerEnabled) return "";
    return customBannerText.trim();
  }, [isBannerEnabled, customBannerText]);

  const slipLines = useMemo(() => {
    const lines: { label: string; value: string }[] = [];

    if (fields.serial && voter.serial) {
      lines.push({ label: "সিরিয়াল", value: `#${voter.serial}` });
    }
    if (fields.fatherOrHusband && voter.fatherName) {
      lines.push({ label: "পিতা/স্বামী", value: voter.fatherName });
    }
    if (fields.motherName && voter.motherName) {
      lines.push({ label: "মাতা", value: voter.motherName });
    }
    if (fields.address && voter.address) {
      lines.push({ label: "ঠিকানা", value: voter.address });
    }

    return lines;
  }, [fields, voter]);

  const effectiveScale = isTwoByOneLayout ? Math.max(0.85, slipScale) : slipScale;

  const buildPlainSlipText = () => {
    const parts: string[] = [activeCandidateTitle];
    parts.push(`নাম: ${voter.name || "-"}`);
    slipLines.forEach((item) => parts.push(`${item.label}: ${item.value}`));
    if (activeBanner) {
      parts.push(activeBanner);
    }
    parts.push("Developed by Rakib Hasan");
    return parts.join("\n");
  };

  const loadImageElement = (src: string): Promise<HTMLImageElement | null> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  };

  const buildSlipImageBlob = async (): Promise<Blob | null> => {
    if (typeof document === "undefined") return null;

    const baseWidth = isTwoByOneLayout
      ? paperWidth === "58mm"
        ? 480
        : 600
      : paperWidth === "58mm"
      ? 384
      : 540;
    const canvasWidth = Math.round(baseWidth * effectiveScale);
    const padding = Math.max(12, Math.round(18 * effectiveScale));
    const contentWidth = canvasWidth - padding * 2;

    const tempCanvas = document.createElement("canvas");
    const tempCtx = tempCanvas.getContext("2d");
    if (!tempCtx) return null;

    const nameFontSize = Math.max(15, Math.round(22 * effectiveScale));
    const pillFontSize = Math.max(11, Math.round(13.5 * effectiveScale));
    const rowFontSize = Math.max(12, Math.round(17.5 * effectiveScale));
    const bannerFontSize = Math.max(13, Math.round(18.5 * effectiveScale));
    const footerFontSize = Math.max(10, Math.round(13 * effectiveScale));

    const wrapLines = (text: string, font: string, maxW: number): string[] => {
      tempCtx.font = font;
      const words = text.split(/\s+/);
      const out: string[] = [];
      let current = "";
      for (const word of words) {
        const test = current ? `${current} ${word}` : word;
        if (tempCtx.measureText(test).width <= maxW) {
          current = test;
        } else {
          if (current) out.push(current);
          current = word;
        }
      }
      if (current) out.push(current);
      return out.length > 0 ? out : [text];
    };

    tempCtx.font = `bold ${pillFontSize}px sans-serif`;
    const pillPadX = Math.max(11, Math.round(16 * effectiveScale));
    const pillH = Math.max(19, Math.round(pillFontSize * 1.4));
    const measuredPillW = tempCtx.measureText(activeCandidateTitle).width + pillPadX * 2;
    const maxPillW = contentWidth * 0.46;
    const pillW = Math.min(maxPillW, Math.max(measuredPillW, Math.round(86 * effectiveScale)));

    const nameText = voter.name || "নাম নেই";
    const nameColWidth = Math.max(contentWidth * 0.48, contentWidth - pillW - 10);

    const wrappedName = wrapLines(nameText, `bold ${nameFontSize}px sans-serif`, nameColWidth);

    const wrappedRows = slipLines.map((item) => ({
      lines: wrapLines(
        `${item.label}: ${item.value}`,
        `${rowFontSize}px sans-serif`,
        contentWidth
      ),
    }));

    const wrappedBanner = activeBanner
      ? wrapLines(activeBanner, `bold ${bannerFontSize}px sans-serif`, contentWidth)
      : [];

    const topHeight =
      Math.max(wrappedName.length * (nameFontSize + 6), pillH + 2) +
      Math.round(10 * effectiveScale);
    const rowsHeight = wrappedRows.reduce(
      (sum, r) => sum + r.lines.length * (rowFontSize + 5) + Math.round(4 * effectiveScale),
      0
    );
    const middleBandHeight = Math.max(
      Math.round(78 * effectiveScale),
      rowsHeight + Math.round(12 * effectiveScale)
    );
    const bannerHeight =
      wrappedBanner.length > 0
        ? wrappedBanner.length * (bannerFontSize + 6) + Math.round(14 * effectiveScale)
        : 0;
    const totalHeight =
      padding * 2 + topHeight + middleBandHeight + bannerHeight + Math.round(36 * effectiveScale);

    const canvas = document.createElement("canvas");
    canvas.width = canvasWidth;
    canvas.height = totalHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvasWidth, totalHeight);

    let y = padding;
    ctx.fillStyle = "#000000";
    ctx.textAlign = "left";
    ctx.font = `bold ${nameFontSize}px sans-serif`;
    for (const line of wrappedName) {
      ctx.fillText(line, padding, y + nameFontSize);
      y += nameFontSize + 6;
    }

    const pillX = canvasWidth - padding - pillW;
    const pillY = padding + 1;
    ctx.save();
    drawRoundedPill(ctx, pillX, pillY, pillW, pillH, pillH / 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, 1.8 * effectiveScale);
    ctx.strokeStyle = "#000000";
    ctx.stroke();

    ctx.fillStyle = "#000000";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `bold ${pillFontSize}px sans-serif`;
    ctx.fillText(activeCandidateTitle, pillX + pillW / 2, pillY + pillH / 2 + 0.5, pillW - 10);
    ctx.restore();

    y = padding + topHeight;
    const topDashY = y;
    ctx.beginPath();
    ctx.setLineDash([6, 4]);
    ctx.moveTo(padding, topDashY);
    ctx.lineTo(canvasWidth - padding, topDashY);
    ctx.stroke();
    ctx.setLineDash([]);

    const middleStartY = topDashY + Math.round(6 * effectiveScale);
    const middleEndY = middleStartY + middleBandHeight;

    if (watermarkUrl) {
      const logoImg = await loadImageElement(watermarkUrl);
      if (logoImg) {
        const maxLogoW = contentWidth * 0.54;
        const maxLogoH = Math.max(Math.round(48 * effectiveScale), middleBandHeight * 0.78);
        const ratio = Math.min(maxLogoW / logoImg.width, maxLogoH / logoImg.height);
        const drawW = logoImg.width * ratio;
        const drawH = logoImg.height * ratio;
        const drawX = (canvasWidth - drawW) / 2;
        const drawY = middleStartY + (middleBandHeight - drawH) / 2;

        ctx.save();
        ctx.globalAlpha = watermarkOpacity;
        ctx.drawImage(logoImg, drawX, drawY, drawW, drawH);
        ctx.restore();
      }
    }

    let rowY = middleStartY + Math.round(2 * effectiveScale);
    ctx.fillStyle = "#000000";
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.font = `${rowFontSize}px sans-serif`;
    for (const row of wrappedRows) {
      for (const line of row.lines) {
        ctx.fillText(line, padding, rowY + rowFontSize * 0.85);
        rowY += rowFontSize + 5;
      }
      rowY += Math.round(4 * effectiveScale);
    }

    y = middleEndY;
    ctx.beginPath();
    ctx.setLineDash([6, 4]);
    ctx.moveTo(padding, y);
    ctx.lineTo(canvasWidth - padding, y);
    ctx.stroke();
    ctx.setLineDash([]);

    if (wrappedBanner.length > 0) {
      y += bannerFontSize + Math.round(4 * effectiveScale);
      ctx.textAlign = "center";
      ctx.font = `bold ${bannerFontSize}px sans-serif`;
      ctx.fillStyle = "#000000";
      for (const line of wrappedBanner) {
        ctx.fillText(line, canvasWidth / 2, y);
        y += bannerFontSize + 6;
      }

      y += Math.round(3 * effectiveScale);
      ctx.beginPath();
      ctx.setLineDash([6, 4]);
      ctx.moveTo(padding, y);
      ctx.lineTo(canvasWidth - padding, y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    y += footerFontSize + Math.round(7 * effectiveScale);
    ctx.textAlign = "center";
    ctx.font = `${footerFontSize}px sans-serif`;
    ctx.fillStyle = "#334155";
    ctx.fillText("Developed by Rakib Hasan", canvasWidth / 2, y);

    return await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((blob) => resolve(blob), "image/png");
    });
  };

  const handleCustomPrint = () => {
    const paperSizeMm = paperWidth === "58mm" ? "58mm" : "80mm";
    const baseWidthMm = isTwoByOneLayout
      ? paperWidth === "58mm"
        ? 54
        : 74
      : paperWidth === "58mm"
      ? 52
      : 72;
    const printWidthMm = Math.min(
      paperWidth === "58mm" ? 54 : 74,
      Number((baseWidthMm * effectiveScale).toFixed(1))
    );
    const fontScale = effectiveScale;

    const watermarkBlock = watermarkUrl
      ? `
        <img
          src="${watermarkUrl}"
          alt="Watermark"
          style="
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            max-width: 62%;
            max-height: 78%;
            opacity: ${watermarkOpacity};
            pointer-events: none;
            z-index: 0;
          "
        />
      `
      : "";

    const bannerBlock = activeBanner
      ? `
        <div style="
          margin-top: ${Math.round(4 * fontScale)}px;
          padding: ${Math.round(4 * fontScale)}px ${Math.round(3 * fontScale)}px;
          border-bottom: 1px dashed #000;
          text-align: center;
          font-size: ${(11.5 * fontScale).toFixed(1)}px;
          font-weight: 800;
          line-height: 1.3;
        ">
          ${activeBanner}
        </div>
      `
      : "";

    const slipHtml = `
      <!DOCTYPE html>
      <html lang="bn">
      <head>
        <meta charset="utf-8" />
        <title>Voter Slip</title>
        <style>
          @page {
            size: ${paperSizeMm} auto;
            margin: 1.5mm;
          }
          * {
            box-sizing: border-box;
          }
          body {
            position: relative;
            font-family: "Noto Sans Bengali", "Hind Siliguri", Arial, sans-serif;
            width: ${printWidthMm}mm;
            margin: 0 auto;
            padding: 1mm 0;
            color: #000000;
            background: #ffffff;
          }
          .slip-content {
            position: relative;
            z-index: 1;
          }
          .top-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 4px;
            margin-bottom: ${Math.round(4 * fontScale)}px;
            padding-bottom: ${Math.round(4 * fontScale)}px;
            border-bottom: 1px dashed #000;
          }
          .voter-name {
            font-size: ${(13.5 * fontScale).toFixed(1)}px;
            font-weight: 900;
            line-height: 1.2;
            word-break: break-word;
            flex: 1;
          }
          .top-role-pill {
            font-size: ${(8.8 * fontScale).toFixed(1)}px;
            font-weight: 800;
            line-height: 1.05;
            padding: ${(2 * fontScale).toFixed(1)}px ${(7.5 * fontScale).toFixed(1)}px;
            border: 1.4px solid #000;
            border-radius: 9999px;
            white-space: nowrap;
            background: #ffffff;
            color: #000000;
          }
          .middle-zone {
            position: relative;
            min-height: ${(22 * fontScale).toFixed(1)}mm;
            padding: 3px 0 4px;
            border-bottom: 1px dashed #000;
          }
          .middle-rows {
            position: relative;
            z-index: 1;
          }
          .row {
            font-size: ${(11 * fontScale).toFixed(1)}px;
            line-height: 1.35;
            margin-bottom: ${Math.round(2.5 * fontScale)}px;
            word-break: break-word;
          }
          .label {
            font-weight: 700;
          }
          .slip-footer {
            margin-top: ${Math.round(5 * fontScale)}px;
            padding-top: 2px;
            text-align: center;
            font-size: ${(9 * fontScale).toFixed(1)}px;
            color: #334155;
          }
        </style>
      </head>
      <body>
        <div class="slip-content">
          <div class="top-header">
            <div class="voter-name">${voter.name || "নাম নেই"}</div>
            <div class="top-role-pill">${activeCandidateTitle}</div>
          </div>
          <div class="middle-zone">
            ${watermarkBlock}
            <div class="middle-rows">
              ${slipLines
                .map(
                  (item) =>
                    `<div class="row"><span class="label">${item.label}:</span> ${item.value}</div>`
                )
                .join("")}
            </div>
          </div>
          ${bannerBlock}
          <div class="slip-footer">Developed by Rakib Hasan</div>
        </div>
        <script>
          window.onload = function () {
            window.print();
          };
        </script>
      </body>
      </html>
    `;

    const printWindow = window.open("", "_blank", "width=420,height=640");
    if (!printWindow) {
      window.print();
      return;
    }
    printWindow.document.open();
    printWindow.document.write(slipHtml);
    printWindow.document.close();
  };

  const handleSharePrint = async () => {
    const textToShare = buildPlainSlipText();
    setShareFeedback(null);

    try {
      const blob = await buildSlipImageBlob();
      const safeName = (voter.name || "voter").replace(/[^\w\u0980-\u09FF-]+/g, "_");
      const file = blob
        ? new File([blob], `${safeName}_${paperWidth}_slip.png`, { type: "image/png" })
        : null;

      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        if (
          file &&
          typeof navigator.canShare === "function" &&
          navigator.canShare({ files: [file] })
        ) {
          await navigator.share({
            title: `ভোটার স্লিপ - ${voter.name || ""}`,
            text: textToShare,
            files: [file],
          });
          setShareFeedback("স্লিপের ছবি শেয়ার মেনুতে পাঠানো হয়েছে।");
          return;
        }

        await navigator.share({
          title: `ভোটার স্লিপ - ${voter.name || ""}`,
          text: textToShare,
        });
        setShareFeedback("শেয়ার মেনু ওপেন হয়েছে।");
        return;
      }

      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(textToShare);
        setShareFeedback("স্লিপের তথ্য কপি হয়েছে—যেকোনো জায়গায় পেস্ট করে শেয়ার করুন।");
      }
    } catch {
      // ইউজার শেয়ার বাতিল করলে কোনো এরর দেখানো হবে না
    }
  };

  const fieldChips: { key: keyof PrintFieldOptions; label: string }[] = [
    { key: "serial", label: "সিরিয়াল" },
    { key: "fatherOrHusband", label: "পিতা/স্বামী" },
    { key: "motherName", label: "মাতার নাম" },
    { key: "address", label: "ঠিকানা" },
  ];

  const previewBaseWidthPx = isTwoByOneLayout
    ? paperWidth === "58mm"
      ? 248
      : 296
    : paperWidth === "58mm"
    ? 212
    : 268;
  const previewWidthPx = Math.round(previewBaseWidthPx * effectiveScale);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-3 sm:p-4">
      <div className="w-full max-w-md rounded-3xl border border-emerald-200/90 bg-gradient-to-b from-white to-emerald-50/30 p-5 sm:p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
        {/* হেডার */}
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-emerald-100">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-900 text-emerald-50 text-xs font-extrabold shadow-xs">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            <span>Custom & Share Mini Print</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-100 transition cursor-pointer"
            aria-label="বন্ধ করুন"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* পেপার সাইজ ও 2x1 স্কেল কন্ট্রোল */}
        <div className="mb-4 rounded-2xl border border-emerald-200/80 bg-emerald-50/45 p-3">
          <div className="flex items-center justify-between gap-2 mb-2">
            <p className="text-xs font-extrabold text-slate-800">
              মিনি প্রিন্টার পেপার ও সাইজ:
            </p>
            <button
              type="button"
              onClick={() => setIsTwoByOneLayout((prev) => !prev)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-extrabold border transition cursor-pointer ${
                isTwoByOneLayout
                  ? "bg-emerald-900 text-amber-300 border-emerald-900"
                  : "bg-white text-slate-700 border-emerald-200 hover:bg-emerald-50"
              }`}
            >
              <Maximize2 className="h-3 w-3" />
              <span>2×1 সাইজ</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 mb-3">
            {(["58mm", "80mm"] as PaperWidth[]).map((width) => {
              const active = paperWidth === width;
              return (
                <button
                  key={width}
                  type="button"
                  onClick={() => setPaperWidth(width)}
                  className={`py-2 px-3 rounded-2xl text-xs font-extrabold border transition cursor-pointer ${
                    active
                      ? "bg-emerald-700 text-white border-emerald-700 shadow-xs"
                      : "bg-white text-slate-700 border-emerald-200 hover:bg-emerald-50"
                  }`}
                >
                  {width} থার্মাল স্লিপ
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2.5 pt-2 border-t border-emerald-200/70">
            <span className="text-[11px] font-bold text-slate-700 shrink-0">
              সাইজ ছোট/বড় (Auto Text):
            </span>
            <input
              type="range"
              min={0.75}
              max={1.35}
              step={0.05}
              value={slipScale}
              onChange={(e) => handleScaleChange(Number(e.target.value))}
              className="w-28 accent-emerald-700 cursor-pointer"
            />
            <span className="text-[11px] font-mono font-extrabold text-emerald-900 w-10 text-right shrink-0">
              {Math.round(effectiveScale * 100)}%
            </span>
          </div>
        </div>

        {/* পদ নির্বাচন (টেক্সট বক্স ছাড়া, অটো সেভ) */}
        <div className="mb-4 rounded-2xl border border-teal-200/90 bg-teal-50/55 p-3">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-teal-950">
              <UserCheck className="h-3.5 w-3.5 text-teal-700" />
              <span>পদপ্রার্থী নির্বাচন (সেভ থাকবে):</span>
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {ROLE_OPTIONS.map((role) => {
              const selected = candidateRole === role.id;
              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => handleSelectRole(role.id)}
                  className={`py-1.5 px-2 rounded-xl text-[11px] font-extrabold border transition cursor-pointer ${
                    selected
                      ? "bg-teal-800 text-white border-teal-800 shadow-2xs"
                      : "bg-white text-slate-700 border-teal-200 hover:bg-teal-100/60"
                  }`}
                >
                  {role.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* কাস্টম স্লোগান / বার্তা সেকশন */}
        <div className="mb-4 rounded-2xl border border-amber-200/90 bg-amber-50/50 p-3">
          <div className="flex items-center justify-between gap-2 mb-2">
            <label
              htmlFor="custom-slip-banner"
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-950"
            >
              <MessageSquarePlus className="h-3.5 w-3.5 text-amber-700" />
              <span>কাস্টম বার্তা / স্লোগান:</span>
            </label>

            <button
              type="button"
              onClick={handleToggleBannerEnabled}
              className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold border transition cursor-pointer ${
                isBannerEnabled
                  ? "bg-emerald-700 text-white border-emerald-700"
                  : "bg-white text-slate-600 border-slate-300"
              }`}
            >
              {isBannerEnabled ? "চালু আছে" : "বন্ধ"}
            </button>
          </div>

          <input
            id="custom-slip-banner"
            type="text"
            value={customBannerText}
            onChange={(e) => handleBannerChange(e.target.value)}
            placeholder="যেমন: অমুক মার্কায় ভোট দিন..."
            className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-bold text-slate-900 placeholder-slate-400 focus:border-emerald-600 focus:outline-none"
          />
        </div>

        {/* মার্কা / লোগো Watermark সেকশন */}
        <div className="mb-4 rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-3">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-extrabold text-emerald-950">
              মার্কা / লোগো Watermark (সব স্লিপে বসবে):
            </span>

            <input
              ref={markaInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleMarkaUpload}
            />

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => markaInputRef.current?.click()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold transition cursor-pointer"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>{watermarkUrl ? "বদলান" : "মার্কা আপলোড"}</span>
              </button>

              {watermarkUrl && (
                <button
                  type="button"
                  onClick={handleRemoveMarka}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-700 text-[11px] font-bold transition cursor-pointer"
                  title="মার্কা মুছুন"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {watermarkUrl ? (
            <div className="flex items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src={watermarkUrl}
                  alt="মার্কা প্রিভিউ"
                  className="h-8 w-8 rounded-lg object-contain bg-white border border-emerald-200 p-0.5 shrink-0"
                />
                <span className="text-[11px] font-semibold text-emerald-900 truncate">
                  মার্কা সেভ আছে
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[10px] font-bold text-slate-600">হালকা/গাঢ়:</span>
                <input
                  type="range"
                  min={0.05}
                  max={0.35}
                  step={0.01}
                  value={watermarkOpacity}
                  onChange={(e) => handleOpacityChange(Number(e.target.value))}
                  className="w-20 accent-emerald-700 cursor-pointer"
                />
              </div>
            </div>
          ) : (
            <p className="text-[11px] text-slate-600">
              একবার মার্কা/লোগো আপলোড করলে পরবর্তী সব প্রিন্ট ও শেয়ার স্লিপে স্বয়ংক্রিয়ভাবে যুক্ত হবে।
            </p>
          )}
        </div>

        {/* কোন কোন তথ্য প্রিন্ট হবে */}
        <div className="mb-4">
          <p className="text-xs font-extrabold text-slate-700 mb-2">
            কোন তথ্যগুলো প্রিন্ট/শেয়ার হবে (টিক দিন):
          </p>
          <div className="flex flex-wrap gap-1.5">
            {fieldChips.map((chip) => {
              const checked = fields[chip.key];
              return (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => toggleField(chip.key)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    checked
                      ? "bg-emerald-900 text-white border-emerald-900"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {checked && <Check className="h-3 w-3 text-amber-300" />}
                  <span>{chip.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* লাইভ মিনি স্লিপ প্রিভিউ */}
        <div className="mb-4 rounded-2xl border border-emerald-200/80 bg-slate-100/80 p-3.5 flex justify-center overflow-x-auto">
          <div
            style={{ width: `${previewWidthPx}px` }}
            className="shrink-0 bg-white text-black border border-slate-300 rounded-xl p-3 shadow-sm transition-all"
          >
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-dashed border-slate-400">
              <p
                style={{ fontSize: `${Math.max(11, Math.round(13.5 * effectiveScale))}px` }}
                className="font-black leading-snug break-words flex-1"
              >
                {voter.name || "নাম নেই"}
              </p>
              <span
                style={{
                  fontSize: `${Math.max(9, Math.round(10 * effectiveScale))}px`,
                  padding: `${Math.max(2, Math.round(2.5 * effectiveScale))}px ${Math.max(
                    8,
                    Math.round(11 * effectiveScale)
                  )}px`,
                }}
                className="inline-flex items-center justify-center rounded-full border border-black bg-white text-black font-extrabold leading-none whitespace-nowrap shrink-0"
              >
                {activeCandidateTitle}
              </span>
            </div>

            <div
              style={{ minHeight: `${Math.round(84 * effectiveScale)}px` }}
              className="relative py-1.5 border-b border-dashed border-slate-400 overflow-hidden"
            >
              {watermarkUrl && (
                <img
                  src={watermarkUrl}
                  alt="Watermark Preview"
                  style={{ opacity: watermarkOpacity }}
                  className="pointer-events-none absolute inset-0 m-auto max-h-[82%] max-w-[70%] object-contain z-0"
                />
              )}

              <div
                style={{ fontSize: `${Math.max(10, Math.round(11.5 * effectiveScale))}px` }}
                className="relative z-10 space-y-1 leading-snug"
              >
                {slipLines.map((item) => (
                  <p key={item.label}>
                    <span className="font-bold">{item.label}:</span> {item.value}
                  </p>
                ))}
              </div>
            </div>

            {activeBanner && (
              <p
                style={{ fontSize: `${Math.max(10, Math.round(11.5 * effectiveScale))}px` }}
                className="py-1.5 px-1 border-b border-dashed border-slate-400 text-center font-extrabold leading-snug text-black"
              >
                {activeBanner}
              </p>
            )}

            <p
              style={{ fontSize: `${Math.max(8.5, Math.round(9.5 * effectiveScale))}px` }}
              className="mt-1.5 text-center text-slate-600"
            >
              Developed by Rakib Hasan
            </p>
          </div>
        </div>

        {shareFeedback && (
          <p className="text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 mb-3 text-center">
            {shareFeedback}
          </p>
        )}

        {/* Custom Print এবং Share Print বাটন */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleSharePrint}
            className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-emerald-700 bg-emerald-50 hover:bg-emerald-100 py-2.5 text-xs font-extrabold text-emerald-900 transition cursor-pointer"
          >
            <Share2 className="h-4 w-4" />
            <span>Share Print</span>
          </button>

          <button
            type="button"
            onClick={handleCustomPrint}
            className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-700 hover:bg-emerald-800 py-2.5 text-xs font-extrabold text-white shadow-sm transition cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            <span>Custom Print</span>
          </button>
        </div>
      </div>
    </div>
  );
}
