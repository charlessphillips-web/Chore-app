import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';
import { PermissionError } from './permissionError';

/**
 * Photos are stored inside Firestore as compressed JPEG data, so no paid
 * Firebase Storage plan is needed. Each chore gets:
 *  - a small thumbnail (shown in the activity feed), and
 *  - a larger photo (loaded only when someone taps to check it).
 * Firestore documents max out at 1 MB, so the large photo is kept well under that.
 */
export interface ChorePhoto {
  /** data:image/jpeg;base64,... for display */
  previewUri: string;
  thumb: string;
  full: string;
}

const MAX_FULL_BYTES = 700_000;

async function toJpegBase64(uri: string, width: number, compress: number): Promise<string> {
  const ref = await ImageManipulator.manipulate(uri).resize({ width }).renderAsync();
  const out = await ref.saveAsync({ format: SaveFormat.JPEG, compress, base64: true });
  if (!out.base64) throw new Error('Could not process photo.');
  return out.base64;
}

/**
 * Opens the camera (gallery is not allowed on phones, so people can't reuse
 * old photos). Returns null if they cancel.
 */
export async function takeChorePhoto(): Promise<ChorePhoto | null> {
  if (Platform.OS !== 'web') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      throw new PermissionError('Camera access is needed for chore photos.');
    }
  }
  const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 });
  if (result.canceled || !result.assets?.[0]) return null;
  const uri = result.assets[0].uri;

  let full = '';
  for (const [w, q] of [[1080, 0.6], [800, 0.5], [600, 0.4]] as const) {
    full = await toJpegBase64(uri, w, q);
    if (full.length <= MAX_FULL_BYTES) break;
  }
  if (full.length > MAX_FULL_BYTES) throw new Error('That photo is too large. Try again.');
  // 400px wide: sharp enough to show big in the house feed, still small (~30KB).
  const thumb = await toJpegBase64(uri, 400, 0.5);
  return { previewUri: `data:image/jpeg;base64,${thumb}`, thumb, full };
}

export const jpegUri = (base64: string) => `data:image/jpeg;base64,${base64}`;

/** Before photos are kept smaller (they sit on the chore itself). */
const MAX_BEFORE_BYTES = 45_000;

async function smallJpeg(uri: string): Promise<string> {
  for (const [w, q] of [[320, 0.5], [260, 0.45], [200, 0.4]] as const) {
    const data = await toJpegBase64(uri, w, q);
    if (data.length <= MAX_BEFORE_BYTES) return data;
  }
  throw new Error('That photo is too large. Try again.');
}

/** A "before" photo: from the camera now, or (`fromLibrary`) one already taken. Base64 JPEG, or null if cancelled. */
export async function takeBeforePhoto(fromLibrary = false): Promise<string | null> {
  if (!fromLibrary && Platform.OS !== 'web') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new PermissionError('Camera access is needed for chore photos.');
  }
  const result = fromLibrary
    ? await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 })
    : await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 });
  if (result.canceled || !result.assets?.[0]) return null;
  return smallJpeg(result.assets[0].uri);
}

/**
 * Pick a picture from the phone's photos (house wallpaper, bug report
 * screenshot). Returns compressed base64 JPEG, or null if cancelled.
 */
export async function pickFromLibrary(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
  if (result.canceled || !result.assets?.[0]) return null;
  const uri = result.assets[0].uri;
  for (const [w, q] of [[900, 0.5], [700, 0.45], [500, 0.4]] as const) {
    const data = await toJpegBase64(uri, w, q);
    if (data.length <= MAX_FULL_BYTES) return data;
  }
  throw new Error('That photo is too large. Try another.');
}

/** A picture picked for a profile photo, before it's cropped. */
export interface PickedImage {
  uri: string;
  width: number;
  height: number;
}

/** Camera (front-facing) or photo library, for a profile picture. */
export async function pickProfileImage(from: 'camera' | 'library'): Promise<PickedImage | null> {
  if (from === 'camera' && Platform.OS !== 'web') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('Camera access is off. You can turn it on in Settings, or choose a photo instead.');
  }
  const result = from === 'camera'
    ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8, cameraType: ImagePicker.CameraType.front })
    : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
  const a = result.canceled ? null : result.assets?.[0];
  if (!a) return null;
  return { uri: a.uri, width: a.width, height: a.height };
}

/** Crops the square the person framed in the circle, as a small JPEG (base64). */
export async function cropProfilePhoto(
  img: PickedImage,
  crop: { originX: number; originY: number; width: number; height: number },
): Promise<string> {
  const ref = await ImageManipulator.manipulate(img.uri).crop(crop).resize({ width: 256 }).renderAsync();
  const out = await ref.saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: true });
  if (!out.base64) throw new Error('Could not process photo.');
  return out.base64;
}
