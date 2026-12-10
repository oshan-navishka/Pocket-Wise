export type PeriodMode = "day" | "month" | "year" | "all";

export function isSamePeriod(
  date: Date,
  anchor: Date,
  mode: PeriodMode
): boolean {
  if (mode === "all") return true;
  if (mode === "day") {
    return (
      date.getFullYear() === anchor.getFullYear() &&
      date.getMonth() === anchor.getMonth() &&
      date.getDate() === anchor.getDate()
    );
  }
  if (mode === "month") {
    return (
      date.getFullYear() === anchor.getFullYear() &&
      date.getMonth() === anchor.getMonth()
    );
  }
  return date.getFullYear() === anchor.getFullYear();
}

export function shiftPeriod(
  anchor: Date,
  mode: PeriodMode,
  direction: 1 | -1
): Date {
  if (mode === "all") return new Date(anchor);
  if (mode === "day") {
    const next = new Date(anchor);
    next.setDate(next.getDate() + direction);
    return next;
  }
  if (mode === "month") {
    return new Date(anchor.getFullYear(), anchor.getMonth() + direction, 1);
  }
  return new Date(anchor.getFullYear() + direction, anchor.getMonth(), 1);
}

export function periodLabel(anchor: Date, mode: PeriodMode): string {
  if (mode === "all") return "All Time";
  if (mode === "day") {
    return anchor.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }
  if (mode === "month") {
    return anchor.toLocaleDateString("en-GB", {
      month: "long",
      year: "numeric",
    });
  }
  return String(anchor.getFullYear());
}

export function isToday(anchor: Date, mode: PeriodMode): boolean {
  if (mode === "all") return false;
  return isSamePeriod(new Date(), anchor, mode);
}
