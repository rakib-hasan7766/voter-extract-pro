export type UserRole = "admin" | "member" | "staff" | "viewer";

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  assigned_area_ids: string[];
  is_active: boolean;
}

export function normalizeRole(role?: string | null): UserRole {
  if (role === "admin" || role === "member" || role === "staff" || role === "viewer") {
    return role;
  }
  return "viewer";
}

export function canAccessFullVoterData(role: UserRole): boolean {
  return role === "admin" || role === "member" || role === "staff";
}

export function canManageAreasAndUsers(role: UserRole): boolean {
  return role === "admin";
}

export function canUploadOrDeleteFiles(role: UserRole): boolean {
  return role === "admin" || role === "member";
}

export function canMarkOrNote(role: UserRole, areaId?: string, profile?: UserProfile | null): boolean {
  if (!profile || !profile.is_active) return false;
  if (role === "admin") return true;
  if (role === "viewer") return false;
  if (!areaId) return role === "member" || role === "staff";
  return profile.assigned_area_ids.includes(areaId);
}

export function filterAreasByRole<T extends { id: string }>(
  areas: T[],
  profile: UserProfile | null
): T[] {
  if (!profile || !profile.is_active) return [];
  if (profile.role === "admin") return areas;
  if (profile.role === "viewer") return areas; // Viewer সামারি/১/৫ প্রিভিউ পাবে
  return areas.filter((a) => profile.assigned_area_ids.includes(a.id));
}