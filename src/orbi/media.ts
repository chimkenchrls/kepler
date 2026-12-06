import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

const OPTIONS: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.5, base64: true };

/** Takes or picks one photo as base64. `null` = cancelled. The gallery needs no permission (per the v58 docs); the camera does. */
export async function pickPhoto(source: 'camera' | 'library'): Promise<{ uri: string; data: string; mimeType: string } | 'denied' | null> {
  if (source === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return 'denied';
  const res = source === 'camera' ? await ImagePicker.launchCameraAsync(OPTIONS) : await ImagePicker.launchImageLibraryAsync(OPTIONS);
  const asset = res.canceled ? null : res.assets[0];
  if (!asset?.base64) return null;
  // The picker re-encodes: base64 is PNG or JPEG whatever the file was, so label it by its bytes, not asset.mimeType.
  return { uri: asset.uri, data: asset.base64, mimeType: asset.base64.startsWith('iVBOR') ? 'image/png' : 'image/jpeg' };
}

/** Deletes a file if it is still there; never throws, so it is safe in cleanups. */
export function deleteFile(uri: string) {
  try {
    new File(uri).delete();
  } catch {
    // already gone
  }
}

/** Reads a file (a voice note) as base64, then deletes it so nothing is kept. */
export async function fileToBase64(uri: string): Promise<string> {
  const file = new File(uri);
  try {
    return await file.base64();
  } finally {
    deleteFile(uri);
  }
}
