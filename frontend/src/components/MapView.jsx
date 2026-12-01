import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';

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
  const isInteractingRef = useRef(false);
  const [hasLocation, setHasLocation] = useState(false);
  const validLocation = validCoordinate(lat, -90, 90) && validCoordinate(lng, -180, 180);
  const initialLocationRef = useRef({ lat, lng, validLocation });

  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return undefined;
    const { lat: initialLat, lng: initialLng, validLocation: hasInitialLocation } = initialLocationRef.current;
    const initialLocation = hasInitialLocation ? [initialLat, initialLng] : [-6.2088, 106.8456];
    const map = L.map(mapRef.current).setView(initialLocation, hasInitialLocation ? 16 : 5);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap &copy; CARTO'
    }).addTo(map);
    map.on('dragstart zoomstart', () => { isInteractingRef.current = true; });
    map.on('dragend zoomend', () => { isInteractingRef.current = false; });
    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !validLocation) {
      setHasLocation(false);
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
    setHasLocation(true);
    if (!isInteractingRef.current) map.panTo(position, { animate: true });
  }, [lat, lng, validLocation]);

  const centerBike = () => {
    if (mapInstanceRef.current && validLocation) {
      mapInstanceRef.current.setView([lat, lng], Math.max(mapInstanceRef.current.getZoom(), 16), { animate: true });
    }
  };

  return (
    <article className="panel map-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">PELACAKAN LOKASI</p>
          <h2>Peta Lokasi Sepeda</h2>
        </div>
        <button className="secondary-button" type="button" onClick={centerBike} disabled={!validLocation}>
          ⊙ Pusatkan ke sepeda
        </button>
      </div>
      <div ref={mapRef} className="map-container" aria-label="Peta lokasi sepeda" />
      <div className="map-footer">
        <span>● Lokasi diperbarui: {formatUpdatedAt(lastUpdated)}</span>
        <span>{hasLocation ? `${lat.toFixed(5)}, ${lng.toFixed(5)}` : 'Lokasi belum tersedia'}</span>
      </div>
    </article>
  );
}
