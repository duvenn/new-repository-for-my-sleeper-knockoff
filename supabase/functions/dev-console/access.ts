// The single server-side rule for developer access. Only the owner account and
// accounts whose app_metadata (never user_metadata) says "developer" pass.
// app_metadata can only be changed with the service key.
export const DEVELOPER_USER_ID = "915d781a-6afb-44f0-a868-0a283a8af751";
type AuthUser = { id?: string; app_metadata?: Record<string, unknown> } | null | undefined;
export function isDeveloper(user: AuthUser): boolean {
  return Boolean(user?.id && (user.id === DEVELOPER_USER_ID || user.app_metadata?.role === "developer"));
}
