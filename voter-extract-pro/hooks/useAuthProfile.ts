"use client";

import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabaseClient";
import { normalizeRole, type UserProfile } from "@/lib/rbac";

export interface ViewerAreaSummary {
  area_id: string;
  area_name: string;
  total_voter_count: number;
  preview_limit: number;
  file_count: number;
  updated_at: string;
}

export function useAuthProfile() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [viewerSummaries, setViewerSummaries] = useState<ViewerAreaSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const loadProfileAndSummaries = useCallback(async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const { data: authData } = await supabase.auth.getUser();
      const user = authData.user;

      if (!user) {
        setProfile(null);
        setViewerSummaries([]);
        setLoading(false);
        return;
      }

      const { data: row } = await supabase
        .from("profiles")
        .select("id, email, full_name, role, assigned_area_ids, is_active")
        .eq("id", user.id)
        .single();

      const resolvedProfile: UserProfile = {
        id: user.id,
        email: row?.email || user.email || "",
        full_name: row?.full_name || "",
        role: normalizeRole(row?.role),
        assigned_area_ids: Array.isArray(row?.assigned_area_ids)
          ? row.assigned_area_ids
          : [],
        is_active: row?.is_active ?? false,
      };

      setProfile(resolvedProfile);

      if (resolvedProfile.role === "viewer") {
        const { data: summaries } = await supabase.rpc("get_viewer_area_summaries");
        setViewerSummaries(Array.isArray(summaries) ? summaries : []);
      } else {
        setViewerSummaries([]);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfileAndSummaries();

    if (!supabase) return;
    const { data: sub } = supabase.auth.onAuthStateChange(() => {
      void loadProfileAndSummaries();
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, [loadProfileAndSummaries]);

  return { profile, viewerSummaries, loading, refresh: loadProfileAndSummaries };
}
