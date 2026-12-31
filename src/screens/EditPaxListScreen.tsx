import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Pressable from '../components/Pressable';
import ListaPaginada from '../components/ListaPaginada';
import Esqueleto from '../components/Esqueleto';
import Button from '../components/Button';
import Alert from '../utils/alert';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '../components/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { radii } from '../theme/colors';
import { useTheme, useThemedStyles } from '../context/ThemeContext';
import type { ThemeTokens } from '../theme/themes';
import { getOrderPax, ExistingPaxDTO } from '../api/client';
import { useOfflineLoad, formatSavedAt } from '../utils/useOfflineLoad';
import type { RootStackParamList } from '../navigation/RootNavigator';

import BrandMark from '../components/BrandMark';
import { norm } from '../utils/buscar';
type Props = NativeStackScreenProps<RootStackParamList, 'EditPaxList'>;

/**
 * Lista + buscador de pasajeros ya registrados en la O.S. -- equivalente
 * "modo movil" del boton "Editar" que en la web abre op/modulos/open/edit.php
 * (un formulario gigante con TODOS los pasajeros de la orden a la vez).
 * En ordenes reales con decenas o cientos de pasajeros esa pantalla no
 * tiene sentido en un celular, asi que aqui se busca a la persona y se
 * edita una por una (EditPaxScreen).
 */
type Fila =
  | { kind: 'room'; key: string; num: number; hotel: string; total: number; ref: ExistingPaxDTO }
  | { kind: 'pax'; key: string; item: ExistingPaxDTO; last: boolean };

const esInicioDeHabitacion = (f: Fila) => f.kind !== 'pax';

export default function EditPaxListScreen({ route, navigation }: Props) {
  const p = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { folio, idAirport, folioDisplay, iata, typeAirline } = route.params;

  const [query, setQuery] = useState('');

  const {
    data: items,
    isLoading,
    error,
    offlineSince,
    reload,
    refrescar,
  } = useOfflineLoad(
    `edit_pax_list_${folio}_${idAirport}`,
    () => getOrderPax(folio, idAirport),
    (res) => res.items ?? [],
    [folio, idAirport]
  );

  useFocusEffect(
    useCallback(() => {
      refrescar();
    }, [refrescar])
  );

  const q = norm(query);
  const list = items ?? [];
  const filtered = q ? list.filter((p) => norm(p.name).includes(q)) : list;

  // Acomodados por HABITACION (como en la web): un encabezado por cuarto y abajo sus pasajeros. El numero de cuarto es estable
  // aunque se filtre por nombre.
  const filas = useMemo<Fila[]>(() => {
    const orden: number[] = [];
    const total: Record<number, number> = {};
    list.forEach((x) => {
      if (total[x.id_orders_open] === undefined) { total[x.id_orders_open] = 0; orden.push(x.id_orders_open); }
      total[x.id_orders_open] += 1;
    });
    const out: Fila[] = [];
    const vistos: Record<number, boolean> = {};
    filtered.forEach((x, i) => {
      const r = x.id_orders_open;
      if (!vistos[r]) {
        vistos[r] = true;
        out.push({ kind: 'room', key: 'r' + r, num: orden.indexOf(r) + 1, hotel: x.hotel_name.trim(), total: total[r], ref: x });
      }
      const sig = filtered[i + 1];
      out.push({ kind: 'pax', key: 'p' + x.id, item: x, last: !sig || sig.id_orders_open !== r });
    });
    return out;
  }, [list, filtered]);

  return (
    <LinearGradient colors={p.bg} style={styles.flex}>
      <StatusBar style={p.isDark ? 'light' : 'dark'} />
      <SafeAreaView style={styles.flex}>
        <View style={styles.topBar}>
          <Pressable accessibilityLabel="Volver" style={styles.backBtn} onPress={() => navigation.goBack()} hitSlop={10}>
            <Ionicons name="arrow-back" size={20} color={p.text} />
          </Pressable>
          <View>
            <Text accessibilityRole="header" style={styles.topTitle}>Editar Pasajero</Text>
            <Text style={styles.topSub}>#{folioDisplay}{iata ? ' · ' + iata : ''}</Text>
          </View>
          <BrandMark />
        </View>

        <View style={styles.searchWrap}>
          <Ionicons name="search" size={16} color={p.textMuted} />
          <TextInput accessibilityLabel="Buscar por nombre"
            value={query}
            onChangeText={setQuery}
            placeholder="Buscar por nombre..."
            placeholderTextColor={p.placeholder}
            style={styles.searchInput}
            autoCapitalize="none"
          />
        </View>

        {isLoading ? (
          <Esqueleto />
        ) : error ? (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle" size={18} color={p.dangerText} />
            <Text style={styles.errorText}>{error}</Text>
            <Button title="Reintentar" chico onPress={reload} />
          </View>
        ) : (
          <ListaPaginada
            initialNumToRender={12}
            maxToRenderPerBatch={10}
            windowSize={7}
            removeClippedSubviews
            ListHeaderComponent={
              offlineSince ? (
                <View style={styles.offlineBanner}>
                  <Ionicons name="cloud-offline-outline" size={16} color="#fde68a" />
                  <Text style={styles.offlineBannerText}>
                    Sin conexión: mostrando la lista guardada el {formatSavedAt(offlineSince)}.
                  </Text>
                </View>
              ) : null
            }
            data={filas}
            filtros={q}
            iniciaGrupo={esInicioDeHabitacion}
            keyExtractor={(f) => f.key}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={
              <View style={styles.emptyWrap}>
                <Ionicons name="people-outline" size={26} color={p.textMuted} />
                <Text style={styles.emptyText}>
                  {q ? 'Sin resultados para tu búsqueda.' : 'Esta O.S. no tiene pasajeros registrados.'}
                </Text>
              </View>
            }
            renderItem={({ item: fila }) => {
              if (fila.kind === 'room') {
                const ref = fila.ref;
                return (
                  <View style={styles.roomHead}>
                    <View style={styles.roomBadge}>
                      <Ionicons name="bed-outline" size={14} color={p.onAccent} />
                      <Text style={styles.roomBadgeText}>Hab. {fila.num}</Text>
                    </View>
                    <Text style={styles.roomHotel} numberOfLines={1}>{fila.hotel}</Text>
                    <Text style={styles.roomCount}>{fila.total} pax</Text>
                    <Pressable
                      hitSlop={8}
                      style={styles.roomAdd}
                      onPress={() => {
                        const people = (items ?? []).filter((x) => x.id_orders_open === ref.id_orders_open && x.type !== 'infante').length;
                        // Este boton mete al pasajero en ESTA habitacion: se confirma para que no se use como "agregar pasajero".
                        Alert.alert(
                          `¿Sumar a la Hab. ${fila.num}?`,
                          `El pasajero quedará en la MISMA habitación que ${fila.total === 1 ? 'el pasajero' : `los ${fila.total} pasajeros`} de ${fila.hotel}.\n\nSi viaja aparte (otra habitación), elige "Habitación nueva".`,
                          [
                            { text: 'Cancelar', style: 'cancel' },
                            {
                              text: 'Habitación nueva',
                              onPress: () => navigation.navigate('AddPax', { folio, idAirport, folioDisplay, iata, typeAirline }),
                            },
                            {
                              text: 'Misma habitación',
                              onPress: () =>
                                navigation.navigate('AddPax', {
                                  folio, idAirport, folioDisplay, iata, typeAirline,
                                  room: {
                                    idOrdersOpen: ref.id_orders_open,
                                    idHotel: ref.id_hotel,
                                    hotelName: ref.hotel_name,
                                    ocupation: ref.ocupation,
                                    people,
                                  },
                                }),
                            },
                          ]
                        );
                      }}
                    >
                      <Ionicons name="person-add-outline" size={15} color={p.accentText} />
                      <Text style={styles.roomAddText}>Sumar aquí</Text>
                    </Pressable>
                  </View>
                );
              }
              const item = fila.item;
              return (
              <Pressable
                style={[styles.card, p.shadowCard, styles.cardInRoom]}
                onPress={() =>
                  navigation.navigate('EditPax', { folio, idAirport, folioDisplay, iata, typeAirline, pax: item })
                }
              >
                <View style={styles.cardIcon}>
                  <Ionicons name="person-outline" size={18} color={p.onAccent} />
                </View>
                <View style={styles.cardText}>
                  <Text style={styles.cardName}>{item.name}</Text>
                  <Text style={styles.cardSub}>{item.hotel_name.trim()} · {item.date_out}</Text>
                </View>
                <Ionicons
                  name={item.voucher_img_url ? 'checkmark-circle' : 'alert-circle-outline'}
                  size={16}
                  color={item.voucher_img_url ? p.okText : p.warn}
                  style={{ marginRight: 4 }}
                />
                <Ionicons name="chevron-forward" size={18} color={p.textMuted} />
              </Pressable>
              );
            }}
          />
        )}
      </SafeAreaView>
    </LinearGradient>
  );
}

const makeStyles = (p: ThemeTokens) => StyleSheet.create({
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
    borderWidth: p.isDark ? 0 : 1,
    borderColor: p.inputBorder,
    borderRadius: radii.input,
    paddingHorizontal: 14,
    height: 44,
    marginHorizontal: 16,
    marginBottom: 10,
  },
  searchInput: { flex: 1, color: p.text, fontSize: 14 },
  roomHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14, marginBottom: 6, marginHorizontal: 2 },
  roomBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: p.accentDark, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 4 },
  roomBadgeText: { color: p.onAccent, fontWeight: '900', fontSize: 12 },
  roomHotel: { flex: 1, color: p.text, fontWeight: '800', fontSize: 13 },
  roomCount: { color: p.textMuted, fontSize: 11.5, fontWeight: '700' },
  roomAdd: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderColor: p.accentText, borderRadius: 14, paddingHorizontal: 9, paddingVertical: 4 },
  roomAddText: { color: p.accentText, fontWeight: '800', fontSize: 11.5 },
  cardInRoom: { marginLeft: 10 },
  errorBox: { alignItems: 'center', gap: 10, padding: 30 },
  errorText: { color: p.textMuted, fontSize: 13, textAlign: 'center' },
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
    marginHorizontal: 16,
    marginBottom: 10,
  },
  offlineBannerText: { color: p.warnText, fontSize: 11.5, flexShrink: 1, lineHeight: 16 },
  listContent: { paddingHorizontal: 16, paddingBottom: 30 },
  emptyWrap: { alignItems: 'center', paddingVertical: 60, gap: 8 },
  emptyText: { color: p.textMuted, fontSize: 13, textAlign: 'center' },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: p.cardBorder,
    backgroundColor: p.card,
    padding: 12,
    marginBottom: 10,
  },
  cardIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: p.isDark ? '#2b3f86' : p.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardText: { flex: 1 },
  cardName: { color: p.text, fontWeight: '700', fontSize: 13.5 },
  cardSub: { color: p.textMuted, fontSize: 11.5, marginTop: 2 },
});
