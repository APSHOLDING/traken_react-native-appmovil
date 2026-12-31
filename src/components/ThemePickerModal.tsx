import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Pressable from './Pressable';
import BottomSheet from './BottomSheet';
import Button from './Button';
import * as Updates from 'expo-updates';
import Constants from 'expo-constants';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '../components/Ionicons';
import { useTheme, useThemedStyles } from '../context/ThemeContext';
import { ACCENT_IDS, ACCENTS, buildTheme, MODE_IDS, MODE_LABELS, ThemeTokens } from '../theme/themes';

type Props = { visible: boolean; onClose: () => void };

/**
 * Hoja para personalizar la app: estilo (claro / como la web / oscuro) y color.
 * El cambio se ve al instante y se guarda solo en el telefono.
 */
type UpdState = 'idle' | 'checking' | 'downloading' | 'none' | 'error';

export default function ThemePickerModal({ visible, onClose }: Props) {
  const t = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [upd, setUpd] = useState<UpdState>('idle');

  // Version que corre este celular (solo existe en la app instalada, no en la vista web).
  const canUpdate = Updates.isEnabled;
  const version = Constants.expoConfig?.version ?? '';
  const updId = Updates.updateId ? Updates.updateId.slice(0, 8) : 'base';
  const updDate = Updates.createdAt
    ? Updates.createdAt.toLocaleString('es-MX', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
    : null;

  // Busca, descarga y aplica al instante (no espera a que la app se vuelva a abrir).
  const buscarActualizacion = async () => {
    if (!canUpdate || upd === 'checking' || upd === 'downloading') return;
    setUpd('checking');
    try {
      const check = await Updates.checkForUpdateAsync();
      if (!check.isAvailable) {
        setUpd('none');
        return;
      }
      setUpd('downloading');
      await Updates.fetchUpdateAsync();
      await Updates.reloadAsync();
    } catch (e) {
      setUpd('error');
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Personalizar">
          <Text style={styles.section} accessibilityRole="header">ESTILO</Text>
          <View style={styles.modeRow}>
            {MODE_IDS.map((m) => {
              const preview = buildTheme(m, t.accentId);
              const selected = t.mode === m;
              return (
                <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected }} key={m} style={styles.modeCol} onPress={() => t.setMode(m)}>
                  <LinearGradient
                    colors={preview.bg}
                    style={[styles.modePreview, selected && { borderColor: t.accent, borderWidth: 2.5 }]}
                  >
                    {preview.headerAsCard && (
                      <LinearGradient colors={[preview.accent, preview.accentDark]} style={styles.miniHeader} />
                    )}
                    <View style={styles.miniGrid}>
                      {[0, 1, 2, 3].map((i) => (
                        <View
                          key={i}
                          style={[styles.miniCard, { backgroundColor: preview.surface, borderColor: preview.surfaceBorder }]}
                        />
                      ))}
                    </View>
                    {selected && (
                      <View style={[styles.check, { backgroundColor: t.accentDark }]}>
                        <Ionicons name="checkmark" size={12} color="#fff" />
                      </View>
                    )}
                  </LinearGradient>
                  <Text style={[styles.modeLabel, selected && { color: t.text, fontWeight: '800' }]}>
                    {MODE_LABELS[m].label}
                  </Text>
                  <Text style={styles.modeHint} numberOfLines={2}>
                    {MODE_LABELS[m].hint}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.section} accessibilityRole="header">COLOR</Text>
          <View style={styles.accentRow}>
            {ACCENT_IDS.map((id) => {
              const selected = t.accentId === id;
              return (
                <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected }} key={id} style={styles.accentCol} onPress={() => t.setAccent(id)} hitSlop={4}>
                  <LinearGradient
                    colors={[ACCENTS[id].main, ACCENTS[id].dark]}
                    style={[styles.dot, selected && styles.dotSelected]}
                  >
                    {selected && <Ionicons name="checkmark" size={18} color="#fff" />}
                  </LinearGradient>
                  <Text style={[styles.dotLabel, selected && { color: t.text, fontWeight: '800' }]} numberOfLines={1}>
                    {ACCENTS[id].label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {canUpdate && (
            <>
              <Text style={styles.section} accessibilityRole="header">ACTUALIZACIONES</Text>
              <View style={styles.updBox}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.updTitle}>Versión {version}</Text>
                  <Text style={styles.updSub}>
                    {updDate ? `Actualización ${updId} · ${updDate}` : 'Versión base (sin actualizaciones descargadas)'}
                  </Text>
                  {upd === 'none' && <Text style={styles.updOk} accessibilityLiveRegion="polite">✓ Ya tienes lo más reciente</Text>}
                  {upd === 'error' && <Text style={styles.updErr} accessibilityLiveRegion="polite">No se pudo revisar. Revisa tu internet.</Text>}
                </View>
                <Button title="Buscar ahora" chico onPress={buscarActualizacion} loading={upd === 'checking' || upd === 'downloading'} />
              </View>
            </>
          )}
    </BottomSheet>
  );
}

const makeStyles = (p: ThemeTokens) => StyleSheet.create({
  section: { color: p.textFaint, fontSize: 11, fontWeight: '800', letterSpacing: 1.2, marginTop: 18, marginBottom: 10 },
  modeRow: { flexDirection: 'row', gap: 10 },
  modeCol: { flex: 1 },
  modePreview: {
    height: 92,
    borderRadius: 14,
    padding: 8,
    borderWidth: 1,
    borderColor: p.divider,
    overflow: 'hidden',
  },
  miniHeader: { height: 20, borderRadius: 7, marginBottom: 6 },
  miniGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, flex: 1 },
  miniCard: { width: '47%', flexGrow: 1, borderRadius: 6, borderWidth: 1 },
  check: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeLabel: { color: p.textMuted, fontSize: 12.5, fontWeight: '700', marginTop: 8, textAlign: 'center' },
  modeHint: { color: p.textFaint, fontSize: 10.5, textAlign: 'center', marginTop: 1 },
  accentRow: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 },
  accentCol: { width: '25%', alignItems: 'center' },
  dot: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  dotSelected: { borderWidth: 3, borderColor: '#ffffff', shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 6, elevation: 5 },
  updBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: p.cardStrong,
    borderRadius: 14,
    padding: 12,
  },
  updTitle: { color: p.text, fontSize: 13.5, fontWeight: '800' },
  updSub: { color: p.textMuted, fontSize: 11.5, marginTop: 2 },
  updOk: { color: p.okText, fontSize: 11.5, fontWeight: '700', marginTop: 4 },
  updErr: { color: p.dangerText, fontSize: 11.5, fontWeight: '700', marginTop: 4 },
  dotLabel: { color: p.textMuted, fontSize: 11, marginTop: 5, fontWeight: '600' },
});
