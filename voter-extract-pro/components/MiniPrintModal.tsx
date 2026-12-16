"use client";

import React, { useMemo, useState } from "react";
import { Printer, Share2, X, Check } from "lucide-react";
import { VoterWithSource } from "@/app/page";

interface MiniPrintModalProps {
  voter: VoterWithSource;
  areaName?: string;
  onClose: () => void;
}

type PaperWidth = "58mm" | "80mm";

interface PrintFieldOptions {
  serial: boolean;
  voterNo: boolean;
  fatherOrHusband: boolean;
  motherName: boolean;
  nidOrBirth: boolean;
  occupation: boolean;
  address: boolean;
  areaName: boolean;
}

export default function MiniPrintModal({
  voter,
  areaName,
  onClose,
}: MiniPrintModalProps) {
  const [paperWidth, setPaperWidth] = useState<PaperWidth>("58mm");
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  const [fields, setFields] = useState<PrintFieldOptions>({
    serial: true,
    voterNo: true,
    fatherOrHusband: true,
    motherName: false,
    nidOrBirth: false,
    occupation: false,
    address: true,
    areaName: true,
  });

  const toggleField = (key: keyof PrintFieldOptions) => {
    setFields((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const slipLines = useMemo(() => {
    const lines: { label: string; value: string }[] = [];

    if (fields.serial && voter.serial) {
      lines.push({ label: "সিরিয়াল", value: `#${voter.serial}` });
    }
    if (fields.voterNo && voter.voterNo) {
      lines.push({ label: "ভোটার নং", value: voter.voterNo });
    }
    if (fields.fatherOrHusband && voter.fatherName) {
      lines.push({ label: "পিতা/স্বামী", value: voter.fatherName });
    }
    if (fields.motherName && voter.motherName) {
      lines.push({ label: "মাতা", value: voter.motherName });
    }
    if (fields.nidOrBirth && voter.dob) {
      lines.push({ label: "জন্ম তারিখ", value: voter.dob });
    }
    if (fields.occupation && voter.occupation) {
      lines.push({ label: "পেশা", value: voter.occupation });
    }
    if (fields.address && voter.address) {
      lines.push({ label: "ঠিকানা", value: voter.address });
    }
    if (fields.areaName && areaName) {
      lines.push({ label: "এলাকা", value: areaName });
    }

    return lines;
  }, [fields, voter, areaName]);

  const buildPlainSlipText = () => {
    const header = `--- ভোটার স্লিপ (${paperWidth}) ---`;
    const nameLine = `নাম: ${voter.name || "-"}`;
    const bodyLines = slipLines.map((item) => `${item.label}: ${item.value}`);
    const footer = `Developed by Rakib Hasan`;
    return [header, nameLine, ...bodyLines, footer].join("\n");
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

    const titleText = `ভোটার তথ্য স্লিপ (${paperWidth})`;
    const nameText = voter.name || "নাম নেই";
    const wrappedName = wrapLines(nameText, "bold 26px sans-serif", contentWidth);

    const wrappedRows = slipLines.map((item) => ({
      lines: wrapLines(`${item.label}: ${item.value}`, "20px sans-serif", contentWidth),
    }));

    const rowsHeight = wrappedRows.reduce((sum, r) => sum + r.lines.length * 28 + 6, 0);
    const totalHeight = padding * 2 + 44 + wrappedName.length * 34 + rowsHeight + 56;

    const canvas = document.createElement("canvas");
    canvas.width = canvasWidth;
    canvas.height = totalHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvasWidth, totalHeight);

    let y = padding;
    ctx.fillStyle = "#000000";
    ctx.textAlign = "center";
    ctx.font = "bold 18px sans-serif";
    ctx.fillText(titleText, canvasWidth / 2, y + 18);

    y += 32;
    ctx.beginPath();
    ctx.setLineDash([6, 4]);
    ctx.moveTo(padding, y);
    ctx.lineTo(canvasWidth - padding, y);
    ctx.stroke();
    ctx.setLineDash([]);

    y += 28;
    ctx.textAlign = "left";
    ctx.font = "bold 26px sans-serif";
    for (const line of wrappedName) {
      ctx.fillText(line, padding, y);
      y += 34;
    }

    y += 4;
    ctx.font = "20px sans-serif";
    for (const row of wrappedRows) {
      for (const line of row.lines) {
        ctx.fillText(line, padding, y);
        y += 28;
      }
      y += 6;
    }

    y += 6;
    ctx.beginPath();
    ctx.setLineDash([6, 4]);
    ctx.moveTo(padding, y);
    ctx.lineTo(canvasWidth - padding, y);
    ctx.stroke();
    ctx.setLineDash([]);

    y += 24;
    ctx.textAlign = "center";
    ctx.font = "16px sans-serif";
    ctx.fillText("Developed by Rakib Hasan", canvasWidth / 2, y);

    return await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((blob) => resolve(blob), "image/png");
    });
  };

  const handleCustomPrint = () => {
    const slipHtml = `
      <!DOCTYPE html>
      <html lang="bn">
      <head>
        <meta charset="utf-8" />
        <title>Mini Print Slip</title>
        <style>
          @page {
            size: ${paperWidth} auto;
            margin: 2mm;
          }
          body {
            font-family: "Noto Sans Bengali", "Hind Siliguri", Arial, sans-serif;
            width: ${paperWidth === "58mm" ? "54mm" : "76mm"};
            margin: 0 auto;
            padding: 2mm 0;
            color: #000000;
            background: #ffffff;
          }
          .slip-title {
            text-align: center;
            font-size: 11px;
            font-weight: 800;
            border-bottom: 1px dashed #000;
            padding-bottom: 4px;
            margin-bottom: 6px;
          }
          .voter-name {
            font-size: 15px;
            font-weight: 900;
            margin-bottom: 6px;
            line-height: 1.3;
          }
          .row {
            font-size: 12px;
            line-height: 1.4;
            margin-bottom: 4px;
            word-break: break-word;
          }
          .label {
            font-weight: 700;
          }
          .slip-footer {
            margin-top: 8px;
            padding-top: 4px;
            border-top: 1px dashed #000;
            text-align: center;
            font-size: 10px;
          }
        </style>
      </head>
      <body>
        <div class="slip-title">ভোটার তথ্য স্লিপ (${paperWidth})</div>
        <div class="voter-name">${voter.name || "নাম নেই"}</div>
        ${slipLines
          .map(
            (item) =>
              `<div class="row"><span class="label">${item.label}:</span> ${item.value}</div>`
          )
          .join("")}
        <div class="slip-footer">Developed by Rakib Hasan</div>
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
        if (file && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: `ভোটার স্লিপ - ${voter.name || ""}`,
            text: textToShare,
            files: [file],
          });
          setShareFeedback("স্লিপের ছবি ও তথ্য শেয়ার মেনুতে পাঠানো হয়েছে।");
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
    { key: "voterNo", label: "ভোটার নং" },
    { key: "fatherOrHusband", label: "পিতা/স্বামী" },
    { key: "motherName", label: "মাতার নাম" },
    { key: "nidOrBirth", label: "জন্ম তারিখ" },
    { key: "occupation", label: "পেশা" },
    { key: "address", label: "ঠিকানা" },
    { key: "areaName", label: "এলাকা" },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-3 sm:p-4">
      <div className="w-full max-w-md rounded-3xl border border-emerald-200 bg-white p-5 sm:p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-extrabold">
            <Printer className="h-3.5 w-3.5 text-emerald-700" />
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

        {/* পেপার সাইজ নির্বাচন (58mm / 80mm) */}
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
                      ? "bg-emerald-700 text-white border-emerald-700"
                      : "bg-emerald-50/50 text-slate-700 border-emerald-200 hover:bg-emerald-100/60"
                  }`}
                >
                  {width} থার্মাল স্লিপ
                </button>
              );
            })}
          </div>
        </div>

        {/* কোন কোন তথ্য প্রিন্ট হবে (Custom Print সিলেকশন) */}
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
        <div className="mb-4 rounded-2xl border border-dashed border-slate-400 bg-slate-50 p-3 flex justify-center">
          <div
            className={`bg-white text-black border border-slate-300 p-3 shadow-xs ${
              paperWidth === "58mm" ? "w-[210px]" : "w-[270px]"
            }`}
          >
            <p className="text-center text-[10px] font-extrabold border-b border-dashed border-black pb-1 mb-2">
              ভোটার স্লিপ ({paperWidth})
            </p>
            <p className="text-sm font-black leading-snug mb-1.5">
              {voter.name || "নাম নেই"}
            </p>
            <div className="space-y-1 text-xs leading-snug">
              {slipLines.map((item) => (
                <p key={item.label}>
                  <span className="font-bold">{item.label}:</span> {item.value}
                </p>
              ))}
            </div>
            <p className="mt-2 pt-1 border-t border-dashed border-black text-center text-[10px] text-slate-600">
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
