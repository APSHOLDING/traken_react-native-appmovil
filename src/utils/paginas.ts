export const POR_PAGINA = 20;

/**
 * Parte una lista en páginas. Con `iniciaGrupo`, una página solo empieza donde empieza un grupo,
 * para no separar, por ejemplo, a los pasajeros de una misma habitación.
 */
export function paginas<T>(items: readonly T[], tam = POR_PAGINA, iniciaGrupo?: (item: T) => boolean): T[][] {
  const out: T[][] = [];
  for (const item of items) {
    const ultima = out[out.length - 1];
    if (!ultima || (ultima.length >= tam && (!iniciaGrupo || iniciaGrupo(item)))) out.push([item]);
    else ultima.push(item);
  }
  return out;
}
