import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';
import Pressable from '../components/Pressable';
import ListaPaginada from '../components/ListaPaginada';
import Esqueleto from '../components/Esqueleto';
import Button from '../components/Button';
import Alert from '../utils/alert';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import Ionicons from '../components/Ionicons';
import { listSimUsersRequest, SimUserDTO } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useTheme, useThemedStyles } from '../context/ThemeContext';
import type { ThemeTokens } from '../theme/themes';
import type { RootStackParamList } from '../navigation/RootNavigator';

type Props = NativeStackScreenProps<RootStackParamList, 'SimularUsuario'>;

/**
 * "Entrar como" en la app: SOLO la cuenta maestra (el servidor lo valida otra vez). Elige a una persona y la app se ve
 * exactamente como la ve ella (sus estaciones y permisos). Es igual al "Entrar como" de Admin > Usuarios.
 */
export default function SimularUsuarioScreen({ navigation }: Props) {
  const p = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { entrarComo } = useAuth();
  const [users, setUsers] = useState<SimUserDTO[]>([]);
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [entrando, setEntrando] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await listSimUsersRequest();
      if (res.ok) setUsers(res.users ?? []);
      else setError(res.error ?? 'No se pudo cargar la lista.');
    } catch (e: any) {
      setError(e?.userMessage ?? e?.response?.data?.error ?? 'Sin conexión. Revisa tu internet e intenta de nuevo.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q));
  }, [users, query]);

  const entrar = (u: SimUserDTO) => {
    Alert.alert(
      `¿Entrar como ${u.name}?`,
      'Verás la app exactamente como esa persona. Lo que hagas queda registrado en la bitácora como simulación. Arriba tendrás un botón para volver a tu cuenta.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Entrar',
          onPress: async () => {
            setEntrando(u.id);
            const err = await entrarComo(u.id);
            setEntrando(null);
            if (err) { Alert.alert('No se pudo', err); return; }
            navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
          },
        },
      ],
    );
  };

  return (
    <LinearGradient colors={p.bg} style={styles.flex}>
      <StatusBar style={p.isDark ? 'light' : 'dark'} />
      <SafeAreaView style={styles.flex}>
        <View style={styles.topBar}>
          <Pressable accessibilityLabel="Volver" style={styles.backBtn} onPress={() => navigation.goBack()} hitSlop={10}>
            <Ionicons name="arrow-back" size={20} color={p.text} />
          </Pressable>
          <View>
            <Text accessibilityRole="header" style={styles.topTitle}>Entrar como</Text>
            <Text style={styles.topSub}>Ver la app como otra persona</Text>
          </View>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.searchWrap}>
          <Ionicons name="search" size={16} color={p.textMuted} />
          <TextInput accessibilityLabel="Buscar nombre o correo"
            value={query}
            onChangeText={setQuery}
            placeholder="Buscar nombre o correo..."
            placeholderTextColor={p.placeholder}
            style={styles.searchInput}
            autoCapitalize="none"
          />
        </View>

        {isLoading ? (
          <Esqueleto />
        ) : error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
            <Button title="Reintentar" chico onPress={load} />
          </View>
        ) : (
          <ListaPaginada
            data={filtered}
            filtros={query}
            keyExtractor={(u) => String(u.id)}
            contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 30 }}
            ListEmptyComponent={<Text style={styles.empty}>Sin resultados.</Text>}
            renderItem={({ item }) => (
              <Pressable style={styles.row} onPress={() => entrar(item)} disabled={entrando !== null}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{item.name}</Text>
                  <Text style={styles.sub}>{item.email}{item.role ? ` · ${item.role}` : ''}</Text>
                </View>
                {entrando === item.id ? (
                  <ActivityIndicator color={p.accent} />
                ) : (
                  <View style={styles.btn}><Text style={styles.btnText}>Entrar como</Text></View>
                )}
              </Pressable>
            )}
          />
        )}
      </SafeAreaView>
    </LinearGradient>
  );
}

const makeStyles = (p: ThemeTokens) => StyleSheet.create({
  flex: { flex: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingTop: 6, paddingBottom: 8 },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  topTitle: { color: p.text, fontSize: 15, fontWeight: '800', textAlign: 'center' },
  topSub: { color: p.textMuted, fontSize: 11.5, textAlign: 'center', marginTop: 1 },
  searchWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 14, marginBottom: 10, paddingHorizontal: 12, height: 42, borderRadius: 12, backgroundColor: p.surface, borderWidth: 1, borderColor: p.surfaceBorder },
  searchInput: { flex: 1, color: p.text, fontSize: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, marginBottom: 8, borderRadius: 12, backgroundColor: p.surface, borderWidth: 1, borderColor: p.surfaceBorder },
  name: { color: p.text, fontSize: 14, fontWeight: '800' },
  sub: { color: p.textMuted, fontSize: 12, marginTop: 2 },
  btn: { backgroundColor: '#b91c1c', borderRadius: 9, paddingHorizontal: 12, paddingVertical: 7 },
  btnText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  empty: { color: p.textMuted, textAlign: 'center', marginTop: 24 },
  errorBox: { margin: 14, padding: 14, borderRadius: 12, backgroundColor: p.surface, borderWidth: 1, borderColor: p.surfaceBorder, alignItems: 'center', gap: 10 },
  errorText: { color: p.text, textAlign: 'center' },
});
