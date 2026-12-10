import mongoose from "mongoose";

export const severities = ["Warning", "Critical"];
export const statuses = ["Open", "Acknowledged", "Resolved"];
export const incidentKey = { metricsSample: 1, resource: 1 };
const evidence = { required: true, immutable: true };
const percentage = { type: Number, min: 0, max: 100, validate: Number.isFinite, ...evidence };

const schema = new mongoose.Schema({
  server: { type: mongoose.Schema.Types.ObjectId, ref: "Server", ...evidence },
  metricsSample: { type: mongoose.Schema.Types.ObjectId, ref: "Metrics", ...evidence },
  resource: { type: String, enum: ["cpu", "memory", "disk"], ...evidence },
  measuredValue: percentage,
  threshold: percentage,
  severity: { type: String, enum: severities, ...evidence },
  title: { type: String, trim: true, ...evidence },
  description: { type: String, trim: true, ...evidence },
  createdAt: { type: Date, default: Date.now, ...evidence },
  status: { type: String, required: true, enum: statuses, default: "Open" },
  acknowledgedAt: { type: Date, default: null },
  resolvedAt: { type: Date, default: null },
});
schema.index(incidentKey, { unique: true });
schema.index({ createdAt: -1, _id: -1 });

export default mongoose.model("Incident", schema);
