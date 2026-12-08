"use client";

/*
 * File Overview:
 * Use Case: Stream client initialize karke call context create/join karta hai.
 * Project Role: Video SDK lifecycle ka orchestration point hai.
 * Trigger: Call page se render hone par room join flow start.
 * File Path: app/(main)/call/[callId]/_components/CallRoom.jsx
 */
import { useEffect, useCallback, useState, useRef } from "react";
import { useRouter } from "next/navigation";

// Stream Video
import {
  StreamVideoClient,
  StreamVideo,
  StreamCall,
} from "@stream-io/video-react-sdk";
import "@stream-io/video-react-sdk/dist/css/styles.css";
import "stream-chat-react/dist/css/v2/index.css";

import { Loader2 } from "lucide-react";
import CallUI from "./CallUI";

export default function CallRoom({
  callId,
  token,
  apiKey,
  currentUser,
  booking,
  isInterviewer,
}) {
  const router = useRouter();
  const [videoClient, setVideoClient] = useState(null);
  const [call, setCall] = useState(null);
  const clientRef = useRef(null);
  const joinedRef = useRef(false);
  useEffect(() => {
    // Guard against React StrictMode double-invoke in development
    if (joinedRef.current) return;
    joinedRef.current = true;

    // Note: Stream video client user context ke saath initialize hota hai,
    // token short-lived server se aata hai.
    const client = new StreamVideoClient({
      apiKey,
      user: {
        id: currentUser.id,
        name: currentUser.name,
        image: currentUser.imageUrl,
      },
      token,
    });

    const callInstance = client.call("default", callId);

    callInstance
      .join({ create: false })
      .then(() => {
        // Note: join success ke baad hi render context set karte hain,
        // warna child components null call state dekh ke crash kar sakte hain.
        clientRef.current = client;
        setVideoClient(client);
        setCall(callInstance);
      })
      .catch(console.error);
    return () => {
      // Note: cleanup mandatory hai - warna stale connections/memory leaks ho sakte hain.
      callInstance.leave().catch(() => {});
      client.disconnectUser().catch(() => {});
      clientRef.current = null;
      joinedRef.current = false; // reset so hot reload works
    };
  }, [
    apiKey,
    callId,
    currentUser.id,
    currentUser.imageUrl,
    currentUser.name,
    token,
  ]);

  const handleLeave = useCallback(() => {
    router.push(isInterviewer ? "/dashboard?tab=appointments" : "/appointments");
    router.refresh();
  }, [isInterviewer, router]);

  if (!videoClient || !call) {
    return (
      <div className="min-h-screen bg-[#0a0a0b] flex flex-col items-center justify-center gap-3">
        <Loader2 size={28} className="text-amber-400 animate-spin" />
        <p className="text-stone-500 text-sm font-light">Connecting to call…</p>
      </div>
    );
  }
  return (
    <StreamVideo client={videoClient}>
      <StreamCall call={call}>
        <CallUI
          callId={callId}
          isInterviewer={isInterviewer}
          booking={booking}
          onLeave={handleLeave}
          apiKey={apiKey}
          token={token}
          currentUser={currentUser}
        />
      </StreamCall>
    </StreamVideo>
  );
}
