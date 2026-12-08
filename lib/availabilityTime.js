export function time12ToMinutes({ hour, minute, period }) {
  if (!/^(0?[1-9]|1[0-2])$/.test(String(hour)) ||
      !/^[0-5][0-9]$/.test(String(minute)) ||
      !["AM", "PM"].includes(period)) return null;
  return (Number(hour) % 12 + (period === "PM" ? 12 : 0)) * 60 + Number(minute);
}

export function dateToTime12(value) {
  const date = new Date(value);
  if (!value || !Number.isFinite(date.getTime())) return { hour: "", minute: "00", period: "AM" };
  return {
    hour: String(date.getHours() % 12 || 12).padStart(2, "0"),
    minute: String(date.getMinutes()).padStart(2, "0"),
    period: date.getHours() >= 12 ? "PM" : "AM",
  };
}

export function time12ToISO(time, baseDate) {
  const minutes = time12ToMinutes(time);
  if (minutes === null) throw new Error("Select a valid hour, minute and AM/PM.");
  const date = new Date(baseDate);
  date.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return date.toISOString();
}

export function validateAvailabilityDates(startTime, endTime) {
  if (typeof startTime !== "string" || typeof endTime !== "string" || !startTime || !endTime) {
    throw new Error("Start and end time required");
  }
  const start = new Date(startTime);
  const end = new Date(endTime);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) {
    throw new Error("Select valid start and end times");
  }
  if (start >= end) throw new Error("Start time must be before end time. Check AM/PM for both times.");
  return { start, end };
}
