/**
 * Land for Sale · plots on the map: the circle that covers the area an offer states, and how an open offer is framed.
 *
 * An offer gives a point and a size, never a shape. From the zoom where the circle is wider than its mark (`z`, never below
 * CIRCLE_MIN_ZOOM) a thin dashed line shows how much ground the offer is about beside the streets round it; the open one is
 * drawn in the selection tone. It is a size, not the plot's shape and not its boundary, and it is never filled. A point that
 * only comes from a map search link is given no circle (js/model.js#isPlaced), and an offer outside the plausible range none.
 */
import {hasPoint, isPlaced, pinRadius, SQM_PER_WAH} from './model.js';
import {GEOJSON_MAXZOOM} from './map-layers.js';
import {CAMERA} from './shell/camera.js';

export const CIRCLE_MIN_ZOOM = 12, CIRCLE_MAX_ZOOM = 18;
export const PLOT_LAYERS = Object.freeze({circle: 'plot-circle', selected: 'plot-circle-selected'});
const SOURCE = 'plot-circles', EMPTY = Object.freeze({type: 'FeatureCollection', features: []}), DASH = Object.freeze([2, 2]);
const KY = 110574, kx = lat => 111320 * Math.cos((lat * Math.PI) / 180);

export const hasCircle = r => isPlaced(r) && !r.odd && r.wah > 0;
/** A closed ring (lon/lat) that covers `sqm` square metres round a point. */
export function circleRing(lon, lat, sqm, steps = 64) {
  // a regular polygon of n sides and circumradius R covers n/2 · R² · sin(2π/n)
  const radius = Math.sqrt((2 * sqm) / (steps * Math.sin((2 * Math.PI) / steps))), dy = radius / KY, dx = radius / kx(lat), ring = [];
  for (let i = 0; i < steps; i++) { const a = (2 * Math.PI * i) / steps; ring.push([lon + dx * Math.cos(a), lat + dy * Math.sin(a)]); }
  ring.push(ring[0]);
  return ring;
}
export const widthOf = r => 2 * Math.sqrt((r.wah * SQM_PER_WAH) / Math.PI);
/** Metres of ground in one pixel (512 px tiles). */
export const metresPerPixel = (zoom, lat) => (40075016.686 * Math.cos((lat * Math.PI) / 180)) / (512 * 2 ** zoom);
/** The whole zoom from which the circle is wider than its mark (Infinity: never). */
export function circleZoom(r) {
  if (!hasCircle(r)) return Infinity;
  for (let z = CIRCLE_MIN_ZOOM; z <= CIRCLE_MAX_ZOOM; z++) if (widthOf(r) / metresPerPixel(z, r.latitude) > 3 * pinRadius(r, z)) return z;
  return Infinity;
}
/** The circles of some offers as GeoJSON lines ({k: id, z}). */
export function circleCollection(rows) {
  const features = [];
  for (const r of rows) {
    const z = circleZoom(r);
    if (Number.isFinite(z)) features.push({type: 'Feature', geometry: {type: 'LineString', coordinates: circleRing(r.longitude, r.latitude, r.wah * SQM_PER_WAH)}, properties: {k: r.id, z}});
  }
  return {type: 'FeatureCollection', features};
}

/** A small square (lon/lat ring) around a point. */
export function squareAround(lon, lat, metres = 250) {
  const dy = metres / KY, dx = metres / kx(lat);
  return [[lon - dx, lat - dy], [lon + dx, lat - dy], [lon + dx, lat + dy], [lon - dx, lat + dy], [lon - dx, lat - dy]];
}
/** What the camera frames for an offer: {anchor, points, width}: its circle, at least LEAST_M each way; a square round a point without one. */
const LEAST_M = 60, POINT_M = 220;
export function plotFrame(r) {
  if (!hasPoint(r)) return null;
  const anchor = [r.longitude, r.latitude];
  if (!hasCircle(r)) return {anchor, points: squareAround(...anchor, POINT_M).slice(0, 4), width: 0};
  const points = circleRing(...anchor, r.wah * SQM_PER_WAH, 32), half = widthOf(r) / 2;
  if (half < LEAST_M) points.push(...squareAround(...anchor, LEAST_M).slice(0, 4));
  return {anchor, points, width: Math.max(2 * half, 2 * LEAST_M)};
}
/** The ground of an open offer as the camera must see it: a building in front of it turns see-through (js/massing.js#hidersOf). */
export const openGround = r => (hasPoint(r) ? [{ring: hasCircle(r) ? circleRing(r.longitude, r.latitude, r.wah * SQM_PER_WAH, 32) : squareAround(r.longitude, r.latitude, 30), height: 0, own: false}] : []);
/**
 * How an offer opens (the family of open grounds): from above with the shell's `model` preset, the circle filling OPEN_FILL of the
 * free part of the map, so the way in and the neighbours stay in view; a point without a circle no closer than POINT_MAX_ZOOM.
 */
export const OPEN_FILL = 0.5, PLOT_MAX_ZOOM = 17.4, POINT_MAX_ZOOM = 16;
export const openCamera = frame => ({preset: 'model', bearing: CAMERA.model.bearing, fill: frame?.width ? OPEN_FILL : 0.94, maxZoom: frame?.width ? PLOT_MAX_ZOOM : POINT_MAX_ZOOM});

function cssVar(name, fallback) {
  const value = typeof getComputedStyle === 'function' && typeof document !== 'undefined' ? getComputedStyle(document.documentElement).getPropertyValue(name).trim() : '';
  return value || fallback;
}
/** The circle layers: update({rows, selectedId}) · retheme() · dispose(). */
export function installPlots(map, {beforeId} = {}) {
  const before = beforeId && map.getLayer(beforeId) ? beforeId : undefined, shown = ['>=', ['zoom'], ['get', 'z']];
  const colors = () => ({quiet: cssVar('--text-secondary', '#5F635A'), selected: cssVar('--map-selected-stroke', '#176B82')}), c = colors();
  const only = id => ['all', shown, ['==', ['get', 'k'], id]];
  map.addSource(SOURCE, {type: 'geojson', data: EMPTY, maxzoom: GEOJSON_MAXZOOM});
  map.addLayer({id: PLOT_LAYERS.circle, type: 'line', source: SOURCE, minzoom: CIRCLE_MIN_ZOOM, filter: shown, paint: {'line-color': c.quiet, 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.8, 16, 1.4], 'line-dasharray': [...DASH]}}, before);
  map.addLayer({id: PLOT_LAYERS.selected, type: 'line', source: SOURCE, minzoom: CIRCLE_MIN_ZOOM, filter: only(''), paint: {'line-color': c.selected, 'line-width': 3, 'line-dasharray': [...DASH]}}, before);
  let last = null, open = '';
  return {
    update({rows, selectedId = ''}) {
      if (rows !== last) { last = rows; map.getSource(SOURCE)?.setData(circleCollection(rows)); }
      if (selectedId !== open) { open = selectedId; if (map.getLayer(PLOT_LAYERS.selected)) map.setFilter(PLOT_LAYERS.selected, only(selectedId)); }
    },
    retheme() { const n = colors(); if (map.getLayer(PLOT_LAYERS.circle)) map.setPaintProperty(PLOT_LAYERS.circle, 'line-color', n.quiet); if (map.getLayer(PLOT_LAYERS.selected)) map.setPaintProperty(PLOT_LAYERS.selected, 'line-color', n.selected); },
    dispose() { for (const id of Object.values(PLOT_LAYERS)) if (map.getLayer(id)) map.removeLayer(id); if (map.getSource(SOURCE)) map.removeSource(SOURCE); },
  };
}
