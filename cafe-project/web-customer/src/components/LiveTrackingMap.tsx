import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, useMap } from 'react-leaflet';
// @ts-ignore
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { supabase } from '../lib/supabaseClient';

const driverIcon = L.divIcon({
  html: '🛵',
  className: '',
  iconSize: [32, 32],
  iconAnchor: [16, 16],
});

const destIcon = L.divIcon({
  html: '📍',
  className: '',
  iconSize: [32, 32],
  iconAnchor: [16, 32],
});

type Props = {
  token: string;
  destLat: number;
  destLng: number;
};

// Component to recenter map when driver position changes
function MapRecenter({ position }: { position: [number, number] | null }) {
  const map = useMap();

  useEffect(() => {
    if (position) {
      map.flyTo(position, map.getZoom(), { duration: 1 });
    }
  }, [position, map]);

  return null;
}

export default function LiveTrackingMap({ token, destLat, destLng }: Props) {
  const [driverPos, setDriverPos] = useState<[number, number] | null>(null);
  const [loadingLocation, setLoadingLocation] = useState(true);

  useEffect(() => {
    let isCancelled = false;

    const fetchLocation = async () => {
      try {
        const { data, error } = await supabase.rpc('get_driver_location_by_token', { token });
        if (!isCancelled && !error && data) {
          const locationData = Array.isArray(data) ? data[0] : data;
          if (locationData && locationData.lat && locationData.lng) {
            setDriverPos([locationData.lat, locationData.lng]);
          }
        }
      } catch {
        // Silently handle fetch errors
      }
      if (!isCancelled) {
        setLoadingLocation(false);
      }
    };

    fetchLocation();
    const interval = setInterval(fetchLocation, 5000); // polling tiap 5 detik

    return () => {
      isCancelled = true;
      clearInterval(interval);
    };
  }, [token]);

  const center: [number, number] = driverPos || [destLat, destLng];

  return (
    <div style={{ height: 280, borderRadius: 8, overflow: 'hidden', position: 'relative' }}>
      {loadingLocation && (
        <div style={{
          position: 'absolute',
          top: 8,
          left: 8,
          zIndex: 1000,
          background: 'rgba(255,255,255,0.9)',
          padding: '4px 8px',
          borderRadius: 4,
          fontSize: 12,
        }}>
          Mencari lokasi driver...
        </div>
      )}
      {/* @ts-ignore */}
      <MapContainer center={center} zoom={14} style={{ height: '100%', width: '100%' }}>
        {/* @ts-ignore */}
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap" />
        {/* @ts-ignore */}
        <Marker position={[destLat, destLng]} icon={destIcon} />
        {/* @ts-ignore */}
        {driverPos && <Marker position={driverPos} icon={driverIcon} />}
        <MapRecenter position={driverPos} />
      </MapContainer>
    </div>
  );
}