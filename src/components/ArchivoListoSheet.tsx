import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Pressable from './Pressable';
import BottomSheet from './BottomSheet';
import Alert from '../utils/alert';
import type { File } from 'expo-file-system';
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
    <BottomSheet visible={!!archivo} onClose={onClose} title={`${archivo?.titulo ?? ''} listo`} subtitle={archivo?.subtitulo}>
          <View style={styles.fileRow}>
            <Ionicons name={ic.name} size={18} color={ic.color} />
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
    </BottomSheet>
  );
}

const makeStyles = (p: ThemeTokens) =>
  StyleSheet.create({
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
