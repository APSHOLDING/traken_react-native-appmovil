import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Image, StyleSheet, Text, View } from 'react-native';
import Pressable from './Pressable';
import Alert from '../utils/alert';
import Ionicons from '../components/Ionicons';
import * as Updates from 'expo-updates';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radii, shadow } from '../theme/colors';
import { hasOutboxWork } from '../utils/outbox';
import { navigationRef } from '../utils/notificationNavigation';
import { setUpdateRequiredHandler } from '../api/client';

/** Solo en el menu de inicio (o sin sesion) es seguro reiniciar solo: ahi nadie esta capturando nada. */
const enPantallaSegura = () => {
  const r = navigationRef.isReady() ? navigationRef.getCurrentRoute()?.name : undefined;
  return !r || r === 'Home' || r === 'Login';
};

/**
 * Aviso de "hay una actualizacion nueva" -- por defecto expo-updates solo
 * revisa al abrir la app en frio y aplica lo descargado hasta que la persona
 * la cierre por su cuenta. Aqui tambien se revisa cada vez que la app vuelve
 * al frente (maximo cada 10 min), se descarga en segundo plano y se ofrece
 * reiniciar con un boton. Nunca se recarga sola; "Despues" lo oculta hasta
 * la proxima vez que la app vuelva al frente.
 */
const RECORDATORIO_TRAS_MS = 2 * 60 * 60 * 1000;   // a las 2 h con la actualizacion pendiente sale la ventana de aviso
const RECORDATORIO_CADA_MS = 60 * 60 * 1000;       // y si dicen "Mas tarde", se repite cada hora
const MIN_ENTRE_REVISIONES_MS = 30 * 1000;      // se revisa casi cada vez que la app vuelve al frente
const REVISION_PERIODICA_MS = 3 * 60 * 1000;    // y cada 3 min mientras se usa (solo avisa, no reinicia)
const SEGUNDOS_FUERA_PARA_AUTOAPLICAR = 15;     // tras estar fuera de la app este tiempo, se aplica sola

export default function UpdateBanner() {
  const { isUpdatePending } = Updates.useUpdates();
  const insets = useSafeAreaInsets();
  const [dismissed, setDismissed] = useState(false);
  const [restarting, setRestarting] = useState(false);
  const [autoApplying, setAutoApplying] = useState(false);
  const [forzada, setForzada] = useState(false);
  const [forzadaFallo, setForzadaFallo] = useState(false);
  const lastCheck = useRef(0);
  const checking = useRef(false);
  const autoApplyingRef = useRef(false);

  /**
   * autoApply = true cuando la persona acaba de abrir la app o de volver a ella: aun no empieza a
   * capturar nada, asi que si hay una actualizacion se descarga y se aplica sola (unos segundos).
   * Nunca se reinicia sola si hay acciones sin enviar en la cola del telefono.
   * Con la app en uso (autoApply = false) solo se descarga y se muestra el aviso con "Reiniciar".
   */
  const checkForUpdate = useCallback(async (autoApply: boolean) => {
    if (__DEV__ || !Updates.isEnabled || checking.current) return;
    const now = Date.now();
    if (now - lastCheck.current < MIN_ENTRE_REVISIONES_MS) return;
    lastCheck.current = now;
    checking.current = true;
    try {
      const check = await Updates.checkForUpdateAsync();
      if (check.isAvailable) {
        await Updates.fetchUpdateAsync(); // deja isUpdatePending en true
        if (autoApply && enPantallaSegura() && !(await hasOutboxWork())) {
          setAutoApplying(true);
          await Updates.reloadAsync();
        }
      }
    } catch (e) {
      setAutoApplying(false);
      // Silencioso: sin internet o servidor caido -- se reintenta la
      // proxima vez que la app pase a primer plano.
    } finally {
      checking.current = false;
    }
  }, []);

  useEffect(() => {
    checkForUpdate(true); // al abrir la app
    let leftAt: number | null = null;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        leftAt = Date.now();
        return;
      }
      if (state !== 'active') return;
      setDismissed(false);
      const fueraSeg = leftAt ? (Date.now() - leftAt) / 1000 : 0;
      leftAt = null;
      checkForUpdate(fueraSeg >= SEGUNDOS_FUERA_PARA_AUTOAPLICAR);
    });
    const timer = setInterval(() => checkForUpdate(false), REVISION_PERIODICA_MS);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, [checkForUpdate]);

  // Si ya hay una actualizacion descargada y la persona esta en el menu de inicio (o en el login) sin nada pendiente de enviar,
  // se aplica sola en cuanto llega ahi: asi nadie se queda con una version vieja por darle "Despues". Nunca en medio de una captura.
  useEffect(() => {
    if (!isUpdatePending || __DEV__) return;
    const t = setInterval(async () => {
      if (autoApplyingRef.current || !enPantallaSegura()) return;
      if (await hasOutboxWork()) return;
      autoApplyingRef.current = true;
      setAutoApplying(true);
      try {
        await Updates.reloadAsync();
      } catch (e) {
        autoApplyingRef.current = false;
        setAutoApplying(false);
      }
    }, 4000);
    return () => clearInterval(t);
  }, [isUpdatePending]);

  // Recordatorio: si la actualizacion lleva 2 horas pendiente (por darle "Despues" o no pasar por el inicio), sale una ventana
  // que avisa y deja actualizar en el momento; si dicen "Mas tarde", vuelve a avisar cada hora.
  const pendienteDesde = useRef<number | null>(null);
  const ultimoAviso = useRef(0);
  useEffect(() => {
    if (!isUpdatePending || __DEV__) { pendienteDesde.current = null; return; }
    if (pendienteDesde.current === null) pendienteDesde.current = Date.now();
    const t = setInterval(() => {
      const ahora = Date.now();
      if (autoApplyingRef.current || pendienteDesde.current === null) return;
      if (ahora - pendienteDesde.current < RECORDATORIO_TRAS_MS || ahora - ultimoAviso.current < RECORDATORIO_CADA_MS) return;
      ultimoAviso.current = ahora;
      Alert.alert(
        'Actualización pendiente',
        'Tienes una actualización de Traken sin instalar. Trae correcciones importantes: actualiza para que la app no te falle. Si estás capturando algo, termina y guárdalo antes.',
        [
          { text: 'Más tarde', style: 'cancel' },
          { text: 'Actualizar ahora', onPress: () => { restart(); } },
        ]
      );
    }, 60 * 1000);
    return () => clearInterval(t);
  }, [isUpdatePending]);

  // Actualizacion OBLIGATORIA (el servidor pidio una version minima): se baja y se instala sola; no se pierde nada guardado en el telefono.
  const aplicarForzada = useCallback(async () => {
    setForzada(true);
    setForzadaFallo(false);
    try {
      const check = await Updates.checkForUpdateAsync();
      if (check.isAvailable) await Updates.fetchUpdateAsync();
      await Updates.reloadAsync();
    } catch (e) {
      setForzadaFallo(true);
    }
  }, []);
  useEffect(() => {
    setUpdateRequiredHandler(() => { if (!__DEV__ && Updates.isEnabled) aplicarForzada(); });
    return () => setUpdateRequiredHandler(null);
  }, [aplicarForzada]);

  const restart = async () => {
    // Si esta en medio de una captura, se pide confirmar: reiniciar borra lo que no se haya guardado.
    if (!enPantallaSegura()) {
      const seguir = await new Promise<boolean>((resolve) =>
        Alert.alert('Reiniciar ahora', 'Si estás capturando algo (O.S., pasajeros, SLA), termina y guárdalo primero: al reiniciar se pierde lo que no hayas guardado.', [
          { text: 'Todavía no', style: 'cancel', onPress: () => resolve(false) },
          { text: 'Reiniciar', style: 'destructive', onPress: () => resolve(true) },
        ], { cancelable: true, onDismiss: () => resolve(false) })
      );
      if (!seguir) return;
    }
    setRestarting(true);
    try {
      await Updates.reloadAsync();
    } catch (e) {
      setRestarting(false);
    }
  };

  if (forzada) {
    return (
      <View style={styles.applying} pointerEvents="auto">
        <Image source={require('../../assets/logo-traken.png')} style={styles.applyingLogo} resizeMode="contain" />
        {!forzadaFallo && <ActivityIndicator color={colors.teal} style={{ marginTop: 22 }} />}
        <Text style={styles.applyingText}>{forzadaFallo ? 'No se pudo actualizar' : 'Actualización obligatoria…'}</Text>
        <Text style={styles.applyingSub}>
          {forzadaFallo
            ? 'Revisa tu internet e intenta de nuevo. Lo que ya capturaste en este teléfono está guardado.'
            : 'Instalando una corrección importante. Son unos segundos; lo que ya capturaste está guardado.'}
        </Text>
        {forzadaFallo && (
          <Pressable style={[styles.btn, { marginTop: 16 }]} onPress={aplicarForzada}>
            <Text style={styles.btnText}>Reintentar</Text>
          </Pressable>
        )}
      </View>
    );
  }

  if (autoApplying) {
    return (
      <View style={styles.applying} pointerEvents="auto">
        <Image source={require('../../assets/logo-traken.png')} style={styles.applyingLogo} resizeMode="contain" />
        <ActivityIndicator color={colors.teal} style={{ marginTop: 22 }} />
        <Text style={styles.applyingText}>Actualizando Traken…</Text>
        <Text style={styles.applyingSub}>Instalando mejoras para que la app no falle. Son unos segundos.</Text>
      </View>
    );
  }

  if (!isUpdatePending || dismissed) return null;

  return (
    <View style={[styles.wrap, shadow.card, { bottom: insets.bottom + 18 }]} pointerEvents="box-none">
      <View style={styles.banner}>
        <Ionicons name="cloud-download-outline" size={18} color={colors.teal} />
        <Text style={styles.text}>Hay una actualización disponible</Text>
        <Pressable style={styles.btn} onPress={restart} disabled={restarting} hitSlop={8}>
          {restarting ? <ActivityIndicator size="small" /> : <Text style={styles.btnText}>Reiniciar</Text>}
        </Pressable>
        <Pressable onPress={() => setDismissed(true)} disabled={restarting} hitSlop={8}>
          <Text style={styles.laterText}>Después</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  applying: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10000,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyingLogo: { width: 240, height: 130 },
  applyingSub: { color: '#94a3b8', fontSize: 11.5, fontWeight: '600', marginTop: 6, paddingHorizontal: 30, textAlign: 'center' },
  applyingText: { color: '#64748b', fontSize: 13, fontWeight: '700', marginTop: 10 },
  wrap: {
    position: 'absolute',
    left: 12,
    right: 12,
    zIndex: 999,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#0f172a',
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  text: { flex: 1, color: '#fff', fontSize: 12.5, fontWeight: '600' },
  btn: {
    backgroundColor: colors.teal,
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  btnText: { color: '#06322f', fontWeight: '800', fontSize: 12 },
  laterText: { color: 'rgba(255,255,255,0.7)', fontWeight: '700', fontSize: 12 },
});
