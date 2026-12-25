import { useEffect, useMemo, useState } from 'react';
import { Linking, Platform, Pressable, Text, View } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

type Coords = { lat: number; lng: number };
type Category = 'all' | 'police' | 'court' | 'legal_aid';

type PlacePin = {
  id: number;
  name: string;
  category: 'police' | 'court' | 'legal_aid';
  lat: number;
  lng: number;
  distanceKm: number;
};

const DEFAULT_COORDS: Coords = { lat: 28.6139, lng: 77.209 }; // New Delhi fallback

function haversineKm(a: Coords, b: Coords): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

function buildLeafletHtml(center: Coords, pins: PlacePin[]): string {
  const pinsJson = JSON.stringify(pins).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>
  html, body, #map { height: 100%; width: 100%; margin: 0; padding: 0; font-family: system-ui, sans-serif; }
  .dot { border-radius: 50%; border: 2px solid #fff; box-shadow: 0 2px 6px rgba(0,0,0,0.35); }
</style>
</head>
<body>
<div id="map"></div>
<script>
  const center = [${center.lat}, ${center.lng}];
  const pins = ${pinsJson};
  const map = L.map('map', { zoomControl: true }).setView(center, 13);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap',
    maxZoom: 18
  }).addTo(map);

  const youIcon = L.divIcon({
    className: '',
    html: '<div class="dot" style="width:14px;height:14px;background:#0E7490;"></div>',
    iconSize: [14, 14],
    iconAnchor: [7, 7]
  });
  L.marker(center, { icon: youIcon }).addTo(map).bindPopup('<b>You are here</b>');

  const colorMap = { police: '#0F2942', court: '#B45309', legal_aid: '#15803D' };
  const labelMap = { police: 'Police Station', court: 'Court', legal_aid: 'Legal Aid' };
  const bounds = [center];

  pins.forEach(p => {
    const color = colorMap[p.category] || '#0F2942';
    const icon = L.divIcon({
      className: '',
      html: '<div class="dot" style="width:12px;height:12px;background:' + color + ';"></div>',
      iconSize: [12, 12],
      iconAnchor: [6, 6]
    });
    L.marker([p.lat, p.lng], { icon }).addTo(map).bindPopup(
      '<b>' + p.name + '</b><br/>' + (labelMap[p.category] || '') + ' · ' + p.distanceKm.toFixed(1) + ' km away'
    );
    bounds.push([p.lat, p.lng]);
  });

  if (bounds.length > 1) {
    map.fitBounds(bounds, { padding: [24, 24], maxZoom: 15 });
  }
</script>
</body>
</html>`;
}

/**
 * Interactive nearby-authority map with LIVE clickable pins (Police, Court, Legal Aid)
 * queried from OpenStreetMap Overpass API around the user's GPS location.
 */
export function MapStubBody() {
  const [coords, setCoords] = useState<Coords>(DEFAULT_COORDS);
  const [status, setStatus] = useState<'loading' | 'live' | 'fallback'>('loading');
  const [pins, setPins] = useState<PlacePin[]>([]);
  const [fetchingPins, setFetchingPins] = useState(false);
  const [filter, setFilter] = useState<Category>('all');

  useEffect(() => {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          setStatus('live');
        },
        () => setStatus('fallback'),
        { enableHighAccuracy: false, timeout: 8000 },
      );
    } else {
      setStatus('fallback');
    }
  }, []);

  useEffect(() => {
    if (status === 'loading') return;
    let cancelled = false;
    setFetchingPins(true);

    const query = `
      [out:json][timeout:12];
      (
        node["amenity"="police"](around:6000,${coords.lat},${coords.lng});
        way["amenity"="police"](around:6000,${coords.lat},${coords.lng});
        node["amenity"="courthouse"](around:10000,${coords.lat},${coords.lng});
        way["amenity"="courthouse"](around:10000,${coords.lat},${coords.lng});
        node["office"="lawyer"](around:6000,${coords.lat},${coords.lng});
        node["name"~"legal aid|legal services|dlsa|nalsa",i](around:12000,${coords.lat},${coords.lng});
      );
      out center 25;
    `;

    fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(query)}`,
    })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        const found: PlacePin[] = [];
        for (const el of data?.elements ?? []) {
          const lat = el.lat ?? el.center?.lat;
          const lng = el.lon ?? el.center?.lon;
          if (typeof lat !== 'number' || typeof lng !== 'number') continue;
          const tags = el.tags ?? {};
          const rawName = String(tags.name ?? '').trim();
          const low = rawName.toLowerCase();
          let category: 'police' | 'court' | 'legal_aid' = 'police';
          if (tags.amenity === 'courthouse') category = 'court';
          else if (low.includes('legal aid') || low.includes('legal service') || low.includes('dlsa') || tags.office === 'lawyer')
            category = 'legal_aid';

          const defaultLabel =
            category === 'police' ? 'Police Station' : category === 'court' ? 'Court' : 'Legal Aid / Advocate';
          found.push({
            id: el.id,
            name: rawName || defaultLabel,
            category,
            lat,
            lng,
            distanceKm: haversineKm(coords, { lat, lng }),
          });
        }
        found.sort((a, b) => a.distanceKm - b.distanceKm);
        setPins(found.slice(0, 15));
      })
      .catch(() => {
        if (!cancelled) setPins([]);
      })
      .finally(() => {
        if (!cancelled) setFetchingPins(false);
      });

    return () => {
      cancelled = true;
    };
  }, [coords.lat, coords.lng, status]);

  const visiblePins = useMemo(
    () => (filter === 'all' ? pins : pins.filter((p) => p.category === filter)),
    [pins, filter],
  );

  const html = useMemo(() => buildLeafletHtml(coords, visiblePins), [coords, visiblePins]);

  const badgeStyle: Record<PlacePin['category'], { bg: string; text: string; label: string }> = {
    police: { bg: '#0F2942', text: '#FFFFFF', label: 'Police' },
    court: { bg: '#B45309', text: '#FFFFFF', label: 'Court' },
    legal_aid: { bg: '#15803D', text: '#FFFFFF', label: 'Legal Aid' },
  };

  return (
    <View className="gap-3 rounded-xl border border-border bg-canvas p-3">
      <View className="flex-row items-center justify-between">
        <Text className="text-xs font-semibold text-navy">
          {status === 'live'
            ? fetchingPins
              ? 'Finding nearby police, courts & legal aid…'
              : `📍 ${visiblePins.length} nearby place(s) pinned`
            : status === 'loading'
              ? 'Finding your location…'
              : '📍 Default area (allow GPS for your nearby pins)'}
        </Text>
      </View>

      {/* Filter pills — filters pins right on the map */}
      <View className="flex-row flex-wrap gap-1.5">
        {(
          [
            { key: 'all', label: 'All' },
            { key: 'police', label: 'Police' },
            { key: 'court', label: 'Courts' },
            { key: 'legal_aid', label: 'Legal Aid' },
          ] as { key: Category; label: string }[]
        ).map((tab) => {
          const active = filter === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => setFilter(tab.key)}
              className={`rounded-full border px-3 py-1 ${
                active ? 'border-navy bg-navy' : 'border-border bg-white'
              }`}
            >
              <Text className={`text-[11px] font-semibold ${active ? 'text-white' : 'text-navy'}`}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Embedded Leaflet map with real clickable pins */}
      {Platform.OS === 'web' ? (
        <View className="h-[240px] w-full overflow-hidden rounded-lg border border-border bg-white">
          <iframe
            title="Nearby Authorities Map"
            srcDoc={html}
            style={{ width: '100%', height: '100%', border: 0 }}
          />
        </View>
      ) : null}

      {/* Live nearest places list */}
      {visiblePins.length > 0 ? (
        <View className="gap-1.5">
          {visiblePins.slice(0, 5).map((p) => {
            const st = badgeStyle[p.category];
            return (
              <Pressable
                key={`${p.category}-${p.id}`}
                onPress={() =>
                  void Linking.openURL(
                    `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`,
                  ).catch(() => {})
                }
                className="flex-row items-center justify-between rounded-lg border border-border bg-white px-3 py-2"
              >
                <View className="flex-1 pr-2">
                  <Text className="text-xs font-semibold text-navy" numberOfLines={1}>
                    {p.name}
                  </Text>
                  <Text className="text-[11px] text-inkSoft">
                    {st.label} · {p.distanceKm.toFixed(1)} km away
                  </Text>
                </View>
                <View className="flex-row items-center gap-1 rounded-full px-2 py-0.5" style={{ backgroundColor: st.bg }}>
                  <MaterialCommunityIcons name="directions" size={12} color={st.text} />
                  <Text className="text-[10px] font-bold" style={{ color: st.text }}>
                    Go
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : !fetchingPins ? (
        <Text className="text-xs text-inkSoft">No pins loaded for this filter nearby. Tap a helpline below.</Text>
      ) : null}

      <View className="flex-row gap-2">
        {[
          { label: '112 Emergency', num: '112' },
          { label: '1930 Cyber', num: '1930' },
          { label: '15100 Legal Aid', num: '15100' },
        ].map((h) => (
          <Pressable
            key={h.num}
            onPress={() => void Linking.openURL(`tel:${h.num}`).catch(() => {})}
            className="flex-1 items-center rounded-lg border border-[#FECACA] bg-[#FEF2F2] py-1.5"
          >
            <Text className="text-[11px] font-bold text-[#991B1B]">{h.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
