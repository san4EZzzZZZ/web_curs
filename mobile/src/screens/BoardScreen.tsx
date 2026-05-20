import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { apiRequest } from "../api/client";
import type { AuthContext } from "../navigation/AppNavigator";
import { AppBackground } from "../ui/AppBackground";
import { Panel } from "../ui/Panel";
import { fonts } from "../ui/typography";
import { theme } from "../ui/theme";
import { InboxBackIcon } from "../ui/taskIcons";

type Card = { id: number; title: string; description?: string | null; position: number; column_id: number };
type Column = { id: number; title: string; position: number; cards: Card[] };
type Board = { id: number; name: string; columns: Column[] };

export function BoardScreen({
  auth,
  boardId,
  initialName,
  onBack,
}: {
  auth: AuthContext;
  boardId: number;
  initialName?: string;
  onBack: () => void;
}) {
  const token = auth.token;
  const [board, setBoard] = useState<Board | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAddColumn, setShowAddColumn] = useState(false);
  const [newColumnTitle, setNewColumnTitle] = useState("");
  const [showAddCard, setShowAddCard] = useState<null | number>(null);
  const [newCardTitle, setNewCardTitle] = useState("");
  const [newCardDesc, setNewCardDesc] = useState("");

  const load = useCallback(async () => {
    const data = await apiRequest<Board>(`/boards/${boardId}`, { token });
    setBoard(data);
  }, [boardId, token]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        await load();
      } catch (e: any) {
        if (!alive) return;
        Alert.alert("Ошибка", e?.message || "Не удалось загрузить доску");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [load]);

  const columns = useMemo(() => {
    const cols = board?.columns || [];
    return cols.slice().sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  }, [board]);

  async function addColumn() {
    const title = newColumnTitle.trim();
    if (!title) return;
    try {
      await apiRequest(`/boards/${boardId}/columns`, { method: "POST", token, body: { title, position: 0 } });
      setNewColumnTitle("");
      setShowAddColumn(false);
      await load();
    } catch (e: any) {
      Alert.alert("Ошибка", e?.message || "Не удалось создать колонку");
    }
  }

  async function addCard(columnId: number) {
    const title = newCardTitle.trim();
    if (!title) return;
    try {
      await apiRequest(`/boards/columns/${columnId}/cards`, {
        method: "POST",
        token,
        body: { title, description: newCardDesc.trim() || null, position: 0 },
      });
      setNewCardTitle("");
      setNewCardDesc("");
      setShowAddCard(null);
      await load();
    } catch (e: any) {
      Alert.alert("Ошибка", e?.message || "Не удалось создать карточку");
    }
  }

  async function deleteCard(card: Card) {
    Alert.alert("Удалить карточку?", card.title, [
      { text: "Отмена", style: "cancel" },
      {
        text: "Удалить",
        style: "destructive",
        onPress: async () => {
          try {
            await apiRequest(`/boards/cards/${card.id}`, { method: "DELETE", token });
            await load();
          } catch (e: any) {
            Alert.alert("Ошибка", e?.message || "Не удалось удалить");
          }
        },
      },
    ]);
  }

  async function moveCard(card: Card, targetColumnId: number) {
    try {
      await apiRequest(`/boards/cards/${card.id}`, { method: "PATCH", token, body: { column_id: targetColumnId } });
      await load();
    } catch (e: any) {
      Alert.alert("Ошибка", e?.message || "Не удалось переместить");
    }
  }

  return (
    <View style={styles.safe}>
      <AppBackground />
      <View style={styles.root}>
        <View style={styles.header}>
          <Pressable style={styles.backBtn} onPress={onBack} accessibilityRole="button" accessibilityLabel="Назад">
            <InboxBackIcon />
          </Pressable>
          <Text style={styles.h1} numberOfLines={1}>
            {board?.name || initialName || (loading ? "Загрузка..." : "Доска")}
          </Text>
          <Pressable style={styles.addBtn} onPress={() => setShowAddColumn(true)}>
            <Text style={styles.addBtnText}>＋</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.columns}>
          {columns.length === 0 ? (
            <Text style={styles.empty}>Нет колонок</Text>
          ) : (
            columns.map((col) => (
              <Panel key={col.id} padding={12}>
                <View style={styles.colHead}>
                  <Text style={styles.colTitle} numberOfLines={1}>
                    {col.title}
                  </Text>
                  <Pressable onPress={() => setShowAddCard(col.id)} style={styles.smallAdd}>
                    <Text style={styles.smallAddText}>＋</Text>
                  </Pressable>
                </View>
                <View style={styles.cards}>
                  {(col.cards || [])
                    .slice()
                    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
                    .map((card) => (
                      <Pressable key={card.id} style={styles.card} onLongPress={() => deleteCard(card)}>
                        <Text style={styles.cardTitle} numberOfLines={2}>
                          {card.title}
                        </Text>
                        {!!card.description && (
                          <Text style={styles.cardDesc} numberOfLines={3}>
                            {card.description}
                          </Text>
                        )}
                        {columns.length > 1 && (
                          <View style={styles.moveRow}>
                            {columns
                              .filter((c) => c.id !== col.id)
                              .slice(0, 3)
                              .map((c) => (
                                <Pressable key={c.id} style={styles.moveBtn} onPress={() => moveCard(card, c.id)}>
                                  <Text style={styles.moveBtnText} numberOfLines={1}>
                                    → {c.title}
                                  </Text>
                                </Pressable>
                              ))}
                          </View>
                        )}
                      </Pressable>
                    ))}
                </View>
              </Panel>
            ))
          )}
        </ScrollView>
      </View>

      <Modal visible={showAddColumn} transparent animationType="fade" onRequestClose={() => setShowAddColumn(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setShowAddColumn(false)} />
        <View style={styles.modalCard}>
          <Panel padding={16}>
            <Text style={styles.modalTitle}>Новая колонка</Text>
            <TextInput
              style={styles.modalInput}
              value={newColumnTitle}
              onChangeText={setNewColumnTitle}
              placeholder="Название"
              placeholderTextColor={theme.muted}
            />
            <View style={styles.modalRow}>
              <Pressable style={[styles.btn, styles.btnGhost]} onPress={() => setShowAddColumn(false)}>
                <Text style={styles.btnText}>Отмена</Text>
              </Pressable>
              <Pressable style={[styles.btn, styles.btnPrimary, !newColumnTitle.trim() && styles.btnDisabled]} onPress={addColumn} disabled={!newColumnTitle.trim()}>
                <Text style={styles.btnTextPrimary}>Создать</Text>
              </Pressable>
            </View>
          </Panel>
        </View>
      </Modal>

      <Modal visible={showAddCard !== null} transparent animationType="fade" onRequestClose={() => setShowAddCard(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setShowAddCard(null)} />
        <View style={styles.modalCard}>
          <Panel padding={16}>
            <Text style={styles.modalTitle}>Новая карточка</Text>
            <TextInput
              style={styles.modalInput}
              value={newCardTitle}
              onChangeText={setNewCardTitle}
              placeholder="Заголовок"
              placeholderTextColor={theme.muted}
            />
            <TextInput
              style={[styles.modalInput, styles.modalInputMultiline]}
              value={newCardDesc}
              onChangeText={setNewCardDesc}
              placeholder="Описание"
              placeholderTextColor={theme.muted}
              multiline
            />
            <View style={styles.modalRow}>
              <Pressable style={[styles.btn, styles.btnGhost]} onPress={() => setShowAddCard(null)}>
                <Text style={styles.btnText}>Отмена</Text>
              </Pressable>
              <Pressable
                style={[styles.btn, styles.btnPrimary, !newCardTitle.trim() && styles.btnDisabled]}
                onPress={() => addCard(showAddCard || 0)}
                disabled={!newCardTitle.trim()}
              >
                <Text style={styles.btnTextPrimary}>Создать</Text>
              </Pressable>
            </View>
          </Panel>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.bg },
  root: { flex: 1, padding: 16, gap: 12 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  h1: { color: theme.ink, fontSize: 22, fontFamily: fonts.display.bold, flex: 1 },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: theme.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  addBtnText: { color: "#fff", fontFamily: fonts.body.black, fontSize: 18, marginTop: -1 },
  columns: { gap: 12, paddingBottom: 24 },
  colHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 10 },
  colTitle: { color: theme.ink, fontFamily: fonts.body.black, fontSize: 15, flex: 1 },
  smallAdd: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: theme.line,
  },
  smallAddText: { color: theme.ink, fontFamily: fonts.body.black, fontSize: 16, marginTop: -1 },
  cards: { gap: 10 },
  card: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: theme.line, borderRadius: 14, padding: 14 },
  cardTitle: { color: theme.ink, fontFamily: fonts.body.black },
  cardDesc: { color: theme.muted, fontFamily: fonts.body.regular, marginTop: 6 },
  moveRow: { marginTop: 10, gap: 6 },
  moveBtn: { paddingVertical: 8, paddingHorizontal: 10, borderRadius: 12, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.line },
  moveBtnText: { color: theme.muted, fontFamily: fonts.body.bold, fontSize: 12 },
  empty: { color: theme.muted, fontFamily: fonts.body.semibold, fontStyle: "italic" },
  modalBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.35)" },
  modalCard: { position: "absolute", left: 16, right: 16, top: 140 },
  modalTitle: { textAlign: "center", fontFamily: fonts.display.bold, fontSize: 18, color: theme.ink },
  modalInput: {
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: theme.ink,
    fontFamily: fonts.body.black,
    marginTop: 10,
  },
  modalInputMultiline: { minHeight: 90, textAlignVertical: "top" },
  modalRow: { flexDirection: "row", gap: 10, marginTop: 12 },
  btn: { flex: 1, minHeight: 42, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  btnGhost: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: theme.line },
  btnPrimary: { backgroundColor: theme.primary, borderWidth: 1, borderColor: theme.primary },
  btnDisabled: { opacity: 0.55 },
  btnText: { color: theme.ink, fontFamily: fonts.body.bold },
  btnTextPrimary: { color: "#FFFFFF", fontFamily: fonts.body.bold },
});
