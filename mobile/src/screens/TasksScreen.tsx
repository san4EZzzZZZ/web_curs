import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { apiRequest } from "../api/client";
import type { AuthContext } from "../navigation/AppNavigator";
import { AppBackground } from "../ui/AppBackground";
import { Badge } from "../ui/Badge";
import { Panel } from "../ui/Panel";
import { fonts } from "../ui/typography";
import { theme } from "../ui/theme";
import { CheckboxCheckedIcon, CheckboxEmptyIcon, FilterIcon, InboxBackIcon, MoreIcon, PlusIcon, SortIcon, WorkflowGlyph } from "../ui/taskIcons";

type Task = {
  id: number;
  title: string;
  description?: string | null;
  status: "todo" | "in_progress" | "done";
  priority: "low" | "medium" | "high";
  due_date?: string | null;
  section?: string | null;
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
  const [quickTitle, setQuickTitle] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | Task["status"]>("all");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [isTopFilterOpen, setIsTopFilterOpen] = useState(false);
  const [isTopSortOpen, setIsTopSortOpen] = useState(false);
  const [isTopMoreOpen, setIsTopMoreOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const [editing, setEditing] = useState<Task | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editStatus, setEditStatus] = useState<Task["status"]>("todo");
  const [editPriority, setEditPriority] = useState<Task["priority"]>("medium");
  const [workflowMenuTask, setWorkflowMenuTask] = useState<Task | null>(null);

  const token = auth.token;

  const grouped = useMemo(() => {
    const next: Record<string, Task[]> = { todo: [], in_progress: [], done: [] };
    for (const t of tasks) next[t.status].push(t);
    return next;
  }, [tasks]);

  const [viewMode, setViewMode] = useState<"list" | "kanban">("list");
  const [taskView, setTaskView] = useState<"inbox" | "tasks">("inbox");

  const visibleTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    let next = tasks.slice();

    next = next.filter((t) => (taskView === "inbox" ? (t.section || "") === "inbox" : (t.section || "") !== "inbox"));

    if (filterStatus !== "all") {
      next = next.filter((t) => t.status === filterStatus);
    }

    if (q) {
      next = next.filter((t) => {
        const hay = `${t.title || ""}\n${t.description || ""}`.toLowerCase();
        return hay.includes(q);
      });
    }

    next.sort((a, b) => {
      const ad = a.due_date ? new Date(a.due_date).getTime() : Number.MAX_SAFE_INTEGER;
      const bd = b.due_date ? new Date(b.due_date).getTime() : Number.MAX_SAFE_INTEGER;
      const diff = ad - bd;
      if (diff !== 0) return sortOrder === "asc" ? diff : -diff;
      return sortOrder === "asc" ? a.id - b.id : b.id - a.id;
    });

    return next;
  }, [filterStatus, search, sortOrder, taskView, tasks]);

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

  async function createQuickTask() {
    if (!quickTitle.trim()) return;
    try {
      const task = await apiRequest<Task>("/tasks", {
        method: "POST",
        token,
        body: {
          title: quickTitle.trim(),
          description: null,
          status: "todo",
          priority: "medium",
        },
      });
      setQuickTitle("");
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

  async function patchTask(taskId: number, fields: Record<string, unknown>) {
    const updated = await apiRequest<Task>(`/tasks/${taskId}`, {
      method: "PATCH",
      token,
      body: fields,
    });
    setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
    return updated;
  }

  async function applyWorkflow(task: Task, workflowId: Task["workflow_status"]) {
    try {
      await patchTask(task.id, { workflow_status: workflowId });
    } catch (e: any) {
      Alert.alert("Ошибка", e?.message || "Не удалось обновить статус");
    } finally {
      setWorkflowMenuTask(null);
    }
  }

  async function toggleComplete(task: Task) {
    const isDone = task.status === "done";
    try {
      if (isDone) {
        const wf = (task.workflow_status || "not_started") as Task["workflow_status"];
        const nextStatus: Task["status"] = wf === "in_progress" ? "in_progress" : "todo";
        await patchTask(task.id, { status: nextStatus });
      } else {
        await patchTask(task.id, { status: "done" });
      }
    } catch (e: any) {
      Alert.alert("Ошибка", e?.message || "Не удалось обновить");
    } finally {
      setWorkflowMenuTask(null);
    }
  }

  function openEdit(task: Task) {
    setEditing(task);
    setEditTitle(task.title || "");
    setEditDescription(task.description || "");
    setEditStatus(task.status || "todo");
    setEditPriority(task.priority || "medium");
  }

  async function saveEdit() {
    if (!editing) return;
    const title = editTitle.trim();
    if (!title) return;
    try {
      const updated = await apiRequest<Task>(`/tasks/${editing.id}`, {
        method: "PATCH",
        token,
        body: {
          title,
          description: editDescription.trim() || null,
          status: editStatus,
          priority: editPriority,
        },
      });
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      setEditing(null);
    } catch (e: any) {
      Alert.alert("Ошибка", e?.message || "Не удалось сохранить");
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
      <AppBackground />
      <View style={styles.root}>
        <View style={styles.inboxHead}>
          <Pressable style={styles.iconBtn} onPress={() => setTaskView((v) => (v === "inbox" ? "tasks" : "inbox"))}>
            <InboxBackIcon />
          </Pressable>
          <Text style={styles.h1}>{taskView === "inbox" ? "Входящие" : "Задачи"}</Text>
          <View style={styles.inboxTools}>
            <Pressable
              onPress={() => {
                setIsTopFilterOpen((v) => !v);
                setIsTopSortOpen(false);
                setIsTopMoreOpen(false);
              }}
              style={[styles.iconBtn, isTopFilterOpen && styles.iconBtnActive]}
            >
              <FilterIcon color={isTopFilterOpen ? "#FFFFFF" : "#6D6558"} />
            </Pressable>
            <Pressable
              onPress={() => {
                setIsTopSortOpen((v) => !v);
                setIsTopFilterOpen(false);
                setIsTopMoreOpen(false);
              }}
              style={[styles.iconBtn, isTopSortOpen && styles.iconBtnActive]}
            >
              <SortIcon color={isTopSortOpen ? "#FFFFFF" : "#6D6558"} />
            </Pressable>
            <Pressable
              onPress={() => {
                setIsTopMoreOpen((v) => !v);
                setIsTopFilterOpen(false);
                setIsTopSortOpen(false);
              }}
              style={[styles.iconBtn, isTopMoreOpen && styles.iconBtnActive]}
            >
              <MoreIcon color={isTopMoreOpen ? "#FFFFFF" : "#6D6558"} />
            </Pressable>
          </View>
        </View>

        {(isTopFilterOpen || isTopSortOpen || isTopMoreOpen) && (
          <Panel padding={12}>
            {isTopFilterOpen && (
              <View style={styles.topRow}>
                {(["all", "todo", "in_progress", "done"] as const).map((st) => (
                  <Pressable
                    key={st}
                    onPress={() => setFilterStatus(st)}
                    style={[styles.filterChip, filterStatus === st && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterChipText, filterStatus === st && styles.filterChipTextActive]}>
                      {st === "all" ? "Все" : statusLabel(st as any)}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
            {isTopSortOpen && (
              <View style={styles.topRow}>
                <Pressable
                  onPress={() => setSortOrder("asc")}
                  style={[styles.filterChip, sortOrder === "asc" && styles.filterChipActive]}
                >
                  <Text style={[styles.filterChipText, sortOrder === "asc" && styles.filterChipTextActive]}>
                    По времени ↑
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setSortOrder("desc")}
                  style={[styles.filterChip, sortOrder === "desc" && styles.filterChipActive]}
                >
                  <Text style={[styles.filterChipText, sortOrder === "desc" && styles.filterChipTextActive]}>
                    По времени ↓
                  </Text>
                </Pressable>
              </View>
            )}
            {isTopMoreOpen && (
              <View style={styles.topRow}>
                <Pressable onPress={() => setIsSearchOpen(true)} style={[styles.btn, styles.btnGhost]}>
                  <Text style={styles.btnText}>Поиск</Text>
                </Pressable>
                <Pressable onPress={() => setViewMode((v) => (v === "list" ? "kanban" : "list"))} style={[styles.btn, styles.btnGhost]}>
                  <Text style={styles.btnText}>{viewMode === "list" ? "Канбан" : "Список"}</Text>
                </Pressable>
                <Pressable onPress={() => auth.signOut()} style={[styles.btn, styles.btnDanger]}>
                  <Text style={styles.btnDangerText}>Выйти</Text>
                </Pressable>
              </View>
            )}
          </Panel>
        )}

        <View style={styles.quickAdd}>
          <View style={styles.quickPlus}>
            <PlusIcon />
          </View>
          <TextInput
            style={styles.quickInput}
            value={quickTitle}
            onChangeText={setQuickTitle}
            placeholder="Добавить задачу"
            placeholderTextColor={theme.muted}
            onSubmitEditing={createQuickTask}
            returnKeyType="done"
          />
        </View>

        {viewMode === "list" ? (
          <View style={styles.taskListWrap}>
            <FlatList
              data={visibleTasks}
              keyExtractor={(t) => String(t.id)}
              refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.ink} />}
              contentContainerStyle={styles.listContent}
              ListEmptyComponent={
                loading ? <Text style={styles.empty}>Загрузка...</Text> : <Text style={styles.empty}>Пока задач нет</Text>
              }
              renderItem={({ item: task }) => (
                <Pressable style={styles.inboxItem} onPress={() => openEdit(task)} onLongPress={() => removeTask(task)}>
                  <View style={styles.inboxRow}>
                    <Pressable
                      style={[
                        styles.inboxCheck,
                        task.status !== "done" && styles.inboxCheckWorkflow,
                        task.status !== "done" && (task.workflow_status === "in_progress" ? styles.wfInProgress : null),
                        task.status !== "done" && (task.workflow_status === "postponed" ? styles.wfPostponed : null),
                        task.status !== "done" && (task.workflow_status === "cancelled" ? styles.wfCancelled : null),
                        task.status !== "done" && (task.workflow_status === "note" ? styles.wfNote : null),
                      ]}
                      onPress={(e) => {
                        e.stopPropagation();
                        setWorkflowMenuTask(task);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel="Статус"
                    >
                      {task.status === "done" ? (
                        <CheckboxCheckedIcon />
                      ) : (
                        <WorkflowGlyph status={(task.workflow_status || "not_started") as any} color="#6D6558" />
                      )}
                    </Pressable>
                    <View style={{ flex: 1 }}>
                      <Text style={task.status === "done" ? styles.inboxTitleDone : styles.inboxTitle} numberOfLines={1}>
                        {task.title}
                      </Text>
                      {!!task.description && (
                        <Text style={styles.inboxDesc} numberOfLines={2}>
                          {task.description}
                        </Text>
                      )}
                    </View>
                  </View>
                  <View style={styles.inboxFooter}>
                    <View style={styles.inboxAvatar}>
                      <Text style={styles.inboxAvatarText}>A</Text>
                    </View>
                    <View style={styles.inboxGhostRow} />
                  </View>
                </Pressable>
              )}
            />
          </View>
        ) : (
          <View style={styles.kanban}>
            {(["todo", "in_progress", "done"] as const).map((col) => (
              <Panel key={col} padding={12}>
                <Text style={styles.kanbanTitle}>{statusLabel(col)}</Text>
                <View style={styles.kanbanCards}>
                  {(grouped[col] || []).length === 0 ? (
                    <Text style={styles.empty}>Пусто</Text>
                  ) : (
                    grouped[col].filter((t) => filterStatus === "all" || t.status === filterStatus).map((task) => (
                      <Pressable key={task.id} onPress={() => openEdit(task)} onLongPress={() => removeTask(task)} style={styles.kanbanCard}>
                        <Text style={styles.kanbanCardTitle} numberOfLines={2}>
                          {task.title}
                        </Text>
                        {!!task.description && (
                          <Text style={styles.kanbanCardDesc} numberOfLines={2}>
                            {task.description}
                          </Text>
                        )}
                        <View style={styles.metaRow}>
                          <Badge kind="priority" value={task.priority} label={task.priority} />
                        </View>
                      </Pressable>
                    ))
                  )}
                </View>
              </Panel>
            ))}
          </View>
        )}
      </View>

      <Modal visible={isSearchOpen} transparent animationType="fade" onRequestClose={() => setIsSearchOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setIsSearchOpen(false)} />
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>Поиск</Text>
          <TextInput
            style={styles.modalInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Введите запрос"
            placeholderTextColor={theme.muted}
          />
          <Pressable style={[styles.btn, styles.btnGhost]} onPress={() => setIsSearchOpen(false)}>
            <Text style={styles.btnText}>Закрыть</Text>
          </Pressable>
        </View>
      </Modal>

      <Modal visible={!!editing} transparent animationType="fade" onRequestClose={() => setEditing(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setEditing(null)} />
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>Задача</Text>
          <TextInput
            style={styles.modalInput}
            value={editTitle}
            onChangeText={setEditTitle}
            placeholder="Заголовок"
            placeholderTextColor={theme.muted}
          />
          <TextInput
            style={[styles.modalInput, styles.modalInputMultiline]}
            value={editDescription}
            onChangeText={setEditDescription}
            placeholder="Описание"
            placeholderTextColor={theme.muted}
            multiline
          />
          <View style={styles.topRow}>
            {(["todo", "in_progress", "done"] as const).map((st) => (
              <Pressable key={st} onPress={() => setEditStatus(st)} style={[styles.filterChip, editStatus === st && styles.filterChipActive]}>
                <Text style={[styles.filterChipText, editStatus === st && styles.filterChipTextActive]}>{statusLabel(st)}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.topRow}>
            {(["low", "medium", "high"] as const).map((p) => (
              <Pressable key={p} onPress={() => setEditPriority(p)} style={[styles.filterChip, editPriority === p && styles.filterChipActive]}>
                <Text style={[styles.filterChipText, editPriority === p && styles.filterChipTextActive]}>{p}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.topRow}>
            <Pressable style={[styles.btn, styles.btnGhost]} onPress={() => setEditing(null)}>
              <Text style={styles.btnText}>Отмена</Text>
            </Pressable>
            <Pressable style={[styles.btn, styles.btnPrimary]} onPress={saveEdit} disabled={!editTitle.trim()}>
              <Text style={styles.btnTextPrimary}>Сохранить</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal visible={!!workflowMenuTask} transparent animationType="fade" onRequestClose={() => setWorkflowMenuTask(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setWorkflowMenuTask(null)} />
        <View style={styles.workflowCard}>
          <Text style={styles.workflowTitle}>Статус</Text>
          {(["not_started", "in_progress", "postponed", "cancelled", "note"] as const).map((wf) => {
            const active = workflowMenuTask?.status !== "done" && (workflowMenuTask?.workflow_status || "not_started") === wf;
            const labelMap: Record<typeof wf, string> = {
              not_started: "Не началось",
              in_progress: "В работе",
              postponed: "Отложено",
              cancelled: "Отменено",
              note: "Заметка",
            };
            return (
              <Pressable
                key={wf}
                style={[styles.workflowItem, active && styles.workflowItemActive]}
                onPress={() => workflowMenuTask && applyWorkflow(workflowMenuTask, wf)}
              >
                <Text style={[styles.workflowItemText, active && styles.workflowItemTextActive]}>{labelMap[wf]}</Text>
              </Pressable>
            );
          })}
          <View style={styles.workflowDivider} />
          <Pressable
            style={[styles.workflowItem, workflowMenuTask?.status === "done" && styles.workflowItemActive]}
            onPress={() => workflowMenuTask && toggleComplete(workflowMenuTask)}
          >
            <Text
              style={[
                styles.workflowItemText,
                workflowMenuTask?.status === "done" && styles.workflowItemTextActive,
              ]}
            >
              {workflowMenuTask?.status === "done" ? "Снять завершение" : "Завершено"}
            </Text>
          </Pressable>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.bg,
  },
  root: {
    flex: 1,
    padding: 16,
    gap: 12,
  },
  inboxHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  h1: {
    margin: 0 as any,
    color: theme.ink,
    fontSize: 24,
    fontFamily: fonts.display.bold,
    flex: 1,
  },
  inboxTools: {
    flexDirection: "row",
    gap: 8,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#CFC4B2",
    backgroundColor: theme.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  iconBtnActive: {
    backgroundColor: theme.primary,
    borderColor: theme.primary,
  },
  controls: {
    flexDirection: "row",
    gap: 8,
  },
  btn: {
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    minHeight: 42,
    alignItems: "center",
    justifyContent: "center",
  },
  btnGhost: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: theme.line,
  },
  btnPrimary: {
    backgroundColor: theme.primary,
    borderWidth: 1,
    borderColor: theme.primary,
  },
  btnDanger: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#F2B8B5",
  },
  btnDangerText: {
    color: theme.danger,
    fontFamily: fonts.body.bold,
  },
  btnToggleActive: {
    backgroundColor: theme.primary,
    borderWidth: 1,
    borderColor: theme.primary,
  },
  btnText: {
    color: theme.ink,
    fontFamily: fonts.body.bold,
  },
  btnTextPrimary: {
    color: "#FFFFFF",
    fontFamily: fonts.body.bold,
  },
  metaRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 10,
  },
  topRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    alignItems: "center",
  },
  filterChip: {
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    minHeight: 42,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: theme.line,
  },
  filterChipActive: {
    backgroundColor: theme.primary,
    borderColor: theme.primary,
  },
  filterChipText: {
    color: theme.ink,
    fontFamily: fonts.body.bold,
  },
  filterChipTextActive: {
    color: "#FFFFFF",
    fontFamily: fonts.body.bold,
  },
  taskListWrap: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 24,
    gap: 12,
  },
  inboxItem: {
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 14,
    padding: 14,
    minHeight: 110,
  },
  inboxRow: {
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
  },
  inboxCheck: {
    width: 34,
    height: 34,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  inboxCheckWorkflow: {
    backgroundColor: "#FFFFFF",
  },
  wfInProgress: {
    backgroundColor: "#E5F4FF",
    borderColor: "#BBDFF2",
  },
  wfPostponed: {
    backgroundColor: "#FFF0D8",
    borderColor: "#E4CFA8",
  },
  wfCancelled: {
    backgroundColor: "#FFE8E8",
    borderColor: "#F2B8B5",
  },
  wfNote: {
    backgroundColor: "#EEF4FF",
    borderColor: "#C7D6F6",
  },
  inboxTitle: {
    color: theme.ink,
    fontFamily: fonts.display.bold,
    fontSize: 20,
  },
  inboxTitleDone: {
    color: theme.muted,
    fontFamily: fonts.display.bold,
    fontSize: 20,
    textDecorationLine: "line-through",
  },
  inboxDesc: {
    color: theme.muted,
    fontFamily: fonts.body.regular,
    marginTop: 6,
    fontSize: 14,
  },
  inboxFooter: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  inboxAvatar: {
    width: 28,
    height: 28,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#BBA98E",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  inboxAvatarText: {
    color: theme.ink,
    fontFamily: fonts.body.black,
    fontSize: 12,
  },
  inboxGhostRow: {
    height: 28,
    width: 140,
    borderRadius: 12,
    backgroundColor: "rgba(0,0,0,0.04)",
  },
  empty: {
    color: theme.muted,
    fontFamily: fonts.body.semibold,
    fontStyle: "italic",
  },
  kanban: {
    gap: 12,
    paddingBottom: 24,
  },
  kanbanTitle: {
    color: theme.ink,
    fontFamily: fonts.body.black,
    fontSize: 14,
    marginBottom: 8,
  },
  kanbanCards: {
    gap: 10,
  },
  kanbanCard: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 14,
    padding: 14,
  },
  kanbanCardTitle: {
    color: theme.ink,
    fontFamily: fonts.body.black,
  },
  kanbanCardDesc: {
    color: theme.muted,
    fontFamily: fonts.body.regular,
    marginTop: 6,
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  modalCard: {
    position: "absolute",
    left: 16,
    right: 16,
    top: 110,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  modalTitle: {
    textAlign: "center",
    fontFamily: fonts.display.bold,
    fontSize: 18,
    color: theme.ink,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: "#FFFFFF",
    color: theme.ink,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: fonts.body.black,
  },
  modalInputMultiline: {
    minHeight: 90,
    textAlignVertical: "top",
  },
  workflowCard: {
    position: "absolute",
    left: 16,
    right: 16,
    top: 160,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 16,
    padding: 12,
    shadowColor: "#0E1528",
    shadowOpacity: 0.12,
    shadowRadius: 50,
    shadowOffset: { width: 0, height: 20 },
    elevation: 6,
  },
  workflowTitle: {
    textAlign: "center",
    color: theme.ink,
    fontFamily: fonts.display.bold,
    fontSize: 16,
    marginBottom: 8,
  },
  workflowItem: {
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  workflowItemActive: {
    backgroundColor: "#EBE2D3",
  },
  workflowItemText: {
    color: theme.ink,
    fontFamily: fonts.body.black,
    fontSize: 15,
  },
  workflowItemTextActive: {
    color: theme.ink,
  },
  workflowDivider: {
    height: 1,
    backgroundColor: theme.line,
    marginVertical: 8,
    marginHorizontal: 4,
  },
  quickAdd: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  quickPlus: {
    width: 26,
    height: 26,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  quickInput: {
    flex: 1,
    color: theme.ink,
    fontFamily: fonts.body.black,
    fontSize: 14,
  },
});
