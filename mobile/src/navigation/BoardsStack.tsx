import { createNativeStackNavigator } from "@react-navigation/native-stack";

import type { AuthContext } from "./AppNavigator";
import { BoardsListScreen } from "../screens/BoardsListScreen";
import { BoardScreen } from "../screens/BoardScreen";
import { fonts } from "../ui/typography";
import { theme } from "../ui/theme";

export type BoardsStackParamList = {
  BoardsHome: undefined;
  Board: { boardId: number; name?: string };
};

const Stack = createNativeStackNavigator<BoardsStackParamList>();

export function BoardsStack({ auth }: { auth: AuthContext }) {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: theme.bg },
        headerShadowVisible: false,
        headerTitleStyle: { fontFamily: fonts.display.bold, color: theme.ink },
        headerTintColor: theme.ink,
        contentStyle: { backgroundColor: theme.bg },
      }}
    >
      <Stack.Screen name="BoardsHome" options={{ title: "Доски" }}>
        {({ navigation }) => (
          <BoardsListScreen
            auth={auth}
            onOpenBoard={(boardId, name) => navigation.navigate("Board", { boardId, name })}
          />
        )}
      </Stack.Screen>
      <Stack.Screen
        name="Board"
        options={({ route }) => ({ title: route.params?.name || "Доска" })}
      >
        {({ route }) => <BoardScreen auth={auth} boardId={route.params.boardId} />}
      </Stack.Screen>
    </Stack.Navigator>
  );
}

