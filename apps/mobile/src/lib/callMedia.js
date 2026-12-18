// apps/mobile/src/lib/callMedia.js
// The app's website build has no video calls (people use the real website for that), so the call button doesn't
// show. EXPO_PUBLIC_CALL_PREVIEW=1 shows the call screens anyway, without video, for looking at the design.
export const callsSupported = process.env.EXPO_PUBLIC_CALL_PREVIEW === "1";
export const VideoTrack = () => null;
export const livekitClient = () => require("livekit-client");
export const startCallAudio = async () => {};
export const stopCallAudio = async () => {};
