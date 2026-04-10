// api/market.js — Vercel Serverless Function (Node.js)
// Proxies Polygon.io requests so your API key never reaches the browser.
//
// SETUP IN VERCEL:
//   Settings → Environment Variables → add POLYGON_API_KEY = your_key

const ALLOWED_PREFIXES = [
  "/v2/snapshot/locale/us/markets/stocks",
  "/v2/snapshot/locale/global/markets/crypto",
  "/v2/aggs/ticker/",
  "/v3/reference/tickers",
  "/v2/last/trade/",
  "/v1/open-close/",
];

module.exports = async function handler(req, res) {
  // CORS headers
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });

  const { path, ...rest } = req.query;

  if (!path) return res.status(400).json({ error: "Missing 'path' query parameter" });

  // Only allow safe Polygon endpoints
  const isAllowed = ALLOWED_PREFIXES.some((prefix) => path.startsWith(prefix));
  if (!isAllowed) return res.status(403).json({ error: "Endpoint not permitted" });

  const apiKey = process.env.POLYGON_API_KEY;
  if (!apiKey) return res.status(500).json({ error: "POLYGON_API_KEY not set in Vercel environment variables" });

  // Build Polygon URL with key injected server-side
  const params = new URLSearchParams({ ...rest, apiKey });
  const polygonUrl = `https://api.polygon.io${path}?${params.toString()}`;

  try {
    const upstream = await fetch(polygonUrl);
    const data = await upstream.json();

    res.setHeader("Cache-Control", "s-maxage=10, stale-while-revalidate=30");
    return res.status(upstream.status).json(data);
  } catch (err) {
    return res.status(502).json({ error: "Upstream request failed", detail: err.message });
  }
};
