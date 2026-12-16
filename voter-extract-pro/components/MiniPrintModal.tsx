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
const CANDIDATE_NAME_STORAGE_KEY = "voter_mini_print_candidate_name_v1";

const ROLE_OPTIONS: { id: CandidateRole; label: string; bnTitle: string }[] = [
  { id: "member", label: "মেম্বার", bnTitle: "মেম্বার" },
  { id: "chairman", label: "চেয়ারম্যান", bnTitle: "চেয়ারম্যান" },
  { id: "mp", label: "সংসদ সদস্য", bnTitle: "সংসদ সদস্য" },
];

export default function MiniPrintModal({
  voter,
  onClose,
}: MiniPrintModalProps) {
  const [paperWidth, setPaperWidth] = useState<PaperWidth>("58mm");
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [watermarkUrl, setWatermarkUrl] = useState<string | null>(null);
  const [watermarkOpacity, setWatermarkOpacity] = useState<number>(0.14);

  const [candidateRole, setCandidateRole] = useState<CandidateRole>("member");
  const [candidateName, setCandidateName] = useState<string>("");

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

    const savedRole = window.localStorage.getItem(CANDIDATE_ROLE_STORAGE_KEY);
    if (savedRole === "member" || savedRole === "chairman" || savedRole === "mp") {
      setCandidateRole(savedRole);
    }

    const savedCandidateName = window.localStorage.getItem(CANDIDATE_NAME_STORAGE_KEY);
    if (savedCandidateName !== null) {
      setCandidateName(savedCandidateName);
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

  const handleSelectRole = (role: CandidateRole) => {
    setCandidateRole(role);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(CANDIDATE_ROLE_STORAGE_KEY, role);
      } catch {}
    }
  };

  const handleCandidateNameChange = (value: string) => {
    setCandidateName(value);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(CANDIDATE_NAME_STORAGE_KEY, value);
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

  const activeRoleTitle = useMemo(() => {
    return ROLE_OPTIONS.find((r) => r.id === candidateRole)?.bnTitle || "মেম্বার";
  }, [candidateRole]);

  const activeCandidateLine = useMemo(() => {
    const cleanName = candidateName.trim();
    if (!cleanName) return "";
    return `${activeRoleTitle}: ${cleanName}`;
  }, [activeRoleTitle, candidateName]);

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

  const buildPlainSlipText = () => {
    const nameLine = `নাম: ${voter.name || "-"}`;
    const bodyLines = slipLines.map((item) => `${item.label}: ${item.value}`);
    const parts = [nameLine, ...bodyLines];
    if (activeCandidateLine) {
      parts.push(activeCandidateLine);
    }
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

    const canvasWidth = paperWidth === "58mm" ? 384 : 576;
    const padding = 24;
    const contentWidth = canvasWidth - padding * 2;

    const tempCanvas = document.createElement("canvas");
    const tempCtx = tempCanvas.getContext("2d");
    if (!tempCtx) return null;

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

    const nameText = voter.name || "নাম নেই";
    const wrappedName = wrapLines(nameText, "bold 28px sans-serif", contentWidth);

    const wrappedRows = slipLines.map((item) => ({
      lines: wrapLines(`${item.label}: ${item.value}`, "20px sans-serif", contentWidth),
    }));

    const wrappedCandidate = activeCandidateLine
      ? wrapLines(activeCandidateLine, "bold 20px sans-serif", contentWidth)
      : [];

    const wrappedBanner = activeBanner
      ? wrapLines(activeBanner, "bold 21px sans-serif", contentWidth)
      : [];

    const nameSectionHeight = wrappedName.length * 36 + 16;
    const rowsHeight = wrappedRows.reduce((sum, r) => sum + r.lines.length * 28 + 8, 0);
    const middleBandHeight = Math.max(120, rowsHeight + 24);
    const footerBoxLines = [...wrappedCandidate, ...wrappedBanner];
    const footerBoxHeight = footerBoxLines.length > 0 ? footerBoxLines.length * 29 + 22 : 0;
    const totalHeight = padding * 2 + nameSectionHeight + middleBandHeight + footerBoxHeight + 54;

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
    ctx.font = "bold 28px sans-serif";
    for (const line of wrappedName) {
      ctx.fillText(line, padding, y + 24);
      y += 36;
    }

    y += 8;
    const topDashY = y;
    ctx.beginPath();
    ctx.setLineDash([6, 4]);
    ctx.moveTo(padding, topDashY);
    ctx.lineTo(canvasWidth - padding, topDashY);
    ctx.stroke();
    ctx.setLineDash([]);

    const middleStartY = topDashY + 12;
    const middleEndY = middleStartY + middleBandHeight;

    if (watermarkUrl) {
      const logoImg = await loadImageElement(watermarkUrl);
      if (logoImg) {
        const maxLogoW = contentWidth * 0.58;
        const maxLogoH = Math.max(70, middleBandHeight * 0.78);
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

    let rowY = middleStartY + 4;
    ctx.fillStyle = "#000000";
    ctx.textAlign = "left";
    ctx.font = "20px sans-serif";
    for (const row of wrappedRows) {
      for (const line of row.lines) {
        ctx.fillText(line, padding, rowY + 18);
        rowY += 28;
      }
      rowY += 8;
    }

    y = middleEndY;
    ctx.beginPath();
    ctx.setLineDash([6, 4]);
    ctx.moveTo(padding, y);
    ctx.lineTo(canvasWidth - padding, y);
    ctx.stroke();
    ctx.setLineDash([]);

    if (footerBoxLines.length > 0) {
      y += 24;
      ctx.textAlign = "center";
      ctx.fillStyle = "#000000";

      for (const line of wrappedCandidate) {
        ctx.font = "bold 20px sans-serif";
        ctx.fillText(line, canvasWidth / 2, y);
        y += 28;
      }

      for (const line of wrappedBanner) {
        ctx.font = "bold 21px sans-serif";
        ctx.fillText(line, canvasWidth / 2, y);
        y += 30;
      }

      y += 2;
      ctx.beginPath();
      ctx.setLineDash([6, 4]);
      ctx.moveTo(padding, y);
      ctx.lineTo(canvasWidth - padding, y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    y += 24;
    ctx.textAlign = "center";
    ctx.font = "15px sans-serif";
    ctx.fillStyle = "#334155";
    ctx.fillText("Developed by Rakib Hasan", canvasWidth / 2, y);

    return await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((blob) => resolve(blob), "image/png");
    });
  };

  const handleCustomPrint = () => {
    const printWidthCss = paperWidth === "58mm" ? "54mm" : "76mm";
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
            max-width: 65%;
            max-height: 75%;
            opacity: ${watermarkOpacity};
            pointer-events: none;
            z-index: 0;
          "
        />
      `
      : "";

    const extraLinesHtml = [
      activeCandidateLine
        ? `<div style="font-size: 12px; font-weight: 800; margin-bottom: 2px;">${activeCandidateLine}</div>`
        : "",
      activeBanner
        ? `<div style="font-size: 12px; font-weight: 800; margin-top: 2px;">${activeBanner}</div>`
        : "",
    ]
      .filter(Boolean)
      .join("");

    const extraBoxBlock = extraLinesHtml
      ? `
        <div style="
          margin-top: 6px;
          padding: 5px 4px;
          border-bottom: 1px dashed #000;
          text-align: center;
          line-height: 1.35;
        ">
          ${extraLinesHtml}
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
            size: ${paperWidth} auto;
            margin: 2mm;
          }
          body {
            position: relative;
            font-family: "Noto Sans Bengali", "Hind Siliguri", Arial, sans-serif;
            width: ${printWidthCss};
            margin: 0 auto;
            padding: 2mm 0;
            color: #000000;
            background: #ffffff;
          }
          .slip-content {
            position: relative;
            z-index: 1;
          }
          .voter-name {
            font-size: 16px;
            font-weight: 900;
            margin-bottom: 6px;
            padding-bottom: 5px;
            border-bottom: 1px dashed #000;
            line-height: 1.3;
          }
          .middle-zone {
            position: relative;
            min-height: 34mm;
            padding: 4px 0 6px;
            border-bottom: 1px dashed #000;
          }
          .middle-rows {
            position: relative;
            z-index: 1;
          }
          .row {
            font-size: 12px;
            line-height: 1.45;
            margin-bottom: 4px;
            word-break: break-word;
          }
          .label {
            font-weight: 700;
          }
          .slip-footer {
            margin-top: 8px;
            padding-top: 4px;
            text-align: center;
            font-size: 10px;
            color: #334155;
          }
        </style>
      </head>
      <body>
        <div class="slip-content">
          <div class="voter-name">${voter.name || "নাম নেই"}</div>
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
          ${extraBoxBlock}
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

    const printWindow = window.open("", "_blank", "width=360,height=600");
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

        {/* পেপার সাইজ নির্বাচন */}
        <div className="mb-4">
          <p className="text-xs font-extrabold text-slate-700 mb-2">
            মিনি প্রিন্টার পেপার সাইজ:
          </p>
          <div className="grid grid-cols-2 gap-2">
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
        </div>

        {/* পদ নির্বাচন ও ব্যক্তির নাম */}
        <div className="mb-4 rounded-2xl border border-teal-200/90 bg-teal-50/55 p-3">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-teal-950">
              <UserCheck className="h-3.5 w-3.5 text-teal-700" />
              <span>পদ ও ব্যক্তির নাম (সেভ থাকবে):</span>
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 mb-2.5">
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

          <input
            type="text"
            value={candidateName}
            onChange={(e) => handleCandidateNameChange(e.target.value)}
            placeholder={`${activeRoleTitle}-এর নাম লিখুন...`}
            className="w-full rounded-xl border border-teal-300 bg-white px-3 py-2 text-xs font-bold text-slate-900 placeholder-slate-400 focus:border-teal-700 focus:outline-none"
          />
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
        <div className="mb-4 rounded-2xl border border-emerald-200/80 bg-slate-100/80 p-3.5 flex justify-center">
          <div
            className={`bg-white text-black border border-slate-300 rounded-xl p-3.5 shadow-sm ${
              paperWidth === "58mm" ? "w-[215px]" : "w-[275px]"
            }`}
          >
            <p className="text-sm font-black leading-snug pb-1.5 border-b border-dashed border-slate-400">
              {voter.name || "নাম নেই"}
            </p>

            <div className="relative min-h-[108px] py-2 border-b border-dashed border-slate-400 overflow-hidden">
              {watermarkUrl && (
                <img
                  src={watermarkUrl}
                  alt="Watermark Preview"
                  style={{ opacity: watermarkOpacity }}
                  className="pointer-events-none absolute inset-0 m-auto max-h-[82%] max-w-[70%] object-contain z-0"
                />
              )}

              <div className="relative z-10 space-y-1 text-xs leading-snug">
                {slipLines.map((item) => (
                  <p key={item.label}>
                    <span className="font-bold">{item.label}:</span> {item.value}
                  </p>
                ))}
              </div>
            </div>

            {(activeCandidateLine || activeBanner) && (
              <div className="py-1.5 px-1 border-b border-dashed border-slate-400 text-center leading-snug text-black space-y-0.5">
                {activeCandidateLine && (
                  <p className="text-[11px] font-extrabold">{activeCandidateLine}</p>
                )}
                {activeBanner && (
                  <p className="text-xs font-extrabold">{activeBanner}</p>
                )}
              </div>
            )}

            <p className="mt-2 text-center text-[10px] text-slate-600">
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
