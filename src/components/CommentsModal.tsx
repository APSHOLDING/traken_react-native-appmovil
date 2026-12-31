import React, { useCallback, useEffect, useState } from 'react';
import Loading from '../components/Loading';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import BottomSheet from './BottomSheet';
import Button from './Button';
import Ionicons from '../components/Ionicons';
import { useTheme, useThemedStyles } from '../context/ThemeContext';
import type { ThemeTokens } from '../theme/themes';
import { CommentDTO, getComments } from '../api/client';
import { addComment } from '../api/queuedWrites';
import { getCache, saveCache } from '../utils/offlineCache';
import { formatSavedAt } from '../utils/useOfflineLoad';

type Props = {
  visible: boolean;
  onClose: () => void;
  idOrder: number;
  idAirport: number;
  folioDisplay: string;
};

/**
 * Bitacora de comentarios de una O.S. -- misma tabla y logica que el modal
 * de Comentarios en op/modulos/open/inicio.php (web), consumida via
 * op/api/orders/comments.php y commentAdd.php.
 */
export default function CommentsModal({ visible, onClose, idOrder, idAirport, folioDisplay }: Props) {
  const p = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [items, setItems] = useState<CommentDTO[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [text, setText] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offlineSince, setOfflineSince] = useState<number | null>(null);

  const cacheKey = `comments_${idOrder}_${idAirport}`;

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await getComments(idOrder, idAirport);
      if (res.ok) {
        const list = res.items ?? [];
        setItems(list);
        setOfflineSince(null);
        await saveCache(cacheKey, list);
      } else {
        setError(res.error ?? 'No se pudo cargar.');
      }
    } catch (e) {
      const cached = await getCache<CommentDTO[]>(cacheKey);
      if (cached) {
        setItems(cached.data);
        setOfflineSince(cached.savedAt);
      } else {
        setError('Sin conexión y sin comentarios guardados todavía.');
      }
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idOrder, idAirport]);

  useEffect(() => {
    if (visible) {
      setText('');
      load();
    }
  }, [visible, load]);

  const handleAdd = async () => {
    const trimmed = text.trim();
    if (!trimmed || isSaving) return;
    setIsSaving(true);
    try {
      const res = await addComment(idOrder, idAirport, trimmed);
      if (res.ok && res.queued) {
        // Sin internet: se muestra ya en la lista, marcado como pendiente de enviar.
        setItems((prev) => [
          { user_name: 'Tú (pendiente de enviar)', comment: trimmed, created_at: new Date().toISOString() },
          ...prev,
        ]);
        setText('');
      } else if (res.ok) {
        setText('');
        await load();
      } else {
        setError(res.error ?? res.msg ?? 'No se pudo guardar el comentario.');
      }
    } catch (e) {
      setError('Sin conexión. Intenta de nuevo.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Comentarios" subtitle={`OS #${folioDisplay}`} scroll={false} cerrarAlTocarFuera={!text.trim()}>
            <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
              {offlineSince && !isLoading && (
                <View style={styles.offlineBanner}>
                  <Ionicons name="cloud-offline-outline" size={14} color={p.warnText} />
                  <Text style={styles.offlineBannerText}>
                    Sin conexión: mostrando lo guardado el {formatSavedAt(offlineSince)}.
                  </Text>
                </View>
              )}
              {isLoading ? (
                <Loading style={{ marginVertical: 20 }} />
              ) : error ? (
                <Text style={styles.emptyText}>{error}</Text>
              ) : items.length === 0 ? (
                <Text style={styles.emptyText}>Sin comentarios todavía. Sé el primero.</Text>
              ) : (
                items.map((it, idx) => (
                  <View key={idx} style={styles.item}>
                    <View style={styles.itemMeta}>
                      <Text style={styles.itemAuthor} numberOfLines={1}>
                        {it.user_name || 'Usuario'}
                      </Text>
                      <Text style={styles.itemDate}>{it.created_at}</Text>
                    </View>
                    <Text style={styles.itemText}>{it.comment}</Text>
                  </View>
                ))
              )}
            </ScrollView>

            <View style={styles.foot}>
              <TextInput accessibilityLabel="Escribe un comentario"
                value={text}
                onChangeText={setText}
                placeholder="Escribe un comentario..."
                placeholderTextColor={p.placeholder}
                style={styles.input}
                multiline
                maxLength={2000}
              />
              <Button title="Agregar" onPress={handleAdd} disabled={!text.trim()} loading={isSaving} style={styles.agregar} />
            </View>
    </BottomSheet>
  );
}

const makeStyles = (p: ThemeTokens) => StyleSheet.create({
  list: { flexGrow: 0 },
  listContent: { gap: 10, minHeight: 100, paddingBottom: 10 },
  emptyText: { fontSize: 13, color: p.textMuted, textAlign: 'center', paddingVertical: 12 },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: p.warnSoft,
    borderWidth: 1,
    borderColor: p.warnBorder,
    borderRadius: 10,
    padding: 9,
    marginBottom: 10,
  },
  offlineBannerText: { color: p.warnText, fontSize: 11, flexShrink: 1, fontWeight: '600' },
  item: { backgroundColor: p.cardStrong, borderRadius: 12, padding: 12, marginBottom: 10 },
  itemMeta: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, marginBottom: 4 },
  itemAuthor: { color: p.accentText, fontWeight: '700', fontSize: 11.5, flexShrink: 1 },
  itemDate: { color: p.textMuted, fontSize: 10.5, fontWeight: '700' },
  itemText: { color: p.text, fontSize: 13.5, lineHeight: 19 },
  agregar: { marginTop: 10 },
  foot: { paddingTop: 12, borderTopWidth: 1, borderTopColor: p.divider },
  input: {
    borderWidth: 1,
    borderColor: p.inputBorder,
    backgroundColor: p.inputBg,
    borderRadius: 10,
    padding: 10,
    fontSize: 13.5,
    minHeight: 56,
    maxHeight: 100,
    color: p.text,
    textAlignVertical: 'top',
  },
});
