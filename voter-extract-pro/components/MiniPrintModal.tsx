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

  const slipRows = useMemo(() => {
    const rows: { icon: string; label: string; value: string }[] = [];

    rows.push({
      icon: "👤",
      label: "ভোটারের নাম",
      value: voter.name || "-",
    });

    if (fields.serial && voter.serial) {
      rows.push({
        icon: "🔢",
        label: "ভোটার সিরিয়াল নং",
        value: voter.serial,
      });
    }
    if (fields.fatherOrHusband && voter.fatherName) {
      rows.push({
        icon: "👨",
        label: "পিতা/স্বামী",
        value: voter.fatherName,
      });
    }
    if (fields.motherName && voter.motherName) {
      rows.push({
        icon: "👩",
        label: "মাতার নাম",
        value: voter.motherName,
      });
    }
    if (fields.address && voter.address) {
      rows.push({
        icon: "📍",
        label: "ঠিকানা",
        value: voter.address,
      });
    }

    return rows;
  }, [fields, voter]);

  const effectiveScale = isTwoByOneLayout ? Math.max(0.85, slipScale) : slipScale;

  const buildPlainSlipText = () => {
    const parts: string[] = [
      "ভোটার তথ্য স্লিপ",
      activeCandidateTitle,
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

    const baseWidth = isTwoByOneLayout
      ? paperWidth === "58mm"
        ? 480
        : 600
      : paperWidth === "58mm"
      ? 400
      : 540;
    const canvasWidth = Math.round(baseWidth * effectiveScale);
    const padX = Math.max(14, Math.round(20 * effectiveScale));
    const padY = Math.max(14, Math.round(18 * effectiveScale));
    const contentWidth = canvasWidth - padX * 2;

    const tempCanvas = document.createElement("canvas");
    const tempCtx = tempCanvas.getContext("2d");
    if (!tempCtx) return null;

    const titleFontSize = Math.max(15, Math.round(22 * effectiveScale));
    const subFontSize = Math.max(10, Math.round(13.5 * effectiveScale));
    const labelFontSize = Math.max(11, Math.round(16 * effectiveScale));
    const valueFontSize = Math.max(11.5, Math.round(17 * effectiveScale));
    const bannerFontSize = Math.max(11, Math.round(15 * effectiveScale));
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
    const valueColW = contentWidth - labelColW - colonColW - Math.round(24 * effectiveScale);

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

    const headerHeight = Math.round(78 * effectiveScale);
    const bannerHeight = activeBanner ? Math.round(34 * effectiveScale) : 0;
    const footerHeight = Math.round(28 * effectiveScale);
    const totalHeight = padY * 2 + headerHeight + rowsTotalHeight + bannerHeight + footerHeight;

    const canvas = document.createElement("canvas");
    canvas.width = canvasWidth;
    canvas.height = totalHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.fillStyle = "#fcf6f2";
    ctx.fillRect(0, 0, canvasWidth, totalHeight);

    let y = padY;

    const badgeRadius = Math.round(24 * effectiveScale);
    const badgeCenterX = padX + badgeRadius;
    const badgeCenterY = y + badgeRadius;

    ctx.save();
    ctx.beginPath();
    ctx.arc(badgeCenterX, badgeCenterY, badgeRadius, 0, Math.PI * 2);
    ctx.strokeStyle = "#4b2c2a";
    ctx.lineWidth = Math.max(1.5, 2 * effectiveScale);
    ctx.stroke();

    if (watermarkUrl) {
      const logoImg = await loadImageElement(watermarkUrl);
      if (logoImg) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(badgeCenterX, badgeCenterY, badgeRadius - 3, 0, Math.PI * 2);
        ctx.clip();
        ctx.globalAlpha = Math.max(0.55, watermarkOpacity * 4);
        const r = Math.min((badgeRadius * 1.6) / logoImg.width, (badgeRadius * 1.6) / logoImg.height);
        const dw = logoImg.width * r;
        const dh = logoImg.height * r;
        ctx.drawImage(logoImg, badgeCenterX - dw / 2, badgeCenterY - dh / 2, dw, dh);
        ctx.restore();
      }
    } else {
      ctx.fillStyle = "#4b2c2a";
      ctx.font = `bold ${Math.round(11 * effectiveScale)}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(activeCandidateTitle.split(" ")[0], badgeCenterX, badgeCenterY);
    }
    ctx.restore();

    const pillLeft = padX + badgeRadius * 2 + Math.round(10 * effectiveScale);
    const pillW = Math.max(Math.round(140 * effectiveScale), canvasWidth - padX - pillLeft);
    const pillH = Math.round(36 * effectiveScale);
    const pillR = pillH / 2;

    ctx.save();
    ctx.fillStyle = "#5c3432";
    ctx.beginPath();
    ctx.moveTo(pillLeft + pillR, y);
    ctx.lineTo(pillLeft + pillW - pillR, y);
    ctx.quadraticCurveTo(pillLeft + pillW, y, pillLeft + pillW, y + pillR);
    ctx.lineTo(pillLeft + pillW, y + pillH - pillR);
    ctx.quadraticCurveTo(pillLeft + pillW, y + pillH, pillLeft + pillW - pillR, y + pillH);
    ctx.lineTo(pillLeft + pillR, y + pillH);
    ctx.quadraticCurveTo(pillLeft, y + pillH, pillLeft, y + pillH - pillR);
    ctx.lineTo(pillLeft, y + pillR);
    ctx.quadraticCurveTo(pillLeft, y, pillLeft + pillR, y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `bold ${titleFontSize}px sans-serif`;
    ctx.fillText("ভোটার তথ্য স্লিপ", pillLeft + pillW / 2, y + pillH / 2 + 1, pillW - 16);
    ctx.restore();

    ctx.fillStyle = "#4b2c2a";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.font = `bold ${subFontSize}px sans-serif`;
    ctx.fillText(
      `${activeCandidateTitle} • তথ্য যাচাই করুন`,
      pillLeft + pillW / 2,
      y + pillH + Math.round(6 * effectiveScale),
      pillW
    );

    y += headerHeight;

    let rowY = y + Math.round(4 * effectiveScale);
    for (const item of measuredRows) {
      const iconX = padX;
      const labelStartX = padX + Math.round(24 * effectiveScale);
      const colonX = padX + labelColW;
      const valStartX = colonX + colonColW;

      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillStyle = "#4b2c2a";
      ctx.font = `${labelFontSize}px sans-serif`;
      ctx.fillText(item.icon, iconX, rowY);
      ctx.fillText(item.label, labelStartX, rowY);

      ctx.font = `bold ${labelFontSize}px sans-serif`;
      ctx.fillText(":", colonX, rowY);

      ctx.fillStyle = "#1e1b18";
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

    y = rowY + Math.round(4 * effectiveScale);

    if (activeBanner) {
      ctx.strokeStyle = "#5c3432";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(padX, y + bannerHeight / 2);
      ctx.lineTo(padX + Math.round(28 * effectiveScale), y + bannerHeight / 2);
      ctx.moveTo(canvasWidth - padX - Math.round(28 * effectiveScale), y + bannerHeight / 2);
      ctx.lineTo(canvasWidth - padX, y + bannerHeight / 2);
      ctx.stroke();

      ctx.fillStyle = "#3b201f";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `bold ${bannerFontSize}px sans-serif`;
      ctx.fillText(
        activeBanner,
        canvasWidth / 2,
        y + bannerHeight / 2,
        contentWidth - Math.round(70 * effectiveScale)
      );
      y += bannerHeight;
    }

    ctx.fillStyle = "#64748b";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `${footerFontSize}px sans-serif`;
    ctx.fillText("Developed by Rakib Hasan", canvasWidth / 2, y + footerHeight / 2);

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
    const s = effectiveScale;

    const badgeInner = watermarkUrl
      ? `<img src="${watermarkUrl}" alt="Marka" style="width:100%;height:100%;object-fit:contain;border-radius:9999px;" />`
      : `<span style="font-size:${(8 * s).toFixed(1)}px;font-weight:900;color:#4b2c2a;">${activeCandidateTitle.split(" ")[0]}</span>`;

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
          * { box-sizing: border-box; }
          body {
            font-family: "Noto Sans Bengali", "Hind Siliguri", Arial, sans-serif;
            width: ${printWidthMm}mm;
            margin: 0 auto;
            padding: 1.5mm;
            color: #1e1b18;
            background: #fcf6f2;
          }
          .slip-head {
            display: flex;
            align-items: center;
            gap: ${(6 * s).toFixed(1)}px;
            margin-bottom: ${(6 * s).toFixed(1)}px;
          }
          .mark-circle {
            width: ${(28 * s).toFixed(1)}px;
            height: ${(28 * s).toFixed(1)}px;
            border-radius: 9999px;
            border: 1.5px solid #4b2c2a;
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
            overflow: hidden;
            background: #ffffff;
          }
          .head-right {
            flex: 1;
            min-width: 0;
            text-align: center;
          }
          .title-pill {
            background: #5c3432;
            color: #ffffff;
            font-size: ${(12 * s).toFixed(1)}px;
            font-weight: 900;
            padding: ${(2.5 * s).toFixed(1)}px ${(8 * s).toFixed(1)}px;
            border-radius: 9999px;
            line-height: 1.2;
          }
          .sub-title {
            margin-top: ${(2 * s).toFixed(1)}px;
            font-size: ${(8.2 * s).toFixed(1)}px;
            font-weight: 700;
            color: #4b2c2a;
            line-height: 1.2;
          }
          .info-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: ${(4 * s).toFixed(1)}px;
          }
          .info-table td {
            vertical-align: top;
            padding: ${(2.2 * s).toFixed(1)}px 1px;
            font-size: ${(10 * s).toFixed(1)}px;
            line-height: 1.3;
          }
          .lbl-cell {
            width: 44%;
            font-weight: 700;
            color: #4b2c2a;
          }
          .col-cell {
            width: 5%;
            font-weight: 800;
            text-align: center;
          }
          .val-cell {
            width: 51%;
            font-weight: 800;
            color: #111827;
            word-break: break-word;
          }
          .banner-row {
            margin-top: ${(6 * s).toFixed(1)}px;
            padding-top: ${(4 * s).toFixed(1)}px;
            border-top: 1px dashed #5c3432;
            text-align: center;
            font-size: ${(9.2 * s).toFixed(1)}px;
            font-weight: 800;
            color: #3b201f;
            line-height: 1.25;
          }
          .slip-footer {
            margin-top: ${(4 * s).toFixed(1)}px;
            text-align: center;
            font-size: ${(8 * s).toFixed(1)}px;
            color: #64748b;
          }
        </style>
      </head>
      <body>
        <div class="slip-head">
          <div class="mark-circle">${badgeInner}</div>
          <div class="head-right">
            <div class="title-pill">ভোটার তথ্য স্লিপ</div>
            <div class="sub-title">${activeCandidateTitle} • তথ্য যাচাই করুন</div>
          </div>
        </div>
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

  const previewBaseWidthPx = isTwoByOneLayout
    ? paperWidth === "58mm"
      ? 280
      : 320
    : paperWidth === "58mm"
    ? 248
    : 296;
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

        {/* পদ নির্বাচন (অটো সেভ) */}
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

        {/* মার্কা / লোগো সেকশন */}
        <div className="mb-4 rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-3">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-extrabold text-emerald-950">
              মার্কা / লোগো (বৃত্তাকার হেডারে বসবে):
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
                  className="h-8 w-8 rounded-full object-contain bg-white border border-emerald-200 p-0.5 shrink-0"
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
              মার্কা/লোগো আপলোড করলে স্লিপের বাম দিকের গোলাকার ব্যাজে স্বয়ংক্রিয়ভাবে বসবে।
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

        {/* লাইভ ভোটার তথ্য স্লিপ প্রিভিউ */}
        <div className="mb-4 rounded-2xl border border-emerald-200/80 bg-slate-100/80 p-3.5 flex justify-center overflow-x-auto">
          <div
            style={{ width: `${previewWidthPx}px` }}
            className="shrink-0 bg-[#fcf6f2] text-[#1e1b18] border border-[#5c3432]/30 rounded-xl p-3.5 shadow-sm transition-all"
          >
            {/* হেডার: বামে বৃত্তাকার লোগো, ডানে পিল ব্যাজ ও সাবটাইটেল */}
            <div className="flex items-center gap-2.5 pb-2">
              <div
                style={{
                  width: `${Math.round(42 * effectiveScale)}px`,
                  height: `${Math.round(42 * effectiveScale)}px`,
                }}
                className="rounded-full border-2 border-[#4b2c2a] bg-white flex items-center justify-center shrink-0 overflow-hidden"
              >
                {watermarkUrl ? (
                  <img
                    src={watermarkUrl}
                    alt="মার্কা"
                    className="h-full w-full object-contain p-0.5"
                  />
                ) : (
                  <span
                    style={{ fontSize: `${Math.max(8.5, Math.round(9.5 * effectiveScale))}px` }}
                    className="font-black text-[#4b2c2a] text-center leading-tight px-0.5"
                  >
                    {activeCandidateTitle.split(" ")[0]}
                  </span>
                )}
              </div>

              <div className="flex-1 min-w-0 text-center">
                <div
                  style={{ fontSize: `${Math.max(12, Math.round(15 * effectiveScale))}px` }}
                  className="rounded-full bg-[#5c3432] text-white font-black py-1 px-3 leading-tight"
                >
                  ভোটার তথ্য স্লিপ
                </div>
                <p
                  style={{ fontSize: `${Math.max(8.5, Math.round(10 * effectiveScale))}px` }}
                  className="mt-1 font-bold text-[#4b2c2a] leading-tight truncate"
                >
                  {activeCandidateTitle} • তথ্য যাচাই করুন
                </p>
              </div>
            </div>

            {/* তথ্য তালিকা */}
            <div
              style={{ fontSize: `${Math.max(10, Math.round(11.5 * effectiveScale))}px` }}
              className="mt-1 space-y-1.5 leading-snug"
            >
              {slipRows.map((row) => (
                <div key={row.label} className="grid grid-cols-12 gap-1 items-start">
                  <span className="col-span-5 font-bold text-[#4b2c2a] flex items-center gap-1">
                    <span>{row.icon}</span>
                    <span className="truncate">{row.label}</span>
                  </span>
                  <span className="col-span-1 font-extrabold text-center">:</span>
                  <span className="col-span-6 font-extrabold text-slate-900 break-words">
                    {row.value}
                  </span>
                </div>
              ))}
            </div>

            {activeBanner && (
              <div
                style={{ fontSize: `${Math.max(9.5, Math.round(11 * effectiveScale))}px` }}
                className="mt-3 pt-1.5 border-t border-dashed border-[#5c3432] text-center font-extrabold text-[#3b201f] leading-snug"
              >
                {activeBanner}
              </div>
            )}

            <p
              style={{ fontSize: `${Math.max(8, Math.round(9.5 * effectiveScale))}px` }}
              className="mt-1.5 text-center text-slate-500"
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
