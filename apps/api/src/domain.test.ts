import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seed, mutate, available, quote, due, overlaps } from './domain.js';
const start = new Date(Date.now() + 3 * 86400000).toISOString(),
  end = new Date(Date.now() + 5 * 86400000).toISOString();
const booking = (vehicleId = 'v1') => ({
  vehicleId,
  start,
  end,
  extras: [],
  driver: false,
  payment: 'cash',
});
test('booking conflict rejects overlapping reservations but permits adjacent intervals', () => {
  const s = seed();
  mutate(s, 'book', booking(), 'customer', 'c');
  assert.throws(() => mutate(s, 'book', booking(), 'customer', 'other'), /unavailable/);
  assert.equal(
    available(s, s.vehicles[0], end, new Date(Date.parse(end) + 86400000).toISOString()),
    true,
  );
  assert.equal(overlaps(start, end, end, new Date(Date.parse(end) + 1000).toISOString()), false);
});
test('pricing computes 24-hour days, seasonal multiplier, weekly discount, extras and driver', () => {
  const s = seed();
  s.policies.season = 1.2;
  const q = quote(
    s,
    s.vehicles[0],
    start,
    new Date(Date.parse(start) + 7 * 86400000).toISOString(),
    true,
    ['wifi', 'child_seat'],
  );
  assert.equal(q.days, 7);
  assert.equal(q.rental, 184800);
  assert.equal(q.discount, 18480);
  assert.equal(q.extras, 5600);
  assert.equal(q.driver, 17500);
  assert.equal(q.total, 199420);
});
test('maintenance mileage and date thresholds block bookings; completed service restores availability', () => {
  const s = seed(),
    v = s.vehicles[0];
  v.km = v.serviceKm + 5000;
  assert.equal(due(v), true);
  assert.throws(() => mutate(s, 'book', booking(), 'customer', 'c'), /unavailable/);
  mutate(s, 'service', { vehicleId: v.id, notes: 'Oil and inspection' }, 'fleet_manager', 'f');
  assert.equal(due(v), false);
  v.serviceDate = new Date(Date.now() - 91 * 86400000).toISOString();
  assert.equal(due(v), true);
});
test('maintenance blocks reject conflicts and exclude dates from availability', () => {
  const s = seed();
  mutate(s, 'block', { vehicleId: 'v1', start, end }, 'fleet_manager', 'f');
  assert.equal(available(s, s.vehicles[0], start, end), false);
  assert.throws(() => mutate(s, 'book', booking(), 'customer', 'c'), /unavailable/);
});
test('cancellation enforces ownership and releases availability with full early refund', () => {
  const s = seed();
  const b: any = mutate(s, 'book', booking(), 'customer', 'c');
  assert.throws(() => mutate(s, 'cancel', { id: b.id }, 'customer', 'other'), /permission/);
  mutate(s, 'cancel', { id: b.id }, 'customer', 'c');
  assert.equal(b.refund, b.quote.total);
  assert.equal(available(s, s.vehicles[0], start, end), true);
});
test('late cancellation returns deposit plus configured rental percentage', () => {
  const s = seed();
  const b: any = mutate(
    s,
    'book',
    { ...booking(), start: new Date(Date.now() + 3600000).toISOString() },
    'customer',
    'c',
  );
  mutate(s, 'cancel', { id: b.id }, 'customer', 'c');
  assert.equal(b.refund, b.quote.deposit + Math.round((b.quote.total - b.quote.deposit) * 0.8));
});
test('role checks reject customer fleet and driver booking access', () => {
  const s = seed();
  assert.throws(() => mutate(s, 'service', { vehicleId: 'v1' }, 'customer', 'c'), /permission/);
  assert.throws(() => mutate(s, 'book', booking(), 'driver', 'd'), /permission/);
  assert.throws(() => mutate(s, 'policies', s.policies, 'fleet_manager', 'f'), /permission/);
});
test('pickup and return enforce lifecycle, odometer, fuel, late fee and deposit settlement', () => {
  const s = seed(),
    v = s.vehicles[0];
  const b: any = mutate(s, 'book', booking(), 'customer', 'c');
  assert.throws(
    () => mutate(s, 'return', { id: b.id, km: v.km, fuel: 70 }, 'admin', 'a'),
    /active/,
  );
  mutate(s, 'pickup', { id: b.id, km: v.km, fuel: 100 }, 'fleet_manager', 'f');
  assert.throws(
    () => mutate(s, 'return', { id: b.id, km: 0, fuel: 50 }, 'fleet_manager', 'f'),
    /Mileage/,
  );
  b.end = new Date(Date.now() - 90 * 60000).toISOString();
  mutate(s, 'return', { id: b.id, km: v.km + 200, fuel: 50, notes: 'Clean' }, 'fleet_manager', 'f');
  assert.equal(b.returned.penalty, 2000);
  const saved = JSON.parse(JSON.stringify(b.revenue));
  assert.equal(saved.total, b.quote.total - b.quote.deposit + 2000);
  v.rate += 999;
  assert.deepEqual(b.revenue, saved);
  assert.equal(b.status, 'completed');
  assert.equal(b.deposit, 'refund_pending');
  mutate(s, 'deposit', { id: b.id, status: 'refunded' }, 'admin', 'a');
  assert.equal(b.deposit, 'refunded');
});
test('driver cannot be assigned to overlapping bookings', () => {
  const s = seed();
  const a: any = mutate(s, 'book', { ...booking('v1'), driver: true }, 'customer', 'c');
  const b: any = mutate(s, 'book', { ...booking('v2'), driver: true }, 'customer', 'c');
  mutate(s, 'assign', { id: a.id, driverId: 'd' }, 'admin', 'a');
  assert.throws(
    () => mutate(s, 'assign', { id: b.id, driverId: 'd' }, 'admin', 'a'),
    /overlapping/,
  );
});
test('invalid date ranges and policy values fail validation', () => {
  const s = seed();
  assert.throws(() => quote(s, s.vehicles[0], end, start, false, []), /valid/);
  assert.throws(
    () => mutate(s, 'policies', { ...s.policies, refundPercent: 150 }, 'admin', 'a'),
    /Invalid/,
  );
});

test('service closes only the chosen block and partial repairs preserve the interval', () => {
  const s = seed(),
    v = s.vehicles[0],
    previous = v.serviceDate,
    window = { vehicleId: v.id, start, end };
  mutate(s, 'block', window, 'fleet_manager', 'f');
  assert.throws(() => mutate(s, 'block', window, 'admin', 'a'), /overlap/);
  const later = new Date(Date.parse(end) + 86400000).toISOString();
  mutate(s, 'block', { ...window, start: end, end: later }, 'admin', 'a');
  const service = {
    vehicleId: v.id,
    notes: 'Pads replaced',
    category: 'Brakes',
    cost: 3500,
    km: v.km + 10,
    reset: 'no',
    blockId: s.maintenance[0].id,
  };
  assert.throws(() => mutate(s, 'service', { ...service, cost: -1 }, 'admin', 'a'), /cost/);
  assert.throws(() => mutate(s, 'service', { ...service, km: v.km - 1 }, 'admin', 'a'), /odometer/);
  mutate(s, 'service', service, 'fleet_manager', 'f');
  assert.equal(v.serviceDate, previous);
  assert.equal(s.maintenance[0].completed, true);
  assert.equal(s.maintenance[1].completed, false);
  assert.equal(s.maintenance[2].cost, 3500);
  assert.equal(available(s, v, end, later), false);
  assert.throws(() => mutate(s, 'service', service, 'admin', 'a'), /no longer open/);
});
