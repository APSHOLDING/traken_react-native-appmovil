import React from 'react';
import { ActivityIndicator, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Ionicons from './Ionicons';
import Pressable from './Pressable';
import { useTheme } from '../context/ThemeContext';
import { radii } from '../theme/colors';

export type ButtonVariant = 'primary' | 'outline' | 'neutral' | 'danger' | 'dangerSolid';

type Props = {
  title: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  loading?: boolean;
  disabled?: boolean;
  /** Reparte el ancho por igual con los demás botones de su fila. */
  enFila?: boolean;
  /** 44 de alto: junto a un título o dentro de una lista. */
  chico?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * El botón con texto de la app. El color dice qué papel tiene:
 *  - primary: la acción principal, una por pantalla u hoja.
 *  - outline: acción secundaria. neutral: cancelar o cerrar.
 *  - danger: abre algo destructivo. dangerSolid: lo confirma.
 */
export default function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  enFila,
  chico,
  accessibilityLabel = title,
  accessibilityHint,
  style,
}: Props) {
  const p = useTheme();
  const { bg, texto } = {
    primary: { bg: p.accentDark, texto: p.onAccent },
    outline: { bg: p.accentSoft, texto: p.accentText },
    neutral: { bg: p.cardStrong, texto: p.text },
    danger: { bg: p.dangerSoft, texto: p.dangerText },
    dangerSolid: { bg: p.danger, texto: p.onAccent },
  }[variant];
  const inactivo = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactivo}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactivo, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor: bg, minHeight: chico ? 44 : 52, opacity: disabled ? 0.5 : pressed ? 0.8 : 1 },
        enFila && styles.enFila,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={texto} />
      ) : (
        <View style={styles.contenido}>
          {icon ? <Ionicons name={icon} size={chico ? 16 : 18} color={texto} style={styles.icono} /> : null}
          <Text style={[styles.texto, chico && styles.textoChico, { color: texto }]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', borderRadius: radii.button, paddingHorizontal: 16, paddingVertical: 8 },
  enFila: { flex: 1, paddingHorizontal: 12 },
  contenido: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  icono: { flexShrink: 0 },
  texto: { flexShrink: 1, fontSize: 15, fontWeight: '800', textAlign: 'center' },
  textoChico: { fontSize: 13.5 },
});
