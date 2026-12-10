import Constants from "expo-constants";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { signOut } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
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
import { useSafeAreaInsets } from "react-native-safe-area-context";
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
import { scanPaysheet } from "../../services/billScannerService";
import { auth, db } from "../../services/firebase";
import {
  changePassword,
  savePhotoURL,
  updateDisplayName,
  uploadProfilePhoto,
} from "../../services/profileService";
import type { PaysheetScanResult } from "../../types";

type ModalMode = "name" | "password" | "budget" | null;

export default function ProfileScreen() {
  const { user, profile } = useAuth();
  const { expenses } = useExpenses();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ open?: string }>();

  const [modalMode, setModalMode] = useState<ModalMode>(null);
  const [handledOpenParam, setHandledOpenParam] = useState<string | undefined>(
    undefined
  );

  const [nameInput, setNameInput] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");

  const [budgetInput, setBudgetInput] = useState("");
  const [lastSyncedBudget, setLastSyncedBudget] = useState<number | null>(null);
  const [scanningPaysheet, setScanningPaysheet] = useState(false);
  const [paysheetResult, setPaysheetResult] =
    useState<PaysheetScanResult | null>(null);

  const expenseCount = expenses.length;
  const totalTracked = expenses.reduce((sum, e) => sum + e.amount, 0);

  const [savingName, setSavingName] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [savingBudget, setSavingBudget] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [modalError, setModalError] = useState("");

  if (profile && profile.budget !== lastSyncedBudget) {
    setLastSyncedBudget(profile.budget);
    setBudgetInput(String(profile.budget));
  }

  if (params.open && params.open !== handledOpenParam) {
    setHandledOpenParam(params.open);
    if (params.open.startsWith("budget")) {
      setModalError("");
      setBudgetInput(String(profile?.budget ?? 15000));
      setPaysheetResult(null);
      setModalMode("budget");
    }
  }

  const openModal = (mode: ModalMode) => {
    setModalError("");
    if (mode === "name") setNameInput(profile?.name ?? "");
    if (mode === "password") {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
    }
    if (mode === "budget") {
      setBudgetInput(String(profile?.budget ?? 15000));
      setPaysheetResult(null);
    }
    setModalMode(mode);
  };

  const closeModal = () => {
    setModalMode(null);
    setModalError("");
    setPaysheetResult(null);
  };

  const handlePickPhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Permission needed",
        "Allow access to your photo library in Settings."
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
      base64: true,
    });

    if (result.canceled || !result.assets[0] || !user) return;

    setUploadingPhoto(true);
    try {
      const url = await uploadProfilePhoto(user.uid, result.assets[0]);
      await savePhotoURL(user.uid, url);
    } catch (err: unknown) {
      const msg =
        typeof err === "object" && err !== null && "message" in err
          ? String((err as { message: string }).message)
          : "Unknown error";
      console.error("[ProfilePhoto] upload failed:", msg, err);

      let friendly = msg;
      if (msg.toLowerCase().includes("upload preset")) {
        friendly =
          `${msg}\n\nCheck Cloudinary Dashboard → Settings → Upload → Upload presets, ensure "${process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET ?? "pocketwise_profile"}" exists and Signing mode is set to Unsigned.`;
      } else if (
        msg.includes("Network request failed") ||
        msg.includes("Failed to fetch")
      ) {
        friendly = "Network error. Check your internet connection and try again.";
      } else if (msg.includes("permission-denied")) {
        friendly =
          "Photo uploaded, but saving to your profile was blocked by Firestore rules.";
      }
      Alert.alert("Upload Failed", friendly);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSaveName = async () => {
    if (!user) return;
    if (nameInput.trim().length < 2) {
      setModalError("Name must be at least 2 characters.");
      return;
    }
    setSavingName(true);
    try {
      await updateDisplayName(user.uid, nameInput.trim());
      closeModal();
    } catch {
      setModalError("Could not update name. Try again.");
    } finally {
      setSavingName(false);
    }
  };

  const handleSavePassword = async () => {
    if (!user) return;
    if (!currentPassword) {
      setModalError("Enter your current password.");
      return;
    }
    if (newPassword.length < 6) {
      setModalError("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setModalError("New passwords do not match.");
      return;
    }
    setSavingPassword(true);
    try {
      await changePassword(user, currentPassword, newPassword);
      Alert.alert("Done", "Your password has been updated.");
      closeModal();
    } catch (err: unknown) {
      const code =
        typeof err === "object" && err !== null && "code" in err
          ? String((err as { code: string }).code)
          : "";
      if (code === "auth/invalid-credential" || code === "auth/wrong-password") {
        setModalError("Current password is incorrect.");
      } else {
        setModalError("Could not change password. Please try again.");
      }
    } finally {
      setSavingPassword(false);
    }
  };

  const handleScanPaysheet = async (source: "camera" | "gallery") => {
    if (scanningPaysheet) return;

    const permission =
      source === "camera"
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      setModalError(
        source === "camera"
          ? "Allow camera access to scan your paysheet."
          : "Allow photo library access to pick your paysheet."
      );
      return;
    }

    const pickerOptions: ImagePicker.ImagePickerOptions = {
      mediaTypes: ["images"],
      allowsEditing: false,
      quality: 0.7,
      base64: true,
    };

    const result =
      source === "camera"
        ? await ImagePicker.launchCameraAsync(pickerOptions)
        : await ImagePicker.launchImageLibraryAsync(pickerOptions);

    if (result.canceled || !result.assets[0]) return;

    setModalError("");
    setScanningPaysheet(true);
    try {
      const scanned = await scanPaysheet(result.assets[0]);
      setPaysheetResult(scanned);
      setBudgetInput(String(scanned.netSalary));
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Could not scan the paysheet.";
      console.warn("[Paysheet] scanPaysheet failed:", msg);
      setModalError(msg);
    } finally {
      setScanningPaysheet(false);
    }
  };

  const handleSaveBudget = async () => {
    if (!user || scanningPaysheet) return;
    const budget = Number(budgetInput);
    if (!budgetInput.trim() || Number.isNaN(budget) || budget <= 0) {
      setModalError("Enter a valid amount.");
      return;
    }
    setSavingBudget(true);
    try {
      await setDoc(doc(db, "users", user.uid), { budget }, { merge: true });
      closeModal();
    } catch {
      setModalError("Could not update budget.");
    } finally {
      setSavingBudget(false);
    }
  };

  const handleLogout = () => {
    Alert.alert("Logout", "Are you sure you want to log out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Logout",
        style: "destructive",
        onPress: async () => {
          await signOut(auth);
          router.replace("/login");
        },
      },
    ]);
  };

  const initials = (profile?.name ?? "U")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: Math.max(insets.top, Spacing.md) },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <LinearGradient
          colors={GRADIENT.primary}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.profileCard}
        >
          <TouchableOpacity
            style={styles.avatarWrap}
            onPress={handlePickPhoto}
            disabled={uploadingPhoto}
          >
            {uploadingPhoto ? (
              <ActivityIndicator color={Colors.white} size="large" />
            ) : profile?.photoURL ? (
              <Image
                source={{ uri: profile.photoURL }}
                style={styles.avatarImage}
              />
            ) : (
              <Text style={styles.avatarText}>{initials}</Text>
            )}
            <View style={styles.avatarBadge}>
              <Text style={styles.avatarBadgeIcon}>📷</Text>
            </View>
          </TouchableOpacity>

          <Text style={styles.name}>{profile?.name ?? "User"}</Text>
          <Text style={styles.email}>{profile?.email ?? user?.email}</Text>
          <Text style={styles.photoHint}>Tap avatar to change photo</Text>
        </LinearGradient>

        <View style={styles.row}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{expenseCount}</Text>
            <Text style={styles.statLabel}>Expenses</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue} numberOfLines={1}>
              {formatCurrency(totalTracked)}
            </Text>
            <Text style={styles.statLabel}>Total Tracked</Text>
          </View>
        </View>

        <View style={styles.settingsCard}>
          <Text style={styles.settingsTitle}>Account Settings</Text>

          <TouchableOpacity
            style={styles.settingsRow}
            onPress={() => openModal("name")}
          >
            <View style={[styles.settingsIcon, { backgroundColor: "#EEF2FF" }]}>
              <Text style={styles.settingsIconText}>👤</Text>
            </View>
            <View style={styles.settingsText}>
              <Text style={styles.settingsLabel}>Display Name</Text>
              <Text style={styles.settingsValue} numberOfLines={1}>
                {profile?.name ?? "—"}
              </Text>
            </View>
            <Text style={styles.settingsChevron}>›</Text>
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.settingsRow}
            onPress={() => openModal("password")}
          >
            <View style={[styles.settingsIcon, { backgroundColor: "#F0FDF4" }]}>
              <Text style={styles.settingsIconText}>🔒</Text>
            </View>
            <View style={styles.settingsText}>
              <Text style={styles.settingsLabel}>Password</Text>
              <Text style={styles.settingsValue}>Change password</Text>
            </View>
            <Text style={styles.settingsChevron}>›</Text>
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.settingsRow}
            onPress={() => openModal("budget")}
          >
            <View style={[styles.settingsIcon, { backgroundColor: "#FFF7ED" }]}>
              <Text style={styles.settingsIconText}>💰</Text>
            </View>
            <View style={styles.settingsText}>
              <Text style={styles.settingsLabel}>Monthly Budget</Text>
              <Text style={styles.settingsValue}>
                {formatCurrency(profile?.budget ?? 15000)}
              </Text>
            </View>
            <Text style={styles.settingsChevron}>›</Text>
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.settingsRow}
            onPress={() => openModal("budget")}
          >
            <View style={[styles.settingsIcon, { backgroundColor: "#EFF6FF" }]}>
              <Text style={styles.settingsIconText}>📄</Text>
            </View>
            <View style={styles.settingsText}>
              <Text style={styles.settingsLabel}>Scan Paysheet</Text>
              <Text style={styles.settingsValue}>
                Auto-fill monthly income from payslip
              </Text>
            </View>
            <Text style={styles.settingsChevron}>›</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.settingsCard}>
          <Text style={styles.settingsTitle}>About</Text>
          <View style={styles.settingsRow}>
            <View style={[styles.settingsIcon, { backgroundColor: "#F8FAFC" }]}>
              <Text style={styles.settingsIconText}>ℹ️</Text>
            </View>
            <View style={styles.settingsText}>
              <Text style={styles.settingsLabel}>App Version</Text>
              <Text style={styles.settingsValue}>
                {Constants.expoConfig?.version ?? "1.0.0"}
              </Text>
            </View>
          </View>
        </View>

        <TouchableOpacity
          style={styles.logoutButton}
          onPress={handleLogout}
          activeOpacity={0.8}
        >
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </ScrollView>

      <ProfileModal
        visible={modalMode !== null}
        onClose={closeModal}
        error={modalError}
      >
        {modalMode === "name" && (
          <ModalSection
            icon="👤"
            title="Edit Display Name"
            onSave={handleSaveName}
            saving={savingName}
            onClose={closeModal}
          >
            <TextInput
              style={styles.modalInput}
              placeholder="Your name"
              placeholderTextColor={Colors.textSecondary}
              value={nameInput}
              onChangeText={setNameInput}
              autoFocus
            />
          </ModalSection>
        )}

        {modalMode === "password" && (
          <ModalSection
            icon="🔒"
            title="Change Password"
            onSave={handleSavePassword}
            saving={savingPassword}
            onClose={closeModal}
          >
            <TextInput
              style={styles.modalInput}
              placeholder="Current password"
              placeholderTextColor={Colors.textSecondary}
              value={currentPassword}
              onChangeText={setCurrentPassword}
              secureTextEntry
              autoFocus
            />
            <TextInput
              style={styles.modalInput}
              placeholder="New password (min 6 chars)"
              placeholderTextColor={Colors.textSecondary}
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
            />
            <TextInput
              style={styles.modalInput}
              placeholder="Confirm new password"
              placeholderTextColor={Colors.textSecondary}
              value={confirmNewPassword}
              onChangeText={setConfirmNewPassword}
              secureTextEntry
            />
          </ModalSection>
        )}

        {modalMode === "budget" && (
          <ModalSection
            icon="💰"
            title="Monthly Budget"
            onSave={handleSaveBudget}
            saving={savingBudget || scanningPaysheet}
            onClose={closeModal}
          >
            <Text style={styles.budgetLabel}>
              Enter amount manually or scan your paysheet
            </Text>
            <TextInput
              style={styles.modalInput}
              placeholder="e.g. 85000"
              placeholderTextColor={Colors.textSecondary}
              value={budgetInput}
              onChangeText={(t) => {
                setBudgetInput(t.replace(/[^0-9.]/g, ""));
                setPaysheetResult(null);
              }}
              keyboardType="decimal-pad"
              returnKeyType="done"
            />

            <View style={styles.paysheetBox}>
              <Text style={styles.paysheetTitle}>
                📄 Auto-fill from Paysheet
              </Text>
              {scanningPaysheet ? (
                <View style={styles.paysheetScanningRow}>
                  <ActivityIndicator color={Colors.primary} size="small" />
                  <Text style={styles.paysheetScanningText}>
                    Reading paysheet with AI…
                  </Text>
                </View>
              ) : (
                <View style={styles.paysheetBtnRow}>
                  <TouchableOpacity
                    style={styles.paysheetBtn}
                    onPress={() => handleScanPaysheet("camera")}
                  >
                    <Text style={styles.paysheetBtnText}>📷 Camera</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.paysheetBtn}
                    onPress={() => handleScanPaysheet("gallery")}
                  >
                    <Text style={styles.paysheetBtnText}>🖼️ Gallery</Text>
                  </TouchableOpacity>
                </View>
              )}

              {paysheetResult && !scanningPaysheet ? (
                <View style={styles.paysheetResultBox}>
                  <Text style={styles.paysheetResultTitle}>
                    ✓ Net Salary: {formatCurrency(paysheetResult.netSalary)}
                  </Text>
                  {paysheetResult.employer || paysheetResult.payPeriod ? (
                    <Text style={styles.paysheetResultMeta}>
                      {[paysheetResult.employer, paysheetResult.payPeriod]
                        .filter(Boolean)
                        .join(" · ")}
                    </Text>
                  ) : null}
                  {paysheetResult.grossSalary ? (
                    <Text style={styles.paysheetResultMeta}>
                      Gross: {formatCurrency(paysheetResult.grossSalary)}
                      {paysheetResult.totalDeductions
                        ? ` · Deductions: ${formatCurrency(paysheetResult.totalDeductions)}`
                        : ""}
                    </Text>
                  ) : null}
                </View>
              ) : null}
            </View>
          </ModalSection>
        )}
      </ProfileModal>
    </View>
  );
}

function ProfileModal({
  visible,
  onClose,
  error,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  error: string;
  children: React.ReactNode;
}) {
  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={modalStyles.overlay}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <Pressable style={modalStyles.backdrop} onPress={onClose}>
          <Pressable style={modalStyles.dialog}>
            <View style={modalStyles.handle} />
            {children}
            {error ? (
              <Text style={modalStyles.error}>{error}</Text>
            ) : null}
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function ModalSection({
  icon,
  title,
  onSave,
  saving,
  onClose,
  children,
}: {
  icon: string;
  title: string;
  onSave: () => void;
  saving: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={modalStyles.headingRow}>
        <View style={modalStyles.headingIcon}>
          <Text style={modalStyles.headingEmoji}>{icon}</Text>
        </View>
        <Text style={modalStyles.heading}>{title}</Text>
      </View>

      {children}

      <View style={modalStyles.buttonRow}>
        <TouchableOpacity
          style={[modalStyles.button, modalStyles.cancelButton]}
          onPress={onClose}
          disabled={saving}
        >
          <Text style={modalStyles.cancelText}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[modalStyles.button, modalStyles.saveButton]}
          onPress={onSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color={Colors.white} />
          ) : (
            <Text style={modalStyles.saveText}>Save</Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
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
  profileCard: {
    padding: Spacing.xl,
    borderRadius: Radius.xl,
    alignItems: "center",
    marginTop: Spacing.md,
    marginBottom: Spacing.md,
    shadowColor: "#2563EB",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 6,
  },
  avatarWrap: {
    width: 88,
    height: 88,
    borderRadius: Radius.full,
    backgroundColor: "rgba(255,255,255,0.2)",
    borderWidth: 3,
    borderColor: "rgba(255,255,255,0.5)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.sm,
  },
  avatarImage: {
    width: 88,
    height: 88,
    borderRadius: Radius.full,
  },
  avatarText: {
    fontSize: 30,
    fontWeight: "800",
    color: Colors.white,
  },
  avatarBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 28,
    height: 28,
    borderRadius: Radius.full,
    backgroundColor: Colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarBadgeIcon: {
    fontSize: 14,
  },
  name: {
    fontSize: 22,
    fontWeight: "700",
    color: Colors.white,
  },
  email: {
    ...Typography.caption,
    color: "rgba(255,255,255,0.85)",
    marginTop: 2,
  },
  photoHint: {
    ...Typography.caption,
    color: "rgba(255,255,255,0.65)",
    marginTop: Spacing.sm,
    fontSize: 12,
  },
  row: {
    flexDirection: "row",
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  statCard: {
    ...Shadows.card,
    flex: 1,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: "center",
  },
  statValue: {
    fontSize: 17,
    fontWeight: "800",
    color: Colors.text,
  },
  statLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  settingsCard: {
    ...Shadows.card,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Spacing.md,
    overflow: "hidden",
  },
  settingsTitle: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: "700",
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
    textTransform: "uppercase",
    letterSpacing: 0.6,
    fontSize: 11,
  },
  settingsRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
  },
  settingsIcon: {
    width: 38,
    height: 38,
    borderRadius: Radius.md,
    alignItems: "center",
    justifyContent: "center",
    marginRight: Spacing.md,
  },
  settingsIconText: {
    fontSize: 18,
  },
  settingsText: {
    flex: 1,
  },
  settingsLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontSize: 12,
  },
  settingsValue: {
    ...Typography.body,
    fontWeight: "600",
    color: Colors.text,
    marginTop: 1,
  },
  settingsChevron: {
    fontSize: 22,
    color: Colors.textSecondary,
    fontWeight: "300",
    marginLeft: Spacing.sm,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginLeft: Spacing.md + 38 + Spacing.md,
  },
  logoutButton: {
    backgroundColor: Colors.dangerLight,
    padding: Spacing.md,
    borderRadius: Radius.md,
    marginTop: Spacing.xs,
  },
  logoutText: {
    color: Colors.danger,
    textAlign: "center",
    fontWeight: "700",
    fontSize: 16,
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
  budgetLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },
  paysheetBox: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  paysheetTitle: {
    ...Typography.caption,
    fontWeight: "700",
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  paysheetBtnRow: {
    flexDirection: "row",
    gap: Spacing.sm,
  },
  paysheetBtn: {
    flex: 1,
    backgroundColor: Colors.primaryLight,
    paddingVertical: Spacing.sm + 2,
    borderRadius: Radius.sm,
    alignItems: "center",
  },
  paysheetBtnText: {
    color: Colors.primary,
    fontWeight: "700",
    fontSize: 14,
  },
  paysheetScanningRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  paysheetScanningText: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: "600",
  },
  paysheetResultBox: {
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  paysheetResultTitle: {
    ...Typography.caption,
    color: Colors.success,
    fontWeight: "700",
    fontSize: 13,
  },
  paysheetResultMeta: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
});

const modalStyles = StyleSheet.create({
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
    padding: Spacing.lg,
    overflow: "hidden",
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
    marginBottom: Spacing.lg,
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
  headingEmoji: {
    fontSize: 22,
  },
  heading: {
    ...Typography.section,
    fontSize: 20,
  },
  error: {
    color: Colors.danger,
    fontSize: 14,
    marginTop: Spacing.xs,
  },
  buttonRow: {
    flexDirection: "row",
    gap: Spacing.md,
    marginTop: Spacing.md,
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
  saveButton: {
    backgroundColor: Colors.primary,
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
