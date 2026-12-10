import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import Input from "../../components/ui/Input";
import PrimaryButton from "../../components/ui/PrimaryButton";
import { CATEGORIES, getCategory } from "../../constants/categories";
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
import { scanBill } from "../../services/billScannerService";
import { addExpense } from "../../services/expenseService";

export default function AddExpenseScreen() {
  const { user } = useAuth();
  const { refreshExpenses } = useExpenses();
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Food");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const [scanning, setScanning] = useState(false);

  const handleSave = async () => {
    if (!user || saving) return;

    if (!title.trim()) {
      setError("Please enter a title for the expense.");
      return;
    }
    const parsedAmount = Number(amount);
    if (!amount.trim() || Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setError("Please enter a valid amount.");
      return;
    }

    setError("");
    setSaving(true);
    try {
      await addExpense({
        uid: user.uid,
        title: title.trim(),
        amount: parsedAmount,
        category,
        createdAt: new Date(),
      });
      await refreshExpenses();
      setTitle("");
      setAmount("");
      setCategory("Food");
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        router.push("/(tabs)/home");
      }, 900);
    } catch {
      setError("Could not save the expense. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const processScannedAsset = async (asset: ImagePicker.ImagePickerAsset) => {
    setScanning(true);
    try {
      const scanResult = await scanBill(asset);
      router.push({
        pathname: "/bill-review",
        params: { data: JSON.stringify(scanResult) },
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Could not scan the bill.";
      console.warn("[Scanner] scanBill failed:", msg);
      Alert.alert("Scan Failed", msg);
    } finally {
      setScanning(false);
    }
  };

  const handleScanBill = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Permission needed",
        "Allow access to your photos to scan a bill."
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: false,
      quality: 0.7,
      base64: true,
    });

    if (result.canceled || !result.assets[0]) return;
    await processScannedAsset(result.assets[0]);
  };

  const handleScanCamera = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Permission needed",
        "Allow camera access to scan a bill."
      );
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      allowsEditing: false,
      quality: 0.7,
      base64: true,
    });

    if (result.canceled || !result.assets[0]) return;
    await processScannedAsset(result.assets[0]);
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.heading}>Add Expense</Text>
        <Text style={styles.subheading}>Track where your money goes</Text>

        {scanning ? (
          <View style={styles.scanningCard}>
            <ActivityIndicator color={Colors.primary} size="large" />
            <Text style={styles.scanningText}>
              Scanning receipt with AI…
            </Text>
            <Text style={styles.scanningSubText}>
              Detecting items and matching categories
            </Text>
          </View>
        ) : (
          <View style={styles.scannerSection}>
            <View style={styles.scannerLabelRow}>
              <Text style={styles.scannerLabel}>🤖 AI Smart Bill Scanner</Text>
              <View style={styles.aiBadge}>
                <Text style={styles.aiBadgeText}>NEW</Text>
              </View>
            </View>
            <Text style={styles.scannerDesc}>
              Scan a receipt and AI will extract each item, suggest categories
              and fill the expense form automatically.
            </Text>
            <View style={styles.scannerButtonRow}>
              <TouchableOpacity
                style={styles.scanBtn}
                onPress={handleScanCamera}
                activeOpacity={0.85}
              >
                <LinearGradient
                  colors={GRADIENT.primary}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.scanBtnGradient}
                >
                  <Text style={styles.scanBtnIcon}>📷</Text>
                  <Text style={styles.scanBtnText}>Camera</Text>
                </LinearGradient>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.scanBtn}
                onPress={handleScanBill}
                activeOpacity={0.85}
              >
                <LinearGradient
                  colors={GRADIENT.cool}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.scanBtnGradient}
                >
                  <Text style={styles.scanBtnIcon}>🖼️</Text>
                  <Text style={styles.scanBtnText}>Gallery</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>
        )}

        <View style={styles.dividerRow}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>or add manually</Text>
          <View style={styles.dividerLine} />
        </View>

        <View style={styles.previewCard}>
          <View style={styles.previewIconWrap}>
            <Text style={styles.previewCategoryIcon}>
              {getCategory(category).icon}
            </Text>
          </View>
          <View style={styles.previewText}>
            <Text style={styles.previewTitle}>
              {title.trim() || "Expense title"}
            </Text>
            <Text style={styles.previewMeta}>{category}</Text>
          </View>
          <Text style={styles.previewAmount}>
            {amount ? formatCurrency(Number(amount) || 0) : "Rs. 0"}
          </Text>
        </View>

        <Input
          label="Title"
          placeholder="What did you spend on?"
          value={title}
          onChangeText={setTitle}
          maxLength={60}
        />

        <Input
          label="Amount"
          placeholder="0.00"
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
                  category === c.name && { color: c.color, fontWeight: "600" },
                ]}
              >
                {c.name}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}
        {success ? (
          <Text style={styles.success}>Expense saved! ✓</Text>
        ) : null}

        <PrimaryButton
          label="Save Expense"
          onPress={handleSave}
          loading={saving}
          style={styles.button}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.md, paddingBottom: Spacing.xl },
  heading: {
    ...Typography.title,
    fontSize: 26,
    color: Colors.text,
    marginTop: Spacing.md,
  },
  subheading: {
    ...Typography.body,
    color: Colors.textSecondary,
    marginBottom: Spacing.lg,
  },
  scannerSection: {
    ...Shadows.card,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Spacing.md,
  },
  scannerLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: Spacing.xs,
  },
  scannerLabel: {
    ...Typography.section,
    fontSize: 16,
    color: Colors.text,
    flex: 1,
  },
  aiBadge: {
    backgroundColor: Colors.primaryLight,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
  aiBadgeText: {
    color: Colors.primary,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  scannerDesc: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
    lineHeight: 18,
  },
  scannerButtonRow: {
    flexDirection: "row",
    gap: Spacing.md,
  },
  scanBtn: {
    flex: 1,
    borderRadius: Radius.md,
    overflow: "hidden",
  },
  scanBtnGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: Spacing.md,
    gap: Spacing.sm,
    borderRadius: Radius.md,
  },
  scanBtnIcon: { fontSize: 18 },
  scanBtnText: { color: Colors.white, fontWeight: "700", fontSize: 15 },

  scanningCard: {
    ...Shadows.card,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.primaryLight,
    marginBottom: Spacing.md,
    gap: Spacing.sm,
  },
  scanningText: {
    ...Typography.section,
    color: Colors.text,
    fontSize: 16,
  },
  scanningSubText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    textAlign: "center",
  },

  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: Spacing.lg,
    gap: Spacing.sm,
  },
  dividerLine: { flex: 1, height: 1, backgroundColor: Colors.border },
  dividerText: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: "600",
  },
  previewCard: {
    ...Shadows.card,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Spacing.lg,
  },
  previewIconWrap: {
    width: 48,
    height: 48,
    borderRadius: Radius.md,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    marginRight: Spacing.md,
  },
  previewCategoryIcon: { fontSize: 24 },
  previewText: { flex: 1 },
  previewTitle: {
    ...Typography.body,
    fontWeight: "600",
    color: Colors.text,
    fontSize: 16,
  },
  previewMeta: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  previewAmount: {
    fontSize: 17,
    fontWeight: "800",
    color: Colors.primary,
  },
  label: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
    fontWeight: "600",
  },
  categoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  categoryChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    borderRadius: Radius.full,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  categoryIconWrap: {
    width: 30,
    height: 30,
    borderRadius: Radius.sm,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 6,
  },
  categoryIcon: { fontSize: 15 },
  categoryName: { fontSize: 13, color: Colors.textSecondary },
  error: { color: Colors.danger, marginBottom: Spacing.md, fontSize: 14 },
  success: {
    color: Colors.success,
    marginBottom: Spacing.md,
    fontSize: 14,
    fontWeight: "600",
  },
  button: { marginTop: Spacing.xs },
});
