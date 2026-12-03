import React from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from './Ionicons';
import { navigationRef } from '../utils/notificationNavigation';

type Props = { route: string | undefined; accent: string };

/** Pantallas donde NO tiene caso mostrar el boton de "Inicio" (ya estas en el inicio, o no hay sesion). */
const OCULTAR = new Set(['Home', 'Login', 'QuickCapture']);

/** Boton flotante chico para volver rapido al menu de tarjetas desde cualquier pantalla. */
export default function HomeFab({ route, accent }: Props) {
  const insets = useSafeAreaInsets();
  const [kb, setKb] = React.useState(false);
  React.useEffect(() => {
    const a = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setKb(true));
    const b = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKb(false));
    return () => {
      a.remove();
      b.remove();
    };
  }, []);
  if (!route || OCULTAR.has(route) || kb) return null;
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(insets.bottom, 10) + 70 }]}>
      <Pressable
        accessibilityLabel="Ir al inicio"
        hitSlop={8}
        style={[styles.btn, { backgroundColor: accent }]}
        onPress={() => {
          if (navigationRef.isReady()) navigationRef.navigate('Home' as never);
        }}
      >
        <Ionicons name="home" size={20} color="#fff" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', right: 14 },
  btn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.92,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
});
