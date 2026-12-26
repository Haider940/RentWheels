import {
  available,
  due,
  mutate,
  quote,
  seed,
  type State,
  type Role,
} from '../../api/src/domain.js';

const key = 'rentwheels-demo-v1';
function load(): State {
  const saved = sessionStorage.getItem(key);
  if (saved) return JSON.parse(saved);
  const state = seed();
  sessionStorage.setItem(key, JSON.stringify(state));
  return state;
}
export function demoRequest(path: string, body: any, role: Role) {
  const s = load();
  const id = 'demo-' + role;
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
      const staff = role === 'admin' || role === 'fleet_manager';
      const bookings = s.bookings.filter(
        (b) => staff || (role === 'driver' ? b.driverId === id : b.userId === id),
      );
      return {
        mode: 'demo',
        role,
        userId: id,
        vehicles: s.vehicles,
        policies: s.policies,
        users: [],
        drivers: role === 'admin' ? [{ id: 'demo-driver', name: 'Ali Raza', role: 'driver' }] : [],
        maintenance: staff ? s.maintenance : [],
        notifications: s.notifications.filter((n) => n.userId === id),
        bookings:
          role === 'driver'
            ? bookings.map(({ id, vehicleId, start, end, status }) => ({
                id,
                vehicleId,
                start,
                end,
                status,
                driver: true,
              }))
            : bookings,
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
      const result = mutate(s, body.action, body.payload, role, id);
      sessionStorage.setItem(key, JSON.stringify(s));
      return { ok: true, result };
    }
    default:
      throw Error('Unavailable in the public simulation.');
  }
}
export function resetDemo() {
  sessionStorage.removeItem(key);
  location.reload();
}
