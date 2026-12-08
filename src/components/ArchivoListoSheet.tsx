import React from 'react';
import { Alert, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import type { File } from 'expo-file-system';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from './Ionicons';
import { useTheme, useThemedStyles } from '../context/ThemeContext';
import type { ThemeTokens } from '../theme/themes';
import { abrirArchivo, compartirArchivo, TipoArchivo } from '../utils/descargas';

export type ArchivoListo = { file: File; fileName: string; tipo: TipoArchivo; titulo: string; subtitulo?: string };

const ICONO: Record<TipoArchivo, { name: React.ComponentProps<typeof Ionicons>['name']; color: string; visor: string }> = {
  xlsx: { name: 'document-text', color: '#16a34a', visor: 'Excel, Sheets o el visor del teléfono' },
  pdf: { name: 'document', color: '#dc2626', visor: 'el visor de PDF del teléfono' },
  png: { name: 'image', color: '#2563eb', visor: 'la galería o el visor de imágenes' },
};

/** Hoja "archivo listo" para TODAS las descargas: Abrir directo o Compartir el archivo (WhatsApp, correo, Drive...). */
export default function ArchivoListoSheet({ archivo, onClose }: { archivo: ArchivoListo | null; onClose: () => void }) {
  const p = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const ic = ICONO[archivo?.tipo ?? 'pdf'];

  const run = (fn: (f: File, t: TipoArchivo, titulo: string) => Promise<boolean>) => async () => {
    if (!archivo) return;
    const a = archivo;
    onClose();
    try {
      if (!(await fn(a.file, a.tipo, a.titulo))) Alert.alert('No disponible', 'Este dispositivo no permite abrir ni compartir el archivo.');
    } catch {}
  };

  return (
    <Modal visible={!!archivo} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + 18 }]} onPress={() => {}}>
          <View style={styles.grab} />
          <View style={styles.head}>
            <View style={[styles.fileIcon, { backgroundColor: ic.color + '1f' }]}>
              <Ionicons name={ic.name} size={26} color={ic.color} />
              <View style={[styles.fileBadge, { backgroundColor: ic.color }]}>
                <Ionicons name="checkmark" size={11} color="#fff" />
              </View>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{archivo?.titulo ?? ''} listo</Text>
              {archivo?.subtitulo ? <Text style={styles.sub} numberOfLines={1}>{archivo.subtitulo}</Text> : null}
            </View>
            <Pressable onPress={onClose} hitSlop={12} style={styles.close}>
              <Ionicons name="close" size={20} color={p.textMuted} />
            </Pressable>
          </View>
          <View style={styles.fileRow}>
            <Ionicons name="attach-outline" size={14} color={p.textMuted} />
            <Text style={styles.fileName} numberOfLines={1}>{archivo?.fileName}</Text>
          </View>

          <Pressable style={({ pressed }) => [styles.optPrimary, { backgroundColor: ic.color }, pressed && styles.pressed]} onPress={run(abrirArchivo)}>
            <Ionicons name="open-outline" size={20} color="#fff" />
            <View style={{ flex: 1 }}>
              <Text style={styles.optPrimaryText}>Abrir</Text>
              <Text style={styles.optPrimaryHint}>Verlo en {ic.visor}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.8)" />
          </Pressable>
          <Pressable style={({ pressed }) => [styles.optSecondary, pressed && styles.pressed]} onPress={run(compartirArchivo)}>
            <Ionicons name="share-social-outline" size={20} color={p.accentText} />
            <View style={{ flex: 1 }}>
              <Text style={styles.optSecondaryText}>Compartir archivo</Text>
              <Text style={styles.optSecondaryHint}>WhatsApp, correo, Drive o guardar en el teléfono</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={p.textMuted} />
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const makeStyles = (p: ThemeTokens) =>
  StyleSheet.create({
    overlay: { flex: 1, backgroundColor: p.overlay, justifyContent: 'flex-end' },
    sheet: { backgroundColor: p.modalBg, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 18, paddingTop: 10, gap: 10 },
    grab: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: p.divider, marginBottom: 6 },
    head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    fileIcon: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    fileBadge: {
      position: 'absolute', right: -3, bottom: -3, width: 18, height: 18, borderRadius: 9,
      borderWidth: 2, borderColor: p.modalBg, alignItems: 'center', justifyContent: 'center',
    },
    title: { color: p.text, fontSize: 17, fontWeight: '800' },
    sub: { color: p.textMuted, fontSize: 12.5, marginTop: 2 },
    close: { width: 34, height: 34, borderRadius: 17, backgroundColor: p.cardStrong, alignItems: 'center', justifyContent: 'center' },
    fileRow: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: p.inputBg, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, marginBottom: 4 },
    fileName: { color: p.textMuted, fontSize: 12, flex: 1 },
    optPrimary: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 16 },
    optPrimaryText: { color: '#fff', fontSize: 15, fontWeight: '800' },
    optPrimaryHint: { color: 'rgba(255,255,255,0.85)', fontSize: 11.5, marginTop: 1 },
    optSecondary: {
      flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: p.accentSoft, borderWidth: 1,
      borderColor: p.accentBorder, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 16,
    },
    optSecondaryText: { color: p.accentText, fontSize: 15, fontWeight: '800' },
    optSecondaryHint: { color: p.textMuted, fontSize: 11.5, marginTop: 1 },
    pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  });
