"use client";

import { Users, FileCheck2, MapPin } from "lucide-react";
import { VoterRecord } from "@/types/voter";

export default function StatsCards({ voters, fileName }: { voters: VoterRecord[]; fileName: string }) {
  const uniqueAddresses = new Set(voters.map((v) => v.address).filter((a) => a !== "-")).size;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-5xl mx-auto mt-8">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 backdrop-blur-md p-4 flex items-center gap-4">
        <div className="h-12 w-12 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
          <Users className="h-6 w-6" />
        </div>
        <div>
          <p className="text-xs text-slate-400">মোট এক্সট্রাক্টেড ভোটার</p>
          <p className="text-2xl font-bold text-white">{voters.length} জন</p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 backdrop-blur-md p-4 flex items-center gap-4">
        <div className="h-12 w-12 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
          <MapPin className="h-6 w-6" />
        </div>
        <div>
          <p className="text-xs text-slate-400">শনাক্তকৃত এলাকা / ঠিকানা</p>
          <p className="text-2xl font-bold text-white">{uniqueAddresses || 1} টি</p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 backdrop-blur-md p-4 flex items-center gap-4">
        <div className="h-12 w-12 rounded-xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-400">
          <FileCheck2 className="h-6 w-6" />
        </div>
        <div className="overflow-hidden">
          <p className="text-xs text-slate-400">প্রসেসকৃত ফাইল</p>
          <p className="text-sm font-semibold text-white truncate">{fileName}</p>
        </div>
      </div>
    </div>
  );
}