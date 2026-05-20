import { createNativeStackNavigator } from "@react-navigation/native-stack";

import type { AuthContext } from "./AppNavigator";
import { BoardsListScreen } from "../screens/BoardsListScreen";
import { BoardScreen } from "../screens/BoardScreen";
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
        headerShown: false,
        contentStyle: { backgroundColor: theme.bg },
      }}
    >
      <Stack.Screen name="BoardsHome">
        {({ navigation }) => (
          <BoardsListScreen
            auth={auth}
            onOpenBoard={(boardId, name) => navigation.navigate("Board", { boardId, name })}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="Board">
        {({ route, navigation }) => (
          <BoardScreen
            auth={auth}
            boardId={route.params.boardId}
            initialName={route.params?.name}
            onBack={() => navigation.goBack()}
          />
        )}
      </Stack.Screen>
    </Stack.Navigator>
  );
}
