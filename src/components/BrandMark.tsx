import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Pressable from './Pressable';
import { useTheme } from '../context/ThemeContext';
import Ionicons from './Ionicons';
import { navigationRef } from '../utils/notificationNavigation';

/**
 * Emblema de Traken (el pulpo) en el encabezado de cada pantalla, convertido en boton de "Inicio": lleva una
 * casita chica en la esquina. Un toque regresa al menu de tarjetas. Mismo tamano que el boton de volver, asi
 * el titulo sigue centrado. El emblema va sobre fondo blanco para que se lea bien en cualquier estilo.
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
      style={({ pressed }) => [styles.box, { borderColor: p.cardBorder }, pressed && { opacity: 0.6 }]}
    >
      <Image source={require('../../assets/logo-mark.png')} style={styles.img} resizeMode="contain" />
      <View style={[styles.badge, { backgroundColor: p.accentDark }]}>
        <Ionicons name="home" size={9} color="#ffffff" />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { width: 40, height: 40, borderRadius: 12, borderWidth: 1, backgroundColor: '#ffffff', alignItems: 'center', justifyContent: 'center' },
  img: { width: 28, height: 28 },
  badge: { position: 'absolute', right: -4, bottom: -4, width: 17, height: 17, borderRadius: 9, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#ffffff' },
});
