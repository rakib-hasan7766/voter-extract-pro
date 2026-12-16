"use client";

import React, { useState } from "react";
import { Lock, ShieldCheck, KeyRound, X, Delete, Unlock } from "lucide-react";

interface PinLockScreenProps {
  savedPin: string;
  onUnlock: () => void;
}

/**
 * অ্যাপ ওপেন করার সময় ৪-ডিজিটের লক স্ক্রিন
 */
export function PinLockScreen({ savedPin, onUnlock }: PinLockScreenProps) {
  const [enteredPin, setEnteredPin] = useState("");
  const [error, setError] = useState(false);

  const handleDigit = (digit: string) => {
    if (enteredPin.length >= 4) return;
    const nextPin = enteredPin + digit;
    setEnteredPin(nextPin);
    setError(false);

    if (nextPin.length === 4) {
      if (nextPin === savedPin) {
        setTimeout(() => {
          onUnlock();
        }, 120);
      } else {
        setError(true);
        setTimeout(() => {
          setEnteredPin("");
        }, 500);
      }
    }
  };

  const handleBackspace = () => {
    setEnteredPin((prev) => prev.slice(0, -1));
    setError(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-950 flex items-center justify-center p-4 text-white">
      <div className="w-full max-w-xs rounded-3xl bg-white/10 backdrop-blur-xl border border-emerald-400/25 p-6 text-center shadow-2xl">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-amber-300 text-emerald-950 flex items-center justify-center shadow-lg mb-4">
          <Lock className="h-7 w-7" />
        </div>

        <h2 className="text-xl font-extrabold tracking-tight text-white">
          VoterExtract <span className="text-amber-300">Pro</span>
        </h2>
        <p className="text-xs text-emerald-200 mt-1">
          তথ্য দেখতে আপনার ৪-ডিজিটের পিন দিন
        </p>

        {/* ৪টি পিন ডট ইন্ডিকেটর */}
        <div className="flex items-center justify-center gap-3.5 my-6">
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < enteredPin.length;
            return (
              <div
                key={idx}
                className={`h-4 w-4 rounded-full border-2 transition-all duration-200 ${
                  error
                    ? "border-rose-400 bg-rose-500 scale-110"
                    : filled
                    ? "border-amber-300 bg-amber-300 scale-110"
                    : "border-emerald-300/50 bg-transparent"
                }`}
              />
            );
          })}
        </div>

        {error && (
          <p className="text-xs font-semibold text-rose-300 -mt-3 mb-3">
            ভুল পিন! আবার চেষ্টা করুন
          </p>
        )}

        {/* নাম্বার কীপ্যাড */}
        <div className="grid grid-cols-3 gap-2.5 mt-2">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => handleDigit(num)}
              className="h-13 rounded-2xl bg-white/10 hover:bg-white/20 active:scale-95 text-lg font-bold text-white border border-white/10 transition cursor-pointer"
            >
              {num}
            </button>
          ))}
          <div />
          <button
            type="button"
            onClick={() => handleDigit("0")}
            className="h-13 rounded-2xl bg-white/10 hover:bg-white/20 active:scale-95 text-lg font-bold text-white border border-white/10 transition cursor-pointer"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            title="মুছুন"
            className="h-13 rounded-2xl bg-rose-500/20 hover:bg-rose-500/35 active:scale-95 flex items-center justify-center text-rose-200 border border-rose-400/20 transition cursor-pointer"
          >
            <Delete className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}

interface PinSetupModalProps {
  currentPin: string | null;
  onSavePin: (newPin: string) => void;
  onRemovePin: () => void;
  onClose: () => void;
}

/**
 * নতুন ৪-ডিজিটের পিন সেট বা বন্ধ করার মোডাল
 */
export function PinSetupModal({
  currentPin,
  onSavePin,
  onRemovePin,
  onClose,
}: PinSetupModalProps) {
  const [pinInput, setPinInput] = useState("");
  const [confirmInput, setConfirmInput] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pinInput)) {
      setMsg("দয়া করে ঠিক ৪টি সংখ্যার (0-9) পিন দিন।");
      return;
    }
    if (pinInput !== confirmInput) {
      setMsg("দুটি পিন মিলছে না, আবার চেক করুন।");
      return;
    }
    onSavePin(pinInput);
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-3xl bg-white border border-emerald-200 shadow-2xl overflow-hidden"
      >
        <div className="bg-gradient-to-r from-emerald-900 to-teal-800 px-5 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-amber-300" />
            <h3 className="text-base font-extrabold">
              {currentPin ? "পিন লক পরিবর্তন / বন্ধ" : "৪-ডিজিট পিন লক সেট করুন"}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            পিন লক চালু থাকলে পেজ রিফ্রেশ দিলে বা নতুন করে অ্যাপ ওপেন করলে পিন ছাড়া কেউ আপনার সেভ করা ভোটার লিস্ট দেখতে পারবে না।
          </p>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              নতুন ৪-ডিজিটের পিন লিখুন
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value.replace(/\D/g, "").slice(0, 4));
                setMsg(null);
              }}
              placeholder="যেমন: 1234"
              className="w-full px-3.5 py-2.5 rounded-xl border-2 border-emerald-200 focus:border-emerald-600 text-center text-lg font-mono font-bold tracking-[0.5em] text-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              পিনটি আবার লিখুন (Confirm)
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={confirmInput}
              onChange={(e) => {
                setConfirmInput(e.target.value.replace(/\D/g, "").slice(0, 4));
                setMsg(null);
              }}
              placeholder="••••"
              className="w-full px-3.5 py-2.5 rounded-xl border-2 border-emerald-200 focus:border-emerald-600 text-center text-lg font-mono font-bold tracking-[0.5em] text-slate-900 focus:outline-none"
            />
          </div>

          {msg && (
            <p className="text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {msg}
            </p>
          )}

          <div className="flex flex-col gap-2 pt-1">
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-sm flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>পিন সেভ করুন</span>
            </button>

            {currentPin && (
              <button
                type="button"
                onClick={() => {
                  onRemovePin();
                  onClose();
                }}
                className="w-full py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Unlock className="h-4 w-4" />
                <span>পিন লক বন্ধ করুন (Remove PIN)</span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}