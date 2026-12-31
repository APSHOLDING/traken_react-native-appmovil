import React, { useCallback, useEffect, useState } from 'react';
import Loading from '../components/Loading';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '../components/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { radii } from '../theme/colors';
import { useTheme, useThemedStyles } from '../context/ThemeContext';
import type { ThemeTokens } from '../theme/themes';
import {
  createOrder,
  CreateOrderHotelInput,
  getCreateOrderAirlines,
  getCreateOrderHotels,
  getOrderDetail,
  getCreateOrderOptions,
  NamedOption,
  StationOption,
} from '../api/client';
import SelectField from '../components/SelectField';
import { getCache, saveCache } from '../utils/offlineCache';
import type { RootStackParamList } from '../navigation/RootNavigator';

import BrandMark from '../components/BrandMark';
import EarlyLateChips from '../components/EarlyLateChips';
import { getCachedLogo, refreshLogo } from '../utils/delayLogos';
import type { NoticeLogo } from '../utils/delayNotice';
type Props = NativeStackScreenProps<RootStackParamList, 'CreateOrder'>;

const SC_EVENT_ID = 12;

type HotelRow = { key: string; idHotel: number | null; dispo: string; early?: boolean; late?: boolean };

type CachedOptions = { stations: StationOption[]; events: NamedOption[] };
type CachedCatalog = { airlines: NamedOption[]; hotels: NamedOption[] };

function formatSavedAt(ms: number) {
  const d = new Date(ms);
  return (
    d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short' }) +
    ' ' +
    d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })
  );
}

function todayISO(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  // Fecha LOCAL del telefono: toISOString() usa UTC y desde las 20:00 (PUJ) / 19:00 (CUN) ya devolvia el dia de manana.
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

function nowHHmm(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function toISODate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function toHHmm(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function parseISODate(iso: string): Date {
  const d = new Date(iso + 'T00:00:00');
  return isNaN(d.getTime()) ? new Date() : d;
}

function parseHHmm(hhmm: string): Date {
  const parts = hhmm.split(':');
  const d = new Date();
  d.setHours(parseInt(parts[0], 10) || 0, parseInt(parts[1], 10) || 0, 0, 0);
  return d;
}

const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function formatDateDisplay(iso: string): string {
  const d = parseISODate(iso);
  return `${String(d.getDate()).padStart(2, '0')} ${MESES_CORTOS[d.getMonth()]} ${d.getFullYear()}`;
}

/** A qué día cae la fecha de servicio según el reloj LOCAL del teléfono: 'HOY' | 'MAÑANA' | 'AYER' | 'en N días' | 'hace N días'. */
function relDia(iso: string): string {
  const d = parseISODate(iso);
  const n = new Date();
  const k = Math.round(
    (new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() -
      new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime()) / 86400000,
  );
  if (k === 0) return 'HOY';
  if (k === 1) return 'MAÑANA';
  if (k === -1) return 'AYER';
  return k > 1 ? `en ${k} días` : `hace ${-k} días`;
}

/** Misma regla que op/modulos/create/valida.js: solo el día 1 del mes se
 * permite registrar con fecha del mes anterior; del día 2 en adelante, solo
 * mes actual o futuro. */
function checkDateAllowed(dateStr: string): boolean {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return true;
  const today = new Date();
  const todayDay = today.getDate();
  const todayMonth = today.getMonth();
  const todayYear = today.getFullYear();

  const dinYear = parseInt(parts[0], 10);
  const dinMonth = parseInt(parts[1], 10) - 1;

  let minMonth: number;
  let minYear: number;
  if (todayDay === 1) {
    if (todayMonth === 0) { minMonth = 11; minYear = todayYear - 1; }
    else { minMonth = todayMonth - 1; minYear = todayYear; }
  } else {
    minMonth = todayMonth;
    minYear = todayYear;
  }
  return dinYear * 12 + dinMonth >= minYear * 12 + minMonth;
}

/**
 * Equivalente movil de op/modulos/create/inicio.php + insertNewOrder.php:
 * Aeropuerto -> Evento -> Aerolinea -> Hotel(es) -> fechas/hora -> Crear.
 * Mismo flujo de Servicio de Cortesia (advertencia antes de elegirlo) y de
 * fecha bloqueada (fuera del periodo del mes, con codigo de verificacion
 * para el caso especial) que la web -- el servidor (createOrder.php) valida
 * todo de nuevo, esto solo evita el viaje redondo cuando ya se sabe la
 * respuesta.
 */
export default function CreateOrderScreen({ navigation }: Props) {
  const p = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [isLoadingOptions, setIsLoadingOptions] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [stations, setStations] = useState<StationOption[]>([]);
  const [events, setEvents] = useState<NamedOption[]>([]);

  const [idAirport, setIdAirport] = useState<number | null>(null);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(false);
  const [airlines, setAirlines] = useState<NamedOption[]>([]);
  const [hotelsCatalog, setHotelsCatalog] = useState<NamedOption[]>([]);

  const [flight, setFlight] = useState('');
  const [eventId, setEventId] = useState<number | null>(null);
  const [scConfirmed, setScConfirmed] = useState(false);
  const [showScWarning, setShowScWarning] = useState(false);

  const [airlineId, setAirlineId] = useState<number | null>(null);
  const [hotelRows, setHotelRows] = useState<HotelRow[]>([{ key: 'h0', idHotel: null, dispo: '' }]);

  const [dateIn, setDateIn] = useState(todayISO(0));
  const [dateOut, setDateOut] = useState(todayISO(1));
  const [hour, setHour] = useState(nowHHmm());

  const [isSaving, setIsSaving] = useState(false);
  const [result, setResult] = useState<{ code: string; sc: boolean } | null>(null);
  // Resumen de la O.S. recien creada (como "Detalle ORDEN" de la web). Primero con lo capturado; si el servidor responde, con lo guardado.
  const [resumen, setResumen] = useState<ResumenOS | null>(null);
  const [logo, setLogo] = useState<NoticeLogo>(null);
  // Confirmacion real: despues de crear se consulta al servidor que la O.S. de verdad exista ('ok' / 'fail' / aun verificando).
  const [verif, setVerif] = useState<'ok' | 'fail' | null>(null);
  // Llave unica de esta captura (se renueva al crear otra O.S.): evita duplicar la O.S. si se reintenta tras un corte de señal.
  const idemKeyRef = React.useRef<string>(`os-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);

  const [blocked, setBlocked] = useState<{ label: string; date: string } | null>(null);
  const [blockedCode, setBlockedCode] = useState('');
  const [blockedError, setBlockedError] = useState('');
  const [isVerifyingCode, setIsVerifyingCode] = useState(false);

  const [activePicker, setActivePicker] = useState<'dateIn' | 'dateOut' | 'hour' | null>(null);
  const [optionsOfflineSince, setOptionsOfflineSince] = useState<number | null>(null);
  const [catalogOfflineSince, setCatalogOfflineSince] = useState<number | null>(null);

  const handlePickerChange = (event: DateTimePickerEvent, selected?: Date) => {
    const target = activePicker;
    if (Platform.OS === 'android') setActivePicker(null); // el dialogo nativo de Android se cierra solo
    if (event.type === 'dismissed' || !selected) return;
    if (target === 'dateIn') setDateIn(toISODate(selected));
    else if (target === 'dateOut') setDateOut(toISODate(selected));
    else if (target === 'hour') setHour(toHHmm(selected));
  };

  const OPTIONS_CACHE_KEY = 'create_order_options';

  const loadOptions = useCallback(async () => {
    setIsLoadingOptions(true);
    setLoadError(null);
    try {
      const res = await getCreateOrderOptions();
      if (res.ok) {
        const nextStations = res.stations ?? [];
        const nextEvents = res.events ?? [];
        setStations(nextStations);
        setEvents(nextEvents);
        setOptionsOfflineSince(null);
        if (nextStations.length === 1) setIdAirport(nextStations[0].id);
        await saveCache<CachedOptions>(OPTIONS_CACHE_KEY, { stations: nextStations, events: nextEvents });
      } else {
        setLoadError(res.error ?? 'No se pudo cargar la información.');
      }
    } catch (e) {
      // Sin señal: Crear O.S. necesita conexión para guardar la orden de
      // todos modos (el folio se asigna en el servidor), pero al menos se
      // puede seguir viendo/revisando el formulario con los catalogos de la
      // ultima vez que sí hubo internet, en vez de una pantalla vacía.
      const cached = await getCache<CachedOptions>(OPTIONS_CACHE_KEY);
      if (cached) {
        setStations(cached.data.stations);
        setEvents(cached.data.events);
        setOptionsOfflineSince(cached.savedAt);
        if (cached.data.stations.length === 1) setIdAirport(cached.data.stations[0].id);
      } else {
        setLoadError('Sin conexión y sin datos guardados todavía.');
      }
    } finally {
      setIsLoadingOptions(false);
    }
  }, []);

  useEffect(() => {
    loadOptions();
  }, [loadOptions]);

  useEffect(() => {
    if (!idAirport) return;
    const cacheKey = `create_order_catalog_${idAirport}`;
    setAirlineId(null);
    setHotelRows([{ key: 'h0', idHotel: null, dispo: '' }]);
    setIsLoadingCatalog(true);
    setCatalogOfflineSince(null);
    Promise.all([getCreateOrderAirlines(idAirport), getCreateOrderHotels(idAirport)])
      .then(async ([airlinesRes, hotelsRes]) => {
        const nextAirlines = airlinesRes.ok ? airlinesRes.airlines ?? [] : [];
        const nextHotels = hotelsRes.ok ? hotelsRes.hotels ?? [] : [];
        setAirlines(nextAirlines);
        setHotelsCatalog(nextHotels);
        if (airlinesRes.ok && hotelsRes.ok) {
          await saveCache<CachedCatalog>(cacheKey, { airlines: nextAirlines, hotels: nextHotels });
        }
      })
      .catch(async () => {
        const cached = await getCache<CachedCatalog>(cacheKey);
        if (cached) {
          setAirlines(cached.data.airlines);
          setHotelsCatalog(cached.data.hotels);
          setCatalogOfflineSince(cached.savedAt);
        } else {
          setAirlines([]);
          setHotelsCatalog([]);
        }
      })
      .finally(() => setIsLoadingCatalog(false));
  }, [idAirport]);

  const resetForm = () => {
    idemKeyRef.current = `os-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    setFlight('');
    setEventId(null);
    setScConfirmed(false);
    setAirlineId(null);
    setHotelRows([{ key: 'h0', idHotel: null, dispo: '' }]);
    setDateIn(todayISO(0));
    setDateOut(todayISO(1));
    setHour(nowHHmm());
    setResult(null);
    setResumen(null);
    setLogo(null);
  };

  const selectEvent = (id: number) => {
    if (id === SC_EVENT_ID && !scConfirmed) {
      setEventId(id);
      setShowScWarning(true);
      return;
    }
    setEventId(id);
  };

  const cancelSc = () => {
    setShowScWarning(false);
    setEventId(null);
    setScConfirmed(false);
  };

  const confirmSc = () => {
    setScConfirmed(true);
    setShowScWarning(false);
  };

  const addHotelRow = () => {
    setHotelRows((rows) => [...rows, { key: `h${rows.length}${Date.now()}`, idHotel: null, dispo: '' }]);
  };

  const removeHotelRow = (key: string) => {
    setHotelRows((rows) => (rows.length > 1 ? rows.filter((r) => r.key !== key) : rows));
  };

  const updateHotelRow = (key: string, patch: Partial<HotelRow>) => {
    setHotelRows((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  };

  const buildHotelsPayload = (): CreateOrderHotelInput[] | null => {
    const out: CreateOrderHotelInput[] = [];
    for (const r of hotelRows) {
      const dispoNum = parseInt(r.dispo, 10);
      if (!r.idHotel || !dispoNum || dispoNum <= 0) return null;
      out.push({ id_hotel: r.idHotel, dispo: dispoNum, early: !!r.early, late: !!r.late });
    }
    return out.length > 0 ? out : null;
  };

  const canSubmit =
    !!idAirport && flight.trim() !== '' && !!eventId && !!airlineId && !!dateIn && !!dateOut && !!hour && !isSaving;

  // Qué falta para poder crear (se muestra encima del botón CREAR para que no quede "apagado" sin explicación)
  const faltanCampos: string[] = [];
  if (!idAirport) faltanCampos.push('el aeropuerto');
  if (idAirport && flight.trim() === '') faltanCampos.push('el número de vuelo');
  if (idAirport && !eventId) faltanCampos.push('el motivo de la operación');
  if (idAirport && !airlineId) faltanCampos.push('la aerolínea (al elegirla ya puedes agregar los hoteles)');
  if (idAirport && airlineId && buildHotelsPayload() === null) faltanCampos.push('el hotel y su disponibilidad');

  const doCreate = async (codigoVerif?: string) => {
    if (!idAirport || !eventId || !airlineId) return;
    const hotelsPayload = buildHotelsPayload();
    if (!hotelsPayload) {
      Alert.alert('Faltan hoteles', 'Elige un hotel y una disponibilidad válida (mayor a 0) en cada fila.');
      return;
    }

    try {
      const res = await createOrder({
        id_airport: idAirport,
        flight: flight.trim(),
        event: eventId,
        airline: airlineId,
        date_in: dateIn,
        date_out: dateOut,
        hour,
        hotels: hotelsPayload,
        codigo_verif: codigoVerif,
      }, idemKeyRef.current);

      if (!res.ok && res.error === 'fecha_bloqueada') {
        if (codigoVerif) {
          setBlockedError(res.msg && !/fuera del periodo/i.test(res.msg) ? res.msg : 'Código incorrecto. Se envió una alerta y la O.S. no se guardó.');
        } else {
          setBlocked({ label: 'fecha de entrada', date: dateIn });
        }
        return;
      }

      if (!res.ok) {
        Alert.alert('No se pudo crear la O.S.', res.error ?? res.msg ?? 'Intenta de nuevo.');
        return;
      }

      setBlocked(null);
      setBlockedCode('');
      setBlockedError('');
      setResult({ code: res.code ?? '', sc: !!res.sc });
      setVerif(null);
      const airlineName = airlines.find((a) => a.id === airlineId)?.name ?? '';
      setResumen({
        airline: airlineName,
        hotels: hotelsPayload
          .map((h) => hotelsCatalog.find((c) => c.id === h.id_hotel)?.name)
          .filter((n): n is string => !!n),
        flight: flight.trim(),
        event: events.find((e) => e.id === eventId)?.name ?? '',
        status: 'open',
        dateIn,
        dateOut,
        hour,
      });
      setLogo(null);
      if (airlineName) {
        getCachedLogo(airlineName).then((l) => l && setLogo(l)).catch(() => {});
        refreshLogo(airlineName).then((l) => l && setLogo(l)).catch(() => {});
      }
      if (res.folio) {
        getOrderDetail(res.folio, idAirport)
          .then((d) => {
            setVerif(d.ok && d.order ? 'ok' : 'fail');
            const o = d.order;
            if (d.ok && o) {
              setResumen((prev) => ({
                airline: o.airline || prev?.airline || '',
                hotels: o.hotels?.length ? o.hotels : prev?.hotels ?? [],
                flight: o.flight ?? prev?.flight ?? '',
                event: o.event_name ?? prev?.event ?? '',
                status: o.status || prev?.status || '',
                dateIn: o.date_in ?? prev?.dateIn ?? '',
                dateOut: o.date_out ?? prev?.dateOut ?? '',
                hour: o.hour ?? prev?.hour ?? '',
              }));
            }
          })
          .catch(() => setVerif('fail'));
      }
    } catch (e) {
      if (codigoVerif) {
        setBlockedError('Sin conexión. Intenta de nuevo.');
      } else {
        Alert.alert(
          'Sin conexión',
          'No hubo respuesta del servidor. Crear una O.S. necesita internet. Si vuelves a tocar CREAR no se duplica: si ya se había creado, te muestra esa misma.'
        );
      }
    }
  };

  const handleSubmit = async () => {
    if (!canSubmit) return;

    if (eventId !== SC_EVENT_ID) {
      if (!checkDateAllowed(dateIn)) { setBlocked({ label: 'fecha de entrada', date: dateIn }); return; }
      if (!checkDateAllowed(dateOut)) { setBlocked({ label: 'fecha de salida', date: dateOut }); return; }
    }

    // Seguro anti-error de fecha: si la entrada NO es hoy (segun el reloj del telefono), se pide confirmar antes de crear.
    if (dateIn !== todayISO(0)) {
      const seguir = await new Promise<boolean>((resolve) =>
        Alert.alert(
          'Revisa las fechas',
          `Hoy es ${formatDateDisplay(todayISO(0))}, pero la O.S. tiene entrada ${formatDateDisplay(dateIn)} y salida ${formatDateDisplay(dateOut)}. ¿Es correcto?`,
          [
            { text: 'Corregir', style: 'cancel', onPress: () => resolve(false) },
            { text: 'Sí, crear', onPress: () => resolve(true) },
          ],
          { cancelable: false }
        )
      );
      if (!seguir) return;
    }

    setIsSaving(true);
    try {
      await doCreate();
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmitWithCode = async () => {
    setBlockedError('');
    setIsVerifyingCode(true);
    try {
      await doCreate(blockedCode);
    } finally {
      setIsVerifyingCode(false);
    }
  };

  if (result) {
    return (
      <LinearGradient colors={p.bg} style={styles.flex}>
        <StatusBar style={p.isDark ? 'light' : 'dark'} />
        <SafeAreaView style={styles.flex}>
          <ScrollView contentContainerStyle={styles.resultWrap}>
            {result.sc ? (
              <View style={[styles.resultCard, styles.resultCardWarn]}>
                <Text style={styles.resultIcon}>⚠️</Text>
                <Text style={styles.resultCode}>ORDEN #{result.code}</Text>
                <Text style={styles.resultText}>
                  Orden registrada como <Text style={{ fontWeight: '800' }}>Servicio de Cortesía</Text>. Pendiente de
                  validación por supervisor. Se envió notificación al validador.
                </Text>
              </View>
            ) : (
              <View style={[styles.resultCard, styles.resultCardOk]}>
                <Ionicons name="checkmark-circle" size={44} color={p.ok} />
                <Text style={styles.resultCode}>ORDEN #{result.code}</Text>
              </View>
            )}
            {resumen && (
              <View style={[styles.detCard, p.shadowCard]}>
                {logo ? (
                  <View style={styles.detLogoBox}>
                    <Image
                      source={{ uri: logo.uri }}
                      style={{ width: '62%', aspectRatio: logo.w / logo.h, maxHeight: 64 }}
                      resizeMode="contain"
                    />
                  </View>
                ) : null}
                <DetRow icon="airplane-outline" label="Aerolínea" value={resumen.airline} />
                <DetRow icon="bed-outline" label={resumen.hotels.length > 1 ? 'Hoteles' : 'Hotel'} value={resumen.hotels.join(', ')} />
                <DetRow icon="ticket-outline" label="Vuelo" value={resumen.flight} />
                <DetRow icon="alert-circle-outline" label="Evento" value={resumen.event} />
                <DetRow icon="radio-button-on-outline" label="Estado" value={resumen.status === 'open' ? 'Abierta' : resumen.status} />
                <DetRow
                  icon="calendar-outline"
                  label="Fecha"
                  value={[fmtFecha(resumen.dateIn), resumen.dateOut && resumen.dateOut.slice(0, 10) !== resumen.dateIn.slice(0, 10) ? '→ ' + fmtFecha(resumen.dateOut) : '', resumen.hour ? '· ' + resumen.hour.slice(0, 5) : ''].filter(Boolean).join(' ')}
                  last
                />
              </View>
            )}
            {verif === 'ok' ? (
              <Text style={{ color: p.ok, fontWeight: '800', textAlign: 'center' }}>✓ Verificada en el servidor: ya aparece en Traken.</Text>
            ) : verif === 'fail' ? (
              <Text style={{ color: p.warnText, fontWeight: '800', textAlign: 'center' }}>
                ⚠️ No pudimos confirmar que se guardó. Revisa en «O.S. abiertas» antes de dar por hecho; si no aparece, créala de nuevo.
              </Text>
            ) : (
              <Text style={{ color: p.textMuted, textAlign: 'center' }}>Verificando en el servidor…</Text>
            )}
            <Pressable style={styles.resultBtn} onPress={resetForm}>
              <Text style={styles.resultBtnText}>Crear otra O.S.</Text>
            </Pressable>
            <Pressable style={styles.resultBtnGhost} onPress={() => navigation.navigate('OpenOrders')}>
              <Text style={styles.resultBtnGhostText}>Ver Órdenes Abiertas</Text>
            </Pressable>
          </ScrollView>
        </SafeAreaView>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={p.bg} style={styles.flex}>
      <StatusBar style={p.isDark ? 'light' : 'dark'} />
      <SafeAreaView style={styles.flex}>
        <View style={styles.topBar}>
          <Pressable style={styles.backBtn} onPress={() => navigation.goBack()} hitSlop={10}>
            <Ionicons name="arrow-back" size={20} color={p.text} />
          </Pressable>
          <Text style={styles.topTitle}>Crear O.S.</Text>
          <BrandMark />
        </View>

        {isLoadingOptions ? (
          <Loading style={{ marginTop: 40 }} />
        ) : loadError ? (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle" size={18} color={p.dangerText} />
            <Text style={styles.errorText}>{loadError}</Text>
            <Pressable style={styles.retryBtn} onPress={loadOptions}>
              <Text style={styles.retryText}>Reintentar</Text>
            </Pressable>
          </View>
        ) : (
          <KeyboardAvoidingView behavior="padding" style={styles.flex}>
            <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
              <LinearGradient
                colors={[p.accent, p.accentDark]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.heroCard}
              >
                <View style={styles.heroIcon}>
                  <Ionicons name="document-text" size={26} color="#fff" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.heroTitle}>Crear O.S.</Text>
                  <Text style={styles.heroSub}>Registra una nueva Orden de Servicio</Text>
                </View>
              </LinearGradient>

              {optionsOfflineSince ? (
                <View style={styles.offlineBanner}>
                  <Ionicons name="cloud-offline-outline" size={16} color={p.warnText} />
                  <Text style={styles.offlineBannerText}>
                    Sin conexión: mostrando aeropuertos y eventos guardados el {formatSavedAt(optionsOfflineSince)}.
                    Necesitas internet para poder crear la O.S.
                  </Text>
                </View>
              ) : catalogOfflineSince ? (
                <View style={styles.offlineBanner}>
                  <Ionicons name="cloud-offline-outline" size={16} color={p.warnText} />
                  <Text style={styles.offlineBannerText}>
                    Sin conexión: mostrando aerolíneas y hoteles guardados el {formatSavedAt(catalogOfflineSince)}.
                    Necesitas internet para poder crear la O.S.
                  </Text>
                </View>
              ) : null}

              <SectionCard icon="airplane" title="Operación">
              <FieldLabel text="Aeropuerto" />
              {stations.length === 0 ? (
                <Text style={styles.noRooms}>No tienes estaciones asignadas.</Text>
              ) : (
                <SelectField
                  label="Aeropuerto"
                  placeholder="Seleccionar aeropuerto"
                  options={stations.map((s) => ({ id: s.id, label: s.name }))}
                  selectedId={idAirport}
                  onSelect={setIdAirport}
                />
              )}

              <FieldLabel text="Número de Vuelo" />
              <TextInput
                value={flight}
                onChangeText={setFlight}
                placeholder="# Vuelo"
                placeholderTextColor={p.placeholder}
                style={styles.input}
                autoCapitalize="characters"
              />

              <FieldLabel text="Tipo de Evento" />
              <SelectField
                label="Tipo de Evento"
                placeholder="Seleccionar evento"
                options={events.map((e) => ({ id: e.id, label: e.name }))}
                selectedId={eventId}
                onSelect={selectEvent}
              />
              </SectionCard>

              {idAirport ? (
                <SectionCard icon="business" title="Aerolínea y hoteles">
                {isLoadingCatalog ? (
                  <ActivityIndicator color={p.accentText} style={{ marginTop: 16 }} />
                ) : (
                  <>
                    <FieldLabel text="Aerolínea" />
                    {airlines.length === 0 ? (
                      <Text style={styles.noRooms}>Esta estación no tiene aerolíneas activas.</Text>
                    ) : (
                      <SelectField
                        label="Aerolínea"
                        placeholder="Seleccionar aerolínea"
                        emptyText="No hay aerolíneas activas en esta estación. Pide al área de IT que la active en el administrador de Traken."
                        options={airlines.map((a) => ({ id: a.id, label: a.name }))}
                        selectedId={airlineId}
                        onSelect={setAirlineId}
                      />
                    )}

                    <FieldLabel text="Hoteles" />
                    {hotelsCatalog.length === 0 ? (
                      <Text style={styles.noRooms}>Esta estación no tiene hoteles activos.</Text>
                    ) : (
                      hotelRows.map((row, idx) => (
                        <View key={row.key} style={styles.hotelRow}>
                          <View style={styles.hotelRowTop}>
                            <Text style={styles.hotelRowLabel}>Hotel {idx + 1}</Text>
                            {hotelRows.length > 1 && (
                              <Pressable onPress={() => removeHotelRow(row.key)} hitSlop={8}>
                                <Ionicons name="close-circle" size={18} color={p.dangerText} />
                              </Pressable>
                            )}
                          </View>
                          <SelectField
                            label={`Hotel ${idx + 1}`}
                            placeholder="Seleccionar hotel"
                            options={hotelsCatalog.map((h) => ({ id: h.id, label: h.name.trim() }))}
                            selectedId={row.idHotel}
                            onSelect={(id) => updateHotelRow(row.key, { idHotel: id })}
                          />
                          <TextInput
                            value={row.dispo}
                            onChangeText={(v) => updateHotelRow(row.key, { dispo: v })}
                            placeholder="Disponibilidad (# de cuartos)"
                            placeholderTextColor={p.placeholder}
                            keyboardType="number-pad"
                            style={[styles.input, { marginTop: 8 }]}
                          />
                          <EarlyLateChips early={!!row.early} late={!!row.late} onChange={(patch) => updateHotelRow(row.key, patch)} />
                        </View>
                      ))
                    )}
                    {hotelsCatalog.length > 0 && (
                      <Pressable style={styles.addHotelBtn} onPress={addHotelRow}>
                        <Ionicons name="add-circle-outline" size={16} color={p.accentText} />
                        <Text style={styles.addHotelText}>Agregar otro hotel</Text>
                      </Pressable>
                    )}
                  </>
                )}
                </SectionCard>
              ) : null}

              <SectionCard icon="calendar" title="Fechas y hora">
                <View style={styles.rowTwo}>
                  <View style={{ flex: 1 }}>
                    <FieldLabel text="Fecha Entrada" />
                    <Pressable style={styles.pickerField} onPress={() => setActivePicker('dateIn')}>
                      <Ionicons name="calendar-outline" size={16} color={p.accentText} />
                      <Text style={styles.pickerFieldText}>{formatDateDisplay(dateIn)}</Text>
                    </Pressable>
                  </View>
                  <View style={{ flex: 1 }}>
                    <FieldLabel text="Fecha Salida" />
                    <Pressable style={styles.pickerField} onPress={() => setActivePicker('dateOut')}>
                      <Ionicons name="calendar-outline" size={16} color={p.accentText} />
                      <Text style={styles.pickerFieldText}>{formatDateDisplay(dateOut)}</Text>
                    </Pressable>
                  </View>
                </View>
                <Text style={{ fontSize: 12, marginTop: 6, color: relDia(dateIn) === 'HOY' ? p.accentText : '#b45309' }}>
                  {`El servicio será ${relDia(dateIn)} (${formatDateDisplay(dateIn)}). La fecha es del servicio, no de hoy.`}
                </Text>

                <FieldLabel text="Hora Pick Up" />
                <Pressable style={styles.pickerField} onPress={() => setActivePicker('hour')}>
                  <Ionicons name="time-outline" size={16} color={p.accentText} />
                  <Text style={styles.pickerFieldText}>{hour} hrs.</Text>
                </Pressable>
              </SectionCard>

              {faltanCampos.length > 0 && !isSaving && (
                <View style={styles.faltaBox}>
                  <Ionicons name="information-circle" size={18} color={p.warnText} />
                  <Text style={styles.faltaText}>Para crear la O.S. falta elegir: {faltanCampos.join(', ')}.</Text>
                </View>
              )}

              <Pressable
                style={[styles.submitBtn, !canSubmit && styles.submitBtnDisabled]}
                onPress={handleSubmit}
                disabled={!canSubmit}
              >
                {isSaving ? (
                  <ActivityIndicator color={p.onAccent} />
                ) : (
                  <>
                    <Ionicons name="checkmark-circle" size={20} color={p.onAccent} />
                    <Text style={styles.submitText}>CREAR</Text>
                  </>
                )}
              </Pressable>
            </ScrollView>
          </KeyboardAvoidingView>
        )}
      </SafeAreaView>

      {/* Modal: advertencia Servicio de Cortesía */}
      <Modal visible={showScWarning} transparent animationType="fade" onRequestClose={cancelSc}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={[styles.modalHeader, { backgroundColor: '#92400e' }]}>
              <Text style={styles.modalHeaderIcon}>⚠️</Text>
              <Text style={styles.modalHeaderTitle}>Servicio de Cortesía</Text>
              <Text style={styles.modalHeaderSub}>Registro fuera del período establecido</Text>
            </View>
            <View style={styles.modalBody}>
              <Text style={styles.modalText}>
                Estás registrando esta O.S. como <Text style={{ fontWeight: '800' }}>Servicio de Cortesía (SC)</Text>, lo
                que indica que el servicio fue prestado fuera del período permitido de registro normal.
              </Text>
              <View style={styles.modalNote}>
                <Text style={styles.modalNoteText}>
                  Al confirmar, la O.S. se creará y se enviará automáticamente una notificación a Calidad y Gerencia
                  para su validación o cancelación.
                </Text>
              </View>
              <View style={styles.modalActions}>
                <Pressable style={styles.modalBtnGhost} onPress={cancelSc}>
                  <Text style={styles.modalBtnGhostText}>Cancelar</Text>
                </Pressable>
                <Pressable style={styles.modalBtnWarn} onPress={confirmSc}>
                  <Text style={styles.modalBtnWarnText}>Sí, registrar de todas formas</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal: fecha bloqueada (fuera de periodo) */}
      <Modal visible={!!blocked} transparent animationType="fade" onRequestClose={() => setBlocked(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={[styles.modalHeader, { backgroundColor: '#b91c1c' }]}>
              <Text style={styles.modalHeaderIcon}>🚫</Text>
              <Text style={styles.modalHeaderTitle}>No se puede crear la O.S.</Text>
              <Text style={styles.modalHeaderSub}>Fecha fuera del período permitido</Text>
            </View>
            <View style={styles.modalBody}>
              <Text style={styles.modalText}>
                La {blocked?.label} ({blocked?.date}) pertenece a un mes que ya no está habilitado para registrar
                Órdenes de Servicio.
              </Text>
              <View style={[styles.modalNote, { backgroundColor: '#fef2f2', borderLeftColor: '#ef4444' }]}>
                <Text style={[styles.modalNoteText, { color: '#7f1d1d' }]}>
                  Regla de cierre mensual: día 1 del mes se permiten O.S. del mes anterior. Del día 2 en adelante,
                  solo mes actual o futuro.
                </Text>
              </View>
              <Text style={styles.modalLabel}>¿Tienes autorización especial? Ingresa el código de verificación:</Text>
              <TextInput
                value={blockedCode}
                onChangeText={setBlockedCode}
                placeholder="Código de verificación"
                placeholderTextColor={p.placeholder}
                secureTextEntry
                style={styles.modalInput}
              />
              {!!blockedError && <Text style={styles.modalError}>{blockedError}</Text>}
              <View style={styles.modalActions}>
                <Pressable
                  style={styles.modalBtnGhost}
                  onPress={() => {
                    setBlocked(null);
                    setBlockedCode('');
                    setBlockedError('');
                  }}
                >
                  <Text style={styles.modalBtnGhostText}>Cancelar</Text>
                </Pressable>
                <Pressable style={styles.modalBtnDark} onPress={handleSubmitWithCode} disabled={isVerifyingCode}>
                  {isVerifyingCode ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.modalBtnDarkText}>Continuar con código</Text>
                  )}
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* Selector nativo de fecha/hora (el mismo picker del sistema operativo,
          en vez de escribir "YYYY-MM-DD" a mano -- mas intuitivo y sin
          errores de formato). En Android el dialogo se cierra solo al elegir;
          en iOS se muestra como rueda dentro de una hoja con boton "Listo". */}
      {activePicker && Platform.OS === 'android' && (
        <DateTimePicker
          value={activePicker === 'hour' ? parseHHmm(hour) : parseISODate(activePicker === 'dateIn' ? dateIn : dateOut)}
          mode={activePicker === 'hour' ? 'time' : 'date'}
          is24Hour
          display="default"
          onChange={handlePickerChange}
        />
      )}
      {Platform.OS === 'ios' && (
        <Modal visible={!!activePicker} transparent animationType="slide" onRequestClose={() => setActivePicker(null)}>
          <View style={styles.iosPickerOverlay}>
            <View style={styles.iosPickerSheet}>
              <Pressable style={styles.iosPickerDone} onPress={() => setActivePicker(null)}>
                <Text style={styles.iosPickerDoneText}>Listo</Text>
              </Pressable>
              {activePicker && (
                <DateTimePicker
                  value={activePicker === 'hour' ? parseHHmm(hour) : parseISODate(activePicker === 'dateIn' ? dateIn : dateOut)}
                  mode={activePicker === 'hour' ? 'time' : 'date'}
                  is24Hour
                  display="spinner"
                  onChange={handlePickerChange}
                />
              )}
            </View>
          </View>
        </Modal>
      )}
    </LinearGradient>
  );
}

/** Tarjeta de seccion (como el "fieldset" de la web): icono + titulo y los campos dentro. */
function SectionCard({
  icon,
  title,
  children,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  title: string;
  children: React.ReactNode;
}) {
  const p = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.sectionCard}>
      <View style={styles.sectionHead}>
        <View style={styles.sectionIcon}>
          <Ionicons name={icon} size={16} color={p.accentText} />
        </View>
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

function FieldLabel({ text }: { text: string }) {
  const p = useTheme();
  const styles = useThemedStyles(makeStyles);
  return <Text style={styles.fieldLabel}>{text}</Text>;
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
  topTitle: { color: p.text, fontSize: 15, fontWeight: '800' },
  content: { padding: 16, paddingBottom: 50, gap: 14 },
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 22,
    padding: 16,
    shadowColor: p.accentDark,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: p.isDark ? 0.35 : 0.25,
    shadowRadius: 14,
    elevation: 6,
  },
  heroIcon: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { color: '#ffffff', fontSize: 19, fontWeight: '800', letterSpacing: -0.2 },
  heroSub: { color: 'rgba(255,255,255,0.82)', fontSize: 12.5, marginTop: 2 },
  sectionCard: {
    backgroundColor: p.card,
    borderWidth: 1,
    borderColor: p.cardBorder,
    borderRadius: 22,
    padding: 16,
    paddingTop: 14,
    ...(p.isDark ? {} : p.shadowCard),
  },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 2 },
  sectionIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: p.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: { color: p.text, fontSize: 15, fontWeight: '800', letterSpacing: -0.1 },
  rowTwo: { flexDirection: 'row', gap: 10 },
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
    marginBottom: 14,
  },
  offlineBannerText: { color: p.warnText, fontSize: 11.5, flexShrink: 1, lineHeight: 16 },
  noRooms: { color: p.textMuted, fontSize: 13, marginBottom: 8 },
  faltaBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: p.warnSoft,
    borderWidth: 1,
    borderColor: p.warnBorder,
    borderRadius: radii.input,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  faltaText: { color: p.warnText, fontSize: 13, fontWeight: '700', flexShrink: 1, lineHeight: 18 },
  fieldLabel: {
    color: p.textMuted,
    fontSize: 11.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 14,
    marginBottom: 7,
  },
  input: {
    backgroundColor: p.inputBg,
    borderRadius: radii.input,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: p.isDark ? 'transparent' : p.inputBorder,
    height: 46,
    color: p.text,
    fontSize: 14,
  },
  pickerField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: p.inputBg,
    borderRadius: radii.input,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: p.isDark ? 'transparent' : p.inputBorder,
    height: 46,
  },
  pickerFieldText: { color: p.text, fontSize: 14, fontWeight: '700' },
  iosPickerOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: p.overlay },
  iosPickerSheet: { backgroundColor: '#fff', borderTopLeftRadius: 18, borderTopRightRadius: 18, paddingBottom: 20 },
  iosPickerDone: { alignItems: 'flex-end', paddingHorizontal: 18, paddingVertical: 12 },
  iosPickerDoneText: { color: p.accentText, fontWeight: '800', fontSize: 15 },
  hotelRow: {
    backgroundColor: p.card,
    borderWidth: 1,
    borderColor: p.cardBorder,
    borderRadius: radii.card,
    padding: 12,
    marginBottom: 10,
    ...(p.isDark ? {} : p.shadowCard),
  },
  hotelRowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  hotelRowLabel: { color: p.textMuted, fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
  addHotelBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2, marginBottom: 6 },
  addHotelText: { color: p.accentText, fontWeight: '700', fontSize: 12.5 },
  submitBtn: {
    backgroundColor: p.accent,
    borderRadius: radii.button,
    height: 56,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    shadowColor: p.accentDark,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  submitBtnDisabled: { opacity: 0.5 },
  submitText: { color: p.onAccent, fontWeight: '900', fontSize: 15, letterSpacing: 0.5 },

  resultWrap: { flexGrow: 1, padding: 20, justifyContent: 'center', gap: 14 },
  detCard: {
    backgroundColor: p.card,
    borderWidth: 1,
    borderColor: p.cardBorder,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  detLogoBox: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    marginTop: 8,
    marginBottom: 4,
  },
  detRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 10 },
  detRowLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: p.divider },
  detIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: p.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detLabel: { color: p.textMuted, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4 },
  detValue: { color: p.text, fontSize: 14.5, fontWeight: '600', marginTop: 1 },
  resultCard: { borderRadius: 18, padding: 26, alignItems: 'center', gap: 10 },
  resultCardOk: { backgroundColor: p.okSoft, borderWidth: 1, borderColor: p.okBorder },
  resultCardWarn: { backgroundColor: p.warnSoft, borderWidth: 1, borderColor: p.warnBorder },
  resultIcon: { fontSize: 34 },
  resultCode: { color: p.text, fontSize: 20, fontWeight: '900', letterSpacing: 0.5 },
  resultText: { color: p.textMuted, fontSize: 13, textAlign: 'center', lineHeight: 19 },
  resultBtn: {
    backgroundColor: p.accent,
    borderRadius: radii.button,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultBtnText: { color: p.onAccent, fontWeight: '800', fontSize: 14.5 },
  resultBtnGhost: {
    borderWidth: 1,
    borderColor: p.cardBorder,
    borderRadius: radii.button,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultBtnGhostText: { color: p.text, fontWeight: '700', fontSize: 13.5 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.72)', alignItems: 'center', justifyContent: 'center', padding: 16 },
  modalCard: { backgroundColor: '#fff', borderRadius: 18, width: '100%', maxWidth: 420, overflow: 'hidden' },
  modalHeader: { padding: 22, alignItems: 'center' },
  modalHeaderIcon: { fontSize: 34 },
  modalHeaderTitle: { color: '#fff', fontSize: 16, fontWeight: '900', marginTop: 8, textAlign: 'center' },
  modalHeaderSub: { color: 'rgba(255,255,255,0.8)', fontSize: 11.5, marginTop: 3 },
  modalBody: { padding: 20 },
  modalText: { color: '#1e293b', fontSize: 13.5, lineHeight: 20, marginBottom: 14 },
  modalNote: { backgroundColor: '#fffbeb', borderLeftWidth: 4, borderLeftColor: '#f59e0b', borderRadius: 8, padding: 12, marginBottom: 16 },
  modalNoteText: { color: '#92400e', fontSize: 11.5, lineHeight: 17 },
  modalLabel: { color: '#334155', fontSize: 12, fontWeight: '700', marginBottom: 6 },
  modalInput: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 14,
    height: 46,
    fontSize: 14,
    color: '#0f172a',
  },
  modalError: { color: '#dc2626', fontSize: 11.5, fontWeight: '700', marginTop: 6 },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 18 },
  modalBtnGhost: { flex: 1, backgroundColor: '#f1f5f9', borderRadius: 10, paddingVertical: 13, alignItems: 'center' },
  modalBtnGhostText: { color: '#475569', fontWeight: '700', fontSize: 12.5 },
  modalBtnWarn: { flex: 2, backgroundColor: '#d97706', borderRadius: 10, paddingVertical: 13, alignItems: 'center' },
  modalBtnWarnText: { color: '#fff', fontWeight: '700', fontSize: 12.5 },
  modalBtnDark: { flex: 2, backgroundColor: '#0f172a', borderRadius: 10, paddingVertical: 13, alignItems: 'center', justifyContent: 'center' },
  modalBtnDarkText: { color: '#fff', fontWeight: '700', fontSize: 12.5 },
});

type ResumenOS = {
  airline: string;
  hotels: string[];
  flight: string;
  event: string;
  status: string;
  dateIn: string;
  dateOut: string;
  hour: string;
};

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
function fmtFecha(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
  return m ? `${Number(m[3])} ${MESES[Number(m[2]) - 1]} ${m[1]}` : iso;
}

function DetRow({ icon, label, value, last }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; value: string; last?: boolean }) {
  const p = useTheme();
  const styles = useThemedStyles(makeStyles);
  if (!value) return null;
  return (
    <View style={[styles.detRow, !last && styles.detRowLine]}>
      <View style={styles.detIcon}>
        <Ionicons name={icon} size={16} color={p.accentText} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.detLabel}>{label}</Text>
        <Text style={styles.detValue}>{value}</Text>
      </View>
    </View>
  );
}
