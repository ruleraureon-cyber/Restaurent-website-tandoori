/* Renders PNG app icons from the SVG mark using the pre-installed Chromium (Playwright). */
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const svg = fs.readFileSync(path.join(__dirname, "../public/icons/icon.svg"), "utf8");
const out = path.join(__dirname, "../public/icons");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  const render = async (file, size, pad, bg) => {
    await p.setViewportSize({ width: size, height: size });
    const inner = svg.replace('rx="9"', bg ? 'rx="0"' : 'rx="9"');
    await p.setContent(`<html><body style="margin:0;background:${bg ?? "transparent"};display:grid;place-items:center;width:${size}px;height:${size}px">
      <div style="width:${size - pad * 2}px;height:${size - pad * 2}px">${inner.replace("<svg ", '<svg width="100%" height="100%" ')}</div></body></html>`);
    await p.screenshot({ path: path.join(out, file), omitBackground: !bg });
  };
  await render("icon-192.png", 192, 0);
  await render("icon-512.png", 512, 0);
  await render("maskable-512.png", 512, 64, "#111012");
  await render("apple-touch-icon.png", 180, 0, "#111012");
  await render("favicon-32.png", 32, 0);
  await b.close();
  console.log("icons written");
})();
