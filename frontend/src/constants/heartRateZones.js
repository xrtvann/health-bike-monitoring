export const HEART_RATE_ZONE_LIMITS = {
  lowMaxExclusive: 60,
  normalMax: 100,
  highMax: 150
};

export const HEART_RATE_ZONES = {
  low: { label: 'Rendah', color: 'var(--status-low)' },
  normal: { label: 'Normal', color: 'var(--status-normal)' },
  high: { label: 'Tinggi', color: 'var(--status-warning)' },
  risk: { label: 'Berisiko', color: 'var(--status-danger)' }
};

export function getHeartRateZone(bpm) {
  if (typeof bpm !== 'number' || !Number.isFinite(bpm)) return null;
  if (bpm < HEART_RATE_ZONE_LIMITS.lowMaxExclusive) return HEART_RATE_ZONES.low;
  if (bpm <= HEART_RATE_ZONE_LIMITS.normalMax) return HEART_RATE_ZONES.normal;
  if (bpm <= HEART_RATE_ZONE_LIMITS.highMax) return HEART_RATE_ZONES.high;
  return HEART_RATE_ZONES.risk;
}
