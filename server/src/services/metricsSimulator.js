function bounded(value, min, max) {
  return Math.round(Math.min(max, Math.max(min, value)) * 100) / 100;
}

export function simulateMetrics(previous, { random = Math.random, now = () => new Date() } = {}) {
  const variation = amount => (2 * random() - 1) * amount;
  const spike = random() < 0.05 ? 25 : 0;
  const cpu = previous?.cpuUsage ?? 35 + variation(12);
  const cpuUsage = bounded(cpu + (40 - cpu) * 0.08 + variation(8) + spike, 0, 100);
  const memory = previous?.memoryUsage ?? 55 + variation(10);
  const disk = previous?.diskUsage ?? 60 + variation(20);
  const network = (prior, scale) => Math.round(Math.max(0,
    (prior ?? cpuUsage * scale) * 0.65 + cpuUsage * scale * 0.35 + variation(scale),
  ));
  return {
    recordedAt: now(), cpuUsage,
    memoryUsage: bounded(memory + (55 - memory) * 0.03 + variation(2) + spike / 10, 0, 100),
    diskUsage: bounded(disk + variation(0.15) + 0.01, 0, 100),
    networkInboundBytesPerSecond: network(previous?.networkInboundBytesPerSecond, 20000),
    networkOutboundBytesPerSecond: network(previous?.networkOutboundBytesPerSecond, 9000),
  };
}
