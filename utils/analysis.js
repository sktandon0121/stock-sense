// ─── Technical Analysis Engine ───────────────────────────────────────

function calcSMA(data, period) {
  return data.map((_, i) => {
    if (i < period - 1) return null;
    const slice = data.slice(i - period + 1, i + 1);
    return slice.reduce((a, b) => a + b, 0) / period;
  });
}

function calcEMA(data, period) {
  const k = 2 / (period + 1);
  const result = [];
  let ema = null;
  for (let i = 0; i < data.length; i++) {
    if (ema === null) {
      if (i < period - 1) {
        result.push(null);
        continue;
      }
      ema = data.slice(0, period).reduce((a, b) => a + b, 0) / period;
    } else {
      ema = data[i] * k + ema * (1 - k);
    }
    result.push(parseFloat(ema.toFixed(4)));
  }
  return result;
}

function calcRSI(data, period = 14) {
  const changes = data.slice(1).map((v, i) => v - data[i]);
  const result = new Array(period).fill(null);
  let avgGain = 0,
    avgLoss = 0;

  for (let i = 0; i < period; i++) {
    const c = changes[i];
    if (c > 0) avgGain += c;
    else avgLoss -= c;
  }
  avgGain /= period;
  avgLoss /= period;
  result.push(
    parseFloat((100 - 100 / (1 + avgGain / (avgLoss || 0.0001))).toFixed(2)),
  );

  for (let i = period; i < changes.length; i++) {
    const c = changes[i];
    avgGain = (avgGain * (period - 1) + (c > 0 ? c : 0)) / period;
    avgLoss = (avgLoss * (period - 1) + (c < 0 ? -c : 0)) / period;
    result.push(
      parseFloat((100 - 100 / (1 + avgGain / (avgLoss || 0.0001))).toFixed(2)),
    );
  }
  return result;
}

function calcMACD(data) {
  const ema12 = calcEMA(data, 12);
  const ema26 = calcEMA(data, 26);
  const macdLine = ema12.map((v, i) =>
    v !== null && ema26[i] !== null
      ? parseFloat((v - ema26[i]).toFixed(4))
      : null,
  );
  const validMacd = macdLine.filter((v) => v !== null);
  const signalRaw = calcEMA(validMacd, 9);
  const offset = macdLine.length - validMacd.length;
  const signal = new Array(offset).fill(null).concat(signalRaw);
  const histogram = macdLine.map((v, i) =>
    v !== null && signal[i] !== null
      ? parseFloat((v - signal[i]).toFixed(4))
      : null,
  );
  return { macdLine, signal, histogram };
}

function calcBollingerBands(data, period = 20, multiplier = 2) {
  const sma = calcSMA(data, period);
  const upper = [],
    lower = [];
  for (let i = 0; i < data.length; i++) {
    if (sma[i] === null) {
      upper.push(null);
      lower.push(null);
      continue;
    }
    const slice = data.slice(i - period + 1, i + 1);
    const std = Math.sqrt(
      slice.reduce((s, v) => s + (v - sma[i]) ** 2, 0) / period,
    );
    upper.push(parseFloat((sma[i] + multiplier * std).toFixed(4)));
    lower.push(parseFloat((sma[i] - multiplier * std).toFixed(4)));
  }
  return { upper, lower, middle: sma };
}

function calcATR(highs, lows, closes, period = 14) {
  const tr = highs.map((h, i) => {
    if (i === 0) return h - lows[i];
    return Math.max(
      h - lows[i],
      Math.abs(h - closes[i - 1]),
      Math.abs(lows[i] - closes[i - 1]),
    );
  });
  const atr = calcSMA(tr, period);
  return atr;
}

function calcStochastic(highs, lows, closes, kPeriod = 14, dPeriod = 3) {
  const k = closes.map((c, i) => {
    if (i < kPeriod - 1) return null;
    const highSlice = highs.slice(i - kPeriod + 1, i + 1);
    const lowSlice = lows.slice(i - kPeriod + 1, i + 1);
    const hh = Math.max(...highSlice);
    const ll = Math.min(...lowSlice);
    return hh === ll
      ? 50
      : parseFloat((((c - ll) / (hh - ll)) * 100).toFixed(2));
  });
  const d = calcSMA(
    k.filter((v) => v !== null),
    dPeriod,
  );
  return { k, d };
}

/**
 * Full signal generation with scoring
 */
function generateSignal(closes, highs, lows, volumes) {
  if (!closes || closes.length < 50) {
    return {
      signal: "HOLD",
      confidence: 50,
      score: 0,
      reasons: ["Insufficient data for analysis"],
    };
  }

  const last = closes[closes.length - 1];
  const prev = closes[closes.length - 2];

  // Compute all indicators
  const rsiArr = calcRSI(closes);
  const { macdLine, signal: macdSig, histogram } = calcMACD(closes);
  const sma20 = calcSMA(closes, 20);
  const sma50 = calcSMA(closes, 50);
  const sma200 = calcSMA(closes, 200);
  const ema9 = calcEMA(closes, 9);
  const ema21 = calcEMA(closes, 21);
  const bb = calcBollingerBands(closes);
  const atr = calcATR(highs, lows, closes);
  const stoch = calcStochastic(highs, lows, closes);

  const rsi = rsiArr[rsiArr.length - 1];
  const macd = macdLine[macdLine.length - 1];
  const macdSignal = macdSig[macdSig.length - 1];
  const hist = histogram[histogram.length - 1];
  const prevHist = histogram[histogram.length - 2];
  const s20 = sma20[sma20.length - 1];
  const s50 = sma50[sma50.length - 1];
  const s200 = sma200[sma200.length - 1];
  const e9 = ema9[ema9.length - 1];
  const e21 = ema21[ema21.length - 1];
  const bbU = bb.upper[bb.upper.length - 1];
  const bbL = bb.lower[bb.lower.length - 1];
  const bbM = bb.middle[bb.middle.length - 1];
  const atrVal = atr[atr.length - 1];
  const stochK = stoch.k[stoch.k.length - 1];

  let score = 0;
  const reasons = [];

  // ── RSI ──────────────────────────────────────
  if (rsi < 30) {
    score += 25;
    reasons.push({
      text: `RSI Oversold at ${rsi} — strong buy territory`,
      type: "buy",
    });
  } else if (rsi < 40) {
    score += 10;
    reasons.push({
      text: `RSI weak at ${rsi} — approaching oversold`,
      type: "buy",
    });
  } else if (rsi > 70) {
    score -= 25;
    reasons.push({
      text: `RSI Overbought at ${rsi} — caution, potential reversal`,
      type: "sell",
    });
  } else if (rsi > 60) {
    score += 10;
    reasons.push({
      text: `RSI strong at ${rsi} — bullish momentum`,
      type: "buy",
    });
  } else {
    reasons.push({ text: `RSI neutral at ${rsi}`, type: "neutral" });
  }

  // ── MACD ─────────────────────────────────────
  if (macd !== null && macdSignal !== null) {
    if (macd > macdSignal && hist > 0 && prevHist !== null && prevHist <= 0) {
      score += 30;
      reasons.push({
        text: "MACD bullish crossover detected — strong buy signal",
        type: "buy",
      });
    } else if (macd > macdSignal && hist > 0) {
      score += 15;
      reasons.push({
        text: `MACD above signal line — bullish trend`,
        type: "buy",
      });
    } else if (
      macd < macdSignal &&
      hist < 0 &&
      prevHist !== null &&
      prevHist >= 0
    ) {
      score -= 30;
      reasons.push({
        text: "MACD bearish crossover — sell signal triggered",
        type: "sell",
      });
    } else if (macd < macdSignal) {
      score -= 15;
      reasons.push({
        text: "MACD below signal — bearish pressure",
        type: "sell",
      });
    }
  }

  // ── Moving Averages ───────────────────────────
  if (s20 && s50) {
    if (last > s20 && last > s50) {
      score += 15;
      reasons.push({
        text: "Price above SMA20 & SMA50 — confirmed uptrend",
        type: "buy",
      });
    } else if (last < s20 && last < s50) {
      score -= 15;
      reasons.push({
        text: "Price below SMA20 & SMA50 — confirmed downtrend",
        type: "sell",
      });
    }
    if (s20 > s50) {
      score += 10;
      reasons.push({
        text: "SMA20 crossed above SMA50 — Golden Cross signal",
        type: "buy",
      });
    } else {
      score -= 10;
      reasons.push({
        text: "SMA20 below SMA50 — Death Cross territory",
        type: "sell",
      });
    }
  }

  // ── 200 SMA (trend filter) ────────────────────
  if (s200) {
    if (last > s200) {
      score += 10;
      reasons.push({
        text: "Price above 200 SMA — long-term bull market",
        type: "buy",
      });
    } else {
      score -= 10;
      reasons.push({
        text: "Price below 200 SMA — long-term bear market",
        type: "sell",
      });
    }
  }

  // ── EMA crossover ─────────────────────────────
  if (e9 && e21) {
    if (e9 > e21) {
      score += 8;
      reasons.push({
        text: "EMA9 above EMA21 — short-term bullish",
        type: "buy",
      });
    } else {
      score -= 8;
      reasons.push({
        text: "EMA9 below EMA21 — short-term bearish",
        type: "sell",
      });
    }
  }

  // ── Bollinger Bands ───────────────────────────
  if (bbL && bbU) {
    if (last <= bbL) {
      score += 20;
      reasons.push({
        text: "Price at lower Bollinger Band — mean reversion buy opportunity",
        type: "buy",
      });
    } else if (last >= bbU) {
      score -= 20;
      reasons.push({
        text: "Price at upper Bollinger Band — overbought, pullback risk",
        type: "sell",
      });
    } else if (last > bbM) {
      score += 5;
      reasons.push({
        text: "Price above BB midline — mild bullish bias",
        type: "buy",
      });
    }
  }

  // ── Stochastic ────────────────────────────────
  if (stochK !== null) {
    if (stochK < 20) {
      score += 10;
      reasons.push({
        text: `Stochastic oversold at ${stochK.toFixed(1)} — buy signal`,
        type: "buy",
      });
    } else if (stochK > 80) {
      score -= 10;
      reasons.push({
        text: `Stochastic overbought at ${stochK.toFixed(1)} — sell signal`,
        type: "sell",
      });
    }
  }

  // ── Volume ────────────────────────────────────
  if (volumes && volumes.length > 10) {
    const avgVol = volumes.slice(-10).reduce((a, b) => a + b, 0) / 10;
    const lastVol = volumes[volumes.length - 1];
    if (lastVol > avgVol * 1.5 && last > prev) {
      score += 10;
      reasons.push({
        text: "High volume on up day — strong buying pressure confirmed",
        type: "buy",
      });
    } else if (lastVol > avgVol * 1.5 && last < prev) {
      score -= 10;
      reasons.push({
        text: "High volume on down day — strong selling pressure",
        type: "sell",
      });
    }
  }

  // ── Support / Resistance ──────────────────────
  const recent52High = Math.max(...closes.slice(-52));
  const recent52Low = Math.min(...closes.slice(-52));
  if (last <= recent52Low * 1.03) {
    score += 10;
    reasons.push({
      text: "Price near 52-week low — potential support zone",
      type: "buy",
    });
  } else if (last >= recent52High * 0.97) {
    score -= 10;
    reasons.push({
      text: "Price near 52-week high — potential resistance zone",
      type: "sell",
    });
  }

  // ── Final signal ─────────────────────────────
  const confidence = Math.min(95, Math.max(20, Math.abs(score)));
  const signal = score >= 30 ? "BUY" : score <= -30 ? "SELL" : "HOLD";

  // Target price & stop loss using ATR
  const atrMult = 2;
  const targetPrice =
    signal === "BUY"
      ? parseFloat((last + atrMult * (atrVal || last * 0.03)).toFixed(2))
      : parseFloat((last - atrMult * (atrVal || last * 0.03)).toFixed(2));
  const stopLoss =
    signal === "BUY"
      ? parseFloat((last - 1.5 * (atrVal || last * 0.02)).toFixed(2))
      : parseFloat((last + 1.5 * (atrVal || last * 0.02)).toFixed(2));

  return {
    signal,
    score,
    confidence,
    reasons,
    targetPrice,
    stopLoss,
    riskReward: atrVal ? parseFloat((atrMult / 1.5).toFixed(2)) : null,
    indicators: {
      rsi: rsi ? parseFloat(rsi.toFixed(2)) : null,
      macd: macd ? parseFloat(macd.toFixed(4)) : null,
      macdSignal: macdSignal ? parseFloat(macdSignal.toFixed(4)) : null,
      macdHistogram: hist ? parseFloat(hist.toFixed(4)) : null,
      sma20: s20 ? parseFloat(s20.toFixed(2)) : null,
      sma50: s50 ? parseFloat(s50.toFixed(2)) : null,
      sma200: s200 ? parseFloat(s200.toFixed(2)) : null,
      ema9: e9 ? parseFloat(e9.toFixed(2)) : null,
      ema21: e21 ? parseFloat(e21.toFixed(2)) : null,
      bbUpper: bbU ? parseFloat(bbU.toFixed(2)) : null,
      bbMiddle: bbM ? parseFloat(bbM.toFixed(2)) : null,
      bbLower: bbL ? parseFloat(bbL.toFixed(2)) : null,
      stochK: stochK ? parseFloat(stochK.toFixed(2)) : null,
      atr: atrVal ? parseFloat(atrVal.toFixed(2)) : null,
    },
    // Return last 90 data points for chart
    chartData: {
      sma20: sma20.slice(-90),
      sma50: sma50.slice(-90),
      ema9: ema9.slice(-90),
      bbUpper: bb.upper.slice(-90),
      bbLower: bb.lower.slice(-90),
    },
  };
}

module.exports = {
  generateSignal,
  calcSMA,
  calcEMA,
  calcRSI,
  calcMACD,
  calcBollingerBands,
};
