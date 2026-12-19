export type AppRole = "admin" | "staff" | "member" | "viewer";
export type AppRole = "admin" | "staff" | "member" | "viewer";
export type UserRole = AppRole;
export interface UserProfile {
  id: string;
  email: string;
  full_name?: string;
  role: AppRole;
  assigned_area_ids: string[];
  is_active: boolean;
}

export interface RolePermissions {
  maxResultsPerArea: number | null; // null মানে আনলিমিটেড
  canLoadMore: boolean;
  canInteractCards: boolean; // স্টার, সিরিয়াল মার্ক, নোট, কপি, প্রিন্ট
  canUploadAndCreateArea: boolean;
  canRenameArea: boolean;
  canDelete: boolean; // ডিলিট (তবুও পিন চাইবে)
  canAccessAdmin: boolean;
}

export function normalizeRole(role?: string | null): AppRole {
  const r = String(role || "").toLowerCase().trim();
  if (r === "admin") return "admin";
  if (r === "staff") return "staff";
  if (r === "member") return "member";
  return "viewer";
}

export function getRolePermissions(role?: string | null): RolePermissions {
  const r = normalizeRole(role);

  switch (r) {
    case "admin":
      return {
        maxResultsPerArea: null,
        canLoadMore: true,
        canInteractCards: true,
        canUploadAndCreateArea: true,
        canRenameArea: true,
        canDelete: true,
        canAccessAdmin: true,
      };
    case "staff":
      return {
        maxResultsPerArea: null,
        canLoadMore: true,
        canInteractCards: true,
        canUploadAndCreateArea: true,
        canRenameArea: true,
        canDelete: false,
        canAccessAdmin: false,
      };
    case "member":
      return {
        maxResultsPerArea: null,
        canLoadMore: true,
        canInteractCards: true,
        canUploadAndCreateArea: false,
        canRenameArea: false,
        canDelete: false,
        canAccessAdmin: false,
      };
    case "viewer":
    default:
      return {
        maxResultsPerArea: 5,
        canLoadMore: false,
        canInteractCards: false,
        canUploadAndCreateArea: false,
        canRenameArea: false,
        canDelete: false,
        canAccessAdmin: false,
      };
  }
}
