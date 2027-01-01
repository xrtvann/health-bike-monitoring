import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { LocateFixed } from 'lucide-react';
import { formatClockTime } from '../lib/preferences';
import { usePreferences } from './preferences/PreferencesProvider';
import { Button } from './ui/button';
import { Card } from './ui/card';

function validCoordinate(value, minimum, maximum) {
  return typeof value === 'number' && Number.isFinite(value) && value >= minimum && value <= maximum;
}

const formatUpdatedAt = (timestamp, timeFormat) => timestamp
  ? formatClockTime(timestamp, timeFormat)
  : 'belum tersedia';

function formatRelativeTime(timestamp, now) {
  if (!timestamp) return '';
  const seconds = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (seconds < 1) return 'baru saja';
  if (seconds < 60) return `${seconds} dtk lalu`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} mnt lalu`;
  return `${Math.floor(minutes / 60)} jam lalu`;
}

function formatLocationUpdated(timestamp, now, timeFormat) {
  if (!timestamp) return 'belum tersedia';
  return `${formatUpdatedAt(timestamp, timeFormat)} · ${formatRelativeTime(timestamp, now)}`;
}

export default function MapView({ lat, lng, lastUpdated, now }) {
  const { timeFormat } = usePreferences();
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);
  const followBikeRef = useRef(true);
  const hasCenteredOnBikeRef = useRef(false);
  const validLocation = validCoordinate(lat, -90, 90) && validCoordinate(lng, -180, 180);

  useEffect(() => {
    if (!validLocation) {
      mapInstanceRef.current?.remove();
      mapInstanceRef.current = null;
      markerRef.current = null;
      followBikeRef.current = true;
      hasCenteredOnBikeRef.current = false;
      return;
    }
    if (!mapRef.current || mapInstanceRef.current) return;

    const map = L.map(mapRef.current).setView([lat, lng], 16);
    hasCenteredOnBikeRef.current = true;
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);
    map.on('dragstart', () => { followBikeRef.current = false; });
    mapInstanceRef.current = map;
  }, [lat, lng, validLocation]);

  useEffect(() => () => {
    mapInstanceRef.current?.remove();
    mapInstanceRef.current = null;
    markerRef.current = null;
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    if (!validLocation) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }
    const position = [lat, lng];
    if (!markerRef.current) {
      markerRef.current = L.marker(position, {
        icon: L.divIcon({
          className: 'bike-marker-wrapper',
          html: '<span class="bike-marker">🚲</span>',
          iconSize: [42, 42],
          iconAnchor: [21, 21]
        })
      }).addTo(map).bindPopup('Lokasi sepeda');
    } else {
      markerRef.current.setLatLng(position);
    }
    if (followBikeRef.current) {
      if (!hasCenteredOnBikeRef.current) {
        map.setView(position, Math.max(map.getZoom(), 16), { animate: true });
        hasCenteredOnBikeRef.current = true;
      } else {
        map.panTo(position, { animate: true });
      }
    }
  }, [lat, lng, validLocation]);

  const centerBike = () => {
    if (mapInstanceRef.current && validLocation) {
      followBikeRef.current = true;
      hasCenteredOnBikeRef.current = true;
      mapInstanceRef.current.setView([lat, lng], Math.max(mapInstanceRef.current.getZoom(), 16), { animate: true });
    }
  };

  return (
    <Card className="panel map-panel gap-0" role="article" aria-label="Peta lokasi sepeda">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">PELACAKAN LOKASI</p>
          <h2>Peta Lokasi Sepeda</h2>
        </div>
        <div className="map-action-group">
          <Button
            className="secondary-button"
            type="button"
            variant="secondary"
            onClick={centerBike}
            disabled={!validLocation}
            aria-describedby={!validLocation ? 'map-location-action-hint' : undefined}
          >
            <LocateFixed aria-hidden="true" size={16} />
            Pusatkan ke sepeda
          </Button>
          {!validLocation && (
            <span className="map-action-hint" id="map-location-action-hint">
              Aktif setelah lokasi GPS tersedia.
            </span>
          )}
        </div>
      </div>
      <div className={`map-container ${validLocation ? '' : 'map-container-empty'}`} role="region" aria-label="Peta lokasi sepeda">
        {validLocation ? (
          <div ref={mapRef} className="map-canvas" />
        ) : (
          <div className="map-empty-state" role="status" aria-live="polite">
            <LocateFixed size={24} aria-hidden="true" />
            <strong>Lokasi GPS belum tersedia</strong>
            <span>Lokasi sepeda akan muncul setelah perangkat mengirim koordinat.</span>
          </div>
        )}
      </div>
      <div className="map-footer">
        <span>Lokasi diperbarui: {formatLocationUpdated(lastUpdated, now, timeFormat)}</span>
        <span>{validLocation ? `${lat.toFixed(5)}, ${lng.toFixed(5)}` : 'Menunggu koordinat GPS'}</span>
      </div>
      <p className="map-privacy-note">
        Peta dan koordinat presisi tampil di dashboard akun yang sedang masuk. Berbagi dengan pendamping tidak diatur di sini.
      </p>
    </Card>
  );
}
