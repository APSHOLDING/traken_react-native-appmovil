export type TipoAviso = 'exito' | 'error' | 'aviso' | 'confirmar' | 'peligro' | 'info';

type Boton = { style?: 'default' | 'cancel' | 'destructive' };

const ERROR = /^no\b(?!.*prueba)|\bno (se|coincide|corresponde)\b/i;
const AVISO = /sin (conexión|disponibilidad)|^(falta|permiso|revisa|necesita|deja|nada)|vacío|bloquead|desfasado/i;
const EXITO = /^(listo|ya no es)\b|\b(guardad|agregad|actualizad|cerrad|cancelad|reabiert|enviad|importad|leíd|marcad|unid|separad|asignad)[oa]s?\b/i;

/** Ícono y color de un aviso según su título y sus botones, para no declararlo en cada llamada. */
export function tipoAviso(titulo: string, botones: Boton[] = []): TipoAviso {
  if (botones.some((b) => b.style === 'destructive')) return 'peligro';
  if (/^¿/.test(titulo)) return 'confirmar';
  if (ERROR.test(titulo)) return 'error';
  if (AVISO.test(titulo)) return 'aviso';
  if (EXITO.test(titulo)) return 'exito';
  return botones.length > 1 ? 'confirmar' : 'info';
}
