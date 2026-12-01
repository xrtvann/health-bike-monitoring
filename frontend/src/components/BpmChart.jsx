import { useEffect, useRef } from 'react';
import Chart from 'chart.js/auto';

const normalZonePlugin = {
  id: 'normalZone',
  beforeDraw(chart) {
    const { ctx, chartArea, scales } = chart;
    if (!chartArea || !scales.y) return;
    const top = scales.y.getPixelForValue(100);
    const bottom = scales.y.getPixelForValue(60);
    ctx.save();
    ctx.fillStyle = 'rgba(52, 211, 153, 0.1)';
    ctx.fillRect(chartArea.left, top, chartArea.right - chartArea.left, bottom - top);
    ctx.restore();
  }
};

const formatTime = (timestamp) => new Date(timestamp).toLocaleTimeString('id-ID', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit'
});

export default function BpmChart({ chartData, loading }) {
  const canvasRef = useRef(null);
  const chartInstanceRef = useRef(null);
  const chartDataRef = useRef(chartData);
  const hasChartData = chartData.length > 0;

  useEffect(() => {
    chartDataRef.current = chartData;
  }, [chartData]);

  useEffect(() => {
    if (!hasChartData || !canvasRef.current) return undefined;
    const initialChartData = chartDataRef.current;
    chartInstanceRef.current = new Chart(canvasRef.current, {
      type: 'line',
      data: {
        labels: initialChartData.map((item) => formatTime(item.time)),
        datasets: [{
          label: 'Detak jantung',
          data: initialChartData.map((item) => item.bpm),
          borderColor: '#34d399',
          backgroundColor: 'rgba(52, 211, 153, 0.12)',
          pointBackgroundColor: '#34d399',
          pointBorderColor: '#0f172a',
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
        interaction: { intersect: false, mode: 'index' },
        scales: {
          x: {
            title: { display: true, text: 'Waktu', color: '#cbd5e1' },
            ticks: { color: '#cbd5e1', maxRotation: 0, autoSkip: true },
            grid: { color: 'rgba(148, 163, 184, 0.15)' }
          },
          y: {
            min: 40,
            max: 180,
            title: { display: true, text: 'BPM', color: '#cbd5e1' },
            ticks: { color: '#cbd5e1' },
            grid: { color: 'rgba(148, 163, 184, 0.15)' }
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
  }, [hasChartData]);

  useEffect(() => {
    const chart = chartInstanceRef.current;
    if (!chart) return;
    chart.data.labels = chartData.map((item) => formatTime(item.time));
    chart.data.datasets[0].data = chartData.map((item) => item.bpm);
    chart.update();
  }, [chartData]);

  const values = chartData.map((item) => item.bpm);
  const min = values.length ? Math.min(...values) : null;
  const max = values.length ? Math.max(...values) : null;
  const average = values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : null;

  return (
    <article className="panel chart-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">RIWAYAT 15 PEMBARUAN</p>
          <h2>Grafik Detak Jantung</h2>
        </div>
        <span className="zone-key"><span /> Zona normal 60–100 BPM</span>
      </div>
      {!hasChartData ? (
        <div className={`empty-state ${loading ? 'loading-state' : ''}`} role="status">
          <span className="empty-icon" aria-hidden="true">⌁</span>
          <p>{loading ? 'Memuat data detak jantung...' : 'Menunggu data detak jantung dari alat...'}</p>
        </div>
      ) : (
        <>
          <div className="chart-container"><canvas ref={canvasRef} /></div>
          <div className="chart-summary" aria-label="Ringkasan detak jantung">
            <span>Min <strong>{min} BPM</strong></span>
            <span>Rata-rata <strong>{average} BPM</strong></span>
            <span>Maks <strong>{max} BPM</strong></span>
          </div>
        </>
      )}
    </article>
  );
}
