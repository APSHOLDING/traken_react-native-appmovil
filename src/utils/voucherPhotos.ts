import { uploadVoucherPhoto } from '../api/client';

/**
 * Sube las fotos de soporte escaneadas ANTES de que existiera el pasajero (Agregar Pax, Captura rapida).
 * `ids` son los pax_ids que regresa el servidor, en el mismo orden que `fotos` (una o varias por pasajero).
 */
export async function subirFotosPendientes(
  ids: number[] | undefined,
  fotos: (string[] | string | null | undefined)[],
  idOrder: number,
  idAirport: number
): Promise<{ subidas: number; fallidas: number }> {
  let subidas = 0;
  let fallidas = 0;
  for (let i = 0; i < fotos.length; i++) {
    const f = fotos[i];
    const uris = (Array.isArray(f) ? f : f ? [f] : []).slice(0, 4);
    if (!uris.length) continue;
    const idPax = ids?.[i];
    if (!idPax) {
      fallidas += uris.length;
      continue;
    }
    // Cada foto va a su propio soporte (1 a 4).
    for (let k = 0; k < uris.length; k++) {
      try {
        const r = await uploadVoucherPhoto(idPax, idOrder, idAirport, uris[k], k + 1);
        if (r.ok) subidas++;
        else fallidas++;
      } catch {
        fallidas++;
      }
    }
  }
  return { subidas, fallidas };
}

/** Texto para el aviso final; vacio si no habia fotos. */
export function avisoFotos(r: { subidas: number; fallidas: number }, enCola = false): string {
  if (enCola && (r.subidas || r.fallidas)) return '\n\nLa foto del soporte no se pudo adjuntar sin conexión: agrégala desde "Editar Pax" cuando tengas señal.';
  if (r.fallidas) return `\n\n${r.fallidas === 1 ? 'Una foto de soporte no se subió' : `${r.fallidas} fotos de soporte no se subieron`}: agrégala desde "Editar Pax".`;
  if (r.subidas) return `\n\n${r.subidas === 1 ? 'Foto de soporte adjuntada' : `${r.subidas} fotos de soporte adjuntadas`}.`;
  return '';
}
