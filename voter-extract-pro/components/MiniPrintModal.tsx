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
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { VoterWithSource } from "@/app/page";

export interface MiniPrintModalProps {
  voter: VoterWithSource;
  voters?: VoterWithSource[];
  notesByUid?: Record<string, string>;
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
  note: boolean;
}

interface PrintSizeConfig {
  id: PrintPresetSize;
  label: string;
  paperCssSize: string;
  contentWidthMm: number;
  minHeightMm: number;
  previewWidthPx: number;
  previewMinHeightPx: number;
  scaleFactor: number;
}

const PRINT_SIZE_OPTIONS: PrintSizeConfig[] = [
  { id: "2x1-58mm", label: "2×1 সাইজ (58mm)", paperCssSize: "58mm auto", contentWidthMm: 54, minHeightMm: 32, previewWidthPx: 276, previewMinHeightPx: 165, scaleFactor: 1.0 },
  { id: "2x1-80mm", label: "2×1 সাইজ (80mm)", paperCssSize: "80mm auto", contentWidthMm: 74, minHeightMm: 40, previewWidthPx: 320, previewMinHeightPx: 175, scaleFactor: 1.05 },
  { id: "2x2", label: "2×2 সাইজ", paperCssSize: "62mm 62mm", contentWidthMm: 58, minHeightMm: 58, previewWidthPx: 268, previewMinHeightPx: 268, scaleFactor: 1.0 },
  { id: "2x3", label: "2×3 সাইজ", paperCssSize: "62mm 93mm", contentWidthMm: 58, minHeightMm: 88, previewWidthPx: 268, previewMinHeightPx: 390, scaleFactor: 1.0 },
  { id: "3x2", label: "3×2 সাইজ", paperCssSize: "84mm 56mm", contentWidthMm: 80, minHeightMm: 52, previewWidthPx: 336, previewMinHeightPx: 224, scaleFactor: 1.05 },
  { id: "3x3", label: "3×3 সাইজ", paperCssSize: "84mm 84mm", contentWidthMm: 80, minHeightMm: 80, previewWidthPx: 336, previewMinHeightPx: 336, scaleFactor: 1.08 },
  { id: "58mm", label: "58mm থার্মাল স্লিপ", paperCssSize: "58mm auto", contentWidthMm: 54, minHeightMm: 48, previewWidthPx: 248, previewMinHeightPx: 220, scaleFactor: 0.96 },
  { id: "80mm", label: "80mm থার্মাল স্লিপ", paperCssSize: "80mm auto", contentWidthMm: 74, minHeightMm: 54, previewWidthPx: 304, previewMinHeightPx: 230, scaleFactor: 1.02 },
  { id: "a5", label: "A5 সাইজ স্লিপ", paperCssSize: "A5 portrait", contentWidthMm: 136, minHeightMm: 190, previewWidthPx: 330, previewMinHeightPx: 440, scaleFactor: 1.12 },
  { id: "a4", label: "A4 সাইজ স্লিপ", paperCssSize: "A4 portrait", contentWidthMm: 185, minHeightMm: 260, previewWidthPx: 348, previewMinHeightPx: 480, scaleFactor: 1.18 },
];

const WATERMARK_STORAGE_KEY = "voter_mini_print_marka_logo_v1";
const WATERMARK_OPACITY_STORAGE_KEY = "voter_mini_print_marka_opacity_v1";
const WATERMARK_SCALE_STORAGE_KEY = "voter_mini_print_marka_scale_v1";
const CUSTOM_BANNER_STORAGE_KEY = "voter_mini_print_custom_banner_v1";
const CUSTOM_BANNER_ENABLED_KEY = "voter_mini_print_custom_banner_enabled_v1";
const PRINT_SIZE_STORAGE_KEY = "voter_mini_print_preset_size_v1";
const SLIP_SCALE_STORAGE_KEY = "voter_mini_print_slip_scale_v1";

const SLIP_FONT_FAMILY = '"Hind Siliguri", "Tiro Bangla", "Noto Sans Bengali", Georgia, serif';

export default function MiniPrintModal({
  voter,
  voters,
  notesByUid,
  onClose,
}: MiniPrintModalProps) {
  const slipList = useMemo<VoterWithSource[]>(() => {
    if (Array.isArray(voters) && voters.length > 0) return voters;
    return [voter];
  }, [voters, voter]);

  const [activeIndex, setActiveIndex] = useState<number>(0);
  const currentVoter = slipList[activeIndex] || voter;

  const [selectedSize, setSelectedSize] = useState<PrintPresetSize>("2x1-58mm");
  const [slipScale, setSlipScale] = useState<number>(1);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [watermarkUrl, setWatermarkUrl] = useState<string | null>(null);
  const [watermarkOpacity, setWatermarkOpacity] = useState<number>(0.15);
  const [watermarkScale, setWatermarkScale] = useState<number>(1);
  const [customBannerText, setCustomBannerText] = useState<string>(
    "সৎ ব্যক্তিকে বেছে নিন, মনের মত করে ভোট দিন।"
  );
  const [isBannerEnabled, setIsBannerEnabled] = useState<boolean>(true);

  const markaInputRef = useRef<HTMLInputElement>(null);

  const [fields, setFields] = useState<PrintFieldOptions>({
    serial: true,
    fatherOrHusband: true,
    motherName: true,
    address: true,
    note: true,
  });

  useEffect(() => {
    setActiveIndex(0);
  }, [slipList.length, voter._uid]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const savedSize = window.localStorage.getItem(PRINT_SIZE_STORAGE_KEY);
    if (savedSize && PRINT_SIZE_OPTIONS.some((item) => item.id === savedSize)) {
      setSelectedSize(savedSize as PrintPresetSize);
    }
    const savedLogo = window.localStorage.getItem(WATERMARK_STORAGE_KEY);
    if (savedLogo) setWatermarkUrl(savedLogo);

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
    if (savedBanner !== null) setCustomBannerText(savedBanner);

    const savedEnabled = window.localStorage.getItem(CUSTOM_BANNER_ENABLED_KEY);
    if (savedEnabled !== null) setIsBannerEnabled(savedEnabled === "true");
  }, []);

  const activeSizeConfig = useMemo(
    () => PRINT_SIZE_OPTIONS.find((item) => item.id === selectedSize) || PRINT_SIZE_OPTIONS[0],
    [selectedSize]
  );

  const printScale = useMemo(
    () => Number((slipScale * activeSizeConfig.scaleFactor).toFixed(2)),
    [slipScale, activeSizeConfig.scaleFactor]
  );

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
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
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

  const activeBanner = useMemo(
    () => (isBannerEnabled ? customBannerText.trim() : ""),
    [isBannerEnabled, customBannerText]
  );

  const buildRowsForVoter = (targetVoter: VoterWithSource) => {
    const rows: { icon: string; label: string; value: string }[] = [
      { icon: "▪", label: "ভোটারের নাম", value: targetVoter.name || "-" },
    ];
    if (fields.serial && targetVoter.serial) {
      rows.push({ icon: "▪", label: "সিরিয়াল নং", value: targetVoter.serial });
    }
    if (fields.fatherOrHusband && targetVoter.fatherName) {
      rows.push({ icon: "▪", label: "পিতা/স্বামী", value: targetVoter.fatherName });
    }
    if (fields.motherName && targetVoter.motherName) {
      rows.push({ icon: "▪", label: "মাতার নাম", value: targetVoter.motherName });
    }
    if (fields.address && targetVoter.address) {
      rows.push({ icon: "▪", label: "ঠিকানা", value: targetVoter.address });
    }

    const uid = targetVoter._uid || `${targetVoter.voterNo}-${targetVoter.serial}`;
    const noteText = notesByUid?.[uid];
    if (fields.note && noteText) {
      rows.push({ icon: "▪", label: "নোট", value: noteText });
    }
    return rows;
  };

  const slipRows = useMemo(
    () => buildRowsForVoter(currentVoter),
    [currentVoter, fields, notesByUid]
  );

  const handleCustomPrint = () => {
    const printWidthMm = activeSizeConfig.contentWidthMm;
    const minHeightMm = activeSizeConfig.minHeightMm;
    const s = printScale;
    const maxLogoWPercent = Math.min(95, Math.round(62 * watermarkScale));
    const maxLogoHPercent = Math.min(95, Math.round(76 * watermarkScale));

    const watermarkBlock = watermarkUrl
      ? `<img src="${watermarkUrl}" alt="Watermark" style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);max-width:${maxLogoWPercent}%;max-height:${maxLogoHPercent}%;opacity:${watermarkOpacity};pointer-events:none;z-index:0;" />`
      : "";

    const slipsMarkup = slipList
      .map((itemVoter, idx) => {
        const rows = buildRowsForVoter(itemVoter);

        return `
          <div class="slip-page ${idx > 0 ? "page-break" : ""}" style="min-height:${minHeightMm}mm;">
            <div class="slip-inner">
              <span class="corner tl"></span>
              <span class="corner tr"></span>
              <span class="corner bl"></span>
              <span class="corner br"></span>
              <div class="title-wrap">
                <div class="title-pill">ভোটার তথ্য স্লিপ</div>
              </div>
              <div class="middle-watermark-zone">
                ${watermarkBlock}
                <table class="info-table">
                  <tbody>
                    ${rows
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
              <div>
                ${activeBanner ? `<div class="banner-row">${activeBanner}</div>` : ""}
                <div class="slip-footer">Developed by Rakib Hasan</div>
              </div>
            </div>
          </div>
        `;
      })
      .join("");

    const slipHtml = `
      <!DOCTYPE html>
      <html lang="bn">
      <head>
        <meta charset="utf-8" />
        <title>Voter Slip</title>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
        <link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@500;600;700&family=Tiro+Bangla:ital@0;1&display=swap" rel="stylesheet" />
        <style>
          @page { size: ${activeSizeConfig.paperCssSize}; margin: 3mm 2mm; }
          * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          body { font-family: ${SLIP_FONT_FAMILY}; width: ${printWidthMm}mm; margin: 0 auto; padding: 1.5mm; color: #000; background: #fff; filter: grayscale(100%); }
          .slip-page { margin-top: 2.5mm; margin-bottom: 4.5mm; break-inside: avoid; page-break-inside: avoid; }
          .slip-page:first-child { margin-top: 1mm; }
          .page-break { page-break-before: always; break-before: page; }
          .slip-inner { position: relative; height: 100%; display: flex; flex-direction: column; justify-content: space-between; border: 1.2px solid #000; border-radius: 12px; padding: 3.6mm 3mm; box-shadow: inset 0 0 0 1.4px #fff, inset 0 0 0 2.2px #000; }
          .corner { position: absolute; width: 5.5mm; height: 5.5mm; border-color: #000; border-style: solid; pointer-events: none; }
          .corner.tl { top: -1.5px; left: -1.5px; border-width: 3px 0 0 3px; border-top-left-radius: 12px; }
          .corner.tr { top: -1.5px; right: -1.5px; border-width: 3px 3px 0 0; border-top-right-radius: 12px; }
          .corner.bl { bottom: -1.5px; left: -1.5px; border-width: 0 0 3px 3px; border-bottom-left-radius: 12px; }
          .corner.br { bottom: -1.5px; right: -1.5px; border-width: 0 3px 3px 0; border-bottom-right-radius: 12px; }
          .title-wrap { position: relative; text-align: center; }
          .title-wrap::before { content: ""; position: absolute; left: 0; right: 0; top: 50%; border-top: 1px solid #000; z-index: 0; }
          .title-pill { position: relative; z-index: 1; display: inline-block; max-width: 78%; background: #000; color: #fff; font-family: "Tiro Bangla", "Hind Siliguri", serif; font-size: ${(11.2 * s).toFixed(1)}px; font-weight: 700; padding: ${(2.2 * s).toFixed(1)}px ${(12 * s).toFixed(1)}px; border-radius: 9999px; line-height: 1.2; white-space: nowrap; }
          .middle-watermark-zone { position: relative; margin-top: ${(4.5 * s).toFixed(1)}px; padding: ${(1.5 * s).toFixed(1)}px 0; overflow: hidden; flex: 1; }
          .info-table { position: relative; z-index: 1; width: 100%; border-collapse: collapse; }
          .info-table td { vertical-align: top; padding: ${(1.8 * s).toFixed(1)}px 0.5px; font-size: ${(9.9 * s).toFixed(1)}px; line-height: 1.3; }
          .lbl-cell { width: 34%; font-weight: 600; white-space: nowrap; }
          .col-cell { width: 3%; font-weight: 700; text-align: center; padding-right: 1px; }
          .val-cell { width: 63%; font-weight: 700; overflow-wrap: anywhere; }
          .banner-row { margin-top: ${(4 * s).toFixed(1)}px; padding: ${(3.2 * s).toFixed(1)}px ${(6 * s).toFixed(1)}px; border-top: 1.5px double #000; border-bottom: 1.5px double #000; text-align: center; font-family: "Tiro Bangla", "Hind Siliguri", serif; font-size: ${(9.6 * s).toFixed(1)}px; font-weight: 700; font-style: italic; letter-spacing: 0.3px; line-height: 1.28; }
          .slip-footer { margin-top: ${(3 * s).toFixed(1)}px; text-align: center; font-family: "Tiro Bangla", Georgia, serif; font-style: italic; font-weight: 700; font-size: ${(8.8 * s).toFixed(1)}px; letter-spacing: 0.14em; color: #000; }
        </style>
      </head>
      <body>${slipsMarkup}<script>window.onload = function () { window.print(); };</script></body>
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
    const textToShare = [
      "ভোটার তথ্য স্লিপ",
      ...slipRows.map((item) => `${item.label} : ${item.value}`),
      ...(activeBanner ? [activeBanner] : []),
      "Developed by Rakib Hasan",
    ].join("\n");

    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({
          title: `ভোটার তথ্য স্লিপ - ${currentVoter.name || ""}`,
          text: textToShare,
        });
        setShareFeedback("শেয়ার মেনু ওপেন হয়েছে।");
        return;
      }
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(textToShare);
        setShareFeedback("স্লিপের তথ্য কপি হয়েছে।");
      }
    } catch {}
  };

  const fieldChips: { key: keyof PrintFieldOptions; label: string }[] = [
    { key: "serial", label: "সিরিয়াল" },
    { key: "fatherOrHusband", label: "পিতা/স্বামী" },
    { key: "motherName", label: "মাতার নাম" },
    { key: "address", label: "ঠিকানা" },
    { key: "note", label: "নোট" },
  ];

  const previewWidthPx = Math.round(activeSizeConfig.previewWidthPx * slipScale);
  const previewMinHeightPx = Math.round(activeSizeConfig.previewMinHeightPx * slipScale);
  const previewLogoMaxH = Math.min(95, Math.round(80 * watermarkScale));
  const previewLogoMaxW = Math.min(95, Math.round(68 * watermarkScale));

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-3 sm:p-4">
      <div className="w-full max-w-md rounded-3xl border border-emerald-200/90 bg-gradient-to-b from-white to-emerald-50/30 p-5 sm:p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-emerald-100">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-900 text-emerald-50 text-xs font-extrabold shadow-xs">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            <span>
              {slipList.length > 1
                ? `Selected Mini Print (${slipList.length} জন)`
                : "Custom & Share Mini Print"}
            </span>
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

        {slipList.length > 1 && (
          <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setActiveIndex((prev) => Math.max(0, prev - 1))}
              disabled={activeIndex === 0}
              className="p-1 rounded-lg bg-white border border-emerald-200 text-emerald-900 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-xs font-extrabold text-emerald-950 truncate">
              স্লিপ {activeIndex + 1} / {slipList.length} — {currentVoter.name}
            </span>
            <button
              type="button"
              onClick={() =>
                setActiveIndex((prev) => Math.min(slipList.length - 1, prev + 1))
              }
              disabled={activeIndex === slipList.length - 1}
              className="p-1 rounded-lg bg-white border border-emerald-200 text-emerald-900 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="mb-4 rounded-2xl border border-emerald-200/80 bg-emerald-50/45 p-3">
          <label
            htmlFor="print-size-dropdown"
            className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-800 mb-2"
          >
            <Maximize2 className="h-3.5 w-3.5 text-emerald-700" />
            <span>প্রিন্ট সাইজ (সেভ থাকবে):</span>
          </label>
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
              সাইজ স্কেল (Auto):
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
            <span className="text-[11px] font-mono font-extrabold text-emerald-900 w-11 text-right shrink-0">
              {Math.round(slipScale * 100)}%
            </span>
          </div>
        </div>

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
            className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-bold text-slate-900 focus:border-emerald-600 focus:outline-none"
          />
        </div>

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
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {watermarkUrl && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold text-slate-600">হালকা/গাঢ়:</span>
                <input
                  type="range"
                  min={0.05}
                  max={0.35}
                  step={0.01}
                  value={watermarkOpacity}
                  onChange={(e) => handleOpacityChange(Number(e.target.value))}
                  className="w-24 accent-emerald-700 cursor-pointer"
                />
                <span className="text-[10px] font-bold text-slate-600">লোগো:</span>
                <input
                  type="range"
                  min={0.4}
                  max={1.5}
                  step={0.05}
                  value={watermarkScale}
                  onChange={(e) => handleWatermarkScaleChange(Number(e.target.value))}
                  className="w-24 accent-emerald-700 cursor-pointer"
                />
              </div>
            </div>
          )}
        </div>

        <div className="mb-4 flex flex-wrap gap-1.5">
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

        <div className="mb-4 rounded-2xl border border-emerald-200/80 bg-slate-100/80 p-3.5 flex justify-center overflow-x-auto">
          <div
            style={{
              width: `${previewWidthPx}px`,
              minHeight: `${previewMinHeightPx}px`,
              fontFamily: SLIP_FONT_FAMILY,
            }}
            className="relative shrink-0 bg-white text-black border border-black rounded-2xl p-3 shadow-sm ring-1 ring-inset ring-black/70 flex flex-col justify-between transition-all"
          >
            {/* চার কোণের ডাবল ব্র্যাকেট বর্ডার */}
            <span className="pointer-events-none absolute -top-[2px] -left-[2px] h-5 w-5 rounded-tl-2xl border-t-[3px] border-l-[3px] border-emerald-900" />
            <span className="pointer-events-none absolute -top-[2px] -right-[2px] h-5 w-5 rounded-tr-2xl border-t-[3px] border-r-[3px] border-emerald-900" />
            <span className="pointer-events-none absolute -bottom-[2px] -left-[2px] h-5 w-5 rounded-bl-2xl border-b-[3px] border-l-[3px] border-emerald-900" />
            <span className="pointer-events-none absolute -bottom-[2px] -right-[2px] h-5 w-5 rounded-br-2xl border-b-[3px] border-r-[3px] border-emerald-900" />

            <div className="relative z-10">
              <div className="relative text-center flex items-center justify-center">
                <span className="pointer-events-none absolute inset-x-0 top-1/2 h-[1px] bg-black/40" />
                <span
                  style={{ fontSize: `${Math.max(12, Math.round(14 * slipScale))}px` }}
                  className="relative z-10 inline-block max-w-[78%] rounded-full bg-black text-white font-black py-1 px-4 leading-tight whitespace-nowrap"
                >
                  ভোটার তথ্য স্লিপ
                </span>
              </div>
              <div
                style={{ fontSize: `${Math.max(10, Math.round(11.2 * slipScale))}px` }}
                className="relative mt-2.5 py-1 overflow-hidden space-y-1.5 leading-snug"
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
                    className="pointer-events-none absolute inset-0 m-auto object-contain z-0 grayscale"
                  />
                )}
                <div className="relative z-10 space-y-1.5">
                  {slipRows.map((row) => (
                    <div
                      key={row.label}
                      className="grid grid-cols-[94px_10px_1fr] gap-0.5 items-start"
                    >
                      <span className="font-semibold text-black flex items-center gap-1 whitespace-nowrap">
                        <span>{row.icon}</span>
                        <span className="truncate">{row.label}</span>
                      </span>
                      <span className="font-bold text-center text-black">:</span>
                      <span
                        style={{ fontSize: `${Math.max(10, Math.round(11.2 * slipScale))}px` }}
                        className="font-bold text-black break-words"
                      >
                        {row.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="relative z-10">
              {activeBanner && (
                <div
                  style={{
                    fontFamily: '"Tiro Bangla", "Hind Siliguri", serif',
                    fontSize: `${Math.max(10, Math.round(11.2 * slipScale))}px`,
                  }}
                  className="mt-2 py-1.5 px-2.5 border-y-2 border-double border-black text-center font-bold italic tracking-wide text-slate-950 leading-snug"
                >
                  {activeBanner}
                </div>
              )}
              <p
                style={{
                  fontFamily: '"Tiro Bangla", Georgia, serif',
                  fontSize: `${Math.max(8.8, Math.round(10 * slipScale))}px`,
                }}
                className="mt-1.5 text-center italic font-extrabold tracking-[0.14em] text-emerald-950 leading-tight"
              >
                Developed by Rakib Hasan
              </p>
            </div>
          </div>
        </div>

        {shareFeedback && (
          <p className="text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 mb-3 text-center">
            {shareFeedback}
          </p>
        )}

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
            <span>
              {slipList.length > 1 ? `Print All (${slipList.length})` : "Custom Print"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
