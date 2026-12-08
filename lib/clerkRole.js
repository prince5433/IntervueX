import { ROLE_LABELS } from "./userRoles.js";

// The database owns the role. Clerk metadata is a searchable identity label,
// never a replacement for the server's database authorization checks.
export async function syncClerkRole(client, dbUser, profile) {
  if (!Object.hasOwn(ROLE_LABELS, dbUser.role)) throw new Error("Invalid account role");
  const user = profile ?? await client.users.getUser(dbUser.clerkUserId);
  if (user.id !== dbUser.clerkUserId) throw new Error("Account identity mismatch");
  if (user.publicMetadata?.role === dbUser.role) return false;
  await client.users.updateUserMetadata(dbUser.clerkUserId, {
    publicMetadata: { role: dbUser.role },
  });
  return true;
}
