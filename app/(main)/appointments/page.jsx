/*
 * File Overview:
 * Use Case: Interviewee appointments ko upcoming/past sections me organize karta hai.
 * Project Role: Booked sessions ka personal timeline view provide karta hai.
 * Trigger: Interviewee appointments route visit kare tab.
 * File Path: app/(main)/appointments/page.jsx
 */
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getIntervieweeAppointments } from "@/actions/appointments";
import { AppointmentCard } from "@/components/AppointmentCard";
import PageHeader from "@/components/reusables";
import { Button } from "@/components/ui/button";
import { CalendarDays } from "lucide-react";
import { getCurrentUser } from "@/actions/user";
import { roleRedirect } from "@/lib/userRoles";

const RECORDING_STATUS_MESSAGES = {
  processing:
    "Recording isn't ready yet. Stream is still processing it — check again in a few minutes.",
  "booking-not-found": "We couldn't find that booking.",
  "missing-call-id": "That session doesn't have a recording linked.",
  "upgrade-required":
    "Recordings are a Pro plan feature. Upgrade to access session replays.",
};

export default async function MyAppointmentsPage({ searchParams }) {
  const { userId } = await auth();
  if (!userId) redirect("/");
  const user = await getCurrentUser();
  if (!user) redirect("/onboarding");
  const destination = roleRedirect(user.role, "/appointments");
  if (destination) redirect(destination);

  const appointments = await getIntervieweeAppointments();
  const now = new Date();
  const scheduled = appointments.filter(
    (a) => a.status === "SCHEDULED" && new Date(a.startTime) > now
  );
  const past = appointments.filter(
    (a) => a.status !== "SCHEDULED" || new Date(a.endTime) <= now
  );

  const recordingStatus = (await searchParams)?.recording;
  const recordingMessage =
    typeof recordingStatus === "string"
      ? RECORDING_STATUS_MESSAGES[recordingStatus]
      : null;

  return (
    <main className="min-h-screen bg-black">
      {/* ── Page header ── */}
      <PageHeader
        label="My appointments"
        gray="Your interview"
        gold="sessions"
        description="All your upcoming and past mock interviews in one place."
      />

      <div className="max-w-6xl mx-auto px-8 lg:px-0 py-8 flex flex-col gap-14">
        {recordingMessage && (
          <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 px-5 py-4 text-sm text-amber-200">
            {recordingMessage}
          </div>
        )}

        {/* ── Empty state ── */}
        {appointments.length === 0 && (
          <div className="flex flex-col items-center justify-center py-28 gap-5 text-center">
            <span className="w-16 h-16 rounded-2xl bg-amber-400/10 border border-amber-400/20 flex items-center justify-center text-3xl">
              <CalendarDays size={28} className="text-amber-400" />
            </span>
            <div>
              <p className="text-base text-stone-400 font-light">
                No sessions booked yet.
              </p>
              <p className="text-sm text-stone-600 mt-1">
                Browse expert interviewers and book your first session.
              </p>
            </div>
            <Button variant="gold" asChild>
              <Link href="/explore">Browse interviewers →</Link>
            </Button>
          </div>
        )}

        {/* ── Upcoming ── */}
        {scheduled.length > 0 && (
          <div className="flex flex-col gap-5">
            <div className="flex items-center gap-4">
              <p className="text-xs font-semibold text-stone-500 tracking-widest uppercase">
                Upcoming ({scheduled.length})
              </p>
              <div className="flex-1 h-px bg-white/5" />
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {scheduled.map((b) => (
                <AppointmentCard key={b.id} booking={b} mode="interviewee" />
              ))}
            </div>
          </div>
        )}
        {/* ── Past ── */}
        {past.length > 0 && (
          <div className="flex flex-col gap-5">
            <div className="flex items-center gap-4">
              <p className="text-xs font-semibold text-stone-500 tracking-widest uppercase">
                Past ({past.length})
              </p>
              <div className="flex-1 h-px bg-white/5" />
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {past.map((b) => (
                <AppointmentCard
                  key={b.id}
                  booking={b}
                  mode="interviewee"
                  isPast={true}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
