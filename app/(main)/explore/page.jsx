/*
 * File Overview:
 * Use Case: Explore page shell aur interviewer grid mount karta hai.
 * Project Role: Candidate discovery flow ka root page hai.
 * Trigger: Explore route open hone par.
 * File Path: app/(main)/explore/page.jsx
 */
import { getInterviewers } from "@/actions/explore";
import PageHeader from "@/components/reusables";
import ExploreGrid from "./components/ExploreGrid";
import { getCurrentUser } from "@/actions/user";
import { redirect } from "next/navigation";
import { roleRedirect } from "@/lib/userRoles";

export default async function ExplorePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/onboarding");
  const destination = roleRedirect(user.role, "/explore");
  if (destination) redirect(destination);
  const interviewers = await getInterviewers();
  return (
    <main className="min-h-screen bg-black">
      {/* Page header */}
      <PageHeader
        label="Explore"
        gray="Find your"
        gold="expert interviewer"
        description="Browse senior engineers from top companies."
      />

      {/* Content */}
      <div className="max-w-6xl mx-auto px-8 xl:px-0 py-10">
        <ExploreGrid interviewers={interviewers} />
      </div>
    </main>
  );
}
