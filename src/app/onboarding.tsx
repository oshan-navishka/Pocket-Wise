import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { doc, updateDoc } from "firebase/firestore";
import { useCallback, useRef, useState } from "react";
import {
    Dimensions,
    FlatList,
    Platform,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
    Colors,
    GRADIENT,
    Radius,
    Shadows,
    Spacing,
    Typography,
} from "../constants/theme";
import { useAuth } from "../context/AuthContext";
import { db } from "../services/firebase";

// ─── Slide data ────────────────────────────────────────────────────────────────

type IconName = React.ComponentProps<typeof Ionicons>["name"];

interface Slide {
  key: string;
  icon: IconName;
  iconBg: string[];
  title: string;
  body: string;
}

const SLIDES: Slide[] = [
  {
    key: "welcome",
    icon: "wallet-outline",
    iconBg: ["#60A5FA", "#2563EB"],
    title: "Welcome to PocketWise",
    body: "Your smart personal finance companion. Track spending, manage budgets, and gain clear insights — all in one place.",
  },
  {
    key: "budget",
    icon: "stats-chart-outline",
    iconBg: ["#34D399", "#059669"],
    title: "Set Your Monthly Budget",
    body: "Define how much you want to spend each month. PocketWise keeps you on track with real-time progress and alerts when you're close to your limit.",
  },
  {
    key: "expenses",
    icon: "receipt-outline",
    iconBg: ["#FBBF24", "#F59E0B"],
    title: "Add Expenses Easily",
    body: "Log any expense in seconds. Choose a category, enter the amount, and add an optional note. Your spending history is always at your fingertips.",
  },
  {
    key: "scanner",
    icon: "scan-outline",
    iconBg: ["#A78BFA", "#7C3AED"],
    title: "AI Smart Bill Scanner",
    body: "Point your camera at any receipt or bill and let AI extract the totals automatically. No more manual entry for your everyday purchases.",
  },
  {
    key: "reports",
    icon: "bar-chart-outline",
    iconBg: ["#F87171", "#EF4444"],
    title: "Reports & Statistics",
    body: "Visualise where your money goes with beautiful charts and monthly reports. Spot trends early and make smarter financial decisions.",
  },
];

const { width: SCREEN_WIDTH } = Dimensions.get("window");

// ── Stable refs that FlatList requires to be constant across renders ──────────
// These must live outside the component so they are never re-created.
const VIEWABILITY_CONFIG = { viewAreaCoveragePercentThreshold: 50 };

// ─── Dot indicator ─────────────────────────────────────────────────────────────

interface DotsProps {
  total: number;
  activeIndex: number;
  onPress: (index: number) => void;
}

function Dots({ total, activeIndex, onPress }: DotsProps) {
  return (
    <View style={styles.dotsRow}>
      {Array.from({ length: total }).map((_, i) => (
        <TouchableOpacity
          key={i}
          onPress={() => onPress(i)}
          activeOpacity={0.7}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <View
            style={[
              styles.dot,
              i === activeIndex ? styles.dotActive : styles.dotInactive,
            ]}
          />
        </TouchableOpacity>
      ))}
    </View>
  );
}

// ─── Component ─────────────────────────────────────────────────────────────────

export default function OnboardingScreen() {
  const { user } = useAuth();

  const [activeIndex, setActiveIndex] = useState(0);
  const flatListRef = useRef<FlatList<Slide>>(null);

  const isLast = activeIndex === SLIDES.length - 1;

  // ── finish / skip ────────────────────────────────────────────────────────────
  const finish = useCallback(async () => {
    if (user) {
      await updateDoc(doc(db, "users", user.uid), { hasSeenOnboarding: true });
    }
    router.replace("/(tabs)/home");
  }, [user]);

  // ── navigation ───────────────────────────────────────────────────────────────
  const goTo = useCallback((index: number) => {
    flatListRef.current?.scrollToIndex({ index, animated: true });
    setActiveIndex(index);
  }, []);

  const handleNext = useCallback(() => {
    if (isLast) {
      finish();
    } else {
      goTo(activeIndex + 1);
    }
  }, [activeIndex, isLast, finish, goTo]);

  const handleBack = useCallback(() => {
    if (activeIndex > 0) goTo(activeIndex - 1);
  }, [activeIndex, goTo]);

  // Keep activeIndex in sync when the user swipes manually.
  // useCallback gives a stable identity, satisfying FlatList's requirement
  // that this prop never changes after mount.
  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: { index: number | undefined }[] }) => {
      if (viewableItems.length > 0 && viewableItems[0].index != null) {
        setActiveIndex(viewableItems[0].index);
      }
    },
    []
  );

  // ── render slide ─────────────────────────────────────────────────────────────
  const renderItem = useCallback(({ item }: { item: Slide }) => {
    return (
      <View style={styles.slide}>
        {/* Illustration card */}
        <View style={styles.illustrationContainer}>
          <LinearGradient
            colors={item.iconBg as [string, string]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.iconCircle}
          >
            <Ionicons name={item.icon} size={72} color="#FFFFFF" />
          </LinearGradient>
        </View>

        {/* Text */}
        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.body}>{item.body}</Text>
      </View>
    );
  }, []);

  // ── main render ──────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      {/* Top bar: step counter + Skip */}
      <View style={styles.topBar}>
        <Text style={styles.stepCounter}>
          {activeIndex + 1}/{SLIDES.length}
        </Text>
        <TouchableOpacity onPress={finish} activeOpacity={0.7} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={styles.skipText}>Skip</Text>
        </TouchableOpacity>
      </View>

      {/* Pager */}
      <FlatList
        ref={flatListRef}
        data={SLIDES}
        keyExtractor={(item) => item.key}
        renderItem={renderItem}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={VIEWABILITY_CONFIG}
        getItemLayout={(_, index) => ({
          length: SCREEN_WIDTH,
          offset: SCREEN_WIDTH * index,
          index,
        })}
        style={styles.pager}
      />

      {/* Bottom area: dots + buttons */}
      <View style={styles.bottomArea}>
        <Dots total={SLIDES.length} activeIndex={activeIndex} onPress={goTo} />

        <View style={styles.buttonRow}>
          {/* Back button — invisible on first slide to keep layout stable */}
          <TouchableOpacity
            onPress={handleBack}
            activeOpacity={0.7}
            style={[styles.backButton, activeIndex === 0 && styles.hidden]}
            disabled={activeIndex === 0}
          >
            <Ionicons name="arrow-back" size={20} color={Colors.primary} />
            <Text style={styles.backText}>Back</Text>
          </TouchableOpacity>

          {/* Next / Get Started */}
          <TouchableOpacity
            onPress={handleNext}
            activeOpacity={0.85}
            style={styles.nextTouchable}
          >
            <LinearGradient
              colors={GRADIENT.primary}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.nextGradient}
            >
              <Text style={styles.nextText}>
                {isLast ? "Get Started" : "Next"}
              </Text>
              {!isLast && (
                <Ionicons
                  name="arrow-forward"
                  size={18}
                  color={Colors.white}
                  style={{ marginLeft: 6 }}
                />
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.background,
  },

  // Top bar
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  stepCounter: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: "600",
    fontSize: 14,
  },
  skipText: {
    ...Typography.body,
    color: Colors.primary,
    fontWeight: "600",
  },

  // Pager / slide
  pager: {
    flex: 1,
  },
  slide: {
    width: SCREEN_WIDTH,
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.lg,
  },

  // Illustration
  illustrationContainer: {
    marginBottom: Spacing.xl + 8,
    ...Shadows.raised,
  },
  iconCircle: {
    width: 160,
    height: 160,
    borderRadius: 80,
    alignItems: "center",
    justifyContent: "center",
  },

  // Slide text
  title: {
    ...Typography.title,
    fontSize: 26,
    color: Colors.text,
    textAlign: "center",
    marginBottom: Spacing.md,
  },
  body: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: "center",
    lineHeight: 24,
  },

  // Bottom area
  bottomArea: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Platform.OS === "android" ? Spacing.lg : Spacing.md,
    paddingTop: Spacing.md,
    backgroundColor: Colors.background,
  },

  // Dots
  dotsRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    marginBottom: Spacing.lg,
  },
  dot: {
    height: 8,
    borderRadius: Radius.full,
  },
  dotActive: {
    width: 24,
    backgroundColor: Colors.primary,
  },
  dotInactive: {
    width: 8,
    backgroundColor: Colors.border,
  },

  // Buttons
  buttonRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
    minWidth: 90,
  },
  backText: {
    color: Colors.primary,
    fontWeight: "600",
    fontSize: 15,
  },
  hidden: {
    opacity: 0,
    pointerEvents: "none",
  },
  nextTouchable: {
    borderRadius: Radius.md,
    ...Shadows.raised,
    flex: 1,
    marginLeft: Spacing.md,
  },
  nextGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Spacing.md + 2,
    borderRadius: Radius.md,
  },
  nextText: {
    color: Colors.white,
    fontWeight: "700",
    fontSize: 16,
  },
});
