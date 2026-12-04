import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import Ionicons from './Ionicons';
import { navigationRef } from '../utils/notificationNavigation';

/**
 * Boton de "Inicio" del encabezado de cada pantalla: va arriba a la derecha, del mismo tamano y estilo que el
 * boton de volver, asi el titulo sigue centrado. Un toque regresa al menu de tarjetas desde donde estes.
 */
export default function BrandMark() {
  const p = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Ir al inicio"
      hitSlop={8}
      onPress={() => {
        if (navigationRef.isReady()) navigationRef.navigate('Home' as never);
      }}
      style={({ pressed }) => [styles.box, { backgroundColor: p.card, borderColor: p.cardBorder }, pressed && { opacity: 0.6 }]}
    >
      <Ionicons name="home-outline" size={19} color={p.accent} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { width: 40, height: 40, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
