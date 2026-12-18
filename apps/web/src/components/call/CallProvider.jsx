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
    window.location.assign("/messages");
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
