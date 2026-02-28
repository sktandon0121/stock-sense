const fetch = require("node-fetch");

const BASE_URL = "https://query1.finance.yahoo.com/v8/finance/chart";
const QUOTE_URL = "https://query1.finance.yahoo.com/v7/finance/quote";

const headers = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  Accept: "application/json",
  "Accept-Language": "en-US,en;q=0.9",
  "Accept-Encoding": "gzip, deflate",
  Connection: "keep-alive",
  DNT: "1",
  Referer: "https://finance.yahoo.com/",
};

/**
 * Fetch OHLCV historical data for a symbol
 * @param {string} symbol - e.g. RELIANCE.NS, TCS.NS, AAPL
 * @param {string} range   - 1d, 5d, 1mo, 3mo, 6mo, 1y, 2y, 5y
 * @param {string} interval - 1m, 5m, 15m, 1h, 1d, 1wk, 1mo
 */
async function fetchHistory(symbol, range = "1y", interval = "1d") {
  const url = `${BASE_URL}/${encodeURIComponent(symbol)}?range=${range}&interval=${interval}&includePrePost=false`;

  const res = await fetch(url, { headers, timeout: 10000 });
  if (!res.ok)
    throw new Error(`Yahoo Finance returned ${res.status} for ${symbol}`);

  const json = await res.json();
  const result = json?.chart?.result?.[0];
  if (!result) {
    const err = json?.chart?.error;
    throw new Error(err?.description || `No data found for symbol: ${symbol}`);
  }

  const timestamps = result.timestamp || [];
  const q = result.indicators?.quote?.[0] || {};
  const meta = result.meta || {};

  // Clean nulls from arrays
  const closes = (q.close || []).map((v) => v ?? null);
  const opens = (q.open || []).map((v) => v ?? null);
  const highs = (q.high || []).map((v) => v ?? null);
  const lows = (q.low || []).map((v) => v ?? null);
  const volumes = (q.volume || []).map((v) => v ?? 0);

  return {
    symbol,
    meta: {
      currency: meta.currency || "INR",
      shortName: meta.shortName || symbol,
      longName: meta.longName || meta.shortName || symbol,
      exchangeName: meta.exchangeName || "",
      regularMarketPrice: meta.regularMarketPrice,
      previousClose: meta.previousClose || meta.chartPreviousClose,
      regularMarketVolume: meta.regularMarketVolume,
      fiftyTwoWeekHigh: meta.fiftyTwoWeekHigh,
      fiftyTwoWeekLow: meta.fiftyTwoWeekLow,
      marketCap: meta.marketCap,
      regularMarketDayHigh: meta.regularMarketDayHigh,
      regularMarketDayLow: meta.regularMarketDayLow,
    },
    timestamps,
    closes,
    opens,
    highs,
    lows,
    volumes,
  };
}

/**
 * Fetch live quote for multiple symbols
 * @param {string[]} symbols
 */
async function fetchQuotes(symbols) {
  const url = `${QUOTE_URL}?symbols=${symbols.map(encodeURIComponent).join(",")}&fields=regularMarketPrice,regularMarketChange,regularMarketChangePercent,previousClose,shortName,longName,currency,regularMarketVolume`;

  let lastError;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, { headers, timeout: 10000 });
      if (res.status === 429) {
        // Rate limited - wait and retry
        if (attempt < 1) {
          await new Promise((r) => setTimeout(r, 2000 + Math.random() * 1000));
          continue;
        }
      }
      if (!res.ok) {
        throw new Error(`Yahoo Finance quote fetch failed: ${res.status}`);
      }
      const json = await res.json();
      return json?.quoteResponse?.result || [];
    } catch (err) {
      lastError = err;
      if (attempt < 1) {
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
  }
  // Return empty array on failure instead of throwing
  console.error("Quote fetch failed after retries:", lastError?.message);
  return [];
}

/**
 * Search for symbols
 * @param {string} query
 */
async function searchSymbols(query) {
  const url = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(query)}&quotesCount=12&newsCount=0&enableFuzzyQuery=true&quotesQueryId=tss_match_phrase_query`;

  const res = await fetch(url, { headers, timeout: 8000 });
  if (!res.ok) throw new Error(`Search failed: ${res.status}`);

  const json = await res.json();
  const quotes = json?.finance?.result?.[0]?.quotes || [];

  return quotes
    .filter((q) => q.quoteType === "EQUITY" || q.quoteType === "ETF")
    .map((q) => ({
      symbol: q.symbol,
      shortName: q.shortname || q.longname || q.symbol,
      longName: q.longname || q.shortname || q.symbol,
      exchange: q.exchange || "",
      quoteType: q.quoteType,
    }));
}

module.exports = { fetchHistory, fetchQuotes, searchSymbols };
