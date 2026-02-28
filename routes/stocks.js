const express = require("express");
const router = express.Router();
const { fetchHistory, fetchQuotes } = require("../utils/yahoo");
const { generateSignal } = require("../utils/analysis");

// ─── Simple in-memory cache (5 min TTL) ──────────────────────────────
const cache = new Map();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

function getCache(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.time > CACHE_TTL) {
    cache.delete(key);
    return null;
  }
  return entry.data;
}

function setCache(key, data) {
  cache.set(key, { data, time: Date.now() });
}

// ─── GET /api/stocks/:symbol ──────────────────────────────────────────
// Full analysis: history + indicators + signal
router.get("/:symbol", async (req, res) => {
  const symbol = req.params.symbol.toUpperCase();
  const range = req.query.range || "1y";
  const interval = req.query.interval || "1d";
  const cacheKey = `${symbol}:${range}:${interval}`;

  try {
    // Check cache
    const cached = getCache(cacheKey);
    if (cached) {
      return res.json({ ...cached, cached: true });
    }

    // Fetch from Yahoo
    const data = await fetchHistory(symbol, range, interval);

    // Clean data: remove null entries (keep aligned arrays)
    const valid = data.timestamps
      .map((t, i) => ({
        t,
        c: data.closes[i],
        o: data.opens[i],
        h: data.highs[i],
        l: data.lows[i],
        v: data.volumes[i],
      }))
      .filter((d) => d.c !== null && d.h !== null && d.l !== null);

    const timestamps = valid.map((d) => d.t);
    const closes = valid.map((d) => d.c);
    const opens = valid.map((d) => d.o);
    const highs = valid.map((d) => d.h);
    const lows = valid.map((d) => d.l);
    const volumes = valid.map((d) => d.v);

    // Run analysis
    const analysis = generateSignal(closes, highs, lows, volumes);

    const price =
      data.meta.regularMarketPrice || closes[closes.length - 1] || 0;
    const prevClose =
      data.meta.previousClose || closes[closes.length - 2] || price;
    const change = (price || 0) - (prevClose || 0);
    const changePct =
      prevClose && prevClose !== 0 ? (change / prevClose) * 100 : 0;

    const response = {
      symbol,
      meta: {
        ...data.meta,
        price: price ? parseFloat(parseFloat(price).toFixed(2)) : 0,
        change: change ? parseFloat(parseFloat(change).toFixed(2)) : 0,
        changePct: changePct ? parseFloat(parseFloat(changePct).toFixed(2)) : 0,
        isPositive: change >= 0,
      },
      analysis,
      chart: {
        timestamps: timestamps.slice(-180),
        closes: closes.slice(-180),
        opens: opens.slice(-180),
        highs: highs.slice(-180),
        lows: lows.slice(-180),
        volumes: volumes.slice(-180),
        ...analysis.chartData,
      },
      cached: false,
      fetchedAt: new Date().toISOString(),
    };

    setCache(cacheKey, response);
    res.json(response);
  } catch (err) {
    console.error(`[stocks/${symbol}] Error:`, err.message);
    res.status(500).json({ error: err.message, symbol });
  }
});

// ─── GET /api/stocks/quotes/batch?symbols=TCS.NS,RELIANCE.NS ──────────
// Live quote for multiple symbols (for dashboard)
router.get("/quotes/batch", async (req, res) => {
  const symbols = (req.query.symbols || "")
    .split(",")
    .filter(Boolean)
    .slice(0, 20);
  if (symbols.length === 0)
    return res.status(400).json({ error: "Provide ?symbols=SYM1,SYM2" });

  try {
    const cacheKey = `batch:${symbols.sort().join(",")}`;
    const cached = getCache(cacheKey);
    if (cached) return res.json({ quotes: cached, cached: true });

    const quotes = await fetchQuotes(symbols).catch((err) => {
      console.error("[quotes/batch] API Error:", err.message);
      // Return empty array on API failure instead of throwing
      return [];
    });
    setCache(cacheKey, quotes);
    res.json({ quotes, cached: false, fetchedAt: new Date().toISOString() });
  } catch (err) {
    console.error("[quotes/batch] Error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
