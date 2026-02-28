const express = require("express");
const router = express.Router();
const { searchSymbols } = require("../utils/yahoo");

// ─── GET /api/search?q=reliance ──────────────────────────────────────
router.get("/", async (req, res) => {
  const q = (req.query.q || "").trim();
  if (!q || q.length < 1) {
    return res.status(400).json({ error: "Provide ?q=searchterm" });
  }

  try {
    const results = await searchSymbols(q);
    res.json({ results, query: q });
  } catch (err) {
    console.error("[search] Error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
