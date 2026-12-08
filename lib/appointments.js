export function isPastAppointment(booking, now = new Date()) {
  return booking.status !== "SCHEDULED" || new Date(booking.endTime) <= now;
}

export function partitionAppointments(bookings, now = new Date()) {
  const scheduled = [];
  const past = [];
  for (const booking of bookings) {
    (isPastAppointment(booking, now) ? past : scheduled).push(booking);
  }
  return { scheduled, past };
}
