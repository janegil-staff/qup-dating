// apps/mobile/src/lib/pickPhoto.js
// Picks a photo from the library and makes it upload-friendly: at most 1600 px on the long side, saved as JPEG.
// Full-size phone photos (often HEIC, several MB) were what made chat photo uploads fail.
import { Platform } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

const MAX_SIDE = 1600;

/** Returns what uploadSigned sends as the file (a File on web, a JPEG data URI on phones), or null if cancelled. */
export async function pickPhoto({ camera = false, ...options } = {}) {
  const result = camera ? await takeSelfie(options) : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 1, ...options });
  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];

  // The web build gets a real File; the browser handles size and format itself
  if (Platform.OS === "web" && asset.file) return asset.file;

  const context = ImageManipulator.manipulate(asset.uri);
  const { width = 0, height = 0 } = asset;
  if (Math.max(width, height) > MAX_SIDE) {
    context.resize(width >= height ? { width: MAX_SIDE } : { height: MAX_SIDE });
  }
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.82, base64: true });
  // Sent as a data URI: Expo's fetch doesn't accept React Native's { uri, name, type } file parts
  // ("Unsupported FormDataPart implementation"), and Cloudinary takes a data URI as the file.
  return `data:image/jpeg;base64,${saved.base64}`;
}

/** In development builds, adds the technical reason to an error text, so a failed upload can be traced. */
export const withDetail = (text, err) => (__DEV__ && err?.detail ? `${text}\n(${err.detail})` : text);

/** The front camera. Where there is none (the iOS Simulator, a desktop browser), the photo library instead. */
async function takeSelfie(options) {
  const library = () => ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 1, ...options });
  if (Platform.OS === "web") return library();
  const { granted } = await ImagePicker.requestCameraPermissionsAsync();
  if (!granted) return library();
  try {
    return await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 1, cameraType: ImagePicker.CameraType.front, ...options });
  } catch {
    return library();
  }
}
