export interface Category {
  name: string;
  icon: string;
  color: string;
}

export const CATEGORIES: Category[] = [
  { name: "Food", icon: "🍔", color: "#F97316" },
  { name: "Transport", icon: "🚌", color: "#3B82F6" },
  { name: "Bills", icon: "💡", color: "#8B5CF6" },
  { name: "Education", icon: "📚", color: "#10B981" },
  { name: "Health", icon: "💊", color: "#EF4444" },
  { name: "Shopping", icon: "🛍️", color: "#EC4899" },
  { name: "Entertainment", icon: "🎮", color: "#F59E0B" },
  { name: "Other", icon: "📦", color: "#64748B" },
];

export const getCategory = (name: string): Category =>
  CATEGORIES.find((c) => c.name === name) ??
  CATEGORIES[CATEGORIES.length - 1];
