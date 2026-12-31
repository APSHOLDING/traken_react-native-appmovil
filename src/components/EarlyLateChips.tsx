import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Pressable from './Pressable';
import { useTheme } from '../context/ThemeContext';
import Ionicons from './Ionicons';

type Props = {
  early: boolean;
  late: boolean;
  onChange: (patch: { early?: boolean; late?: boolean }) => void;
};

/** Dos interruptores chicos por hotel de la O.S.: Early check-in y Late check-out (opcionales). */
export default function EarlyLateChips({ early, late, onChange }: Props) {
  const p = useTheme();
  const chip = (on: boolean, label: string, icon: React.ComponentProps<typeof Ionicons>['name'], toggle: () => void) => (
    <Pressable
      onPress={toggle}
      hitSlop={6}
      style={[styles.chip, { borderColor: on ? p.accent : p.cardBorder, backgroundColor: on ? p.accent : 'transparent' }]}
    >
      <Ionicons name={on ? 'checkmark-circle' : icon} size={15} color={on ? p.onAccent : p.accentText} />
      <Text style={[styles.text, { color: on ? p.onAccent : p.text }]}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={styles.row}>
      {chip(early, 'Early check-in', 'sunny-outline', () => onChange({ early: !early }))}
      {chip(late, 'Late check-out', 'moon-outline', () => onChange({ late: !late }))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1.5, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 7 },
  text: { fontSize: 12.5, fontWeight: '800' },
});
