import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { apiRequest } from "../api/client";
import type { AuthContext } from "../navigation/AppNavigator";

type Task = {
  id: number;
  title: string;
  description?: string | null;
  status: "todo" | "in_progress" | "done";
  priority: "low" | "medium" | "high";
  due_date?: string | null;
  workflow_status: "not_started" | "in_progress" | "postponed" | "cancelled" | "note";
};

function statusLabel(status: Task["status"]) {
  if (status === "todo") return "To Do";
  if (status === "in_progress") return "In Progress";
  return "Done";
}

export function TasksScreen({ auth }: { auth: AuthContext }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");

  const token = auth.token;

  const grouped = useMemo(() => {
    const next: Record<string, Task[]> = { todo: [], in_progress: [], done: [] };
    for (const t of tasks) next[t.status].push(t);
    return next;
  }, [tasks]);

  const sections = useMemo(
    () => [
      { key: "todo" as const, title: "To Do", data: grouped.todo },
      { key: "in_progress" as const, title: "In Progress", data: grouped.in_progress },
      { key: "done" as const, title: "Done", data: grouped.done },
    ],
    [grouped]
  );

  const load = useCallback(async () => {
    const data = await apiRequest<Task[]>("/tasks", { token });
    setTasks(data);
  }, [token]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        await load();
      } catch (e: any) {
        if (!alive) return;
        Alert.alert("Ошибка", e?.message || "Не удалось загрузить задачи");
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

  async function createTask() {
    if (!newTitle.trim()) return;
    try {
      const task = await apiRequest<Task>("/tasks", {
        method: "POST",
        token,
        body: {
          title: newTitle.trim(),
          description: newDescription.trim() || null,
          status: "todo",
          priority: "medium",
        },
      });
      setNewTitle("");
      setNewDescription("");
      setTasks((prev) => [task, ...prev]);
    } catch (e: any) {
      Alert.alert("Ошибка", e?.message || "Не удалось создать задачу");
    }
  }

  async function toggleDone(task: Task) {
    try {
      const nextStatus: Task["status"] = task.status === "done" ? "todo" : "done";
      const updated = await apiRequest<Task>(`/tasks/${task.id}`, {
        method: "PATCH",
        token,
        body: { status: nextStatus },
      });
      setTasks((prev) => prev.map((t) => (t.id === task.id ? updated : t)));
    } catch (e: any) {
      Alert.alert("Ошибка", e?.message || "Не удалось обновить задачу");
    }
  }

  async function removeTask(task: Task) {
    Alert.alert("Удалить?", task.title, [
      { text: "Отмена", style: "cancel" },
      {
        text: "Удалить",
        style: "destructive",
        onPress: async () => {
          try {
            await apiRequest<void>(`/tasks/${task.id}`, { method: "DELETE", token });
            setTasks((prev) => prev.filter((t) => t.id !== task.id));
          } catch (e: any) {
            Alert.alert("Ошибка", e?.message || "Не удалось удалить");
          }
        },
      },
    ]);
  }

  return (
    <View style={styles.safe}>
      <View style={styles.root}>
      <View style={styles.headerRow}>
        <Text style={styles.headerTitle}>Мои задачи</Text>
        <Pressable onPress={() => auth.signOut()} style={styles.headerBtn}>
          <Text style={styles.headerBtnText}>Выйти</Text>
        </Pressable>
      </View>

      <View style={styles.createCard}>
        <TextInput
          style={styles.input}
          value={newTitle}
          onChangeText={setNewTitle}
          placeholder="Новая задача"
          placeholderTextColor="#7A8798"
        />
        <TextInput
          style={[styles.input, styles.inputMultiline]}
          value={newDescription}
          onChangeText={setNewDescription}
          placeholder="Описание (опционально)"
          placeholderTextColor="#7A8798"
          multiline
        />
        <Pressable style={[styles.button, !newTitle.trim() && styles.buttonDisabled]} onPress={createTask} disabled={!newTitle.trim()}>
          <Text style={styles.buttonText}>Добавить</Text>
        </Pressable>
      </View>

      <FlatList
        data={sections}
        keyExtractor={(item) => item.key}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E7EEF8" />}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{item.title}</Text>
            {item.data.length === 0 ? (
              <Text style={styles.sectionEmpty}>Пусто</Text>
            ) : (
              item.data.map((task) => (
                <View key={task.id} style={styles.taskCard}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.taskTitle} numberOfLines={2}>
                      {task.title}
                    </Text>
                    {!!task.description && (
                      <Text style={styles.taskDescription} numberOfLines={3}>
                        {task.description}
                      </Text>
                    )}
                    <Text style={styles.taskMeta}>
                      {statusLabel(task.status)} • {task.priority}
                    </Text>
                  </View>
                  <View style={styles.taskActions}>
                    <Pressable onPress={() => toggleDone(task)} style={styles.smallBtn}>
                      <Text style={styles.smallBtnText}>{task.status === "done" ? "↩" : "✓"}</Text>
                    </Pressable>
                    <Pressable onPress={() => removeTask(task)} style={[styles.smallBtn, styles.smallBtnDanger]}>
                      <Text style={styles.smallBtnText}>🗑</Text>
                    </Pressable>
                  </View>
                </View>
              ))
            )}
          </View>
        )}
        ListEmptyComponent={
          loading ? <Text style={styles.sectionEmpty}>Загрузка...</Text> : <Text style={styles.sectionEmpty}>Нет данных</Text>
        }
      />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#0B0F14",
  },
  root: {
    flex: 1,
    padding: 16,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  headerTitle: {
    color: "#E7EEF8",
    fontSize: 20,
    fontWeight: "700",
  },
  headerBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "#111824",
    borderWidth: 1,
    borderColor: "#1E2A3A",
  },
  headerBtnText: {
    color: "#A7B4C4",
    fontWeight: "600",
  },
  createCard: {
    backgroundColor: "#0E141E",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#1E2A3A",
    padding: 12,
    gap: 10,
    marginBottom: 12,
  },
  input: {
    backgroundColor: "#111824",
    color: "#E7EEF8",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#1E2A3A",
  },
  inputMultiline: {
    minHeight: 52,
  },
  button: {
    backgroundColor: "#4C7DFF",
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    color: "#07101F",
    fontWeight: "800",
  },
  listContent: {
    paddingBottom: 24,
  },
  section: {
    marginTop: 14,
  },
  sectionTitle: {
    color: "#A7B4C4",
    fontWeight: "700",
    marginBottom: 8,
  },
  sectionEmpty: {
    color: "#556476",
    paddingVertical: 6,
  },
  taskCard: {
    flexDirection: "row",
    gap: 10,
    backgroundColor: "#111824",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#1E2A3A",
    padding: 12,
    marginBottom: 10,
  },
  taskTitle: {
    color: "#E7EEF8",
    fontWeight: "700",
    marginBottom: 4,
  },
  taskDescription: {
    color: "#A7B4C4",
    marginBottom: 8,
  },
  taskMeta: {
    color: "#556476",
    fontSize: 12,
  },
  taskActions: {
    gap: 8,
    justifyContent: "flex-start",
  },
  smallBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#0E141E",
    borderWidth: 1,
    borderColor: "#1E2A3A",
  },
  smallBtnDanger: {
    borderColor: "#3A1E28",
  },
  smallBtnText: {
    color: "#E7EEF8",
    fontWeight: "700",
  },
});
