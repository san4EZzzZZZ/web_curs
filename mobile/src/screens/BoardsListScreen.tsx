import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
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

export type Board = {
  id: number;
  name: string;
  created_at?: string;
};

export function BoardsListScreen({
  auth,
  onOpenBoard,
}: {
  auth: AuthContext;
  onOpenBoard: (boardId: number, name?: string) => void;
}) {
  const token = auth.token;
  const [boards, setBoards] = useState<Board[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return boards;
    return boards.filter((b) => String(b.name || "").toLowerCase().includes(q));
  }, [boards, search]);

  const load = useCallback(async () => {
    const data = await apiRequest<Board[]>("/boards", { token });
    setBoards(Array.isArray(data) ? data : []);
  }, [token]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        await load();
      } catch (e: any) {
        if (!alive) return;
        Alert.alert("Ошибка", e?.message || "Не удалось загрузить доски");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await load();
    } catch (e: any) {
      Alert.alert("Ошибка", e?.message || "Не удалось обновить");
    } finally {
      setRefreshing(false);
    }
  }, [load]);

  async function createBoard() {
    const name = newName.trim();
    if (!name) return;
    try {
      const created = await apiRequest<Board>("/boards", {
        method: "POST",
        token,
        body: { name, with_default_columns: true },
      });
      setBoards((prev) => [created, ...prev]);
      setNewName("");
      setShowCreate(false);
      onOpenBoard(created.id, created.name);
    } catch (e: any) {
      Alert.alert("Ошибка", e?.message || "Не удалось создать доску");
    }
  }

  async function deleteBoard(board: Board) {
    Alert.alert("Удалить доску?", board.name, [
      { text: "Отмена", style: "cancel" },
      {
        text: "Удалить",
        style: "destructive",
        onPress: async () => {
          try {
            await apiRequest<void>(`/boards/${board.id}`, { method: "DELETE", token });
            setBoards((prev) => prev.filter((b) => b.id !== board.id));
          } catch (e: any) {
            Alert.alert("Ошибка", e?.message || "Не удалось удалить");
          }
        },
      },
    ]);
  }

  return (
    <View style={styles.safe}>
      <AppBackground />
      <View style={styles.root}>
        <View style={styles.header}>
          <Text style={styles.h1}>Доски</Text>
          <Pressable style={styles.addBtn} onPress={() => setShowCreate(true)}>
            <Text style={styles.addBtnText}>＋</Text>
          </Pressable>
        </View>

        <TextInput
          style={styles.search}
          value={search}
          onChangeText={setSearch}
          placeholder="Поиск доски"
          placeholderTextColor={theme.muted}
        />

        <FlatList
          data={visible}
          keyExtractor={(b) => String(b.id)}
          numColumns={2}
          columnWrapperStyle={styles.gridRow}
          contentContainerStyle={styles.grid}
          refreshing={refreshing}
          onRefresh={onRefresh}
          ListEmptyComponent={
            loading ? (
              <Text style={styles.empty}>Загрузка...</Text>
            ) : (
              <Text style={styles.empty}>{search.trim() ? "Ничего не найдено" : "Пока нет досок"}</Text>
            )
          }
          renderItem={({ item }) => (
            <Pressable style={styles.boardCard} onPress={() => onOpenBoard(item.id, item.name)} onLongPress={() => deleteBoard(item)}>
              <Text style={styles.boardTitle} numberOfLines={2}>
                {item.name}
              </Text>
              <Text style={styles.boardHint}>Открыть</Text>
            </Pressable>
          )}
        />
      </View>

      <Modal visible={showCreate} transparent animationType="fade" onRequestClose={() => setShowCreate(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setShowCreate(false)} />
        <View style={styles.modalCard}>
          <Panel padding={16}>
            <Text style={styles.modalTitle}>Новая доска</Text>
            <TextInput
              style={styles.modalInput}
              value={newName}
              onChangeText={setNewName}
              placeholder="Название"
              placeholderTextColor={theme.muted}
            />
            <View style={styles.modalRow}>
              <Pressable style={[styles.btn, styles.btnGhost]} onPress={() => setShowCreate(false)}>
                <Text style={styles.btnText}>Отмена</Text>
              </Pressable>
              <Pressable style={[styles.btn, styles.btnPrimary, !newName.trim() && styles.btnDisabled]} onPress={createBoard} disabled={!newName.trim()}>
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
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  h1: { color: theme.ink, fontSize: 24, fontFamily: fonts.display.bold },
  addBtn: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: theme.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  addBtnText: { color: "#fff", fontFamily: fonts.body.black, fontSize: 18, marginTop: -1 },
  search: {
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: theme.ink,
    fontFamily: fonts.body.black,
  },
  grid: { paddingBottom: 24 },
  gridRow: { gap: 12 },
  boardCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 14,
    padding: 14,
    marginTop: 12,
    minHeight: 110,
    justifyContent: "space-between",
  },
  boardTitle: { color: theme.ink, fontFamily: fonts.body.black, fontSize: 15 },
  boardHint: { color: theme.muted, fontFamily: fonts.body.semibold, fontSize: 12 },
  empty: { color: theme.muted, fontFamily: fonts.body.semibold, fontStyle: "italic", marginTop: 14 },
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
  modalRow: { flexDirection: "row", gap: 10, marginTop: 12 },
  btn: { flex: 1, minHeight: 42, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  btnGhost: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: theme.line },
  btnPrimary: { backgroundColor: theme.primary, borderWidth: 1, borderColor: theme.primary },
  btnDisabled: { opacity: 0.55 },
  btnText: { color: theme.ink, fontFamily: fonts.body.bold },
  btnTextPrimary: { color: "#FFFFFF", fontFamily: fonts.body.bold },
});

