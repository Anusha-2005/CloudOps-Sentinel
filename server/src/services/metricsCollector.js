import Server from "../models/Server.js";
import Metrics from "../models/Metrics.js";
import { simulateMetrics } from "./metricsSimulator.js";
import { evaluateThresholds } from "./monitoringService.js";
import { createSampleIncidents } from "./incidentService.js";

export async function collectMetrics({
  simulate = simulateMetrics, report = console.error, createIncidents = createSampleIncidents,
} = {}) {
  async function processSample(sample) {
    try {
      await createIncidents(sample);
      await Metrics.updateOne({ _id: sample._id, incidentsPending: true }, { $unset: { incidentsPending: 1 } });
    } catch {
      report("Incident processing pending for sample " + sample._id);
    }
  }

  try {
    const pending = await Metrics.find({ incidentsPending: true }).sort({ _id: 1 }).limit(50).lean();
    for (const sample of pending) await processSample(sample);
  } catch {
    report("Unable to retrieve pending incident samples.");
  }
  const servers = await Server.find({ isActive: true }).select("cpuThreshold memoryThreshold diskThreshold").lean();
  for (const server of servers) {
    try {
      const previous = await Metrics.findOne({ server: server._id }).sort({ recordedAt: -1, _id: -1 }).lean();
      const sample = new Metrics({ ...simulate(previous), server: server._id });
      await sample.validate();
      sample.anomalies = evaluateThresholds(sample, server);
      if (sample.anomalies.some(event => event.severity === "Critical")) sample.incidentsPending = true;
      await sample.save();
      if (sample.incidentsPending) await processSample(sample);
    } catch {
      report("Metrics collection failed for server " + server._id);
    }
  }
}

export function startMetricsCollector({
  collect = collectMetrics, schedule = setTimeout, cancel = clearTimeout, report = console.error,
} = {}) {
  let stopped = false;
  let timer;
  let pending;

  async function run() {
    try {
      await collect();
    } catch {
      report("Unable to complete metrics collection.");
    } finally {
      if (!stopped) timer = schedule(startPass, 60000);
    }
  }

  function startPass() {
    pending = run();
  }

  startPass();
  return async function stop() {
    stopped = true;
    cancel(timer);
    await pending;
  };
}
