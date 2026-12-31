import React, { useEffect, useState } from 'react';
import {
  Keyboard,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Pressable from './Pressable';
import BottomSheet from './BottomSheet';
import Button from './Button';
import Alert from '../utils/alert';
import Ionicons from './Ionicons';
import { useTheme, useThemedStyles } from '../context/ThemeContext';
import type { ThemeTokens } from '../theme/themes';
import { forgotPassword } from '../api/client';

type Props = { visible: boolean; initialEmail?: string; onClose: () => void };


/**
 * "¿Olvidaste tu contraseña?" -- con cuenta maestra (area de IT):
 *  - Tengo mi correo de Traken: se restablece y la nueva contraseña le llega SOLO al area de IT (cuenta maestra);
 *    hay que pedirsela al area de IT.
 *  - No tengo cuenta: se piden nombre completo, estacion, acceso deseado y telefono; IT crea la cuenta (sin contraseñas por aqui).
 * Responsivo y con el teclado: la hoja sube con el teclado y el boton principal siempre queda visible.
 */
export default function ForgotPasswordModal({ visible, initialEmail = '', onClose }: Props) {
  const p = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [tab, setTab] = useState<'reset' | 'solicitud'>('reset');
  const [email, setEmail] = useState(initialEmail);
  const [nombre, setNombre] = useState('');
  const [estacion, setEstacion] = useState('');
  const [acceso, setAcceso] = useState('');
  const [telefono, setTelefono] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setEmail(initialEmail);
      setDone(null);
      setErr(null);
    }
  }, [visible, initialEmail]);

  const send = async (fn: () => Promise<{ ok: boolean; message?: string; error?: string }>) => {
    Keyboard.dismiss();
    setBusy(true);
    setErr(null);
    try {
      const r = await fn();
      if (r.ok) setDone(r.message ?? 'Listo.');
      else setErr(r.error ?? 'No se pudo completar. Intenta de nuevo.');
    } catch (e: any) {
      setErr(e?.response?.data?.error ?? e?.userMessage ?? 'Sin conexión. Revisa tu internet e intenta de nuevo.');
    } finally {
      setBusy(false);
    }
  };

  const doReset = () => {
    const mail = email.trim();
    if (!mail.includes('@')) {
      setErr('Escribe tu correo de Traken completo.');
      return;
    }
    Alert.alert(
      '¿Restablecer tu contraseña?',
      `Se cambiará la contraseña de ${mail} y se cerrarán sus sesiones abiertas.\n\nLa nueva contraseña NO te llegará a ti: le llega al área de IT y tendrás que pedírsela al área de IT.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Sí, restablecer', style: 'destructive', onPress: () => send(() => forgotPassword({ modo: 'reset', email: mail })) },
      ]
    );
  };

  const doSolicitud = () => {
    if (nombre.trim().length < 5 || acceso.trim().length < 3) {
      setErr('Escribe tu nombre completo y el nombre de acceso (o correo) que quieres usar.');
      return;
    }
    send(() => forgotPassword({ modo: 'solicitud', nombre: nombre.trim(), acceso: acceso.trim(), estacion: estacion.trim(), telefono: telefono.trim() }));
  };

  const Step = ({ n, children }: { n: number; children: React.ReactNode }) => (
    <View style={styles.step}>
      <View style={styles.stepNum}>
        <Text style={styles.stepNumText}>{n}</Text>
      </View>
      <Text style={styles.stepText}>{children}</Text>
    </View>
  );

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Recuperar acceso" subtitle="Te ayudamos a volver a entrar" scroll={false} cerrarAlTocarFuera={false}>
          {done ? (
            <View style={styles.doneBox}>
              <View style={styles.doneCircle}>
                <Ionicons name="checkmark" size={34} color="#fff" />
              </View>
              <Text style={styles.doneTitle}>¡Listo!</Text>
              <Text style={styles.doneText}>{done}</Text>
              <Button title="Entendido" onPress={onClose} style={{ alignSelf: 'stretch' }} />
            </View>
          ) : (
            <>
              <View style={styles.seg}>
                {([['reset', 'Tengo mi correo de Traken'], ['solicitud', 'No tengo cuenta']] as const).map(([k, l]) => (
                  <Pressable accessibilityState={{ selected: tab === k }}
                    key={k}
                    style={[styles.segBtn, tab === k && styles.segBtnOn]}
                    onPress={() => {
                      setTab(k);
                      setErr(null);
                    }}
                  >
                    <Text style={[styles.segText, tab === k && styles.segTextOn]} numberOfLines={1}>
                      {l}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <ScrollView
                style={{ flexGrow: 0 }}
                contentContainerStyle={{ paddingBottom: 6 }}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {tab === 'reset' ? (
                  <View>
                    <Text style={styles.label}>Tu correo de Traken</Text>
                    <View style={styles.inputWrap}>
                      <Ionicons name="mail-outline" size={18} color={p.textMuted} />
                      <TextInput accessibilityLabel="Tu correo de Traken"
                        style={styles.input}
                        value={email}
                        onChangeText={(t) => {
                          setEmail(t);
                          setErr(null);
                        }}
                        placeholder="nombre@traken.mx"
                        placeholderTextColor={p.textFaint}
                        autoCapitalize="none"
                        keyboardType="email-address"
                        autoCorrect={false}
                      />
                    </View>

                    <View style={styles.info}>
                      <Text style={styles.infoTitle}>Así funciona</Text>
                      <Step n={1}>Se cambia la contraseña de ese usuario y se cierran sus sesiones abiertas.</Step>
                      <Step n={2}>
                        La nueva contraseña <Text style={styles.bold}>no se muestra aquí ni te llega a ti</Text>: llega al área de IT (cuenta maestra).
                      </Step>
                      <Step n={3}>
                        Pídesela al <Text style={styles.bold}>área de IT</Text>; te la darán después de confirmar que eres tú.
                      </Step>
                    </View>
                  </View>
                ) : (
                  <View>
                    <Text style={styles.sub}>Si todavía no tienes usuario de Traken, manda estos datos y el área de IT te crea tu acceso.</Text>
                    <Text style={styles.label}>Nombre completo *</Text>
                    <View style={styles.inputWrap}>
                      <Ionicons name="person-outline" size={18} color={p.textMuted} />
                      <TextInput accessibilityLabel="Nombre completo" style={styles.input} value={nombre} onChangeText={setNombre} placeholder="Nombre y apellidos" placeholderTextColor={p.textFaint} autoCapitalize="words" />
                    </View>
                    <Text style={styles.label}>Estación o área</Text>
                    <View style={styles.inputWrap}>
                      <Ionicons name="location-outline" size={18} color={p.textMuted} />
                      <TextInput accessibilityLabel="Estación o área" style={styles.input} value={estacion} onChangeText={setEstacion} placeholder="Ej. CUN, SJD, Operaciones" placeholderTextColor={p.textFaint} autoCapitalize="characters" />
                    </View>
                    <Text style={styles.label}>Nombre de acceso que quieres usar *</Text>
                    <View style={styles.inputWrap}>
                      <Ionicons name="at-outline" size={18} color={p.textMuted} />
                      <TextInput accessibilityLabel="Nombre de acceso que quieres usar" style={styles.input} value={acceso} onChangeText={setAcceso} placeholder="Ej. juan.perez o tu correo" placeholderTextColor={p.textFaint} autoCapitalize="none" autoCorrect={false} />
                    </View>
                    <Text style={styles.label}>Teléfono / WhatsApp</Text>
                    <View style={styles.inputWrap}>
                      <Ionicons name="call-outline" size={18} color={p.textMuted} />
                      <TextInput accessibilityLabel="Teléfono / WhatsApp" style={styles.input} value={telefono} onChangeText={setTelefono} placeholder="Para que IT te contacte" placeholderTextColor={p.textFaint} keyboardType="phone-pad" />
                    </View>
                    <View style={[styles.info, { marginTop: 14 }]}>
                      <Text style={styles.infoText}>🔒 Aquí no se pide ninguna contraseña: el área de IT te asignará una y te la dará directamente.</Text>
                    </View>
                  </View>
                )}
              </ScrollView>

              {/* Fijo abajo: siempre visible, aunque el contenido se desplace o el teclado este abierto */}
              {err ? <Text style={styles.err} accessibilityRole="alert">{err}</Text> : null}
              <Button
                title={tab === 'reset' ? 'Restablecer contraseña' : 'Solicitar acceso'}
                icon={tab === 'reset' ? 'key-outline' : 'paper-plane-outline'}
                onPress={tab === 'reset' ? doReset : doSolicitud}
                loading={busy}
                style={{ marginTop: 14 }}
              />
            </>
          )}
    </BottomSheet>
  );
}

const makeStyles = (p: ThemeTokens) => StyleSheet.create({
  seg: { flexDirection: 'row', backgroundColor: p.cardStrong, borderRadius: 14, padding: 3, marginBottom: 6 },
  segBtn: { flex: 1, alignItems: 'center', paddingVertical: 10, paddingHorizontal: 4, borderRadius: 11 },
  segBtnOn: { backgroundColor: p.accentDark },
  segText: { color: p.text, fontWeight: '700', fontSize: 12.5 },
  segTextOn: { color: '#fff' },
  sub: { color: p.textMuted, fontSize: 13, lineHeight: 19, marginTop: 8 },
  label: { color: p.textMuted, fontSize: 11, fontWeight: '800', marginTop: 14, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 },
  inputWrap: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: p.cardStrong, borderRadius: 14, height: 50, paddingHorizontal: 14 },
  input: { flex: 1, color: p.text, fontSize: 15 },
  info: { backgroundColor: p.accentSoft, borderWidth: 1, borderColor: p.accentBorder, borderRadius: 16, padding: 14, marginTop: 14 },
  infoTitle: { color: p.text, fontWeight: '800', fontSize: 13, marginBottom: 8 },
  infoText: { color: p.text, fontSize: 12.5, lineHeight: 19 },
  step: { flexDirection: 'row', gap: 10, marginBottom: 8, alignItems: 'flex-start' },
  stepNum: { width: 22, height: 22, borderRadius: 11, backgroundColor: p.accentDark, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  stepNumText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  stepText: { flex: 1, color: p.text, fontSize: 12.5, lineHeight: 18 },
  bold: { fontWeight: '800' },
  err: { color: p.dangerText, fontSize: 12.5, fontWeight: '700', marginTop: 10 },
  doneBox: { alignItems: 'center', paddingVertical: 8 },
  doneCircle: { width: 66, height: 66, borderRadius: 33, backgroundColor: '#16a34a', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  doneTitle: { color: p.text, fontSize: 20, fontWeight: '800', marginBottom: 6 },
  doneText: { color: p.textMuted, fontSize: 14, textAlign: 'center', lineHeight: 21, paddingHorizontal: 6 },
});
