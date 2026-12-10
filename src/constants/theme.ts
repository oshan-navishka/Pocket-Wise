export const Colors = {
  primary: "#2563EB",
  primaryDark: "#1D4ED8",
  primaryLight: "#DBEAFE",
  gradientStart: "#60A5FA",
  gradientEnd: "#2563EB",
  background: "#F4F5FB",
  card: "#FFFFFF",
  text: "#111827",
  textSecondary: "#6B7280",
  border: "#E5E7EB",
  danger: "#EF4444",
  dangerLight: "#FEF2F2",
  success: "#059669",
  successLight: "#ECFDF5",
  warning: "#F59E0B",
  warningLight: "#FFFBEB",
  white: "#FFFFFF",
} as const;

export const GRADIENT = {
  primary: ["#60A5FA", "#2563EB"] as const,
  warm: ["#F59E0B", "#EF4444"] as const,
  cool: ["#38BDF8", "#2563EB"] as const,
};

export const Shadows = {
  card: {
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  raised: {
    shadowColor: "#2563EB",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const Radius = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  full: 999,
} as const;

export const Typography = {
  display: { fontSize: 32, fontWeight: "800" as const },
  title: { fontSize: 24, fontWeight: "700" as const },
  section: { fontSize: 17, fontWeight: "600" as const },
  body: { fontSize: 15, fontWeight: "400" as const },
  caption: { fontSize: 13, fontWeight: "400" as const },
} as const;

export const formatCurrency = (amount: number): string =>
  `Rs. ${amount.toLocaleString("en-LK", { maximumFractionDigits: 2 })}`;
