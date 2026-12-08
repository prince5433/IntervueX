/*
 * File Overview:
 * Use Case: Interviewer dashboard tabs ke liye required server data parallel load karta hai.
 * Project Role: Interviewer operations view ka root orchestrator hai.
 * Trigger: Dashboard route hit hone par.
 * File Path: app/(main)/dashboard/page.jsx
 */
import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import PageHeader from "@/components/reusables";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  getAvailability,
  getInterviewerAppointments,
  getInterviewerStats,
  getWithdrawalHistory,
} from "@/actions/dashboard";
import AvailabilitySection from "./components/AvailabilitySection";
import AppointmentsSection from "./components/AppointmentsSection";
import EarningsSection from "./components/EarningsSection";
import { ClipboardList, Clock, Wallet } from "lucide-react";
import { getCurrentUser } from "@/actions/user";
import { roleRedirect } from "@/lib/userRoles";

export default async function InterviewerDashboardPage({ searchParams }) {
  const requestedTab = (await searchParams)?.tab;
  const defaultTab = ["appointments", "availability", "earnings"].includes(requestedTab) ? requestedTab : "earnings";
  const user = await currentUser();
  if (!user) redirect("/");

  const dbUser = await getCurrentUser();
  if (!dbUser) redirect("/onboarding");
  const destination = roleRedirect(dbUser.role, "/dashboard");
  if (destination) redirect(destination);

  // Note: independent data fetches parallel me chal rahe hain,
  // isse dashboard TTFB kaafi better hota hai.
  const [availability, appointments, stats, withdrawalHistory] =
    await Promise.all([
      getAvailability(),
      getInterviewerAppointments(),
      getInterviewerStats(),

      // Assignment
      getWithdrawalHistory(),
    ]);
  return (
    <main className="min-h-screen bg-black">
      {/* Page header */}
      <PageHeader
        label="Interviewer dashboard"
        gray="Welcome back,"
        gold={dbUser.name?.split(" ")[0] ?? "Interviewer"}
        description={
          // Note: profile incomplete ho to UI break na kare,
          // isliye description optional fallback ke saath render hota hai.
          dbUser.title && dbUser.company
            ? `${dbUser.title} · ${dbUser.company}`
            : undefined
        }
        right={
          <div>
            <p className="text-xs text-stone-600">Credit balance</p>
            <p className="font-serif text-3xl leading-none bg-linear-to-br from-amber-300 to-amber-500 bg-clip-text text-transparent text-right">
              {stats?.creditBalance ?? 0}
            </p>
          </div>
        }
      />

      {/* Tabbed content */}
      <div className="max-w-6xl mx-auto px-8 py-10">
        <Tabs key={defaultTab} defaultValue={defaultTab}>
          <TabsList className="bg-[#0f0f11] border border-white/10 mb-8 w-full">
            <TabsTrigger value="earnings" className="p-5">
              <Wallet size={16} className="text-amber-400" /> Earnings
            </TabsTrigger>
            <TabsTrigger value="appointments" className="p-5">
              <ClipboardList size={18} className="text-amber-400" />{" "}
              Appointments
            </TabsTrigger>
            <TabsTrigger value="availability" className="p-5">
              <Clock size={18} className="text-amber-400" /> Availability
            </TabsTrigger>
          </TabsList>

          <TabsContent value="appointments">
            <AppointmentsSection appointments={appointments} />
          </TabsContent>

          <TabsContent value="availability">
            <AvailabilitySection initial={availability} />
          </TabsContent>

          <TabsContent value="earnings">
            <EarningsSection stats={stats} history={withdrawalHistory} />
          </TabsContent>
        </Tabs>
      </div>
    </main>
  );
}
