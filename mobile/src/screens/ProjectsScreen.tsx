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

type Project = {
  id: number;
  name: string;
  is_favorite?: boolean;
  parent_id?: number | null;
  created_at?: string;
};

export function ProjectsScreen({ auth }: { auth: AuthContext }) {
  const token = auth.token;
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");

  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");

  const [editing, setEditing] = useState<Project | null>(null);
  const [editName, setEditName] = useState("");

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((p) => String(p.name || "").toLowerCase().includes(q));
  }, [projects, search]);

  const load = useCallback(async () => {
    const data = await apiRequest<Project[]>("/projects", { token });
    setProjects(Array.isArray(data) ? data : []);
  }, [token]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        await load();
      } catch (e: any) {
        if (!alive) return;
        Alert.alert("Ошибка", e?.message || "Не удалось загрузить проекты");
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

  async function createProject() {
    const name = newName.trim();
    if (!name) return;
    try {
      const created = await apiRequest<Project>("/projects", {
        method: "POST",
        token,
        body: { name, parent_id: null },
      });
      setProjects((prev) => [created, ...prev]);
      setNewName("");
      setShowCreate(false);
    } catch (e: any) {
      Alert.alert("Ошибка", e?.message || "Не удалось создать проект");
    }
  }

  function openEdit(project: Project) {
    setEditing(project);
    setEditName(project.name || "");
  }

  async function saveEdit() {
    if (!editing) return;
    const name = editName.trim();
    if (!name) return;
    try {
      const updated = await apiRequest<Project>(`/projects/${editing.id}`, {
        method: "PATCH",
        token,
        body: { name },
      });
      setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setEditing(null);
    } catch (e: any) {
      Alert.alert("Ошибка", e?.message || "Не удалось сохранить");
    }
  }

  async function deleteProject(project: Project) {
    Alert.alert("Удалить проект?", project.name, [
      { text: "Отмена", style: "cancel" },
      {
        text: "Удалить",
        style: "destructive",
        onPress: async () => {
          try {
            await apiRequest<void>(`/projects/${project.id}`, { method: "DELETE", token });
            setProjects((prev) => prev.filter((p) => p.id !== project.id));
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
          <Text style={styles.h1}>Проекты</Text>
          <Pressable style={styles.addBtn} onPress={() => setShowCreate(true)}>
            <Text style={styles.addBtnText}>＋</Text>
          </Pressable>
        </View>

        <TextInput
          style={styles.search}
          value={search}
          onChangeText={setSearch}
          placeholder="Поиск проекта"
          placeholderTextColor={theme.muted}
        />

        <FlatList
          data={visible}
          keyExtractor={(p) => String(p.id)}
          contentContainerStyle={styles.list}
          refreshing={refreshing}
          onRefresh={onRefresh}
          ListEmptyComponent={
            loading ? (
              <Text style={styles.empty}>Загрузка...</Text>
            ) : (
              <Text style={styles.empty}>{search.trim() ? "Ничего не найдено" : "Пока нет проектов"}</Text>
            )
          }
          renderItem={({ item }) => (
            <Pressable style={styles.item} onPress={() => openEdit(item)} onLongPress={() => deleteProject(item)}>
              <Text style={styles.itemTitle} numberOfLines={1}>
                {item.name}
              </Text>
              <Text style={styles.itemHint}>Редактировать</Text>
            </Pressable>
          )}
        />
      </View>

      <Modal visible={showCreate} transparent animationType="fade" onRequestClose={() => setShowCreate(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setShowCreate(false)} />
        <View style={styles.modalCard}>
          <Panel padding={16}>
            <Text style={styles.modalTitle}>Новый проект</Text>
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
              <Pressable style={[styles.btn, styles.btnPrimary, !newName.trim() && styles.btnDisabled]} onPress={createProject} disabled={!newName.trim()}>
                <Text style={styles.btnTextPrimary}>Создать</Text>
              </Pressable>
            </View>
          </Panel>
        </View>
      </Modal>

      <Modal visible={!!editing} transparent animationType="fade" onRequestClose={() => setEditing(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setEditing(null)} />
        <View style={styles.modalCard}>
          <Panel padding={16}>
            <Text style={styles.modalTitle}>Проект</Text>
            <TextInput
              style={styles.modalInput}
              value={editName}
              onChangeText={setEditName}
              placeholder="Название"
              placeholderTextColor={theme.muted}
            />
            <View style={styles.modalRow}>
              <Pressable style={[styles.btn, styles.btnGhost]} onPress={() => setEditing(null)}>
                <Text style={styles.btnText}>Отмена</Text>
              </Pressable>
              <Pressable style={[styles.btn, styles.btnPrimary, !editName.trim() && styles.btnDisabled]} onPress={saveEdit} disabled={!editName.trim()}>
                <Text style={styles.btnTextPrimary}>Сохранить</Text>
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
  list: { paddingBottom: 24, gap: 12, paddingTop: 2 },
  item: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 14,
    padding: 14,
  },
  itemTitle: { color: theme.ink, fontFamily: fonts.body.black, fontSize: 15 },
  itemHint: { color: theme.muted, fontFamily: fonts.body.semibold, fontSize: 12, marginTop: 8 },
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

