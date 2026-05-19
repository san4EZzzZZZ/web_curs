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
import { isValidEmail, removeCyrillic } from "../utils/validators";

type Employee = {
  id: number;
  full_name: string;
  email: string;
  role?: string;
  department_id?: number;
  department_name?: string;
  invitation_sent?: boolean;
};

function initials(name: string) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);
  if (!parts.length) return "??";
  return parts.map((p) => p.charAt(0).toUpperCase()).join("");
}

export function PeopleScreen({ auth }: { auth: AuthContext }) {
  const token = auth.token;
  const [people, setPeople] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");

  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");

  const [editing, setEditing] = useState<Employee | null>(null);
  const [editName, setEditName] = useState("");

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return people;
    return people.filter((p) => {
      const hay = `${p.full_name || ""}\n${p.email || ""}\n${p.department_name || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [people, search]);

  const load = useCallback(async () => {
    const data = await apiRequest<Employee[]>("/employees", { token });
    setPeople(Array.isArray(data) ? data : []);
  }, [token]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        await load();
      } catch (e: any) {
        if (!alive) return;
        Alert.alert("Ошибка", e?.message || "Не удалось загрузить сотрудников");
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

  async function createEmployee() {
    const full_name = newName.trim();
    const email = newEmail.trim().toLowerCase();
    if (full_name.length < 2) {
      Alert.alert("Ошибка", "Имя должно быть не короче 2 символов");
      return;
    }
    if (!isValidEmail(email)) {
      Alert.alert("Ошибка", "Некорректный email");
      return;
    }
    try {
      const created = await apiRequest<Employee>("/employees", {
        method: "POST",
        token,
        body: { full_name, email },
      });
      setPeople((prev) => [created, ...prev]);
      setNewName("");
      setNewEmail("");
      setShowCreate(false);
    } catch (e: any) {
      Alert.alert("Ошибка", e?.message || "Не удалось добавить сотрудника");
    }
  }

  function openEdit(person: Employee) {
    setEditing(person);
    setEditName(person.full_name || "");
  }

  async function saveEdit() {
    if (!editing) return;
    const full_name = editName.trim();
    if (full_name.length < 2) return;
    try {
      const updated = await apiRequest<Employee>(`/employees/${editing.id}`, {
        method: "PATCH",
        token,
        body: { full_name },
      });
      setPeople((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setEditing(null);
    } catch (e: any) {
      Alert.alert("Ошибка", e?.message || "Не удалось сохранить");
    }
  }

  async function deleteEmployee(person: Employee) {
    Alert.alert("Удалить сотрудника?", person.full_name, [
      { text: "Отмена", style: "cancel" },
      {
        text: "Удалить",
        style: "destructive",
        onPress: async () => {
          try {
            await apiRequest<void>(`/employees/${person.id}`, { method: "DELETE", token });
            setPeople((prev) => prev.filter((p) => p.id !== person.id));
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
          <Text style={styles.h1}>Сотрудники</Text>
          <Pressable style={styles.addBtn} onPress={() => setShowCreate(true)}>
            <Text style={styles.addBtnText}>＋</Text>
          </Pressable>
        </View>

        <TextInput
          style={styles.search}
          value={search}
          onChangeText={setSearch}
          placeholder="Поиск"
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
              <Text style={styles.empty}>{search.trim() ? "Ничего не найдено" : "Пока никого нет"}</Text>
            )
          }
          renderItem={({ item }) => (
            <Pressable style={styles.item} onPress={() => openEdit(item)} onLongPress={() => deleteEmployee(item)}>
              <View style={styles.row}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{initials(item.full_name || item.email)}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name} numberOfLines={1}>
                    {item.full_name}
                  </Text>
                  <Text style={styles.email} numberOfLines={1}>
                    {item.email}
                  </Text>
                  {!!item.department_name && <Text style={styles.meta}>{item.department_name}</Text>}
                </View>
                {!!item.invitation_sent && <Text style={styles.invite}>INV</Text>}
              </View>
            </Pressable>
          )}
        />
      </View>

      <Modal visible={showCreate} transparent animationType="fade" onRequestClose={() => setShowCreate(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setShowCreate(false)} />
        <View style={styles.modalCard}>
          <Panel padding={16}>
            <Text style={styles.modalTitle}>Новый сотрудник</Text>
            <TextInput
              style={styles.modalInput}
              value={newName}
              onChangeText={setNewName}
              placeholder="Полное имя"
              placeholderTextColor={theme.muted}
            />
            <TextInput
              style={styles.modalInput}
              value={newEmail}
              onChangeText={(v) => setNewEmail(removeCyrillic(v))}
              placeholder="Email"
              placeholderTextColor={theme.muted}
              autoCapitalize="none"
            />
            <View style={styles.modalRow}>
              <Pressable style={[styles.btn, styles.btnGhost]} onPress={() => setShowCreate(false)}>
                <Text style={styles.btnText}>Отмена</Text>
              </Pressable>
              <Pressable
                style={[styles.btn, styles.btnPrimary, (!newName.trim() || !newEmail.trim()) && styles.btnDisabled]}
                onPress={createEmployee}
                disabled={!newName.trim() || !newEmail.trim()}
              >
                <Text style={styles.btnTextPrimary}>Добавить</Text>
              </Pressable>
            </View>
          </Panel>
        </View>
      </Modal>

      <Modal visible={!!editing} transparent animationType="fade" onRequestClose={() => setEditing(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setEditing(null)} />
        <View style={styles.modalCard}>
          <Panel padding={16}>
            <Text style={styles.modalTitle}>Сотрудник</Text>
            <TextInput
              style={styles.modalInput}
              value={editName}
              onChangeText={setEditName}
              placeholder="Полное имя"
              placeholderTextColor={theme.muted}
            />
            <View style={styles.modalRow}>
              <Pressable style={[styles.btn, styles.btnGhost]} onPress={() => setEditing(null)}>
                <Text style={styles.btnText}>Отмена</Text>
              </Pressable>
              <Pressable style={[styles.btn, styles.btnPrimary, editName.trim().length < 2 && styles.btnDisabled]} onPress={saveEdit} disabled={editName.trim().length < 2}>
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
  item: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: theme.line, borderRadius: 14, padding: 14 },
  row: { flexDirection: "row", gap: 12, alignItems: "center" },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: "#EEF4FF",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: theme.line,
  },
  avatarText: { color: "#2851A3", fontFamily: fonts.body.black, fontSize: 12 },
  name: { color: theme.ink, fontFamily: fonts.body.black, fontSize: 15 },
  email: { color: theme.muted, fontFamily: fonts.body.regular, marginTop: 2 },
  meta: { color: theme.muted, fontFamily: fonts.body.semibold, marginTop: 6, fontSize: 12 },
  invite: { color: theme.accent, fontFamily: fonts.body.black, fontSize: 11 },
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
