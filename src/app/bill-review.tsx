import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { CATEGORIES, getCategory } from "../constants/categories";
import {
  Colors,
  GRADIENT,
  Radius,
  Shadows,
  Spacing,
  Typography,
  formatCurrency,
} from "../constants/theme";
import { useAuth } from "../context/AuthContext";
import { useExpenses } from "../context/ExpensesContext";
import { addExpense } from "../services/expenseService";
import type { BillScanResult, ScannedItem } from "../types";

function parseBillDate(dateStr?: string): Date {
  if (!dateStr) return new Date();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    const now = new Date();
    const parsed = new Date(
      year,
      month,
      day,
      now.getHours(),
      now.getMinutes(),
      now.getSeconds()
    );
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  const fallback = new Date(dateStr);
  return Number.isNaN(fallback.getTime()) ? new Date() : fallback;
}

export default function BillReviewScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { refreshExpenses } = useExpenses();
  const params = useLocalSearchParams<{ data: string }>();

  const scanResult = useMemo<BillScanResult>(() => {
    try {
      const parsed = JSON.parse(params.data ?? "{}") as Partial<BillScanResult>;
      return {
        ...parsed,
        items: Array.isArray(parsed.items) ? parsed.items : [],
      };
    } catch {
      return { items: [] };
    }
  }, [params.data]);

  const parsedReceiptDate = useMemo(
    () => (scanResult.date ? parseBillDate(scanResult.date) : null),
    [scanResult.date]
  );

  const isReceiptInCurrentMonth = useMemo(() => {
    if (!parsedReceiptDate) return false;
    const now = new Date();
    return (
      parsedReceiptDate.getFullYear() === now.getFullYear() &&
      parsedReceiptDate.getMonth() === now.getMonth()
    );
  }, [parsedReceiptDate]);

  const [items, setItems] = useState<ScannedItem[]>(scanResult.items);
  const [useTodayDate, setUseTodayDate] = useState(!isReceiptInCurrentMonth);
  const [lastSyncedData, setLastSyncedData] = useState(params.data);
  const [saving, setSaving] = useState(false);

  if (params.data !== lastSyncedData) {
    setLastSyncedData(params.data);
    setItems(scanResult.items);
    setUseTodayDate(!isReceiptInCurrentMonth);
  }

  const [editingItem, setEditingItem] = useState<ScannedItem | null>(null);
  const [editName, setEditName] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editCategory, setEditCategory] = useState("");

  const openEdit = useCallback((item: ScannedItem) => {
    setEditingItem(item);
    setEditName(item.name);
    setEditAmount(String(item.amount));
    setEditCategory(item.category);
  }, []);

  const closeEdit = useCallback(() => setEditingItem(null), []);

  const commitEdit = useCallback(() => {
    if (!editingItem) return;
    const parsedAmount = Number(editAmount);
    if (!editName.trim() || Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      Alert.alert("Invalid", "Please enter a valid name and amount.");
      return;
    }
    setItems((prev) =>
      prev.map((it) =>
        it.key === editingItem.key
          ? {
              ...it,
              name: editName.trim(),
              amount: parsedAmount,
              category: editCategory,
              categoryConfident: true,
            }
          : it
      )
    );
    closeEdit();
  }, [editingItem, editName, editAmount, editCategory, closeEdit]);

  const removeItem = useCallback((key: string) => {
    setItems((prev) => prev.filter((it) => it.key !== key));
  }, []);

  const itemsTotal = useMemo(
    () => items.reduce((sum, it) => sum + it.amount, 0),
    [items]
  );

  const handleSaveAll = async () => {
    if (!user || saving) return;
    if (items.length === 0) {
      Alert.alert("Nothing to save", "Add at least one item.");
      return;
    }

    setSaving(true);
    try {
      const billDate =
        !useTodayDate && parsedReceiptDate ? parsedReceiptDate : new Date();
      await Promise.all(
        items.map((item) =>
          addExpense({
            uid: user.uid,
            title: item.name,
            amount: item.amount,
            category: item.category,
            createdAt: billDate,
          })
        )
      );
      await refreshExpenses();
      if (Platform.OS === "web") {
        router.dismissTo("/(tabs)/home");
      } else {
        Alert.alert(
          "Saved!",
          `${items.length} expense${items.length > 1 ? "s" : ""} saved successfully.`,
          [{ text: "OK", onPress: () => router.dismissTo("/(tabs)/home") }]
        );
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Could not save expenses. Please try again.";
      Alert.alert("Error", msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <LinearGradient
          colors={GRADIENT.primary}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.headerCard}
        >
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Text style={styles.backText}>‹ Back</Text>
          </TouchableOpacity>

          <Text style={styles.headerTitle}>Review Scanned Bill</Text>

          {scanResult.merchant ? (
            <Text style={styles.merchant}>{scanResult.merchant}</Text>
          ) : null}

          {scanResult.date ? (
            <Text style={styles.headerSub}>{scanResult.date}</Text>
          ) : null}

          <View style={styles.headerMeta}>
            <View style={styles.headerMetaItem}>
              <Text style={styles.headerMetaValue}>{items.length}</Text>
              <Text style={styles.headerMetaLabel}>items</Text>
            </View>
            <View style={styles.headerMetaDivider} />
            <View style={styles.headerMetaItem}>
              <Text style={styles.headerMetaValue}>
                {formatCurrency(itemsTotal)}
              </Text>
              <Text style={styles.headerMetaLabel}>total</Text>
            </View>
          </View>
        </LinearGradient>

        {(scanResult.tax || scanResult.discount || scanResult.total) ? (
          <View style={styles.totalsCard}>
            <Text style={styles.totalsTitle}>Receipt Summary</Text>
            {scanResult.subtotal != null && (
              <TotalsRow label="Subtotal" value={scanResult.subtotal} />
            )}
            {scanResult.discount != null && scanResult.discount > 0 && (
              <TotalsRow
                label="Discount"
                value={-scanResult.discount}
                valueColor={Colors.success}
              />
            )}
            {scanResult.tax != null && scanResult.tax > 0 && (
              <TotalsRow label="Tax" value={scanResult.tax} />
            )}
            {scanResult.total != null && (
              <TotalsRow
                label="Receipt Total"
                value={scanResult.total}
                bold
              />
            )}
            <View style={styles.totalsDivider} />
            <TotalsRow label="Items Total (saving)" value={itemsTotal} bold />
          </View>
        ) : null}

        <View style={styles.dateCard}>
          <Text style={styles.totalsTitle}>Expense Date</Text>
          <View style={styles.dateChipRow}>
            <TouchableOpacity
              style={[styles.dateChip, useTodayDate && styles.dateChipActive]}
              onPress={() => setUseTodayDate(true)}
            >
              <Text
                style={[
                  styles.dateChipText,
                  useTodayDate && styles.dateChipTextActive,
                ]}
              >
                Today ({new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short" })})
              </Text>
            </TouchableOpacity>
            {parsedReceiptDate ? (
              <TouchableOpacity
                style={[styles.dateChip, !useTodayDate && styles.dateChipActive]}
                onPress={() => setUseTodayDate(false)}
              >
                <Text
                  style={[
                    styles.dateChipText,
                    !useTodayDate && styles.dateChipTextActive,
                  ]}
                >
                  Receipt ({scanResult.date})
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        <Text style={styles.sectionTitle}>
          Extracted Items — tap to edit
        </Text>

        {items.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>🧾</Text>
            <Text style={styles.emptyText}>
              No items left. All items removed.
            </Text>
          </View>
        ) : (
          items.map((item) => (
            <ScannedItemCard
              key={item.key}
              item={item}
              onEdit={() => openEdit(item)}
              onRemove={() => removeItem(item.key)}
            />
          ))
        )}

        {items.length > 0 && (
          <TouchableOpacity
            style={styles.saveTouch}
            onPress={handleSaveAll}
            disabled={saving}
            activeOpacity={0.85}
          >
            <LinearGradient
              colors={GRADIENT.primary}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.saveGradient}
            >
              {saving ? (
                <ActivityIndicator color={Colors.white} />
              ) : (
                <>
                  <Text style={styles.saveText}>
                    Save {items.length} Expense
                    {items.length > 1 ? "s" : ""}
                  </Text>
                  <Text style={styles.saveSubText}>
                    {formatCurrency(itemsTotal)} total
                  </Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
        )}
      </ScrollView>

      <Modal
        visible={editingItem !== null}
        animationType="fade"
        transparent
        statusBarTranslucent
        onRequestClose={closeEdit}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <Pressable style={styles.modalBackdrop} onPress={closeEdit}>
            <Pressable style={styles.modalDialog}>
              <View style={styles.modalHandle} />
              <Text style={styles.modalTitle}>Edit Item</Text>

              <Text style={styles.modalLabel}>Name</Text>
              <TextInput
                style={styles.modalInput}
                value={editName}
                onChangeText={setEditName}
                placeholder="Item name"
                placeholderTextColor={Colors.textSecondary}
                autoFocus
              />

              <Text style={styles.modalLabel}>Amount</Text>
              <TextInput
                style={styles.modalInput}
                value={editAmount}
                onChangeText={(t) =>
                  setEditAmount(t.replace(/[^0-9.]/g, ""))
                }
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor={Colors.textSecondary}
              />

              <Text style={styles.modalLabel}>Category</Text>
              <View style={styles.categoryGrid}>
                {CATEGORIES.map((c) => (
                  <TouchableOpacity
                    key={c.name}
                    style={[
                      styles.categoryChip,
                      editCategory === c.name && { borderColor: c.color },
                    ]}
                    onPress={() => setEditCategory(c.name)}
                  >
                    <View
                      style={[
                        styles.chipIconWrap,
                        { backgroundColor: `${c.color}18` },
                      ]}
                    >
                      <Text style={styles.chipIcon}>{c.icon}</Text>
                    </View>
                    <Text
                      style={[
                        styles.chipName,
                        editCategory === c.name && {
                          color: c.color,
                          fontWeight: "600",
                        },
                      ]}
                    >
                      {c.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.modalButtonRow}>
                <TouchableOpacity
                  style={[styles.modalBtn, styles.modalBtnCancel]}
                  onPress={closeEdit}
                >
                  <Text style={styles.modalBtnCancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalBtn, styles.modalBtnSave]}
                  onPress={commitEdit}
                >
                  <Text style={styles.modalBtnSaveText}>Done</Text>
                </TouchableOpacity>
              </View>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>
    </KeyboardAvoidingView>
  );
}

function ScannedItemCard({
  item,
  onEdit,
  onRemove,
}: {
  item: ScannedItem;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const cat = getCategory(item.category);
  return (
    <View style={styles.itemCard}>
      <View
        style={[styles.itemIcon, { backgroundColor: `${cat.color}18` }]}
      >
        <Text style={styles.itemIconText}>{cat.icon}</Text>
      </View>

      <View style={styles.itemBody}>
        <Text style={styles.itemName} numberOfLines={1}>
          {item.name}
        </Text>
        <View style={styles.itemMeta}>
          <View
            style={[
              styles.categoryBadge,
              {
                backgroundColor: `${cat.color}18`,
                borderColor: `${cat.color}40`,
              },
            ]}
          >
            <Text style={[styles.categoryBadgeText, { color: cat.color }]}>
              {cat.name}
            </Text>
          </View>
          {item.categoryConfident ? (
            <Text style={styles.confirmedBadge}>✓ confirmed</Text>
          ) : (
            <Text style={styles.uncertainBadge}>⚠️ check category</Text>
          )}
        </View>
        {item.quantity && item.quantity > 1 ? (
          <Text style={styles.itemQty}>Qty: {item.quantity}</Text>
        ) : null}
      </View>

      <Text style={styles.itemAmount}>{formatCurrency(item.amount)}</Text>

      <View style={styles.itemActions}>
        <TouchableOpacity
          onPress={onEdit}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={styles.iconBtn}
        >
          <Text style={styles.iconBtnText}>✏️</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={onRemove}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={styles.iconBtn}
        >
          <Text style={styles.iconBtnText}>🗑️</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function TotalsRow({
  label,
  value,
  bold = false,
  valueColor,
}: {
  label: string;
  value: number;
  bold?: boolean;
  valueColor?: string;
}) {
  return (
    <View style={styles.totalsRow}>
      <Text style={[styles.totalsLabel, bold && { fontWeight: "700" }]}>
        {label}
      </Text>
      <Text
        style={[
          styles.totalsValue,
          bold && { fontWeight: "700" },
          valueColor ? { color: valueColor } : null,
        ]}
      >
        {value < 0
          ? `-${formatCurrency(Math.abs(value))}`
          : formatCurrency(value)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: Spacing.md,
    paddingBottom: Spacing.xl,
  },
  headerCard: {
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    shadowColor: "#2563EB",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 6,
  },
  backButton: {
    marginBottom: Spacing.sm,
  },
  backText: {
    color: "rgba(255,255,255,0.85)",
    fontSize: 16,
    fontWeight: "600",
  },
  headerTitle: {
    ...Typography.title,
    color: Colors.white,
    fontSize: 22,
  },
  merchant: {
    color: Colors.white,
    fontSize: 18,
    fontWeight: "700",
    marginTop: Spacing.xs,
  },
  headerSub: {
    color: "rgba(255,255,255,0.8)",
    ...Typography.caption,
    marginTop: 2,
  },
  headerMeta: {
    flexDirection: "row",
    marginTop: Spacing.md,
  },
  headerMetaItem: { flex: 1 },
  headerMetaDivider: {
    width: 1,
    backgroundColor: "rgba(255,255,255,0.3)",
    marginHorizontal: Spacing.md,
  },
  headerMetaValue: {
    color: Colors.white,
    fontWeight: "700",
    fontSize: 17,
  },
  headerMetaLabel: {
    color: "rgba(255,255,255,0.8)",
    ...Typography.caption,
  },
  totalsCard: {
    ...Shadows.card,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  totalsTitle: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: "700",
    marginBottom: Spacing.sm,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    fontSize: 11,
  },
  totalsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: Spacing.xs,
  },
  totalsLabel: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
  totalsValue: {
    ...Typography.body,
    color: Colors.text,
  },
  totalsDivider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: Spacing.sm,
  },
  dateCard: {
    ...Shadows.card,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  dateChipRow: {
    flexDirection: "row",
    gap: Spacing.sm,
    flexWrap: "wrap",
  },
  dateChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.full,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
  },
  dateChipActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  dateChipText: {
    fontSize: 13,
    fontWeight: "600",
    color: Colors.textSecondary,
  },
  dateChipTextActive: {
    color: Colors.primary,
  },
  sectionTitle: {
    ...Typography.section,
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  emptyCard: {
    ...Shadows.card,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.border,
  },
  emptyIcon: { fontSize: 36, marginBottom: Spacing.sm },
  emptyText: { ...Typography.body, color: Colors.textSecondary },

  itemCard: {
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
  itemIcon: {
    width: 46,
    height: 46,
    borderRadius: Radius.md,
    alignItems: "center",
    justifyContent: "center",
    marginRight: Spacing.sm,
  },
  itemIconText: { fontSize: 20 },
  itemBody: { flex: 1, marginRight: Spacing.sm },
  itemName: {
    ...Typography.body,
    fontWeight: "600",
    color: Colors.text,
    fontSize: 15,
  },
  itemMeta: { flexDirection: "row", alignItems: "center", marginTop: 2, gap: 6 },
  categoryBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  categoryBadgeText: { fontSize: 12, fontWeight: "600" },
  confirmedBadge: { fontSize: 11, color: Colors.success, fontWeight: "600" },
  uncertainBadge: { fontSize: 11, color: Colors.warning },
  itemQty: { ...Typography.caption, color: Colors.textSecondary, marginTop: 2 },
  itemAmount: { fontWeight: "700", fontSize: 15, color: Colors.text },
  itemActions: { flexDirection: "row", marginLeft: Spacing.sm, gap: 4 },
  iconBtn: { padding: Spacing.xs },
  iconBtnText: { fontSize: 16 },
  saveTouch: { borderRadius: Radius.md, marginTop: Spacing.md },
  saveGradient: {
    padding: Spacing.md + 2,
    borderRadius: Radius.md,
    alignItems: "center",
    shadowColor: "#2563EB",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 4,
  },
  saveText: {
    color: Colors.white,
    fontWeight: "700",
    fontSize: 16,
  },
  saveSubText: {
    color: "rgba(255,255,255,0.85)",
    fontSize: 13,
    marginTop: 2,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  modalBackdrop: {
    flex: 1,
    width: "100%",
    height: "100%",
    backgroundColor: "rgba(15,23,42,0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: Spacing.md,
  },
  modalDialog: {
    backgroundColor: Colors.card,
    borderRadius: Radius.xl,
    width: "100%",
    maxWidth: 420,
    maxHeight: "85%",
    padding: Spacing.lg,
    overflow: "hidden",
  },
  modalHandle: {
    width: 44,
    height: 5,
    borderRadius: Radius.full,
    backgroundColor: Colors.border,
    alignSelf: "center",
    marginBottom: Spacing.md,
  },
  modalTitle: {
    ...Typography.section,
    fontSize: 20,
    marginBottom: Spacing.md,
  },
  modalLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: "600",
    marginBottom: Spacing.sm,
  },
  modalInput: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    borderRadius: Radius.md,
    marginBottom: Spacing.md,
    fontSize: 16,
    color: Colors.text,
  },
  categoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  categoryChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.full,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
  },
  chipIconWrap: {
    width: 26,
    height: 26,
    borderRadius: Radius.sm,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 5,
  },
  chipIcon: { fontSize: 13 },
  chipName: { fontSize: 12, color: Colors.textSecondary },
  modalButtonRow: {
    flexDirection: "row",
    gap: Spacing.md,
    marginTop: Spacing.xs,
  },
  modalBtn: {
    flex: 1,
    padding: Spacing.md,
    borderRadius: Radius.md,
    alignItems: "center",
  },
  modalBtnCancel: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  modalBtnSave: { backgroundColor: Colors.primary },
  modalBtnCancelText: { color: Colors.textSecondary, fontWeight: "600" },
  modalBtnSaveText: { color: Colors.white, fontWeight: "700" },
});
