import { StyleSheet, Text, View } from "react-native";
import { Colors, Radius, Shadows, Spacing, Typography } from "../../constants/theme";

interface EmptyStateProps {
  icon: string;
  title: string;
  message?: string;
}

export default function EmptyState({ icon, title, message }: EmptyStateProps) {
  return (
    <View style={styles.card}>
      <Text style={styles.icon}>{icon}</Text>
      <Text style={styles.title}>{title}</Text>
      {message ? <Text style={styles.message}>{message}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    ...Shadows.card,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  icon: {
    fontSize: 44,
    marginBottom: Spacing.sm,
  },
  title: {
    ...Typography.section,
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  message: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: "center",
  },
});
