import { scanVoucherAI, scanSupportAI, logVoucherScan, ScanSupportResponse } from '../api/client';
import { DatosSoporte, extraerDatosDeTexto } from './voucherText';

export type ScanStage =
  | { kind: 'ai-loading'; message: string }
  | { kind: 'ai-slow'; message: string } // el OCR tampoco encontro el nombre: ya puede escribirlo a mano
  | { kind: 'done'; nombre: string; modo: 'ia' | 'ocr' | 'manual'; message: string };

type Options = {
  idOrder?: number;
  idAirport?: number;
  onStage: (stage: ScanStage) => void;
};

const ESPERA_IA_MS = 18000;

const lecturas = new Map<string, Promise<DatosSoporte>>();

/**
 * OCR en el telefono (ML Kit, sin internet; lee tambien fotos de lado). El nombre y el
 * codigo se piden por separado para la misma foto, por eso se comparte la ultima lectura.
 * Falla en Expo Go y en la web, donde no existe el modulo nativo.
 */
function leerConOcrLocal(fileUri: string): Promise<DatosSoporte> {
  let lectura = lecturas.get(fileUri);
  if (!lectura) {
    lectura = reconocer(fileUri);
    lecturas.clear();
    lecturas.set(fileUri, lectura);
  }
  return lectura;
}

async function reconocer(fileUri: string): Promise<DatosSoporte> {
  // Import perezoso: sin modulo nativo, el error sale aqui y no al cargar la pantalla.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const TextRecognition = require('@react-native-ml-kit/text-recognition').default;
  const result = await TextRecognition.recognize(fileUri);
  return extraerDatosDeTexto(result?.text || '');
}

const ocrSinError = (fileUri: string) => leerConOcrLocal(fileUri).catch(() => null);

/**
 * Lee el nombre del pasajero: primero la IA y, si falla, no lo encuentra o tarda mas de 18s,
 * el OCR del telefono. A los 45s se rinde. Devuelve una funcion para cancelar.
 */
export function iniciarEscaneoVoucher(fileUri: string, opts: Options): () => void {
  let terminado = false;
  const timers: ReturnType<typeof setTimeout>[] = [];

  const terminar = (nombre: string, modo: 'ia' | 'ocr' | 'manual', message: string) => {
    if (terminado) return;
    terminado = true;
    timers.forEach(clearTimeout);
    opts.onStage({ kind: 'done', nombre, modo, message });
  };

  const intentarOcr = async (motivo: string): Promise<boolean> => {
    if (terminado) return true;
    const datos = await ocrSinError(fileUri);
    if (terminado) return true;
    if (!datos?.nombre) return false;
    terminar(datos.nombre, 'ocr', '📄 Nombre leído por el teléfono (revísalo, puede tener errores):');
    logVoucherScan('ocr', true, opts.idOrder, opts.idAirport, motivo);
    return true;
  };

  const sinIA = async (motivo: string, message: string) => {
    if (terminado) return;
    opts.onStage({ kind: 'ai-loading', message: '📄 Leyendo con el teléfono, un momento…' });
    if (await intentarOcr(motivo)) return;
    terminar('', 'manual', message);
    logVoucherScan('ocr', false, opts.idOrder, opts.idAirport, motivo);
  };

  opts.onStage({ kind: 'ai-loading', message: '🤖 Leyendo la imagen con IA, un momento…' });

  timers.push(
    setTimeout(() => {
      opts.onStage({ kind: 'ai-loading', message: '🤖 Sigue leyendo la imagen, un momento más…' });
    }, 8000),
    setTimeout(async () => {
      if (await intentarOcr('IA lenta')) return;
      opts.onStage({ kind: 'ai-slow', message: '🐢 Tu conexión parece lenta, puede tardar un poco más.' });
    }, ESPERA_IA_MS),
    setTimeout(() => {
      terminar('', 'manual', '❌ Está tardando demasiado (puede ser tu conexión). Escribe el nombre manualmente.');
      logVoucherScan('manual', false, opts.idOrder, opts.idAirport, 'timeout 45s');
    }, 45000)
  );

  // El log de exito/fallo de la IA lo hace scan.php del lado del servidor.
  scanVoucherAI(fileUri, opts.idOrder, opts.idAirport)
    .then((resp) => {
      const nombre = resp.ok ? (resp.nombre || '').trim() : '';
      if (nombre) {
        terminar(nombre, 'ia', '✅ Nombre detectado por IA (revísalo antes de usarlo):');
        return;
      }
      const msg = resp.msg || 'No se detectó el nombre en la imagen.';
      return sinIA('IA sin nombre', '⚠️ ' + msg + ' Escríbelo aquí con lo que veas en la foto:');
    })
    .catch(() => sinIA('error de red', '❌ Error de conexión al leer la imagen. Escribe el nombre manualmente.'));

  return () => {
    terminado = true;
    timers.forEach(clearTimeout);
  };
}

/**
 * Lee el PNR/voucher: primero la IA y, si falla, no encuentra nada o tarda mas de 18s, el
 * OCR del telefono. Solo rechaza si no hubo red y el OCR tampoco encontro nada.
 */
export async function leerCodigoSoporte(
  fileUri: string,
  idOrder?: number,
  idAirport?: number
): Promise<ScanSupportResponse & { porOcr?: boolean }> {
  const conOcr = async () => {
    const datos = await ocrSinError(fileUri);
    const codigo = [datos?.pnr, datos?.voucher].filter(Boolean).join(' / ');
    return codigo ? { ok: true, pnr: datos!.pnr, voucher: datos!.voucher, codigo, porOcr: true } : null;
  };

  let reloj: ReturnType<typeof setTimeout> | undefined;
  const ia = scanSupportAI(fileUri, idOrder, idAirport);
  const lenta = new Promise<null>((resolve) => {
    reloj = setTimeout(() => resolve(null), ESPERA_IA_MS);
  });
  try {
    const res = await Promise.race([ia, lenta]);
    if (res?.ok && (res.codigo || res.pnr || res.voucher)) return res;
    return (await conOcr()) ?? res ?? (await ia);
  } catch (e) {
    const local = await conOcr();
    if (local) return local;
    throw e;
  } finally {
    clearTimeout(reloj);
  }
}
