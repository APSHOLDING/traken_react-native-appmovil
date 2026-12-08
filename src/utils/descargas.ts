import { File, FileMode, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export type TipoArchivo = 'xlsx' | 'pdf' | 'png';

export const MIME: Record<TipoArchivo, { mime: string; uti: string }> = {
  xlsx: { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', uti: 'org.openxmlformats.spreadsheetml.sheet' },
  pdf: { mime: 'application/pdf', uti: 'com.adobe.pdf' },
  png: { mime: 'image/png', uti: 'public.png' },
};

// Firma de los primeros bytes: si el servidor contesta texto (sesion, bloqueo, error), no se entrega un archivo roto.
const FIRMA: Record<TipoArchivo, number[]> = {
  xlsx: [0x50, 0x4b], // "PK" (zip)
  pdf: [0x25, 0x50, 0x44, 0x46], // "%PDF"
  png: [0x89, 0x50, 0x4e, 0x47],
};

export class ArchivoInvalido extends Error {
  constructor() {
    super('archivo-invalido');
  }
}

export function esArchivoValido(file: File, tipo: TipoArchivo): boolean {
  if (!file.exists || file.size === 0) return false;
  const firma = FIRMA[tipo];
  const h = file.open(FileMode.ReadOnly);
  try {
    const head = h.readBytesSync(firma.length);
    return head.length === firma.length && firma.every((b, i) => head[i] === b);
  } finally {
    h.close();
  }
}

/** Baja `url` al cache con `fileName` y comprueba que sea del tipo esperado (lanza ArchivoInvalido si no). */
export async function descargarArchivo(
  url: string,
  fileName: string,
  tipo: TipoArchivo,
  headers?: Record<string, string>
): Promise<File> {
  const destino = new File(Paths.cache, fileName);
  if (destino.exists) destino.delete();
  const file = await File.createDownloadTask(url, destino, headers ? { headers } : undefined).downloadAsync();
  if (!file || !esArchivoValido(file, tipo)) {
    if (file?.exists) file.delete();
    throw new ArchivoInvalido();
  }
  return file;
}

export async function compartirArchivo(file: File, tipo: TipoArchivo, titulo: string): Promise<boolean> {
  if (!(await Sharing.isAvailableAsync())) return false;
  await Sharing.shareAsync(file.uri, { mimeType: MIME[tipo].mime, UTI: MIME[tipo].uti, dialogTitle: titulo });
  return true;
}

/** Abre el archivo con el visor del telefono; si no hay visor, cae al menu de compartir. */
export async function abrirArchivo(file: File, tipo: TipoArchivo, titulo: string): Promise<boolean> {
  try {
    if (await file.canPreview()) {
      await file.preview();
      return true;
    }
  } catch {}
  return compartirArchivo(file, tipo, titulo);
}
