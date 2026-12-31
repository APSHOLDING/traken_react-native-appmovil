import React from 'react';
import { StyleProp, StyleSheet, ViewStyle } from 'react-native';
import Ionicons from './Ionicons';
import Pressable from './Pressable';
import { useTheme } from '../context/ThemeContext';

type Props = {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  /** Lo que dice el lector de pantalla. */
  label: string;
  onPress: () => void;
  size?: number;
  color?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Botón de solo ícono. El área táctil llega a 48 aunque se vea más chico. */
export default function IconButton({ icon, label, onPress, size = 36, color, disabled = false, style }: Props) {
  const p = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={Math.max(0, Math.ceil((48 - size) / 2))}
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.boton,
        { width: size, height: size, backgroundColor: p.cardStrong, opacity: disabled ? 0.35 : pressed ? 0.7 : 1 },
        style,
      ]}
    >
      {/* El `style` evita el recuadro de color que Ionicons pone a los íconos grandes. */}
      <Ionicons name={icon} size={18} color={color ?? p.text} style={styles.icono} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  boton: { borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  icono: { flexShrink: 0 },
});
