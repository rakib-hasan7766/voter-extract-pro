"use client";

import React, { useRef } from "react";
import { UploadCloud, Loader2, FileSpreadsheet, FileText, Image as ImageIcon } from "lucide-react";
import { ProcessingStatus } from "@/types/voter";

interface UploadZoneProps {
  onFilesSelect: (files: File[]) => void;
  status: ProcessingStatus;
  fileName: string;
}

export default function UploadZone({ onFilesSelect, status, fileName }: UploadZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const isBusy = status.stage === "reading" || status.stage === "ocr" || status.stage === "parsing";

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (isBusy) return;
    const files = Array.from(e.dataTransfer.files || []);
    if (files.length > 0) onFilesSelect(files);
  };

  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
      onClick={() => !isBusy && inputRef.current?.click()}
      className="max-w-3xl mx-auto rounded-3xl border-2 border-dashed border-emerald-300 bg-white hover:border-emerald-500 hover:bg-emerald-50/40 p-8 sm:p-12 text-center shadow-[0_12px_36px_-12px_rgba(16,185,129,0.16)] transition-all duration-300 cursor-pointer group"
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        accept="application/pdf,image/*,.xlsx,.xls,.csv,.docx"
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          if (files.length > 0) onFilesSelect(files);
          e.target.value = "";
        }}
      />

      {isBusy ? (
        <div className="flex flex-col items-center">
          <div className="h-14 w-14 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mb-4">
            <Loader2 className="h-7 w-7 animate-spin" />
          </div>
          <p className="text-base sm:text-lg font-bold text-slate-800 mb-1">
            {fileName || "ফাইল প্রসেস হচ্ছে..."}
          </p>
          <p className="text-xs sm:text-sm text-emerald-700 font-medium">
            {status.message}
          </p>
          {status.totalPages > 0 && (
            <div className="w-full max-w-xs mt-4 bg-emerald-100 h-2 rounded-full overflow-hidden">
              <div
                className="bg-emerald-600 h-full transition-all duration-300"
                style={{
                  width: `${Math.round((status.currentPage / status.totalPages) * 100)}%`,
                }}
              />
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center">
          <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center mb-4 shadow-lg shadow-emerald-500/25 transition-transform duration-300 group-hover:scale-105">
            <UploadCloud className="h-8 w-8" />
          </div>

          <h2 className="text-lg sm:text-xl font-bold text-slate-900 mb-2">
            এক বা একাধিক ভোটার ফাইল এখানে আপলোড করুন
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 max-w-md mb-5">
            ক্লিক করে ফাইল সিলেক্ট করুন অথবা ড্র্যাগ করে এখানে ছেড়ে দিন
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-medium text-slate-600">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800">
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
              Excel (.xlsx / .csv)
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700">
              <FileText className="h-3.5 w-3.5 text-rose-500" />
              PDF ও Word (.docx)
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700">
              <ImageIcon className="h-3.5 w-3.5 text-sky-600" />
              ছবি (JPG / PNG)
            </span>
          </div>
        </div>
      )}
    </div>
  );
}