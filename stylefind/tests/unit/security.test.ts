import { describe, expect, it } from "vitest";
import crypto from "node:crypto";

process.env.APP_ENCRYPTION_KEY = Buffer.alloc(32, 3).toString("base64");
process.env.APP_ENV = "production";

describe("security helpers", () => {
  it("encrypts credentials with authenticated encryption", async () => {
    const { encryptSecret, decryptSecret } = await import("@/lib/crypto");
    const blob = encryptSecret("shpat_secret");
    expect(blob).not.toContain("shpat");
    expect(decryptSecret(blob)).toBe("shpat_secret");
    const tampered = Buffer.from(blob, "base64"); tampered[tampered.length - 1] ^= 1;
    expect(() => decryptSecret(tampered.toString("base64"))).toThrow();
  });
  it("blocks SSRF targets in production", async () => {
    const { assertPublicUrl } = await import("@/lib/net");
    for (const u of ["http://example.com", "https://127.0.0.1/", "https://localhost/", "https://169.254.169.254/latest", "https://10.0.0.5/", "https://user:pw@example.com/", "file:///etc/passwd"]) {
      await expect(assertPublicUrl(u)).rejects.toThrow();
    }
  });
  it("verifies Stripe webhook signatures", async () => {
    const { verifyStripeSignature } = await import("@/lib/stripe");
    const secret = "whsec_test", payload = '{"id":"evt_1"}', t = Math.floor(Date.now() / 1000);
    const sig = crypto.createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex");
    expect(verifyStripeSignature(payload, `t=${t},v1=${sig}`, secret)).toBe(true);
    expect(verifyStripeSignature(payload + " ", `t=${t},v1=${sig}`, secret)).toBe(false);
    expect(verifyStripeSignature(payload, `t=${t - 1000},v1=${sig}`, secret)).toBe(false);
  });
  it("rate limiter blocks after the limit", async () => {
    const { rateLimit, resetRateLimits } = await import("@/lib/rate-limit");
    resetRateLimits();
    const results = Array.from({ length: 4 }, () => rateLimit("k", 3, 60_000).ok);
    expect(results).toEqual([true, true, true, false]);
  });
  it("demo data is refused in production", async () => {
    process.env.ALLOW_DEMO_DATA = "true";
    const { env } = await import("@/lib/env");
    expect(env.allowDemoData).toBe(false);
    expect(env.allowPrivateFeedHosts).toBe(false);
  });
});

describe("geo", () => {
  it("distances and offline postcode areas", async () => {
    const { haversineKm, offlineGeocode, normalisePostal, countryFromPoint } = await import("@/lib/geo");
    expect(Math.round(haversineKm({ lat: 51.5074, lng: -0.1278 }, { lat: 53.4808, lng: -2.2426 }))).toBe(262);
    expect(normalisePostal("sw1a1aa", "GB")).toEqual({ full: "SW1A 1AA", area: "SW1A" });
    expect(normalisePostal("10012-1234", "US")).toEqual({ full: "10012", area: "10012" });
    expect(normalisePostal("ABC", "US")).toBeNull();
    expect(offlineGeocode("M1 1AE", "GB")).toMatchObject({ approximate: true, label: expect.stringContaining("Manchester") });
    expect(countryFromPoint({ lat: 40.7, lng: -74 })).toBe("US");
    expect(countryFromPoint({ lat: 48.85, lng: 2.35 })).toBeNull();
  });
});
