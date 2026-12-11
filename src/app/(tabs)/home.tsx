import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    DimensionValue,
    Image,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import EditExpenseModal from "../../components/EditExpenseModal";
import ExpenseCard from "../../components/ExpenseCard";
import EmptyState from "../../components/ui/EmptyState";
import {
    Colors,
    GRADIENT,
    Radius,
    Shadows,
    Spacing,
    Typography,
    formatCurrency,
} from "../../constants/theme";
import { useAuth } from "../../context/AuthContext";
import { useExpenses } from "../../context/ExpensesContext";
import { deleteExpense, updateExpense } from "../../services/expenseService";
import type { Expense } from "../../types";

export default function HomeScreen() {
  const { user, profile } = useAuth();
  const { expenses, loading, error: loadError, refreshExpenses } = useExpenses();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [refreshing, setRefreshing] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);

  const onRefresh = async () => {
    if (!user) return;
    setRefreshing(true);
    await refreshExpenses();
    setRefreshing(false);
  };

  const { monthExpenses, totalSpent } = useMemo(() => {
    const now = new Date();
    const monthly = expenses.filter(
      (e) =>
        e.createdAt.getMonth() === now.getMonth() &&
        e.createdAt.getFullYear() === now.getFullYear()
    );
    return {
      monthExpenses: monthly,
      totalSpent: monthly.reduce((sum, e) => sum + e.amount, 0),
    };
  }, [expenses]);

  const budget = profile?.budget ?? 0;
  const remaining = Math.max(budget - totalSpent, 0);
  const usagePercent =
    budget > 0 ? Math.min(Math.round((totalSpent / budget) * 100), 100) : 0;
  const overBudget = budget > 0 && totalSpent > budget;

  const handleDelete = (expense: Expense) => {
    Alert.alert("Delete Expense", `Delete "${expense.title}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteExpense(expense.id);
          } catch {
            Alert.alert("Error", "Could not delete the expense.");
          }
        },
      },
    ]);
  };

  const handleUpdate = async (
    id: string,
    updates: { title: string; amount: number; category: string }
  ) => {
    await updateExpense(id, updates);
  };

  const firstName = (profile?.name ?? "User").split(" ")[0];
  const initials = (profile?.name ?? "U")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 1)
    .toUpperCase();

  const today = new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: Math.max(insets.top, Spacing.md) },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.avatar}
            onPress={() => router.push("/(tabs)/profile")}
          >
            {profile?.photoURL ? (
              <Image
                source={{ uri: profile.photoURL }}
                style={styles.avatarImage}
              />
            ) : (
              <Text style={styles.avatarText}>{initials}</Text>
            )}
          </TouchableOpacity>
          <View style={styles.headerText}>
            <Text style={styles.greeting}>Hi, {firstName} 👋</Text>
            <Text style={styles.date}>{today}</Text>
          </View>
          <TouchableOpacity
            style={styles.headerProfile}
            onPress={() => router.push("/(tabs)/profile")}
          >
            <Text style={styles.headerProfileText}>Settings ⚙️</Text>
          </TouchableOpacity>
        </View>

        {loadError ? (
          <EmptyState
            icon="⚠️"
            title="Could not load expenses"
            message={loadError}
          />
        ) : (
          <>
            <LinearGradient
              colors={overBudget ? GRADIENT.warm : GRADIENT.primary}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.budgetCard}
            >
              <View style={styles.budgetHeaderRow}>
                <Text style={styles.budgetLabel}>
                  {overBudget ? "Over Budget!" : "Monthly Budget"}
                </Text>
                <TouchableOpacity
                  style={styles.budgetScanChip}
                  onPress={() =>
                    router.push({
                      pathname: "/(tabs)/profile",
                      params: { open: `budget-${Date.now()}` },
                    })
                  }
                  activeOpacity={0.8}
                >
                  <Text style={styles.budgetScanChipText}>
                    📄 Scan Paysheet
                  </Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.budgetAmount}>
                {formatCurrency(budget)}
              </Text>

              <View style={styles.progressBar}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${usagePercent}%` as DimensionValue },
                  ]}
                />
              </View>

              <View style={styles.budgetMetaRow}>
                <Text style={styles.budgetMeta}>
                  {usagePercent}% used · {formatCurrency(totalSpent)} spent
                </Text>
                <Text style={styles.budgetMeta}>
                  {formatCurrency(remaining)} left
                </Text>
              </View>
            </LinearGradient>

            <View style={styles.row}>
              <View style={styles.statCard}>
                <View style={[styles.statIcon, { backgroundColor: Colors.successLight }]}>
                  <Text style={{ fontSize: 16 }}>✅</Text>
                </View>
                <Text style={styles.statLabel}>Spent</Text>
                <Text style={[styles.statAmount, { color: Colors.success }]}>
                  {formatCurrency(totalSpent)}
                </Text>
              </View>
              <View style={styles.statCard}>
                <View style={[styles.statIcon, { backgroundColor: Colors.primaryLight }]}>
                  <Text style={{ fontSize: 16 }}>💵</Text>
                </View>
                <Text style={styles.statLabel}>Remaining</Text>
                <Text style={[styles.statAmount, { color: Colors.primary }]}>
                  {formatCurrency(remaining)}
                </Text>
              </View>
            </View>

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>
                This Month · {monthExpenses.length}
              </Text>
              <TouchableOpacity
                onPress={() => router.push("/(tabs)/reports")}
              >
                <Text style={styles.seeAll}>Reports →</Text>
              </TouchableOpacity>
            </View>

            {expenses.length === 0 ? (
              <EmptyState
                icon="🧾"
                title="No expenses yet"
                message="Tap the Add tab to record your first expense."
              />
            ) : monthExpenses.length === 0 ? (
              <EmptyState
                icon="🌙"
                title="Nothing this month"
                message="No expenses recorded in the current month."
              />
            ) : (
              monthExpenses.map((expense) => (
                <ExpenseCard
                  key={expense.id}
                  expense={expense}
                  onDelete={handleDelete}
                  onEdit={setEditing}
                />
              ))
            )}

            {expenses.length > monthExpenses.length && (
              <>
                <Text style={styles.sectionTitle}>Older</Text>
                {expenses
                  .filter((e) => !monthExpenses.includes(e))
                  .map((expense) => (
                    <ExpenseCard
                      key={expense.id}
                      expense={expense}
                      onDelete={handleDelete}
                      onEdit={setEditing}
                    />
                  ))}
              </>
            )}
          </>
        )}
      </ScrollView>

      {editing !== null && (
        <EditExpenseModal
          expense={editing}
          onClose={() => setEditing(null)}
          onSave={handleUpdate}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: Colors.background,
  },
  content: {
    padding: Spacing.md,
    paddingBottom: Spacing.xl,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: Spacing.lg,
    paddingHorizontal: 2,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImage: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
  },
  avatarText: {
    fontSize: 20,
    fontWeight: "800",
    color: Colors.white,
  },
  headerText: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  greeting: {
    ...Typography.title,
    fontSize: 20,
    color: Colors.text,
  },
  date: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  headerProfile: {
    backgroundColor: Colors.primaryLight,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.full,
  },
  headerProfileText: {
    fontSize: 13,
    fontWeight: "600",
    color: Colors.primary,
  },
  budgetCard: {
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    shadowColor: "#2563EB",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 6,
  },
  budgetHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: Spacing.sm,
  },
  budgetLabel: {
    ...Typography.caption,
    color: "rgba(255,255,255,0.9)",
  },
  budgetScanChip: {
    backgroundColor: "rgba(255,255,255,0.22)",
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  budgetScanChipText: {
    fontSize: 12,
    fontWeight: "600",
    color: Colors.white,
  },
  budgetAmount: {
    fontSize: 32,
    fontWeight: "800",
    color: Colors.white,
    marginTop: Spacing.xs,
  },
  progressBar: {
    height: 10,
    borderRadius: Radius.full,
    backgroundColor: "rgba(255,255,255,0.25)",
    marginTop: Spacing.md,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: Radius.full,
    backgroundColor: Colors.white,
  },
  budgetMetaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: Spacing.sm,
  },
  budgetMeta: {
    ...Typography.caption,
    color: "rgba(255,255,255,0.9)",
  },
  row: {
    flexDirection: "row",
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  statCard: {
    ...Shadows.card,
    flex: 1,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statIcon: {
    width: 34,
    height: 34,
    borderRadius: Radius.md,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.sm,
  },
  statLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  statAmount: {
    fontSize: 18,
    fontWeight: "800",
    marginTop: 2,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.sm,
  },
  sectionTitle: {
    ...Typography.section,
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  seeAll: {
    color: Colors.primary,
    fontWeight: "600",
  },
});
