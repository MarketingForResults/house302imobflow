export type AppAdminRole = "master" | "admin" | "it_support" | "manager" | "financial" | "broker" | "owner" | "tenant";

/** Only a master may create/promote master accounts or operate on an existing master. */
export function canManageUserRoles(
  actorRoles: readonly string[],
  targetRoles: readonly string[],
  requestedRole?: AppAdminRole,
): boolean {
  const isMaster = actorRoles.includes("master");
  const isAdmin = isMaster || actorRoles.includes("admin");
  if (!isAdmin) return false;
  if (!isMaster && (requestedRole === "master" || targetRoles.includes("master"))) return false;
  return true;
}
