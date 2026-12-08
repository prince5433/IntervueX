"use client";

/*
 * File Overview:
 * Use Case: Date/slot selection, affordability guard aur booking confirm flow handle karta hai.
 * Project Role: Booking UX ka interactive core component hai.
 * Trigger: Interviewer profile page me booking section open hone par.
 * File Path: app/(main)/interviewers/[id]/_components/SlotPicker.jsx
 */
import { useMemo, useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { GrayTitle } from "@/components/reusables";
import { bookSlot } from "@/actions/booking";
import useFetch from "@/hooks/use-fetch";
import UpgradeModal from "@/components/UpgradeModal";
import {
  formatDateFull,
  formatTime,
  formatDateTab,
  generateDates,
  generateSlots,
} from "@/lib/helpers";

const SLOT_DURATION_MINUTES = 2;
const DAYS_AHEAD = 7;

export default function SlotPicker({
  interviewer,
  interviewerCredits,
  userCredits,
}) {
  const router = useRouter();
  const availability = interviewer.availabilities?.[0];
  const [now, setNow] = useState(null);
  const [selectedDateKey, setSelectedDateKey] = useState(null);
  const [showPast, setShowPast] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  const summaryRef = useRef(null);

  // Initialize after hydration: the server timezone may differ from the browser.
  // Keep slots fresh while this page stays open and when returning to the tab.
  useEffect(() => {
    const tick = () => setNow(new Date());
    const onFocus = () => { tick(); router.refresh(); };
    tick();
    const timer = window.setInterval(tick, 15000);
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [router]);
  useEffect(() => {
    if (selectedSlot && summaryRef.current) {
      summaryRef.current.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  }, [selectedSlot]);

  const { data, loading, error, fn: bookFn } = useFetch(bookSlot);

  // Note: affordability gate - insufficient credits pe booking confirm nahi karne dena.
  const canAfford = userCredits >= interviewerCredits;

  const days = useMemo(() => {
    if (!availability || !now) return [];
    return generateDates(DAYS_AHEAD, now).map((date) => ({
      date,
      slots: generateSlots(date, availability.startTime, availability.endTime,
        interviewer.bookingsAsInterviewer ?? [], SLOT_DURATION_MINUTES,
        { now, includePast: true }),
    }));
  }, [now, availability, interviewer.bookingsAsInterviewer]);
  // Default to the first day with an actually bookable slot, preserving a
  // manually selected Today tab so its earlier times can still be inspected.
  const selectedDay = days.find((day) => day.date.toDateString() === selectedDateKey)
    ?? days.find((day) => day.slots.some((slot) => slot.available)) ?? days[0];
  const selectedDate = selectedDay?.date;
  const allSlots = selectedDay?.slots ?? [];
  const slots = allSlots.filter((slot) => showPast || !slot.isPast);
  const nextDay = days.find((day) => day.date > selectedDate && day.slots.some((slot) => slot.available));
  const activeSelectedSlot = allSlots.find((slot) => slot.available &&
    slot.startTime.getTime() === selectedSlot?.startTime.getTime());
  useEffect(() => {
    if (data?.success && data.streamCallId) {
      // Note: booking create hote hi user ko appointments listing pe bhej dete hain.
      router.push(`/appointments`);
    }
  }, [data, router]);

  const handleDateChange = (date) => {
    setSelectedDateKey(date.toDateString());
    setSelectedSlot(null);
    setShowPast(false);
  };

  const handleSlotClick = (slot) => {
    if (!slot.available) return;
    if (!canAfford) {
      // Note: low credits case me direct error dene ke badle upgrade modal open karte hain.
      setUpgradeOpen(true);
      return;
    }
    setSelectedSlot((prev) =>
      prev?.startTime.getTime() === slot.startTime.getTime() ? null : slot
    );
  };

  const handleConfirm = () => {
    if (!activeSelectedSlot) return;
    if (activeSelectedSlot.startTime <= new Date()) {
      setNow(new Date());
      setSelectedSlot(null);
      return;
    }
    // Note: selected Date objects ko server action ke liye ISO string me convert karna जरूरी है.
    bookFn({
      interviewerId: interviewer.id,
      startTime: activeSelectedSlot.startTime.toISOString(),
      endTime: activeSelectedSlot.endTime.toISOString(),
    });
  };

  if (!availability) {
    return (
      <div className="bg-[#0f0f11] border border-white/10 rounded-2xl p-8 text-center flex flex-col items-center gap-2">
        <span className="text-2xl">🕐</span>
        <p className="text-sm text-stone-500">No availability set yet.</p>
        <p className="text-xs text-stone-700">Check back later.</p>
      </div>
    );
  }
  if (!now || !selectedDate) return <p className="p-7 text-sm text-stone-400" role="status">Loading available slots…</p>;
  return (
    <>
      <UpgradeModal
        open={upgradeOpen}
        onOpenChange={setUpgradeOpen}
        reason={`You need ${interviewerCredits} credits to book this session. Your current balance is ${userCredits}.`}
      />

      <div className="flex flex-col gap-4">
        {/* ── Main picker card ── */}
        <div className="bg-[#0f0f11] border border-white/10 rounded-2xl p-7 flex flex-col gap-6">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-serif text-xl tracking-tight">
                <GrayTitle>Book a session</GrayTitle>
              </h2>
              <p className="text-xs text-stone-500 font-light mt-1">
                Select a date and available time slot.
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-xs text-stone-600">Cost</p>
              <p className="font-serif text-2xl leading-none bg-linear-to-br from-amber-300 to-amber-500 bg-clip-text text-transparent">
                {interviewerCredits}
                <span className="text-xs font-sans text-stone-500 ml-1">
                  cr
                </span>
              </p>
            </div>
          </div>

          <p className="text-xs text-stone-400">
            Daily availability: <span className="text-amber-400">{formatTime(availability.startTime)} – {formatTime(availability.endTime)}</span>
            {" · "}{Intl.DateTimeFormat().resolvedOptions().timeZone}
          </p>

          {/* Date tabs */}
          <div className="flex gap-2 overflow-x-auto pb-0.5 scrollbar-none -mx-1 px-1">
            {days.map(({ date, slots: daySlots }) => {
              const label = formatDateTab(date, now);
              const active =
                date.toDateString() === selectedDate.toDateString();
              return (
                <button
                  key={date.toDateString()}
                  type="button"
                  onClick={() => handleDateChange(date)}
                  className={`shrink-0 flex flex-col items-center px-3.5 py-2.5 rounded-xl border text-xs transition-all duration-200 ${
                    active
                      ? "border-amber-400/40 bg-amber-400/10 text-amber-400"
                      : "border-white/10 text-stone-500 hover:border-white/20 hover:text-stone-400"
                  }`}
                >
                  <span className="font-medium">{label.top}</span>
                  <span className="sr-only">{daySlots.filter((slot) => slot.available).length} available slots</span>
                  <span
                    className={`mt-0.5 ${
                      active ? "text-amber-500/70" : "text-stone-700"
                    }`}
                  >
                    {label.bottom}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="h-px bg-white/5" />

          {allSlots.some((slot) => slot.isPast) && (
            <label className="flex items-center gap-2 text-xs text-stone-400">
              <input type="checkbox" checked={showPast} onChange={(event) => setShowPast(event.target.checked)} className="accent-amber-400" />
              Show earlier slots (unavailable)
            </label>
          )}

          {/* Time grid */}
          {slots.length === 0 ? (
            <div className="text-center py-4" aria-live="polite">
              <p className="text-sm text-stone-400">
                {allSlots.length > 0
                  ? `No future slots remain on ${formatDateTab(selectedDate, now).bottom}. This day's availability has ended or there isn't enough time for another full session.`
                  : `This availability window has no complete ${SLOT_DURATION_MINUTES}-minute slots. The interviewer needs to update their hours.`}
              </p>
              {nextDay && <Button variant="outline" size="sm" className="mt-3" onClick={() => handleDateChange(nextDay.date)}>View next slots · {formatDateTab(nextDay.date, now).bottom}</Button>}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              {slots.map((slot) => {
                const isSelected =
                  selectedSlot?.startTime.getTime() ===
                  slot.startTime.getTime();
                return (
                  <button
                    key={slot.startTime.toISOString()}
                    type="button"
                    disabled={!slot.available}
                    onClick={() => handleSlotClick(slot)}
                    className={`relative text-xs px-2 py-2.5 rounded-xl border transition-all duration-200 ${
                      isSelected
                        ? "border-amber-400/60 bg-amber-400/15 text-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.08)]"
                        : !slot.available
                        ? "border-white/5 bg-white/2 text-stone-700 cursor-not-allowed"
                        : "border-white/10 text-stone-400 hover:border-amber-400/30 hover:text-amber-400 hover:bg-amber-400/5 cursor-pointer"
                    }`}
                  >
                    {formatTime(slot.startTime)}
                    {!slot.available && (
                      <span
                        className="absolute inset-x-0 bottom-0.5 text-center text-stone-700 leading-none"
                        style={{ fontSize: "9px" }}
                      >
                        {slot.isPast ? "past" : "booked"}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* ── Inline confirm card ── */}
        {activeSelectedSlot && (
          <div
            ref={summaryRef}
            className="bg-[#0f0f11] border border-amber-400/20 rounded-2xl p-6 flex flex-col gap-4"
          >
            <p className="text-xs font-semibold text-stone-500 tracking-widest uppercase">
              Your booking
            </p>

            <div className="flex flex-col gap-2">
              <div className="flex justify-between text-xs">
                <span className="text-stone-500">Date</span>
                <span className="text-stone-300">
                  {formatDateFull(selectedSlot.startTime)}
                </span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-stone-500">Time</span>
                <span className="text-stone-300">
                  {formatTime(selectedSlot.startTime)} –{" "}
                  {formatTime(selectedSlot.endTime)}
                </span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-stone-500">Duration</span>
                <span className="text-stone-300">
                  {SLOT_DURATION_MINUTES} minutes
                </span>
              </div>
            </div>

            <Separator className="bg-white/8" />

            <div className="flex justify-between items-center">
              <span className="text-xs text-stone-400">Credits charged</span>
              <span className="font-serif text-lg bg-linear-to-br from-amber-300 to-amber-500 bg-clip-text text-transparent leading-none">
                −{interviewerCredits}
              </span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-stone-600">Balance after</span>
              <span className="text-stone-500">
                {userCredits - interviewerCredits} credits
              </span>
            </div>

            <div className="flex items-start gap-2.5 rounded-xl border border-white/8 bg-white/2 px-3.5 py-3">
              <span className="text-sm shrink-0">🎥</span>
              <p className="text-xs text-stone-500 font-light leading-relaxed">
                A video call room will be created and you&apos;ll be redirected
                immediately after confirming.
              </p>
            </div>

            {error && (
              <p className="text-xs text-red-400">{error?.message || error}</p>
            )}

            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="flex-1"
                disabled={loading}
                onClick={() => setSelectedSlot(null)}
              >
                Change slot
              </Button>
              <Button
                variant="gold"
                size="sm"
                className="flex-1"
                disabled={loading}
                onClick={handleConfirm}
              >
                {loading ? "Creating call…" : "Confirm →"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
