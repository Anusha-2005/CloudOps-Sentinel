import Incident, { severities, statuses } from "../models/Incident.js";

function invalid(res, message) {
  return res.status(400).json({ success: false, message });
}

function missing(res) {
  return res.status(404).json({ success: false, message: "Incident not found." });
}

export async function listIncidents(req, res) {
  const { severity, status, limit = "50", cursor } = req.query;
  const allowed = ["severity", "status", "limit", "cursor"];
  if (Object.keys(req.query).some(key => !allowed.includes(key))) return invalid(res, "Unknown incident filter.");
  if (severity !== undefined && !severities.includes(severity)) return invalid(res, "Invalid incident severity.");
  if (status !== undefined && !statuses.includes(status)) return invalid(res, "Invalid incident status.");
  if (typeof limit !== "string" || !/^[1-9]\d{0,2}$/.test(limit) || Number(limit) > 200) {
    return invalid(res, "Limit must be an integer from 1 to 200.");
  }

  const filter = {};
  if (severity) filter.severity = severity;
  if (status) filter.status = status;
  if (cursor !== undefined) {
    const parts = typeof cursor === "string" ? cursor.split("|") : [];
    const date = new Date(parts[0]);
    if (parts.length !== 2 || !Number.isFinite(date.getTime()) || date.toISOString() !== parts[0] ||
        !/^[a-f0-9]{24}$/i.test(parts[1])) return invalid(res, "Invalid incident cursor.");
    filter.$or = [{ createdAt: { $lt: date } }, { createdAt: date, _id: { $lt: parts[1] } }];
  }
  const data = await Incident.find(filter).sort({ createdAt: -1, _id: -1 }).limit(Number(limit) + 1).lean();
  let nextCursor = null;
  if (data.length > Number(limit)) {
    data.pop();
    const last = data.at(-1);
    nextCursor = last.createdAt.toISOString() + "|" + last._id;
  }
  return res.json({ success: true, message: "Incidents retrieved.", data, nextCursor });
}

export async function getIncident(req, res) {
  const data = await Incident.findById(req.params.id).lean();
  if (!data) return missing(res);
  return res.json({ success: true, message: "Incident retrieved.", data });
}

async function transition(req, res, status, allowed, timestamp) {
  const body = req.body;
  if ((body !== undefined && (body === null || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length)) ||
      (body === undefined && (Number(req.headers["content-length"]) > 0 || req.headers["transfer-encoding"]))) {
    return invalid(res, "This action accepts no fields.");
  }
  const data = await Incident.findOneAndUpdate(
    { _id: req.params.id, status: { $in: allowed } },
    { $set: { status, [timestamp]: new Date() } },
    { returnDocument: "after", runValidators: true },
  ).lean();
  if (data) return res.json({ success: true, message: "Incident " + status.toLowerCase() + ".", data });
  if (!await Incident.exists({ _id: req.params.id })) return missing(res);
  return res.status(409).json({ success: false, message: "Incident status does not permit this action." });
}

export function acknowledgeIncident(req, res) {
  return transition(req, res, "Acknowledged", ["Open"], "acknowledgedAt");
}

export function resolveIncident(req, res) {
  return transition(req, res, "Resolved", ["Open", "Acknowledged"], "resolvedAt");
}

export function handleIncidentError(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error.type && error.status >= 400 && error.status < 500) {
    return res.status(error.status).json({ success: false, message: "Unable to read the incident request." });
  }
  return res.status(500).json({ success: false, message: "Unable to complete the incident request." });
}
