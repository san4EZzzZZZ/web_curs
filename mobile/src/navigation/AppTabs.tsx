import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Pressable, StyleSheet, View } from "react-native";

import { TasksScreen } from "../screens/TasksScreen";
import { PlaceholderScreen } from "../screens/PlaceholderScreen";
import type { AuthContext } from "./AppNavigator";
import { fonts } from "../ui/typography";
import { theme } from "../ui/theme";
import { BoardsIcon, MenuIcon, PeopleIcon, ProjectsIcon, TasksIcon } from "../ui/navIcons";
import { BoardsStack } from "./BoardsStack";
import { ProjectsScreen } from "../screens/ProjectsScreen";
import { PeopleScreen } from "../screens/PeopleScreen";

export type TabsParamList = {
  Tasks: undefined;
  Boards: undefined;
  Projects: undefined;
  People: undefined;
};

const Tab = createBottomTabNavigator<TabsParamList>();

function RailButton({
  focused,
  onPress,
  icon,
}: {
  focused: boolean;
  onPress: () => void;
  icon: (color: string) => JSX.Element;
}) {
  const fg = focused ? "#FFFFFF" : "#6D6558";
  return (
    <Pressable onPress={onPress} style={[styles.railBtn, focused && styles.railBtnActive]}>
      {icon(fg)}
    </Pressable>
  );
}

export function AppTabs({ auth, onOpenMenu }: { auth: AuthContext; onOpenMenu: () => void }) {
  return (
    <Tab.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: theme.bg },
        headerTitleStyle: { fontFamily: fonts.display.bold, color: theme.ink },
        headerShadowVisible: false,
        headerLeft: () => (
          <Pressable
            onPress={onOpenMenu}
            style={({ pressed }) => [styles.menuBtn, pressed && styles.menuBtnPressed]}
            accessibilityRole="button"
            accessibilityLabel="Меню"
          >
            <MenuIcon color="#6D6558" />
          </Pressable>
        ),
        tabBarStyle: {
          backgroundColor: "#F3ECDF",
          borderTopColor: theme.line,
          height: 72,
          paddingBottom: 12,
          paddingTop: 10,
        },
        tabBarShowLabel: false,
      }}
    >
      <Tab.Screen
        name="Tasks"
        options={{
          title: "Задачи",
          tabBarButton: (props) => (
            <RailButton
              focused={props.accessibilityState?.selected === true}
              onPress={props.onPress as any}
              icon={(color) => <TasksIcon color={color} />}
            />
          ),
        }}
      >
        {() => <TasksScreen auth={auth} />}
      </Tab.Screen>
      <Tab.Screen
        name="Boards"
        options={{
          title: "Доски",
          tabBarButton: (props) => (
            <RailButton
              focused={props.accessibilityState?.selected === true}
              onPress={props.onPress as any}
              icon={(color) => <BoardsIcon color={color} />}
            />
          ),
        }}
      >
        {() => <BoardsStack auth={auth} />}
      </Tab.Screen>
      <Tab.Screen
        name="Projects"
        options={{
          title: "Проекты",
          tabBarButton: (props) => (
            <RailButton
              focused={props.accessibilityState?.selected === true}
              onPress={props.onPress as any}
              icon={(color) => <ProjectsIcon color={color} />}
            />
          ),
        }}
      >
        {() => <ProjectsScreen auth={auth} />}
      </Tab.Screen>
      <Tab.Screen
        name="People"
        options={{
          title: "Сотрудники",
          tabBarButton: (props) => (
            <RailButton
              focused={props.accessibilityState?.selected === true}
              onPress={props.onPress as any}
              icon={(color) => <PeopleIcon color={color} />}
            />
          ),
        }}
      >
        {() => <PeopleScreen auth={auth} />}
      </Tab.Screen>
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  menuBtn: {
    marginLeft: 12,
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.line,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#0E1528",
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 2,
  },
  menuBtnPressed: {
    backgroundColor: "#ECE3D4",
  },
  railBtn: {
    flex: 1,
    marginHorizontal: 6,
    height: 44,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
  },
  railBtnActive: {
    backgroundColor: theme.accent,
  },
});
