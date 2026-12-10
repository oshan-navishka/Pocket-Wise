import { LinearGradient } from "expo-linear-gradient";
import { useState } from "react";
import {
  ActivityIndicator,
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
  Spacing,
  Typography,
} from "../constants/theme";
import type { Expense } from "../types";

interface EditExpenseModalProps {
  expense: Expense;
  onClose: () => void;
  onSave: (
    id: string,
    updates: { title: string; amount: number; category: string }
  ) => Promise<void>;
}

export default function EditExpenseModal({
  expense,
  onClose,
  onSave,
}: EditExpenseModalProps) {
  const [title, setTitle] = useState(expense.title);
  const [amount, setAmount] = useState(String(expense.amount));
  const [category, setCategory] = useState(expense.category);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const activeCategory = getCategory(category);

  const handleSave = async () => {
    if (!title.trim()) {
      setError("Title is required.");
      return;
    }
    const parsedAmount = Number(amount);
    if (!amount.trim() || Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setError("Please enter a valid amount.");
      return;
    }

    setSaving(true);
    try {
      await onSave(expense.id, {
        title: title.trim(),
        amount: parsedAmount,
        category,
      });
      onClose();
    } catch {
      setError("Could not update the expense. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      visible
      animationType="fade"
      transparent
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <Pressable style={styles.backdrop} onPress={onClose}>
          <Pressable style={styles.dialog}>
            <ScrollView
              contentContainerStyle={styles.dialogContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.handle} />

              <View style={styles.headingRow}>
                <View style={styles.headingIcon}>
                  <Text style={styles.headingIconText}>
                    {activeCategory.icon}
                  </Text>
                </View>
                <Text style={styles.heading}>Edit Expense</Text>
              </View>

              <Text style={styles.label}>Title</Text>
              <TextInput
                style={styles.input}
                placeholder="What did you spend on?"
                placeholderTextColor={Colors.textSecondary}
                value={title}
                onChangeText={setTitle}
                maxLength={60}
              />

              <Text style={styles.label}>Amount</Text>
              <TextInput
                style={styles.input}
                placeholder="0.00"
                placeholderTextColor={Colors.textSecondary}
                value={amount}
                onChangeText={(t) => setAmount(t.replace(/[^0-9.]/g, ""))}
                keyboardType="decimal-pad"
              />

              <Text style={styles.label}>Category</Text>
              <View style={styles.categoryGrid}>
                {CATEGORIES.map((c) => (
                  <TouchableOpacity
                    key={c.name}
                    style={[
                      styles.categoryChip,
                      category === c.name && { borderColor: c.color },
                    ]}
                    onPress={() => setCategory(c.name)}
                  >
                    <View
                      style={[
                        styles.categoryIconWrap,
                        { backgroundColor: `${c.color}18` },
                      ]}
                    >
                      <Text style={styles.categoryIcon}>{c.icon}</Text>
                    </View>
                    <Text
                      style={[
                        styles.categoryName,
                        category === c.name && {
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

              {error ? <Text style={styles.error}>{error}</Text> : null}

              <View style={styles.buttonRow}>
                <TouchableOpacity
                  style={[styles.button, styles.cancelButton]}
                  onPress={onClose}
                  disabled={saving}
                >
                  <Text style={styles.cancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.saveTouch}
                  onPress={handleSave}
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
                      <Text style={styles.saveText}>Save Changes</Text>
                    )}
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  backdrop: {
    flex: 1,
    width: "100%",
    height: "100%",
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: Spacing.md,
  },
  dialog: {
    backgroundColor: Colors.card,
    borderRadius: Radius.xl,
    width: "100%",
    maxWidth: 420,
    maxHeight: "80%",
    overflow: "hidden",
  },
  dialogContent: {
    padding: Spacing.lg,
  },
  handle: {
    width: 44,
    height: 5,
    borderRadius: Radius.full,
    backgroundColor: Colors.border,
    alignSelf: "center",
    marginBottom: Spacing.md,
  },
  headingRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: Spacing.md,
  },
  headingIcon: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    marginRight: Spacing.md,
  },
  headingIconText: {
    fontSize: 22,
  },
  heading: {
    ...Typography.section,
    fontSize: 20,
  },
  label: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
    fontWeight: "600",
  },
  input: {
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
    paddingVertical: Spacing.sm + 2,
    borderRadius: Radius.full,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.background,
  },
  categoryIconWrap: {
    width: 30,
    height: 30,
    borderRadius: Radius.sm,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 6,
  },
  categoryIcon: {
    fontSize: 15,
  },
  categoryName: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  error: {
    color: Colors.danger,
    marginBottom: Spacing.md,
    fontSize: 14,
  },
  buttonRow: {
    flexDirection: "row",
    gap: Spacing.md,
    marginTop: Spacing.xs,
  },
  button: {
    flex: 1,
    padding: Spacing.md,
    borderRadius: Radius.md,
    alignItems: "center",
  },
  cancelButton: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  saveTouch: {
    flex: 1,
    borderRadius: Radius.md,
  },
  saveGradient: {
    padding: Spacing.md,
    borderRadius: Radius.md,
    alignItems: "center",
  },
  cancelText: {
    color: Colors.textSecondary,
    fontWeight: "600",
  },
  saveText: {
    color: Colors.white,
    fontWeight: "700",
  },
});
