import React, { useEffect, useState } from 'react';
import { Animated, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import IconButton from './IconButton';
import { useTheme } from '../context/ThemeContext';
import { useReduceMotion } from '../utils/useReduceMotion';

type Props = {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  /** Con lista propia (FlatList/ScrollView) va en false; si no, el contenido se desplaza solo. */
  scroll?: boolean;
  /** false en formularios: un toque afuera no tira lo escrito. */
  cerrarAlTocarFuera?: boolean;
  children: React.ReactNode;
};

/**
 * La hoja de toda la app: sube desde abajo (centrada en pantallas anchas), sigue al teclado
 * y se cierra con la X, tocando afuera o con "atrás" de Android.
 * El fondo es hermano de la hoja, no su padre: si la envuelve, el lector de pantalla lee todo como un solo botón.
 */
export default function BottomSheet({ visible, onClose, title, subtitle, scroll = true, cerrarAlTocarFuera = true, children }: Props) {
  const p = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const ancha = width > 600;
  const [entrada] = useState(() => new Animated.Value(0));
  const reducir = useReduceMotion();

  useEffect(() => {
    if (!visible) return;
    entrada.setValue(reducir.current ? 1 : 0);
    if (!reducir.current) {
      Animated.spring(entrada, { toValue: 1, useNativeDriver: true, damping: 22, stiffness: 200, mass: 0.9 }).start();
    }
  }, [visible, entrada, reducir]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={[styles.overlay, ancha && styles.overlayAncha]}>
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: p.overlay }]}
          onPress={cerrarAlTocarFuera ? onClose : undefined}
          accessible={false}
          importantForAccessibility="no"
        />
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            ancha && styles.sheetAncha,
            {
              backgroundColor: p.modalBg,
              paddingBottom: (ancha ? 0 : insets.bottom) + 18,
              transform: [{ translateY: entrada.interpolate({ inputRange: [0, 1], outputRange: [420, 0] }) }],
            },
          ]}
        >
          {ancha ? null : <View style={[styles.asa, { backgroundColor: p.divider }]} />}
          <View style={styles.head}>
            <View style={styles.headTexto}>
              <Text style={[styles.title, { color: p.text }]} accessibilityRole="header">
                {title}
              </Text>
              {subtitle ? <Text style={[styles.subtitle, { color: p.textMuted }]}>{subtitle}</Text> : null}
            </View>
            <IconButton icon="close" label="Cerrar" onPress={onClose} />
          </View>
          {scroll ? (
            <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
              {children}
            </ScrollView>
          ) : (
            children
          )}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  overlayAncha: { justifyContent: 'center', alignItems: 'center' },
  sheet: { width: '100%', maxHeight: '90%', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 18, paddingTop: 10 },
  sheetAncha: { maxWidth: 480, borderRadius: 24, paddingTop: 18 },
  asa: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  headTexto: { flex: 1 },
  title: { fontSize: 18, fontWeight: '800' },
  subtitle: { fontSize: 13, marginTop: 2 },
  scroll: { flexGrow: 0 },
  scrollContent: { gap: 12 },
});
