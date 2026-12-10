import mongoose from "mongoose";

function measurement(max) {
  return { type: Number, required: true, min: 0, max, validate: Number.isFinite };
}

const anomalySchema = new mongoose.Schema({
  resource: { type: String, required: true, enum: ["cpu", "memory", "disk"] },
  value: measurement(100),
  threshold: measurement(100),
  severity: { type: String, required: true, enum: ["Warning", "Critical"] },
}, { _id: false });

const metricsSchema = new mongoose.Schema({
  server: { type: mongoose.Schema.Types.ObjectId, ref: "Server", required: true },
  recordedAt: { type: Date, required: true, default: Date.now },
  cpuUsage: measurement(100),
  memoryUsage: measurement(100),
  diskUsage: measurement(100),
  networkInboundBytesPerSecond: measurement(),
  networkOutboundBytesPerSecond: measurement(),
  anomalies: [anomalySchema],
  incidentsPending: { type: Boolean, select: false },
});

metricsSchema.index({ server: 1, recordedAt: -1, _id: -1 });
metricsSchema.index({ incidentsPending: 1, _id: 1 }, { partialFilterExpression: { incidentsPending: true } });

export default mongoose.model("Metrics", metricsSchema);
