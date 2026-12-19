"use client";

import Link from "next/link";
import { FileSearch, ShieldCheck, Lock, Unlock, BarChart3 } from "lucide-react";

interface NavbarProps {
  hasPin?: boolean;
  onOpenPinModal?: () => void;
  onLockNow?: () => void;
}

export default function Navbar({
  hasPin = false,
  onOpenPinModal,
  onLockNow,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-emerald-200/80 bg-white/85 backdrop-blur-xl">
      <div className="max-w-6xl mx-auto px-3.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center shadow-md shadow-emerald-600/20">
            <FileSearch className="h-4.5 w-4.5 text-white" />
          </div>
          <span className="font-bold text-base sm:text-lg tracking-tight text-slate-900">
            VoterExtract <span className="text-emerald-600">Pro</span>
          </span>
        </Link>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
            <span>১০০% লোকাল ও নিরাপদ</span>
          </div>

          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 text-xs font-bold transition"
            title="অ্যাডমিন ও অডিট প্যানেল"
          >
            <BarChart3 className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
            <span>অডিট / অ্যাডমিন</span>
          </Link>

          {onOpenPinModal && (
            <button
              type="button"
              onClick={onOpenPinModal}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-bold transition cursor-pointer ${
                hasPin
                  ? "bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100"
                  : "bg-slate-100 border-slate-200 text-slate-700 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-800"
              }`}
              title="প্রাইভেসি পিন সেটিংস"
            >
              {hasPin ? (
                <>
                  <Lock className="h-3.5 w-3.5 text-amber-600" />
                  <span>পিন চালু</span>
                </>
              ) : (
                <>
                  <Unlock className="h-3.5 w-3.5 text-slate-500" />
                  <span>পিন লক</span>
                </>
              )}
            </button>
          )}

          {hasPin && onLockNow && (
            <button
              type="button"
              onClick={onLockNow}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-xs transition cursor-pointer"
              title="এখনই লক করুন"
            >
              <Lock className="h-3 w-3" />
              <span className="hidden sm:inline">লক</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
