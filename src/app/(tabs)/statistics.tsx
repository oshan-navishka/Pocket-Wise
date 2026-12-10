import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  DimensionValue,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { PieChart } from "react-native-chart-kit";
import { useSafeAreaInsets } from "react-native-safe-area-context";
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
import type { Expense } from "../../types";
import {
  isSamePeriod,
  isToday,
  periodLabel,
  shiftPeriod,
  type PeriodMode,
} from "../../utils/periods";

const MODES: PeriodMode[] = ["day", "month", "year", "all"];

const CHART_CONFIG = {
  backgroundGradientFrom: "#FFFFFF",
  backgroundGradientTo: "#FFFFFF",
  color: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
};

export default function StatisticsScreen() {
  const { user, profile } = useAuth();
  const { expenses, loading, error: loadError, refreshExpenses } = useExpenses();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();

  const [refreshing, setRefreshing] = useState(false);
  const [mode, setMode] = useState<PeriodMode>("month");
  const [anchor, setAnchor] = useState(new Date());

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

  const stats = useMemo(() => {
    const filtered = expenses.filter((e) =>
      isSamePeriod(e.createdAt, anchor, mode)
    );

    const byCategory = new Map<string, number>();
    filtered.forEach((e) => {
      if (e.amount > 0) {
        byCategory.set(
          e.category,
          (byCategory.get(e.category) ?? 0) + e.amount
        );
      }
    });

    const total = filtered.reduce((sum, e) => sum + e.amount, 0);

    const chartData = [...byCategory.entries()]
      .filter(([, value]) => value > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([name, value]) => ({
        name,
        amount: value,
        color: getCategory(name).color,
        legendFontColor: Colors.textSecondary,
        legendFontSize: 12,
      }));

    const topExpense = filtered.reduce<Expense | null>(
      (max, e) => (!max || e.amount > max.amount ? e : max),
      null
    );

    return {
      filtered,
      chartData,
      total,
      average: filtered.length ? total / filtered.length : 0,
      topExpense,
    };
  }, [expenses, anchor, mode]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  const budget = profile?.budget ?? 15000;
  const showBudgetCard = mode === "month" && isToday(anchor, "month") && budget > 0;
  const budgetPercent =
    budget > 0 ? Math.min(Math.round((stats.total / budget) * 100), 100) : 0;
  const overBudget = stats.total > budget;

  const chartSize = Math.min(screenWidth - Spacing.md * 2 - 32, 300);
  const chartPaddingLeft = String(Math.round(chartSize / 4));

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: Math.max(insets.top, Spacing.md) },
      ]}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      <Text style={styles.heading}>Statistics</Text>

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
            onPress={() => setAnchor((a) => shiftPeriod(a, mode, -1))}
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
            onPress={() => setAnchor((a) => shiftPeriod(a, mode, 1))}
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
      ) : stats.filtered.length === 0 ? (
        <EmptyState
          icon="📊"
          title="No data in this period"
          message="Add or scan expenses, or switch to All / another date to view insights."
        />
      ) : (
        <>
          <LinearGradient
            colors={GRADIENT.primary}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroCard}
          >
            <Text style={styles.heroLabel}>Total Spent</Text>
            <Text style={styles.heroAmount}>
              {formatCurrency(stats.total)}
            </Text>
            <View style={styles.heroMetaRow}>
              <View style={styles.heroMetaItem}>
                <Text style={styles.heroMetaValue}>
                  {stats.filtered.length}
                </Text>
                <Text style={styles.heroMetaLabel}>
                  expense{stats.filtered.length === 1 ? "" : "s"}
                </Text>
              </View>
              <View style={styles.heroDivider} />
              <View style={styles.heroMetaItem}>
                <Text style={styles.heroMetaValue}>
                  {formatCurrency(Math.round(stats.average))}
                </Text>
                <Text style={styles.heroMetaLabel}>average</Text>
              </View>
            </View>
          </LinearGradient>

          {showBudgetCard && (
            <Card style={styles.card}>
              <View style={styles.budgetHeader}>
                <Text style={styles.cardTitle}>Monthly Budget Usage</Text>
                <Text
                  style={[
                    styles.budgetPct,
                    overBudget && { color: Colors.danger },
                  ]}
                >
                  {budgetPercent}%
                </Text>
              </View>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${budgetPercent}%` as DimensionValue,
                      backgroundColor: overBudget
                        ? Colors.danger
                        : Colors.primary,
                    },
                  ]}
                />
              </View>
              <Text style={styles.cardSub}>
                {formatCurrency(stats.total)} of {formatCurrency(budget)}{" "}
                {overBudget
                  ? `(${formatCurrency(stats.total - budget)} over)`
                  : `(${formatCurrency(budget - stats.total)} remaining)`}
              </Text>
            </Card>
          )}

          {stats.chartData.length > 0 && (
            <Card style={styles.card}>
              <Text style={styles.cardTitle}>Spending by Category</Text>
              <View style={[styles.chartWrap, { height: chartSize }]}>
                <PieChart
                  data={stats.chartData}
                  width={chartSize}
                  height={chartSize}
                  chartConfig={CHART_CONFIG}
                  accessor="amount"
                  backgroundColor="transparent"
                  paddingLeft={chartPaddingLeft}
                  hasLegend={false}
                  center={[0, 0]}
                  absolute={false}
                />
              </View>
            </Card>
          )}

          <Card style={styles.card}>
            <Text style={styles.cardTitle}>Category Breakdown</Text>
            {stats.chartData.map((item) => {
              const pct =
                stats.total > 0
                  ? Math.round((item.amount / stats.total) * 100)
                  : 0;
              return (
                <View key={item.name} style={styles.breakdownItem}>
                  <View style={styles.breakdownRow}>
                    <View style={styles.breakdownLeft}>
                      <View
                        style={[styles.dot, { backgroundColor: item.color }]}
                      />
                      <Text style={styles.breakdownName}>
                        {getCategory(item.name).icon} {item.name}
                      </Text>
                    </View>
                    <Text style={styles.breakdownAmount}>
                      {formatCurrency(item.amount)}
                    </Text>
                    <Text style={styles.breakdownPercent}>{pct}%</Text>
                  </View>
                  <View style={styles.breakdownTrack}>
                    <View
                      style={[
                        styles.breakdownBar,
                        {
                          width: `${pct}%` as DimensionValue,
                          backgroundColor: item.color,
                        },
                      ]}
                    />
                  </View>
                </View>
              );
            })}
          </Card>

          {stats.topExpense && (
            <Card style={styles.card}>
              <Text style={styles.cardTitle}>Largest Expense</Text>
              <Text style={styles.topTitle}>{stats.topExpense.title}</Text>
              <Text style={styles.topAmount}>
                {formatCurrency(stats.topExpense.amount)}
              </Text>
              <Text style={styles.cardSub}>
                {getCategory(stats.topExpense.category).name} ·{" "}
                {stats.topExpense.createdAt.toLocaleDateString("en-GB")}
              </Text>
            </Card>
          )}
        </>
      )}
    </ScrollView>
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
    fontSize: 34,
    fontWeight: "800",
    color: Colors.white,
    marginTop: Spacing.xs,
  },
  heroMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: Spacing.md,
  },
  heroMetaItem: {
    flex: 1,
  },
  heroMetaValue: {
    ...Typography.body,
    fontWeight: "700",
    color: Colors.white,
  },
  heroMetaLabel: {
    ...Typography.caption,
    color: "rgba(255,255,255,0.8)",
  },
  heroDivider: {
    width: 1,
    height: 32,
    backgroundColor: "rgba(255,255,255,0.3)",
    marginHorizontal: Spacing.md,
  },
  card: {
    marginBottom: Spacing.md,
  },
  budgetHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  budgetPct: {
    ...Typography.section,
    fontSize: 16,
    color: Colors.primary,
  },
  progressTrack: {
    height: 10,
    borderRadius: Radius.full,
    backgroundColor: Colors.background,
    overflow: "hidden",
    marginVertical: Spacing.sm,
  },
  progressFill: {
    height: "100%",
    borderRadius: Radius.full,
  },
  chartWrap: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  cardTitle: {
    ...Typography.section,
    fontSize: 16,
    marginBottom: Spacing.sm,
  },
  cardSub: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
  breakdownItem: {
    paddingVertical: Spacing.xs + 2,
  },
  breakdownRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },
  breakdownLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: Radius.full,
    marginRight: Spacing.sm,
  },
  breakdownName: {
    ...Typography.body,
    color: Colors.text,
  },
  breakdownAmount: {
    ...Typography.body,
    fontWeight: "600",
    color: Colors.text,
    marginRight: Spacing.md,
  },
  breakdownPercent: {
    ...Typography.caption,
    color: Colors.textSecondary,
    width: 40,
    textAlign: "right",
  },
  breakdownTrack: {
    height: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.background,
    overflow: "hidden",
  },
  breakdownBar: {
    height: "100%",
    borderRadius: Radius.full,
  },
  topTitle: {
    ...Typography.section,
    fontSize: 18,
  },
  topAmount: {
    fontSize: 24,
    fontWeight: "800",
    color: Colors.danger,
    marginTop: 2,
  },
});
