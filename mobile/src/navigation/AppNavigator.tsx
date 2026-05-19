import { createNativeStackNavigator } from "@react-navigation/native-stack";

import { LoginScreen } from "../screens/LoginScreen";
import { RegisterScreen } from "../screens/RegisterScreen";
import { TasksScreen } from "../screens/TasksScreen";

export type AuthContext = {
  token: string;
  signIn: (token: string) => Promise<void>;
  signOut: () => Promise<void>;
};

export type RootStackParamList = {
  Login: undefined;
  Register: { email?: string } | undefined;
  Tasks: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export function AppNavigator({ auth }: { auth: AuthContext }) {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: "#0B0F14" },
        headerTintColor: "#E7EEF8",
        contentStyle: { backgroundColor: "#0B0F14" },
      }}
    >
      {auth.token ? (
        <Stack.Screen name="Tasks" options={{ title: "Ticklt" }}>
          {() => <TasksScreen auth={auth} />}
        </Stack.Screen>
      ) : (
        <>
          <Stack.Screen name="Login" options={{ title: "Ticklt", headerShown: false }}>
            {({ navigation }) => (
              <LoginScreen onAuthed={auth.signIn} onGoRegister={(email) => navigation.navigate("Register", { email })} />
            )}
          </Stack.Screen>
          <Stack.Screen name="Register" options={{ title: "Ticklt", headerShown: false }}>
            {({ navigation, route }) => (
              <RegisterScreen
                onAuthed={auth.signIn}
                onGoLogin={() => navigation.navigate("Login")}
                initialEmail={route.params?.email}
              />
            )}
          </Stack.Screen>
        </>
      )}
    </Stack.Navigator>
  );
}
