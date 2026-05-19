import { createDrawerNavigator, DrawerContentScrollView } from "@react-navigation/drawer";
import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { apiRequest } from "../api/client";
import type { AuthContext } from "./AppNavigator";
import { AppTabs } from "./AppTabs";
import { fonts } from "../ui/typography";
import { theme } from "../ui/theme";

export type DrawerParamList = {
  Tabs: undefined;
};

const Drawer = createDrawerNavigator<DrawerParamList>();

type Department = { id: number; name: string; is_default: boolean };
type Board = { id: number; name: string };
type Project = { id: number; name: string; is_favorite?: boolean };

function NavItem({
  label,
  active,
  muted,
  onPress,
}: {
  label: string;
  active?: boolean;
  muted?: boolean;
  onPress: () => void;
}) {
  if (active) {
    return (
      <Pressable onPress={onPress} style={[styles.navItem, styles.navItemActive]} accessibilityRole="button">
        <Text style={[styles.navItemText, styles.navActiveText]}>{label}</Text>
      </Pressable>
    );
  }
  return (
    <Pressable onPress={onPress} style={styles.navItem} accessibilityRole="button">
      <Text style={[styles.navItemText, muted && styles.navMuted]}>{label}</Text>
    </Pressable>
  );
}

function SectionHead({ title, muted }: { title: string; muted?: boolean }) {
  return (
    <View style={styles.sectionHead}>
      <Text style={[styles.sectionTitle, muted && styles.sectionTitleMuted]}>{title}</Text>
      <Pressable style={styles.addBtn} accessibilityRole="button" accessibilityLabel={`Добавить: ${title}`}>
        <Text style={styles.addBtnText}>+</Text>
      </Pressable>
    </View>
  );
}

function DrawerContent({ auth, navigation, state }: { auth: AuthContext; navigation: any; state?: any }) {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [boards, setBoards] = useState<Board[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [deps, bds, prj] = await Promise.all([
          apiRequest<Department[]>("/departments", { token: auth.token }),
          apiRequest<Board[]>("/boards", { token: auth.token }),
          apiRequest<Project[]>("/projects", { token: auth.token }),
        ]);
        if (!alive) return;
        setDepartments(Array.isArray(deps) ? deps : []);
        setBoards(Array.isArray(bds) ? bds : []);
        setProjects(Array.isArray(prj) ? prj : []);
      } catch {
        // drawer is non-critical
      }
    })();
    return () => {
      alive = false;
    };
  }, [auth.token]);

  const activeTab = useMemo(() => {
    try {
      const drawerState = state || navigation.getState?.();
      const drawerRoute = drawerState?.routes?.[drawerState?.index ?? 0];
      const tabsState = drawerRoute?.state;
      const tabsRoute = tabsState?.routes?.[tabsState?.index ?? 0];
      return String(tabsRoute?.name || "Tasks");
    } catch {
      return "Tasks";
    }
  }, [navigation, state]);

  return (
    <DrawerContentScrollView contentContainerStyle={styles.drawerRoot}>
      <View style={styles.drawerHead}>
        <Text style={styles.drawerTitle}>Ticklt</Text>
      </View>

      <View style={styles.drawerSection}>
        <NavItem
          label="Задачи"
          active={activeTab === "Tasks"}
          onPress={() => {
            navigation.closeDrawer();
            navigation.navigate("Tabs", { screen: "Tasks" });
          }}
        />
        <NavItem
          label="Доски"
          active={activeTab === "Boards"}
          onPress={() => {
            navigation.closeDrawer();
            navigation.navigate("Tabs", { screen: "Boards" });
          }}
        />
        <NavItem
          label="Проекты"
          active={activeTab === "Projects"}
          onPress={() => {
            navigation.closeDrawer();
            navigation.navigate("Tabs", { screen: "Projects" });
          }}
        />
        <NavItem
          label="Сотрудники"
          active={activeTab === "People"}
          onPress={() => {
            navigation.closeDrawer();
            navigation.navigate("Tabs", { screen: "People" });
          }}
        />
      </View>

      <View style={styles.section}>
        <SectionHead title="Отделы" />
        <View style={styles.list}>
          {(departments.length ? departments : [{ id: -1, name: "Без отдела", is_default: true }]).map((d) => (
            <NavItem key={d.id} label={d.name} muted={!d.is_default} onPress={() => {}} />
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <SectionHead title="Доски" muted />
        <View style={styles.list}>
          {boards.length ? boards.slice(0, 12).map((b) => <NavItem key={b.id} label={b.name} onPress={() => {}} />) : <Text style={styles.empty}>Нет досок</Text>}
        </View>
      </View>

      <View style={styles.section}>
        <SectionHead title="Проекты" muted />
        <View style={styles.list}>
          {projects.length ? projects.slice(0, 12).map((p) => <NavItem key={p.id} label={p.name} onPress={() => {}} />) : <Text style={styles.empty}>Нет проектов</Text>}
        </View>
      </View>

      <View style={styles.drawerFooter}>
        <Pressable
          style={[styles.navItem, styles.navDanger]}
          onPress={async () => {
            navigation.closeDrawer();
            await auth.signOut();
          }}
        >
          <Text style={[styles.navItemText, styles.navDangerText]}>Выйти</Text>
        </Pressable>
      </View>
    </DrawerContentScrollView>
  );
}

export function AppDrawer({ auth }: { auth: AuthContext }) {
  return (
    <Drawer.Navigator
      screenOptions={{
        headerShown: false,
        drawerStyle: { backgroundColor: "#F6EFE3" },
        drawerActiveTintColor: theme.ink,
        drawerInactiveTintColor: theme.muted,
      }}
      drawerContent={(props) => <DrawerContent {...props} auth={auth} />}
    >
      <Drawer.Screen name="Tabs">
        {(props) => <AppTabs auth={auth} onOpenMenu={() => props.navigation.openDrawer()} />}
      </Drawer.Screen>
    </Drawer.Navigator>
  );
}

const styles = StyleSheet.create({
  drawerRoot: {
    flex: 1,
    paddingVertical: 10,
  },
  drawerHead: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: theme.line,
    marginBottom: 6,
  },
  drawerTitle: {
    fontFamily: fonts.display.bold,
    color: theme.ink,
    fontSize: 22,
  },
  drawerSub: {
    fontFamily: fonts.body.regular,
    color: theme.muted,
    marginTop: 2,
  },
  drawerSection: {
    paddingTop: 6,
    paddingHorizontal: 12,
    gap: 8,
  },
  section: {
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: theme.line,
    paddingTop: 12,
    paddingHorizontal: 12,
  },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 14,
  },
  sectionTitle: {
    margin: 0 as any,
    fontSize: 18,
    fontFamily: fonts.display.bold,
    color: theme.ink,
  },
  sectionTitleMuted: {
    color: theme.muted,
  },
  addBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  addBtnText: {
    fontFamily: fonts.body.black,
    fontSize: 22,
    color: "#857B6D",
    marginTop: -2,
  },
  list: {
    marginTop: 10,
    gap: 8,
  },
  drawerFooter: {
    marginTop: "auto",
    borderTopWidth: 1,
    borderTopColor: theme.line,
    paddingTop: 6,
    paddingHorizontal: 12,
  },
  navItem: {
    width: "100%",
    borderRadius: 12,
    backgroundColor: "transparent",
    paddingVertical: 12,
    paddingHorizontal: 14,
    overflow: "hidden",
  },
  navItemActive: {
    backgroundColor: "#EBE2D3",
  },
  navItemText: {
    fontFamily: fonts.body.black,
    fontSize: 15,
    color: theme.ink,
  },
  navActiveText: {
    color: theme.ink,
  },
  navMuted: {
    color: theme.muted,
  },
  navDanger: {
    borderWidth: 1,
    borderColor: "#F2B8B5",
    backgroundColor: "#FFFFFF",
  },
  navDangerText: {
    color: theme.danger,
  },
  empty: {
    color: "#8A7F6E",
    fontSize: 12,
    fontFamily: fonts.body.bold,
    paddingHorizontal: 10,
  },
});
