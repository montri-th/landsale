/** The dashed circle: it has the area the offer states, stands round the seller's point, and is given to no approximate point. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from './helpers.js';
import {circleRing, circleCollection, circleZoom, hasCircle, widthOf, plotFrame, openCamera, openGround, CIRCLE_MIN_ZOOM, CIRCLE_MAX_ZOOM, OPEN_FILL} from '../js/plots.js';
import {filterRows, SQM_PER_WAH} from '../js/model.js';

const {data} = load(), rows = filterRows(data.rows, {});
const areaOf = ring => { const [lon0, lat0] = ring[0], kx = 111320 * Math.cos((lat0 * Math.PI) / 180), ky = 110574; let s = 0; for (let i = 1; i < ring.length; i++) { const [a, b] = ring[i - 1], [c, d] = ring[i]; s += (a - lon0) * kx * (d - lat0) * ky - (c - lon0) * kx * (b - lat0) * ky; } return Math.abs(s / 2); };

test('the ring covers the stated area, whatever its number of sides', () => {
  for (const sqm of [80, 1600, 400000]) for (const steps of [16, 32, 64]) { const ring = circleRing(100.9, 13.1, sqm, steps); assert.equal(ring.length, steps + 1); assert.deepEqual(ring[0], ring.at(-1)); assert.ok(Math.abs(areaOf(ring) / sqm - 1) < 0.01, `${sqm} in ${steps}`); }
});

test('no circle for a point from a search link, for an offer outside the range, or while it is smaller than its mark', () => {
  const approx = rows.find(r => r.pinId === 'map_query'), odd = rows.find(r => r.odd), one = rows.find(r => hasCircle(r) && r.wah === 100);
  assert.equal(hasCircle(approx), false); assert.equal(hasCircle(odd), false); assert.equal(circleZoom(approx), Infinity);
  const z = circleZoom(one); assert.ok(z > CIRCLE_MIN_ZOOM && z <= CIRCLE_MAX_ZOOM);
  assert.ok(circleZoom({...one, wah: 40000}) < z, 'a large plot shows its size from farther out');
  const c = circleCollection([approx, odd, one]); assert.deepEqual(c.features.map(f => f.properties.k), [one.id]);
  assert.equal(c.features[0].geometry.type, 'LineString', 'a line, never a fill: it is a size, not a shape');
});

test('an open offer is framed by its circle, never closer than the ground round it can be read', () => {
  const one = rows.find(r => hasCircle(r) && r.wah === 100), big = rows.find(r => hasCircle(r) && r.wah > 40000), approx = rows.find(r => r.pinId === 'map_query');
  assert.equal(plotFrame(one).width, 120); assert.ok(Math.abs(plotFrame(big).width - widthOf(big)) < 1e-9); assert.equal(plotFrame(approx).width, 0);
  assert.equal(plotFrame({...one, longitude: null}), null);
  assert.equal(openCamera(plotFrame(one)).fill, OPEN_FILL); assert.ok(openCamera(plotFrame(approx)).maxZoom < openCamera(plotFrame(one)).maxZoom, 'an approximate point is not looked at as closely');
  const [g] = openGround(one); assert.ok(Math.abs(areaOf(g.ring) / (one.wah * SQM_PER_WAH) - 1) < 0.01);
});
