import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Colors } from "../constants/theme";
import { AuthProvider } from "../context/AuthContext";
import { ExpensesProvider } from "../context/ExpensesContext";

export default function RootLayout() {
  return (
    <AuthProvider>
      <ExpensesProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: Colors.background },
          }}
        />
      </ExpensesProvider>
    </AuthProvider>
  );
}
