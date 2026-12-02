/*
 * End-to-end acceptance tests (brief section 20) in Chromium against a running STYLEFIND server.
 *   BASE_URL=http://localhost:3000 DATABASE_URL=... node tests/e2e/run.cjs
 * Requires: demo data seeded, an admin (ADMIN_EMAIL / ADMIN_PASSWORD), ALLOW_PRIVATE_FEED_HOSTS=true on the server
 * (the merchant journey uses a local fixture website on 127.0.0.1:4100).
 */
const { chromium, devices } = require("playwright");
const http = require("http");
const { Client } = require("pg");

const BASE = process.env.BASE_URL || "http://localhost:3000";
const ADMIN = { email: process.env.ADMIN_EMAIL || "admin@stylefind.test", password: process.env.ADMIN_PASSWORD || "Admin-pass-2026!" };
const results = [];
let failures = 0;
let current = null; // page used for failure screenshots
async function step(workflow, name, fn) {
  try { await fn(); results.push(`  ✓ ${workflow}: ${name}`); }
  catch (e) { failures++; if (current) await current.screenshot({ path: `${process.env.E2E_SHOTS || "/tmp"}/e2e-failure.png`, fullPage: true }).catch(() => {}); results.push(`  ✗ ${workflow}: ${name}\n      ${String(e.message).split("\n")[0]}`); throw e; }
}
const expect = (cond, msg) => { if (!cond) throw new Error(msg); };

// ---- fixture merchant website (stands in for a real retailer's Shopify store)
let verificationToken = "unset";
const fixtureProducts = [
  { id: 501, title: "Harbour Waxed Field Jacket", handle: "waxed-field-jacket", vendor: "Harbour Test Co", product_type: "Jackets", tags: ["mens", "waterproof"], body_html: "<p>Waxed cotton jacket.</p>",
    variants: [{ id: 5011, title: "Olive / M", price: "129.00", compare_at_price: null, available: true, option1: "Olive", option2: "M", option3: null, sku: "WFJ-M" }],
    options: [{ name: "Colour", values: ["Olive"] }, { name: "Size", values: ["M"] }], images: [{ src: "https://cdn.example/waxed.jpg" }] },
  { id: 502, title: "Harbour Breton Stripe Top", handle: "breton-top", vendor: "Harbour Test Co", product_type: "Tops", tags: ["womens"], body_html: "<p>Cotton breton.</p>",
    variants: [{ id: 5021, title: "Navy / S", price: "45.00", compare_at_price: null, available: true, option1: "Navy", option2: "S", option3: null, sku: "BT-S" }],
    options: [{ name: "Colour", values: ["Navy"] }, { name: "Size", values: ["S"] }], images: [] },
];
const fixture = http.createServer((req, res) => {
  if (req.url.startsWith("/products.json")) { res.setHeader("content-type", "application/json"); return res.end(JSON.stringify({ products: req.url.includes("page=1") || !req.url.includes("page=") ? fixtureProducts : [] })); }
  res.setHeader("content-type", "text/html");
  res.end(`<!doctype html><html><head><meta name="stylefind-verification" content="${verificationToken}"><title>Harbour Test Co</title></head><body><h1 id="fixture-home">Harbour Test Co (test fixture site)</h1></body></html>`);
});

(async () => {
  await new Promise((r) => fixture.listen(4100, "127.0.0.1", r));
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  // Remove merchants left by previous runs of this test (they own the fixture domain).
  await db.query("DELETE FROM merchants WHERE business_name LIKE 'Harbour Test Co %'");
  await db.query("DELETE FROM users WHERE email LIKE 'owner+%@harbour-test.example'");
  const browser = await chromium.launch();
  const unique = Date.now().toString(36);
  const merchantEmail = `owner+${unique}@harbour-test.example`;
  const consoleErrors = [];
  try {
    // =========================================================== CUSTOMER
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    const page = await ctx.newPage(); current = page;
    page.on("pageerror", (e) => consoleErrors.push(e.message));
    await step("CUSTOMER", "1. open STYLEFIND", async () => {
      await page.goto(BASE + "/");
      expect(await page.getByRole("heading", { level: 1 }).isVisible(), "hero missing");
      await page.getByRole("button", { name: "OK" }).click().catch(() => {});
    });
    await step("CUSTOMER", "2. select USA, then UK", async () => {
      await page.getByRole("group", { name: "Country" }).first().getByRole("button", { name: "USA" }).click();
      await page.waitForFunction(() => /united states/i.test(document.body.innerText));
      await page.getByRole("group", { name: "Country" }).first().getByRole("button", { name: "UK" }).click();
      await page.waitForFunction(() => /united kingdom/i.test(document.body.innerText));
    });
    await step("CUSTOMER", "3. enter a postcode (manual, no permission needed)", async () => {
      await page.getByRole("button", { name: /Add postcode/ }).first().click();
      await page.getByLabel("Postcode").fill("M1 1AE");
      await page.getByRole("button", { name: "Set" }).click();
      await page.waitForSelector("text=Shops near you", { timeout: 10000 });
    });
    await step("CUSTOMER", "4. search for clothing", async () => {
      await page.getByRole("combobox").fill("black trousers");
      await page.keyboard.press("Enter");
      await page.waitForURL(/\/search\?q=black/, { waitUntil: "commit" });
      await page.waitForSelector("article");
    });
    await step("CUSTOMER", "5. see actual indexed retailer results", async () => {
      const text = await page.locator("main").innerText();
      expect(text.includes("Northlane Outfitters (Demo)"), "expected indexed retailer");
      expect(!text.includes("Pending Boutique"), "unapproved retailer leaked");
      expect(/Men's Slim Black Chino Trousers/.test(text), "matching product preview missing");
      expect(/mi · Manchester/.test(text), "distance from entered postcode missing");
    });
    await step("CUSTOMER", "6. filter results (Online only, then Physical + online)", async () => {
      await page.waitForLoadState("networkidle");
      const btn = (name) => page.locator("aside").getByRole("button", { name });
      await btn(/^Online only/).click();
      await page.waitForURL(/type=online/, { waitUntil: "commit" });
      await page.locator("aside").getByRole("button", { name: /^Online only/, pressed: true }).waitFor();
      const t1 = await page.locator("main").innerText();
      expect(!t1.includes("Northlane Outfitters (Demo)\n"), "online filter didn't exclude a hybrid shop");
      expect(t1.includes("0 retailers"), "expected no online-only matches");
      await btn(/^Online only/).click();
      await page.waitForURL((u) => !u.search.includes("type="), { waitUntil: "commit" });
      await page.locator("aside").getByRole("button", { name: /^Online only/, pressed: false }).waitFor();
      await page.waitForLoadState("networkidle");
      await btn(/^Physical \+ online/).click();
      await page.waitForURL(/type=hybrid/, { waitUntil: "commit" });
      await page.locator("aside").getByRole("button", { name: /^Physical \+ online/, pressed: true }).waitFor();
      expect((await page.locator("main").innerText()).includes("Northlane Outfitters"), "hybrid filter lost result");
    });
    await step("CUSTOMER", "7. open a retailer profile", async () => {
      await page.getByRole("link", { name: "Shop profile" }).first().click();
      await page.waitForURL(/\/shop\/northlane-outfitters-demo/, { waitUntil: "commit" });
      expect(await page.getByRole("heading", { name: "Northlane Outfitters (Demo)" }).isVisible(), "profile heading");
    });
    await step("CUSTOMER", "8. view matching product previews", async () => {
      expect(await page.getByRole("heading", { name: /Matching “black trousers”/ }).isVisible(), "matching section");
      expect((await page.locator("main").innerText()).includes("Opening hours"), "store hours missing");
    });
    let shopTab;
    await step("CUSTOMER", "9. open the retailer's official website", async () => {
      const before = Number((await db.query("SELECT count(*) FROM referral_clicks WHERE source='profile'")).rows[0].count);
      [shopTab] = await Promise.all([ctx.waitForEvent("page"), page.getByRole("link", { name: /VISIT OFFICIAL WEBSITE/ }).click()]);
      await shopTab.waitForLoadState();
      const u = new URL(shopTab.url());
      expect(u.hostname === "northlane-outfitters-demo.localhost", `landed on ${u.hostname}`);
      expect(u.searchParams.get("utm_source") === "stylefind", "referral tracking missing");
      expect((await shopTab.locator("body").innerText()).includes("DEMO STOREFRONT"), "retailer site didn't load");
      const after = Number((await db.query("SELECT count(*) FROM referral_clicks WHERE source='profile'")).rows[0].count);
      expect(after === before + 1, "click not recorded");
    });
    await step("CUSTOMER", "9b. product preview → product page → retailer's product page", async () => {
      await page.locator("a[href^='/p/']").first().click();
      await page.waitForURL(/\/p\//, { waitUntil: "commit" });
      const [p2] = await Promise.all([ctx.waitForEvent("page"), page.getByRole("link", { name: /^Buy at/ }).click()]);
      await p2.waitForLoadState();
      expect(new URL(p2.url()).pathname.startsWith("/products/"), "not a product page: " + p2.url());
      expect(await p2.getByTestId("demo-product-title").isVisible(), "product page title");
      await p2.close();
      await page.goBack();
      await page.waitForURL(/\/shop\//, { waitUntil: "commit" });
    });
    await step("CUSTOMER", "10. return to STYLEFIND", async () => {
      await shopTab.close();
      await page.bringToFront();
      expect(page.url().includes("/shop/northlane-outfitters-demo"), "original tab lost");
      await page.getByRole("link", { name: /Back to “black trousers”/ }).click();
      await page.waitForURL(/\/search\?q=black/, { waitUntil: "commit" });
    });
    await step("CUSTOMER", "honest empty state for an unindexed brand", async () => {
      await page.goto(BASE + "/search?q=Nike+trainers+size+9");
      expect(await page.getByRole("heading", { name: "No matching retailers yet" }).isVisible(), "empty state");
    });
    await ctx.close();

    // =========================================================== STANDOUT FEATURES
    const fctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await fctx.addInitScript(() => { try { localStorage.setItem("sf_cookie_ack", "1"); } catch {} });
    const f = await fctx.newPage(); current = f;
    f.on("pageerror", (e) => consoleErrors.push(e.message));
    await step("FEATURES", "My sizes: set once, results flag 'Your size' from variant stock", async () => {
      await f.goto(BASE + "/search?q=oversized+white+t-shirt");
      await f.getByRole("button", { name: /Add my sizes|My sizes/ }).first().click();
      const dlg = f.getByRole("dialog", { name: "My sizes" });
      await dlg.getByRole("button", { name: "M", exact: true }).click();
      await dlg.getByLabel(/Shoe/).fill("9");
      await dlg.getByRole("button", { name: "Save sizes" }).click();
      await f.waitForSelector("text=Your size M", { timeout: 10000 });
      expect((await fctx.cookies()).some((c) => c.name === "sf_sizes"), "sizes cookie");
    });
    await step("FEATURES", "product page: delivered total, sizes with stock, compare other shops", async () => {
      await f.locator("a[href^='/p/']").first().click();
      await f.waitForURL(/\/p\//, { waitUntil: "commit" });
      await f.getByRole("heading", { level: 1 }).waitFor();
      const t = await f.locator("main").innerText();
      expect(/delivered/.test(t), "delivered total missing");
      expect(t.includes("Your size (M) is in stock."), "size check missing");
      expect(t.includes("Compare at other shops"), "alternatives missing");
      const [shop] = await Promise.all([fctx.waitForEvent("page"), f.getByRole("link", { name: /^Buy at/ }).click()]);
      await shop.waitForLoadState();
      expect(new URL(shop.url()).pathname.startsWith("/products/"), "buy button didn't deep-link");
      await shop.close();
    });
    let savedId;
    await step("FEATURES", "save an item and see a genuine price drop on the Saved page", async () => {
      savedId = f.url().split("/p/")[1].split("?")[0];
      await f.getByRole("button", { name: /Save & track price/ }).click();
      await f.waitForSelector("text=Saved: we'll track the price");
      expect((await f.getByRole("link", { name: /Saved items \(1\)/ }).count()) > 0, "header count");
      await db.query("BEGIN"); await db.query("SELECT set_config('app.role','system',true)");
      await db.query("UPDATE products SET price_minor = price_minor - 300 WHERE id=$1", [savedId]); await db.query("COMMIT");
      await f.goto(BASE + "/saved");
      await f.waitForSelector("text=/since saved/", { timeout: 10000 });
      expect((await f.locator("main").innerText()).includes("dropped in price"), "drop banner");
      await db.query("BEGIN"); await db.query("SELECT set_config('app.role','system',true)");
      await db.query("UPDATE products SET price_minor = price_minor + 300 WHERE id=$1", [savedId]); await db.query("COMMIT");
    });
    await step("FEATURES", "Ready today filter only shows same-day or open-nearby, in-stock options", async () => {
      await f.goto(BASE + "/search?q=new+in");
      await f.locator("aside").getByRole("button", { name: /Ready today/ }).click();
      await f.waitForURL(/today=1/, { waitUntil: "commit" });
      await f.locator("aside").getByRole("button", { name: /Ready today/, pressed: true }).waitFor();
      const t = await f.locator("main").innerText();
      expect(/Ready today: open shops nearby/.test(t), "ready-today banner");
      const cards = await f.locator("article").count();
      const badges = await f.locator("article .badge", { hasText: "Ready today" }).count();
      expect(cards === 0 || badges >= cards, "a result isn't marked ready today");
      expect(!t.includes("Out of stock") && !t.includes("Stock unknown"), "non-in-stock item shown for today");
    });
    await step("FEATURES", "Snap & Find is honest when AI isn't configured", async () => {
      await f.goto(BASE + "/snap");
      const t = await f.locator("main").innerText();
      const r = await f.request.post(BASE + "/api/v1/visual-search", { data: { image: "A".repeat(200), mediaType: "image/jpeg" } });
      if (process.env.ANTHROPIC_API_KEY) expect(r.status() !== 503, "AI configured but endpoint unavailable");
      else { expect(r.status() === 503, `expected 503, got ${r.status()}`); expect(t.includes("isn't configured"), "no notice shown"); }
    });
    await fctx.close();

    // =========================================================== MERCHANT
    const mctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const m = await mctx.newPage(); current = m;
    m.on("pageerror", (e) => consoleErrors.push(e.message));
    m.on("dialog", (d) => d.accept());
    await step("MERCHANT", "1-2. register and submit business details", async () => {
      await m.goto(BASE + "/merchant/register");
      await m.fill("#dn", "Test Owner"); await m.fill("#em", merchantEmail); await m.fill("#pw", "Merchant-pass-2026");
      await m.fill("#bn", `Harbour Test Co ${unique}`); await m.fill("#be", merchantEmail); await m.fill("#web", "http://127.0.0.1:4100");
      await m.locator("label.chip", { hasText: /^Men's Fashion$/ }).click(); await m.locator("label.chip", { hasText: /^Women's Fashion$/ }).click();
      await m.fill("#desc", "Test fixture retailer used by the automated acceptance test.");
      await m.fill("#a1", "1 Test Quay"); await m.fill("#ci", "Brighton"); await m.fill("#pc", "BN1 1AA");
      await m.locator("input[name='offersCollection']").check();
      await m.locator("input[value='national_shipping']").check();
      await m.locator("input[name='acceptTerms']").check();
      await m.getByRole("button", { name: "Create merchant account" }).click();
      await m.waitForURL(/\/merchant\/website/, { timeout: 15000, waitUntil: "commit" });
    });
    await step("MERCHANT", "3. verify website ownership (meta tag)", async () => {
      verificationToken = (await db.query("SELECT w.verification_token FROM merchant_websites w JOIN merchant_members mm ON mm.merchant_id=w.merchant_id JOIN users u ON u.id=mm.user_id WHERE u.email=$1", [merchantEmail])).rows[0].verification_token;
      await m.getByRole("button", { name: "Check" }).nth(0).click();
      await m.waitForSelector("text=/Verified/", { timeout: 15000 });
      await m.reload();
      expect(await m.locator(".badge", { hasText: /^Verified/ }).isVisible(), "verified badge");
    });
    await step("MERCHANT", "4-5. connect an authorised Shopify catalogue and synchronise", async () => {
      await m.goto(BASE + "/merchant/catalogue");
      await m.fill("#fu", "http://127.0.0.1:4100");
      await m.locator("input[name='authorise']").check();
      await m.getByRole("button", { name: "Connect and sync" }).click();
      await m.waitForSelector("text=/First sync: 2 added/", { timeout: 20000 });
      await m.reload();
      expect((await m.locator("main").innerText()).includes("Harbour Waxed Field Jacket"), "synced product missing");
      fixtureProducts[0].variants[0].price = "119.00";
      await m.getByRole("button", { name: "Sync now" }).click();
      await m.waitForSelector("text=/Sync succeeded: 2 fetched, 0 added, 2 updated/", { timeout: 20000 });
    });
    await step("MERCHANT", "6. update store information and confirm delivery", async () => {
      await m.goto(BASE + "/merchant/locations");
      const store = m.locator("details").first();
      await store.locator("summary").click();
      await store.locator("input[name='phone']").fill("01273 000000");
      await store.getByRole("button", { name: "Save" }).click();
      await store.locator("text=Store updated").waitFor();
      const add = m.locator("details", { hasText: "Add or confirm a delivery option" });
      await add.locator("summary").click().catch(() => {});
      await add.locator("select[name='kind']").selectOption("national_shipping");
      await add.locator("input[name='minDays']").fill("1"); await add.locator("input[name='maxDays']").fill("2");
      await add.locator("input[name='priceMinor']").fill("3.95");
      await add.locator("input[name='confirm']").check();
      await add.getByRole("button", { name: "Save" }).click();
      await m.waitForSelector("text=/UK delivery · 1–2 days · £3.95/", { timeout: 10000 });
    });
    await step("MERCHANT", "7. view analytics", async () => {
      await m.goto(BASE + "/merchant/dashboard");
      expect(await m.getByText("Search impressions").isVisible(), "analytics");
      expect(await m.getByText("Your listing isn't live yet").isVisible(), "pending notice");
    });
    await step("MERCHANT", "data isolation: cannot act on another merchant's product or admin APIs", async () => {
      const other = (await db.query("SELECT p.id FROM products p JOIN merchants m ON m.id=p.merchant_id WHERE m.slug='bodega-basics-demo' LIMIT 1")).rows[0].id;
      const r1 = await m.request.patch(`${BASE}/api/merchant/products/${other}`, { data: { visible: false } });
      expect(r1.status() === 404, `cross-merchant write returned ${r1.status()}`);
      const r2 = await m.request.patch(`${BASE}/api/admin/products/${other}`, { data: { hide: true } });
      expect(r2.status() === 403, `merchant reached admin API: ${r2.status()}`);
      const r3 = await m.request.get(`${BASE}/admin`, { maxRedirects: 0 });
      expect(r3.status() >= 300 && r3.status() < 400, `admin page not redirected: ${r3.status()}`);
    });
    await mctx.close();

    // =========================================================== ADMIN
    const actx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const a = await actx.newPage(); current = a;
    a.on("pageerror", (e) => consoleErrors.push(e.message));
    a.on("dialog", (d) => d.accept());
    await step("ADMIN", "1. sign in securely (wrong password rejected first)", async () => {
      await a.goto(BASE + "/login");
      await a.fill("#email", ADMIN.email); await a.fill("#password", "wrong-password-123");
      await a.getByRole("button", { name: "Sign in" }).click();
      await a.waitForSelector("text=Email or password is incorrect.");
      await a.fill("#password", ADMIN.password);
      await a.getByRole("button", { name: "Sign in" }).click();
      await a.waitForURL(/\/admin$/, { waitUntil: "commit" });
      const cookie = (await actx.cookies()).find((c) => c.name === "sf_session");
      expect(cookie && cookie.httpOnly && cookie.sameSite === "Lax", "session cookie flags");
    });
    await step("ADMIN", "2. review merchant applications", async () => {
      await a.goto(BASE + "/admin/merchants?status=pending");
      await a.getByRole("link", { name: `Harbour Test Co ${unique}` }).click();
      expect((await a.locator("main").innerText()).includes("127.0.0.1"), "website shown");
    });
    await step("ADMIN", "3. approve the merchant; it becomes searchable", async () => {
      await a.getByRole("button", { name: "Approve", exact: true }).click();
      await a.locator(".badge", { hasText: /^approved$/i }).first().waitFor();
      const r = await a.request.get(`${BASE}/api/v1/search?q=waxed+field+jacket&country=GB`);
      const body = await r.json();
      expect(body.results.some((x) => x.name === `Harbour Test Co ${unique}`), "approved merchant not in search");
      expect(body.results[0].products[0].priceMinor === 11900, "updated price not reflected");
    });
    await step("ADMIN", "3b. reject flow requires a reason", async () => {
      const pend = (await db.query("SELECT id FROM merchants WHERE slug='pending-boutique-demo'")).rows[0].id;
      const r = await a.request.patch(`${BASE}/api/admin/merchants/${pend}`, { data: { status: "rejected" } });
      expect(r.status() === 400, "rejection without reason accepted");
    });
    await step("ADMIN", "4. manage listings (hide, then restore)", async () => {
      await a.goto(BASE + "/admin/products?q=Breton");
      await a.getByRole("button", { name: "Hide" }).first().click();
      await a.waitForSelector("text=Hidden");
      let body = await (await a.request.get(`${BASE}/api/v1/search?q=breton+stripe+top&country=GB`)).json();
      expect(body.total === 0, "hidden product still searchable");
      await a.reload();
      await a.getByRole("button", { name: "Restore" }).first().click();
      await a.waitForSelector("text=Restored");
    });
    await step("ADMIN", "5. monitor synchronisation", async () => {
      await a.goto(BASE + "/admin/sync");
      const t = await a.locator("main").innerText();
      expect(t.includes(`Harbour Test Co ${unique}`) && t.includes("succeeded"), "sync runs not shown");
    });
    await step("ADMIN", "6. review platform analytics and audit log", async () => {
      await a.goto(BASE + "/admin");
      const t = await a.locator("main").innerText();
      expect(t.includes("Top searches") && t.includes("black trousers"), "search analytics");
      expect(t.includes("Searches with no results") && t.includes("nike trainers size 9"), "zero-result analytics");
      await a.goto(BASE + "/admin/audit");
      expect((await a.locator("main").innerText()).includes("merchant.approved"), "audit trail");
    });
    await actx.close();

    // =========================================================== MOBILE
    const phone = await browser.newContext({ ...devices["iPhone 13"] });
    const p = await phone.newPage(); current = p;
    p.on("pageerror", (e) => consoleErrors.push(e.message));
    await step("MOBILE", "1. open the PWA on an iPhone viewport", async () => {
      await p.goto(BASE + "/");
      expect(await p.getByRole("navigation", { name: "Main" }).isVisible(), "bottom navigation");
    });
    await step("MOBILE", "2. search and navigate", async () => {
      await p.getByRole("combobox").fill("hoodie");
      await p.getByRole("button", { name: "Search", exact: true }).click();
      await p.waitForSelector("article");
      await p.getByRole("button", { name: /Filters/ }).click();
      expect(await p.getByRole("dialog", { name: "Filters" }).isVisible(), "filter sheet");
      await p.getByRole("button", { name: "Done" }).click();
      await p.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Snap" }).click();
      await p.waitForURL(/\/snap/, { waitUntil: "commit" });
    });
    await step("MOBILE", "3. installability: manifest, icons, service worker, offline page", async () => {
      const man = await (await p.request.get(BASE + "/manifest.webmanifest")).json();
      expect(man.display === "standalone" && man.icons.some((i) => i.sizes === "512x512") && man.icons.some((i) => i.purpose === "maskable"), "manifest");
      for (const i of man.icons) expect((await p.request.get(BASE + i.src)).ok(), `icon ${i.src}`);
      expect((await p.request.get(BASE + "/offline.html")).ok(), "offline page");
      const desktop = await browser.newContext();
      const dp = await desktop.newPage();
      await dp.goto(BASE + "/");
      const sw = await dp.evaluate(async () => { const r = await navigator.serviceWorker.ready; return !!r.active; });
      expect(sw, "service worker not active");
      await desktop.setOffline(true);
      await dp.goto(BASE + "/search?q=offline-test").catch(() => {});
      expect((await dp.content()).includes("You're offline"), "offline fallback not served");
      await desktop.close();
    });
    await step("MOBILE", "4. layout at 320 / 390 / 768 / 1024 / 1440 px has no horizontal overflow", async () => {
      for (const w of [320, 390, 768, 1024, 1440]) {
        const c = await browser.newContext({ viewport: { width: w, height: 800 } });
        const pg = await c.newPage();
        for (const path of ["/", "/search?q=jacket", "/shop/northlane-outfitters-demo", "/merchant/register", "/merchants"]) {
          await pg.goto(BASE + path);
          const over = await pg.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
          expect(over <= 0, `${path} overflows by ${over}px at ${w}px`);
        }
        await c.close();
      }
    });
    await phone.close();
    await step("GENERAL", "no uncaught page errors during the run", async () => expect(consoleErrors.length === 0, consoleErrors.join(" | ")));
  } catch { /* recorded */ } finally {
    await browser.close(); await db.end(); fixture.close();
    console.log(results.join("\n"));
    console.log(failures ? `\n${failures} step(s) failed` : `\nAll ${results.length} acceptance steps passed`);
    process.exit(failures ? 1 : 0);
  }
})();
