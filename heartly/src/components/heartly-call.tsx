"use client";

import { useEffect, useState } from "react";

import {
  LiveKitRoom,
  VideoConference,
  RoomAudioRenderer,
  StartAudio,
  useLocalParticipant,
  useRoomContext,
} from "@livekit/components-react";

import "@livekit/components-styles";

import {
  PhoneOff,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Minimize2,
  Maximize2,
} from "lucide-react";

type HeartlyCallProps = {
  token: string;
  serverUrl: string;
  callType: "audio" | "video";
  otherPersonName?: string;
  personName?: string;
  callStatus: string;
  answeredAt: string | null;
  onEnd: () => void;
  minimized: boolean;
  onMinimize: () => void;
  onRestore: () => void;
};

function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(
    remaining
  ).padStart(2, "0")}`;
}

// ================================
// MICROPHONE CONTROL
// ================================

function MicrophoneButton() {
  const {
    localParticipant,
    isMicrophoneEnabled,
  } = useLocalParticipant();

  async function toggleMicrophone() {
    try {
      await localParticipant.setMicrophoneEnabled(
        !isMicrophoneEnabled
      );
    } catch (error) {
      console.error("Microphone error:", error);
      alert("Please check your microphone permissions.");
    }
  }

  return (
    <button
      type="button"
      onClick={toggleMicrophone}
      aria-label={
        isMicrophoneEnabled
          ? "Mute microphone"
          : "Unmute microphone"
      }
      title={
        isMicrophoneEnabled
          ? "Mute microphone"
          : "Unmute microphone"
      }
      style={{
        width: 52,
        height: 52,
        borderRadius: "50%",
        border: 0,
        background: isMicrophoneEnabled
          ? "#34483b"
          : "#dc3545",
        color: "white",
        display: "grid",
        placeItems: "center",
        cursor: "pointer",
      }}
    >
      {isMicrophoneEnabled ? (
        <Mic size={22} />
      ) : (
        <MicOff size={22} />
      )}
    </button>
  );
}

// ================================
// SPEAKER / EARPIECE CONTROL
// ================================

function SpeakerButton() {
  const room = useRoomContext();

  const [speakerOn, setSpeakerOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function getAudioOutputs() {
    if (!navigator.mediaDevices?.enumerateDevices) {
      return [];
    }

    const devices =
      await navigator.mediaDevices.enumerateDevices();

    return devices.filter(
      (device) => device.kind === "audiooutput"
    );
  }

  async function toggleSpeaker() {
    if (busy) return;

    setBusy(true);
    setMessage("");

    try {
      const outputs = await getAudioOutputs();

      const earpiece = outputs.find((device) =>
        /earpiece|receiver|handset/i.test(device.label)
      );

      const loudspeaker = outputs.find((device) =>
        /speaker|loudspeaker/i.test(device.label) &&
        !/earpiece|receiver|headphone/i.test(device.label)
      );

      const target = speakerOn
        ? earpiece
        : loudspeaker;

      if (!target || !target.deviceId) {
        setMessage(
          "This browser does not expose separate earpiece and speaker outputs. Use your phone's audio output controls."
        );

        return;
      }

      const switched = await room.switchActiveDevice(
        "audiooutput",
        target.deviceId
      );

      if (!switched) {
        throw new Error("Audio output switch failed.");
      }

      setSpeakerOn(!speakerOn);
    } catch (error) {
      console.error("Audio output error:", error);

      setMessage(
        "Audio output switching is not supported on this browser."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 5,
      }}
    >
      <button
        type="button"
        onClick={toggleSpeaker}
        disabled={busy}
        aria-label={
          speakerOn
            ? "Switch to earpiece"
            : "Switch to loudspeaker"
        }
        title={
          speakerOn
            ? "Switch to earpiece"
            : "Switch to loudspeaker"
        }
        style={{
          width: 52,
          height: 52,
          borderRadius: "50%",
          border: 0,
          background: speakerOn
            ? "#16a34a"
            : "#34483b",
          color: "white",
          display: "grid",
          placeItems: "center",
          cursor: busy ? "wait" : "pointer",
        }}
      >
        {speakerOn ? (
          <Volume2 size={23} />
        ) : (
          <VolumeX size={23} />
        )}
      </button>

      <small style={{ fontSize: 11 }}>
        {speakerOn ? "Speaker ON" : "Speaker"}
      </small>

      {message && (
        <div
          role="status"
          style={{
            position: "absolute",
            bottom: 100,
            left: "50%",
            transform: "translateX(-50%)",
            width: "min(320px, 90%)",
            background: "#25352b",
            padding: 12,
            borderRadius: 12,
            fontSize: 13,
            textAlign: "center",
            zIndex: 10,
          }}
        >
          {message}

          <button
            type="button"
            onClick={() => setMessage("")}
            style={{
              display: "block",
              margin: "8px auto 0",
              background: "transparent",
              border: 0,
              color: "white",
              cursor: "pointer",
            }}
          >
            Close
          </button>
        </div>
      )}
    </div>
  );
}

// ================================
// MAIN HEARTLY CALL COMPONENT
// ================================

export function HeartlyCall({
  token,
  serverUrl,
  callType,
  otherPersonName,
  personName,
  callStatus,
  answeredAt,
  onEnd,
  minimized,
  onMinimize,
  onRestore,
}: HeartlyCallProps) {
  const [duration, setDuration] = useState(0);

  const displayName =
    otherPersonName?.trim() ||
    personName?.trim() ||
    "Heartly User";

  const displayInitial =
    displayName.charAt(0).toUpperCase();

  useEffect(() => {
    if (callStatus !== "accepted" || !answeredAt) {
      setDuration(0);
      return;
    }

    const startTime = new Date(answeredAt).getTime();

    if (Number.isNaN(startTime)) {
      setDuration(0);
      return;
    }

    const updateDuration = () => {
      setDuration(
        Math.max(
          0,
          Math.floor((Date.now() - startTime) / 1000)
        )
      );
    };

    updateDuration();

    const timer = window.setInterval(
      updateDuration,
      1000
    );

    return () => window.clearInterval(timer);
  }, [callStatus, answeredAt]);

  const statusText =
    callStatus === "accepted"
      ? formatDuration(duration)
      : callStatus === "ringing"
        ? "Ringing..."
        : "Connecting...";

  return (
    <div
      style={{
        position: "fixed",

        ...(minimized
          ? {
              bottom: 20,
              right: 20,
              width: "min(300px, calc(100vw - 32px))",
              borderRadius: 18,
              boxShadow: "0 8px 35px rgba(0,0,0,0.3)",
            }
          : {
              inset: 0,
            }),

        zIndex: 10000,
        background: "#101713",
        color: "white",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <LiveKitRoom
        token={token}
        serverUrl={serverUrl}
        connect={true}
        audio={callStatus === "accepted"}
        video={
          callStatus === "accepted" &&
          callType === "video"
        }
        data-lk-theme="default"
        onError={(error) => {
          console.error("LiveKit error:", error);
        }}
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          minHeight: 0,
        }}
      >
        {/* CALL HEADER */}

        <div
          style={{
            padding: 16,
            background: "#17221b",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <strong
              style={{
                display: "block",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {displayName}
            </strong>

            <div
              style={{
                fontSize: 13,
                color: "#9de0b4",
              }}
            >
              {statusText}
            </div>

            <small style={{ opacity: 0.7 }}>
              {callType === "video"
                ? "Video call"
                : "Audio call"}
            </small>
          </div>

          <button
            type="button"
            onClick={
              minimized ? onRestore : onMinimize
            }
            aria-label={
              minimized
                ? "Restore call"
                : "Minimize call"
            }
            title={
              minimized
                ? "Restore call"
                : "Minimize call"
            }
            style={{
              background: "transparent",
              color: "white",
              border: 0,
              cursor: "pointer",
              display: "grid",
              placeItems: "center",
              padding: 8,
            }}
          >
            {minimized ? (
              <Maximize2 size={21} />
            ) : (
              <Minimize2 size={21} />
            )}
          </button>
        </div>

        {/* CALL CONTENT */}

        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflow: "hidden",
            display: minimized ? "none" : "flex",
            flexDirection: "column",
          }}
        >
          {callType === "video" ? (
            <VideoConference />
          ) : (
            <div
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 16,
              }}
            >
              <div
                style={{
                  width: 120,
                  height: 120,
                  borderRadius: "50%",
                  background: "#315b48",
                  display: "grid",
                  placeItems: "center",
                  fontSize: 48,
                  fontWeight: 700,
                }}
              >
                {displayInitial}
              </div>

              <h2>{displayName}</h2>

              <p>{statusText}</p>
            </div>
          )}
        </div>

        {/* REMOTE AUDIO */}

        <RoomAudioRenderer />

        {/* AUDIO PLAYBACK PERMISSION */}

        <div
          style={{
            display: "flex",
            justifyContent: "center",
            background: "#17221b",
            padding: 8,
          }}
        >
          <StartAudio
            label="Enable call audio"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              padding: "8px 14px",
              borderRadius: 20,
              border: 0,
              background: "#315b48",
              color: "white",
              cursor: "pointer",
            }}
          >
            <Volume2 size={16} />
            Enable call audio
          </StartAudio>
        </div>

        {/* CALL CONTROLS */}

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 18,
            padding: 14,
            background: "#17221b",
          }}
        >
          {!minimized && (
            <>
              <MicrophoneButton />

              {callStatus === "accepted" && (
                <SpeakerButton />
              )}
            </>
          )}

          <button
            type="button"
            onClick={onEnd}
            aria-label="End call"
            title="End call"
            style={{
              width: 54,
              height: 54,
              borderRadius: "50%",
              border: 0,
              background: "#dc3545",
              color: "white",
              display: "grid",
              placeItems: "center",
              cursor: "pointer",
            }}
          >
            <PhoneOff size={23} />
          </button>
        </div>
      </LiveKitRoom>
    </div>
  );
}