"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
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
  Check,
  Loader2,
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import { useAuthProfile } from "@/hooks/useAuthProfile";
import AuditAnalyticsPanel from "@/components/AuditAnalyticsPanel";
import ViewerPreviewNotice from "@/components/ViewerPreviewNotice";
import PendingUsersPanel from "@/components/PendingUsersPanel";
import { loadVoterSession, pullAllAreasFromCloud, AreaWorkspace } from "@/lib/voterStorage";
import type { AppRole } from "@/lib/rbac";

const ADMIN_PIN = (process.env.NEXT_PUBLIC_ADMIN_PIN || "2026").trim();
const ADMIN_SESSION_EXPIRY_KEY = "voter_extract_admin_expiry";

interface AreaMeta {
  id: string;
  name: string;
  voterCount: number;
  fileCount: number;
}

interface ManagedProfileRow {
  id: string;
  email: string;
  full_name?: string | null;
  role: AppRole;
  assigned_area_ids: string[];
  is_active: boolean;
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

  // ইউজারদের এলাকা বরাদ্দ ম্যানেজমেন্ট স্টেট
  const [managedUsers, setManagedUsers] = useState<ManagedProfileRow[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [savingUserId, setSavingUserId] = useState<string | null>(null);
  const [assignmentNotice, setAssignmentNotice] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const rawExpiry = window.localStorage.getItem(ADMIN_SESSION_EXPIRY_KEY);
      if (rawExpiry && Number(rawExpiry) > Date.now()) {
        setPinUnlocked(true);
      }
    }

    let mounted = true;
    void (async () => {
      const cloudAreas: AreaWorkspace[] | null = await pullAllAreasFromCloud();
      if (mounted && cloudAreas && cloudAreas.length > 0) {
        setAreasMeta(
          cloudAreas.map((a) => ({
            id: a.id,
            name: a.name,
            voterCount: a.voters?.length || 0,
            fileCount: a.loadedFiles?.length || 0,
          }))
        );
        return;
      }

      const saved = await loadVoterSession();
      if (!mounted || !saved?.areas) return;
      setAreasMeta(
        saved.areas.map((a) => ({
          id: a.id,
          name: a.name,
          voterCount: a.voters?.length || 0,
          fileCount: a.loadedFiles?.length || 0,
        }))
      );
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const isSupabaseAdmin = profile?.role === "admin" && Boolean(profile?.is_active);
  const isViewer = profile?.role === "viewer" && !pinUnlocked;
  const hasAdminAccess = Boolean(isSupabaseAdmin || pinUnlocked);
  const hasAnyAccess = Boolean(hasAdminAccess || profile?.is_active);

  const loadManagedUsers = useCallback(async () => {
    if (!supabase || !hasAdminAccess) return;
    setLoadingUsers(true);
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, email, full_name, role, assigned_area_ids, is_active")
        .order("email", { ascending: true });

      if (!error && Array.isArray(data)) {
        setManagedUsers(
          data.map((row: any) => ({
            id: String(row.id),
            email: String(row.email || ""),
            full_name: row.full_name ?? null,
            role: (row.role as AppRole) || "viewer",
            assigned_area_ids: Array.isArray(row.assigned_area_ids)
              ? row.assigned_area_ids.map(String)
              : [],
            is_active: Boolean(row.is_active),
          }))
        );
      }
    } finally {
      setLoadingUsers(false);
    }
  }, [hasAdminAccess]);

  useEffect(() => {
    if (hasAdminAccess) {
      void loadManagedUsers();
    }
  }, [hasAdminAccess, loadManagedUsers]);

  const persistUserAreas = async (userId: string, nextAreaIds: string[]) => {
    if (!supabase) {
      setAssignmentNotice("Supabase সংযুক্ত নেই।");
      return;
    }

    const normalizedIds = Array.from(new Set(nextAreaIds));
    setSavingUserId(userId);
    setAssignmentNotice(null);

    try {
      const { error } = await supabase
        .from("profiles")
        .update({ assigned_area_ids: normalizedIds })
        .eq("id", userId);

      if (error) {
        setAssignmentNotice(`এলাকা সেভ করা যায়নি: ${error.message}`);
        return;
      }

      setManagedUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, assigned_area_ids: normalizedIds } : u))
      );
      setAssignmentNotice(
        normalizedIds.length === 0
          ? "এলাকা বরাদ্দ ০ করা হয়েছে (কোনো এলাকা দেখা যাবে না)।"
          : `${normalizedIds.length}টি এলাকা বরাদ্দ সেভ হয়েছে।`
      );
    } finally {
      setSavingUserId(null);
    }
  };

  const handleToggleUserArea = async (userRow: ManagedProfileRow, areaId: string) => {
    const exists = userRow.assigned_area_ids.includes(areaId);
    const nextIds = exists
      ? userRow.assigned_area_ids.filter((id) => id !== areaId)
      : [...userRow.assigned_area_ids, areaId];
    await persistUserAreas(userRow.id, nextIds);
  };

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
                {hasAdminAccess && (
                  <section className="rounded-3xl border border-emerald-200/90 bg-white/95 p-5 sm:p-6 shadow-sm space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h2 className="text-base sm:text-lg font-extrabold text-slate-950">
                          ইউজার অনুযায়ী এলাকা বরাদ্দ (Area Access Control)
                        </h2>
                        <p className="text-xs text-slate-600">
                          যেকোনো ইউজারকে ০টি, ১টি, ২টি বা সবগুলো এলাকা দেখার অনুমতি দিন। Admin সব এলাকা দেখতে পায়।
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void loadManagedUsers()}
                        className="self-start sm:self-auto rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-extrabold text-emerald-900 hover:bg-emerald-100 transition cursor-pointer"
                      >
                        লিস্ট রিফ্রেশ
                      </button>
                    </div>

                    {assignmentNotice && (
                      <div className="rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-950">
                        {assignmentNotice}
                      </div>
                    )}

                    {loadingUsers ? (
                      <div className="py-8 text-center text-xs font-bold text-slate-600 flex items-center justify-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin text-emerald-700" />
                        <span>ইউজার ও এলাকার তালিকা লোড হচ্ছে...</span>
                      </div>
                    ) : managedUsers.length === 0 ? (
                      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center text-xs font-semibold text-slate-600">
                        কোনো প্রোফাইল পাওয়া যায়নি।
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {managedUsers.map((u) => {
                          const isSaving = savingUserId === u.id;
                          const isRowAdmin = u.role === "admin";
                          const assignedCount = u.assigned_area_ids.length;

                          return (
                            <div
                              key={u.id}
                              className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-3"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-sm font-extrabold text-slate-950 truncate">
                                      {u.full_name || u.email}
                                    </span>
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-emerald-900 text-amber-300">
                                      {u.role}
                                    </span>
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                        u.is_active
                                          ? "bg-emerald-100 text-emerald-900"
                                          : "bg-amber-100 text-amber-900"
                                      }`}
                                    >
                                      {u.is_active ? "Active" : "Pending"}
                                    </span>
                                  </div>
                                  <p className="text-xs text-slate-500 truncate">{u.email}</p>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-xs font-bold text-slate-700 mr-1">
                                    {isRowAdmin
                                      ? "সব এলাকা"
                                      : `বরাদ্দ: ${assignedCount}টি`}
                                  </span>
                                  {!isRowAdmin && areasMeta.length > 0 && (
                                    <>
                                      <button
                                        type="button"
                                        disabled={isSaving}
                                        onClick={() =>
                                          void persistUserAreas(
                                            u.id,
                                            areasMeta.map((a) => a.id)
                                          )
                                        }
                                        className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-extrabold text-emerald-900 hover:bg-emerald-50 cursor-pointer disabled:opacity-50"
                                      >
                                        সব দিন
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isSaving}
                                        onClick={() => void persistUserAreas(u.id, [])}
                                        className="rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-extrabold text-rose-700 hover:bg-rose-50 cursor-pointer disabled:opacity-50"
                                      >
                                        ০ করুন
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>

                              {isRowAdmin ? (
                                <p className="text-xs font-semibold text-emerald-800">
                                  Admin রোলের জন্য আলাদা এলাকা সীমাবদ্ধতা নেই।
                                </p>
                              ) : areasMeta.length === 0 ? (
                                <p className="text-xs text-slate-500">
                                  ক্লাউডে এখনো কোনো এলাকা পাওয়া যায়নি।
                                </p>
                              ) : (
                                <div className="flex flex-wrap gap-2">
                                  {areasMeta.map((area) => {
                                    const checked = u.assigned_area_ids.includes(area.id);
                                    return (
                                      <button
                                        key={area.id}
                                        type="button"
                                        disabled={isSaving}
                                        onClick={() => void handleToggleUserArea(u, area.id)}
                                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer disabled:opacity-60 ${
                                          checked
                                            ? "border-emerald-700 bg-emerald-800 text-white shadow-xs"
                                            : "border-slate-300 bg-white text-slate-700 hover:border-emerald-400"
                                        }`}
                                      >
                                        <span
                                          className={`h-4 w-4 rounded flex items-center justify-center border ${
                                            checked
                                              ? "border-amber-300 bg-amber-300 text-emerald-950"
                                              : "border-slate-400 bg-white"
                                          }`}
                                        >
                                          {checked && <Check className="h-3 w-3 stroke-[3]" />}
                                        </span>
                                        <span>{area.name}</span>
                                        <span className="opacity-75 text-[10px]">
                                          ({area.voterCount})
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                )}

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
