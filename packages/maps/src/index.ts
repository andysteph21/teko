// @teko/maps — cœur sans dépendance de rendu.
// Le contrôleur web (MapLibre GL JS) s'importe via `@teko/maps/web`.

export {
  type NearestLandmarksOptions,
  type ProposeLandmarkInput,
  type RidePositionEvent,
  TekoMapData,
} from "./adapter";
export {
  bboxAround,
  bearingBetween,
  decodePolyline6,
  distanceM,
  ewktPoint,
  type GeoJsonPointLike,
  type GeomInput,
  type LonLat,
  parseEwkbPoint,
  pointAlong,
  roundPosition,
  toLonLat,
  toLonLatLine,
} from "./geo";
export {
  clientPositionToGeoJson,
  type DepartureHotspot,
  departureHotspotsToGeoJson,
  emptyFeatureCollection,
  type Feature,
  type FeatureCollection,
  LANDMARK_LETTERS,
  type LandmarkRow,
  landmarkLetter,
  landmarksToGeoJson,
  type ProposedRoadRow,
  proposedRoadsToGeoJson,
  routeToGeoJson,
  type SavedPlaceRow,
  savedPlacesToGeoJson,
  type VehiclePosition,
  vehiclesToGeoJson,
} from "./geojson";
export {
  type MapMode,
  type MapModePreference,
  type NetworkHint,
  type ResolvedMapMode,
  resolveMapMode,
} from "./mode";
export {
  AT_LANDMARK_M,
  type CompassDirection,
  compassDirection,
  composeHint,
  MAX_REFERENCE_M,
  type ReferenceOffset,
  referenceOffset,
  referenceText,
  roundedDistanceText,
} from "./reference";
export { costingForCategory, fetchRoute, type RouteCosting, type RouteResult } from "./routing";
export {
  BASEMAP_ATTRIBUTION,
  buildMapStyle,
  type MapStyleOptions,
  OSM_ATTRIBUTION,
  TEKO_SOURCES,
} from "./style";
export { MAP_COLORS, type MapColorToken } from "./tokens";
export {
  addFix,
  DEFAULT_TRACE_OPTIONS,
  emptyTrace,
  formatLength,
  type GpsFix,
  isTraceSendable,
  MIN_TRACE_LENGTH_M,
  medianAccuracyM,
  type Trace,
  type TraceOptions,
  traceToEwkt,
} from "./trace";
