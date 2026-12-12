import { Redirect } from "expo-router";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Colors } from "../constants/theme";
import { useAuth } from "../context/AuthContext";

export default function Index() {
  const { user, profile, loading } = useAuth();

  // Wait for Firebase auth state and the initial Firestore profile snapshot.
  if (loading || (user && !profile)) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (!user) return <Redirect href="/login" />;

  // profile.hasSeenOnboarding is false only for newly registered users.
  // Existing users whose documents lack the field default to true in AuthContext.
  if (profile?.hasSeenOnboarding === false) {
    return <Redirect href={"/onboarding" as any} />;
  }

  return <Redirect href="/(tabs)/home" />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: Colors.background,
  },
});
