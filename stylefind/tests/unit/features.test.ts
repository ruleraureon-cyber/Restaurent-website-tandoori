import { describe, expect, it } from "vitest";
import { openLabel, openStatus, timezoneFor } from "@/lib/hours";
import { deliveredCost } from "@/lib/cost";
import { parseFit, sizesFor } from "@/lib/fit";

const hours = { mon: [["09:30", "18:00"]], tue: [["09:30", "18:00"]], sat: [["10:00", "16:00"]] } as any;

describe("opening hours in the shop's time zone", () => {
  it("open now / later today / next opening", () => {
    // Monday 1 Dec 2025 14:00 UTC = 14:00 London (GMT)
    expect(openLabel(openStatus(hours, "Europe/London", new Date("2025-12-01T14:00:00Z")))).toBe("Open now · closes 18:00");
    expect(openLabel(openStatus(hours, "Europe/London", new Date("2025-12-01T08:00:00Z")))).toBe("Opens today 09:30");
    expect(openLabel(openStatus(hours, "Europe/London", new Date("2025-12-01T19:00:00Z")))).toBe("Closed · opens tomorrow 09:30");
    // Tuesday evening -> next is Saturday
    expect(openLabel(openStatus(hours, "Europe/London", new Date("2025-12-02T19:00:00Z")))).toBe("Closed · opens Sat 10:00");
  });
  it("uses the store's own zone (14:00 UTC is 09:00 in New York: not yet open)", () => {
    expect(openStatus(hours, "America/New_York", new Date("2025-12-01T14:00:00Z")).openNow).toBe(false);
    expect(openStatus(hours, "America/New_York", new Date("2025-12-01T15:00:00Z")).openNow).toBe(true);
  });
  it("unknown hours stay unknown", () => {
    expect(openStatus({}, "Europe/London").known).toBe(false);
    expect(openLabel(openStatus(null, "Europe/London"))).toBeNull();
  });
  it("time zones from longitude", () => {
    expect(timezoneFor("US", -118.2)).toBe("America/Los_Angeles");
    expect(timezoneFor("US", -87.6)).toBe("America/Chicago");
    expect(timezoneFor("US", -74)).toBe("America/New_York");
    expect(timezoneFor("GB", -2)).toBe("Europe/London");
  });
});

describe("true delivered cost", () => {
  const base = { minDays: 1, freeOverMinor: null, currency: "GBP", verified: true } as const;
  it("adds the cheapest confirmed delivery and honours free-over thresholds", () => {
    const opts = [{ ...base, kind: "national_shipping" as const, maxDays: 3, priceMinor: 395, freeOverMinor: 5000 }, { ...base, kind: "national_shipping" as const, maxDays: 1, priceMinor: 695 }];
    expect(deliveredCost(4000, "GBP", opts)).toMatchObject({ totalMinor: 4395, deliveryMinor: 395 });
    expect(deliveredCost(6000, "GBP", opts)).toMatchObject({ totalMinor: 6000, deliveryMinor: 0 });
  });
  it("never guesses: unconfirmed or unpriced options give no total", () => {
    expect(deliveredCost(4000, "GBP", [{ ...base, kind: "national_shipping", maxDays: 2, priceMinor: null }])).toBeNull();
    expect(deliveredCost(4000, "GBP", [{ ...base, verified: false, kind: "national_shipping", maxDays: 2, priceMinor: 100 }])).toBeNull();
    expect(deliveredCost(4000, "GBP", [{ ...base, kind: "store_collection", maxDays: null, priceMinor: 0 }])).toBeNull();
    expect(deliveredCost(4000, "GBP", [{ ...base, currency: "USD", kind: "national_shipping", maxDays: 2, priceMinor: 100 }])).toBeNull();
  });
});

describe("my sizes", () => {
  it("parses safely and picks sizes by product type", () => {
    const fit = parseFit(encodeURIComponent(JSON.stringify({ top: "m", shoe: "9", waist: "32", evil: "<script>" })))!;
    expect(fit).toMatchObject({ top: "M", shoe: "9", waist: "32" });
    expect(sizesFor(fit, ["shoes"], "unisex")).toEqual(["9"]);
    expect(sizesFor(fit, ["casualwear"], "men")).toEqual(["M", "32"]);
    expect(sizesFor(fit, ["kids"], "kids")).toEqual([]);
    expect(sizesFor(fit, ["shoes", "kids"], "kids")).toEqual([]); // kids' shoe sizes are not adult sizes
    expect(parseFit("not json")).toBeNull();
    expect(parseFit(encodeURIComponent(JSON.stringify({ top: "<b>" })))).toBeNull();
  });
});
