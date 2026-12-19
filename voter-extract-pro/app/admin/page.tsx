"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { ArrowLeft, Lock, ShieldCheck, LogOut } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { useAuthProfile } from "@/hooks/useAuthProfile";
import AuditAnalyticsPanel from "@/components/AuditAnalyticsPanel";
import ViewerPreviewNotice from "@/components/ViewerPreviewNotice";
import { loadVoterSession } from "@/lib/voterStorage";

const ADMIN_PIN = (process.env.NEXT_PUBLIC_ADMIN_PIN || "2026").trim();
const ADMIN_SESSION_EXPIRY_KEY = "voter_extract_admin_expiry";

export default function AdminAuditPage() {
  const { profile, viewerSummaries, loading: authLoading, refresh } = useAuthProfile();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [pinInput, setPinInput] = useState("");
  const [pinUnlocked, setPinUnlocked] = useState(false);
  const [areaNamesById, setAreaNamesById] = useState<Record<string, string>>({});

  useEffect(() => {
    if (typeof window !== "undefined") {
      const rawExpiry = window.localStorage.getItem(ADMIN_SESSION_EXPIRY_KEY);
      if (rawExpiry && Number(rawExpiry) > Date.now()) {
        setPinUnlocked(true);
      }
    }

    void loadVoterSession().then((saved) => {
      if (!saved?.areas) return;
      const map: Record<string, string> = {};
      for (const a of saved.areas) {
        map[a.id] = a.name;
      }
      setAreaNamesById(map);
    });
  }, []);

  const isSupabaseAdmin = profile?.role === "admin" && profile?.is_active;
  const hasAccess = Boolean(isSupabaseAdmin || pinUnlocked);

  const handleSupabaseLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!supabase) {
      setAuthError("Supabase কনফিগার করা নেই। চাইলে নিচের অ্যাডমিন পিন ব্যবহার করুন।");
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
      setAuthError("ভুল অ্যাডমিন পিন।");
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

  const roleBadge = useMemo(() => profile?.role || (pinUnlocked ? "admin-pin" : "guest"), [
    profile,
    pinUnlocked,
  ]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#dff0e7] via-[#eaf5ef] to-[#d9ece3] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-emerald-900/10 bg-white/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-extrabold text-emerald-900 hover:bg-emerald-100 transition"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>সার্চ পেজে ফিরুন</span>
            </Link>
            <div>
              <h1 className="text-sm sm:text-base font-extrabold text-slate-900">
                অ্যাডমিন ও অডিট প্যানেল
              </h1>
              <p className="text-[11px] text-slate-600">রোল: {roleBadge}</p>
            </div>
          </div>

          {hasAccess && (
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 transition cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>লক / বের হন</span>
            </button>
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8 space-y-6">
        {authLoading ? (
          <div className="rounded-3xl bg-white p-8 text-center text-sm font-semibold text-slate-600">
            সেশন যাচাই হচ্ছে...
          </div>
        ) : !hasAccess ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
            {/* অপশন ১: Supabase অ্যাকাউন্ট লগইন */}
            <form
              onSubmit={(e) => void handleSupabaseLogin(e)}
              className="rounded-3xl border border-emerald-200 bg-white p-6 shadow-sm space-y-3"
            >
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-extrabold">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Supabase লগইন</span>
              </div>
              <h2 className="text-lg font-extrabold text-slate-900">
                অ্যাকাউন্ট দিয়ে ঢুকুন
              </h2>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ইমেইল"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="পাসওয়ার্ড"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-emerald-700 hover:bg-emerald-800 py-2.5 text-sm font-extrabold text-white transition cursor-pointer disabled:opacity-60"
              >
                {submitting ? "যাচাই হচ্ছে..." : "লগইন করুন"}
              </button>
            </form>

            {/* অপশন ২: কুইক অ্যাডমিন পিন */}
            <form
              onSubmit={handlePinSubmit}
              className="rounded-3xl border border-amber-200 bg-white p-6 shadow-sm space-y-3"
            >
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-950 text-xs font-extrabold">
                <Lock className="h-3.5 w-3.5" />
                <span>কুইক পিন</span>
              </div>
              <h2 className="text-lg font-extrabold text-slate-900">
                অ্যাডমিন পিন দিয়ে খুলুন
              </h2>
              <p className="text-xs text-slate-600">
                লোকাল/কুইক অ্যাক্সেসের জন্য অ্যাডমিন পিন দিলে ১০ মিনিট সক্রিয় থাকবে।
              </p>
              <input
                type="password"
                inputMode="numeric"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="অ্যাডমিন পিন"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-slate-900 hover:bg-slate-800 py-2.5 text-sm font-extrabold text-white transition cursor-pointer"
              >
                পিন কনফার্ম করুন
              </button>
            </form>

            {authError && (
              <div className="md:col-span-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700 text-center">
                {authError}
              </div>
            )}
          </div>
        ) : (
          <>
            {profile?.role === "viewer" && viewerSummaries.length > 0 && (
              <ViewerPreviewNotice summaries={viewerSummaries} />
            )}
            <AuditAnalyticsPanel
              areaNamesById={areaNamesById}
              isAdmin={Boolean(isSupabaseAdmin || pinUnlocked)}
            />
          </>
        )}
      </main>
    </div>
  );
}
