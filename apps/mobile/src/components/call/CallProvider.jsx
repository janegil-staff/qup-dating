// apps/mobile/src/components/call/CallProvider.jsx
// Video calls in the app: rings (vibrates) for incoming calls wherever you are, and shows the call full-screen.
// The API decides who may call and rings the other person; the video goes through LiveKit.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AppState, Image, Modal, Platform, Pressable, StyleSheet, Text, Vibration, View } from "react-native";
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
    router.replace("/messages");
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

  // iPhone: the app has no background mode, so iOS pauses it when someone leaves it. Turn the camera off first, so the
  // other person sees "camera off" instead of a frozen picture, and back on when they return. If they stay away too
  // long the connection drops, and the call ends for both.
  useEffect(() => {
    if (Platform.OS !== "ios" || !call || cameraOff) return;
    let paused = false;
    const setCamera = async (on) => {
      const participant = room.current?.localParticipant;
      if (!participant) return;
      await participant.setCameraEnabled(on);
      if (on) setLocal(cameraRef(participant));
    };
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") {
        paused = true;
        setCamera(false).catch(() => {});
      } else if (state === "active" && paused) {
        paused = false;
        setCamera(true).catch(() => setCameraOff(true)); // the camera didn't come back: show it as off
      }
    });
    return () => sub.remove();
  }, [call, cameraOff]);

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
