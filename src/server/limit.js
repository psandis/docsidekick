const MINUTE = 60_000;

// Counts requests of each address within the last minute
export function createLimit(perMinute, now = Date.now) {
  const seen = new Map();
  return (address) => {
    const time = now();
    for (const [other, times] of seen) {
      if (times.at(-1) <= time - MINUTE) seen.delete(other);
    }
    const recent = (seen.get(address) ?? []).filter((at) => at > time - MINUTE);
    if (recent.length >= perMinute) return false;
    seen.set(address, [...recent, time]);
    return true;
  };
}
