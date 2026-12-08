"use client";

/*
 * File Overview:
 * Use Case: Live call UI: video pane, chat pane, AI questions tab aur leave controls.
 * Project Role: Interview session ka real-time interaction surface yahi hai.
 * Trigger: CallRoom ke andar successful join ke baad render.
 * File Path: app/(main)/call/[callId]/_components/CallUI.jsx
 */
import { useEffect, useCallback, useState, useRef } from "react";

// Stream Video
import {
  StreamTheme,
  SpeakerLayout,
  useCallStateHooks,
  useCall,
  CallingState,
  CallControls,
} from "@stream-io/video-react-sdk";
import "@stream-io/video-react-sdk/dist/css/styles.css";

// Stream Chat
import {
  Chat,
  Channel,
  MessageList,
  MessageInput,
  Window,
  useCreateChatClient,
} from "stream-chat-react";
import "stream-chat-react/dist/css/v2/index.css";

import { Badge } from "@/components/ui/badge";
import { MessageSquare, Sparkles, Loader2 } from "lucide-react";
import AIQuestionsPanel from "./AIQuestions";
import { endInterview } from "@/actions/call";
import { Button } from "@/components/ui/button";

// ─── Call UI (inside StreamCall context) ─────────────────────────────────────

export default function CallUI({
  callId,
  isInterviewer,
  booking,
  onLeave,
  apiKey,
  token,
  currentUser,
}) {
  const { useCallCallingState } = useCallStateHooks();
  const call = useCall();
  const callingState = useCallCallingState();
  const [activeTab, setActiveTab] = useState("chat");
  const [ending, setEnding] = useState(false);
  const [endError, setEndError] = useState(null);
  const finishing = useRef(false);

  // The hang-up control ends this interview for both participants. Completion
  // is persisted before navigating, independently of recording/AI processing.
  const handleLeave = useCallback(async () => {
    if (finishing.current) return;
    finishing.current = true;
    setEnding(true);
    setEndError(null);
    try {
      await endInterview(callId);
      await call?.leave().catch(() => {});
      onLeave();
    } catch (error) {
      setEndError(error.message || "Unable to finish the interview. Please retry.");
      finishing.current = false;
      setEnding(false);
    }
  }, [call, callId, onLeave]);

  useEffect(() => {
    if (!call) return;
    return call.on("call.ended", () => { void handleLeave(); });
  }, [call, handleLeave]);

  // ── Chat client — same token works for both Video + Chat SDKs ──
  // Note: Stream ecosystem me same user token ko chat + video dono me reuse kar rahe hain.
  const chatClient = useCreateChatClient({
    apiKey,
    tokenOrProvider: token,
    userData: {
      id: currentUser.id,
      name: currentUser.name,
      image: currentUser.imageUrl,
    },
  });
  const [chatChannel, setChatChannel] = useState(null);
  useEffect(() => {
    if (!chatClient) return;

    // Note: callId ko channel id bana ke same interview ke liye persistent thread maintain hota hai.
    const channel = chatClient.channel("messaging", callId, {
      name: "Interview Chat",
      members: [
        booking.interviewer.clerkUserId,
        booking.interviewee.clerkUserId,
      ],
    });

    channel
      .watch()
      .then(() => setChatChannel(channel))
      .catch(console.error);
    return () => {
      // Note: page leave par channel watch cleanup.
      channel.stopWatching().catch(() => {});
    };
  }, [chatClient, callId, booking]);

  if (ending || callingState === CallingState.LEFT) {
    return (
      <div className="min-h-screen bg-[#0a0a0b] flex flex-col items-center justify-center gap-3">
        <p className="text-stone-400 text-sm">{endError || "Finishing interview…"}</p>
        {endError && <Button onClick={() => void handleLeave()}>Retry</Button>}
      </div>
    );
  }
  return (
    <div className="min-h-[92vh] bg-[#0a0a0b] flex flex-col overflow-hidden">
      {/* Top bar */}
      <div className="flex items-center justify-between px-6 py-3 border-b border-white/8 shrink-0">
        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className="border-white/10 text-stone-500 text-xs"
          >
            {booking.interviewer.name}
            <span className="text-stone-700 mx-1.5">×</span>
            {booking.interviewee.name}
          </Badge>
          {isInterviewer && (
            <Badge
              variant="outline"
              className="border-amber-400/20 bg-amber-400/5 text-amber-400 text-xs"
            >
              Interviewer
            </Badge>
          )}
        </div>
      </div>

      {/* Body: video + side panel */}
      <div className="flex flex-1 min-h-0">
        {/* ── LEFT: Video ── */}
        <div className="flex flex-col flex-1 min-w-0">
          <StreamTheme>
            <SpeakerLayout participantBarPosition="bottom" />
            <CallControls onLeave={handleLeave} />
            <p className="text-center text-xs text-stone-500 pb-2">Hanging up ends this interview for both participants.</p>
            {endError && <p role="alert" className="text-center text-sm text-red-400">{endError}</p>}
          </StreamTheme>
        </div>

        {/* ── RIGHT: Chat / AI panel ── */}
        <div className="w-85 shrink-0 flex flex-col border-l border-white/8 bg-[#0a0a0b]">
          {/* Tab switcher */}
          <div className="flex border-b border-white/8 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab("chat")}
              className={`flex-1 flex items-center justify-center gap-2 py-3 text-xs font-medium transition-colors ${
                activeTab === "chat"
                  ? "text-amber-400 border-b-2 border-amber-400"
                  : "text-stone-500 hover:text-stone-300"
              }`}
            >
              <MessageSquare size={13} />
              Chat
            </button>

            {/* AI Questions tab — interviewer only */}
            {isInterviewer && (
              <button
                type="button"
                onClick={() => setActiveTab("ai")}
                className={`flex-1 flex items-center justify-center gap-2 py-3 text-xs font-medium transition-colors ${
                  activeTab === "ai"
                    ? "text-amber-400 border-b-2 border-amber-400"
                    : "text-stone-500 hover:text-stone-300"
                }`}
              >
                <Sparkles size={13} />
                AI Questions
              </button>
            )}
          </div>

          {/* Panel content */}
          <div className="flex-1 min-h-0 overflow-hidden">
            {activeTab === "chat" ? (
              chatClient && chatChannel ? (
                <Chat client={chatClient} theme="str-chat__theme-dark">
                  <Channel channel={chatChannel}>
                    <Window>
                      <MessageList />
                      <MessageInput focus />
                    </Window>
                  </Channel>
                </Chat>
              ) : (
                <div className="flex items-center justify-center h-full">
                  <Loader2 size={18} className="text-stone-600 animate-spin" />
                </div>
              )
            ) : (
              <div className="p-4 h-full overflow-y-scroll max-h-screen">
                <AIQuestionsPanel
                  categories={booking.categories ?? booking.interviewer?.categories}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
