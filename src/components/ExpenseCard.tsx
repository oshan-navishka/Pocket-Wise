import Ionicons from "@expo/vector-icons/Ionicons";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { getCategory } from "../constants/categories";
import {
    Colors,
    Radius,
    Shadows,
    Spacing,
    Typography,
    formatCurrency,
} from "../constants/theme";
import type { Expense } from "../types";

interface ExpenseCardProps {
  expense: Expense;
  onDelete: (expense: Expense) => void;
  onEdit: (expense: Expense) => void;
}

export function formatExpenseDate(date: Date): string {
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function ExpenseCard({
  expense,
  onDelete,
  onEdit,
}: ExpenseCardProps) {
  const category = getCategory(expense.category);

  return (
    <View style={styles.card}>
      <View
        style={[styles.iconWrap, { backgroundColor: `${category.color}18` }]}
      >
        <Text style={styles.icon}>{category.icon}</Text>
      </View>

      <View style={styles.details}>
        <Text style={styles.title} numberOfLines={1}>
          {expense.title}
        </Text>
        <Text style={styles.meta}>
          {category.name} · {formatExpenseDate(expense.createdAt)}
        </Text>
      </View>

      <View style={styles.right}>
        <Text style={styles.amount}>{formatCurrency(expense.amount)}</Text>
        <View style={styles.actions}>
          <TouchableOpacity
            onPress={() => onEdit(expense)}
            style={styles.actionButton}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="create-outline" size={20} color={Colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => onDelete(expense)}
            style={styles.actionButton}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons
              name="trash-outline"
              size={20}
              color={Colors.danger}
            />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    ...Shadows.card,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: Spacing.sm + 2,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: Radius.md,
    alignItems: "center",
    justifyContent: "center",
    marginRight: Spacing.md,
  },
  icon: {
    fontSize: 22,
  },
  details: {
    flex: 1,
    marginRight: Spacing.sm,
  },
  title: {
    ...Typography.body,
    fontWeight: "600",
    color: Colors.text,
    fontSize: 16,
  },
  meta: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  right: {
    alignItems: "flex-end",
  },
  amount: {
    fontWeight: "700",
    fontSize: 15,
    color: Colors.text,
  },
  actions: {
    flexDirection: "row",
    marginTop: Spacing.xs,
  },
  actionButton: {
    marginLeft: Spacing.md,
  },
});
