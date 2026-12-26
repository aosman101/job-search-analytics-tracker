import { describe, expect, it } from "vitest";
import { axisTicks } from "./BarChart";

describe("axisTicks", () => {
  it.each([[0, [0, 1]], [1, [0, 1]], [3, [0, 1, 2, 3]], [7, [0, 2, 4, 6, 8]], [23, [0, 10, 20, 30]], [100, [0, 50, 100]]])("max %i", (max, ticks) => {
    expect(axisTicks(max)).toEqual(ticks);
  });

  it("always reaches the tallest bar in whole numbers", () => {
    for (let max = 0; max <= 500; max += 1) {
      const ticks = axisTicks(max);
      expect(ticks.at(-1)).toBeGreaterThanOrEqual(max);
      expect(ticks.every(Number.isInteger)).toBe(true);
      expect(ticks.length).toBeLessThanOrEqual(6);
    }
  });
});
