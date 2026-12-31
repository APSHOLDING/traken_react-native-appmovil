export type DatosSoporte = { nombre: string; pnr: string; voucher: string };

// Palabras impresas en vouchers, pases y pasaportes que nunca son parte de un nombre.
const NO_ES_NOMBRE = new RegExp(
  '\\b(' +
    'AIRLINES?|AIRFRANCE|AIR|AMERICAN|EAGLE|UNITED|DELTA|COPA|COPAAIRLINES|IBERIA|AEROMEXICO|AVIANCA|KLM|EMIRATES|FLAIR|VIVA|LUFTHANSA|BRITISH|AIRWAYS|' +
    'STAR|ALLIANCE|MEMBER|SKY|PRIORITY|ONEWORLD|HOTEL|VOUCHER|SERVICE|CUSTOMER|AUTHORIZATION|AUTORIZACION|SERVICIOS?|BONO|HTR|OTROS|ALOJAMIENTO|' +
    'PASSENGERS?|PASAJEROS?|PASSPORT|PASAPORTE|PASSEPORT|REISEPASS|ESTADOS|UNIDOS|STATES|MEXICANOS|REPUBLICA?|REPUBLIC|REPUBLIQUE|MEXICO|CITY|CANCUN|PANAMA|MERIDA|MONTERREY|GUADALAJARA|' +
    'NAME|NOMBRES?|APELLIDOS?|SURNAME|GIVEN|NOM|TITULAR|ACOMPANANTES|HABITACION|DATOS|SOLICITUD(?:ES)?|PROTECCION|FECHA|DATE|PLACE|LUGAR|AUTHORITY|AUTORIDAD|NATIONALITY|NACIONALIDAD|' +
    'FLIGHT|VUELO|VOL|FROM|TO|GATE|PORTE|SALA|ZONE|ZONA|SEAT|ASIENTO|SIEGE|CLASS|CLASE|TERMINAL|TIME|HORA|BOARDING|EMBARQUEMENT|PASS|CARTE|CLOSED|CLOSURE|CLOTURE|ARRIVAL|ARRIVEE|DEPART|DEPARTURE|' +
    'BOOKING|RESERVATION|RESERVA|TICKET|BILLET|ETICKET|OPERATED|OPERADO|ISSUED?|ISSUE|EMITIDO|VALID|TRAVEL|ROOM|GUEST|NIGHT|STAY|TAX|RATES?|CONFO|FRONT|DESK|VENDOR|ATTN|AMOUNT|PAYMENT|METHOD|INVOICE|' +
    'EQUIVALENT|USD|MXN|TERMS|CONDITIONS|DISCLAIMER|ACCOMMODATIONS?|REASON|EXPIRES|ORDER|EMD|NUMBER|NUMERO|REMARKS|NOTAS|AIRPROTECTION|PROTECTION|AVIATION|INTERNATIONAL|AIRPOR|AIRPORT|MONITOR|' +
    'EXPLORER|ECONOMY|BUSINESS|FARE|TARIFA|BAGGAGE|EQUIPAJE|SEQ|CSV|NBR|CPN|PNR|THE|AND|FOR|WITH|NOT|OF|AT|BY|PAR|' +
    'BREAKFAST|DESAYUNO|LUNCH|ALMUERZO|COMIDA|DINNER|CENA|SENCILLA|DOBLE|CORREO|USUARIO|GONOW|AGENTE?|ESTACION|DEPARTMENT|STATE|SEXO?|SEVO|PERSONAL|PESONAL|CURPI?|NO|AA|DL' +
    ')\\b'
);

const sinAcentos = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const limpiarEspacios = (t: string) => t.replace(/\s+/g, ' ').trim();

/** "PEREZ LOPEZ/JUAN MR" -> "JUAN PEREZ LOPEZ" (mismo orden que devuelve la IA). */
function ordenarNombre(apellidos: string, nombres: string): string {
  const n = limpiarEspacios(nombres).replace(/\s+(MR|MRS|MS|MISS|MSTR|CHD|INF)$/, '');
  return limpiarEspacios(n + ' ' + apellidos);
}

// El OCR confunde la letra O con el cero: "GAYOSS0/REGINA", "PEINAD0<0LVERA".
const cerosALetraO = (t: string) => t.replace(/(?<=[A-Z<])0(?=[A-Z<\/]|$)/g, 'O');

/** Pases de Air France y KLM: "ZEPEDA CASTILLO Ileana Patricia" (apellidos en mayusculas). */
function nombreAirFrance(conMayusculas: string): string {
  if (!/AIR\s?FRANCE|KLM/i.test(conMayusculas)) return '';
  for (const linea of conMayusculas.split('\n')) {
    const m = linea.trim().match(/^([A-Z]{3,}(?:[ -][A-Z]{2,})*) ([A-Z][a-z]{2,}(?:[ -][A-Z]?[a-z]+)*)$/);
    if (m && !NO_ES_NOMBRE.test(linea.toUpperCase())) return ordenarNombre(m[1], m[2].toUpperCase());
  }
  return '';
}

/** Lineas de lectura mecanica del pasaporte: P<MEXPEREZ<LOPEZ<<JUAN<CARLOS<<<< */
function nombreDePasaporte(texto: string): string {
  for (const linea of texto.split('\n')) {
    const l = cerosALetraO(linea.replace(/\s/g, '').replace(/«/g, '<<').replace(/[‹≤]/g, '<'));
    const m = l.match(/^(?:P[A-Z<]|<)[A-Z<]{3}([A-Z]+(?:<[A-Z]+)*)<<([A-Z]+(?:<[A-Z]+)*)/);
    if (!m) continue;
    // El relleno "<<<<" a veces se lee como K, C o L sueltas al final.
    const nombres = m[2].split('<').filter((x, i) => i === 0 || !/^[KCL]+$/.test(x));
    return ordenarNombre(m[1].replace(/</g, ' '), nombres.join(' '));
  }
  return '';
}

/** Iberia: el nombre queda a pocas lineas del vuelo ("IB0305/29SEP..."). */
function nombreIberia(texto: string): string {
  const lineas = texto.split('\n').map((l) => l.trim());
  let mejor = '';
  lineas.forEach((l, i) => {
    if (!/^IB[O\d]{3,5}\s?\//.test(l)) return;
    for (const vecina of lineas.slice(Math.max(0, i - 3), i + 4)) {
      // El talon repite el nombre recortado: se queda el mas largo.
      if (/^[A-Z]{3,} [A-Z ]{3,}$/.test(vecina) && !NO_ES_NOMBRE.test(vecina) && vecina.length > mejor.length) mejor = vecina;
    }
  });
  return mejor.replace(/(?<=[A-Z]{4})(MR|MRS)$/, '');
}

/** "APELLIDO/NOMBRE" al inicio de una linea, con o sin la etiqueta CUSTOMER de United. */
function nombreConDiagonal(texto: string): string {
  for (const linea of texto.split('\n')) {
    const l = cerosALetraO(linea.trim().replace(/^CUSTO\w*\s*[:;.]?\s*/, ''));
    const m = l.match(/^([A-Z][A-Z' -]+?)\s?\/\s?([A-Z][A-Z' -]*[A-Z])(?=\s*$|\s+[A-Z]*\d)/);
    if (m && !NO_ES_NOMBRE.test(m[1]) && !NO_ES_NOMBRE.test(m[2])) return ordenarNombre(m[1], m[2]);
  }
  return '';
}

function nombreViva(texto: string): string {
  const m = texto.match(/APELLIDO\s?\/\s?NOMBRE\s*\n\s*([A-Z][A-Z' ]{4,40})/);
  return m && !NO_ES_NOMBRE.test(m[1]) ? limpiarEspacios(m[1]) : '';
}

function buscarNombre(texto: string, conMayusculas: string): string {
  if (/BONO\s+DE\s+SERVICIO/.test(texto)) return nombreIberia(texto);
  if (/PROTECCION\s+A\s+PAX/.test(texto)) return nombreViva(texto);
  return nombreAirFrance(conMayusculas) || nombreDePasaporte(texto) || nombreConDiagonal(texto);
}

function buscarPnr(texto: string): string {
  const patrones = [
    /\b([A-Z0-9]{6})\s?\/\s?(?:AA|DL)\b/g, // American y Delta: "MVXBAM/AA"
    /^(?=[A-Z]*\d)([A-Z0-9]{6}) (?:AA|DL)$/gm, // lo mismo cuando el OCR pierde la diagonal
    /^([A-Z0-9]{6})[I1](?:AA|DL)$/gm, // o la lee como I
    /(?:BOOKING\s?\/\s?[A-Z]ESERVATION|BOOKING(?:\s?REFERENCE|\s?REF\b)?|RES(?:ERVA)?\s?CODE|RECORD\s?LOCATOR|ORDER\s?ID|DOSSIER\s?\/\s?RELOC|RESERVA|PNRS?)\s*[:;.]?\s*(?:PNR\s+)?([A-Z0-9]{6})\b/g,
  ];
  for (const patron of patrones) {
    for (const m of texto.matchAll(patron)) {
      if (!/^\d+$/.test(m[1]) && !NO_ES_NOMBRE.test(m[1])) return m[1];
    }
  }
  return '';
}

/** Modulo 7; el desfase por aerolinea se dedujo de vouchers reales (American +1, Delta +3). */
function digitoVerificadorOk(aerolinea: '001' | '006', serie: string, digito: string): boolean {
  return (Number(aerolinea + serie) + (aerolinea === '001' ? 1 : 3)) % 7 === Number(digito);
}

function buscarVoucher(texto: string): string {
  let m = texto.match(/\b([0O][1IL]6[\dOIL]{3})\s?([\dOIL]{4})\s?([\dOIL]{4})\b/); // United (CSV NBR)
  if (m) return (m[1] + m[2] + m[3]).replace(/O/g, '0').replace(/[IL]/g, '1');
  // Delta "1 006 0670291065 2" y American "0 001 0221426498 4": el ultimo digito verifica al resto.
  for (const d of texto.matchAll(/\b1\s?006\s?(\d{10})\s?(\d)\b/g)) {
    if (digitoVerificadorOk('006', d[1], d[2])) return '1006' + d[1] + d[2];
  }
  for (const d of texto.matchAll(/(?:^|[^A-Z\d])[0OD]\s?[0OD]{2}1\s?(\d{10})\s?(\d)\b/g)) {
    if (digitoVerificadorOk('001', d[1], d[2])) return d[1];
  }
  if (texto.replace(/\s/g, '').includes('AUTHORIZATIONVOUCHER')) {
    m = texto.match(/^\s*(0(?:\s?\d){9})\s*$/m); // American, numero de arriba
    if (m) return m[1].replace(/\s/g, '');
  }
  m = texto.match(/\bEMD\s*[:;.]?\s*(\d{13})\b/); // Copa
  if (m) return m[1];
  m = texto.match(/\bNUM(?:ERO\s?\/\s?NUMBER)?\s*[:;.]?\s*(\d{13})\s?-\s?([A-Z])\b/); // Iberia
  if (m) return m[1] + '-' + m[2];
  m = texto.match(/\bFOLIO\b\D{0,8}(\d{4,6})\b/); // British Airways
  return m ? m[1] : '';
}

/**
 * Interpreta el texto que lee el OCR de un soporte. Solo devuelve lo que reconoce por su
 * formato; lo demas queda vacio, porque un dato equivocado es peor que uno por escribir.
 */
export function extraerDatosDeTexto(original: string): DatosSoporte {
  const conMayusculas = sinAcentos(original || '').replace(/\r/g, '').replace(/[ \t]+/g, ' ');
  const texto = conMayusculas.toUpperCase();
  return { nombre: buscarNombre(texto, conMayusculas), pnr: buscarPnr(texto), voucher: buscarVoucher(texto) };
}
