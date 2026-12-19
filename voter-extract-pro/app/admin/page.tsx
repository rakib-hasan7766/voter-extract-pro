"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Lock,
  ShieldCheck,
  LogOut,
  Users,
  MapPin,
  Database,
  Activity,
  Sparkles,
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { useAuthProfile } from "@/hooks/useAuthProfile";
import AuditAnalyticsPanel from "@/components/AuditAnalyticsPanel";
import ViewerPreviewNotice from "@/components/ViewerPreviewNotice";
import PendingUsersPanel from "@/components/PendingUsersPanel";
import { loadVoterSession } from "@/lib/voterStorage";

const ADMIN_PIN = (process.env.NEXT_PUBLIC_ADMIN_PIN || "2026").trim();
const ADMIN_SESSION_EXPIRY_KEY = "voter_extract_admin_expiry";

interface AreaMeta {
  id: string;
  name: string;
  voterCount: number;
  fileCount: number;
}

export default function AdminAuditPage() {
  const { profile, viewerSummaries, loading: authLoading, refresh } = useAuthProfile();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [pinInput, setPinInput] = useState("");
  const [pinUnlocked, setPinUnlocked] = useState(false);
  const [areasMeta, setAreasMeta] = useState<AreaMeta[]>([]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const rawExpiry = window.localStorage.getItem(ADMIN_SESSION_EXPIRY_KEY);
      if (rawExpiry && Number(rawExpiry) > Date.now()) {
        setPinUnlocked(true);
      }
    }

    void loadVoterSession().then((saved) => {
      if (!saved?.areas) return;
      setAreasMeta(
        saved.areas.map((a) => ({
          id: a.id,
          name: a.name,
          voterCount: a.voters?.length || 0,
          fileCount: a.loadedFiles?.length || 0,
        }))
      );
    });
  }, []);

  const isSupabaseAdmin = profile?.role === "admin" && Boolean(profile?.is_active);
  const isViewer = profile?.role === "viewer" && !pinUnlocked;
  const hasAdminAccess = Boolean(isSupabaseAdmin || pinUnlocked);
  const hasAnyAccess = Boolean(hasAdminAccess || profile?.is_active);

  const areaNamesById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const a of areasMeta) {
      map[a.id] = a.name;
    }
    return map;
  }, [areasMeta]);

  const totalVoters = useMemo(() => {
    if (viewerSummaries.length > 0) {
      return viewerSummaries.reduce((acc, s) => acc + (s.total_voter_count || 0), 0);
    }
    return areasMeta.reduce((acc, a) => acc + a.voterCount, 0);
  }, [viewerSummaries, areasMeta]);

  const handleSupabaseLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!supabase) {
      setAuthError("Supabase কনফিগার করা নেই। চাইলে ডানপাশের অ্যাডমিন পিন ব্যবহার করুন।");
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setAuthError(error.message);
        return;
      }
      await refresh();
    } finally {
      setSubmitting(false);
    }
  };

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === ADMIN_PIN) {
      const expiry = Date.now() + 10 * 60 * 1000;
      window.localStorage.setItem(ADMIN_SESSION_EXPIRY_KEY, String(expiry));
      setPinUnlocked(true);
      setAuthError(null);
    } else {
      setAuthError("ভুল অ্যাডমিন পিন। সঠিক পিন দিন।");
    }
  };

  const handleSignOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    window.localStorage.removeItem(ADMIN_SESSION_EXPIRY_KEY);
    setPinUnlocked(false);
    await refresh();
  };

  const roleLabel = isSupabaseAdmin
    ? "ADMIN"
    : pinUnlocked
      ? "ADMIN PIN"
      : (profile?.role || "GUEST").toUpperCase();

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,#d5efe3_0%,#edf7f2_45%,#dceee5_100%)] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-emerald-950/10 bg-white/85 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/90 px-3 py-2 text-xs font-extrabold text-emerald-950 hover:bg-emerald-100 transition shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>সার্চ পেজ</span>
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-extrabold text-slate-950 truncate">
                  Control & Audit Command
                </h1>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold tracking-wide ${
                    hasAdminAccess
                      ? "bg-emerald-900 text-amber-300"
                      : "bg-amber-100 text-amber-900 border border-amber-300"
                  }`}
                >
                  {roleLabel}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 truncate">
                {profile?.email || "শেয়ার্ড সেশন মোড • বনবেটি, শাহজাহানপুর, বগুড়া"}
              </p>
            </div>
          </div>

          {hasAnyAccess && (
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-extrabold text-rose-700 hover:bg-rose-100 transition cursor-pointer shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>লক / বের হন</span>
            </button>
          )}
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-7 space-y-6">
        {authLoading ? (
          <div className="rounded-3xl border border-emerald-200 bg-white/90 p-10 text-center text-sm font-bold text-emerald-950 shadow-sm">
            সেশন ও পারমিশন যাচাই হচ্ছে...
          </div>
        ) : !hasAnyAccess ? (
          <div className="max-w-4xl mx-auto pt-4 space-y-5">
            <div className="rounded-3xl bg-gradient-to-r from-emerald-950 via-emerald-900 to-teal-900 p-6 sm:p-8 text-white shadow-lg">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-amber-300 text-xs font-extrabold mb-3">
                <Sparkles className="h-3.5 w-3.5" />
                <span>RESTRICTED ACCESS</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold">
                অ্যাডমিন অ্যানালিটিক্স ও অডিট লগে প্রবেশ করুন
              </h2>
              <p className="text-xs sm:text-sm text-emerald-100/90 mt-1 max-w-2xl">
                Supabase অ্যাডমিন অ্যাকাউন্ট দিয়ে লগইন করুন অথবা ১০ মিনিটের কুইক অ্যাডমিন পিন ব্যবহার করুন।
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <form
                onSubmit={(e) => void handleSupabaseLogin(e)}
                className="rounded-3xl border border-emerald-200/90 bg-white p-6 shadow-sm space-y-3.5"
              >
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-extrabold">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Supabase Auth</span>
                </div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  অ্যাকাউন্ট দিয়ে লগইন
                </h3>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@example.com"
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50/60 px-4 py-3 text-sm focus:bg-white focus:border-emerald-600 focus:outline-none"
                />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="পাসওয়ার্ড"
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50/60 px-4 py-3 text-sm focus:bg-white focus:border-emerald-600 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-2xl bg-emerald-800 hover:bg-emerald-900 py-3 text-sm font-extrabold text-white shadow-sm transition cursor-pointer disabled:opacity-60"
                >
                  {submitting ? "যাচাই হচ্ছে..." : "লগইন করুন"}
                </button>
              </form>

              <form
                onSubmit={handlePinSubmit}
                className="rounded-3xl border border-amber-200/90 bg-white p-6 shadow-sm space-y-3.5 flex flex-col justify-between"
              >
                <div className="space-y-3.5">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-950 text-xs font-extrabold">
                    <Lock className="h-3.5 w-3.5" />
                    <span>Quick Admin PIN</span>
                  </div>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    অ্যাডমিন পিন দিয়ে খুলুন
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    সঠিক পিন দিলে ১০ মিনিটের জন্য লাইভ অডিট ও অ্যানালিটিক্স প্যানেল আনলক হবে।
                  </p>
                  <input
                    type="password"
                    inputMode="numeric"
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value)}
                    placeholder="••••"
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50/60 px-4 py-3 text-center text-base font-extrabold tracking-[0.35em] focus:bg-white focus:border-amber-500 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-2xl bg-slate-900 hover:bg-slate-800 py-3 text-sm font-extrabold text-white shadow-sm transition cursor-pointer"
                >
                  পিন কনফার্ম করুন
                </button>
              </form>
            </div>

            {authError && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700 text-center">
                {authError}
              </div>
            )}
          </div>
        ) : (
          <>
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="rounded-2xl border border-emerald-200/80 bg-white/95 p-4 shadow-xs">
                <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                  <span>মোট ভোটার</span>
                  <Database className="h-4 w-4 text-emerald-700" />
                </div>
                <p className="text-2xl font-black text-slate-950 mt-1.5">
                  {totalVoters.toLocaleString("bn-BD")}
                </p>
              </div>

              <div className="rounded-2xl border border-emerald-200/80 bg-white/95 p-4 shadow-xs">
                <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                  <span>এলাকা</span>
                  <MapPin className="h-4 w-4 text-teal-700" />
                </div>
                <p className="text-2xl font-black text-slate-950 mt-1.5">
                  {(viewerSummaries.length || areasMeta.length).toLocaleString("bn-BD")}
                </p>
              </div>

              <div className="rounded-2xl border border-emerald-200/80 bg-white/95 p-4 shadow-xs">
                <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                  <span>অ্যাক্সেস লেভেল</span>
                  <Users className="h-4 w-4 text-emerald-700" />
                </div>
                <p className="text-lg font-black text-emerald-900 mt-2">
                  {hasAdminAccess ? "পূর্ণ অডিট" : "১/৫ প্রিভিউ"}
                </p>
              </div>

              <div className="rounded-2xl border border-emerald-200/80 bg-white/95 p-4 shadow-xs">
                <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                  <span>টেলিমেট্রি</span>
                  <Activity className="h-4 w-4 text-amber-600" />
                </div>
                <p className="text-lg font-black text-slate-950 mt-2">
                  {hasAdminAccess ? "Realtime ON" : "Restricted"}
                </p>
              </div>
            </section>

            {isViewer ? (
              <div className="space-y-4">
                {viewerSummaries.length > 0 && (
                  <ViewerPreviewNotice summaries={viewerSummaries} />
                )}
                <div className="rounded-3xl border border-amber-300/80 bg-white/95 p-6 text-center space-y-2 shadow-xs">
                  <p className="text-sm font-extrabold text-slate-900">
                    আপনার অ্যাকাউন্টটি Viewer রোলে সীমাবদ্ধ
                  </p>
                  <p className="text-xs text-slate-600 max-w-lg mx-auto">
                    নিরাপত্তার স্বার্থে লাইভ অডিট লগ, ইউজার প্রোডাক্টিভিটি এবং CSV এক্সপোর্ট শুধুমাত্র অ্যাডমিনের জন্য সংরক্ষিত।
                  </p>
                </div>
              </div>
            ) : (
              <>
                {hasAdminAccess && <PendingUsersPanel />}
                <AuditAnalyticsPanel
                  areaNamesById={areaNamesById}
                  isAdmin={hasAdminAccess}
                />
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}
