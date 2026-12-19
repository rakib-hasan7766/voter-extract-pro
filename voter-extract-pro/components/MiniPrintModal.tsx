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
  Palette,
  Bluetooth,
  BluetoothConnected,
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

type ReadyDesignId =
  | "classic-frame"
  | "corner-bracket"
  | "royal-double"
  | "dashed-slip"
  | "dark-ribbon"
  | "minimal-clean";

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
  minHeightMm: number;
  previewWidthPx: number;
  previewMinHeightPx: number;
  scaleFactor: number;
}

interface ReadyDesignConfig {
  id: ReadyDesignId;
  label: string;
  shortDesc: string;
  pillBg: string;
  pillText: string;
  frameStyle: "classic" | "corner" | "royal" | "dashed" | "ribbon" | "minimal";
  bannerStyle: "double" | "dashed" | "solid" | "pill";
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

const READY_DESIGNS: ReadyDesignConfig[] = [
  { id: "corner-bracket", label: "কর্নার ব্র্যাকেট", shortDesc: "৪ কোণায় বোল্ড ফ্রেম", pillBg: "#000000", pillText: "#ffffff", frameStyle: "corner", bannerStyle: "double" },
  { id: "classic-frame", label: "ক্লাসিক ফ্রেম", shortDesc: "ডাবল লাইন বর্ডার", pillBg: "#064e3b", pillText: "#ffffff", frameStyle: "classic", bannerStyle: "solid" },
  { id: "royal-double", label: "রয়্যাল ডাবল", shortDesc: "অভিজাত ইনার ফ্রেম", pillBg: "#111827", pillText: "#fef3c7", frameStyle: "royal", bannerStyle: "double" },
  { id: "dark-ribbon", label: "ডার্ক রিবন", shortDesc: "হেডার ও ফুটার ব্যান্ড", pillBg: "#0f172a", pillText: "#ffffff", frameStyle: "ribbon", bannerStyle: "pill" },
  { id: "dashed-slip", label: "ড্যাশড স্লিপ", shortDesc: "কাটিং লাইন স্টাইল", pillBg: "#000000", pillText: "#ffffff", frameStyle: "dashed", bannerStyle: "dashed" },
  { id: "minimal-clean", label: "মিনিমাল ক্লিন", shortDesc: "হালকা পরিচ্ছন্ন বর্ডার", pillBg: "#1f2937", pillText: "#ffffff", frameStyle: "minimal", bannerStyle: "dashed" },
];

const WATERMARK_STORAGE_KEY = "voter_mini_print_marka_logo_v1";
const WATERMARK_OPACITY_STORAGE_KEY = "voter_mini_print_marka_opacity_v1";
const WATERMARK_SCALE_STORAGE_KEY = "voter_mini_print_marka_scale_v1";
const CUSTOM_BANNER_STORAGE_KEY = "voter_mini_print_custom_banner_v1";
const CUSTOM_BANNER_ENABLED_KEY = "voter_mini_print_custom_banner_enabled_v1";
const PRINT_SIZE_STORAGE_KEY = "voter_mini_print_preset_size_v1";
const SLIP_SCALE_STORAGE_KEY = "voter_mini_print_slip_scale_v1";
const READY_DESIGN_STORAGE_KEY = "voter_mini_print_ready_design_v1";
const BT_SERVICE_UUID_KEY = "voter_mini_print_bt_service_uuid_v1";
const BT_CHAR_UUID_KEY = "voter_mini_print_bt_char_uuid_v1";

const SLIP_FONT_FAMILY =
  '"Hind Siliguri", "Tiro Bangla", "Noto Sans Bengali", Georgia, serif';

export default function MiniPrintModal({
  voter,
  voters,
  onClose,
}: MiniPrintModalProps) {
  const slipList = useMemo<VoterWithSource[]>(() => {
    if (Array.isArray(voters) && voters.length > 0) return voters;
    return [voter];
  }, [voters, voter]);

  const [activeIndex, setActiveIndex] = useState<number>(0);
  const currentVoter = slipList[activeIndex] || voter;

  const [selectedDesign, setSelectedDesign] =
    useState<ReadyDesignId>("corner-bracket");
  const [selectedSize, setSelectedSize] = useState<PrintPresetSize>("2x1-58mm");
  const [slipScale, setSlipScale] = useState<number>(1);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [isSharingJpg, setIsSharingJpg] = useState<boolean>(false);
  const [watermarkUrl, setWatermarkUrl] = useState<string | null>(null);
  const [watermarkOpacity, setWatermarkOpacity] = useState<number>(0.15);
  const [watermarkScale, setWatermarkScale] = useState<number>(1);
  const [customBannerText, setCustomBannerText] = useState<string>(
    "সৎ ব্যক্তিকে বেছে নিন, মনের মত করে ভোট দিন।"
  );
  const [isBannerEnabled, setIsBannerEnabled] = useState<boolean>(true);

  // Bluetooth states
  const [btDeviceName, setBtDeviceName] = useState<string | null>(null);
  const [btChar, setBtChar] = useState<any>(null);
  const [isBtConnecting, setIsBtConnecting] = useState<boolean>(false);
  const [isBtPrinting, setIsBtPrinting] = useState<boolean>(false);
  const [btServiceUuid, setBtServiceUuid] = useState<string>("000018f0-0000-1000-8000-00805f9b34fb");
  const [btCharUuid, setBtCharUuid] = useState<string>("00002af1-0000-1000-8000-00805f9b34fb");
  const [showBtConfig, setShowBtConfig] = useState<boolean>(false);

  const markaInputRef = useRef<HTMLInputElement>(null);

  const [fields, setFields] = useState<PrintFieldOptions>({
    serial: true,
    fatherOrHusband: true,
    motherName: true,
    address: true,
  });

  useEffect(() => {
    setActiveIndex(0);
  }, [slipList.length, voter._uid]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const savedDesign = window.localStorage.getItem(READY_DESIGN_STORAGE_KEY);
    if (savedDesign && READY_DESIGNS.some((d) => d.id === savedDesign)) {
      setSelectedDesign(savedDesign as ReadyDesignId);
    }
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

    const savedSvc = window.localStorage.getItem(BT_SERVICE_UUID_KEY);
    if (savedSvc) setBtServiceUuid(savedSvc);
    const savedChar = window.localStorage.getItem(BT_CHAR_UUID_KEY);
    if (savedChar) setBtCharUuid(savedChar);
  }, []);

  const activeDesign = useMemo(
    () => READY_DESIGNS.find((d) => d.id === selectedDesign) || READY_DESIGNS[0],
    [selectedDesign]
  );

  const activeSizeConfig = useMemo(
    () =>
      PRINT_SIZE_OPTIONS.find((item) => item.id === selectedSize) ||
      PRINT_SIZE_OPTIONS[0],
    [selectedSize]
  );

  const printScale = useMemo(
    () => Number((slipScale * activeSizeConfig.scaleFactor).toFixed(2)),
    [slipScale, activeSizeConfig.scaleFactor]
  );

  const handleDesignChange = (nextDesign: ReadyDesignId) => {
    setSelectedDesign(nextDesign);
    if (typeof window !== "undefined") {
      try { window.localStorage.setItem(READY_DESIGN_STORAGE_KEY, nextDesign); } catch {}
    }
  };

  const handleSizeChange = (nextSize: PrintPresetSize) => {
    setSelectedSize(nextSize);
    if (typeof window !== "undefined") {
      try { window.localStorage.setItem(PRINT_SIZE_STORAGE_KEY, nextSize); } catch {}
    }
  };

  const handleScaleChange = (value: number) => {
    setSlipScale(value);
    if (typeof window !== "undefined") {
      try { window.localStorage.setItem(SLIP_SCALE_STORAGE_KEY, String(value)); } catch {}
    }
  };

  const handleOpacityChange = (value: number) => {
    setWatermarkOpacity(value);
    if (typeof window !== "undefined") {
      try { window.localStorage.setItem(WATERMARK_OPACITY_STORAGE_KEY, String(value)); } catch {}
    }
  };

  const handleWatermarkScaleChange = (value: number) => {
    setWatermarkScale(value);
    if (typeof window !== "undefined") {
      try { window.localStorage.setItem(WATERMARK_SCALE_STORAGE_KEY, String(value)); } catch {}
    }
  };

  const handleBannerChange = (value: string) => {
    setCustomBannerText(value);
    if (typeof window !== "undefined") {
      try { window.localStorage.setItem(CUSTOM_BANNER_STORAGE_KEY, value); } catch {}
    }
  };

  const handleToggleBannerEnabled = () => {
    const next = !isBannerEnabled;
    setIsBannerEnabled(next);
    if (typeof window !== "undefined") {
      try { window.localStorage.setItem(CUSTOM_BANNER_ENABLED_KEY, String(next)); } catch {}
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
            try { window.localStorage.setItem(WATERMARK_STORAGE_KEY, compressedDataUrl); } catch {}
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
    if (typeof window !== "undefined") window.localStorage.removeItem(WATERMARK_STORAGE_KEY);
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
    return rows;
  };

  const slipRows = useMemo(
    () => buildRowsForVoter(currentVoter),
    [currentVoter, fields]
  );

  const handleConnectBluetooth = async () => {
    setShareFeedback(null);
    const nav = typeof navigator !== "undefined" ? (navigator as any) : null;
    if (!nav?.bluetooth) {
      setShareFeedback("এই ব্রাউজারে Web Bluetooth নেই (Android Chrome/Edge ব্যবহার করুন)।");
      return;
    }

    setIsBtConnecting(true);
    try {
      const svc = btServiceUuid.trim().toLowerCase();
      const ch = btCharUuid.trim().toLowerCase();
      if (typeof window !== "undefined") {
        window.localStorage.setItem(BT_SERVICE_UUID_KEY, svc);
        window.localStorage.setItem(BT_CHAR_UUID_KEY, ch);
      }

      const device = await nav.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: [svc],
      });

      const server = await device.gatt?.connect();
      const service = await server?.getPrimaryService(svc);
      const characteristic = await service?.getCharacteristic(ch);

      setBtDeviceName(device.name || "Bluetooth Printer");
      setBtChar(characteristic);
      setShareFeedback(`কানেক্ট হয়েছে: ${device.name || "Bluetooth Printer"}`);
    } catch {
      setShareFeedback("Bluetooth কানেক্ট করা যায়নি বা বাতিল হয়েছে।");
    } finally {
      setIsBtConnecting(false);
    }
  };

  const sendEscPosChunked = async (char: any, data: Uint8Array) => {
    const chunkSize = 120;
    for (let i = 0; i < data.length; i += chunkSize) {
      const slice = data.slice(i, i + chunkSize);
      if (typeof char.writeValueWithoutResponse === "function") {
        await char.writeValueWithoutResponse(slice);
      } else {
        await char.writeValue(slice);
      }
    }
  };

  const handleBluetoothPrint = async () => {
    if (!btChar) {
      await handleConnectBluetooth();
      return;
    }

    setIsBtPrinting(true);
    setShareFeedback(null);
    try {
      const encoder = new TextEncoder();
      const initCmd = new Uint8Array([0x1b, 0x40]); // ESC @
      const feedCutCmd = new Uint8Array([0x0a, 0x0a, 0x0a]);

      for (const v of slipList) {
        const rows = buildRowsForVoter(v);
        const lines = [
          "=== VOTER SLIP ===",
          ...rows.map((r) => `${r.label}: ${r.value}`),
          ...(activeBanner ? [activeBanner] : []),
          "Developed by Rakib Hasan",
          "----------------",
        ].join("\n");

        await sendEscPosChunked(btChar, initCmd);
        await sendEscPosChunked(btChar, encoder.encode(lines + "\n"));
        await sendEscPosChunked(btChar, feedCutCmd);
      }
      setShareFeedback(`${slipList.length}টি স্লিপ Bluetooth প্রিন্টারে পাঠানো হয়েছে।`);
    } catch {
      setShareFeedback("Bluetooth প্রিন্ট পাঠাতে সমস্যা হয়েছে।");
    } finally {
      setIsBtPrinting(false);
    }
  };

  const getDesignCss = (design: ReadyDesignConfig, s: number) => {
    const frameMap: Record<ReadyDesignConfig["frameStyle"], string> = {
      corner:
        "border: 1.2px solid #000; border-radius: 12px; padding: 3.6mm 3mm; box-shadow: inset 0 0 0 1.4px #fff, inset 0 0 0 2.2px #000;",
      classic:
        "border: 2px solid #064e3b; border-radius: 10px; padding: 3.6mm 3mm; box-shadow: inset 0 0 0 1.5px #fff, inset 0 0 0 3px #064e3b;",
      royal:
        "border: 2px double #111827; border-radius: 12px; padding: 3.6mm 3mm;",
      ribbon:
        "border: 1.5px solid #0f172a; border-radius: 8px; padding: 3.6mm 3mm;",
      dashed:
        "border: 1.8px dashed #000; border-radius: 10px; padding: 3.6mm 3mm;",
      minimal:
        "border: 1px solid #374151; border-radius: 12px; padding: 3.6mm 3mm;",
    };

    const bannerMap: Record<ReadyDesignConfig["bannerStyle"], string> = {
      double:
        "border-top: 1.5px double #000; border-bottom: 1.5px double #000; border-radius: 0;",
      solid:
        "border-top: 1.5px solid #064e3b; border-bottom: 1.5px solid #064e3b; border-radius: 0;",
      dashed:
        "border-top: 1.5px dashed #000; border-bottom: 1.5px dashed #000; border-radius: 0;",
      pill: "background: #0f172a; color: #fff; border-radius: 999px;",
    };

    return `
      .slip-inner {
        position: relative;
        height: 100%;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        ${frameMap[design.frameStyle]}
      }
      .title-pill {
        position: relative;
        z-index: 1;
        display: inline-block;
        max-width: 78%;
        background: ${design.pillBg};
        color: ${design.pillText};
        font-family: "Tiro Bangla", "Hind Siliguri", serif;
        font-size: ${(11.2 * s).toFixed(1)}px;
        font-weight: 700;
        padding: ${(2.2 * s).toFixed(1)}px ${(12 * s).toFixed(1)}px;
        border-radius: 9999px;
        line-height: 1.2;
        white-space: nowrap;
      }
      .banner-row {
        margin-top: ${(4 * s).toFixed(1)}px;
        padding: ${(3.2 * s).toFixed(1)}px ${(6 * s).toFixed(1)}px;
        ${bannerMap[design.bannerStyle]}
        text-align: center;
        font-family: "Tiro Bangla", "Hind Siliguri", serif;
        font-size: ${(9.6 * s).toFixed(1)}px;
        font-weight: 700;
        font-style: italic;
        letter-spacing: 0.3px;
        line-height: 1.28;
      }
    `;
  };

  const handleCustomPrint = () => {
    const printWidthMm = activeSizeConfig.contentWidthMm;
    const minHeightMm = activeSizeConfig.minHeightMm;
    const s = printScale;
    const maxLogoWPercent = Math.min(95, Math.round(62 * watermarkScale));
    const maxLogoHPercent = Math.min(95, Math.round(76 * watermarkScale));

    const watermarkBlock = watermarkUrl
      ? `<img src="${watermarkUrl}" alt="Watermark" style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);max-width:${maxLogoWPercent}%;max-height:${maxLogoHPercent}%;opacity:${watermarkOpacity};pointer-events:none;z-index:0;" />`
      : "";

    const cornerNodes =
      activeDesign.frameStyle === "corner"
        ? `<span class="corner tl"></span><span class="corner tr"></span><span class="corner bl"></span><span class="corner br"></span>`
        : "";

    const slipsMarkup = slipList
      .map((itemVoter, idx) => {
        const rows = buildRowsForVoter(itemVoter);
        return `
          <div class="slip-page ${idx > 0 ? "page-break" : ""}" style="min-height:${minHeightMm}mm;">
            <div class="slip-inner">
              ${cornerNodes}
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
          ${getDesignCss(activeDesign, s)}
          .corner { position: absolute; width: 5.5mm; height: 5.5mm; border-color: #000; border-style: solid; pointer-events: none; }
          .corner.tl { top: -1.5px; left: -1.5px; border-width: 3px 0 0 3px; border-top-left-radius: 12px; }
          .corner.tr { top: -1.5px; right: -1.5px; border-width: 3px 3px 0 0; border-top-right-radius: 12px; }
          .corner.bl { bottom: -1.5px; left: -1.5px; border-width: 0 0 3px 3px; border-bottom-left-radius: 12px; }
          .corner.br { bottom: -1.5px; right: -1.5px; border-width: 0 3px 3px 0; border-bottom-right-radius: 12px; }
          .title-wrap { position: relative; text-align: center; }
          .title-wrap::before { content: ""; position: absolute; left: 0; right: 0; top: 50%; border-top: 1px solid #000; z-index: 0; }
          .middle-watermark-zone { position: relative; margin-top: ${(4.5 * s).toFixed(1)}px; padding: ${(1.5 * s).toFixed(1)}px 0; overflow: hidden; flex: 1; }
          .info-table { position: relative; z-index: 1; width: 100%; border-collapse: collapse; }
          .info-table td { vertical-align: top; padding: ${(1.8 * s).toFixed(1)}px 0.5px; font-size: ${(9.9 * s).toFixed(1)}px; line-height: 1.3; }
          .lbl-cell { width: 34%; font-weight: 600; white-space: nowrap; }
          .col-cell { width: 3%; font-weight: 700; text-align: center; padding-right: 1px; }
          .val-cell { width: 63%; font-weight: 700; overflow-wrap: anywhere; }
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

  const loadImage = (src: string): Promise<HTMLImageElement | null> =>
    new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });

  const buildJpgBlob = async (): Promise<Blob | null> => {
    if (typeof document === "undefined") return null;

    const width = Math.max(480, Math.round(activeSizeConfig.previewWidthPx * 2.2));
    const pad = 28;
    const innerW = width - pad * 2;
    const lineH = 38;
    const rowsH = slipRows.length * lineH + 24;
    const bannerH = activeBanner ? 64 : 0;
    const height = Math.max(
      Math.round(activeSizeConfig.previewMinHeightPx * 2.2),
      pad * 2 + 86 + rowsH + bannerH + 56
    );

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle =
      activeDesign.frameStyle === "classic" ? "#064e3b" : "#111827";
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, width - 28, height - 28);

    if (activeDesign.frameStyle === "corner") {
      ctx.lineWidth = 8;
      const cLen = 36;
      ctx.beginPath();
      ctx.moveTo(14, 14 + cLen); ctx.lineTo(14, 14); ctx.lineTo(14 + cLen, 14);
      ctx.moveTo(width - 14 - cLen, 14); ctx.lineTo(width - 14, 14); ctx.lineTo(width - 14, 14 + cLen);
      ctx.moveTo(14, height - 14 - cLen); ctx.lineTo(14, height - 14); ctx.lineTo(14 + cLen, height - 14);
      ctx.moveTo(width - 14 - cLen, height - 14); ctx.lineTo(width - 14, height - 14); ctx.lineTo(width - 14, height - 14 - cLen);
      ctx.stroke();
    }

    const pillW = Math.min(innerW * 0.72, 340);
    const pillH = 48;
    const pillX = (width - pillW) / 2;
    const pillY = pad + 8;

    ctx.fillStyle = activeDesign.pillBg;
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 24);
    ctx.fill();

    ctx.fillStyle = activeDesign.pillText;
    ctx.font = 'bold 24px "Hind Siliguri", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("ভোটার তথ্য স্লিপ", width / 2, pillY + pillH / 2 + 1);

    const bodyTop = pillY + pillH + 28;
    if (watermarkUrl) {
      const logo = await loadImage(watermarkUrl);
      if (logo) {
        const maxW = innerW * 0.55 * watermarkScale;
        const maxH = rowsH * 0.85 * watermarkScale;
        const r = Math.min(maxW / logo.width, maxH / logo.height);
        const dw = logo.width * r;
        const dh = logo.height * r;
        ctx.save();
        ctx.globalAlpha = watermarkOpacity;
        ctx.drawImage(logo, (width - dw) / 2, bodyTop + (rowsH - dh) / 2, dw, dh);
        ctx.restore();
      }
    }

    ctx.textBaseline = "top";
    ctx.fillStyle = "#000000";
    slipRows.forEach((row, i) => {
      const y = bodyTop + i * lineH;
      ctx.textAlign = "left";
      ctx.font = '600 22px "Hind Siliguri", sans-serif';
      ctx.fillText(`${row.icon} ${row.label}`, pad + 12, y);
      ctx.fillText(":", pad + 195, y);
      ctx.font = '700 22px "Hind Siliguri", sans-serif';
      ctx.fillText(row.value, pad + 216, y, innerW - 228);
    });

    if (activeBanner) {
      const by = height - pad - 72;
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pad + 12, by); ctx.lineTo(width - pad - 12, by);
      ctx.moveTo(pad + 12, by + 44); ctx.lineTo(width - pad - 12, by + 44);
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = 'italic bold 21px "Hind Siliguri", sans-serif';
      ctx.fillText(activeBanner, width / 2, by + 22, innerW - 24);
    }

    ctx.fillStyle = "#064e3b";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = 'italic bold 18px "Hind Siliguri", Georgia, serif';
    ctx.fillText("Developed by Rakib Hasan", width / 2, height - pad - 8);

    return await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.92)
    );
  };

  const handleShareJpg = async () => {
    setShareFeedback(null);
    setIsSharingJpg(true);
    try {
      const blob = await buildJpgBlob();
      if (!blob) {
        setShareFeedback("JPG ছবি তৈরি করা যায়নি।");
        return;
      }

      const safeName = (currentVoter.name || "voter").replace(
        /[^\w\u0980-\u09FF-]+/g,
        "_"
      );
      const jpgFile = new File(
        [blob],
        `${safeName}_${selectedDesign}_slip.jpg`,
        { type: "image/jpeg" }
      );

      if (
        typeof navigator !== "undefined" &&
        typeof navigator.share === "function" &&
        (!navigator.canShare || navigator.canShare({ files: [jpgFile] }))
      ) {
        await navigator.share({ files: [jpgFile] });
        setShareFeedback("JPG ছবি শেয়ার মেনুতে পাঠানো হয়েছে।");
        return;
      }

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${safeName}_${selectedDesign}_slip.jpg`;
      link.click();
      URL.revokeObjectURL(url);
      setShareFeedback("JPG ছবি ডাউনলোড হয়েছে।");
    } catch {
      // শেয়ার বাতিল হলে নীরব
    } finally {
      setIsSharingJpg(false);
    }
  };

  const fieldChips: { key: keyof PrintFieldOptions; label: string }[] = [
    { key: "serial", label: "সিরিয়াল" },
    { key: "fatherOrHusband", label: "পিতা/স্বামী" },
    { key: "motherName", label: "মাতার নাম" },
    { key: "address", label: "ঠিকানা" },
  ];

  const previewWidthPx = Math.round(activeSizeConfig.previewWidthPx * slipScale);
  const previewMinHeightPx = Math.round(
    activeSizeConfig.previewMinHeightPx * slipScale
  );
  const previewLogoMaxH = Math.min(95, Math.round(80 * watermarkScale));
  const previewLogoMaxW = Math.min(95, Math.round(68 * watermarkScale));

  const previewFrameClasses: Record<ReadyDesignConfig["frameStyle"], string> = {
    corner: "border border-black ring-1 ring-inset ring-black/70 rounded-2xl",
    classic:
      "border-2 border-emerald-900 ring-2 ring-inset ring-emerald-900/70 rounded-xl",
    royal: "border-4 border-double border-slate-900 rounded-2xl",
    ribbon: "border-2 border-slate-900 rounded-lg",
    dashed: "border-2 border-dashed border-black rounded-xl",
    minimal: "border border-slate-600 rounded-2xl",
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-3 sm:p-4">
      <div className="w-full max-w-md rounded-3xl border border-emerald-200/90 bg-gradient-to-b from-white to-emerald-50/30 p-5 sm:p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-emerald-100">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-900 text-emerald-50 text-xs font-extrabold shadow-xs">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            <span>
              {slipList.length > 1
                ? `Selected Mini Print (${slipList.length} জন)`
                : "Custom & JPG Share Print"}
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

        {/* Bluetooth Connect & Print Bar */}
        <div className="mb-4 rounded-2xl border border-sky-200 bg-sky-50/70 p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-sky-950">
                {btChar ? (
                  <BluetoothConnected className="h-4 w-4 text-sky-700 shrink-0" />
                ) : (
                  <Bluetooth className="h-4 w-4 text-sky-700 shrink-0" />
                )}
                <span className="truncate">
                  {btDeviceName ? `যুক্ত: ${btDeviceName}` : "Bluetooth প্রিন্টার"}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowBtConfig((p) => !p)}
                className="px-2 py-1 rounded-lg border border-sky-300 bg-white text-[10px] font-bold text-sky-900 cursor-pointer"
              >
                UUID
              </button>
              <button
                type="button"
                disabled={isBtConnecting}
                onClick={handleConnectBluetooth}
                className="px-2.5 py-1 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
              >
                {isBtConnecting ? "কানেক্ট হচ্ছে..." : btChar ? "পুনরায় যুক্ত" : "Connect"}
              </button>
            </div>
          </div>

          {showBtConfig && (
            <div className="mt-2.5 pt-2.5 border-t border-sky-200 space-y-1.5">
              <input
                type="text"
                value={btServiceUuid}
                onChange={(e) => setBtServiceUuid(e.target.value)}
                placeholder="Service UUID"
                className="w-full rounded-lg border border-sky-300 bg-white px-2.5 py-1 text-[11px] font-mono text-slate-900"
              />
              <input
                type="text"
                value={btCharUuid}
                onChange={(e) => setBtCharUuid(e.target.value)}
                placeholder="Characteristic UUID"
                className="w-full rounded-lg border border-sky-300 bg-white px-2.5 py-1 text-[11px] font-mono text-slate-900"
              />
            </div>
          )}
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

        {/* ৬টি রেডি ডিজাইন সিলেক্টর */}
        <div className="mb-4 rounded-2xl border border-emerald-200/80 bg-white p-3">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-950 mb-2">
            <Palette className="h-3.5 w-3.5 text-emerald-700" />
            <span>রেডি ডিজাইন (৬টি টেমপ্লেট):</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {READY_DESIGNS.map((design) => {
              const active = design.id === selectedDesign;
              return (
                <button
                  key={design.id}
                  type="button"
                  onClick={() => handleDesignChange(design.id)}
                  className={`text-left rounded-xl border px-2.5 py-2 transition cursor-pointer ${
                    active
                      ? "border-emerald-800 bg-emerald-900 text-white shadow-xs"
                      : "border-slate-200 bg-slate-50/70 text-slate-800 hover:bg-emerald-50"
                  }`}
                >
                  <div className="text-xs font-extrabold truncate">{design.label}</div>
                  <div
                    className={`text-[10px] truncate ${
                      active ? "text-emerald-200" : "text-slate-500"
                    }`}
                  >
                    {design.shortDesc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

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

        {/* লাইভ প্রিভিউ */}
        <div className="mb-4 rounded-2xl border border-emerald-200/80 bg-slate-100/80 p-3.5 flex justify-center overflow-x-auto">
          <div
            style={{
              width: `${previewWidthPx}px`,
              minHeight: `${previewMinHeightPx}px`,
              fontFamily: SLIP_FONT_FAMILY,
            }}
            className={`relative shrink-0 bg-white text-black p-3 shadow-sm flex flex-col justify-between transition-all ${
              previewFrameClasses[activeDesign.frameStyle]
            }`}
          >
            {activeDesign.frameStyle === "corner" && (
              <>
                <span className="pointer-events-none absolute -top-[2px] -left-[2px] h-5 w-5 rounded-tl-2xl border-t-[3px] border-l-[3px] border-emerald-900" />
                <span className="pointer-events-none absolute -top-[2px] -right-[2px] h-5 w-5 rounded-tr-2xl border-t-[3px] border-r-[3px] border-emerald-900" />
                <span className="pointer-events-none absolute -bottom-[2px] -left-[2px] h-5 w-5 rounded-bl-2xl border-b-[3px] border-l-[3px] border-emerald-900" />
                <span className="pointer-events-none absolute -bottom-[2px] -right-[2px] h-5 w-5 rounded-br-2xl border-b-[3px] border-r-[3px] border-emerald-900" />
              </>
            )}

            <div className="relative z-10">
              <div className="relative text-center flex items-center justify-center">
                <span className="pointer-events-none absolute inset-x-0 top-1/2 h-[1px] bg-black/40" />
                <span
                  style={{
                    background: activeDesign.pillBg,
                    color: activeDesign.pillText,
                    fontSize: `${Math.max(12, Math.round(14 * slipScale))}px`,
                  }}
                  className="relative z-10 inline-block max-w-[78%] rounded-full font-black py-1 px-4 leading-tight whitespace-nowrap"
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
                        style={{
                          fontSize: `${Math.max(10, Math.round(11.2 * slipScale))}px`,
                        }}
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
                  className={`mt-2 py-1.5 px-2.5 text-center font-bold italic tracking-wide leading-snug ${
                    activeDesign.bannerStyle === "pill"
                      ? "bg-slate-900 text-white rounded-full"
                      : activeDesign.bannerStyle === "dashed"
                      ? "border-y border-dashed border-black text-slate-950"
                      : activeDesign.bannerStyle === "solid"
                      ? "border-y-[1.5px] border-emerald-900 text-emerald-950"
                      : "border-y-2 border-double border-black text-slate-950"
                  }`}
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

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            disabled={isSharingJpg}
            onClick={handleShareJpg}
            className="inline-flex items-center justify-center gap-1 rounded-2xl border border-emerald-700 bg-emerald-50 hover:bg-emerald-100 py-2.5 text-[11px] font-extrabold text-emerald-900 transition cursor-pointer disabled:opacity-50"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>{isSharingJpg ? "JPG..." : "Share JPG"}</span>
          </button>

          <button
            type="button"
            disabled={isBtPrinting}
            onClick={handleBluetoothPrint}
            className="inline-flex items-center justify-center gap-1 rounded-2xl bg-sky-700 hover:bg-sky-800 py-2.5 text-[11px] font-extrabold text-white shadow-sm transition cursor-pointer disabled:opacity-50"
          >
            <Bluetooth className="h-3.5 w-3.5" />
            <span>
              {isBtPrinting ? "Printing..." : btChar ? "BT Print" : "BT Connect"}
            </span>
          </button>

          <button
            type="button"
            onClick={handleCustomPrint}
            className="inline-flex items-center justify-center gap-1 rounded-2xl bg-emerald-700 hover:bg-emerald-800 py-2.5 text-[11px] font-extrabold text-white shadow-sm transition cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>
              {slipList.length > 1 ? `Print (${slipList.length})` : "Print"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
