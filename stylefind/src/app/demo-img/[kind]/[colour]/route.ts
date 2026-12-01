/* Generated placeholder garment illustrations for DEMO products. Watermarked so they can't pass as real photos. */
const COLOURS: Record<string, string> = {
  black: "#1d1c1f", white: "#f3f1ec", grey: "#8c8a90", gray: "#8c8a90", navy: "#1f2a4a", blue: "#3b6fb6", red: "#b8322a", green: "#3f6b45", yellow: "#e3b52b",
  orange: "#d9692b", pink: "#e59bb3", purple: "#6d4c9b", brown: "#7a5236", beige: "#d8c6a5", default: "#b9b2a6",
};
const SHAPES: Record<string, string> = {
  top: "M70 60l40-20h40l40 20 30 50-35 20-15-25v135H90V105l-15 25-35-20z",
  trousers: "M85 40h90l15 220h-55l-5-150-5 150H70z",
  coat: "M75 45l40-15h30l40 15 25 60v155h-70V90l-5 30-5-30v170H50V105z",
  dress: "M105 35h50l10 50 45 175H50l45-175z",
  shoe: "M40 190c0-30 20-40 40-45l40-40c20 0 25 20 45 30s45 15 55 30 5 40-10 45H55c-10 0-15-10-15-20z",
  bag: "M60 110h140l-12 140H72zM100 110v-25a30 30 0 0160 0v25",
  hat: "M60 170c0-60 30-95 70-95s70 35 70 95zm-30 0h200v18H30z",
  accessory: "M130 60a70 70 0 110 140 70 70 0 010-140z",
};
function shapeFor(kind: string) {
  if (/trouser|pant|jean|legging|jogger|sweatpant|short/.test(kind)) return SHAPES.trousers;
  if (/coat|jacket|parka|blazer|suit/.test(kind)) return SHAPES.coat;
  if (/dress|skirt/.test(kind)) return SHAPES.dress;
  if (/shoe|boot|trainer|sneaker|sandal/.test(kind)) return SHAPES.shoe;
  if (/bag|tote/.test(kind)) return SHAPES.bag;
  if (/hat|beanie|cap/.test(kind)) return SHAPES.hat;
  if (/tie|glove|scarf|belt|watch/.test(kind)) return SHAPES.accessory;
  return SHAPES.top;
}
export async function GET(_req: Request, { params }: { params: Promise<{ kind: string; colour: string }> }) {
  const { kind, colour } = await params;
  const c = decodeURIComponent(colour.replace(/\.svg$/, "")).toLowerCase();
  const fill = COLOURS[c] ?? COLOURS.default;
  const light = ["white", "beige", "yellow", "default"].includes(c) || !COLOURS[c];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 325"><rect width="260" height="325" fill="#ece7df"/><g transform="translate(0 20)"><path d="${shapeFor(kind.toLowerCase())}" fill="${fill}" stroke="${light ? "#9c958a" : "none"}" stroke-width="2"/></g><text x="130" y="312" text-anchor="middle" font-family="Helvetica,Arial,sans-serif" font-size="13" font-weight="700" letter-spacing="4" fill="#9c958a">DEMO IMAGE</text></svg>`;
  return new Response(svg, { headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=86400, immutable" } });
}
