import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Pressable from './Pressable';
import BottomSheet from './BottomSheet';
import Button from './Button';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '../components/Ionicons';
import { useTheme, useThemedStyles } from '../context/ThemeContext';
import type { ThemeTokens } from '../theme/themes';

export type CustomizeItem = {
  key: string;
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  gradient: readonly [string, string];
};

type Props = {
  visible: boolean;
  /** Todos los modulos en el orden actual (incluidos los ocultos). */
  items: CustomizeItem[];
  hidden: string[];
  view: 'cards' | 'icons';
  onViewChange: (v: 'cards' | 'icons') => void;
  onMove: (key: string, dir: -1 | 1) => void;
  onToggle: (key: string) => void;
  onReset: () => void;
  onClose: () => void;
};

/**
 * "Personalizar menu": cada persona acomoda su inicio -- sube/baja lo que mas usa y oculta lo que no.
 * Se guarda en el telefono (por usuario). Sin librerias nuevas: flechas y un ojo, facil de usar con una mano.
 */
export default function HomeCustomizeModal({ visible, items, hidden, view, onViewChange, onMove, onToggle, onReset, onClose }: Props) {
  const p = useTheme();
  const styles = useThemedStyles(makeStyles);
  const shown = items.length - hidden.length;
  return (
    <BottomSheet visible={visible} onClose={onClose} title="Personalizar menú" scroll={false}>
          <View style={styles.seg}>
            {([['cards', 'Tarjetas', 'albums-outline'], ['icons', 'Iconos', 'apps-outline']] as const).map(([k, l, ic]) => (
              <Pressable accessibilityState={{ selected: view === k }} key={k} style={[styles.segBtn, view === k && styles.segBtnOn]} onPress={() => onViewChange(k)}>
                <Ionicons name={ic} size={15} color={view === k ? '#fff' : p.text} />
                <Text style={[styles.segText, view === k && styles.segTextOn]}>{l}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.hint}>
            Pon arriba lo que más usas con las flechas y oculta con el ojo lo que no necesites. Tu menú se guarda en este teléfono.
          </Text>

          <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
            {items.map((it, i) => {
              const off = hidden.indexOf(it.key) >= 0;
              return (
                <View key={it.key} style={[styles.row, off && styles.rowOff]}>
                  <LinearGradient colors={it.gradient} style={styles.icon}>
                    <Ionicons name={it.icon} size={18} color="#fff" />
                  </LinearGradient>
                  <Text style={[styles.label, off && styles.labelOff]} numberOfLines={1}>
                    {it.label}
                  </Text>
                  <Pressable accessibilityLabel={`Subir ${it.label}`} style={[styles.btn, i === 0 && styles.btnDis]} disabled={i === 0} onPress={() => onMove(it.key, -1)} hitSlop={6}>
                    <Ionicons name="chevron-up" size={18} color={p.text} />
                  </Pressable>
                  <Pressable accessibilityLabel={`Bajar ${it.label}`}
                    style={[styles.btn, i === items.length - 1 && styles.btnDis]}
                    disabled={i === items.length - 1}
                    onPress={() => onMove(it.key, 1)}
                    hitSlop={6}
                  >
                    <Ionicons name="chevron-down" size={18} color={p.text} />
                  </Pressable>
                  <Pressable accessibilityLabel={`Mostrar ${it.label}`} accessibilityRole="switch" accessibilityState={{ checked: !off }} style={styles.btn} onPress={() => onToggle(it.key)} hitSlop={6}>
                    <Ionicons name={off ? 'eye-off-outline' : 'eye-outline'} size={19} color={off ? p.textFaint : p.accentText} />
                  </Pressable>
                </View>
              );
            })}
          </ScrollView>

          <View style={styles.footer}>
            <Text style={styles.count}>
              {shown} visible{shown === 1 ? '' : 's'}
              {hidden.length ? ` · ${hidden.length} oculto${hidden.length === 1 ? '' : 's'}` : ''}
            </Text>
            <Pressable onPress={onReset} hitSlop={8}>
              <Text style={styles.reset}>Restablecer</Text>
            </Pressable>
            <Button title="Listo" chico onPress={onClose} />
          </View>
    </BottomSheet>
  );
}

const makeStyles = (p: ThemeTokens) => StyleSheet.create({
  seg: { flexDirection: 'row', backgroundColor: p.cardStrong, borderRadius: 14, padding: 3, marginTop: 12 },
  segBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 9, borderRadius: 11 },
  segBtnOn: { backgroundColor: p.accentDark },
  segText: { color: p.text, fontWeight: '800', fontSize: 12.5 },
  segTextOn: { color: '#fff' },
  hint: { color: p.textMuted, fontSize: 12.5, lineHeight: 18, marginTop: 6, marginBottom: 10 },
  list: { flexGrow: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: p.divider },
  rowOff: { opacity: 0.55 },
  icon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  label: { flex: 1, color: p.text, fontSize: 14, fontWeight: '700' },
  labelOff: { textDecorationLine: 'line-through', color: p.textMuted },
  btn: { width: 34, height: 34, borderRadius: 17, backgroundColor: p.cardStrong, alignItems: 'center', justifyContent: 'center' },
  btnDis: { opacity: 0.3 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingTop: 12 },
  count: { flex: 1, color: p.textMuted, fontSize: 12 },
  reset: { color: p.accentText, fontWeight: '800', fontSize: 13 },
});
