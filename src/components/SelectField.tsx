import React, { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, TextInput, View } from 'react-native';
import Pressable from './Pressable';
import BottomSheet from './BottomSheet';
import Ionicons from '../components/Ionicons';
import { radii } from '../theme/colors';
import { useTheme, useThemedStyles } from '../context/ThemeContext';
import type { ThemeTokens } from '../theme/themes';
import { norm } from '../utils/buscar';

export interface SelectOption {
  id: number;
  label: string;
}

type Props = {
  label: string;
  placeholder?: string;
  options: SelectOption[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  disabled?: boolean;
  emptyText?: string;
};

/**
 * Selector con buscador (equivalente movil del select2 que usa
 * op/modulos/create/inicio.php para Aeropuerto/Evento/Aerolinea/Hotel):
 * en vez de tirar TODAS las opciones como chips en la pantalla (ilegible en
 * estaciones con decenas de aerolineas u hoteles), se muestra un campo
 * compacto que abre una hoja con buscador -- se escribe para filtrar, se
 * toca una fila y listo.
 */
export default function SelectField({
  label,
  placeholder = 'Seleccionar',
  options,
  selectedId,
  onSelect,
  disabled,
  emptyText,
}: Props) {
  const p = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [visible, setVisible] = useState(false);
  const [query, setQuery] = useState('');

  const selected = options.find((o) => o.id === selectedId);
  const filtered = useMemo(() => {
    const q = norm(query);
    return q ? options.filter((o) => norm(o.label).includes(q)) : options;
  }, [options, query]);

  const open = () => {
    if (disabled) return;
    setQuery('');
    setVisible(true);
  };

  return (
    <>
      <Pressable
        accessibilityLabel={`${label}: ${selected ? selected.label : placeholder}`}
        disabled={disabled}
        style={[styles.field, disabled && styles.fieldDisabled]}
        onPress={open}
      >
        <Text style={[styles.fieldText, !selected && styles.fieldPlaceholder]} numberOfLines={1}>
          {selected ? selected.label : placeholder}
        </Text>
        <Ionicons name="chevron-down" size={16} color={p.textMuted} />
      </Pressable>

      <BottomSheet visible={visible} onClose={() => setVisible(false)} title={label} scroll={false}>
              <View style={styles.searchWrap}>
                <Ionicons name="search" size={16} color={p.textMuted} />
                <TextInput accessibilityLabel="Buscar"
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Buscar..."
                  placeholderTextColor={p.placeholder}
                  style={styles.searchInput}
                  autoFocus={options.length > 6} // con pocas opciones no se abre el teclado: la lista se ve completa
                  autoCapitalize="none"
                />
              </View>
              <Text style={styles.count}>
                {filtered.length} {filtered.length === 1 ? 'opción' : 'opciones'}
                {query.trim() && filtered.length !== options.length ? ` de ${options.length}` : ''}
              </Text>
              <FlatList
                data={filtered}
                keyExtractor={(o) => String(o.id)}
                keyboardShouldPersistTaps="handled"
                style={styles.list}
                contentContainerStyle={styles.listContent}
                ListEmptyComponent={<Text style={styles.emptyText}>{emptyText ?? 'Sin resultados.'}</Text>}
                renderItem={({ item }) => (
                  <Pressable accessibilityState={{ selected: item.id === selectedId }}
                    style={[styles.row, item.id === selectedId && styles.rowActive]}
                    onPress={() => {
                      onSelect(item.id);
                      setVisible(false);
                    }}
                  >
                    <Text style={[styles.rowText, item.id === selectedId && styles.rowTextActive]} numberOfLines={2}>
                      {item.label}
                    </Text>
                    {item.id === selectedId && <Ionicons name="checkmark" size={18} color={p.accentText} />}
                  </Pressable>
                )}
              />
      </BottomSheet>
    </>
  );
}

const makeStyles = (p: ThemeTokens) => StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: p.inputBg,
    borderRadius: radii.input,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: p.isDark ? 'transparent' : p.inputBorder,
    height: 46,
  },
  fieldDisabled: { opacity: 0.5 },
  fieldText: { color: p.text, fontSize: 14, fontWeight: '700', flexShrink: 1, marginRight: 8 },
  fieldPlaceholder: { color: p.placeholder, fontWeight: '500' },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: p.inputBg,
    borderRadius: radii.input,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: p.isDark ? 'transparent' : p.inputBorder,
    height: 44,
    marginBottom: 12,
  },
  searchInput: { flex: 1, color: p.text, fontSize: 14 },
  count: { color: p.textMuted, fontSize: 11.5, fontWeight: '700', marginBottom: 6, marginLeft: 2 },
  list: { flexGrow: 0 },
  listContent: { paddingBottom: 10 },
  emptyText: { color: p.textMuted, fontSize: 13, textAlign: 'center', paddingVertical: 30 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 4,
  },
  rowActive: { backgroundColor: p.accentSoft },
  rowText: { color: p.text, fontSize: 14, flexShrink: 1, marginRight: 8 },
  rowTextActive: { color: p.accentText, fontWeight: '700' },
});
