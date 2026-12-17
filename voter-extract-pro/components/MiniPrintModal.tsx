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
  Maximize2,
} from "lucide-react";
import { VoterWithSource } from "@/app/page";

interface MiniPrintModalProps {
  voter: VoterWithSource;
  areaName?: string;
  onClose: () => void;
}

type PrintPresetSize =
  | "2x1-58mm"
  | "2x1-80mm"
  | "2x2"
  | "2x3"
  | "3x2"
  | "3x3"
  | "58mm"
  | "80mm"
  | "a5"
  | "a4";

interface PrintFieldOptions {
  serial: boolean;
  fatherOrHusband: boolean;
  motherName: boolean;
  address: boolean;
}

interface PrintSizeConfig {
  id: PrintPresetSize;
  label: string;
  paperCssSize: string;
  contentWidthMm: number;
  previewWidthPx: number;
  scaleFactor: number;
}

const PRINT_SIZE_OPTIONS: PrintSizeConfig[] = [
  {
    id: "2x1-58mm",
    label: "2×1 সাইজ (58mm)",
    paperCssSize: "58mm auto",
    contentWidthMm: 54,
    previewWidthPx: 276,
    scaleFactor: 1.05,
  },
  {
    id: "2x1-80mm",
    label: "2×1 সাইজ (80mm)",
    paperCssSize: "80mm auto",
    contentWidthMm: 74,
    previewWidthPx: 320,
    scaleFactor: 1.15,
  },
  {
    id: "2x2",
    label: "2×2 সাইজ",
    paperCssSize: "62mm auto",
    contentWidthMm: 58,
    previewWidthPx: 268,
    scaleFactor: 1.02,
  },
  {
    id: "2x3",
    label: "2×3 সাইজ",
    paperCssSize: "65mm auto",
    contentWidthMm: 61,
    previewWidthPx: 280,
    scaleFactor: 1.06,
  },
  {
    id: "3x2",
    label: "3×2 সাইজ",
    paperCssSize: "78mm auto",
    contentWidthMm: 74,
    previewWidthPx: 324,
    scaleFactor: 1.16,
  },
  {
    id: "3x3",
    label: "3×3 সাইজ",
    paperCssSize: "82mm auto",
    contentWidthMm: 78,
    previewWidthPx: 340,
    scaleFactor: 1.22,
  },
  {
    id: "58mm",
    label: "58mm থার্মাল স্লিপ",
    paperCssSize: "58mm auto",
    contentWidthMm: 52,
    previewWidthPx: 232,
    scaleFactor: 0.92,
  },
  {
    id: "80mm",
    label: "80mm থার্মাল স্লিপ",
    paperCssSize: "80mm auto",
    contentWidthMm: 72,
    previewWidthPx: 288,
    scaleFactor: 1.04,
  },
  {
    id: "a5",
    label: "A5 সাইজ স্লিপ",
    paperCssSize: "A5 portrait",
    contentWidthMm: 136,
    previewWidthPx: 332,
    scaleFactor: 1.2,
  },
  {
    id: "a4",
    label: "A4 সাইজ স্লিপ",
    paperCssSize: "A4 portrait",
    contentWidthMm: 185,
    previewWidthPx: 350,
    scaleFactor: 1.28,
  },
];

const WATERMARK_STORAGE_KEY = "voter_mini_print_marka_logo_v1";
const WATERMARK_OPACITY_STORAGE_KEY = "voter_mini_print_marka_opacity_v1";
const WATERMARK_SCALE_STORAGE_KEY = "voter_mini_print_marka_scale_v1";
const CUSTOM_BANNER_STORAGE_KEY = "voter_mini_print_custom_banner_v1";
const CUSTOM_BANNER_ENABLED_KEY = "voter_mini_print_custom_banner_enabled_v1";
const PRINT_SIZE_STORAGE_KEY = "voter_mini_print_preset_size_v1";
const SLIP_SCALE_STORAGE_KEY = "voter_mini_print_slip_scale_v1";

export default function MiniPrintModal({
  voter,
  onClose,
}: MiniPrintModalProps) {
  const [selectedSize, setSelectedSize] = useState<PrintPresetSize>("2x1-58mm");
  const [slipScale, setSlipScale] = useState<number>(1);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [watermarkUrl, setWatermarkUrl] = useState<string | null>(null);
  const [watermarkOpacity, setWatermarkOpacity] = useState<number>(0.15);
  const [watermarkScale, setWatermarkScale] = useState<number>(1);

  const [customBannerText, setCustomBannerText] = useState<string>(
    "ভোট দিন, আপনার অধিকার নিশ্চিত করুন"
  );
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

    const savedSize = window.localStorage.getItem(PRINT_SIZE_STORAGE_KEY);
    if (
      savedSize &&
      PRINT_SIZE_OPTIONS.some((item) => item.id === savedSize)
    ) {
      setSelectedSize(savedSize as PrintPresetSize);
    }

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

    const savedLogoScale = window.localStorage.getItem(WATERMARK_SCALE_STORAGE_KEY);
    if (savedLogoScale !== null) {
      const parsedLogoScale = Number(savedLogoScale);
      if (!Number.isNaN(parsedLogoScale) && parsedLogoScale >= 0.4 && parsedLogoScale <= 1.5) {
        setWatermarkScale(parsedLogoScale);
      }
    }

    const savedScale = window.localStorage.getItem(SLIP_SCALE_STORAGE_KEY);
    if (savedScale !== null) {
      const parsedScale = Number(savedScale);
      if (!Number.isNaN(parsedScale) && parsedScale >= 0.75 && parsedScale <= 1.35) {
        setSlipScale(parsedScale);
      }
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

  const activeSizeConfig = useMemo(() => {
    return (
      PRINT_SIZE_OPTIONS.find((item) => item.id === selectedSize) ||
      PRINT_SIZE_OPTIONS[0]
    );
  }, [selectedSize]);

  const effectiveScale = useMemo(() => {
    return Number((slipScale * activeSizeConfig.scaleFactor).toFixed(2));
  }, [slipScale, activeSizeConfig.scaleFactor]);

  const handleSizeChange = (nextSize: PrintPresetSize) => {
    setSelectedSize(nextSize);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(PRINT_SIZE_STORAGE_KEY, nextSize);
      } catch {}
    }
  };

  const handleScaleChange = (value: number) => {
    setSlipScale(value);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(SLIP_SCALE_STORAGE_KEY, String(value));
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

  const handleWatermarkScaleChange = (value: number) => {
    setWatermarkScale(value);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(WATERMARK_SCALE_STORAGE_KEY, String(value));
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
          setShareFeedback("ওয়াটারমার্ক লোগো সেভ হয়েছে—সব স্লিপে বসবে।");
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
    setShareFeedback("ওয়াটারমার্ক লোগো সরানো হয়েছে।");
  };

  const toggleField = (key: keyof PrintFieldOptions) => {
    setFields((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const activeBanner = useMemo(() => {
    if (!isBannerEnabled) return "";
    return customBannerText.trim();
  }, [isBannerEnabled, customBannerText]);

  const slipRows = useMemo(() => {
    const rows: { icon: string; label: string; value: string }[] = [
      {
        icon: "▪",
        label: "ভোটারের নাম",
        value: voter.name || "-",
      },
    ];

    if (fields.serial && voter.serial) {
      rows.push({
        icon: "▪",
        label: "ভোটার সিরিয়াল নং",
        value: voter.serial,
      });
    }
    if (fields.fatherOrHusband && voter.fatherName) {
      rows.push({
        icon: "▪",
        label: "পিতা/স্বামী",
        value: voter.fatherName,
      });
    }
    if (fields.motherName && voter.motherName) {
      rows.push({
        icon: "▪",
        label: "মাতার নাম",
        value: voter.motherName,
      });
    }
    if (fields.address && voter.address) {
      rows.push({
        icon: "▪",
        label: "ঠিকানা",
        value: voter.address,
      });
    }

    return rows;
  }, [fields, voter]);

  const buildPlainSlipText = () => {
    const parts: string[] = [
      "ভোটার তথ্য স্লিপ",
      ...slipRows.map((item) => `${item.label} : ${item.value}`),
    ];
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

    const canvasWidth = Math.round(activeSizeConfig.previewWidthPx * 1.6);
    const padX = Math.max(16, Math.round(22 * effectiveScale));
    const padY = Math.max(16, Math.round(20 * effectiveScale));
    const contentWidth = canvasWidth - padX * 2;

    const tempCanvas = document.createElement("canvas");
    const tempCtx = tempCanvas.getContext("2d");
    if (!tempCtx) return null;

    const titleFontSize = Math.max(16, Math.round(22 * effectiveScale));
    const subFontSize = Math.max(11, Math.round(14 * effectiveScale));
    const labelFontSize = Math.max(12, Math.round(16 * effectiveScale));
    const valueFontSize = Math.max(12.5, Math.round(17 * effectiveScale));
    const bannerFontSize = Math.max(12, Math.round(15 * effectiveScale));
    const footerFontSize = Math.max(10, Math.round(12.5 * effectiveScale));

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

    const labelColW = Math.round(contentWidth * 0.42);
    const colonColW = Math.round(14 * effectiveScale);
    const valueColW =
      contentWidth - labelColW - colonColW - Math.round(22 * effectiveScale);

    const measuredRows = slipRows.map((r) => ({
      icon: r.icon,
      label: r.label,
      valueLines: wrapLines(r.value, `bold ${valueFontSize}px sans-serif`, valueColW),
    }));

    const rowsTotalHeight = measuredRows.reduce(
      (sum, item) =>
        sum +
        Math.max(labelFontSize + 6, item.valueLines.length * (valueFontSize + 6)) +
        Math.round(8 * effectiveScale),
      0
    );

    const headerHeight = Math.round(68 * effectiveScale);
    const bodyBoxHeight = Math.max(
      Math.round(110 * effectiveScale),
      rowsTotalHeight + Math.round(16 * effectiveScale)
    );
    const bannerHeight = activeBanner ? Math.round(34 * effectiveScale) : 0;
    const footerHeight = Math.round(26 * effectiveScale);
    const totalHeight =
      padY * 2 + headerHeight + bodyBoxHeight + bannerHeight + footerHeight;

    const canvas = document.createElement("canvas");
    canvas.width = canvasWidth;
    canvas.height = totalHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvasWidth, totalHeight);

    let y = padY;
    const pillH = Math.round(36 * effectiveScale);
    const pillR = pillH / 2;

    ctx.save();
    ctx.fillStyle = "#111111";
    ctx.beginPath();
    ctx.moveTo(padX + pillR, y);
    ctx.lineTo(canvasWidth - padX - pillR, y);
    ctx.quadraticCurveTo(canvasWidth - padX, y, canvasWidth - padX, y + pillR);
    ctx.lineTo(canvasWidth - padX, y + pillH - pillR);
    ctx.quadraticCurveTo(
      canvasWidth - padX,
      y + pillH,
      canvasWidth - padX - pillR,
      y + pillH
    );
    ctx.lineTo(padX + pillR, y + pillH);
    ctx.quadraticCurveTo(padX, y + pillH, padX, y + pillH - pillR);
    ctx.lineTo(padX, y + pillR);
    ctx.quadraticCurveTo(padX, y, padX + pillR, y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `bold ${titleFontSize}px sans-serif`;
    ctx.fillText(
      "ভোটার তথ্য স্লিপ",
      canvasWidth / 2,
      y + pillH / 2 + 1,
      contentWidth - 16
    );
    ctx.restore();

    ctx.fillStyle = "#111111";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.font = `bold ${subFontSize}px sans-serif`;
    ctx.fillText(
      "নির্বাচন কমিশনের তথ্য অনুযায়ী যাচাই করুন",
      canvasWidth / 2,
      y + pillH + Math.round(6 * effectiveScale),
      contentWidth
    );

    y += headerHeight;
    const bodyStartY = y;

    if (watermarkUrl) {
      const logoImg = await loadImageElement(watermarkUrl);
      if (logoImg) {
        const maxLogoW = contentWidth * 0.56 * watermarkScale;
        const maxLogoH = bodyBoxHeight * 0.78 * watermarkScale;
        const ratio = Math.min(maxLogoW / logoImg.width, maxLogoH / logoImg.height);
        const drawW = logoImg.width * ratio;
        const drawH = logoImg.height * ratio;
        const drawX = (canvasWidth - drawW) / 2;
        const drawY = bodyStartY + (bodyBoxHeight - drawH) / 2;

        ctx.save();
        ctx.globalAlpha = watermarkOpacity;
        ctx.drawImage(logoImg, drawX, drawY, drawW, drawH);
        ctx.restore();
      }
    }

    let rowY = bodyStartY + Math.round(6 * effectiveScale);
    for (const item of measuredRows) {
      const iconX = padX;
      const labelStartX = padX + Math.round(18 * effectiveScale);
      const colonX = padX + labelColW;
      const valStartX = colonX + colonColW;

      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillStyle = "#111111";
      ctx.font = `bold ${labelFontSize}px sans-serif`;
      ctx.fillText(item.icon, iconX, rowY);
      ctx.fillText(item.label, labelStartX, rowY);
      ctx.fillText(":", colonX, rowY);

      ctx.font = `bold ${valueFontSize}px sans-serif`;
      let vLineY = rowY;
      for (const vLine of item.valueLines) {
        ctx.fillText(vLine, valStartX, vLineY);
        vLineY += valueFontSize + 6;
      }

      const blockH = Math.max(
        labelFontSize + 6,
        item.valueLines.length * (valueFontSize + 6)
      );
      rowY += blockH + Math.round(8 * effectiveScale);
    }

    y = bodyStartY + bodyBoxHeight;

    if (activeBanner) {
      ctx.strokeStyle = "#111111";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(padX, y + bannerHeight / 2);
      ctx.lineTo(padX + Math.round(24 * effectiveScale), y + bannerHeight / 2);
      ctx.moveTo(canvasWidth - padX - Math.round(24 * effectiveScale), y + bannerHeight / 2);
      ctx.lineTo(canvasWidth - padX, y + bannerHeight / 2);
      ctx.stroke();

      ctx.fillStyle = "#111111";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `bold ${bannerFontSize}px sans-serif`;
      ctx.fillText(
        activeBanner,
        canvasWidth / 2,
        y + bannerHeight / 2,
        contentWidth - Math.round(60 * effectiveScale)
      );
      y += bannerHeight;
    }

    ctx.fillStyle = "#333333";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `${footerFontSize}px sans-serif`;
    ctx.fillText("Developed by Rakib Hasan", canvasWidth / 2, y + footerHeight / 2);

    return await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((blob) => resolve(blob), "image/png");
    });
  };

  const handleCustomPrint = () => {
    const printWidthMm = activeSizeConfig.contentWidthMm;
    const s = effectiveScale;
    const maxLogoWPercent = Math.min(95, Math.round(62 * watermarkScale));
    const maxLogoHPercent = Math.min(95, Math.round(78 * watermarkScale));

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
            max-width: ${maxLogoWPercent}%;
            max-height: ${maxLogoHPercent}%;
            opacity: ${watermarkOpacity};
            pointer-events: none;
            z-index: 0;
          "
        />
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
            size: ${activeSizeConfig.paperCssSize};
            margin: 1.5mm;
          }
          * {
            box-sizing: border-box;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          body {
            font-family: "Noto Sans Bengali", "Hind Siliguri", Arial, sans-serif;
            width: ${printWidthMm}mm;
            margin: 0 auto;
            padding: 1.5mm;
            color: #000000;
            background: #ffffff;
            filter: grayscale(100%);
          }
          .title-pill {
            background: #000000;
            color: #ffffff;
            font-size: ${(12 * s).toFixed(1)}px;
            font-weight: 900;
            padding: ${(3 * s).toFixed(1)}px ${(10 * s).toFixed(1)}px;
            border-radius: 9999px;
            text-align: center;
            line-height: 1.25;
          }
          .sub-title {
            margin-top: ${(3 * s).toFixed(1)}px;
            font-size: ${(8.8 * s).toFixed(1)}px;
            font-weight: 700;
            color: #000000;
            text-align: center;
            line-height: 1.25;
          }
          .middle-watermark-zone {
            position: relative;
            margin-top: ${(5 * s).toFixed(1)}px;
            padding: ${(3 * s).toFixed(1)}px 0;
            overflow: hidden;
          }
          .info-table {
            position: relative;
            z-index: 1;
            width: 100%;
            border-collapse: collapse;
          }
          .info-table td {
            vertical-align: top;
            padding: ${(2.5 * s).toFixed(1)}px 1px;
            font-size: ${(10.2 * s).toFixed(1)}px;
            line-height: 1.35;
            color: #000000;
          }
          .lbl-cell {
            width: 44%;
            font-weight: 700;
          }
          .col-cell {
            width: 5%;
            font-weight: 900;
            text-align: center;
          }
          .val-cell {
            width: 51%;
            font-weight: 900;
            word-break: break-word;
          }
          .banner-row {
            margin-top: ${(6 * s).toFixed(1)}px;
            padding-top: ${(4 * s).toFixed(1)}px;
            border-top: 1px dashed #000000;
            text-align: center;
            font-size: ${(9.5 * s).toFixed(1)}px;
            font-weight: 800;
            color: #000000;
            line-height: 1.3;
          }
          .slip-footer {
            margin-top: ${(4 * s).toFixed(1)}px;
            text-align: center;
            font-size: ${(8 * s).toFixed(1)}px;
            color: #222222;
          }
        </style>
      </head>
      <body>
        <div class="title-pill">ভোটার তথ্য স্লিপ</div>
        <div class="sub-title">নির্বাচন কমিশনের তথ্য অনুযায়ী যাচাই করুন</div>
        <div class="middle-watermark-zone">
          ${watermarkBlock}
          <table class="info-table">
            <tbody>
              ${slipRows
                .map(
                  (r) => `
                    <tr>
                      <td class="lbl-cell">${r.icon} ${r.label}</td>
                      <td class="col-cell">:</td>
                      <td class="val-cell">${r.value}</td>
                    </tr>
                  `
                )
                .join("")}
            </tbody>
          </table>
        </div>
        ${activeBanner ? `<div class="banner-row">${activeBanner}</div>` : ""}
        <div class="slip-footer">Developed by Rakib Hasan</div>
        <script>
          window.onload = function () {
            window.print();
          };
        </script>
      </body>
      </html>
    `;

    const printWindow = window.open("", "_blank", "width=440,height=660");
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
        ? new File([blob], `${safeName}_${selectedSize}_slip.png`, { type: "image/png" })
        : null;

      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        if (
          file &&
          typeof navigator.canShare === "function" &&
          navigator.canShare({ files: [file] })
        ) {
          await navigator.share({
            title: `ভোটার তথ্য স্লিপ - ${voter.name || ""}`,
            text: textToShare,
            files: [file],
          });
          setShareFeedback("স্লিপের ছবি শেয়ার মেনুতে পাঠানো হয়েছে।");
          return;
        }

        await navigator.share({
          title: `ভোটার তথ্য স্লিপ - ${voter.name || ""}`,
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

  const previewWidthPx = Math.round(activeSizeConfig.previewWidthPx * slipScale);
  const previewLogoMaxH = Math.min(95, Math.round(82 * watermarkScale));
  const previewLogoMaxW = Math.min(95, Math.round(70 * watermarkScale));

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

        {/* প্রিন্ট সাইজ ড্রপডাউন (সেভ থাকবে) ও স্কেল স্লাইডার */}
        <div className="mb-4 rounded-2xl border border-emerald-200/80 bg-emerald-50/45 p-3">
          <div className="flex items-center justify-between gap-2 mb-2">
            <label
              htmlFor="print-size-dropdown"
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-800"
            >
              <Maximize2 className="h-3.5 w-3.5 text-emerald-700" />
              <span>প্রিন্ট সাইজ (সেভ থাকবে):</span>
            </label>
          </div>

          <select
            id="print-size-dropdown"
            value={selectedSize}
            onChange={(e) => handleSizeChange(e.target.value as PrintPresetSize)}
            className="w-full rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-extrabold text-slate-900 focus:border-emerald-700 focus:outline-none mb-3 cursor-pointer"
          >
            {PRINT_SIZE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>

          <div className="flex items-center justify-between gap-2.5 pt-2 border-t border-emerald-200/70">
            <span className="text-[11px] font-bold text-slate-700 shrink-0">
              টেক্সট ও সাইজ (Auto):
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

        {/* নিচের স্লোগান / বার্তা সেকশন */}
        <div className="mb-4 rounded-2xl border border-amber-200/90 bg-amber-50/50 p-3">
          <div className="flex items-center justify-between gap-2 mb-2">
            <label
              htmlFor="custom-slip-banner"
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-950"
            >
              <MessageSquarePlus className="h-3.5 w-3.5 text-amber-700" />
              <span>নিচের স্লোগান / বার্তা:</span>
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
            placeholder="যেমন: ভোট দিন, আপনার অধিকার নিশ্চিত করুন"
            className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-bold text-slate-900 placeholder-slate-400 focus:border-emerald-600 focus:outline-none"
          />
        </div>

        {/* মাঝের ওয়াটারমার্ক লোগো সেকশন (সাইজ ও হালকা/গাঢ় অটো সেভ) */}
        <div className="mb-4 rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-3">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-extrabold text-emerald-950">
              মাঝের ওয়াটারমার্ক লোগো (সেভ থাকবে):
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
                <span>{watermarkUrl ? "বদলান" : "লোগো আপলোড"}</span>
              </button>

              {watermarkUrl && (
                <button
                  type="button"
                  onClick={handleRemoveMarka}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-700 text-[11px] font-bold transition cursor-pointer"
                  title="লোগো মুছুন"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {watermarkUrl ? (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <img
                    src={watermarkUrl}
                    alt="ওয়াটারমার্ক প্রিভিউ"
                    className="h-8 w-8 rounded-lg object-contain bg-white border border-emerald-200 p-0.5 shrink-0 grayscale"
                  />
                  <span className="text-[11px] font-semibold text-emerald-900 truncate">
                    ওয়াটারমার্ক সেভ আছে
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

              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-emerald-200/60">
                <span className="text-[10px] font-bold text-slate-700 shrink-0">
                  লোগো ছোট/বড়:
                </span>
                <input
                  type="range"
                  min={0.4}
                  max={1.5}
                  step={0.05}
                  value={watermarkScale}
                  onChange={(e) => handleWatermarkScaleChange(Number(e.target.value))}
                  className="w-24 accent-emerald-700 cursor-pointer"
                />
                <span className="text-[10px] font-mono font-extrabold text-emerald-900 w-10 text-right shrink-0">
                  {Math.round(watermarkScale * 100)}%
                </span>
              </div>
            </div>
          ) : (
            <p className="text-[11px] text-slate-600">
              লোগো আপলোড করলে স্লিপের মাঝের তথ্যের পেছনে সাদা-কালো ওয়াটারমার্ক হিসেবে বসবে।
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

        {/* লাইভ সাদা-কালো স্লিপ প্রিভিউ */}
        <div className="mb-4 rounded-2xl border border-emerald-200/80 bg-slate-100/80 p-3.5 flex justify-center overflow-x-auto">
          <div
            style={{ width: `${previewWidthPx}px` }}
            className="shrink-0 bg-white text-black border border-black/30 rounded-xl p-3.5 shadow-sm transition-all grayscale"
          >
            <div
              style={{ fontSize: `${Math.max(12, Math.round(15 * effectiveScale))}px` }}
              className="rounded-full bg-black text-white font-black py-1 px-3 text-center leading-tight"
            >
              ভোটার তথ্য স্লিপ
            </div>
            <p
              style={{ fontSize: `${Math.max(8.5, Math.round(10 * effectiveScale))}px` }}
              className="mt-1 font-bold text-black text-center leading-tight"
            >
              নির্বাচন কমিশনের তথ্য অনুযায়ী যাচাই করুন
            </p>

            {/* মাঝের তথ্য অংশ ও ওয়াটারমার্ক */}
            <div
              style={{
                minHeight: `${Math.round(92 * effectiveScale)}px`,
                fontSize: `${Math.max(10, Math.round(11.5 * effectiveScale))}px`,
              }}
              className="relative mt-2 py-1.5 overflow-hidden space-y-1.5 leading-snug"
            >
              {watermarkUrl && (
                <img
                  src={watermarkUrl}
                  alt="Watermark Preview"
                  style={{
                    opacity: watermarkOpacity,
                    maxHeight: `${previewLogoMaxH}%`,
                    maxWidth: `${previewLogoMaxW}%`,
                  }}
                  className="pointer-events-none absolute inset-0 m-auto object-contain z-0 transition-all"
                />
              )}

              <div className="relative z-10 space-y-1.5">
                {slipRows.map((row) => (
                  <div key={row.label} className="grid grid-cols-12 gap-1 items-start">
                    <span className="col-span-5 font-bold text-black flex items-center gap-1">
                      <span>{row.icon}</span>
                      <span className="truncate">{row.label}</span>
                    </span>
                    <span className="col-span-1 font-extrabold text-center text-black">:</span>
                    <span className="col-span-6 font-extrabold text-black break-words">
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {activeBanner && (
              <div
                style={{ fontSize: `${Math.max(9.5, Math.round(11 * effectiveScale))}px` }}
                className="mt-2 pt-1.5 border-t border-dashed border-black text-center font-extrabold text-black leading-snug"
              >
                {activeBanner}
              </div>
            )}

            <p
              style={{ fontSize: `${Math.max(8, Math.round(9.5 * effectiveScale))}px` }}
              className="mt-1.5 text-center text-neutral-700"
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
