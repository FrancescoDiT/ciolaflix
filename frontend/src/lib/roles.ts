import type { UserRole } from "./api/types";

/** From the lowest. The server applies the same rules: here they decide only what is shown. */
const ROLES: UserRole[] = ["user", "admin", "superadmin"];

/** Whoever finds the users in the menu. */
export const isAdmin = (role: UserRole) => role !== "user";

/** Each role creates, changes and deletes the accounts of the lower ones only, so nobody does it to their own. */
export const canManage = (mine: UserRole, other: UserRole) => ROLES.indexOf(mine) > ROLES.indexOf(other);
