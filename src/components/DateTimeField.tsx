import React, { useState } from 'react';
import { Modal, Platform, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import Ionicons from './Ionicons';
import { radii } from '../theme/colors';
import { useTheme, useThemedStyles } from '../context/ThemeContext';
import type { ThemeTokens } from '../theme/themes';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const pad = (n: number) => String(n).padStart(2, '0');

function parseValue(mode: 'date' | 'time', v: string): Date {
  const d = new Date();
  if (mode === 'date') {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || '');
    if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return d;
  }
  const m = /^(\d{1,2}):(\d{2})/.exec(v || '');
  d.setHours(m ? Number(m[1]) : d.getHours(), m ? Number(m[2]) : d.getMinutes(), 0, 0);
  return d;
}

function display(mode: 'date' | 'time', v: string): string {
  if (mode === 'date') {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v || '');
    return m ? `${m[3]} ${MESES[Number(m[2]) - 1]} ${m[1]}` : '';
  }
  const m = /^(\d{1,2}):(\d{2})/.exec(v || '');
  return m ? `${pad(Number(m[1]))}:${m[2]}` : '';
}

/**
 * Campo de fecha (AAAA-MM-DD) u hora (HH:MM) con el selector nativo del sistema, en vez de escribirlo a mano.
 * Android: dialogo nativo (se cierra solo). iOS: rueda en una hoja con "Listo".
 */
export default function DateTimeField({
  mode,
  value,
  onChange,
  placeholder,
  style,
}: {
  mode: 'date' | 'time';
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const p = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [open, setOpen] = useState(false);

  const handle = (event: DateTimePickerEvent, d?: Date) => {
    if (Platform.OS === 'android') setOpen(false);
    if (event.type === 'dismissed' || !d) return;
    onChange(mode === 'date' ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : `${pad(d.getHours())}:${pad(d.getMinutes())}`);
  };

  const shown = display(mode, value);
  return (
    <>
      <Pressable style={[styles.field, style]} onPress={() => setOpen(true)}>
        <Ionicons name={mode === 'date' ? 'calendar-outline' : 'time-outline'} size={16} color={p.accentText} />
        <Text style={[styles.text, !shown && { color: p.placeholder, fontWeight: '400' }]} numberOfLines={1}>
          {shown || placeholder || (mode === 'date' ? 'Elegir fecha' : 'Elegir hora')}
        </Text>
      </Pressable>
      {open && Platform.OS === 'android' && (
        <DateTimePicker value={parseValue(mode, value)} mode={mode} is24Hour display="default" onChange={handle} />
      )}
      {Platform.OS === 'ios' && (
        <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
          <View style={styles.overlay}>
            <View style={styles.sheet}>
              <Pressable style={styles.done} onPress={() => setOpen(false)}>
                <Text style={styles.doneText}>Listo</Text>
              </Pressable>
              <DateTimePicker value={parseValue(mode, value)} mode={mode} is24Hour display="spinner" onChange={handle} />
            </View>
          </View>
        </Modal>
      )}
    </>
  );
}

const makeStyles = (p: ThemeTokens) =>
  StyleSheet.create({
    field: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: p.inputBg,
      borderRadius: radii.input,
      paddingHorizontal: 14,
      borderWidth: 1,
      borderColor: p.isDark ? 'transparent' : p.inputBorder,
      height: 46,
    },
    text: { color: p.text, fontSize: 14, fontWeight: '700', flexShrink: 1 },
    overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: p.overlay },
    sheet: { backgroundColor: '#fff', borderTopLeftRadius: 18, borderTopRightRadius: 18, paddingBottom: 20 },
    done: { alignItems: 'flex-end', paddingHorizontal: 18, paddingVertical: 12 },
    doneText: { color: p.accentText, fontWeight: '800', fontSize: 15 },
  });
