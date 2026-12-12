import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { sendPasswordResetEmail } from "firebase/auth";
import { useState } from "react";
import {
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import Input from "../components/ui/Input";
import PrimaryButton from "../components/ui/PrimaryButton";
import {
    Colors,
    Radius,
    Spacing,
    Typography,
} from "../constants/theme";
import { auth } from "../services/firebase";
import { getResetErrorMessage } from "../utils/authErrors";

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const validate = (): boolean => {
    const trimmed = email.trim();
    if (!trimmed) {
      setError("Please enter your email address.");
      return false;
    }
    if (!trimmed.includes("@") || !trimmed.includes(".")) {
      setError("Please enter a valid email address.");
      return false;
    }
    setError("");
    return true;
  };

  const handleSend = async () => {
    if (!validate() || loading) return;

    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      // Always show the success state regardless of whether the email
      // is registered — this prevents account enumeration.
      setSent(true);
      setError("");
    } catch (err) {
      // Surface only safe, non-enumeration errors (e.g. network failures,
      // invalid email format rejected by Firebase).
      setError(getResetErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  // ── Success state ────────────────────────────────────────────────────────────
  if (sent) {
    return (
      <KeyboardAvoidingView style={styles.container}>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.logo}>💰</Text>
          <Text style={styles.appName}>PocketWise</Text>

          <View style={styles.form}>
            <View style={styles.successIcon}>
              <Ionicons
                name="mail-outline"
                size={48}
                color={Colors.primary}
              />
            </View>

            <Text style={styles.title}>Check Your Email</Text>
            <Text style={styles.subtitle}>
              If <Text style={styles.emailHighlight}>{email.trim()}</Text> is
              linked to an account, you will receive a password reset link
              shortly.
            </Text>
            <Text style={styles.hint}>
              Didn&apos;t receive it? Check your spam folder or try again.
            </Text>

            <PrimaryButton
              label="Back to Login"
              onPress={() => router.replace("/login")}
              style={styles.button}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  // ── Default state ────────────────────────────────────────────────────────────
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
        <Text style={styles.logo}>💰</Text>
        <Text style={styles.appName}>PocketWise</Text>

        <View style={styles.form}>
          <Text style={styles.title}>Reset Password</Text>
          <Text style={styles.subtitle}>
            Enter your registered email address and we&apos;ll send you a secure
            link to create a new password.
          </Text>

          <Input
            label="Email"
            placeholder="you@example.com"
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              if (error) setError("");
            }}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <PrimaryButton
            label="Send Reset Link"
            onPress={handleSend}
            loading={loading}
            style={styles.button}
          />
        </View>

        <TouchableOpacity
          onPress={() => router.back()}
          activeOpacity={0.7}
          style={styles.backRow}
        >
          <Ionicons
            name="arrow-back-outline"
            size={16}
            color={Colors.primary}
          />
          <Text style={styles.backText}>Back to Login</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    padding: Spacing.lg,
  },
  logo: {
    fontSize: 64,
    textAlign: "center",
    marginBottom: Spacing.sm,
  },
  appName: {
    ...Typography.display,
    fontSize: 34,
    textAlign: "center",
    color: Colors.primary,
    marginBottom: Spacing.xl,
  },
  form: {
    backgroundColor: Colors.card,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
  },
  // Success state
  successIcon: {
    alignItems: "center",
    marginBottom: Spacing.md,
  },
  hint: {
    ...Typography.caption,
    color: Colors.textSecondary,
    textAlign: "center",
    marginTop: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  emailHighlight: {
    color: Colors.primary,
    fontWeight: "600",
  },
  // Shared
  title: {
    ...Typography.section,
    fontSize: 22,
    marginBottom: Spacing.xs,
  },
  subtitle: {
    ...Typography.body,
    color: Colors.textSecondary,
    marginBottom: Spacing.lg,
    lineHeight: 22,
  },
  error: {
    color: Colors.danger,
    marginBottom: Spacing.md,
    fontSize: 14,
  },
  button: {
    marginTop: Spacing.xs,
  },
  backRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    marginTop: Spacing.lg,
  },
  backText: {
    ...Typography.body,
    color: Colors.primary,
    fontWeight: "600",
  },
});
