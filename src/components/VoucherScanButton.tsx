import React, { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import Ionicons from '../components/Ionicons';
import { useTheme, useThemedStyles } from '../context/ThemeContext';
import type { ThemeTokens } from '../theme/themes';
import { radii } from '../theme/colors';
import { logVoucherScan } from '../api/client';
import { iniciarEscaneoVoucher, escanearConOcrLocal, ScanStage } from '../utils/voucherScan';
import { resizeForUpload } from '../utils/imageResize';

type Props = {
  idOrder?: number;
  idAirport?: number;
  onNameDetected: (name: string) => void;
  /** La foto escaneada, para subirla como soporte cuando exista el pasajero. */
  onPhoto?: (uri: string) => void;
};

/**
 * Escaneo para cuando el pasajero AUN NO EXISTE (Agregar Pax, Captura rapida): autocompleta el nombre y
 * entrega la foto por `onPhoto`, que la pantalla sube como soporte en cuanto el servidor crea al pasajero.
 */
export default function VoucherScanButton({ idOrder, idAirport, onNameDetected, onPhoto }: Props) {
  const p = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [scanning, setScanning] = useState(false);
  const [message, setMessage] = useState('');
  const [showOcrOption, setShowOcrOption] = useState(false);
  const [showGuess, setShowGuess] = useState(false);
  const [guess, setGuess] = useState('');
  const [pendingUri, setPendingUri] = useState<string | null>(null);
  const cancelRef = React.useRef<(() => void) | null>(null);

  const pick = async (source: 'camera' | 'library'): Promise<string | null> => {
    if (source === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permiso necesario', 'Activa el permiso de cámara.');
        return null;
      }
      const res = await ImagePicker.launchCameraAsync({ quality: 0.8 });
      if (res.canceled) return null;
      const a = res.assets[0];
      return resizeForUpload(a.uri, a.width, a.height);
    }
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permiso necesario', 'Activa el permiso de galería.');
      return null;
    }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (res.canceled) return null;
    const a = res.assets[0];
    return resizeForUpload(a.uri, a.width, a.height);
  };

  const handleStage = (stage: ScanStage) => {
    if (stage.kind === 'ai-loading') setMessage(stage.message);
    else if (stage.kind === 'ai-slow') {
      setMessage(stage.message);
      setShowOcrOption(true);
    } else if (stage.kind === 'done') {
      setScanning(false);
      setShowOcrOption(false);
      setMessage(stage.message);
      setGuess(stage.nombre);
      setShowGuess(true);
    }
  };

  const empezar = async (source: 'camera' | 'library') => {
    const uri = await pick(source);
    if (!uri) return;
    onPhoto?.(uri);
    setPendingUri(uri);
    setScanning(true);
    setShowGuess(false);
    setShowOcrOption(false);
    cancelRef.current = iniciarEscaneoVoucher(uri, { idOrder, idAirport, onStage: handleStage });
  };

  const usarOcr = async () => {
    if (!pendingUri) return;
    if (cancelRef.current) cancelRef.current();
    setShowOcrOption(false);
    setMessage('📄 Leyendo con OCR local, un momento…');
    try {
      const { nombre } = await escanearConOcrLocal(pendingUri);
      setScanning(false);
      setGuess(nombre);
      setShowGuess(true);
      setMessage(nombre ? '📄 Texto detectado por OCR local (revísalo):' : '⚠️ No se encontró texto claro. Escríbelo aquí:');
      logVoucherScan('ocr', !!nombre, idOrder, idAirport);
    } catch (e) {
      setScanning(false);
      setShowGuess(true);
      setGuess('');
      setMessage('⚠️ El OCR local necesita una build compilada (no funciona en Expo Go). Escribe el nombre a mano:');
      logVoucherScan('ocr', false, idOrder, idAirport, 'ML Kit no disponible');
    }
  };

  const aMano = () => {
    if (cancelRef.current) cancelRef.current();
    setScanning(false);
    setShowOcrOption(false);
    setShowGuess(true);
    setGuess('');
    setMessage('Escribe el nombre que veas en la foto:');
    logVoucherScan('manual', false, idOrder, idAirport);
  };

  const usar = () => {
    if (guess.trim()) onNameDetected(guess.trim());
    setShowGuess(false);
    setPendingUri(null);
  };

  const cancelar = () => {
    if (cancelRef.current) cancelRef.current();
    setScanning(false);
    setShowGuess(false);
    setShowOcrOption(false);
    setPendingUri(null);
  };

  if (scanning || showGuess) {
    return (
      <View style={styles.scanBox}>
        <Text style={styles.scanMessage}>{message}</Text>
        {scanning && <ActivityIndicator color={p.accentText} style={{ marginTop: 8 }} />}
        {showOcrOption && (
          <View style={styles.fallbackRow}>
            <Pressable onPress={aMano}><Text style={styles.fallbackLink}>Escribir a mano</Text></Pressable>
            <Pressable onPress={usarOcr}><Text style={styles.fallbackLink}>Leer con OCR local (sin internet)</Text></Pressable>
          </View>
        )}
        {showGuess && (
          <>
            <TextInput
              value={guess}
              onChangeText={setGuess}
              placeholder="Nombre detectado (edítalo si hace falta)"
              placeholderTextColor={p.placeholder}
              style={styles.guessInput}
              autoCapitalize="characters"
            />
            <View style={styles.guessActions}>
              <Pressable style={styles.guessCancelBtn} onPress={cancelar}>
                <Text style={styles.guessCancelText}>Cancelar</Text>
              </Pressable>
              <Pressable style={styles.guessUseBtn} onPress={usar}>
                <Text style={styles.guessUseText}>Usar este nombre</Text>
              </Pressable>
            </View>
          </>
        )}
      </View>
    );
  }

  return (
    <View style={styles.row}>
      <Pressable style={styles.btn} onPress={() => empezar('camera')}>
        <Ionicons name="camera-outline" size={14} color={p.onAccent} />
        <Text style={styles.btnText}>Escanear voucher (opcional)</Text>
      </Pressable>
      <Pressable style={[styles.btn, styles.btnGhost]} onPress={() => empezar('library')}>
        <Ionicons name="images-outline" size={14} color={p.text} />
        <Text style={styles.btnGhostText}>Galería</Text>
      </Pressable>
    </View>
  );
}

const makeStyles = (p: ThemeTokens) => StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginBottom: 4 },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: p.accent, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 12 },
  btnGhost: { backgroundColor: p.cardStrong },
  btnText: { color: p.onAccent, fontWeight: '700', fontSize: 11.5 },
  btnGhostText: { color: p.text, fontWeight: '700', fontSize: 11.5 },
  scanBox: { backgroundColor: p.accentSoft, borderWidth: 1, borderColor: p.accentBorder, borderRadius: radii.input, padding: 12 },
  scanMessage: { color: p.accentText, fontSize: 12.5, lineHeight: 18 },
  fallbackRow: { flexDirection: 'row', gap: 14, marginTop: 8, flexWrap: 'wrap' },
  fallbackLink: { color: p.accentText, fontSize: 12, fontWeight: '700', textDecorationLine: 'underline' },
  guessInput: {
    marginTop: 10,
    backgroundColor: p.inputBg,
    borderWidth: 1,
    borderColor: p.inputBorder,
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 42,
    color: p.text,
    fontSize: 13.5,
  },
  guessActions: { flexDirection: 'row', gap: 8, marginTop: 8 },
  guessCancelBtn: { flex: 1, backgroundColor: p.cardStrong, borderRadius: 8, paddingVertical: 9, alignItems: 'center' },
  guessCancelText: { color: p.text, fontWeight: '700', fontSize: 12.5 },
  guessUseBtn: { flex: 1, backgroundColor: p.ok, borderRadius: 8, paddingVertical: 9, alignItems: 'center' },
  guessUseText: { color: p.onAccent, fontWeight: '700', fontSize: 12.5 },
});
