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
import { CalendarIcon, CheckboxCheckedIcon, CheckboxEmptyIcon, FilterIcon, InboxBackIcon, MoreIcon, PlusIcon, SortIcon, WorkflowGlyph } from "../ui/taskIcons";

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
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createTitle, setCreateTitle] = useState("");
  const [createDescription, setCreateDescription] = useState("");
  const [filterStatus, setFilterStatus] = useState<"all" | Task["status"]>("all");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [isTopFilterOpen, setIsTopFilterOpen] = useState(false);
  const [isTopSortOpen, setIsTopSortOpen] = useState(false);
  const [isTopMoreOpen, setIsTopMoreOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [calendarCursor, setCalendarCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [calendarSelected, setCalendarSelected] = useState<Date | null>(null);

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

  function toDateKey(d: Date) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function monthTitle(d: Date) {
    const months = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];
    return `${months[d.getMonth()]} ${d.getFullYear()}`;
  }

  const dueCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const t of tasks) {
      const key = String(t.due_date || "").slice(0, 10);
      if (!key || key.length !== 10) continue;
      map[key] = (map[key] || 0) + 1;
    }
    return map;
  }, [tasks]);

  const calendarDays = useMemo(() => {
    const y = calendarCursor.getFullYear();
    const m = calendarCursor.getMonth();
    const first = new Date(y, m, 1);
    const last = new Date(y, m + 1, 0);
    const daysInMonth = last.getDate();
    // JS Sunday=0..; convert to Monday-first index
    const firstDay = (first.getDay() + 6) % 7;

    const cells: Array<{ kind: "blank" } | { kind: "day"; date: Date; key: string }> = [];
    for (let i = 0; i < firstDay; i++) cells.push({ kind: "blank" });
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(y, m, day);
      cells.push({ kind: "day", date, key: toDateKey(date) });
    }
    while (cells.length % 7 !== 0) cells.push({ kind: "blank" });
    return cells;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calendarCursor, dueCounts]);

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

    if (calendarSelected) {
      const key = toDateKey(calendarSelected);
      next = next.filter((t) => String(t.due_date || "").slice(0, 10) === key);
    }

    next.sort((a, b) => {
      const ad = a.due_date ? new Date(a.due_date).getTime() : Number.MAX_SAFE_INTEGER;
      const bd = b.due_date ? new Date(b.due_date).getTime() : Number.MAX_SAFE_INTEGER;
      const diff = ad - bd;
      if (diff !== 0) return sortOrder === "asc" ? diff : -diff;
      return sortOrder === "asc" ? a.id - b.id : b.id - a.id;
    });

    return next;
  }, [calendarSelected, filterStatus, search, sortOrder, taskView, tasks]);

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
    if (!createTitle.trim()) return;
    try {
      const task = await apiRequest<Task>("/tasks", {
        method: "POST",
        token,
        body: {
          title: createTitle.trim(),
          description: createDescription.trim() || null,
          status: "todo",
          priority: "medium",
          section: taskView === "inbox" ? "inbox" : null,
        },
      });
      setCreateTitle("");
      setCreateDescription("");
      setIsCreateOpen(false);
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
          <View style={styles.headTitle}>
            <Text style={styles.h1}>{taskView === "inbox" ? "Входящие" : "Задачи"}</Text>
            {!!calendarSelected && (
              <View style={styles.datePill}>
                <Text style={styles.datePillText}>{toDateKey(calendarSelected).split("-").reverse().join(".")}</Text>
              </View>
            )}
          </View>
          <View style={styles.inboxTools}>
            <Pressable
              onPress={() => {
                setIsTopFilterOpen((v) => !v);
                setIsTopSortOpen(false);
                setIsTopMoreOpen(false);
                setIsCalendarOpen(false);
              }}
              style={[styles.iconBtn, isTopFilterOpen && styles.iconBtnActive]}
            >
              <FilterIcon color={isTopFilterOpen ? theme.ink : "#6D6558"} />
            </Pressable>
            <Pressable
              onPress={() => {
                setIsTopSortOpen((v) => !v);
                setIsTopFilterOpen(false);
                setIsTopMoreOpen(false);
                setIsCalendarOpen(false);
              }}
              style={[styles.iconBtn, isTopSortOpen && styles.iconBtnActive]}
            >
              <SortIcon color={isTopSortOpen ? theme.ink : "#6D6558"} />
            </Pressable>
            <Pressable
              onPress={() => {
                setIsCalendarOpen((v) => !v);
                setIsTopFilterOpen(false);
                setIsTopSortOpen(false);
                setIsTopMoreOpen(false);
              }}
              style={[styles.iconBtn, isCalendarOpen && styles.iconBtnActive]}
            >
              <CalendarIcon color={isCalendarOpen ? theme.ink : "#6D6558"} />
            </Pressable>
            <Pressable
              onPress={() => {
                setIsTopMoreOpen((v) => !v);
                setIsTopFilterOpen(false);
                setIsTopSortOpen(false);
                setIsCalendarOpen(false);
              }}
              style={[styles.iconBtn, isTopMoreOpen && styles.iconBtnActive]}
            >
              <MoreIcon color={isTopMoreOpen ? theme.ink : "#6D6558"} />
            </Pressable>
          </View>
        </View>

        {(isTopFilterOpen || isTopSortOpen || isTopMoreOpen || isCalendarOpen) && (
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
            {isCalendarOpen && (
              <View style={styles.calendarWrap}>
                <View style={styles.calendarHeader}>
                  <Pressable style={styles.calNav} onPress={() => setCalendarCursor((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))}>
                    <Text style={styles.calNavText}>‹</Text>
                  </Pressable>
                  <Text style={styles.calendarTitle}>{monthTitle(calendarCursor)}</Text>
                  <Pressable style={styles.calNav} onPress={() => setCalendarCursor((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))}>
                    <Text style={styles.calNavText}>›</Text>
                  </Pressable>
                </View>

                <View style={styles.calendarWeek}>
                  {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((w) => (
                    <Text key={w} style={styles.calendarWeekText}>
                      {w}
                    </Text>
                  ))}
                </View>

                <View style={styles.calendarGrid}>
                  {calendarDays.map((cell, idx) => {
                    if (cell.kind === "blank") return <View key={`b-${idx}`} style={styles.calendarCell} />;
                    const selected = calendarSelected ? toDateKey(calendarSelected) === cell.key : false;
                    const cnt = dueCounts[cell.key] || 0;
                    return (
                      <Pressable
                        key={cell.key}
                        style={[styles.calendarCell, selected && styles.calendarCellActive]}
                        onPress={() => {
                          setCalendarSelected(new Date(cell.date.getFullYear(), cell.date.getMonth(), cell.date.getDate()));
                          setIsCalendarOpen(false);
                        }}
                      >
                        <Text style={[styles.calendarDayText, selected && styles.calendarDayTextActive]}>{cell.date.getDate()}</Text>
                        {!!cnt && <View style={[styles.calendarDot, selected && styles.calendarDotActive]} />}
                      </Pressable>
                    );
                  })}
                </View>

                <View style={styles.calendarActions}>
                  <Pressable
                    style={[styles.filterChip, styles.calendarAction]}
                    onPress={() => {
                      setCalendarSelected(null);
                      setIsCalendarOpen(false);
                    }}
                  >
                    <Text style={styles.filterChipText}>Сбросить</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.filterChip, styles.filterChipActive, styles.calendarAction]}
                    onPress={() => {
                      const t = new Date();
                      setCalendarCursor(new Date(t.getFullYear(), t.getMonth(), 1));
                      setCalendarSelected(new Date(t.getFullYear(), t.getMonth(), t.getDate()));
                      setIsCalendarOpen(false);
                    }}
                  >
                    <Text style={styles.filterChipTextActive}>Сегодня</Text>
                  </Pressable>
                </View>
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

        <Pressable
          style={styles.addTaskBtn}
          onPress={() => {
            setIsCreateOpen(true);
            setCreateTitle("");
            setCreateDescription("");
          }}
        >
          <View style={styles.addTaskPlus}>
            <PlusIcon />
          </View>
          <Text style={styles.addTaskText}>Добавить задачу</Text>
        </Pressable>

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

      <Modal visible={isCreateOpen} transparent animationType="fade" onRequestClose={() => setIsCreateOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setIsCreateOpen(false)} />
        <View style={styles.createCard}>
          <View style={styles.createHead}>
            <Text style={styles.createTitle}>Новая задача</Text>
            <Pressable style={styles.createClose} onPress={() => setIsCreateOpen(false)} accessibilityRole="button" accessibilityLabel="Закрыть">
              <Text style={styles.createCloseText}>×</Text>
            </Pressable>
          </View>

          <TextInput
            style={styles.createTitleInput}
            value={createTitle}
            onChangeText={setCreateTitle}
            placeholder="Название задачи"
            placeholderTextColor={theme.muted}
          />

          <View style={styles.createLabelRow}>
            <Text style={styles.createLabel}>Описание</Text>
          </View>
          <TextInput
            style={[styles.createInput, styles.createInputMultiline]}
            value={createDescription}
            onChangeText={setCreateDescription}
            placeholder="Введите текст"
            placeholderTextColor={theme.muted}
            multiline
          />

          <View style={styles.createDivider} />
          <Text style={styles.createLabel}>Файлы</Text>
          <Pressable
            onPress={() => Alert.alert("Файлы", "Добавление файлов сделаем следующим шагом.")}
            style={styles.createFileBtn}
          >
            <Text style={styles.createFileBtnText}>＋ Добавить файл</Text>
          </Pressable>
          <Text style={styles.createHint}>Не более 5 файлов, каждый до 10 МБ</Text>

          <View style={styles.createActions}>
            <Pressable style={[styles.btn, styles.btnGhost]} onPress={() => setIsCreateOpen(false)}>
              <Text style={styles.btnText}>Отмена</Text>
            </Pressable>
            <Pressable style={[styles.btn, styles.btnPrimary, !createTitle.trim() && styles.btnDisabled]} onPress={createTask} disabled={!createTitle.trim()}>
              <Text style={styles.btnTextPrimary}>Создать</Text>
            </Pressable>
          </View>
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
  headTitle: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  h1: {
    margin: 0 as any,
    color: theme.ink,
    fontSize: 24,
    fontFamily: fonts.display.bold,
    flexShrink: 1,
  },
  datePill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: theme.surface,
  },
  datePillText: {
    color: theme.muted,
    fontFamily: fonts.body.bold,
    fontSize: 12,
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
    backgroundColor: "#EBE2D3",
    borderColor: "#CFC4B2",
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
  btnDisabled: { opacity: 0.55 },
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
    backgroundColor: "#EBE2D3",
    borderColor: "#CFC4B2",
  },
  filterChipText: {
    color: theme.ink,
    fontFamily: fonts.body.bold,
  },
  filterChipTextActive: {
    color: theme.ink,
    fontFamily: fonts.body.bold,
  },
  calendarWrap: { gap: 10 },
  calendarHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  calendarTitle: { color: theme.ink, fontFamily: fonts.display.bold, fontSize: 14 },
  calNav: {
    width: 34,
    height: 34,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  calNavText: { color: theme.ink, fontFamily: fonts.body.black, fontSize: 18, marginTop: -1 },
  calendarWeek: { flexDirection: "row" },
  calendarWeekText: { flex: 1, textAlign: "center", color: theme.muted, fontFamily: fonts.body.semibold, fontSize: 11 },
  calendarGrid: { flexDirection: "row", flexWrap: "wrap" },
  calendarCell: { width: "14.2857%", aspectRatio: 1, alignItems: "center", justifyContent: "center" },
  calendarCellActive: { backgroundColor: "#EBE2D3", borderRadius: 14 },
  calendarDayText: { color: theme.ink, fontFamily: fonts.body.black, fontSize: 13 },
  calendarDayTextActive: { color: theme.ink },
  calendarDot: { width: 6, height: 6, borderRadius: 999, backgroundColor: theme.accent, marginTop: 4, opacity: 0.55 },
  calendarDotActive: { opacity: 1 },
  calendarActions: { flexDirection: "row", gap: 10, marginTop: 2 },
  calendarAction: { flex: 1 },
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
  addTaskBtn: {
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
  addTaskPlus: {
    width: 26,
    height: 26,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  addTaskText: {
    color: theme.muted,
    fontFamily: fonts.body.black,
    fontSize: 14,
  },
  createCard: {
    position: "absolute",
    left: 14,
    right: 14,
    top: 90,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  createHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  createTitle: { color: theme.muted, fontFamily: fonts.body.bold, fontSize: 14 },
  createClose: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  createCloseText: { color: theme.muted, fontFamily: fonts.body.black, fontSize: 26, marginTop: -4 },
  createTitleInput: {
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
    color: theme.ink,
    fontFamily: fonts.display.bold,
    fontSize: 22,
  },
  createLabelRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 2 },
  createLabel: { color: theme.muted, fontFamily: fonts.body.black, fontSize: 14 },
  createInput: {
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: theme.ink,
    fontFamily: fonts.body.regular,
    fontSize: 14,
  },
  createInputMultiline: { minHeight: 120, textAlignVertical: "top" },
  createDivider: { height: 1, backgroundColor: theme.line, marginTop: 6 },
  createFileBtn: { paddingVertical: 8 },
  createFileBtnText: { color: theme.accent, fontFamily: fonts.body.black, fontSize: 14 },
  createHint: { color: theme.muted, fontFamily: fonts.body.semibold, fontSize: 12, opacity: 0.9 },
  createActions: { flexDirection: "row", gap: 10, marginTop: 6 },
});
