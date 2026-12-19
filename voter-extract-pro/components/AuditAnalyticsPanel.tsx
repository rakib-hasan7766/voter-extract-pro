"use client";

import { useEffect, useMemo, useState, useCallback } from "react";
import {
  Activity,
  Download,
  RefreshCw,
  Search,
  ShieldAlert,
  Users,
  MapPin,
  FileSpreadsheet,
} from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import type { AuditAction } from "@/lib/auditLogger";

export interface AuditLogRow {
  id: number;
  actor_id: string | null;
  actor_email: string | null;
  actor_role: string;
  action: AuditAction | string;
  area_id: string | null;
  target_uid: string | null;
  meta: Record<string, unknown> | null;
  created_at: string;
}

interface AuditAnalyticsPanelProps {
  areaNamesById?: Record<string, string>;
  isAdmin: boolean;
}

const ACTION_LABELS: Record<string, string> = {
  login: "লগইন",
  logout: "লগআউট",
  search: "সার্চ",
  mark_serial: "সিরিয়াল মার্ক",
  star: "গুরুত্বপূর্ণ (★)",
  note: "নোট সেভ",
  copy_card: "কার্ড কপি",
  bulk_copy: "বাল্ক কপি",
  print_mini: "মিনি প্রিন্ট",
  print_batch: "ব্যাচ প্রিন্ট",
  upload_files: "ফাইল আপলোড",
  remove_file: "ফাইল অপসারণ",
  remove_voter: "ভোটার অপসারণ",
  clear_area: "এলাকা ক্লিয়ার",
  create_area: "নতুন এলাকা",
  rename_area: "এলাকার নাম বদল",
  delete_area: "এলাকা ডিলিট",
  restore_snapshot: "স্ন্যাপশট রিস্টোর",
  role_change: "রোল পরিবর্তন",
};

function formatTimeBn(iso: string): string {
  try {
    return new Date(iso).toLocaleString("bn-BD", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return iso;
  }
}

export default function AuditAnalyticsPanel({
  areaNamesById = {},
  isAdmin,
}: AuditAnalyticsPanelProps) {
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [actionFilter, setActionFilter] = useState<string>("all");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [isLiveConnected, setIsLiveConnected] = useState(false);

  const fetchLogs = useCallback(async () => {
    if (!supabase || !isAdmin) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("audit_logs")
        .select(
          "id, actor_id, actor_email, actor_role, action, area_id, target_uid, meta, created_at"
        )
        .order("created_at", { ascending: false })
        .limit(250);

      if (!error && Array.isArray(data)) {
        setLogs(data as AuditLogRow[]);
      }
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void fetchLogs();

    if (!supabase || !isAdmin) return;

    const channel = supabase
      .channel("audit-logs-realtime")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "audit_logs" },
        (payload) => {
          const incoming = payload.new as AuditLogRow;
          if (!incoming?.id) return;
          setLogs((prev) => {
            if (prev.some((r) => r.id === incoming.id)) return prev;
            return [incoming, ...prev].slice(0, 250);
          });
        }
      )
      .subscribe((status) => {
        setIsLiveConnected(status === "SUBSCRIBED");
      });

    return () => {
      setIsLiveConnected(false);
      void supabase?.removeChannel(channel);
    };
  }, [fetchLogs, isAdmin]);

  const filteredLogs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((row) => {
      if (actionFilter !== "all" && row.action !== actionFilter) return false;
      if (roleFilter !== "all" && row.actor_role !== roleFilter) return false;
      if (!q) return true;
      const areaLabel =
        (row.area_id && areaNamesById[row.area_id]) || row.area_id || "";
      const metaStr = row.meta ? JSON.stringify(row.meta).toLowerCase() : "";
      return (
        (row.actor_email || "").toLowerCase().includes(q) ||
        row.action.toLowerCase().includes(q) ||
        areaLabel.toLowerCase().includes(q) ||
        (row.target_uid || "").toLowerCase().includes(q) ||
        metaStr.includes(q)
      );
    });
  }, [logs, query, actionFilter, roleFilter, areaNamesById]);

  const userStats = useMemo(() => {
    const map = new Map<
      string,
      {
        email: string;
        role: string;
        total: number;
        marks: number;
        prints: number;
        lastAt: string;
      }
    >();

    for (const row of logs) {
      const key = row.actor_email || row.actor_id || "unknown";
      const existing = map.get(key) || {
        email: row.actor_email || "অজানা ইউজার",
        role: row.actor_role || "viewer",
        total: 0,
        marks: 0,
        prints: 0,
        lastAt: row.created_at,
      };
      existing.total += 1;
      if (row.action === "mark_serial") existing.marks += 1;
      if (row.action === "print_mini" || row.action === "print_batch") {
        existing.prints += 1;
      }
      if (row.created_at > existing.lastAt) existing.lastAt = row.created_at;
      map.set(key, existing);
    }

    return Array.from(map.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 8);
  }, [logs]);

  const areaStats = useMemo(() => {
    const map = new Map<string, { areaId: string; label: string; count: number }>();
    for (const row of logs) {
      if (!row.area_id) continue;
      const label = areaNamesById[row.area_id] || row.area_id;
      const cur = map.get(row.area_id) || {
        areaId: row.area_id,
        label,
        count: 0,
      };
      cur.count += 1;
      map.set(row.area_id, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [logs, areaNamesById]);

  const handleExportCsv = () => {
    const headers = [
      "id",
      "created_at",
      "actor_email",
      "actor_role",
      "action",
      "area_id",
      "area_name",
      "target_uid",
      "meta",
    ];
    const escapeCsv = (val: unknown) => {
      const s = typeof val === "string" ? val : JSON.stringify(val ?? "");
      return `"${s.replace(/"/g, '""')}"`;
    };
    const lines = [
      headers.join(","),
      ...filteredLogs.map((r) =>
        [
          r.id,
          r.created_at,
          r.actor_email || "",
          r.actor_role,
          r.action,
          r.area_id || "",
          (r.area_id && areaNamesById[r.area_id]) || "",
          r.target_uid || "",
          r.meta || {},
        ]
          .map(escapeCsv)
          .join(",")
      ),
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit_logs_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!isAdmin) {
    return (
      <div className="rounded-3xl border border-amber-300 bg-amber-50 p-5 text-amber-950 flex items-center gap-3 text-sm font-semibold shadow-xs">
        <ShieldAlert className="h-5 w-5 text-amber-700 shrink-0" />
        <span>লাইভ অ্যাক্টিভিটি লগ ও অ্যানালিটিক্স শুধুমাত্র অ্যাডমিন দেখতে পারেন।</span>
      </div>
    );
  }

  const uniqueActions = Array.from(new Set(logs.map((l) => l.action)));

  return (
    <div className="space-y-5">
      {/* প্রিমিয়াম হেডার */}
      <div className="rounded-3xl bg-gradient-to-r from-emerald-950 via-emerald-900 to-teal-900 p-5 sm:p-6 text-white shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex flex-wrap items-center gap-2 text-xs font-extrabold text-amber-300">
            <Activity className="h-4 w-4" />
            <span>A–Z LIVE ACTIVITY LOG & ANALYTICS</span>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] ${
                isLiveConnected
                  ? "bg-emerald-500/20 text-emerald-200 border border-emerald-400/40"
                  : "bg-white/10 text-slate-200 border border-white/15"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isLiveConnected ? "bg-emerald-400 animate-pulse" : "bg-slate-400"
                }`}
              />
              {isLiveConnected ? "REALTIME LIVE" : "SYNC READY"}
            </span>
          </div>
          <h3 className="text-lg sm:text-2xl font-black tracking-tight">
            কে, কখন, কোন এলাকায় কী করেছে
          </h3>
          <p className="text-xs text-emerald-100/80">
            মোট রেকর্ড: {logs.length.toLocaleString("bn-BD")} • ফিল্টারকৃত:{" "}
            {filteredLogs.length.toLocaleString("bn-BD")}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void fetchLogs()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold transition cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>রিফ্রেশ</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-amber-300 hover:bg-amber-200 text-emerald-950 text-xs font-black shadow-sm transition cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>CSV এক্সপোর্ট</span>
          </button>
        </div>
      </div>

      {/* Productivity & Area Summary Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-3xl border border-emerald-200/90 bg-white/95 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2 text-sm font-extrabold text-slate-950">
              <Users className="h-4 w-4 text-emerald-700" />
              <span>ইউজার-ভিত্তিক কাজের হিসাব</span>
            </div>
            <span className="text-[11px] font-bold text-slate-500">Top 8</span>
          </div>

          {userStats.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
              এখনো কোনো ইউজার অ্যাক্টিভিটি লগ রেকর্ড হয়নি।
            </div>
          ) : (
            <div className="space-y-3">
              {userStats.map((u) => {
                const maxTotal = userStats[0]?.total || 1;
                const pct = Math.max(8, Math.round((u.total / maxTotal) * 100));
                return (
                  <div key={u.email} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-slate-900 truncate">
                        {u.email}{" "}
                        <span className="ml-1 text-[10px] uppercase px-1.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-900">
                          {u.role}
                        </span>
                      </span>
                      <span className="font-mono font-bold text-emerald-800 shrink-0">
                        {u.total} • মার্ক {u.marks} • প্রিন্ট {u.prints}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-emerald-100 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-600 to-teal-500 rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-3xl border border-emerald-200/90 bg-white/95 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2 text-sm font-extrabold text-slate-950">
              <MapPin className="h-4 w-4 text-teal-700" />
              <span>এলাকাভিত্তিক অ্যাক্টিভিটি চাপ</span>
            </div>
            <span className="text-[11px] font-bold text-slate-500">
              {areaStats.length} এলাকা
            </span>
          </div>

          {areaStats.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
              এলাকা-সম্পর্কিত কোনো লগ পাওয়া যায়নি।
            </div>
          ) : (
            <div className="space-y-3">
              {areaStats.map((a) => {
                const maxCount = areaStats[0]?.count || 1;
                const pct = Math.max(8, Math.round((a.count / maxCount) * 100));
                return (
                  <div key={a.areaId} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-900">{a.label}</span>
                      <span className="font-mono font-bold text-teal-800">
                        {a.count}টি
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-teal-100 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-teal-600 to-emerald-500 rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ফিল্টার বার */}
      <div className="rounded-2xl border border-emerald-200/90 bg-white/95 p-3.5 shadow-xs flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ইমেইল, এলাকা, ভোটার UID বা মেটা দিয়ে খুঁজুন..."
            className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 text-xs sm:text-sm focus:bg-white focus:outline-none focus:border-emerald-600"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-bold bg-white text-slate-800"
        >
          <option value="all">সব রোল</option>
          <option value="admin">Admin</option>
          <option value="member">Member</option>
          <option value="staff">Staff</option>
          <option value="viewer">Viewer</option>
        </select>

        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-bold bg-white text-slate-800"
        >
          <option value="all">সব অ্যাকশন</option>
          {uniqueActions.map((act) => (
            <option key={act} value={act}>
              {ACTION_LABELS[act] || act}
            </option>
          ))}
        </select>
      </div>

      {/* লগ টেবিল */}
      <div className="rounded-3xl border border-emerald-200/90 bg-white/95 overflow-hidden shadow-xs">
        <div className="overflow-x-auto max-h-[500px]">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead className="bg-emerald-950 text-emerald-50 sticky top-0 z-10">
              <tr>
                <th className="py-3.5 px-4 font-bold">সময়</th>
                <th className="py-3.5 px-4 font-bold">ইউজার</th>
                <th className="py-3.5 px-4 font-bold">রোল</th>
                <th className="py-3.5 px-4 font-bold">অ্যাকশন</th>
                <th className="py-3.5 px-4 font-bold">এলাকা</th>
                <th className="py-3.5 px-4 font-bold">বিস্তারিত (Meta)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 px-4 text-center">
                    <div className="inline-flex flex-col items-center gap-2 text-slate-500">
                      <FileSpreadsheet className="h-7 w-7 text-emerald-700/60" />
                      <p className="text-sm font-bold text-slate-700">
                        {loading
                          ? "অ্যাক্টিভিটি লগ লোড হচ্ছে..."
                          : "কোনো অ্যাক্টিভিটি লগ পাওয়া যায়নি"}
                      </p>
                      {!loading && (
                        <p className="text-xs text-slate-500">
                          Supabase-এ `audit_logs` টেবিলের RLS/Realtime চালু থাকলে নতুন অ্যাকশন সাথে সাথে এখানে আসবে।
                        </p>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredLogs.map((row) => (
                  <tr key={row.id} className="hover:bg-emerald-50/50 transition">
                    <td className="py-3 px-4 whitespace-nowrap font-mono text-xs text-slate-600">
                      {formatTimeBn(row.created_at)}
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-900">
                      {row.actor_email || row.actor_id || "-"}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-slate-100 text-slate-800 uppercase">
                        {row.actor_role}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-extrabold text-emerald-800 whitespace-nowrap">
                      {ACTION_LABELS[row.action] || row.action}
                    </td>
                    <td className="py-3 px-4 text-slate-700 whitespace-nowrap font-semibold">
                      {(row.area_id && areaNamesById[row.area_id]) || row.area_id || "-"}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-xs truncate font-mono">
                      {row.target_uid ? `UID:${row.target_uid} ` : ""}
                      {row.meta && Object.keys(row.meta).length > 0
                        ? JSON.stringify(row.meta)
                        : ""}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
