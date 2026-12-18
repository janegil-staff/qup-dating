#!/usr/bin/env bash
# apply-calls-no-camera.sh
# Video calls go on with sound only when there's no camera (the iPhone simulator, a laptop without one, or camera
# access denied), instead of ending with "Allow the camera and microphone". Website and app.
# Run from the qup-dating repo root, after apply-calls-safe-start.sh:  bash apply-calls-no-camera.sh
set -euo pipefail

[ -f apps/mobile/src/lib/callMedia.native.js ] || { echo "Run this from the qup-dating repo root, after apply-calls-safe-start.sh"; exit 1; }

w() { mkdir -p "$(dirname "$1")"; cat > "$1"; }

w 'apps/web/src/components/call/CallProvider.jsx' <<'QUP_EOF'
// apps/web/src/components/call/CallProvider.jsx
// Video calls on the website: rings for incoming calls wherever you are, and shows the call full-screen. The API
// decides who may call and rings the other person; the video goes through LiveKit (see apps/api/src/lib/calls.js).
"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Room, RoomEvent, Track, VideoPresets } from "livekit-client";
import { errorKey } from "@qup-dating/shared/i18n";
import { callDuration } from "@qup-dating/shared/realtime";
import { useT } from "@/lib/i18n-client";
import { api } from "@/lib/api";
import { useRealtime, useRealtimeContext } from "@/lib/realtime";
import { Avatar } from "@/components/Avatar";
import { CallIcon } from "./CallIcons";

const CallContext = createContext(null);
export const useCall = () => useContext(CallContext);

const END_SCREEN_MS = 2200; // how long "Call ended" / "No answer" stays

export function CallProvider({ children }) {
  const t = useT();
  const realtime = useRealtimeContext();
  const [call, setCall] = useState(null); // { id, matchId, person, incoming }
  const [phase, setPhase] = useState(null); // incoming | calling | connecting | live | ended
  const [endText, setEndText] = useState("");
  const [localTrack, setLocalTrack] = useState(null);
  const [remoteTrack, setRemoteTrack] = useState(null);
  const [remoteCameraOff, setRemoteCameraOff] = useState(false);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [liveSince, setLiveSince] = useState(null);
  const [confirmReport, setConfirmReport] = useState(false);
  const room = useRef(null);
  const callRef = useRef(null);
  const audioBox = useRef(null);
  const closeTimer = useRef(null);
  const attempt = useRef(0); // bumped when a call closes, so a late answer from the server is ignored
  callRef.current = call;

  const reset = useCallback(() => {
    attempt.current += 1;
    clearTimeout(closeTimer.current);
    const r = room.current;
    room.current = null;
    r?.disconnect();
    if (audioBox.current) audioBox.current.innerHTML = "";
    setCall(null);
    setPhase(null);
    setEndText("");
    setLocalTrack(null);
    setRemoteTrack(null);
    setRemoteCameraOff(false);
    setMuted(false);
    setCameraOff(false);
    setReconnecting(false);
    setLiveSince(null);
    setConfirmReport(false);
  }, []);

  /** Show why the call ended for a moment, then close. */
  const finish = useCallback(
    (text) => {
      const r = room.current;
      room.current = null; // first, so its Disconnected event doesn't count as the call ending again
      r?.disconnect();
      setLocalTrack(null);
      setRemoteTrack(null);
      setPhase("ended");
      setEndText(text);
      clearTimeout(closeTimer.current);
      closeTimer.current = setTimeout(reset, END_SCREEN_MS);
    },
    [reset]
  );

  const hangUp = useCallback(async () => {
    const current = callRef.current;
    if (current?.id) await api.endCall(current.id).catch(() => {});
    reset();
  }, [reset]);

  /** Join the call's LiveKit room with camera and microphone. */
  const join = useCallback(
    async (url, token) => {
      const r = new Room({ adaptiveStream: true, dynacast: true, videoCaptureDefaults: { resolution: VideoPresets.h720.resolution, facingMode: "user" } });
      room.current = r;
      r.on(RoomEvent.TrackSubscribed, (track) => {
        if (track.kind === Track.Kind.Video) {
          setRemoteTrack(track);
          setRemoteCameraOff(track.isMuted);
        } else if (track.kind === Track.Kind.Audio) {
          audioBox.current?.appendChild(track.attach());
        }
        setPhase("live");
        setLiveSince((s) => s ?? Date.now());
      });
      r.on(RoomEvent.TrackUnsubscribed, (track) => {
        track.detach();
        if (track.kind === Track.Kind.Video) setRemoteTrack(null);
      });
      r.on(RoomEvent.TrackMuted, (pub, participant) => pub.kind === Track.Kind.Video && !participant.isLocal && setRemoteCameraOff(true));
      r.on(RoomEvent.TrackUnmuted, (pub, participant) => pub.kind === Track.Kind.Video && !participant.isLocal && setRemoteCameraOff(false));
      // They closed the tab or lost the connection for good, or we did: the call is over
      const over = () => {
        if (room.current !== r) return;
        if (callRef.current?.id) api.endCall(callRef.current.id).catch(() => {});
        finish(t("call.ended"));
      };
      r.on(RoomEvent.ParticipantDisconnected, over);
      r.on(RoomEvent.Disconnected, over);
      r.on(RoomEvent.Reconnecting, () => setReconnecting(true));
      r.on(RoomEvent.Reconnected, () => setReconnecting(false));

      await r.connect(url, token);
      if (room.current !== r) return r.disconnect(); // closed while connecting
      try {
        await r.localParticipant.enableCameraAndMicrophone();
      } catch {
        // No camera (or not allowed, e.g. the iPhone simulator): talk with sound only, camera off
        try {
          await r.localParticipant.setMicrophoneEnabled(true);
          setCameraOff(true);
        } catch {
          if (callRef.current?.id) api.endCall(callRef.current.id).catch(() => {});
          finish(t("call.permission"));
          return;
        }
      }
      setLocalTrack(r.localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack ?? null);
    },
    [finish, t]
  );

  const start = useCallback(
    async (matchId, person) => {
      if (callRef.current) return;
      setCall({ id: null, matchId, person, incoming: false });
      setPhase("calling");
      const mine = ++attempt.current;
      try {
        const { call: started, url, token } = await api.startCall(matchId);
        if (attempt.current !== mine) return api.endCall(started.id).catch(() => {}); // hung up before it started
        setCall({ id: started.id, matchId, person, incoming: false });
        callRef.current = { id: started.id };
        await join(url, token);
      } catch (err) {
        if (attempt.current === mine) finish(t(errorKey(err)));
      }
    },
    [finish, join, t]
  );

  const accept = async () => {
    setPhase("connecting");
    const mine = ++attempt.current;
    try {
      const { url, token } = await api.acceptCall(call.id);
      if (attempt.current !== mine) return api.endCall(call.id).catch(() => {}); // closed meanwhile
      await join(url, token);
    } catch (err) {
      if (attempt.current === mine) finish(t(errorKey(err)));
    }
  };

  const decline = async () => {
    await api.declineCall(call.id).catch(() => {});
    reset();
  };

  const reportAndBlock = async () => {
    const person = call.person;
    await hangUp();
    await api.report(person.id, "other", "During a video call").catch(() => {});
    await api.block(person.id).catch(() => {});
    window.location.assign("/matches");
  };

  const ring = useCallback((incoming) => {
    if (callRef.current) return false; // already in a call
    setCall({ id: incoming.id, matchId: incoming.matchId, person: incoming.person, incoming: true });
    setPhase("incoming");
    return true;
  }, []);

  useRealtime("call:incoming", ({ call: incoming }) => ring(incoming));
  useRealtime("call:accepted", ({ callId }) => callId === callRef.current?.id && setPhase("connecting"));
  useRealtime("call:handled", ({ callId }) => callId === callRef.current?.id && phase === "incoming" && reset()); // answered elsewhere
  useRealtime("call:ended", ({ callId, reason }) => {
    const current = callRef.current;
    if (!current || callId !== current.id) return;
    if (phase === "incoming") return reset(); // they gave up before you answered
    finish(reason === "noAnswer" ? t("call.noAnswer") : reason === "declined" ? t("call.declinedBy", { name: current.person.name }) : t("call.ended"));
  });

  // A call may already be ringing when the page opens (or after the connection comes back)
  useEffect(() => {
    if (!realtime?.connected) return;
    api
      .incomingCall()
      .then((r) => r.call && ring(r.call))
      .catch(() => {});
  }, [realtime?.connected, ring]);

  // Hang up when the tab closes mid-call
  useEffect(() => {
    const leave = () => callRef.current?.id && navigator.sendBeacon?.(`/api/calls/${callRef.current.id}/end`);
    window.addEventListener("pagehide", leave);
    return () => window.removeEventListener("pagehide", leave);
  }, []);

  useRinging(phase === "incoming");

  const toggleMute = async () => {
    await room.current?.localParticipant.setMicrophoneEnabled(muted);
    setMuted(!muted);
  };
  const toggleCamera = async () => {
    try {
      await room.current?.localParticipant.setCameraEnabled(cameraOff);
    } catch {
      return; // no camera to turn on
    }
    setCameraOff(!cameraOff);
    setLocalTrack(room.current?.localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack ?? null);
  };

  return (
    <CallContext.Provider value={{ start, busy: Boolean(call) }}>
      {children}
      <div ref={audioBox} hidden />
      {call && (
        <CallScreen
          t={t}
          call={call}
          phase={phase}
          endText={endText}
          localTrack={cameraOff ? null : localTrack}
          remoteTrack={remoteCameraOff ? null : remoteTrack}
          remoteCameraOff={remoteCameraOff}
          reconnecting={reconnecting}
          liveSince={liveSince}
          muted={muted}
          cameraOff={cameraOff}
          onAccept={accept}
          onDecline={decline}
          onHangUp={hangUp}
          onMute={toggleMute}
          onCamera={toggleCamera}
          onReport={() => setConfirmReport(true)}
          confirmReport={confirmReport}
          onCancelReport={() => setConfirmReport(false)}
          onConfirmReport={reportAndBlock}
        />
      )}
    </CallContext.Provider>
  );
}

/** A soft two-tone ring while a call is coming in (the browser allows sound once you've used the page). */
function useRinging(on) {
  useEffect(() => {
    if (!on) return;
    let ctx;
    try {
      ctx = new AudioContext();
    } catch {
      return;
    }
    const beep = () => {
      const now = ctx.currentTime;
      for (const [offset, freq] of [[0, 660], [0.18, 880]]) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.18, now + offset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.16);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.17);
      }
    };
    beep();
    const timer = setInterval(beep, 1600);
    return () => {
      clearInterval(timer);
      ctx.close().catch(() => {});
    };
  }, [on]);
}

function Video({ track, mirror, className }) {
  const el = useRef(null);
  useEffect(() => {
    if (!track || !el.current) return;
    const video = el.current;
    track.attach(video);
    return () => track.detach(video);
  }, [track]);
  return <video ref={el} autoPlay playsInline muted className={`${className} ${mirror ? "-scale-x-100" : ""}`} />;
}

function useClock(since) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!since) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [since]);
  return since ? callDuration((now - since) / 1000) : "";
}

function CallScreen({ t, call, phase, endText, localTrack, remoteTrack, remoteCameraOff, reconnecting, liveSince, muted, cameraOff, ...on }) {
  const clock = useClock(phase === "live" ? liveSince : null);
  const { person } = call;
  const live = phase === "live";
  const status =
    phase === "incoming" ? t("call.incoming", { name: person.name })
    : phase === "calling" ? t("call.calling")
    : phase === "connecting" ? t("call.connecting")
    : phase === "ended" ? endText
    : reconnecting ? t("call.reconnecting")
    : clock;
  const photo = person.photos?.[0];

  return (
    <div role="dialog" aria-modal="true" aria-label={t("call.title")} className="fixed inset-0 z-[60] overflow-hidden bg-[#140910] text-white">
      {/* Background: their video when it's on, otherwise your camera while it rings, otherwise their photo blurred */}
      {live && remoteTrack ? (
        <Video track={remoteTrack} className="absolute inset-0 h-full w-full object-cover" />
      ) : !live && localTrack ? (
        <Video track={localTrack} mirror className="absolute inset-0 h-full w-full object-cover opacity-60" />
      ) : photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-2xl" />
      ) : null}
      <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/70" />

      {/* Your camera, small, once you're talking */}
      {live && (
        <div className="absolute end-4 top-20 z-10 aspect-[3/4] w-28 overflow-hidden rounded-2xl bg-black/50 shadow-2xl ring-1 ring-white/25 sm:w-36">
          {localTrack ? <Video track={localTrack} mirror className="h-full w-full object-cover" /> : <CallIcon name="cameraOff" className="m-auto mt-[45%] size-7 opacity-70" />}
        </div>
      )}

      <div className="relative flex h-full flex-col items-center px-6 pb-10 pt-6">
        <header className={`flex w-full max-w-3xl items-center gap-3 ${live ? "" : "invisible"}`}>
          <span className="block size-10 overflow-hidden rounded-full ring-2 ring-white/30">
            <Avatar person={person} size="lg" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{person.name}</span>
            <span className="block text-sm tabular-nums text-white/75">{status}</span>
          </span>
          <button onClick={on.onReport} className="rounded-full bg-white/10 px-3.5 py-1.5 text-sm font-medium backdrop-blur hover:bg-white/20">
            {t("call.report")}
          </button>
        </header>

        {!live ? (
          <div className="mt-[12vh] flex flex-col items-center text-center">
            <span className={`relative block size-32 rounded-full ${phase === "incoming" || phase === "calling" ? "call-pulse" : ""}`}>
              <span className="block size-32 overflow-hidden rounded-full ring-4 ring-white/20">
                <Avatar person={person} size="lg" />
              </span>
            </span>
            <h2 className="mt-6 text-3xl font-bold">{person.name}</h2>
            <p className="mt-2 text-lg text-white/80">{status}</p>
          </div>
        ) : (
          remoteCameraOff && (
            <div className="mt-[14vh] flex flex-col items-center text-center">
              <span className="block size-28 overflow-hidden rounded-full ring-4 ring-white/20">
                <Avatar person={person} size="lg" />
              </span>
              <p className="mt-4 text-white/80">{t("call.theirCameraOff", { name: person.name })}</p>
            </div>
          )
        )}

        <div className="mt-auto flex items-end justify-center gap-5">
          {phase === "incoming" ? (
            <>
              <RoundButton label={t("call.decline")} onClick={on.onDecline} className="bg-red-500 hover:bg-red-600" icon="hangUp" />
              <RoundButton label={t("call.accept")} onClick={on.onAccept} className="bg-emerald-500 hover:bg-emerald-600" icon="video" />
            </>
          ) : phase === "ended" ? null : (
            <>
              <RoundButton label={muted ? t("call.unmute") : t("call.mute")} onClick={on.onMute} pressed={muted} icon={muted ? "micOff" : "mic"} />
              <RoundButton label={cameraOff ? t("call.cameraOn") : t("call.cameraOff")} onClick={on.onCamera} pressed={cameraOff} icon={cameraOff ? "cameraOff" : "video"} />
              <RoundButton label={t("call.end")} onClick={on.onHangUp} className="bg-red-500 hover:bg-red-600" icon="hangUp" />
            </>
          )}
        </div>
      </div>

      {on.confirmReport && (
        <div className="absolute inset-0 z-20 flex items-end justify-center bg-black/60 p-4 sm:items-center" onClick={on.onCancelReport}>
          <div role="alertdialog" aria-modal="true" onClick={(e) => e.stopPropagation()} className="sheet-up w-full max-w-sm rounded-[28px] bg-surface p-6 text-center text-ink shadow-2xl">
            <h2 className="text-xl font-bold">{t("call.reportTitle", { name: person.name })}</h2>
            <p className="mt-2 text-ink-soft">{t("call.reportText", { name: person.name })}</p>
            <div className="mt-6 flex flex-col gap-2">
              <button autoFocus onClick={on.onConfirmReport} className="rounded-full bg-red-600 py-3 font-semibold text-white hover:bg-red-700">
                {t("call.reportConfirm")}
              </button>
              <button onClick={on.onCancelReport} className="rounded-full py-3 font-medium text-muted hover:bg-tint">
                {t("account.cancel")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function RoundButton({ label, icon, onClick, pressed, className = "" }) {
  return (
    <span className="flex w-20 flex-col items-center gap-2">
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        aria-pressed={pressed}
        className={`grid size-16 place-items-center rounded-full shadow-lg transition active:scale-95 ${className || (pressed ? "bg-white text-[#140910]" : "bg-white/15 backdrop-blur hover:bg-white/25")}`}
      >
        <CallIcon name={icon} className="size-7" />
      </button>
      <span className="text-center text-xs font-medium text-white/85">{label}</span>
    </span>
  );
}
QUP_EOF

w 'apps/mobile/src/components/call/CallProvider.jsx' <<'QUP_EOF'
// apps/mobile/src/components/call/CallProvider.jsx
// Video calls in the app: rings (vibrates) for incoming calls wherever you are, and shows the call full-screen.
// The API decides who may call and rings the other person; the video goes through LiveKit.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Image, Modal, Pressable, StyleSheet, Text, Vibration, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { errorKey } from "@qup-dating/shared/i18n";
import { callDuration } from "@qup-dating/shared/realtime";
import { useT } from "../../lib/i18n";
import { useAuth } from "../../lib/auth";
import { useRealtime, useRealtimeContext } from "../../lib/realtime";
import { callsSupported, livekitClient, startCallAudio, stopCallAudio, VideoTrack } from "../../lib/callMedia";
import { colors, fonts } from "../../lib/theme";
import { Avatar } from "../Avatar";

const CallContext = createContext(null);
export const useCall = () => useContext(CallContext);

const END_SCREEN_MS = 2200;
const KEEP_AWAKE_TAG = "video-call";

// LiveKit's names for the camera and for video tracks (CAMERA, VIDEO)
const CAMERA = "camera";
const VIDEO = "video";

const cameraRef = (participant) => {
  const publication = participant?.getTrackPublication(CAMERA);
  return publication?.track ? { participant, publication, source: CAMERA } : null;
};

export function CallProvider({ children }) {
  const t = useT();
  const { api, me } = useAuth();
  const realtime = useRealtimeContext();
  const [call, setCall] = useState(null); // { id, matchId, person, incoming }
  const [phase, setPhase] = useState(null); // incoming | calling | connecting | live | ended
  const [endText, setEndText] = useState("");
  const [local, setLocal] = useState(null); // track reference for VideoTrack
  const [remote, setRemote] = useState(null);
  const [remoteCameraOff, setRemoteCameraOff] = useState(false);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [frontCamera, setFrontCamera] = useState(true);
  const [reconnecting, setReconnecting] = useState(false);
  const [liveSince, setLiveSince] = useState(null);
  const [confirmReport, setConfirmReport] = useState(false);
  const room = useRef(null);
  const callRef = useRef(null);
  const closeTimer = useRef(null);
  const attempt = useRef(0); // bumped when a call closes, so a late answer from the server is ignored
  const awake = useRef(false); // the screen is kept on during a call
  callRef.current = call;

  const leaveRoom = () => {
    const r = room.current;
    room.current = null; // first, so its Disconnected event doesn't count as the call ending again
    if (r) {
      r.disconnect();
      stopCallAudio().catch(() => {});
    }
    if (awake.current) {
      awake.current = false;
      Promise.resolve(deactivateKeepAwake(KEEP_AWAKE_TAG)).catch(() => {});
    }
  };

  const reset = useCallback(() => {
    attempt.current += 1;
    clearTimeout(closeTimer.current);
    leaveRoom();
    setCall(null);
    setPhase(null);
    setEndText("");
    setLocal(null);
    setRemote(null);
    setRemoteCameraOff(false);
    setMuted(false);
    setCameraOff(false);
    setFrontCamera(true);
    setReconnecting(false);
    setLiveSince(null);
    setConfirmReport(false);
  }, []);

  const finish = useCallback(
    (text) => {
      leaveRoom();
      setLocal(null);
      setRemote(null);
      setPhase("ended");
      setEndText(text);
      clearTimeout(closeTimer.current);
      closeTimer.current = setTimeout(reset, END_SCREEN_MS);
    },
    [reset]
  );

  const hangUp = useCallback(async () => {
    const current = callRef.current;
    reset();
    if (current?.id) await api.endCall(current.id).catch(() => {});
  }, [api, reset]);

  const join = useCallback(
    async (url, token) => {
      const { Room, RoomEvent } = livekitClient(); // loaded here, so the app starts fine without LiveKit's native code
      const r = new Room({ adaptiveStream: true, dynacast: true });
      room.current = r;
      r.on(RoomEvent.TrackSubscribed, (track, publication, participant) => {
        if (track.kind === VIDEO) {
          setRemote({ participant, publication, source: CAMERA });
          setRemoteCameraOff(publication.isMuted);
        }
        setPhase("live");
        setLiveSince((s) => s ?? Date.now());
      });
      r.on(RoomEvent.TrackUnsubscribed, (track) => track.kind === VIDEO && setRemote(null));
      r.on(RoomEvent.TrackMuted, (pub, participant) => pub.kind === VIDEO && !participant.isLocal && setRemoteCameraOff(true));
      r.on(RoomEvent.TrackUnmuted, (pub, participant) => pub.kind === VIDEO && !participant.isLocal && setRemoteCameraOff(false));
      const over = () => {
        if (room.current !== r) return;
        if (callRef.current?.id) api.endCall(callRef.current.id).catch(() => {});
        finish(t("call.ended"));
      };
      r.on(RoomEvent.ParticipantDisconnected, over);
      r.on(RoomEvent.Disconnected, over);
      r.on(RoomEvent.Reconnecting, () => setReconnecting(true));
      r.on(RoomEvent.Reconnected, () => setReconnecting(false));

      await startCallAudio();
      awake.current = true;
      activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
      await r.connect(url, token);
      if (room.current !== r) return r.disconnect(); // closed while connecting
      try {
        await r.localParticipant.enableCameraAndMicrophone();
      } catch {
        // No camera (or not allowed, e.g. the iPhone simulator): talk with sound only, camera off
        try {
          await r.localParticipant.setMicrophoneEnabled(true);
          setCameraOff(true);
        } catch {
          if (callRef.current?.id) api.endCall(callRef.current.id).catch(() => {});
          finish(t("call.permission"));
          return;
        }
      }
      setLocal(cameraRef(r.localParticipant));
    },
    [api, finish, t]
  );

  const start = useCallback(
    async (matchId, person) => {
      if (callRef.current) return;
      setCall({ id: null, matchId, person, incoming: false });
      setPhase("calling");
      const mine = ++attempt.current;
      try {
        const { call: started, url, token } = await api.startCall(matchId);
        if (attempt.current !== mine) return api.endCall(started.id).catch(() => {}); // hung up before it started
        setCall({ id: started.id, matchId, person, incoming: false });
        callRef.current = { id: started.id, person };
        await join(url, token);
      } catch (err) {
        if (attempt.current === mine) finish(t(errorKey(err)));
      }
    },
    [api, finish, join, t]
  );

  const accept = async () => {
    setPhase("connecting");
    const mine = ++attempt.current;
    try {
      const { url, token } = await api.acceptCall(call.id);
      if (attempt.current !== mine) return api.endCall(call.id).catch(() => {});
      await join(url, token);
    } catch (err) {
      if (attempt.current === mine) finish(t(errorKey(err)));
    }
  };

  const decline = async () => {
    const id = call.id;
    reset();
    await api.declineCall(id).catch(() => {});
  };

  const reportAndBlock = async () => {
    const person = call.person;
    await hangUp();
    await api.report(person.id, "other", "During a video call").catch(() => {});
    await api.block(person.id).catch(() => {});
    router.replace("/matches");
  };

  const ring = useCallback((incoming) => {
    if (!callsSupported || callRef.current) return; // already in a call
    setCall({ id: incoming.id, matchId: incoming.matchId, person: incoming.person, incoming: true });
    setPhase("incoming");
  }, []);

  useRealtime("call:incoming", ({ call: incoming }) => ring(incoming));
  useRealtime("call:accepted", ({ callId }) => callId === callRef.current?.id && setPhase("connecting"));
  useRealtime("call:handled", ({ callId }) => callId === callRef.current?.id && phase === "incoming" && reset());
  useRealtime("call:ended", ({ callId, reason }) => {
    const current = callRef.current;
    if (!current || callId !== current.id) return;
    if (phase === "incoming") return reset();
    finish(reason === "noAnswer" ? t("call.noAnswer") : reason === "declined" ? t("call.declinedBy", { name: current.person.name }) : t("call.ended"));
  });

  // Opened from the "is video calling you" push, or back online: a call may be ringing already
  useEffect(() => {
    if (!realtime?.connected || !me) return;
    api
      .incomingCall()
      .then((r) => r.call && ring(r.call))
      .catch(() => {});
  }, [realtime?.connected, me, api, ring]);

  // Vibrate like a phone call while it rings
  useEffect(() => {
    if (phase !== "incoming") return;
    Vibration.vibrate([0, 900, 1100], true);
    return () => Vibration.cancel();
  }, [phase]);

  const toggleMute = async () => {
    await room.current?.localParticipant.setMicrophoneEnabled(muted);
    setMuted(!muted);
  };
  const toggleCamera = async () => {
    try {
      await room.current?.localParticipant.setCameraEnabled(cameraOff);
    } catch {
      return; // no camera to turn on
    }
    setCameraOff(!cameraOff);
    setLocal(cameraRef(room.current?.localParticipant));
  };
  const flipCamera = async () => {
    const track = room.current?.localParticipant.getTrackPublication(CAMERA)?.videoTrack;
    if (!track) return;
    const media = track.mediaStreamTrack;
    if (typeof media?._switchCamera === "function") media._switchCamera();
    else await track.restartTrack({ facingMode: frontCamera ? "environment" : "user" });
    setFrontCamera(!frontCamera);
  };

  return (
    <CallContext.Provider value={{ start, busy: Boolean(call), supported: callsSupported }}>
      {children}
      {call && (
        <CallScreen
          t={t}
          call={call}
          phase={phase}
          endText={endText}
          local={cameraOff ? null : local}
          remote={remoteCameraOff ? null : remote}
          remoteCameraOff={remoteCameraOff}
          frontCamera={frontCamera}
          reconnecting={reconnecting}
          liveSince={liveSince}
          muted={muted}
          cameraOff={cameraOff}
          onAccept={accept}
          onDecline={decline}
          onHangUp={hangUp}
          onMute={toggleMute}
          onCamera={toggleCamera}
          onFlip={flipCamera}
          onReport={() => setConfirmReport(true)}
          confirmReport={confirmReport}
          onCancelReport={() => setConfirmReport(false)}
          onConfirmReport={reportAndBlock}
        />
      )}
    </CallContext.Provider>
  );
}

function useClock(since) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!since) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [since]);
  return since ? callDuration((now - since) / 1000) : "";
}

function CallScreen({ t, call, phase, endText, local, remote, remoteCameraOff, frontCamera, reconnecting, liveSince, muted, cameraOff, ...on }) {
  const clock = useClock(phase === "live" ? liveSince : null);
  const { person } = call;
  const live = phase === "live";
  const status =
    phase === "incoming" ? t("call.incoming", { name: person.name })
    : phase === "calling" ? t("call.calling")
    : phase === "connecting" ? t("call.connecting")
    : phase === "ended" ? endText
    : reconnecting ? t("call.reconnecting")
    : clock;
  const photo = person.photos?.[0];

  return (
    <Modal visible animationType="fade" presentationStyle="fullScreen" statusBarTranslucent onRequestClose={phase === "incoming" ? on.onDecline : on.onHangUp}>
      <View style={styles.screen}>
        {live && remote ? (
          <VideoTrack trackRef={remote} style={StyleSheet.absoluteFill} objectFit="cover" zOrder={0} />
        ) : !live && local ? (
          <VideoTrack trackRef={local} style={[StyleSheet.absoluteFill, { opacity: 0.6 }]} objectFit="cover" mirror={frontCamera} zOrder={0} />
        ) : photo ? (
          <Image source={{ uri: photo }} style={[StyleSheet.absoluteFill, { opacity: 0.4 }]} blurRadius={40} />
        ) : null}
        <LinearGradient colors={["rgba(0,0,0,0.55)", "rgba(0,0,0,0)", "rgba(0,0,0,0.7)"]} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} pointerEvents="none" />

        <SafeAreaView style={styles.inner}>
          {live && (
            <View style={styles.top}>
              <Avatar person={person} size={40} />
              <View style={{ flex: 1 }}>
                <Text style={styles.topName} numberOfLines={1}>
                  {person.name}
                </Text>
                <Text style={styles.topStatus}>{status}</Text>
              </View>
              <Pressable onPress={on.onReport} style={styles.report} accessibilityRole="button">
                <Text style={styles.reportText}>{t("call.report")}</Text>
              </Pressable>
            </View>
          )}

          {live && (
            <View style={styles.pip}>
              {local ? (
                <VideoTrack trackRef={local} style={StyleSheet.absoluteFill} objectFit="cover" mirror={frontCamera} zOrder={1} />
              ) : (
                <Ionicons name="videocam-off" size={26} color="rgba(255,255,255,0.7)" />
              )}
            </View>
          )}

          {!live ? (
            <View style={styles.center}>
              <View style={styles.ringPhoto}>
                <Avatar person={person} size={128} />
              </View>
              <Text style={styles.name}>{person.name}</Text>
              <Text style={styles.status}>{status}</Text>
            </View>
          ) : (
            remoteCameraOff && (
              <View style={styles.center}>
                <Avatar person={person} size={112} />
                <Text style={[styles.status, { marginTop: 16 }]}>{t("call.theirCameraOff", { name: person.name })}</Text>
              </View>
            )
          )}

          <View style={styles.controls}>
            {phase === "incoming" ? (
              <>
                <RoundButton label={t("call.decline")} icon="call" hangUp onPress={on.onDecline} color={colors.danger} />
                <RoundButton label={t("call.accept")} icon="videocam" onPress={on.onAccept} color="#10b981" />
              </>
            ) : phase === "ended" ? null : (
              <>
                <RoundButton label={muted ? t("call.unmute") : t("call.mute")} icon={muted ? "mic-off" : "mic"} pressed={muted} onPress={on.onMute} />
                <RoundButton label={cameraOff ? t("call.cameraOn") : t("call.cameraOff")} icon={cameraOff ? "videocam-off" : "videocam"} pressed={cameraOff} onPress={on.onCamera} />
                <RoundButton label={t("call.flip")} icon="camera-reverse" onPress={on.onFlip} disabled={cameraOff} />
                <RoundButton label={t("call.end")} icon="call" hangUp onPress={on.onHangUp} color={colors.danger} />
              </>
            )}
          </View>
        </SafeAreaView>

        {on.confirmReport && (
          <Pressable style={styles.backdrop} onPress={on.onCancelReport}>
            <Pressable style={styles.dialog} onPress={() => {}}>
              <Text style={styles.dialogTitle}>{t("call.reportTitle", { name: person.name })}</Text>
              <Text style={styles.dialogText}>{t("call.reportText", { name: person.name })}</Text>
              <Pressable onPress={on.onConfirmReport} style={styles.dialogPrimary} accessibilityRole="button">
                <Text style={styles.dialogPrimaryText}>{t("call.reportConfirm")}</Text>
              </Pressable>
              <Pressable onPress={on.onCancelReport} style={styles.dialogSecondary} accessibilityRole="button">
                <Text style={styles.dialogSecondaryText}>{t("account.cancel")}</Text>
              </Pressable>
            </Pressable>
          </Pressable>
        )}
      </View>
    </Modal>
  );
}

function RoundButton({ label, icon, onPress, color, pressed, hangUp, disabled }) {
  const bg = color ?? (pressed ? colors.white : "rgba(255,255,255,0.16)");
  return (
    <View style={styles.buttonWrap}>
      <Pressable
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected: Boolean(pressed), disabled: Boolean(disabled) }}
        style={({ pressed: down }) => [styles.button, { backgroundColor: bg, opacity: disabled ? 0.4 : 1, transform: [{ scale: down ? 0.94 : 1 }] }]}
      >
        <Ionicons name={icon} size={28} color={pressed && !color ? "#140910" : colors.white} style={hangUp && { transform: [{ rotate: "135deg" }] }} />
      </Pressable>
      <Text style={styles.buttonLabel} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#140910" },
  inner: { flex: 1, paddingHorizontal: 20 },
  top: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 8 },
  topName: { fontFamily: fonts.semibold, fontSize: 17, color: colors.white },
  topStatus: { fontFamily: fonts.regular, fontSize: 14, color: "rgba(255,255,255,0.75)", fontVariant: ["tabular-nums"] },
  report: { backgroundColor: "rgba(255,255,255,0.14)", borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  reportText: { fontFamily: fonts.medium, fontSize: 14, color: colors.white },
  pip: { position: "absolute", top: 110, end: 20, width: 104, aspectRatio: 3 / 4, borderRadius: 18, overflow: "hidden", backgroundColor: "rgba(0,0,0,0.5)", borderWidth: 1, borderColor: "rgba(255,255,255,0.25)", alignItems: "center", justifyContent: "center", zIndex: 2 },
  center: { alignItems: "center", marginTop: "18%" },
  ringPhoto: { padding: 6, borderRadius: 999, borderWidth: 3, borderColor: "rgba(255,79,134,0.55)" },
  name: { fontFamily: fonts.bold, fontSize: 32, color: colors.white, marginTop: 22, textAlign: "center" },
  status: { fontFamily: fonts.regular, fontSize: 17, color: "rgba(255,255,255,0.82)", marginTop: 6, textAlign: "center" },
  controls: { marginTop: "auto", flexDirection: "row", justifyContent: "center", gap: 14, paddingBottom: 18 },
  buttonWrap: { width: 76, alignItems: "center", gap: 8 },
  button: { width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center" },
  buttonLabel: { fontFamily: fonts.medium, fontSize: 12, color: "rgba(255,255,255,0.88)", textAlign: "center" },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end", padding: 16 },
  dialog: { backgroundColor: colors.white, borderRadius: 28, padding: 24, gap: 10 },
  dialogTitle: { fontFamily: fonts.bold, fontSize: 20, color: "#1a0f15", textAlign: "center" },
  dialogText: { fontFamily: fonts.regular, fontSize: 15, color: "#5c4652", textAlign: "center", lineHeight: 21 },
  dialogPrimary: { backgroundColor: "#dc2626", borderRadius: 999, paddingVertical: 14, alignItems: "center", marginTop: 10 },
  dialogPrimaryText: { fontFamily: fonts.semibold, fontSize: 16, color: colors.white },
  dialogSecondary: { borderRadius: 999, paddingVertical: 12, alignItems: "center" },
  dialogSecondaryText: { fontFamily: fonts.medium, fontSize: 16, color: "#7a6470" },
});
QUP_EOF

echo "Done."
