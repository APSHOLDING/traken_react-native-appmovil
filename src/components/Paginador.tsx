import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import IconButton from './IconButton';
import { useTheme } from '../context/ThemeContext';

type Props = {
  pagina: number;
  /** Sin total (el servidor solo dice si hay más) se muestra "Página 2". */
  total?: number;
  hayMas: boolean;
  cargando?: boolean;
  onPagina: (pagina: number) => void;
};

/** Anterior / Página X de Y / Siguiente. */
export default function Paginador({ pagina, total, hayMas, cargando = false, onPagina }: Props) {
  const p = useTheme();
  if (pagina === 1 && !hayMas) return null;
  return (
    <View style={styles.fila}>
      <IconButton icon="chevron-back" label="Página anterior" size={44} disabled={pagina === 1 || cargando} onPress={() => onPagina(pagina - 1)} />
      <View style={styles.centro}>
        {cargando ? (
          <ActivityIndicator color={p.accentText} accessibilityLabel="Cargando página" />
        ) : (
          <Text style={[styles.texto, { color: p.text }]} accessibilityLiveRegion="polite">
            Página {pagina}
            {total ? ` de ${total}` : ''}
          </Text>
        )}
      </View>
      <IconButton icon="chevron-forward" label="Página siguiente" size={44} disabled={!hayMas || cargando} onPress={() => onPagina(pagina + 1)} />
    </View>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, paddingVertical: 14 },
  centro: { minWidth: 120, minHeight: 24, alignItems: 'center', justifyContent: 'center' },
  texto: { fontSize: 14, fontWeight: '700' },
});
