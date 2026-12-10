const { json, preflight, requireAuth } = require("./_helpers");
const { getFirestore } = require("./_firebase");
const { readFeedingHistory } = require("../../lib/feeding-history");
const { importTrialHistory } = require("../../lib/trial-history-data");

exports.historyHandler = period => async event => {
  if (event.httpMethod === "OPTIONS") return preflight();
  const auth = requireAuth(event);
  if (auth.error) return auth.error;
  const db = getFirestore();
  if (!db) return json(500, { error: "Database unavailable" });
  try {
    await importTrialHistory(db);
    const { date, fallback, range } = event.queryStringParameters ?? {};
    const rows = await readFeedingHistory(db, period, date, process.env.TZ || "Asia/Manila", fallback === 'latest', range);
    return rows ? json(200, rows) : json(400, { error: "Invalid history date" });
  } catch (err) {
    console.warn("[Firebase] Error fetching feeding history:", err.message);
    return json(500, { error: "Database error" });
  }
};
