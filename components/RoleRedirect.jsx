"use client";

/*
 * File Overview:
 * Use Case: Role-based client redirects enforce karta hai invalid route access par.
 * Project Role: Post-login navigation correctness maintain karta hai.
 * Trigger: Signed-in state + pathname changes ke saath effect run.
 * File Path: components/RoleRedirect.jsx
 */
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { roleRedirect } from "@/lib/userRoles";

export default function RoleRedirect({ role }) {
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => {
    const destination = roleRedirect(role, pathname);
    if (destination) router.replace(destination);
  }, [role, pathname, router]);

  return null;
}
