import { supabase } from "@/lib/supabaseClient";
import type { UserRole } from "@/lib/rbac";

export type AuditAction =
  | "login"
  | "logout"
  | "search"
  | "mark_serial"
  | "star"
  | "note"
  | "copy_card"
  | "bulk_copy"
  | "print_mini"
  | "print_batch"
  | "upload_files"
  | "remove_file"
  | "remove_voter"
  | "clear_area"
  | "create_area"
  | "rename_area"
  | "delete_area"
  | "restore_snapshot"
  | "role_change";

export interface AuditLogInput {
  action: AuditAction;
  actorId?: string | null;
  actorEmail?: string | null;
  actorRole?: UserRole;
  areaId?: string | null;
  targetUid?: string | null;
  meta?: Record<string, unknown>;
}

export async function logAuditEvent(input: AuditLogInput): Promise<void> {
  try {
    if (!supabase) return;

    let actorId = input.actorId ?? null;
    let actorEmail = input.actorEmail ?? null;
    let actorRole: UserRole = input.actorRole ?? "viewer";

    if (!actorId) {
      const { data } = await supabase.auth.getUser();
      actorId = data.user?.id ?? null;
      actorEmail = data.user?.email ?? null;
    }

    if (!actorId) return;

    await supabase.from("audit_logs").insert({
      actor_id: actorId,
      actor_email: actorEmail,
      actor_role: actorRole,
      action: input.action,
      area_id: input.areaId ?? null,
      target_uid: input.targetUid ?? null,
      meta: input.meta ?? {},
    });
  } catch (err) {
    console.error("Failed to write audit log:", err);
  }
}