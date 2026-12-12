/**
 * Shared map tile source — used by native `map.tsx` (UrlTile template) and
 * `maps.web.tsx` (per-tile <img> URLs) so both platforms render identically.
 *
 * Priority:
 * 1. Geoapify raster ZXY tiles when EXPO_PUBLIC_GEOAPIFY_API_KEY is set
 *    (public by design — inlined into the bundle at build time; restrict the
 *    key by HTTP referrer in the Geoapify dashboard).
 * 2. Plain OpenStreetMap tiles otherwise (no key, current default).
 *
 * Geoapify's free plan REQUIRES visible attribution (Geoapify + OpenMapTiles
 * + OpenStreetMap) — see TILE_ATTRIBUTION. OSM's tile usage policy requires
 * the OSM credit as well, so the badge is always shown.
 */

const GEOAPIFY_KEY = (process.env.EXPO_PUBLIC_GEOAPIFY_API_KEY ?? '').trim();

export const GEOAPIFY_ACTIVE = GEOAPIFY_KEY.length > 0;

/** `{z}/{x}/{y}` template form for react-native-maps <UrlTile>. */
export const TILE_URL_TEMPLATE = GEOAPIFY_ACTIVE
  ? `https://maps.geoapify.com/v1/tile/osm-bright/{z}/{x}/{y}.png?apiKey=${GEOAPIFY_KEY}`
  : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

/** Per-tile URL function for the web map's <img> tile renderer. */
export function tileUrl(z: number, x: number, y: number): string {
  return GEOAPIFY_ACTIVE
    ? `https://maps.geoapify.com/v1/tile/osm-bright/${z}/${x}/${y}.png?apiKey=${GEOAPIFY_KEY}`
    : `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
}

/** Mandatory attribution line for the active tile source. */
export const TILE_ATTRIBUTION = GEOAPIFY_ACTIVE
  ? 'Powered by Geoapify | © OpenMapTiles | © OpenStreetMap'
  : '© OpenStreetMap';
