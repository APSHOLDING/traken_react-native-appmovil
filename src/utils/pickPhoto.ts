import { Platform } from 'react-native';
import Alert from './alert';
import * as ImagePicker from 'expo-image-picker';
import { resizeForUpload } from './imageResize';

// Recorte antes de subir. Solo Android: en iOS el recorte del sistema es siempre cuadrado y cortaría el documento.
const RECORTE = { allowsEditing: Platform.OS === 'android' };

/** Toma una foto con la cámara o la elige de la galería, ya reducida para subir. */
export async function pickVoucherPhoto(source: 'camera' | 'library'): Promise<string | null> {
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permiso necesario', 'Activa el permiso de cámara para tomar la foto.');
      return null;
    }
    const res = await ImagePicker.launchCameraAsync({ quality: 0.8, ...RECORTE });
    if (res.canceled) return null;
    const a = res.assets[0];
    return resizeForUpload(a.uri, a.width, a.height);
  }
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    Alert.alert('Permiso necesario', 'Activa el permiso de galería para elegir la foto.');
    return null;
  }
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8, ...RECORTE });
  if (res.canceled) return null;
  const a = res.assets[0];
  return resizeForUpload(a.uri, a.width, a.height);
}
