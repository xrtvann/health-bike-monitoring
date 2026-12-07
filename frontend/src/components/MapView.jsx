import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { LocateFixed } from 'lucide-react';
import { Button } from './ui/button';
import { Card } from './ui/card';

function validCoordinate(value, minimum, maximum) {
  return typeof value === 'number' && Number.isFinite(value) && value >= minimum && value <= maximum;
}

const formatUpdatedAt = (timestamp) => timestamp
  ? new Date(timestamp).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  : 'belum tersedia';

export default function MapView({ lat, lng, lastUpdated }) {
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);
  const followBikeRef = useRef(true);
  const hasCenteredOnBikeRef = useRef(false);
  const validLocation = validCoordinate(lat, -90, 90) && validCoordinate(lng, -180, 180);
  const initialLocationRef = useRef({ lat, lng, validLocation });

  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return undefined;
    const { lat: initialLat, lng: initialLng, validLocation: hasInitialLocation } = initialLocationRef.current;
    const initialLocation = hasInitialLocation ? [initialLat, initialLng] : [-6.2088, 106.8456];
    const map = L.map(mapRef.current).setView(initialLocation, hasInitialLocation ? 16 : 5);
    hasCenteredOnBikeRef.current = hasInitialLocation;
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);
    map.on('dragstart', () => { followBikeRef.current = false; });
    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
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
        <Button
          className="secondary-button"
          type="button"
          variant="secondary"
          onClick={centerBike}
          disabled={!validLocation}
        >
          <LocateFixed aria-hidden="true" size={16} />
          Pusatkan ke sepeda
        </Button>
      </div>
      <div ref={mapRef} className="map-container" role="region" aria-label="Peta lokasi sepeda" />
      <div className="map-footer">
        <span>● Lokasi diperbarui: {formatUpdatedAt(lastUpdated)}</span>
        <span>{validLocation ? `${lat.toFixed(5)}, ${lng.toFixed(5)}` : 'Lokasi belum tersedia'}</span>
      </div>
    </Card>
  );
}
