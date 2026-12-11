/** Estado de una O.S. tal como lo manda la API ('open' | 'close' | 'cancel'), con la misma etiqueta que la web. */
export type EstadoOS = 'open' | 'close' | 'cancel';

export function estadoOS(status: string | null | undefined): EstadoOS {
  const s = String(status ?? '').toLowerCase();
  return s === 'open' ? 'open' : s === 'cancel' ? 'cancel' : 'close';
}

export function statusInfo(status: string | null | undefined): { label: string; color: string; bg: string } {
  const e = estadoOS(status);
  if (e === 'open') return { label: 'Abierta', color: '#166534', bg: '#dcfce7' };
  if (e === 'cancel') return { label: 'Cancelada', color: '#991b1b', bg: '#fee2e2' };
  return { label: 'Cerrada', color: '#475569', bg: '#e2e8f0' };
}

export const FILTROS_ESTADO: [EstadoOS | '', string][] = [
  ['', 'Todas'],
  ['open', 'Abiertas'],
  ['close', 'Cerradas'],
  ['cancel', 'Canceladas'],
];
