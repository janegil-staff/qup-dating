// apps/mobile/src/lib/callMedia.native.js
// Video calls on iPhone and Android: LiveKit's WebRTC, set up once when the app starts. Needs a development or
// store build with the LiveKit plugins (not Expo Go). The website build of the app uses callMedia.js instead.
import { AndroidAudioTypePresets, AudioSession, VideoTrack, registerGlobals } from "@livekit/react-native";

registerGlobals();

export const callsSupported = true;
export { VideoTrack };

/** Speaker on (it's a video call), and the phone treats it as a call for audio focus and Bluetooth. */
export async function startCallAudio() {
  await AudioSession.configureAudio({
    android: { preferredOutputList: ["speaker"], audioTypeOptions: AndroidAudioTypePresets.communication },
    ios: { defaultOutput: "speaker" },
  });
  await AudioSession.startAudioSession();
}

export const stopCallAudio = () => AudioSession.stopAudioSession();
