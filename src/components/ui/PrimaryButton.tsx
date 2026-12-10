import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Colors, GRADIENT, Radius, Spacing } from "../../constants/theme";

interface PrimaryButtonProps {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle | ViewStyle[];
}

export default function PrimaryButton({
  label,
  onPress,
  loading = false,
  disabled = false,
  style,
}: PrimaryButtonProps) {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.85}
      style={[styles.touch, style]}
    >
      <LinearGradient
        colors={GRADIENT.primary}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradient}
      >
        {loading ? (
          <ActivityIndicator color={Colors.white} />
        ) : (
          <Text style={styles.label}>{label}</Text>
        )}
      </LinearGradient>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  touch: {
    borderRadius: Radius.md,
  },
  gradient: {
    padding: Spacing.md + 2,
    borderRadius: Radius.md,
    alignItems: "center",
  },
  label: {
    color: Colors.white,
    fontWeight: "700",
    fontSize: 16,
  },
});
