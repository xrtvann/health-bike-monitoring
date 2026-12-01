export const HEART_RATE_ZONES = {
  low: { label: 'Rendah', color: '#93c5fd' },
  normal: { label: 'Normal', color: '#34d399' },
  high: { label: 'Tinggi', color: '#facc15' },
  risk: { label: 'Berisiko', color: '#f87171' }
};

export function getHeartRateZone(bpm) {
  if (typeof bpm !== 'number' || !Number.isFinite(bpm)) return null;
  if (bpm < 60) return HEART_RATE_ZONES.low;
  if (bpm <= 100) return HEART_RATE_ZONES.normal;
  if (bpm <= 150) return HEART_RATE_ZONES.high;
  return HEART_RATE_ZONES.risk;
}
