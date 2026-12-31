import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { useTheme } from '../context/ThemeContext';

type Props = { forma?: 'lista' | 'formulario'; style?: StyleProp<ViewStyle> };

/** Silueta de lo que está por aparecer. Late suave; con "Reducir movimiento" se queda quieta. */
export default function Esqueleto({ forma = 'lista', style }: Props) {
  const p = useTheme();
  const [pulso] = useState(() => new Animated.Value(1));

  useEffect(() => {
    let vivo = true;
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulso, { toValue: 0.45, duration: 700, useNativeDriver: true }),
        Animated.timing(pulso, { toValue: 1, duration: 700, useNativeDriver: true }),
      ])
    );
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reducir) => {
        if (vivo && !reducir) anim.start();
      })
      .catch(() => {});
    return () => {
      vivo = false;
      anim.stop();
    };
  }, [pulso]);

  const barra = (width: ViewStyle['width'], height = 12) => <View style={{ width, height, borderRadius: 6, backgroundColor: p.divider }} />;

  return (
    <Animated.View accessible accessibilityRole="progressbar" accessibilityLabel="Cargando" style={[styles.wrap, { opacity: pulso }, style]}>
      {Array.from({ length: 5 }, (_, i) =>
        forma === 'lista' ? (
          <View key={i} style={[styles.card, { backgroundColor: p.card, borderColor: p.cardBorder }]}>
            {barra('45%', 16)}
            {barra('80%')}
            {barra('60%')}
          </View>
        ) : (
          <View key={i} style={styles.campo}>
            {barra('30%')}
            <View style={[styles.input, { backgroundColor: p.cardStrong }]} />
          </View>
        )
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 16, gap: 12 },
  card: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 12 },
  campo: { gap: 8 },
  input: { height: 48, borderRadius: 12 },
});
