/**
 * Texto para comparar en los buscadores: sin acentos, en minúsculas y sin el "#" del folio.
 * Así "aeromexico" encuentra "Aeroméxico" y "#6918" encuentra "APS-CUN-6918".
 */
export function norm(s: string | null | undefined): string {
  let t = String(s ?? '');
  if (typeof t.normalize === 'function') t = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return t.toLowerCase().replace(/#/g, '').trim();
}
