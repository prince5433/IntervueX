import assert from "node:assert/strict";
import { test } from "node:test";
import { generateSlots, generateDates, formatDateTab } from "../lib/helpers.js";

// Use local wall-clock dates so the same suite can run in India and UTC.
const today = (hour, minute = 0) => new Date(2026, 11, 8, hour, minute);
const saved = (hour, minute = 0) => new Date(2026, 10, 25, hour, minute).toISOString();
const slots = (from, to, now, options = {}) => generateSlots(
  today(0), saved(from), saved(to), [], 2, { now, ...options },
);

test("an availability saved on an older date still offers today's future slots", () => {
  const result = slots(6, 18, today(12, 57));
  assert.equal(result[0].startTime.getTime(), today(12, 58).getTime());
  assert.equal(result.at(-1).endTime.getTime(), today(18).getTime());
  assert.ok(result.every((slot) => slot.available && slot.startTime > today(12, 57)));
});
test("a 6 AM–12 PM window correctly has no future slots after noon", () => {
  assert.deepEqual(slots(6, 12, today(12, 57)), []);
  const earlier = slots(6, 12, today(12, 57), { includePast: true });
  assert.equal(earlier.length, 180);
  assert.ok(earlier.every((slot) => slot.isPast && !slot.available));
});
test("tomorrow's slots remain bookable after today's availability ends", () => {
  const tomorrow = new Date(2026, 11, 9);
  const result = generateSlots(tomorrow, saved(6), saved(12), [], 2, { now: today(12, 57) });
  assert.equal(result.length, 180);
  assert.ok(result.every((slot) => slot.available && slot.startTime.getDate() === 9));
});
test("slots starting now or in the past cannot be booked", () => {
  const result = slots(9, 10, today(9, 30), { includePast: true });
  assert.equal(result.find((slot) => slot.startTime.getMinutes() === 30).available, false);
  assert.equal(result.find((slot) => slot.startTime.getMinutes() === 32).available, true);
});
test("the same open page can recalculate slots as time advances", () => {
  assert.equal(slots(9, 10, today(9, 29))[0].startTime.getMinutes(), 30);
  assert.equal(slots(9, 10, today(9, 31))[0].startTime.getMinutes(), 32);
});
test("midnight and noon windows retain correct local AM/PM hours", () => {
  assert.equal(slots(0, 1, today(0, 15))[0].startTime.getHours(), 0);
  assert.equal(slots(11, 14, today(12, 57))[0].startTime.getHours(), 12);
});
test("booked overlaps stay unavailable and exact adjacent slots are allowed", () => {
  const result = generateSlots(today(0), saved(9), saved(10), [
    { startTime: today(9, 30).toISOString(), endTime: today(9, 34).toISOString() },
  ], 2, { now: today(8) });
  assert.equal(result.find((slot) => slot.startTime.getMinutes() === 28).available, true);
  assert.equal(result.find((slot) => slot.startTime.getMinutes() === 30).available, false);
  assert.equal(result.find((slot) => slot.startTime.getMinutes() === 32).available, false);
  assert.equal(result.find((slot) => slot.startTime.getMinutes() === 34).available, true);
});
test("partial slots and invalid durations cannot produce bookable sessions", () => {
  assert.deepEqual(generateSlots(today(0), saved(9), saved(9, 1), [], 2, { now: today(8) }), []);
  for (const duration of [0, -2, NaN, Infinity]) {
    assert.deepEqual(generateSlots(today(0), saved(9), saved(10), [], duration), []);
  }
});
test("date tabs roll over at local midnight with a consistent reference clock", () => {
  const now = new Date(2026, 11, 31, 23, 59);
  const dates = generateDates(7, now);
  assert.equal(formatDateTab(dates[0], now).top, "Today");
  assert.equal(formatDateTab(dates[1], now).top, "Tomorrow");
  assert.equal(dates[1].getFullYear(), 2027);
  assert.equal(dates[1].getMonth(), 0);
  assert.equal(dates[1].getDate(), 1);
});
