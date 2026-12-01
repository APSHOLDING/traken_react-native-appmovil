import React, { useMemo, useState } from 'react';
import { PruebaBadge, PruebaToggle } from '../components/PruebaBits';
import { useTrackSearch, track } from '../utils/useTrack';
import Loading from '../components/Loading';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '../components/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { radii } from '../theme/colors';
import { useTheme, useThemedStyles } from '../context/ThemeContext';
import type { ThemeTokens } from '../theme/themes';
import { getAllOrders } from '../api/client';
import { useOfflineLoad, formatSavedAt } from '../utils/useOfflineLoad';
import type { RootStackParamList } from '../navigation/RootNavigator';
import PaxSearchBox from '../components/PaxSearchBox';
import DateRangeFilter from '../components/DateRangeFilter';

import BrandMark from '../components/BrandMark';
type Props = NativeStackScreenProps<RootStackParamList, 'DetallesList'>;

function statusInfo(status: string): { label: string; color: string; bg: string } {
  const s = status.toLowerCase();
  if (s === 'open') return { label: 'Abierta', color: '#166534', bg: '#dcfce7' };
  if (s === 'cancel') return { label: 'Cancelada', color: '#991b1b', bg: '#fee2e2' };
  return { label: 'Cerrada', color: '#475569', bg: '#e2e8f0' };
}

/**
 * Equivalente movil de op/modulos/details/inicio.php: lista de TODAS las
 * ordenes (no solo abiertas) para ver su Info. La descarga/vista de
 * comprobantes (Subir/Ver del boton de la web) queda pendiente como
 * siguiente fase.
 */
export default function DetallesListScreen({ navigation }: Props) {
  const p = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [query, setQuery] = useState('');
  useTrackSearch('DetallesList', query);
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [estadoF, setEstadoF] = useState('');
  const [verPruebas, setVerPruebas] = useState(false); // por defecto las O.S. de PRUEBA no se muestran

  const {
    data: result,
    isLoading,
    error,
    offlineSince,
    reload,
  } = useOfflineLoad(
    'all_orders',
    () => getAllOrders(),
    (res) => ({ orders: res.orders ?? [], totalAnteriores: res.total_anteriores ?? 0 }),
    []
  );

  const orders = result?.orders ?? [];
  const totalAnteriores = result?.totalAnteriores ?? 0;

  const q = query.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      orders.filter((o) => {
        if (o.es_prueba && !verPruebas) return false;
        if (q) {
          const hay = `${o.folio_display} ${o.airline} ${o.flight ?? ''} ${o.iata} ${statusInfo(o.status).label}`
            .toLowerCase()
            .includes(q);
          if (!hay) return false;
        }
        if (estadoF) {
          const k = o.status.toLowerCase() === 'open' ? 'open' : o.status.toLowerCase() === 'cancel' ? 'cancel' : 'closed';
          if (k !== estadoF) return false;
        }
        const fecha = o.date_in ?? '';
        if (desde && (!fecha || fecha < desde)) return false;
        if (hasta && (!fecha || fecha > hasta)) return false;
        return true;
      }),
    [orders, q, desde, hasta, estadoF, verPruebas]
  );

  return (
    <LinearGradient colors={p.bg} style={styles.flex}>
      <StatusBar style={p.isDark ? 'light' : 'dark'} />
      <SafeAreaView style={styles.flex}>
        <View style={styles.topBar}>
          <Pressable style={styles.backBtn} onPress={() => navigation.goBack()} hitSlop={10}>
            <Ionicons name="arrow-back" size={20} color={p.text} />
          </Pressable>
          <View>
            <Text style={styles.topTitle}>Detalles de Órdenes</Text>
            <Text style={styles.topSub}>{filtered.length === orders.length ? `${orders.length} orden(es) este año` : `${filtered.length} de ${orders.length} orden(es)`}</Text>
          </View>
          <BrandMark />
        </View>

        <View style={styles.searchWrap}>
          <Ionicons name="search" size={16} color={p.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Buscar folio, aerolínea o estatus..."
            placeholderTextColor={p.placeholder}
            style={styles.searchInput}
            autoCapitalize="none"
          />
        </View>

        <View style={styles.chipRow}>
          {[['', 'Todas'], ['open', 'Abiertas'], ['closed', 'Cerradas'], ['cancel', 'Canceladas']].map(([k, l]) => (
            <Pressable key={k || 'todas'} style={[styles.chip, estadoF === k && styles.chipActive]} onPress={() => { setEstadoF(k); track('filtro', `Filtró Detalles O.S. por estado: ${l}`, { screen: 'DetallesList' }); }}>
              <Text style={[styles.chipText, estadoF === k && styles.chipTextActive]}>{l}</Text>
            </Pressable>
          ))}
        </View>

        <DateRangeFilter desde={desde} hasta={hasta} onChangeDesde={setDesde} onChangeHasta={setHasta} />

        <PaxSearchBox
          estado="all"
          onPick={(item) =>
            navigation.navigate('DetalleOrden', {
              folio: item.folio,
              idAirport: item.id_airport,
              folioDisplay: item.os,
            })
          }
        />

        <PruebaToggle hidden={orders.filter((o) => o.es_prueba).length} show={verPruebas} onToggle={() => setVerPruebas((v) => !v)} />

        {isLoading ? (
          <Loading style={{ marginTop: 30 }} />
        ) : error ? (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle" size={18} color={p.danger} />
            <Text style={styles.errorText}>{error}</Text>
            <Pressable style={styles.retryBtn} onPress={reload}>
              <Text style={styles.retryText}>Reintentar</Text>
            </Pressable>
          </View>
        ) : (
          <FlatList
            data={filtered}
            keyExtractor={(o) => String(o.id)}
            contentContainerStyle={styles.listContent}
            removeClippedSubviews
            maxToRenderPerBatch={10}
            windowSize={7}
            initialNumToRender={10}
            ListHeaderComponent={
              offlineSince ? (
                <View style={styles.offlineBanner}>
                  <Ionicons name="cloud-offline-outline" size={16} color={p.warnText} />
                  <Text style={styles.offlineBannerText}>
                    Sin conexión: mostrando lo guardado el {formatSavedAt(offlineSince)}.
                  </Text>
                </View>
              ) : null
            }
            ListEmptyComponent={
              <View style={styles.emptyWrap}>
                <Ionicons name="file-tray-outline" size={26} color={p.textMuted} />
                <Text style={styles.emptyText}>
                  {q ? 'Sin resultados para tu búsqueda.' : 'No tienes órdenes registradas.'}
                </Text>
              </View>
            }
            ListFooterComponent={
              totalAnteriores > 0 ? (
                <View style={styles.oldBanner}>
                  <Ionicons name="time-outline" size={15} color={p.warn} />
                  <Text style={styles.oldBannerText}>
                    {totalAnteriores} orden(es) de años anteriores (no se muestran aquí)
                  </Text>
                </View>
              ) : null
            }
            renderItem={({ item }) => {
              const st = statusInfo(item.status);
              return (
                <Pressable
                  style={[styles.card, p.shadowCard, item.es_prueba && { borderColor: '#f59e0b', borderWidth: 2 }]}
                  onPress={() =>
                    navigation.navigate('DetalleOrden', {
                      folio: item.folio,
                      idAirport: item.id_airport,
                      folioDisplay: item.folio_display,
                    })
                  }
                >
                  <View style={styles.cardTop}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
                    <Text style={styles.folioText}>#{item.folio_display}</Text>
                    {item.es_prueba ? <PruebaBadge /> : null}
                  </View>
                    <View style={[styles.statusBadge, { backgroundColor: st.bg }]}>
                      <Text style={[styles.statusText, { color: st.color }]}>{st.label}</Text>
                    </View>
                  </View>
                  <View style={styles.rows}>
                    <View style={styles.rowItem}>
                      <Ionicons name="airplane-outline" size={13} color={p.textMuted} />
                      <Text style={styles.rowText}>{item.airline}</Text>
                    </View>
                    {item.iata ? (
                      <View style={styles.rowItem}>
                        <Ionicons name="location-outline" size={13} color={p.textMuted} />
                        <Text style={styles.rowText}>{item.iata}</Text>
                      </View>
                    ) : null}
                    {item.date_in ? (
                      <View style={styles.rowItem}>
                        <Ionicons name="calendar-outline" size={13} color={p.textMuted} />
                        <Text style={styles.rowText}>{item.date_in}</Text>
                      </View>
                    ) : null}
                    {item.flight ? (
                      <View style={styles.rowItem}>
                        <Ionicons name="navigate-outline" size={13} color={p.textMuted} />
                        <Text style={styles.rowText}>Vuelo {item.flight}</Text>
                      </View>
                    ) : null}
                    {item.event_name ? (
                      <View style={styles.rowItem}>
                        <Ionicons name="flag-outline" size={13} color={p.textMuted} />
                        <Text style={styles.rowText}>{item.event_name}</Text>
                      </View>
                    ) : null}
                  </View>
                  {item.habs ? (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 8 }}>
                      <Text style={{ color: p.textMuted, fontSize: 12, fontWeight: '700' }}>{item.habs} hab.</Text>
                      {item.adultos ? <Text style={[sumChip, { backgroundColor: '#e0f2fe', color: '#075985' }]}>{item.adultos} adulto{item.adultos === 1 ? '' : 's'}</Text> : null}
                      {item.ninos ? <Text style={[sumChip, { backgroundColor: '#fef3c7', color: '#92400e' }]}>{item.ninos} niño{item.ninos === 1 ? '' : 's'}</Text> : null}
                      {item.infantes ? <Text style={[sumChip, { backgroundColor: '#fce7f3', color: '#9d174d' }]}>{item.infantes} infante{item.infantes === 1 ? '' : 's'}</Text> : null}
                    </View>
                  ) : null}
                  {item.hoteles && item.hoteles.length ? (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                      {item.hoteles.map((h) => (
                        <Text key={h} style={[sumChip, { backgroundColor: '#f1f5f9', color: '#334155' }]} numberOfLines={1}>{h}</Text>
                      ))}
                    </View>
                  ) : null}
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', marginTop: 6, gap: 2 }}>
                    <Text style={{ color: p.accent, fontSize: 12, fontWeight: '800' }}>Ver detalle</Text>
                    <Ionicons name="chevron-forward" size={14} color={p.accent} />
                  </View>
                </Pressable>
              );
            }}
          />
        )}
      </SafeAreaView>
    </LinearGradient>
  );
}

const sumChip = { fontSize: 11.5, fontWeight: '700' as const, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10, overflow: 'hidden' as const };

const makeStyles = (p: ThemeTokens) => StyleSheet.create({
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginHorizontal: 16, marginBottom: 10 },
  chip: { backgroundColor: p.card, borderWidth: 1, borderColor: p.cardBorder, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6 },
  chipActive: { backgroundColor: p.accent, borderColor: p.accent },
  chipText: { color: p.text, fontSize: 12, fontWeight: '700' },
  chipTextActive: { color: p.onAccent },
  flex: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingTop: 6,
    paddingBottom: 8,
  },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  topTitle: { color: p.text, fontSize: 15, fontWeight: '800', textAlign: 'center' },
  topSub: { color: p.textMuted, fontSize: 11.5, textAlign: 'center', marginTop: 1 },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: p.inputBg,
    borderRadius: radii.input,
    paddingHorizontal: 14,
    height: 44,
    marginHorizontal: 16,
    marginBottom: 10,
  },
  searchInput: { flex: 1, color: p.text, fontSize: 14 },
  errorBox: { alignItems: 'center', gap: 10, padding: 30 },
  errorText: { color: p.textMuted, fontSize: 13, textAlign: 'center' },
  retryBtn: { backgroundColor: p.accent, borderRadius: 10, paddingVertical: 9, paddingHorizontal: 18 },
  retryText: { color: p.onAccent, fontWeight: '800', fontSize: 13 },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: p.warnSoft,
    borderWidth: 1,
    borderColor: p.warnBorder,
    borderRadius: radii.input,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  offlineBannerText: { color: p.warnText, fontSize: 11.5, flexShrink: 1, lineHeight: 16 },
  listContent: { paddingHorizontal: 16, paddingBottom: 30 },
  emptyWrap: { alignItems: 'center', paddingVertical: 60, gap: 8 },
  emptyText: { color: p.textMuted, fontSize: 13, textAlign: 'center' },
  card: {
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: p.cardBorder,
    backgroundColor: p.card,
    padding: 13,
    marginBottom: 10,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  folioText: { color: p.text, fontWeight: '800', fontSize: 13.5 },
  statusBadge: { borderRadius: 20, paddingHorizontal: 9, paddingVertical: 3 },
  statusText: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
  rows: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 8 },
  rowItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  rowText: { color: p.textMuted, fontSize: 11.5 },
  oldBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: p.warnSoft,
    borderWidth: 1,
    borderColor: p.warnBorder,
    borderRadius: radii.input,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginTop: 4,
  },
  oldBannerText: { color: p.warnText, fontSize: 11.5, flexShrink: 1 },
});
