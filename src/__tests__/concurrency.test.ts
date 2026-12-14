import { describe, expect, it } from "vitest";
import { mapWithConcurrency } from "../helpers/concurrency";

const tick = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("mapWithConcurrency", () => {
    it("keeps the results in the order of the items while running a few at a time", async () => {
        let inFlight = 0;
        let maxInFlight = 0;

        const results = await mapWithConcurrency([10, 20, 30, 40, 50, 60, 70], 3, async (n) => {
            inFlight++;
            maxInFlight = Math.max(maxInFlight, inFlight);
            //the later items would finish first if the order was not restored by index
            await tick(8 - n / 10);
            inFlight--;
            return n * 2;
        });

        expect(results).toEqual([20, 40, 60, 80, 100, 120, 140]);
        expect(maxInFlight).toBe(3);
    });

    it("does not start more workers than there are items", async () => {
        let started = 0;

        const results = await mapWithConcurrency([1, 2], 10, async (n) => {
            started++;
            return n;
        });

        expect(started).toBe(2);
        expect(results).toEqual([1, 2]);
    });

    it("returns nothing for an empty list without calling the worker", async () => {
        let called = 0;

        const results = await mapWithConcurrency([], 4, async () => {
            called++;
            return 1;
        });

        expect(results).toEqual([]);
        expect(called).toBe(0);
    });

    it("fails with the error of the first worker that rejects", async () => {
        await expect(
            mapWithConcurrency([1, 2, 3], 2, async (n) => {
                if (n === 2) throw new Error("batch 2 failed");
                return n;
            })
        ).rejects.toThrow("batch 2 failed");
    });
});
