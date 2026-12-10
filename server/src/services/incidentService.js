import Incident, { incidentKey } from "../models/Incident.js";

let indexReady;
function ensureUniqueIndex() {
  indexReady ??= Incident.collection.createIndex(incidentKey, { unique: true }).catch(error => {
    indexReady = undefined;
    throw error;
  });
  return indexReady;
}

export async function createSampleIncidents(sample) {
  for (const event of sample.anomalies) {
    if (event.severity !== "Critical") continue;
    await ensureUniqueIndex();
    const key = { metricsSample: sample._id, resource: event.resource };
    const incident = new Incident({
      ...key, server: sample.server, severity: event.severity,
      measuredValue: event.value, threshold: event.threshold,
      title: "Critical " + event.resource + " usage",
      description: event.resource + " usage reached " + event.value + "% against a " + event.threshold + "% threshold.",
    });
    await incident.validate();
    try {
      await Incident.updateOne(key, { $setOnInsert: incident.toObject() }, { upsert: true });
    } catch (error) {
      const pattern = error.keyPattern;
      if (error.code !== 11000 || pattern?.metricsSample !== 1 || pattern?.resource !== 1 ||
          !await Incident.exists(key)) throw error;
    }
  }
}
