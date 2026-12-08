import "dotenv/config";
import { createClerkClient } from "@clerk/nextjs/server";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../lib/generated/prisma/client.ts";
import { syncClerkRole } from "../lib/clerkRole.js";

// Preview: npm run sync-clerk-roles
// Apply:   npm run sync-clerk-roles -- --apply
const apply = process.argv.includes("--apply");
const db = new PrismaClient({ adapter: new PrismaPg({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 10000,
}) });

async function main() {
  if (!process.env.CLERK_SECRET_KEY || !process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL and CLERK_SECRET_KEY are required.");
  }
  const client = createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY });
  const summary = { updated: 0, unchanged: 0, missingInClerk: 0, failed: 0 };
  let cursor;
  while (true) {
    const users = await db.user.findMany({
      select: { id: true, clerkUserId: true, role: true },
      orderBy: { id: "asc" }, take: 100,
      ...(cursor && { cursor: { id: cursor }, skip: 1 }),
    });
    if (!users.length) break;
    for (const user of users) {
      try {
        const profile = await client.users.getUser(user.clerkUserId);
        if (profile.publicMetadata?.role === user.role) {
          summary.unchanged++;
        } else {
          if (apply) await syncClerkRole(client, user, profile);
          console.log(`${apply ? "Synced" : "Would sync"} ${user.clerkUserId}: ${user.role}`);
          summary.updated++;
        }
      } catch (error) {
        if (error.status === 404) summary.missingInClerk++;
        else {
          summary.failed++;
          console.error(`Role sync failed for ${user.clerkUserId} (status ${error.status ?? "unknown"}).`);
        }
      }
    }
    cursor = users.at(-1).id;
  }
  console.log(`${apply ? "Applied" : "Preview"}: ${JSON.stringify(summary)}`);
  if (summary.failed) process.exitCode = 1;
}

main().catch((error) => {
  console.error("Role sync could not complete:", error.message);
  process.exitCode = 1;
}).finally(() => db.$disconnect());
