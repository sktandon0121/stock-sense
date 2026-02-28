# 📈 StockSense – Node.js/Express Stock Analyzer PWA

A full-stack Progressive Web App with a **Node.js + Express backend** and a sleek frontend PWA.

---

## 📁 Project Structure

```
stocksense/
├── server.js              ← Express app entry point
├── package.json           ← Dependencies
├── .env.example           ← Copy to .env
├── routes/
│   ├── stocks.js          ← GET /api/stocks/:symbol, /api/stocks/quotes/batch
│   └── search.js          ← GET /api/search?q=...
├── utils/
│   ├── yahoo.js           ← Yahoo Finance API fetcher (free, no key needed)
│   └── analysis.js        ← RSI, MACD, EMA, SMA, Bollinger, Stochastic, ATR
└── public/
    ├── index.html         ← Frontend PWA (talks to Express API)
    ├── sw.js              ← Service Worker
    └── manifest.json      ← PWA manifest
```

---

## 🚀 Getting Started

### 1. Install dependencies
```bash
npm install
```

### 2. Set up environment
```bash
cp .env.example .env
```

### 3. Start the server
```bash
# Production
npm start

# Development (auto-reload with nodemon)
npm run dev
```

### 4. Open in browser
```
http://localhost:3000
```

---

## 🌐 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Server health check |
| GET | `/api/stocks/:symbol` | Full analysis + chart data |
| GET | `/api/stocks/:symbol?range=1y` | With date range (1mo/3mo/6mo/1y/2y/5y) |
| GET | `/api/stocks/quotes/batch?symbols=TCS.NS,AAPL` | Live quotes for multiple symbols |
| GET | `/api/search?q=reliance` | Search/autocomplete symbols |

### Example API Responses

**GET /api/stocks/RELIANCE.NS**
```json
{
  "symbol": "RELIANCE.NS",
  "meta": {
    "longName": "Reliance Industries Limited",
    "price": 2850.45,
    "change": 23.10,
    "changePct": 0.82,
    "currency": "INR"
  },
  "analysis": {
    "signal": "BUY",
    "score": 55,
    "confidence": 78,
    "targetPrice": 2950.00,
    "stopLoss": 2780.00,
    "indicators": {
      "rsi": 48.23,
      "macd": 12.45,
      "sma20": 2820.10,
      "sma50": 2780.50
    },
    "reasons": [
      { "text": "Price above SMA20 & SMA50 — confirmed uptrend", "type": "buy" }
    ]
  },
  "chart": {
    "timestamps": [...],
    "closes": [...],
    "sma20": [...],
    "bbUpper": [...]
  }
}
```

---

## 📊 Technical Indicators

| Indicator | Logic |
|-----------|-------|
| RSI (14) | < 30 Buy, > 70 Sell |
| MACD | Bullish/bearish crossover |
| SMA 20, 50, 200 | Golden cross / Death cross |
| EMA 9, 21 | Short-term momentum |
| Bollinger Bands | Mean reversion signals |
| Stochastic (14,3) | Oversold/overbought zones |
| ATR (14) | Target & stop-loss calculation |
| Volume | Confirms price moves |

---

## 📱 Supported Stock Formats

| Market | Format | Example |
|--------|--------|---------|
| NSE India | SYMBOL.NS | RELIANCE.NS |
| BSE India | SYMBOL.BO | RELIANCE.BO |
| US Stocks | SYMBOL | AAPL, TSLA |
| Crypto | SYMBOL-USD | BTC-USD, ETH-USD |

---

## ⚙️ Configuration (.env)

```env
PORT=3000
NODE_ENV=development
```

---

## 🆓 Free APIs Used

- **Yahoo Finance** — No API key required
- **Google Fonts** — Typography
- **Chart.js** — Charts via CDN

---

## ⚠️ Disclaimer

StockSense is for educational and informational purposes only. Not financial advice. Always consult a SEBI-registered investment advisor before making investment decisions.
