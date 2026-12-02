/**
 * Presentation helpers shared by the module pages.
 * All user-facing dates are rendered in the Asia/Manila campus timezone.
 */

const CAMPUS_TIME_ZONE = "Asia/Manila";

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-PH", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    timeZone: CAMPUS_TIME_ZONE,
  }).format(date);
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-PH", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: CAMPUS_TIME_ZONE,
  }).format(date);
}

/**
 * "Last synced 4 minutes ago" style output. Returns null for missing timestamps
 * so callers can render their own "never synced" copy.
 */
export function formatRelativeTime(value: string | null | undefined, now = Date.now()): string | null {
  if (!value) return null;
  const timestamp = new Date(value).getTime();
  if (Number.isNaN(timestamp)) return null;

  const seconds = Math.round((timestamp - now) / 1000);
  const abs = Math.abs(seconds);
  const formatter = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

  if (abs < 60) return formatter.format(Math.round(seconds), "second");
  if (abs < 3_600) return formatter.format(Math.round(seconds / 60), "minute");
  if (abs < 86_400) return formatter.format(Math.round(seconds / 3_600), "hour");
  if (abs < 604_800) return formatter.format(Math.round(seconds / 86_400), "day");
  if (abs < 2_629_800) return formatter.format(Math.round(seconds / 604_800), "week");
  if (abs < 31_557_600) return formatter.format(Math.round(seconds / 2_629_800), "month");
  return formatter.format(Math.round(seconds / 31_557_600), "year");
}

export function formatCurrency(
  amount: number | null | undefined,
  currency = "PHP"
): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return "—";
  try {
    return new Intl.NumberFormat("en-PH", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function formatAverage(average: number | null | undefined): string {
  if (average === null || average === undefined || Number.isNaN(average)) return "—";
  return average.toFixed(3);
}

export function formatUnits(units: number | null | undefined): string {
  if (units === null || units === undefined || Number.isNaN(units)) return "—";
  return Number.isInteger(units) ? String(units) : units.toFixed(1);
}
