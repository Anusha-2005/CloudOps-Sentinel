export function evaluateThresholds(reading, server) {
  const events = [];
  for (const resource of ["cpu", "memory", "disk"]) {
    const value = reading[resource + "Usage"];
    const threshold = server[resource + "Threshold"];
    if (value > threshold) {
      events.push({
        resource, value, threshold,
        severity: value >= Math.min(100, threshold + 10) ? "Critical" : "Warning",
      });
    }
  }
  return events;
}
