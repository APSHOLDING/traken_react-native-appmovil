import React, { useMemo, useRef, useState } from 'react';
import { FlatList, FlatListProps } from 'react-native';
import Paginador from './Paginador';
import { paginas } from '../utils/paginas';

type Props<T> = Omit<FlatListProps<T>, 'data' | 'ListFooterComponent'> & {
  data: T[];
  /** Búsqueda y filtros: al cambiar se vuelve a la página 1. */
  filtros?: string;
  iniciaGrupo?: (item: T) => boolean;
  ListFooterComponent?: React.ReactElement | null;
};

/** FlatList por páginas, para listas que ya se bajaron completas. */
export default function ListaPaginada<T>({ data, filtros = '', iniciaGrupo, ListFooterComponent, ...props }: Props<T>) {
  const lista = useRef<FlatList<T>>(null);
  const [actual, setActual] = useState({ filtros, pagina: 1 });
  const hojas = useMemo(() => paginas(data, undefined, iniciaGrupo), [data, iniciaGrupo]);
  // Si se borró lo último de la página final, se muestra la anterior.
  const pagina = Math.max(1, Math.min(actual.filtros === filtros ? actual.pagina : 1, hojas.length));

  return (
    <FlatList
      {...props}
      ref={lista}
      data={hojas[pagina - 1] ?? []}
      ListFooterComponent={
        <>
          <Paginador
            pagina={pagina}
            total={hojas.length}
            hayMas={pagina < hojas.length}
            onPagina={(n) => {
              setActual({ filtros, pagina: n });
              lista.current?.scrollToOffset({ offset: 0, animated: false });
            }}
          />
          {ListFooterComponent}
        </>
      }
    />
  );
}
