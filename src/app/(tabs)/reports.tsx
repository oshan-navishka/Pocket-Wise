import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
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
import Card from "../../components/ui/Card";
import EmptyState from "../../components/ui/EmptyState";
import { getCategory } from "../../constants/categories";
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
import {
  isSamePeriod,
  isToday,
  periodLabel,
  shiftPeriod,
  type PeriodMode,
} from "../../utils/periods";

const MODES: PeriodMode[] = ["day", "month", "year", "all"];

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export default function ReportsScreen() {
  const { user } = useAuth();
  const { expenses, loading, error: loadError, refreshExpenses } = useExpenses();
  const insets = useSafeAreaInsets();

  const [refreshing, setRefreshing] = useState(false);
  const [mode, setMode] = useState<PeriodMode>("month");
  const [anchor, setAnchor] = useState(new Date());
  const [editing, setEditing] = useState<Expense | null>(null);

  useFocusEffect(
    useCallback(() => {
      void refreshExpenses();
    }, [refreshExpenses])
  );

  const onRefresh = async () => {
    if (!user) return;
    setRefreshing(true);
    await refreshExpenses();
    setRefreshing(false);
  };

  const report = useMemo(() => {
    const inPeriod = expenses.filter((e) =>
      isSamePeriod(e.createdAt, anchor, mode)
    );

    const previousAnchor = shiftPeriod(anchor, mode, -1);
    const inPrevious =
      mode === "all"
        ? []
        : expenses.filter((e) =>
            isSamePeriod(e.createdAt, previousAnchor, mode)
          );

    const total = inPeriod.reduce((sum, e) => sum + e.amount, 0);
    const previousTotal = inPrevious.reduce((sum, e) => sum + e.amount, 0);

    const byCategory = new Map<string, { total: number; count: number }>();
    inPeriod.forEach((e) => {
      const entry = byCategory.get(e.category) ?? { total: 0, count: 0 };
      entry.total += e.amount;
      entry.count += 1;
      byCategory.set(e.category, entry);
    });
    const categories = [...byCategory.entries()]
      .map(([name, { total: sum, count }]) => ({
        name,
        total: sum,
        count,
      }))
      .sort((a, b) => b.total - a.total);

    const byMonth = new Array(12)
      .fill(0)
      .map(() => ({ total: 0, count: 0 }));
    inPeriod.forEach((e) => {
      const m = e.createdAt.getMonth();
      byMonth[m].total += e.amount;
      byMonth[m].count += 1;
    });

    return {
      inPeriod,
      total,
      previousTotal,
      categories,
      byMonth,
      average: inPeriod.length ? total / inPeriod.length : 0,
    };
  }, [expenses, anchor, mode]);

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

  const goToPrevious = () => setAnchor((a) => shiftPeriod(a, mode, -1));
  const goToNext = () => setAnchor((a) => shiftPeriod(a, mode, 1));

  const delta =
    mode !== "all" && report.previousTotal > 0
      ? Math.round(
          ((report.total - report.previousTotal) / report.previousTotal) * 100
        )
      : null;

  const maxMonthTotal = Math.max(
    ...report.byMonth.map((m) => m.total),
    1
  );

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
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <Text style={styles.heading}>Reports</Text>

        <View style={styles.modeRow}>
          {MODES.map((m) => (
            <TouchableOpacity
              key={m}
              style={[styles.modeButton, mode === m && styles.modeButtonActive]}
              onPress={() => {
                setMode(m);
                setAnchor(new Date());
              }}
            >
              <Text
                style={[
                  styles.modeText,
                  mode === m && styles.modeTextActive,
                ]}
              >
                {m === "day"
                  ? "Day"
                  : m === "month"
                    ? "Month"
                    : m === "year"
                      ? "Year"
                      : "All"}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.periodRow}>
          {mode !== "all" ? (
            <TouchableOpacity
              style={styles.arrowButton}
              onPress={goToPrevious}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Text style={styles.arrow}>‹</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.arrowSpacer} />
          )}

          <TouchableOpacity
            style={styles.periodLabelWrap}
            onPress={() => setAnchor(new Date())}
            disabled={mode === "all" || isToday(anchor, mode)}
          >
            <Text style={styles.periodLabel}>{periodLabel(anchor, mode)}</Text>
            {mode === "all" ? (
              <Text style={styles.todayTag}>All recorded expenses</Text>
            ) : isToday(anchor, mode) ? (
              <Text style={styles.todayTag}>This {mode}</Text>
            ) : (
              <Text style={styles.jumpTag}>Tap for current {mode}</Text>
            )}
          </TouchableOpacity>

          {mode !== "all" ? (
            <TouchableOpacity
              style={styles.arrowButton}
              onPress={goToNext}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Text style={styles.arrow}>›</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.arrowSpacer} />
          )}
        </View>

        {loadError ? (
          <EmptyState
            icon="⚠️"
            title="Could not load data"
            message={loadError}
          />
        ) : (
          <>
            <LinearGradient
              colors={GRADIENT.primary}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.heroCard}
            >
              <Text style={styles.heroLabel}>
                {mode === "all"
                  ? "Total Spent · All Time"
                  : `Total Spent · ${mode === "day" ? "that day" : `that ${mode}`}`}
              </Text>
              <Text style={styles.heroAmount}>
                {formatCurrency(report.total)}
              </Text>
              <Text style={styles.heroSub}>
                {report.inPeriod.length} expense
                {report.inPeriod.length === 1 ? "" : "s"}
                {report.inPeriod.length > 0 &&
                  ` · avg ${formatCurrency(Math.round(report.average))}`}
              </Text>

              {delta !== null && (
                <View style={styles.deltaChip}>
                  <Text
                    style={[
                      styles.deltaText,
                      delta > 0 ? styles.deltaUpText : styles.deltaDownText,
                    ]}
                  >
                    {delta > 0 ? "▲" : "▼"} {Math.abs(delta)}% vs previous{" "}
                    {mode}
                  </Text>
                </View>
              )}
            </LinearGradient>

            {mode === "year" && (
              <Card style={styles.card}>
                <Text style={styles.cardTitle}>Monthly Totals</Text>
                {report.byMonth.map((m, index) => (
                  <View key={MONTHS[index]} style={styles.barRow}>
                    <Text style={styles.barMonth}>{MONTHS[index]}</Text>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.barFill,
                          { width: `${(m.total / maxMonthTotal) * 100}%` },
                        ]}
                      />
                    </View>
                    <Text style={styles.barValue}>
                      {formatCurrency(m.total)}
                    </Text>
                  </View>
                ))}
              </Card>
            )}

            {report.categories.length > 0 && (
              <Card style={styles.card}>
                <Text style={styles.cardTitle}>Spending by Category</Text>
                {report.categories.map((c) => {
                  const pct =
                    report.total > 0
                      ? Math.round((c.total / report.total) * 100)
                      : 0;
                  return (
                    <View key={c.name} style={styles.categoryRow}>
                      <View style={styles.categoryLeft}>
                        <Text style={styles.categoryIcon}>
                          {getCategory(c.name).icon}
                        </Text>
                        <Text style={styles.categoryName}>{c.name}</Text>
                      </View>
                      <Text style={styles.categoryCount}>{c.count}×</Text>
                      <Text style={styles.categoryAmount}>
                        {formatCurrency(c.total)}
                      </Text>
                      <Text style={styles.categoryPercent}>{pct}%</Text>
                    </View>
                  );
                })}
              </Card>
            )}

            <Text style={styles.sectionTitle}>
              Expenses ({report.inPeriod.length})
            </Text>
            {report.inPeriod.length === 0 ? (
              <EmptyState
                icon="🗓️"
                title="Nothing in this period"
                message="No expenses recorded for this period. Try switching to All or another date."
              />
            ) : (
              report.inPeriod.map((expense) => (
                <ExpenseCard
                  key={expense.id}
                  expense={expense}
                  onDelete={handleDelete}
                  onEdit={setEditing}
                />
              ))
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
  heading: {
    ...Typography.title,
    fontSize: 26,
    color: Colors.text,
    marginBottom: Spacing.md,
  },
  modeRow: {
    ...Shadows.card,
    flexDirection: "row",
    backgroundColor: Colors.card,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 4,
    marginBottom: Spacing.md,
  },
  modeButton: {
    flex: 1,
    paddingVertical: Spacing.sm + 2,
    borderRadius: Radius.sm,
    alignItems: "center",
  },
  modeButtonActive: {
    backgroundColor: Colors.primary,
  },
  modeText: {
    fontSize: 14,
    fontWeight: "600",
    color: Colors.textSecondary,
  },
  modeTextActive: {
    color: Colors.white,
  },
  periodRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: Spacing.md,
  },
  arrowButton: {
    width: 42,
    height: 42,
    borderRadius: Radius.full,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: "center",
    justifyContent: "center",
    ...Shadows.card,
  },
  arrowSpacer: {
    width: 42,
    height: 42,
  },
  arrow: {
    fontSize: 26,
    color: Colors.primary,
    fontWeight: "600",
    marginTop: -4,
  },
  periodLabelWrap: {
    alignItems: "center",
  },
  periodLabel: {
    ...Typography.section,
    fontSize: 18,
  },
  todayTag: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: "600",
  },
  jumpTag: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  heroCard: {
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    shadowColor: "#2563EB",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 6,
  },
  heroLabel: {
    ...Typography.caption,
    color: "rgba(255,255,255,0.9)",
  },
  heroAmount: {
    fontSize: 32,
    fontWeight: "800",
    color: Colors.white,
    marginTop: Spacing.xs,
  },
  heroSub: {
    ...Typography.caption,
    color: "rgba(255,255,255,0.85)",
    marginTop: Spacing.xs,
  },
  deltaChip: {
    alignSelf: "flex-start",
    borderRadius: Radius.full,
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    marginTop: Spacing.sm,
  },
  deltaText: {
    fontSize: 13,
    fontWeight: "600",
  },
  deltaUpText: {
    color: "#FECACA",
  },
  deltaDownText: {
    color: "#BBF7D0",
  },
  card: {
    marginBottom: Spacing.md,
  },
  cardTitle: {
    ...Typography.section,
    fontSize: 16,
    marginBottom: Spacing.sm,
  },
  barRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: Spacing.xs,
  },
  barMonth: {
    width: 34,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  barTrack: {
    flex: 1,
    height: 10,
    borderRadius: Radius.full,
    backgroundColor: Colors.background,
    marginHorizontal: Spacing.sm,
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    borderRadius: Radius.full,
    backgroundColor: Colors.primary,
  },
  barValue: {
    width: 96,
    fontSize: 13,
    fontWeight: "600",
    color: Colors.text,
    textAlign: "right",
  },
  categoryRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: Spacing.sm,
  },
  categoryLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  categoryIcon: {
    fontSize: 18,
    marginRight: Spacing.sm,
  },
  categoryName: {
    ...Typography.body,
    color: Colors.text,
  },
  categoryCount: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginRight: Spacing.md,
  },
  categoryAmount: {
    ...Typography.body,
    fontWeight: "600",
    color: Colors.text,
    marginRight: Spacing.md,
  },
  categoryPercent: {
    ...Typography.caption,
    color: Colors.textSecondary,
    width: 40,
    textAlign: "right",
  },
  sectionTitle: {
    ...Typography.section,
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
});
