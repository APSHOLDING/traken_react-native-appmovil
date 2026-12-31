import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, AlertButton, Animated, Keyboard, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { FullWindowOverlay } from 'react-native-screens';
import Button, { ButtonVariant } from './Button';
import Ionicons from './Ionicons';
import { useTheme } from '../context/ThemeContext';
import { hexA } from '../theme/themes';
import { Aviso, registrarAlertHost } from '../utils/alert';
import { TipoAviso, tipoAviso } from '../utils/tipoAviso';
import { useReduceMotion } from '../utils/useReduceMotion';

const ICONOS: Record<TipoAviso, React.ComponentProps<typeof Ionicons>['name']> = {
  exito: 'checkmark-circle',
  error: 'close-circle',
  aviso: 'warning',
  confirmar: 'help-circle',
  peligro: 'alert-circle',
  info: 'information-circle',
};

/** Dibuja los avisos de utils/alert, uno a la vez y en orden. Va una sola vez, en App.tsx. */
export default function AlertHost() {
  const [cola, setCola] = useState<Aviso[]>([]);
  const actual = cola[0];

  useEffect(
    () =>
      registrarAlertHost((a) => {
        Keyboard.dismiss();
        setCola((c) => [...c, a]);
      }),
    []
  );

  if (!actual) return null;

  const cerrar = (accion?: () => void) => {
    setCola((c) => (c[0] === actual ? c.slice(1) : c));
    accion?.();
  };
  const pulsar = (b: AlertButton) => cerrar(() => (b.onPress as (() => void) | undefined)?.());

  // "Atrás" o tocar afuera equivale a cancelar; si hay que elegir y no hay cancelar, no hace nada.
  const descartar = () => {
    if (actual.opciones?.cancelable === false) return;
    const salida = actual.botones.find((b) => b.style === 'cancel') ?? (actual.botones.length === 1 ? actual.botones[0] : undefined);
    if (salida) pulsar(salida);
    else if (actual.opciones?.cancelable) cerrar(actual.opciones.onDismiss);
  };

  const contenido = <Tarjeta aviso={actual} onPulsar={pulsar} onDescartar={descartar} />;

  // En iOS un Modal no se puede presentar encima de otro ya abierto; esta capa sí queda arriba de las hojas.
  if (Platform.OS === 'ios') {
    return <FullWindowOverlay unstable_accessibilityContainerViewIsModal>{contenido}</FullWindowOverlay>;
  }
  return (
    <Modal visible transparent animationType="none" onRequestClose={descartar} statusBarTranslucent navigationBarTranslucent>
      {contenido}
    </Modal>
  );
}

function Tarjeta({ aviso, onPulsar, onDescartar }: { aviso: Aviso; onPulsar: (b: AlertButton) => void; onDescartar: () => void }) {
  const p = useTheme();
  const { titulo, mensaje, botones, exito } = aviso;
  const tipo = exito ? 'exito' : tipoAviso(titulo, botones);

  const descartar = useRef(onDescartar);
  useEffect(() => {
    descartar.current = onDescartar;
  });
  useEffect(() => {
    if (!exito) return;
    let vivo = true;
    let reloj: ReturnType<typeof setTimeout> | undefined;
    AccessibilityInfo.isScreenReaderEnabled()
      .catch(() => false)
      .then((lector) => {
        if (vivo && !lector) reloj = setTimeout(() => descartar.current(), 2200);
      });
    return () => {
      vivo = false;
      clearTimeout(reloj);
    };
  }, [aviso, exito]);
  const color = {
    exito: p.okText,
    error: p.dangerText,
    aviso: p.warnText,
    confirmar: p.accentText,
    peligro: p.dangerText,
    info: p.accentText,
  }[tipo];

  const [entrada] = useState(() => new Animated.Value(0));
  const reducir = useReduceMotion();
  const tituloRef = useRef<React.ComponentRef<typeof Text>>(null);
  useEffect(() => {
    if (reducir.current) entrada.setValue(1);
    else {
      entrada.setValue(0);
      Animated.timing(entrada, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    }
    if (Platform.OS === 'ios' && tituloRef.current) AccessibilityInfo.sendAccessibilityEvent(tituloRef.current, 'focus');
  }, [aviso, entrada, reducir]);

  const cancelar = botones.filter((b) => b.style === 'cancel');
  const acciones = botones.filter((b) => b.style !== 'cancel');
  const enFila = botones.length === 2 && botones.every((b) => (b.text ?? '').length <= 14);
  const orden = enFila ? [...cancelar, ...acciones] : [...acciones, ...cancelar];
  const variante = (b: AlertButton): ButtonVariant => {
    if (b.style === 'destructive') return 'dangerSolid';
    if (b.style === 'cancel') return 'neutral';
    return acciones.length > 1 ? 'outline' : 'primary';
  };

  return (
    <View style={styles.overlay} accessibilityViewIsModal>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: p.overlay }]} onPress={onDescartar} accessible={false} importantForAccessibility="no" />
      <Animated.View
        accessibilityRole="alert"
        style={[
          styles.card,
          p.shadowCard,
          {
            backgroundColor: p.modalBg,
            borderColor: p.cardBorder,
            opacity: entrada,
            transform: [{ scale: entrada.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }],
          },
        ]}
      >
        <ScrollView style={styles.scroll} contentContainerStyle={styles.cuerpo}>
          <View style={[styles.halo, { backgroundColor: color.startsWith('#') ? hexA(color, 0.14) : p.accentSoft }]}>
            <Ionicons name={ICONOS[tipo]} size={34} color={color} style={styles.icono} />
          </View>
          <Text ref={tituloRef} style={[styles.titulo, { color: p.text }]} accessibilityRole="header">
            {titulo}
          </Text>
          {mensaje ? <Text style={[styles.mensaje, { color: p.textMuted }]}>{mensaje}</Text> : null}
        </ScrollView>
        <View style={enFila ? styles.fila : styles.columna}>
          {orden.map((b, i) => (
            <Button key={i} title={b.text ?? 'Aceptar'} variant={variante(b)} enFila={enFila} onPress={() => onPulsar(b)} />
          ))}
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 380, maxHeight: '85%', borderRadius: 24, borderWidth: 1, padding: 20, gap: 18 },
  scroll: { flexGrow: 0 },
  cuerpo: { alignItems: 'center', gap: 8 },
  halo: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  icono: { flexShrink: 0 },
  titulo: { fontSize: 18, fontWeight: '800', textAlign: 'center' },
  mensaje: { fontSize: 14.5, lineHeight: 21, textAlign: 'center' },
  fila: { flexDirection: 'row', gap: 10 },
  columna: { gap: 8 },
});
