"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  Mail,
  Lock,
  Eye,
  EyeOff,
  LogIn,
  UserPlus,
  User,
  FileText,
  ShieldCheck,
  Printer,
  ArrowLeft,
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";

interface LoginViewProps {
  onSuccess?: () => void;
  showBackToHome?: boolean;
}

export default function LoginView({
  onSuccess,
  showBackToHome = false,
}: LoginViewProps) {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!supabase) {
      setErrorMsg("Supabase কনফিগার করা নেই। এনভায়রনমেন্ট ভেরিয়েবল যাচাই করুন।");
      return;
    }

    if (mode === "register") {
      if (password.length < 6) {
        setErrorMsg("পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।");
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg("দুটি পাসওয়ার্ড এক মেলেনি। আবার চেক করুন।");
        return;
      }

      setLoading(true);
      try {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: fullName.trim() || undefined,
            },
          },
        });

        if (error) {
          setErrorMsg(error.message);
          return;
        }

        // Supabase-এ ইমেইল কনফার্মেশন বন্ধ থাকলে সরাসরি সেশন চলে আসবে
        if (data.session) {
          if (onSuccess) {
            onSuccess();
          } else {
            router.replace("/");
            router.refresh();
          }
          return;
        }

        // ইমেইল কনফার্মেশন চালু থাকলে
        setInfoMsg(
          "রেজিস্ট্রেশন সফল হয়েছে! আপনার ইমেইলে পাঠানো কনফার্মেশন লিংকে ক্লিক করে তারপর লগইন করুন।"
        );
        setMode("login");
        setPassword("");
        setConfirmPassword("");
      } finally {
        setLoading(false);
      }
      return;
    }

    // লগইন মোড
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setErrorMsg("ইমেইল বা পাসওয়ার্ড সঠিক নয়।");
        return;
      }

      if (onSuccess) {
        onSuccess();
      } else {
        router.replace("/");
        router.refresh();
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    setErrorMsg(null);
    setInfoMsg(null);

    if (!email.trim()) {
      setErrorMsg("পাসওয়ার্ড রিসেট লিংক পেতে আগে ইমেইল লিখুন।");
      return;
    }
    if (!supabase) return;

    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
    if (error) {
      setErrorMsg(error.message);
    } else {
      setInfoMsg("আপনার ইমেইলে পাসওয়ার্ড রিসেট লিংক পাঠানো হয়েছে।");
    }
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,#dff3ec_0%,#f3f7f8_45%,#f7e9f2_100%)] text-slate-900 flex flex-col">
      {/* টপ বার */}
      <header className="max-w-6xl w-full mx-auto px-4 sm:px-6 pt-5 pb-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-500 text-white flex items-center justify-center shadow-md shadow-emerald-600/20">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-sm sm:text-base font-extrabold text-slate-900 leading-tight">
              ভোটার এক্সট্র্যাক্ট প্রো
            </h1>
            <p className="text-[11px] text-slate-500">
              তালিকা থেকে স্লিপ — এক লেখায়
            </p>
          </div>
        </div>

        {showBackToHome && (
          <button
            type="button"
            onClick={() => router.push("/")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/80 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-white transition cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>ফিরে যান</span>
          </button>
        )}
      </header>

      {/* মূল ২-কলাম লেআউট */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* বাম পাশ: হিরো ও ফিচার কার্ড */}
        <section className="lg:col-span-7 space-y-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/80 border border-emerald-200/80 text-emerald-800 text-xs font-bold shadow-2xs">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>নিরাপদ • ভূমিকা অনুযায়ী</span>
          </div>

          <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-slate-900 leading-[1.15]">
            ভোটার তালিকা হোক{" "}
            <span className="text-emerald-700">বিন্যস্ত ও মুদ্রণ-প্রস্তুত</span>
          </h2>

          <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
            ফাইল আপলোড করুন, প্রয়োজনীয় কলাম মিলিয়ে নিন, অতঃপর এলাকা অনুযায়ী বিন্যস্ত করে ক্রমিক নম্বর প্রদান করুন। মুদ্রণের পূর্বেই স্লিপের রূপ দেখে নিন।
          </p>

          <div className="space-y-3 pt-1 max-w-xl">
            <div className="flex items-center gap-3.5 rounded-2xl border border-white/80 bg-white/85 backdrop-blur px-4 py-3.5 shadow-xs">
              <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                <FileText className="h-4 w-4" />
              </div>
              <span className="text-sm font-bold text-slate-800">
                PDF, Excel, Word বা চিত্র থেকে ভোটার তথ্য আহরণ
              </span>
            </div>

            <div className="flex items-center gap-3.5 rounded-2xl border border-white/80 bg-white/85 backdrop-blur px-4 py-3.5 shadow-xs">
              <div className="h-9 w-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <span className="text-sm font-bold text-slate-800">
                ভূমিকা অনুযায়ী নিরাপদ অনুমতি
              </span>
            </div>

            <div className="flex items-center gap-3.5 rounded-2xl border border-white/80 bg-white/85 backdrop-blur px-4 py-3.5 shadow-xs">
              <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                <Printer className="h-4 w-4" />
              </div>
              <span className="text-sm font-bold text-slate-800">
                সুন্দর স্লিপ মুদ্রণ ও বিতরণ
              </span>
            </div>
          </div>
        </section>

        {/* ডান পাশ: লগইন / রেজিস্ট্রেশন কার্ড */}
        <section className="lg:col-span-5">
          <div className="rounded-3xl border border-white bg-white/95 backdrop-blur-xl p-6 sm:p-8 shadow-xl shadow-slate-900/5 space-y-5">
            {/* ট্যাব সুইচার */}
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className={`rounded-xl py-2 text-xs font-extrabold transition cursor-pointer ${
                  mode === "login"
                    ? "bg-white text-emerald-800 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                প্রবেশ করুন
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className={`rounded-xl py-2 text-xs font-extrabold transition cursor-pointer ${
                  mode === "register"
                    ? "bg-white text-emerald-800 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                নতুন অ্যাকাউন্ট
              </button>
            </div>

            <div>
              <h3 className="text-xl font-black text-slate-900">
                {mode === "login" ? "প্রবেশ করুন" : "রেজিস্ট্রেশন করুন"}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {mode === "login"
                  ? "আপনার ইমেইল ও পাসওয়ার্ড প্রদান করুন।"
                  : "নাম, ইমেইল ও পাসওয়ার্ড দিয়ে নতুন অ্যাকাউন্ট খুলুন।"}
              </p>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
              {mode === "register" && (
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">আপনার নাম</label>
                  <div className="relative">
                    <User className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="পূর্ণ নাম লিখুন"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3.5 py-2.5 text-sm focus:bg-white focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">ইমেইল</label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3.5 py-2.5 text-sm focus:bg-white focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">পাসওয়ার্ড</label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === "register" ? "কমপক্ষে ৬ অক্ষর" : "••••••••"}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-10 py-2.5 text-sm focus:bg-white focus:border-emerald-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="text-slate-400 hover:text-slate-600 absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer"
                    aria-label="পাসওয়ার্ড দেখুন"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {mode === "register" && (
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">
                    পাসওয়ার্ড নিশ্চিত করুন
                  </label>
                  <div className="relative">
                    <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="আবার পাসওয়ার্ড দিন"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-3.5 py-2.5 text-sm focus:bg-white focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {errorMsg && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-700">
                  {errorMsg}
                </div>
              )}

              {infoMsg && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-800">
                  {infoMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 py-3 text-sm font-extrabold text-white shadow-md shadow-emerald-600/20 transition cursor-pointer disabled:opacity-60"
              >
                {mode === "login" ? (
                  <>
                    <LogIn className="h-4 w-4" />
                    <span>{loading ? "প্রবেশ হচ্ছে..." : "প্রবেশ করুন"}</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="h-4 w-4" />
                    <span>{loading ? "অ্যাকাউন্ট তৈরি হচ্ছে..." : "অ্যাকাউন্ট তৈরি করুন"}</span>
                  </>
                )}
              </button>
            </form>

            <div className="flex items-center justify-between text-[11px] pt-2 border-t border-slate-100">
              {mode === "login" ? (
                <>
                  <button
                    type="button"
                    onClick={() => void handleResetPassword()}
                    className="text-slate-500 hover:text-emerald-700 font-semibold cursor-pointer"
                  >
                    পাসওয়ার্ড বিস্মৃত হয়েছেন?
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("register");
                      setErrorMsg(null);
                      setInfoMsg(null);
                    }}
                    className="text-emerald-700 hover:text-emerald-800 font-bold cursor-pointer"
                  >
                    নতুন অ্যাকাউন্ট খুলুন
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setErrorMsg(null);
                    setInfoMsg(null);
                  }}
                  className="text-emerald-700 hover:text-emerald-800 font-bold cursor-pointer mx-auto"
                >
                  আগেই অ্যাকাউন্ট আছে? প্রবেশ করুন
                </button>
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
