"use client";

import { useState } from "react";
import { Search, FileSpreadsheet, FileText, Trash2, Printer } from "lucide-react";
import { VoterRecord } from "@/types/voter";
import { downloadAsExcel, downloadAsCSV } from "@/lib/exportUtils";

interface VoterTableProps {
  voters: VoterRecord[];
  fileName: string;
  onClear: () => void;
}

export default function VoterTable({ voters, fileName, onClear }: VoterTableProps) {
  const [searchQuery, setSearchQuery] = useState("");

  const cleanFileName = fileName.replace(/\.pdf$/i, "") || "voter_list";

  const filteredVoters = voters.filter(
    (v) =>
      v.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.voterNo.includes(searchQuery) ||
      v.fatherName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.address.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="mt-8 rounded-2xl border border-slate-800 bg-slate-900/60 backdrop-blur-xl shadow-2xl overflow-hidden">
      {/* টুলবার */}
      <div className="p-5 border-b border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="relative flex-1 sm:w-72">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="নাম, ভোটার নং বা ঠিকানা খুঁজুন..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-950/80 border border-slate-700/80 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <button
            onClick={onClear}
            className="p-2.5 rounded-xl border border-slate-800 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition"
            title="সব ডেটা মুছুন"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => window.print()}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-sm flex items-center gap-2 transition cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            <span>প্রিন্ট</span>
          </button>

          <button
            onClick={() => downloadAsCSV(filteredVoters, cleanFileName)}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-cyan-300 font-semibold text-sm flex items-center gap-2 transition cursor-pointer"
          >
            <FileText className="h-4 w-4" />
            <span>CSV ডাউনলোড</span>
          </button>

          <button
            onClick={() => downloadAsExcel(filteredVoters, cleanFileName)}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold text-sm flex items-center gap-2 shadow-lg shadow-emerald-500/20 transition cursor-pointer"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Excel ডাউনলোড (.xlsx)</span>
          </button>
        </div>
      </div>

      {/* টেবিল */}
      <div className="overflow-x-auto max-h-[540px]">
        <table className="w-full text-left border-collapse text-sm">
          <thead className="bg-slate-950/90 text-slate-300 sticky top-0 z-10 border-b border-slate-800">
            <tr>
              <th className="py-3.5 px-4 font-semibold">ক্রমিক</th>
              <th className="py-3.5 px-4 font-semibold">ভোটারের নাম</th>
              <th className="py-3.5 px-4 font-semibold">ভোটার নম্বর</th>
              <th className="py-3.5 px-4 font-semibold">পিতা / স্বামী</th>
              <th className="py-3.5 px-4 font-semibold">মাতার নাম</th>
              <th className="py-3.5 px-4 font-semibold">পেশা</th>
              <th className="py-3.5 px-4 font-semibold">জন্ম তারিখ</th>
              <th className="py-3.5 px-4 font-semibold">ঠিকানা</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {filteredVoters.map((voter, idx) => (
              <tr key={idx} className="hover:bg-slate-800/40 transition-colors">
                <td className="py-3 px-4 text-slate-400">{voter.serial}</td>
                <td className="py-3 px-4 font-semibold text-white whitespace-nowrap">{voter.name}</td>
                <td className="py-3 px-4 font-mono text-emerald-400">{voter.voterNo}</td>
                <td className="py-3 px-4 text-slate-300 whitespace-nowrap">{voter.fatherName}</td>
                <td className="py-3 px-4 text-slate-300 whitespace-nowrap">{voter.motherName}</td>
                <td className="py-3 px-4 text-slate-300">{voter.occupation}</td>
                <td className="py-3 px-4 text-slate-300">{voter.dob}</td>
                <td className="py-3 px-4 text-slate-400 max-w-xs truncate">{voter.address}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}