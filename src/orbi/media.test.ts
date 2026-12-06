import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

import { fileToBase64, pickPhoto } from './media';

jest.mock('expo-image-picker');
jest.mock('expo-file-system', () => ({ File: jest.fn() }));

const picker = jest.mocked(ImagePicker);
const granted = { granted: true } as ImagePicker.CameraPermissionResponse;

beforeEach(() => {
  jest.resetAllMocks();
  picker.requestCameraPermissionsAsync.mockResolvedValue(granted);
});

describe('pickPhoto', () => {
  it('returns null when the picker is cancelled', async () => {
    picker.launchImageLibraryAsync.mockResolvedValue({ canceled: true, assets: null });
    expect(await pickPhoto('library')).toBeNull();
  });
  it('returns denied when camera permission is refused', async () => {
    picker.requestCameraPermissionsAsync.mockResolvedValue({ granted: false } as ImagePicker.CameraPermissionResponse);
    expect(await pickPhoto('camera')).toBe('denied');
    expect(picker.launchCameraAsync).not.toHaveBeenCalled();
  });
  it('returns the photo as base64 with its type', async () => {
    picker.launchCameraAsync.mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///a.jpg', base64: 'QUJD', mimeType: undefined, width: 1, height: 1 }] });
    expect(await pickPhoto('camera')).toEqual({ uri: 'file:///a.jpg', data: 'QUJD', mimeType: 'image/jpeg' });
  });
  it('labels the photo by its bytes, not the file type', async () => {
    picker.launchImageLibraryAsync.mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///s.png', base64: 'iVBORw0KGgo', mimeType: 'image/heic', width: 1, height: 1 }] });
    expect(await pickPhoto('library')).toMatchObject({ mimeType: 'image/png' });
    picker.launchImageLibraryAsync.mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///s.gif', base64: '/9j/4AAQ', mimeType: 'image/gif', width: 1, height: 1 }] });
    expect(await pickPhoto('library')).toMatchObject({ mimeType: 'image/jpeg' });
  });
  it('asks the picker for compressed base64 images', async () => {
    picker.launchImageLibraryAsync.mockResolvedValue({ canceled: true, assets: null });
    await pickPhoto('library');
    expect(picker.launchImageLibraryAsync).toHaveBeenCalledWith(expect.objectContaining({ base64: true, quality: 0.5, mediaTypes: ['images'] }));
  });
});

describe('fileToBase64', () => {
  it('reads a recording as base64 and deletes it', async () => {
    const del = jest.fn();
    jest.mocked(File).mockImplementation(() => ({ base64: async () => 'QUJD', delete: del }) as unknown as File);
    expect(await fileToBase64('file:///rec.m4a')).toBe('QUJD');
    expect(File).toHaveBeenCalledWith('file:///rec.m4a');
    expect(del).toHaveBeenCalledTimes(1);
  });
});
