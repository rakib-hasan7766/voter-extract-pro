import { supabase } from "@/lib/supabaseClient";
import type { VoterWithSource } from "@/app/page";

export type SnapshotReason = "before_upload" | "before_clear" | "manual";

export interface AreaSnapshotPayload {
  id: string;
  name: string;
  voters: VoterWithSource[];
  loadedFiles: string[];
  rawText?: string;
}

export async function createAreaSnapshot(
  area: AreaSnapshotPayload,
  reason: SnapshotReason
): Promise<boolean> {
  try {
    if (!supabase) return false;
    const { data } = await supabase.auth.getUser();
    const userId = data.user?.id ?? null;

    const { error } = await supabase.from("area_snapshots").insert({
      area_id: area.id,
      area_name: area.name,
      reason,
      voter_count: area.voters.length,
      snapshot_data: {
        voters: area.voters,
        loadedFiles: area.loadedFiles,
        rawText: area.rawText ?? "",
      },
      created_by: userId,
    });

    if (error) {
      console.error("Snapshot insert failed:", error);
      return false;
    }
    return true;
  } catch (err) {
    console.error("Snapshot error:", err);
    return false;
  }
}