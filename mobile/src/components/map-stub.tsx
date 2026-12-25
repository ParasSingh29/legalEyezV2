import { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, Text, View } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

type Coords = { lat: number; lng: number };

const DEFAULT_COORDS: Coords = { lat: 28.6139, lng: 77.2090 }; // New Delhi fallback

/**
 * Interactive nearby-authority map (Police Station, District Court, Legal Aid).
 * Uses browser geolocation + OpenStreetMap embed on web (zero API key required),
 * plus one-tap Google Maps directions and emergency helpline pills.
 */
export function MapStubBody() {
  const [coords, setCoords] = useState<Coords>(DEFAULT_COORDS);
  const [status, setStatus] = useState<'loading' | 'live' | 'fallback'>('loading');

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

  const delta = 0.025;
  const bbox = `${(coords.lng - delta).toFixed(5)},${(coords.lat - delta).toFixed(5)},${(coords.lng + delta).toFixed(5)},${(coords.lat + delta).toFixed(5)}`;
  const osmUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${coords.lat.toFixed(5)},${coords.lng.toFixed(5)}`;

  function openSearch(query: string) {
    const url =
      status === 'live'
        ? `https://www.google.com/maps/search/${encodeURIComponent(query)}/@${coords.lat.toFixed(5)},${coords.lng.toFixed(5)},14z`
        : `https://www.google.com/maps/search/${encodeURIComponent(query + ' near me')}`;
    void Linking.openURL(url).catch(() => {});
  }

  return (
    <View className="gap-3 rounded-xl border border-border bg-canvas p-3">
      <View className="flex-row items-center justify-between">
        <Text className="text-xs font-semibold text-navy">
          {status === 'live'
            ? '📍 Showing your current area'
            : status === 'loading'
              ? 'Finding your location…'
              : '📍 Default view (allow location for your area)'}
        </Text>
      </View>

      {Platform.OS === 'web' ? (
        <View className="h-[220px] w-full overflow-hidden rounded-lg border border-border bg-white">
          <iframe
            title="Nearby Authorities Map"
            src={osmUrl}
            style={{ width: '100%', height: '100%', border: 0 }}
            loading="lazy"
          />
        </View>
      ) : null}

      <View className="flex-row flex-wrap gap-2">
        <Pressable
          onPress={() => openSearch('police station')}
          className="flex-1 min-w-[110px] flex-row items-center justify-center gap-1.5 rounded-lg border border-border bg-white px-3 py-2"
        >
          <MaterialCommunityIcons name="shield-account" size={16} color="#0F2942" />
          <Text className="text-xs font-semibold text-navy">Police</Text>
        </Pressable>

        <Pressable
          onPress={() => openSearch('district court')}
          className="flex-1 min-w-[110px] flex-row items-center justify-center gap-1.5 rounded-lg border border-border bg-white px-3 py-2"
        >
          <MaterialCommunityIcons name="gavel" size={16} color="#0F2942" />
          <Text className="text-xs font-semibold text-navy">Court</Text>
        </Pressable>

        <Pressable
          onPress={() => openSearch('District Legal Services Authority legal aid')}
          className="flex-1 min-w-[110px] flex-row items-center justify-center gap-1.5 rounded-lg border border-border bg-white px-3 py-2"
        >
          <MaterialCommunityIcons name="scale-balance" size={16} color="#0E7490" />
          <Text className="text-xs font-semibold text-teal">Legal Aid</Text>
        </Pressable>
      </View>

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
