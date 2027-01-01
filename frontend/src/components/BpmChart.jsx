import { useEffect, useRef } from 'react';
import Chart from 'chart.js/auto';
import { HEART_RATE_ZONE_LIMITS } from '../constants/heartRateZones';
import { formatClockTime } from '../lib/preferences';
import { usePreferences } from './preferences/PreferencesProvider';
import { Card } from './ui/card';

const normalZonePlugin = {
  id: 'normalZone',
  beforeDraw(chart) {
    const { ctx, chartArea, scales } = chart;
    if (!chartArea || !scales.y) return;
    const top = scales.y.getPixelForValue(HEART_RATE_ZONE_LIMITS.normalMax);
    const bottom = scales.y.getPixelForValue(HEART_RATE_ZONE_LIMITS.lowMaxExclusive);
    ctx.save();
    ctx.fillStyle = getComputedStyle(document.documentElement)
      .getPropertyValue('--status-normal-band')
      .trim();
    ctx.fillRect(chartArea.left, top, chartArea.right - chartArea.left, bottom - top);
    ctx.restore();
  }
};

function formatChartRange(chartData) {
  if (chartData.length < 2) return 'menunggu data berikutnya';

  const elapsedSeconds = Math.max(
    0,
    Math.round((chartData[chartData.length - 1].time - chartData[0].time) / 1000)
  );
  if (elapsedSeconds < 60) return `${elapsedSeconds} detik`;

  const minutes = Math.floor(elapsedSeconds / 60);
  const seconds = elapsedSeconds % 60;
  if (minutes < 60) {
    return seconds ? `${minutes} menit ${seconds} detik` : `${minutes} menit`;
  }

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return remainingMinutes
    ? `${hours} jam ${remainingMinutes} menit`
    : `${hours} jam`;
}

export default function BpmChart({ chartData, loading }) {
  const { theme, timeFormat } = usePreferences();
  const canvasRef = useRef(null);
  const chartInstanceRef = useRef(null);
  const chartDataRef = useRef(chartData);
  const hasChartData = chartData.length > 0;
  const chartRange = formatChartRange(chartData);

  useEffect(() => {
    chartDataRef.current = chartData;
  }, [chartData]);

  useEffect(() => {
    if (!hasChartData || !canvasRef.current) return undefined;
    const initialChartData = chartDataRef.current;
    const rootStyles = getComputedStyle(document.documentElement);
    const normalColor = rootStyles.getPropertyValue('--status-normal').trim();
    const normalBand = rootStyles.getPropertyValue('--status-normal-band').trim();
    const axisColor = rootStyles.getPropertyValue('--color-text-secondary').trim();
    chartInstanceRef.current = new Chart(canvasRef.current, {
      type: 'line',
      data: {
        labels: initialChartData.map((item) => formatClockTime(item.time, timeFormat)),
        datasets: [{
          label: 'Detak jantung',
          data: initialChartData.map((item) => item.bpm),
          borderColor: normalColor,
          backgroundColor: normalBand,
          pointBackgroundColor: normalColor,
          pointBorderColor: rootStyles.getPropertyValue('--color-surface').trim(),
          pointBorderWidth: 2,
          pointRadius: 4,
          fill: true,
          tension: 0.3
        }]
      },
      plugins: [normalZonePlugin],
      options: {
        responsive: true,
        maintainAspectRatio: false,
        font: {
          family: rootStyles.getPropertyValue('--font-family').trim(),
          size: 12
        },
        interaction: { intersect: false, mode: 'index' },
        scales: {
          x: {
            title: { display: true, text: 'Waktu', color: axisColor },
            ticks: { color: axisColor, maxRotation: 0, autoSkip: true },
            grid: { display: false }
          },
          y: {
            suggestedMin: 40,
            suggestedMax: 180,
            title: { display: true, text: 'BPM', color: axisColor },
            ticks: { color: axisColor },
            grid: { display: false }
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              title: (items) => items[0] ? `Waktu: ${items[0].label}` : '',
              label: (item) => `BPM: ${item.raw}`
            }
          }
        }
      }
    });

    return () => {
      chartInstanceRef.current?.destroy();
      chartInstanceRef.current = null;
    };
  }, [hasChartData, theme, timeFormat]);

  useEffect(() => {
    const chart = chartInstanceRef.current;
    if (!chart) return;
    chart.data.labels = chartData.map((item) => formatClockTime(item.time, timeFormat));
    chart.data.datasets[0].data = chartData.map((item) => item.bpm);
    chart.update();
  }, [chartData, timeFormat]);

  const values = chartData.map((item) => item.bpm);
  const min = values.length ? Math.min(...values) : null;
  const max = values.length ? Math.max(...values) : null;
  const average = values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : null;

  return (
    <Card className="panel chart-panel gap-0" role="article" aria-label="Grafik detak jantung">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">TREN REAL-TIME</p>
          <h2>Grafik Detak Jantung</h2>
          {hasChartData && (
            <p className="chart-period">
              {chartData.length} pembaruan terakhir · rentang {chartRange}. BPM terkini ada di kartu atas.
            </p>
          )}
        </div>
        <span className="zone-key"><span /> Zona normal 60–100 BPM</span>
      </div>
      {!hasChartData ? (
        <div className={`empty-state ${loading ? 'loading-state' : ''}`} role="status" aria-live="polite">
          {loading ? (
            <div className="chart-skeleton" aria-hidden="true">
              <span className="chart-skeleton-grid" />
              <span className="chart-skeleton-line" />
            </div>
          ) : (
            <span className="empty-icon" aria-hidden="true">⌁</span>
          )}
          <p>{loading ? 'Memuat data detak jantung...' : 'Menunggu data detak jantung dari alat...'}</p>
          {!loading && (
            <span className="empty-help">Pastikan perangkat Health Bike menyala dan terhubung.</span>
          )}
        </div>
      ) : (
        <>
          <div className="chart-container">
            <canvas
              ref={canvasRef}
              role="img"
              aria-label="Grafik historis detak jantung dengan waktu dan nilai BPM"
            />
          </div>
          <div className="chart-summary" aria-label="Ringkasan detak jantung">
            <span>Min <strong>{min} BPM</strong></span>
            <span>Rata-rata <strong>{average} BPM</strong></span>
            <span>Maks <strong>{max} BPM</strong></span>
          </div>
        </>
      )}
    </Card>
  );
}
