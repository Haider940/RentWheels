import { available, due, mutate, quote, seed, type State } from '../../api/src/domain.js';

const storageKey = (id: string) => 'rentwheels-customer-v2:' + id;
function load(key: string): State {
  const saved = sessionStorage.getItem(key);
  if (saved) return JSON.parse(saved);
  const state = seed();
  sessionStorage.setItem(key, JSON.stringify(state));
  return state;
}
export function demoRequest(path: string, body: any, id: string) {
  if (!id) throw Error('Sign in to continue.');
  const key = storageKey(id);
  const s = load(key);
  const role = 'customer';

  const { pathname, searchParams } = new URL('/' + path, location.origin);
  switch (pathname) {
    case '/catalog': {
      const start = searchParams.get('start'),
        end = searchParams.get('end');
      return {
        mode: 'demo',
        policies: s.policies,
        vehicles: s.vehicles
          .filter((v) => v.active)
          .map((v) => ({
            ...v,
            serviceDue: due(v),
            available: start && end ? available(s, v, start, end) : !due(v),
          })),
      };
    }
    case '/workspace': {
      const bookings = s.bookings.filter((b) => b.userId === id);
      return {
        mode: 'demo',
        role,
        userId: id,
        vehicles: s.vehicles.filter((v) => v.active || bookings.some((b) => b.vehicleId === v.id)),
        policies: s.policies,
        users: [],
        drivers: [],
        maintenance: [],
        notifications: s.notifications.filter((n) => n.userId === id),
        bookings,
        reminders: bookings
          .filter(
            (b) =>
              ['confirmed', 'active'].includes(b.status) &&
              Date.parse(b.end) > Date.now() &&
              Date.parse(b.end) - Date.now() <= 86400000,
          )
          .map((b) => ({ id: b.id, message: 'Return reminder: your rental is due ' + b.end })),
      };
    }
    case '/quote': {
      const v = s.vehicles.find((v) => v.id === body.vehicleId);
      if (!v) throw Error('Vehicle not found.');
      return quote(s, v, body.start, body.end, !!body.driver, body.extras || []);
    }
    case '/action': {
      if (!['book', 'cancel'].includes(body.action)) throw Error('Customer bookings only.');
      const result = mutate(s, body.action, body.payload, role, id);
      sessionStorage.setItem(key, JSON.stringify(s));
      return { ok: true, result };
    }
    default:
      throw Error('Unavailable in the public simulation.');
  }
}
export function resetDemo(id: string) {
  sessionStorage.removeItem(storageKey(id));
  location.reload();
}
