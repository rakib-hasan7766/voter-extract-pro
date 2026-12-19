"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  FileSearch,
  ShieldCheck,
  BarChart3,
  LogIn,
  LogOut,
  Mail,
  Lock,
  Eye,
  EyeOff,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { useAuthProfile } from "@/hooks/useAuthProfile";

export default function Navbar() {
  const { profile, refresh } = useAuthProfile();

  const [hasSessionUser, setHasSessionUser] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    if (!supabase) return;

    void supabase.auth.getSession().then(({ data }) => {
      if (mounted) setHasSessionUser(Boolean(data.session?.user));
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) setHasSessionUser(Boolean(session?.user));
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!showLoginModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowLoginModal(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showLoginModal]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!supabase) {
      setErrorMsg("Supabase কনফিগার করা নেই।");
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setErrorMsg("ইমেইল বা পাসওয়ার্ড সঠিক নয়।");
        return;
      }
      await refresh();
      setShowLoginModal(false);
      setEmail("");
      setPassword("");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    if (!email.trim()) {
      setErrorMsg("পাসওয়ার্ড রিসেট লিংক পেতে আগে ইমেইল লিখুন।");
      return;
    }
    if (!supabase) return;
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
    if (error) {
      setErrorMsg(error.message);
    } else {
      setInfoMsg("ইমেইলে পাসওয়ার্ড রিসেট লিংক পাঠানো হয়েছে।");
    }
  };

  const handleLogout = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setHasSessionUser(false);
    await refresh();
  };

  const isLoggedIn = Boolean(profile || hasSessionUser);

  return (
    <>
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
              <span>ডিলিট পিন সুরক্ষিত</span>
            </div>

            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-bold transition"
            >
              <BarChart3 className="h-3.5 w-3.5 text-amber-300 shrink-0" />
              <span>অ্যাডমিন প্যানেল</span>
            </Link>

            {isLoggedIn ? (
              <div className="flex items-center gap-1.5">
                <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-900 max-w-[150px] truncate">
                  {profile?.role ? profile.role.toUpperCase() : profile?.email || "SIGNED IN"}
                </span>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition cursor-pointer"
                  title="লগআউট করুন"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">লগআউট</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setInfoMsg(null);
                  setShowLoginModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-xs transition cursor-pointer"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>লগইন</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {showLoginModal && (
        <div
          onClick={() => setShowLoginModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-emerald-200 bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-[11px] font-extrabold mb-2">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
                  <span>ভোটার এক্সট্র্যাক্ট প্রো</span>
                </div>
                <h3 className="text-lg font-black text-slate-900">প্রবেশ করুন</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  আপনার ইমেইল ও পাসওয়ার্ড দিয়ে অ্যাকাউন্টে যুক্ত হন।
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowLoginModal(false)}
                className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-100 transition cursor-pointer"
                aria-label="বন্ধ করুন"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleLogin(e)} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">ইমেইল</label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    autoFocus
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3.5 py-2.5 text-sm focus:bg-white focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">পাসওয়ার্ড</label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-10 py-2.5 text-sm focus:bg-white focus:border-emerald-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="text-slate-400 hover:text-slate-600 absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer"
                    aria-label="পাসওয়ার্ড দেখুন"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {errorMsg && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700">
                  {errorMsg}
                </div>
              )}

              {infoMsg && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800">
                  {infoMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 py-2.5 text-sm font-extrabold text-white shadow-md shadow-emerald-600/20 transition cursor-pointer disabled:opacity-60"
              >
                <LogIn className="h-4 w-4" />
                <span>{submitting ? "প্রবেশ হচ্ছে..." : "প্রবেশ করুন"}</span>
              </button>
            </form>

            <div className="flex items-center justify-between text-[11px] pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => void handleResetPassword()}
                className="text-slate-500 hover:text-emerald-700 font-semibold cursor-pointer"
              >
                পাসওয়ার্ড বিস্মৃত হয়েছেন?
              </button>
              <span className="text-slate-400">নতুন অ্যাকাউন্ট তৈরি করেন প্রশাসক</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
