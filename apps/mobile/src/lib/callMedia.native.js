// apps/mobile/src/lib/callMedia.native.js
// Video calls on iPhone and Android: LiveKit's WebRTC, set up once when the app starts. It needs a development or
// store build that includes LiveKit's native code (not Expo Go, and not a build from before video calls). Without
// it the app works as before and just doesn't show the call button, instead of crashing on start.
import { NativeModules } from "react-native";

const hasNativeCode = Boolean(NativeModules.LKRNWebRTCModule && NativeModules.LivekitReactNativeModule);
const livekit = hasNativeCode ? require("@livekit/react-native") : null;
livekit?.registerGlobals();

export const callsSupported = hasNativeCode;
export const VideoTrack = livekit?.VideoTrack ?? (() => null);

/** livekit-client, loaded only once WebRTC is set up. */
export const livekitClient = () => require("livekit-client");

/** Speaker on (it's a video call), and the phone treats it as a call for audio focus and Bluetooth. */
export async function startCallAudio() {
  if (!livekit) return;
  await livekit.AudioSession.configureAudio({
    android: { preferredOutputList: ["speaker"], audioTypeOptions: livekit.AndroidAudioTypePresets.communication },
    ios: { defaultOutput: "speaker" },
  });
  await livekit.AudioSession.startAudioSession();
}

export const stopCallAudio = async () => livekit?.AudioSession.stopAudioSession();
