import { expect, test, describe } from "bun:test";
import { calculateLifePath } from "./numerologyUtils";

describe("calculateLifePath", () => {
  test("calculates standard life path correctly (Oct 10, 1990)", () => {
    const birthDate = new Date(1990, 9, 10); // Month is 0-indexed, so 9 is October
    const result = calculateLifePath(birthDate);

    expect(result.number).toBe(3);
    expect(result.wasKarmic).toBe(false);
    expect(result.breakdown).toBe("10 → 1, 10 → 1, 1990 → 1, Total: 3 → 3");
  });

  test("handles Master Numbers in components (Nov 11, 1911)", () => {
    const birthDate = new Date(1911, 10, 11); // Nov 11, 1911
    const result = calculateLifePath(birthDate);

    // Day: 11 (Master), Month: 11 (Master), Year: 1911 -> 1+9+1+1 = 12 -> 3
    // Sum: 11 + 11 + 3 = 25 -> 7
    expect(result.number).toBe(7);
    expect(result.wasKarmic).toBe(false);
    expect(result.breakdown).toBe("11 → 11, 11 → 11, 1911 → 3, Total: 25 → 7");
  });

  test("identifies Master Number in final result (Jan 1, 1908)", () => {
    const birthDate = new Date(1908, 0, 1); // Jan 1, 1908
    const result = calculateLifePath(birthDate);

    // Day: 1, Month: 1, Year: 1908 -> 1+9+0+8 = 18 -> 9
    // Sum: 1 + 1 + 9 = 11 (Master)
    expect(result.number).toBe(11);
    expect(result.wasKarmic).toBe(false);
    expect(result.breakdown).toBe("1 → 1, 1 → 1, 1908 → 9, Total: 11 → 11");
  });

  test("identifies Karmic Debt in final result (April 4, 1922)", () => {
    const birthDate = new Date(1922, 3, 4); // April 4, 1922
    const result = calculateLifePath(birthDate);

    // Day: 4, Month: 4, Year: 1922 -> 1+9+2+2 = 14 -> 5
    // Sum: 4 + 4 + 5 = 13 (Karmic)
    // 13 reduces to 4
    expect(result.number).toBe(4);
    expect(result.wasKarmic).toBe(true);
    expect(result.breakdown).toBe("4 → 4, 4 → 4, 1922 → 5, Total: 13 → 4");
  });

  test("handles various dates correctly", () => {
    // July 29, 1971
    // Day: 29 -> 11, Month: 7, Year: 1971 -> 18 -> 9
    // Sum: 11 + 7 + 9 = 27 -> 9
    const result1 = calculateLifePath(new Date(1971, 6, 29));
    expect(result1.number).toBe(9);

    // May 5, 1957
    // Day: 5, Month: 5, Year: 1957 -> 1+9+5+7 = 22
    // Sum: 5 + 5 + 22 = 32 -> 5
    const result2 = calculateLifePath(new Date(1957, 4, 5));
    expect(result2.number).toBe(5);
  });
});
