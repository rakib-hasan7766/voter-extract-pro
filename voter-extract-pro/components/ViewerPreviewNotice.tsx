"use client";

import { Eye, Lock } from "lucide-react";
import type { ViewerAreaSummary } from "@/hooks/useAuthProfile";

export default function ViewerPreviewNotice({
  summaries,
}: {
  summaries: ViewerAreaSummary[];
}) {
  return (
    <div className="rounded-3xl border border-amber-300 bg-white/95 p-5 sm:p-6 shadow-md space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-amber-200 pb-3">
        <div className="flex items-center gap-2 text-amber-900 font-extrabold text-base">
          <Eye className="h-5 w-5 text-amber-600" />
          <span>ভিউয়ার প্রিভিউ মোড (সব এলাকার ১/৫ সীমা)</span>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 bg-slate-100 px-3 py-1 rounded-full">
          <Lock className="h-3.5 w-3.5" />
          <span>পূর্ণ ভোটার তালিকা ও এডিট সীমাবদ্ধ</span>
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {summaries.map((item) => (
          <div
            key={item.area_id}
            className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-extrabold text-slate-900">{item.area_name}</h4>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-200 text-amber-950">
                প্রিভিউ: {item.preview_limit}
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-2">
              মোট ভোটার: <strong>{item.total_voter_count}</strong> • ফাইল:{" "}
              <strong>{item.file_count}</strong>
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}