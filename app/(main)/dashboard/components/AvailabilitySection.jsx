/*
 * File Overview:
 * Use Case: Daily availability window set/update karne ka form UI.
 * Project Role: Bookable slots ke upstream source ko control karta hai.
 * Trigger: Dashboard availability tab me user interaction par.
 * File Path: app/(main)/dashboard/components/AvailabilitySection.jsx
 */
/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { GrayTitle } from "@/components/reusables";
import { setAvailability } from "@/actions/dashboard";
import useFetch from "@/hooks/use-fetch";
import { Clock } from "lucide-react";
import { dateToTime12, time12ToMinutes, time12ToISO } from "@/lib/availabilityTime";

const HOURS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"));
const EMPTY_TIME = { hour: "", minute: "00", period: "AM" };

function TimePicker({ label, id, value, onChange, invalid, disabled }) {
  const selectClass = "h-10 min-w-0 w-full rounded-md border border-white/10 bg-[#141417] px-2 text-sm text-stone-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50 disabled:opacity-50";
  return (
    <fieldset className="min-w-0" disabled={disabled}>
      <legend className="mb-2 text-xs text-stone-400">{label}</legend>
      <div className="grid grid-cols-3 gap-2">
        <div>
          <Label htmlFor={`${id}-hour`} className="sr-only">{label} hour</Label>
          <select id={`${id}-hour`} value={value.hour} onChange={(e) => onChange({ ...value, hour: e.target.value })} className={selectClass} aria-invalid={invalid} aria-describedby={invalid ? "availability-time-error" : undefined}>
            <option value="" disabled>Hour</option>
            {HOURS.map((hour) => <option key={hour} value={hour}>{hour}</option>)}
          </select>
        </div>
        <div>
          <Label htmlFor={`${id}-minute`} className="sr-only">{label} minutes</Label>
          <select id={`${id}-minute`} value={value.minute} onChange={(e) => onChange({ ...value, minute: e.target.value })} className={selectClass}>
            {MINUTES.map((minute) => <option key={minute} value={minute}>{minute}</option>)}
          </select>
        </div>
        <div>
          <Label htmlFor={`${id}-period`} className="sr-only">{label} AM or PM</Label>
          <select id={`${id}-period`} value={value.period} onChange={(e) => onChange({ ...value, period: e.target.value })} className={`${selectClass} border-amber-400/30 text-amber-400`} aria-invalid={invalid} aria-describedby={invalid ? "availability-time-error" : undefined}>
            <option value="AM">AM</option>
            <option value="PM">PM</option>
          </select>
        </div>
      </div>
    </fieldset>
  );
}

export default function AvailabilitySection({ initial }) {
  const [startTime, setStartTime] = useState(EMPTY_TIME);
  const [endTime, setEndTime] = useState(EMPTY_TIME);
  const [saved, setSaved] = useState(false);
  const [timezone, setTimezone] = useState("your local timezone");

  useEffect(() => {
    // Interpret saved timestamps in the browser timezone, avoiding SSR timezone differences.
    setStartTime(dateToTime12(initial?.startTime));
    setEndTime(dateToTime12(initial?.endTime));
    setTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  }, [initial?.startTime, initial?.endTime]);

  const { data, loading, error, fn: saveFn } = useFetch(setAvailability);
  useEffect(() => {
    if (data?.success) {
      setSaved(true);
      const t = setTimeout(() => setSaved(false), 3000);
      return () => clearTimeout(t);
    }
  }, [data]);

  const handleSave = () => {
    if (!validWindow || loading) return;
    // Both times must use the same local date, even around midnight.
    const baseDate = new Date();
    saveFn({ startTime: time12ToISO(startTime, baseDate), endTime: time12ToISO(endTime, baseDate) });
  };

  const startMinutes = time12ToMinutes(startTime);
  const endMinutes = time12ToMinutes(endTime);
  const hasWindow = startMinutes !== null && endMinutes !== null;
  const validWindow = hasWindow && startMinutes < endMinutes;
  const invalidWindow = hasWindow && !validWindow;
  const duration = validWindow
    ? (() => {
        const diff = endMinutes - startMinutes;
        const h = Math.floor(diff / 60);
        const m = diff % 60;
        return h > 0 ? `${h}h ${m > 0 ? `${m}m` : ""}`.trim() : `${m}m`;
      })()
    : null;
  return (
    <section className="bg-[#0f0f11] border border-white/10 rounded-2xl p-8 flex flex-col gap-7">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <span className="w-10 h-10 rounded-xl bg-amber-400/10 border border-amber-400/20 flex items-center justify-center text-lg mb-4">
            <Clock size={18} className="text-amber-400" />
          </span>
          <h2 className="font-serif text-xl tracking-tight">
            <GrayTitle>Daily availability window</GrayTitle>
          </h2>
          <p className="text-xs text-stone-500 font-light mt-1">
            Interviewees can book within this window every day. Times are in {timezone}.
          </p>
        </div>

        {initial && (
          <Badge
            variant="outline"
            className="shrink-0 border-green-500/20 bg-green-500/10 text-green-400"
          >
            Active
          </Badge>
        )}
      </div>

      <div className="h-px bg-white/5" />

      {/* Time inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <TimePicker label="Start time" id="availability-start" value={startTime} onChange={(value) => { setStartTime(value); setSaved(false); }} invalid={invalidWindow} disabled={loading} />
        <TimePicker label="End time" id="availability-end" value={endTime} onChange={(value) => { setEndTime(value); setSaved(false); }} invalid={invalidWindow} disabled={loading} />
      </div>
      {invalidWindow && <p id="availability-time-error" role="alert" className="text-xs text-red-400">Start time must be before end time on the same day. Check AM/PM for both times; for example, 11:00 AM → 02:00 PM.</p>}

      {/* Duration pill */}
      {duration && (
        <div className="flex flex-wrap items-center gap-3">
          <p className="w-full text-sm text-stone-300">{startTime.hour}:{startTime.minute} {startTime.period} → {endTime.hour}:{endTime.minute} {endTime.period}</p>
          <Badge
            variant="outline"
            className="border-amber-400/20 bg-amber-400/5 text-amber-400"
          >
            {duration} window
          </Badge>
          <span className="text-xs text-stone-600">
            Interviewees see this as your open booking range
          </span>
        </div>
      )}

      {/* Error */}
      {error && (
        <p className="text-xs text-red-400">{error?.message || error}</p>
      )}

      {/* Save */}
      <Button
        variant="gold"
        disabled={!validWindow || loading}
        onClick={handleSave}
        className="self-start"
      >
        {loading
          ? "Saving…"
          : saved
          ? "✓ Saved"
          : initial
          ? "Update window"
          : "Set availability"}
      </Button>
    </section>
  );
}
