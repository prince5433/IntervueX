export async function markInterviewCompleted(db, callId) {
  // A guarded update is safe for both participants and duplicate webhooks.
  // Keep the booked time and all credit/feedback records unchanged.
  return db.booking.updateMany({
    where: { streamCallId: callId, status: "SCHEDULED" },
    data: { status: "COMPLETED" },
  });
}

export async function finishInterview({ db, stream, callId, userId }) {
  if (!userId) throw new Error("Unauthorized");
  if (typeof callId !== "string" || !callId) throw new Error("Call not found");
  const booking = await db.booking.findUnique({
    where: { streamCallId: callId },
    include: {
      interviewer: { select: { clerkUserId: true } },
      interviewee: { select: { clerkUserId: true } },
    },
  });
  if (!booking) throw new Error("Call not found");
  const isInterviewer = booking.interviewer.clerkUserId === userId;
  if (!isInterviewer && booking.interviewee.clerkUserId !== userId) throw new Error("Forbidden");
  if (booking.status === "CANCELLED") throw new Error("This appointment was cancelled.");
  const call = stream.video.call("default", callId);
  const result = await call.get();
  if (!result.call.ended_at) {
    try {
      await call.end();
    } catch (error) {
      // Both participants may hang up together, or the end response may be
      // lost after Stream accepted it. Confirm before reporting a failure.
      const latest = await call.get();
      if (!latest.call.ended_at) throw error;
    }
  }
  if (booking.status !== "COMPLETED") {
    // Never claim success before Stream has ended the session for everyone.
    await markInterviewCompleted(db, callId);
  }
  return { success: true, redirectTo: isInterviewer ? "/dashboard?tab=appointments" : "/appointments" };
}
