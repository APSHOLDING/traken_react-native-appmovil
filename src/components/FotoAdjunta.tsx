import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Pressable from './Pressable';
import Ionicons from './Ionicons';
import { useTheme, useThemedStyles } from '../context/ThemeContext';
import type { ThemeTokens } from '../theme/themes';

/** Foto de soporte escaneada que se subira al guardar al pasajero. */
export default function FotoAdjunta({ uri, onRemove }: { uri: string; onRemove: () => void }) {
  const p = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.box}>
      <Image source={{ uri }} style={styles.thumb} resizeMode="cover" />
      <View style={{ flex: 1 }}>
        <Text accessibilityRole="header" style={styles.title}>Foto del soporte lista</Text>
        <Text style={styles.sub}>Se adjunta al pasajero al guardar.</Text>
      </View>
      <Pressable accessibilityLabel="Cerrar" onPress={onRemove} hitSlop={10} style={styles.remove}>
        <Ionicons name="close" size={16} color={p.textMuted} />
      </Pressable>
    </View>
  );
}

const makeStyles = (p: ThemeTokens) =>
  StyleSheet.create({
    box: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: p.okSoft,
      borderWidth: 1,
      borderColor: p.okBorder,
      borderRadius: 12,
      padding: 8,
      marginTop: 6,
    },
    thumb: { width: 44, height: 44, borderRadius: 8, backgroundColor: p.cardStrong },
    title: { color: p.okText, fontSize: 12.5, fontWeight: '800' },
    sub: { color: p.textMuted, fontSize: 11, marginTop: 1 },
    remove: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: p.card },
  });
