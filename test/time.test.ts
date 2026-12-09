import { describe, expect, it } from "vitest";
import { computeAgingFactor, formatRelativeAge } from "../src/time";

const NOW = Date.UTC(2026, 5, 1, 12, 0, 0);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe("formatRelativeAge", () => {
  it("formats compact relative ages across units", () => {
    expect(formatRelativeAge(NOW - 10_000, NOW)).toBe("just now");
    expect(formatRelativeAge(NOW - 5 * MINUTE, NOW)).toBe("5m ago");
    expect(formatRelativeAge(NOW - 3 * HOUR, NOW)).toBe("3h ago");
    expect(formatRelativeAge(NOW - 4 * DAY, NOW)).toBe("4d ago");
    expect(formatRelativeAge(NOW - 14 * DAY, NOW)).toBe("2w ago");
    expect(formatRelativeAge(NOW - 65 * DAY, NOW)).toBe("2mo ago");
    expect(formatRelativeAge(NOW - 400 * DAY, NOW)).toBe("1y ago");
  });

  it("clamps future timestamps to just now", () => {
    expect(formatRelativeAge(NOW + 10_000, NOW)).toBe("just now");
  });
});

describe("computeAgingFactor", () => {
  it("returns 0 within the first hour and caps at 1 after 60+ days", () => {
    expect(computeAgingFactor(NOW, NOW)).toBe(0);
    expect(computeAgingFactor(NOW - 30 * MINUTE, NOW)).toBe(0);
    expect(computeAgingFactor(NOW - 65 * DAY, NOW)).toBe(1);
    expect(computeAgingFactor(NOW - 365 * DAY, NOW)).toBe(1);
  });

  it("increases monotonically with age", () => {
    const oneDay = computeAgingFactor(NOW - DAY, NOW);
    const oneWeek = computeAgingFactor(NOW - 7 * DAY, NOW);
    const oneMonth = computeAgingFactor(NOW - 30 * DAY, NOW);

    expect(oneDay).toBeGreaterThan(0);
    expect(oneWeek).toBeGreaterThan(oneDay);
    expect(oneMonth).toBeGreaterThan(oneWeek);
    expect(oneMonth).toBeLessThan(1);
  });
});
