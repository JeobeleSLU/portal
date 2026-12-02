import { describe, expect, it } from "vitest";
import {
  formatAverage,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatRelativeTime,
  formatUnits,
} from "./format";

/**
 * 2026-12-01T16:30:00Z is 2026-12-02 00:30 in Asia/Manila (+08:00), so a
 * campus-timezone formatter must render day 02 — not the UTC day 01.
 */
const CROSSES_MIDNIGHT_IN_MANILA = "2026-12-01T16:30:00Z";

describe("formatDate", () => {
  it("renders in the Asia/Manila campus timezone", () => {
    const result = formatDate(CROSSES_MIDNIGHT_IN_MANILA);
    expect(result).toContain("2026");
    expect(result).toMatch(/02/);
  });

  it("uses an em dash for missing values", () => {
    expect(formatDate(null)).toBe("—");
    expect(formatDate(undefined)).toBe("—");
    expect(formatDate("")).toBe("—");
  });

  it("returns unparseable input unchanged instead of Invalid Date", () => {
    expect(formatDate("not-a-date")).toBe("not-a-date");
  });
});

describe("formatDateTime", () => {
  it("includes the time component alongside the Manila date", () => {
    const result = formatDateTime(CROSSES_MIDNIGHT_IN_MANILA);
    expect(result).toContain("2026");
    expect(result).toMatch(/02/);
    expect(result).toMatch(/30/);
  });

  it("uses an em dash for missing values", () => {
    expect(formatDateTime(null)).toBe("—");
    expect(formatDateTime("nope")).toBe("nope");
  });
});

describe("formatRelativeTime", () => {
  const epoch = new Date(0).toISOString();

  it("returns null so callers can render their own never-synced copy", () => {
    expect(formatRelativeTime(null)).toBeNull();
    expect(formatRelativeTime(undefined)).toBeNull();
    expect(formatRelativeTime("not-a-date")).toBeNull();
  });

  it("scales seconds into minutes", () => {
    expect(formatRelativeTime(epoch, 30_000)).toBe("30 seconds ago");
    expect(formatRelativeTime(epoch, 60_000)).toBe("1 minute ago");
  });

  it("scales minutes into hours", () => {
    expect(formatRelativeTime(epoch, 7_200_000)).toBe("2 hours ago");
  });

  it("scales hours into days", () => {
    expect(formatRelativeTime(epoch, 3 * 86_400_000)).toBe("3 days ago");
  });

  it("describes future timestamps", () => {
    expect(formatRelativeTime(epoch, -30_000)).toContain("30 seconds");
  });
});

describe("formatCurrency", () => {
  it("formats peso amounts with two decimals", () => {
    expect(formatCurrency(1234.5)).toContain("1,234.50");
  });

  it("uses an em dash for missing or non-numeric amounts", () => {
    expect(formatCurrency(null)).toBe("—");
    expect(formatCurrency(undefined)).toBe("—");
    expect(formatCurrency(Number.NaN)).toBe("—");
  });

  it("falls back to a plain string when Intl rejects the currency code", () => {
    expect(formatCurrency(10, "not-a-currency")).toBe("not-a-currency 10.00");
  });
});

describe("formatAverage", () => {
  it("renders three decimal places", () => {
    expect(formatAverage(88.5)).toBe("88.500");
    expect(formatAverage(0)).toBe("0.000");
  });

  it("uses an em dash for missing values", () => {
    expect(formatAverage(null)).toBe("—");
    expect(formatAverage(Number.NaN)).toBe("—");
  });
});

describe("formatUnits", () => {
  it("keeps whole units integral", () => {
    expect(formatUnits(3)).toBe("3");
    expect(formatUnits(0)).toBe("0");
  });

  it("renders one decimal for fractional units", () => {
    expect(formatUnits(1.5)).toBe("1.5");
  });

  it("uses an em dash for missing values", () => {
    expect(formatUnits(null)).toBe("—");
    expect(formatUnits(Number.NaN)).toBe("—");
  });
});
