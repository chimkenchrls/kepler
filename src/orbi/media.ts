import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

const OPTIONS: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.5, base64: true };

/** Takes or picks one photo as base64. `null` = cancelled. The gallery needs no permission (per the v58 docs); the camera does. */
export async function pickPhoto(source: 'camera' | 'library'): Promise<{ uri: string; data: string; mimeType: string } | 'denied' | null> {
  if (source === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return 'denied';
  const res = source === 'camera' ? await ImagePicker.launchCameraAsync(OPTIONS) : await ImagePicker.launchImageLibraryAsync(OPTIONS);
  const asset = res.canceled ? null : res.assets[0];
  if (!asset?.base64) return null;
  return { uri: asset.uri, data: asset.base64, mimeType: asset.mimeType ?? 'image/jpeg' };
}

/** Reads a file (a voice note) as base64, then deletes it so nothing is kept. */
export async function fileToBase64(uri: string): Promise<string> {
  const file = new File(uri);
  try {
    return await file.base64();
  } finally {
    file.delete();
  }
}
