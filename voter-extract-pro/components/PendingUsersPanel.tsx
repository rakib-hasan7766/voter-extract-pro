"use client";

import { useEffect, useState, useCallback } from "react";
import { Users, CheckCircle2, Ban, RefreshCw } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";

interface ProfileRow {
  id: string;
  email: string;
  full_name?: string | null;
  role: string;
  is_active: boolean;
  created_at?: string;
}

export default function PendingUsersPanel() {
  const [users, setUsers] = useState<ProfileRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, email, full_name, role, is_active, created_at")
        .order("created_at", { ascending: false });

      if (error) {
        setErrorMsg(error.message);
        return;
      }
      if (Array.isArray(data)) {
        setUsers(data as ProfileRow[]);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const updateUser = async (
    id: string,
    patch: { is_active?: boolean; role?: string }
  ) => {
    if (!supabase) return;
    setErrorMsg(null);
    const { error } = await supabase.from("profiles").update(patch).eq("id", id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    await loadUsers();
  };

  const pendingCount = users.filter((u) => !u.is_active).length;

  return (
    <div className="rounded-3xl border border-emerald-200/90 bg-white/95 p-5 shadow-xs space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-emerald-700" />
          <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
            ইউজার ও পেন্ডিং অনুমোদন
          </h3>
          {pendingCount > 0 && (
            <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-xs font-extrabold">
              পেন্ডিং: {pendingCount}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => void loadUsers()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>রিফ্রেশ</span>
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700">
          {errorMsg}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs sm:text-sm">
          <thead className="bg-emerald-50 text-emerald-950">
            <tr>
              <th className="py-2.5 px-3 font-bold">নাম / ইমেইল</th>
              <th className="py-2.5 px-3 font-bold">রোল</th>
              <th className="py-2.5 px-3 font-bold">স্ট্যাটাস</th>
              <th className="py-2.5 px-3 font-bold text-right">অ্যাকশন</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-6 text-center text-xs text-slate-500">
                  {loading ? "ইউজার তালিকা লোড হচ্ছে..." : "কোনো প্রোফাইল পাওয়া যায়নি।"}
                </td>
              </tr>
            ) : (
              users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-3">
                    <div className="font-bold text-slate-900">
                      {u.full_name || "নাম নেই"}
                    </div>
                    <div className="text-[11px] text-slate-500">{u.email}</div>
                  </td>
                  <td className="py-2.5 px-3">
                    <select
                      value={u.role}
                      onChange={(e) =>
                        void updateUser(u.id, { role: e.target.value })
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-bold"
                    >
                      <option value="viewer">viewer</option>
                      <option value="member">member</option>
                      <option value="staff">staff</option>
                      <option value="admin">admin</option>
                    </select>
                  </td>
                  <td className="py-2.5 px-3">
                    {u.is_active ? (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-extrabold">
                        Approved
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-extrabold">
                        Pending
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                    {!u.is_active ? (
                      <button
                        type="button"
                        onClick={() => void updateUser(u.id, { is_active: true })}
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Approve</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void updateUser(u.id, { is_active: false })}
                        className="inline-flex items-center gap-1 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-700 cursor-pointer"
                      >
                        <Ban className="h-3.5 w-3.5" />
                        <span>Block</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
