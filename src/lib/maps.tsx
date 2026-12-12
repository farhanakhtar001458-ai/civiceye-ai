/**
 * Native (Android/iOS) map module — re-exports react-native-maps.
 *
 * On web, Metro resolves `maps.web.tsx` instead, because react-native-maps
 * calls requireNativeComponent() at module load time, which does not exist
 * in react-native-web and would crash the app on startup.
 */
export { default, Marker, UrlTile, PROVIDER_DEFAULT } from 'react-native-maps';
