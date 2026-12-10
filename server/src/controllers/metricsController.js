import Metrics from "../models/Metrics.js";
import Server from "../models/Server.js";

const newestFirst = { recordedAt: -1, _id: -1 };

export async function requireMetricsServer(req, res, next) {
  if (!await Server.exists({ _id: req.params.id })) {
    return res.status(404).json({ success: false, message: "Server not found." });
  }
  next();
}

export async function latestMetrics(req, res) {
  const data = await Metrics.findOne({ server: req.params.id }).sort(newestFirst).lean();
  res.json({ success: true, message: "Latest metrics retrieved.", data });
}

function parseCursor(cursor) {
  if (typeof cursor !== "string") return null;
  const parts = cursor.split("|");
  if (parts.length !== 2 || !/^[a-f0-9]{24}$/i.test(parts[1])) return null;
  const date = new Date(parts[0]);
  if (!Number.isFinite(date.getTime()) || date.toISOString() !== parts[0]) return null;
  return { recordedAt: date, id: parts[1] };
}

export async function metricsHistory(req, res) {
  const { limit = "50", cursor } = req.query;
  if (typeof limit !== "string" || !/^[1-9]\d{0,2}$/.test(limit) || Number(limit) > 200) {
    return res.status(400).json({ success: false, message: "Limit must be an integer from 1 to 200." });
  }

  const filter = { server: req.params.id };
  if (cursor !== undefined) {
    const boundary = parseCursor(cursor);
    if (!boundary) return res.status(400).json({ success: false, message: "Invalid history cursor." });
    filter.$or = [
      { recordedAt: { $lt: boundary.recordedAt } },
      { recordedAt: boundary.recordedAt, _id: { $lt: boundary.id } },
    ];
  }

  const data = await Metrics.find(filter).sort(newestFirst).limit(Number(limit) + 1).lean();
  let nextCursor = null;
  if (data.length > Number(limit)) {
    data.pop();
    const last = data.at(-1);
    nextCursor = last.recordedAt.toISOString() + "|" + last._id;
  }
  res.json({ success: true, message: "Metrics history retrieved.", data, nextCursor });
}
