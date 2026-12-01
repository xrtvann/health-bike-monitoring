import { getHeartRateZone } from '../constants/heartRateZones';

function hasValue(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function getBuzzerStatus(value) {
  // ASUMSI: firmware saat ini mengirim boolean; string/nilai numerik ditoleransi untuk kompatibilitas.
  if (value === null || value === undefined) return { label: 'OFFLINE', icon: '○', className: 'status-offline' };
  if (value === true || value === 'danger' || value === 'bahaya' || value === 'active' || value === 2) {
    return { label: 'BAHAYA', icon: '!', className: 'status-danger' };
  }
  if (value === 'warning' || value === 'waspada' || value === 1) {
    return { label: 'WASPADA', icon: '△', className: 'status-warning' };
  }
  return { label: 'NORMAL', icon: '✓', className: 'status-normal' };
}

function BatteryIcon({ level }) {
  return (
    <span className={`battery-icon ${level < 20 ? 'battery-low' : ''}`} aria-hidden="true">
      <span style={{ width: `${Math.min(100, Math.max(0, level))}%` }} />
    </span>
  );
}

export default function StatCards({ bpm, battery, buzzer, loading }) {
  const zone = getHeartRateZone(bpm);
  const buzzerStatus = getBuzzerStatus(buzzer);
  const batteryKnown = hasValue(battery);
  const batteryClass = !batteryKnown ? '' : battery < 20 ? 'battery-danger' : battery <= 50 ? 'battery-warning' : 'battery-good';

  return (
    <div className="stat-grid">
      <article className="metric-card metric-card-bpm">
        <div className="metric-label">Detak Jantung</div>
        <div className="bpm-reading" aria-live="polite">
          <span className={`metric-value ${zone ? 'bpm-value' : 'value-muted'} ${loading ? 'skeleton skeleton-bpm' : ''}`} style={zone ? { color: zone.color } : undefined}>
            {hasValue(bpm) ? Math.round(bpm) : '--'}
          </span>
          <span className="metric-unit">BPM</span>
          {zone && <span className="zone-label" style={{ color: zone.color }}>{zone.label}</span>}
        </div>
        <p className="metric-hint">Zona berdasarkan detak terbaru</p>
      </article>

      <article className="metric-card">
        <div className="metric-label">Baterai Alat</div>
        <div className="battery-reading" aria-live="polite">
          <BatteryIcon level={batteryKnown ? battery : 0} />
          <span className={`metric-value battery-value ${batteryKnown ? batteryClass : 'value-muted'} ${loading ? 'skeleton skeleton-value' : ''}`}>
            {batteryKnown ? `${Math.round(battery)}%` : '--'}
          </span>
        </div>
        {batteryKnown && battery < 20 && <p className="warning-hint">⚠ Segera isi daya</p>}
      </article>

      <article className="metric-card">
        <div className="metric-label">Status Buzzer</div>
        <div className={`buzzer-status ${buzzerStatus.className} ${loading ? 'skeleton skeleton-status' : ''}`} role="status" aria-live="polite">
          <span className="buzzer-icon" aria-hidden="true">{buzzerStatus.icon}</span>
          <span>{buzzerStatus.label}</span>
        </div>
        <p className="metric-hint">Status peringatan alat</p>
      </article>
    </div>
  );
}
