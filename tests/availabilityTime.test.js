import assert from "node:assert/strict";
import { test } from "node:test";
import { dateToTime12, time12ToMinutes, time12ToISO, validateAvailabilityDates } from "../lib/availabilityTime.js";

const time = (hour, period, minute = "00") => ({ hour, minute, period });
const base = new Date(2026, 11, 8, 15, 45, 30);

test("12 AM is midnight and 12 PM is noon", () => {
  assert.equal(time12ToMinutes(time("12", "AM")), 0);
  assert.equal(time12ToMinutes(time("12", "PM")), 720);
  assert.equal(time12ToMinutes(time("11", "PM", "59")), 1439);
});
test("AM to PM compares actual hours rather than displayed hour numbers", () => {
  assert.ok(time12ToMinutes(time("11", "AM")) < time12ToMinutes(time("02", "PM")));
  assert.ok(time12ToMinutes(time("02", "PM")) > time12ToMinutes(time("11", "AM")));
  assert.ok(time12ToMinutes(time("12", "PM")) > time12ToMinutes(time("11", "AM")));
});
test("same-period times respect minutes and reject equal/reversed ranges", () => {
  assert.ok(time12ToMinutes(time("09", "AM", "30")) < time12ToMinutes(time("09", "AM", "45")));
  const first = time12ToMinutes(time("09", "PM", "30"));
  assert.equal(first < time12ToMinutes(time("09", "PM", "30")), false);
  assert.equal(first < time12ToMinutes(time("08", "PM", "59")), false);
});
test("incomplete and malformed selections cannot be saved", () => {
  for (const value of [time("", "AM"), time("00", "AM"), time("13", "PM"), time("1.5", "AM"), time("01", "PM", "60"), time("01", "am")]) {
    assert.equal(time12ToMinutes(value), null);
    assert.throws(() => time12ToISO(value, base), /valid hour/);
  }
});
test("all 1440 minutes round-trip between saved timestamps and AM/PM fields", () => {
  for (let minute = 0; minute < 1440; minute++) {
    const date = new Date(base);
    date.setHours(Math.floor(minute / 60), minute % 60, 0, 0);
    const fields = dateToTime12(date.toISOString());
    assert.equal(time12ToMinutes(fields), minute);
    assert.equal(time12ToISO(fields, base), date.toISOString());
  }
});
test("missing saved availability initializes an empty hour", () => {
  for (const value of [undefined, null, "invalid"]) {
    assert.deepEqual(dateToTime12(value), { hour: "", minute: "00", period: "AM" });
  }
});
test("saving both fields uses the same local day and preserves the base date", () => {
  const original = base.getTime();
  const start = time12ToISO(time("11", "AM"), base);
  const end = time12ToISO(time("02", "PM"), base);
  assert.equal(new Date(start).getDate(), base.getDate());
  assert.equal(new Date(end).getDate(), base.getDate());
  assert.equal(new Date(end) - new Date(start), 3 * 60 * 60 * 1000);
  assert.equal(base.getTime(), original);
  assert.doesNotThrow(() => validateAvailabilityDates(start, end));
});
test("server validation rejects equal and reversed AM/PM ranges", () => {
  for (const [first, last] of [[time("02", "PM"), time("11", "AM")], [time("11", "PM"), time("01", "AM")], [time("12", "PM"), time("12", "PM")]]) {
    assert.throws(() => validateAvailabilityDates(time12ToISO(first, base), time12ToISO(last, base)), /before end time.*AM\/PM/);
  }
});
test("server rejects missing or invalid timestamps before database writes", () => {
  for (const [start, end] of [["", ""], [null, "valid"], ["not-a-date", base.toISOString()], [base.toISOString(), "not-a-date"]]) {
    assert.throws(() => validateAvailabilityDates(start, end), /required|valid/);
  }
});
test("server compares actual instants across timezone offsets", () => {
  assert.doesNotThrow(() => validateAvailabilityDates("2026-12-08T11:00:00+05:30", "2026-12-08T14:00:00+05:30"));
  assert.throws(() => validateAvailabilityDates("2026-12-08T12:00:00+05:30", "2026-12-08T06:30:00Z"), /before end time/);
});
