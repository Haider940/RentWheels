import {
  SeasonalPricing,
  LongStayDiscount,
  PaymentFactory,
  VehicleFactory,
  BookingEvents,
} from './patterns.js';
export type Role = 'customer' | 'admin' | 'fleet_manager' | 'driver';
export type Vehicle = {
  id: string;
  name: string;
  type: string;
  rate: number;
  seats: number;
  transmission: string;
  image: string;
  photo?: string;
  year?: number;
  fuel?: string;
  description?: string;
  plate: string;
  km: number;
  serviceKm: number;
  serviceDate: string;
  active: boolean;
};
export type Booking = {
  id: string;
  userId: string;
  vehicleId: string;
  start: string;
  end: string;
  status: string;
  driver: boolean;
  driverId?: string;
  extras: string[];
  quote: any;
  payment: string;
  deposit: string;
  created: string;
  pickup?: any;
  returned?: any;
  refund?: number;
  revenue?: { at: string; rental: number; lateFee: number; total: number; vehicleName: string };
};
export type State = {
  vehicles: Vehicle[];
  bookings: Booking[];
  maintenance: any[];
  notifications: any[];
  policies: {
    deposit: number;
    lateHourly: number;
    season: number;
    discount: number;
    cancelHours: number;
    refundPercent: number;
    driverDaily: number;
    wifiDaily: number;
    childSeatDaily: number;
  };
};
export const seed = (): State => ({
  vehicles: [
    [
      'v1',
      'Toyota Fortuner',
      'SUV',
      22000,
      7,
      'photo-1519641471654-76ce0107ad1b',
      'LEA-2024',
      18300,
    ],
    [
      'v2',
      'Honda Civic RS',
      'Sedan',
      12000,
      5,
      'photo-1533473359331-0135ef1b58bf',
      'LEB-2025',
      24100,
    ],
    [
      'v3',
      'Toyota Corolla Altis',
      'Sedan',
      8500,
      5,
      'photo-1621007947382-bb3c3994e3fb',
      'LEC-2024',
      14200,
    ],
    ['v4', 'Kia Sportage', 'SUV', 16500, 5, 'photo-1511919884226-fd3cad34687c', 'LED-2025', 32100],
    [
      'v5',
      'Hyundai Grand Starex',
      'Van',
      18000,
      11,
      'photo-1552519507-da3b142c6e3d',
      'LEE-2024',
      11200,
    ],
    [
      'v6',
      'Suzuki Swift GLX',
      'Hatchback',
      6500,
      5,
      'photo-1503376780353-7e6692767b70',
      'LEF-2025',
      8300,
    ],
  ].map(([id, name, type, rate, seats, image, plate, km]) => ({
    id,
    name,
    type,
    rate,
    seats,
    image: `https://images.unsplash.com/${image}?auto=format&fit=crop&w=1000&q=80`,
    plate,
    km,
    transmission: 'Automatic',
    serviceKm: Number(km) - 1000,
    serviceDate: new Date().toISOString(),
    active: true,
  })) as Vehicle[],
  bookings: [],
  maintenance: [],
  notifications: [],
  policies: {
    deposit: 10000,
    lateHourly: 1000,
    season: 1,
    discount: 10,
    cancelHours: 24,
    refundPercent: 80,
    driverDaily: 2500,
    wifiDaily: 300,
    childSeatDaily: 500,
  },
});
export const overlaps = (a: string, b: string, c: string, d: string) =>
  new Date(a) < new Date(d) && new Date(c) < new Date(b);
export function dates(start: string, end: string) {
  if (
    !Number.isFinite(Date.parse(start)) ||
    !Number.isFinite(Date.parse(end)) ||
    Date.parse(end) <= Date.parse(start)
  )
    throw Error('Choose a valid pickup and return time.');
}
export function due(v: Vehicle) {
  return v.km - v.serviceKm >= 5000 || Date.now() - Date.parse(v.serviceDate) >= 90 * 86400000;
}
export function available(s: State, v: Vehicle, start: string, end: string) {
  return (
    v.active &&
    !due(v) &&
    !s.bookings.some(
      (b) =>
        b.vehicleId === v.id &&
        ['confirmed', 'active'].includes(b.status) &&
        (overlaps(start, end, b.start, b.end) ||
          (b.status === 'active' && Date.parse(b.end) < Date.now())),
    ) &&
    !s.maintenance.some(
      (m) => m.vehicleId === v.id && !m.completed && overlaps(start, end, m.start, m.end),
    )
  );
}
export function quote(
  s: State,
  v: Vehicle,
  start: string,
  end: string,
  driver: boolean,
  extras: string[],
) {
  dates(start, end);
  const days = Math.ceil((Date.parse(end) - Date.parse(start)) / 86400000);
  const rental = new SeasonalPricing(s.policies.season).apply(days * v.rate);
  const discount = new LongStayDiscount(days, s.policies.discount).apply(rental);
  const extra =
    days *
    extras.reduce(
      (n, x) =>
        n +
        (x === 'child_seat' ? s.policies.childSeatDaily : x === 'wifi' ? s.policies.wifiDaily : 0),
      0,
    );
  const driverFee = driver ? days * s.policies.driverDaily : 0;
  return {
    days,
    rate: v.rate,
    rental,
    discount,
    extras: extra,
    driver: driverFee,
    deposit: s.policies.deposit,
    total: rental - discount + extra + driverFee + s.policies.deposit,
  };
}
export function mutate(s: State, action: string, p: any, role: Role, userId: string) {
  const staff = role === 'admin' || role === 'fleet_manager';
  const requireRole = (ok: boolean) => {
    if (!ok) throw Error('You do not have permission for this action.');
  };
  const vehicle = () => {
    const v = s.vehicles.find((v) => v.id === p.vehicleId);
    if (!v) throw Error('Vehicle not found.');
    return v;
  };
  const events = new BookingEvents();
  events.subscribe((event) => s.notifications.push(event));
  const notify = (bookingId: string, message: string, owner = userId) =>
    events.publish({
      id: crypto.randomUUID(),
      userId: owner,
      bookingId,
      message,
      created: new Date().toISOString(),
    });
  if (action === 'book') {
    requireRole(role === 'customer');
    const v = vehicle();
    dates(p.start, p.end);
    if (Date.parse(p.start) < Date.now() - 60000) throw Error('Pickup must be in the future.');
    if (!available(s, v, p.start, p.end))
      throw Error('This vehicle is unavailable for those dates.');
    PaymentFactory.create(p.payment);
    const extras = [
      ...new Set<string>(
        (p.extras || []).filter((x: string) => ['wifi', 'child_seat'].includes(x)),
      ),
    ];
    const b: Booking = {
      id: crypto.randomUUID(),
      userId,
      vehicleId: v.id,
      start: p.start,
      end: p.end,
      status: 'confirmed',
      driver: !!p.driver,
      extras,
      quote: quote(s, v, p.start, p.end, !!p.driver, extras),
      payment: p.payment,
      deposit: 'held',
      created: new Date().toISOString(),
    };
    if (p.expectedTotal !== undefined && p.expectedTotal !== b.quote.total)
      throw Error('Pricing changed. Review a new quote before confirming.');
    s.bookings.push(b);
    notify(b.id, 'Booking confirmed. Your simulated payment has been recorded.');
    return b;
  }
  if (action === 'cancel') {
    const b = s.bookings.find((b) => b.id === p.id);
    if (!b) throw Error('Booking not found.');
    requireRole(role === 'admin' || b.userId === userId);
    if (b.status !== 'confirmed') throw Error('Only confirmed bookings can be cancelled.');
    const free = Date.parse(b.start) - Date.now() >= s.policies.cancelHours * 3600000;
    b.refund =
      b.quote.deposit +
      Math.round((b.quote.total - b.quote.deposit) * (free ? 1 : s.policies.refundPercent / 100));
    b.status = 'cancelled';
    b.deposit = 'refunded';
    notify(b.id, `Booking cancelled. Simulated refund: PKR ${b.refund}.`, b.userId);
    return b;
  }
  if (action === 'pickup' || action === 'return') {
    requireRole(staff);
    const b = s.bookings.find((b) => b.id === p.id);
    if (!b) throw Error('Booking not found.');
    const v = s.vehicles.find((v) => v.id === b.vehicleId)!;
    const km = Number(p.km),
      fuel = Number(p.fuel);
    if (!Number.isFinite(km) || km < v.km || !Number.isFinite(fuel) || fuel < 0 || fuel > 100)
      throw Error('Mileage must not decrease; fuel must be 0–100%.');
    if (action === 'pickup') {
      if (
        b.status !== 'confirmed' ||
        due(v) ||
        s.bookings.some((x) => x.id !== b.id && x.vehicleId === v.id && x.status === 'active') ||
        s.maintenance.some(
          (m) => m.vehicleId === v.id && !m.completed && overlaps(b.start, b.end, m.start, m.end),
        )
      )
        throw Error('Booking must be confirmed and vehicle serviced.');
      b.status = 'active';
      b.pickup = { km, fuel, notes: String(p.notes || ''), at: new Date().toISOString() };
    } else {
      if (b.status !== 'active') throw Error('Only active rentals can be returned.');
      const late = Math.max(0, Math.ceil((Date.now() - Date.parse(b.end)) / 3600000));
      b.returned = {
        km,
        fuel,
        notes: String(p.notes || ''),
        at: new Date().toISOString(),
        lateHours: late,
        penalty: late * s.policies.lateHourly,
      };
      const rental = b.quote.total - b.quote.deposit;
      b.revenue = {
        at: b.returned.at,
        rental,
        lateFee: b.returned.penalty,
        total: rental + b.returned.penalty,
        vehicleName: v.name,
      };
      b.status = 'completed';
      b.deposit = 'refund_pending';
      notify(
        b.id,
        `Return recorded. Late fee: PKR ${b.returned.penalty}. Deposit pending inspection.`,
        b.userId,
      );
    }
    v.km = km;
    return b;
  }
  if (action === 'service') {
    requireRole(staff);
    const v = vehicle();
    if (s.bookings.some((b) => b.vehicleId === v.id && b.status === 'active'))
      throw Error('Return the active rental before logging service.');
    const km = Number(p.km ?? v.km),
      cost = Number(p.cost ?? 0);
    const notes = String(p.notes ?? '').trim(),
      category = String(p.category ?? 'Routine service');
    if (!notes || notes.length > 1000)
      throw Error('Describe the work performed in 1–1,000 characters.');
    if (!Number.isSafeInteger(km) || km < v.km || km > 9999999)
      throw Error('Check the odometer reading.');
    if (!Number.isSafeInteger(cost) || cost < 0 || cost > 100000000)
      throw Error('Enter a valid service cost in whole rupees.');
    if (
      ![
        'Routine service',
        'Oil & filters',
        'Brakes',
        'Tyres',
        'Inspection',
        'Repair',
        'Other',
      ].includes(category)
    )
      throw Error('Choose a service type.');
    if (p.lastService && p.lastService !== v.serviceDate)
      throw Error('Service history changed. Refresh before recording another service.');
    const block = s.maintenance.find(
      (m) => m.id === p.blockId && m.vehicleId === v.id && !m.completed,
    );
    if (p.blockId && !block) throw Error('This appointment is no longer open.');
    const at = new Date().toISOString();
    if (block) Object.assign(block, { completed: true, completedAt: at });
    v.km = km;
    const reset = p.reset === undefined || p.reset === true || p.reset === 'yes';
    if (reset) {
      v.serviceDate = at;
      v.serviceKm = km;
    }
    const entry = {
      id: crypto.randomUUID(),
      vehicleId: v.id,
      completed: true,
      notes,
      category,
      cost,
      km,
      start: at,
      end: at,
      reset,
      recordedBy: userId,
      blockId: block?.id,
      workshop: String(p.workshop ?? '')
        .trim()
        .slice(0, 100),
    };
    s.maintenance.push(entry);
    return entry;
  }
  if (action === 'cancelBlock') {
    requireRole(staff);
    const block = s.maintenance.find((m) => m.id === p.id && !m.completed);
    if (!block) throw Error('This appointment is no longer open.');
    const reason = String(p.reason ?? '').trim();
    if (!reason || reason.length > 250)
      throw Error('Enter a cancellation reason of up to 250 characters.');
    Object.assign(block, {
      completed: true,
      cancelledAt: new Date().toISOString(),
      cancelledBy: userId,
      reason,
    });
    return block;
  }
  if (action === 'block') {
    requireRole(staff);
    const v = vehicle();
    dates(p.start, p.end);
    if (Date.parse(p.end) <= Date.now())
      throw Error('The maintenance window must end in the future.');
    if (
      s.maintenance.some(
        (m) => m.vehicleId === v.id && !m.completed && overlaps(p.start, p.end, m.start, m.end),
      )
    )
      throw Error('This window overlaps another maintenance block.');
    if (
      s.bookings.some(
        (b) =>
          b.vehicleId === v.id &&
          ['active', 'confirmed'].includes(b.status) &&
          overlaps(p.start, p.end, b.start, b.end),
      )
    )
      throw Error('Resolve overlapping bookings before scheduling maintenance.');
    s.maintenance.push({
      id: crypto.randomUUID(),
      vehicleId: v.id,
      start: p.start,
      end: p.end,
      recordedBy: userId,
      notes: String(p.notes || 'Maintenance')
        .trim()
        .slice(0, 1000),
      completed: false,
    });
    return v;
  }
  if (action === 'vehicle') {
    requireRole(role === 'admin');
    const rate = Number(p.rate);
    if (
      !String(p.name ?? '').trim() ||
      String(p.name).length > 100 ||
      !['SUV', 'Sedan', 'Van', 'Hatchback'].includes(p.type) ||
      !Number.isFinite(rate) ||
      rate <= 0
    )
      throw Error('Name, vehicle type and positive rate are required.');
    const prior = p.id ? s.vehicles.find((v) => v.id === p.id) : undefined;
    const seats = Number(p.seats ?? prior?.seats ?? VehicleFactory.category(p.type).seats);
    const year = p.year === '' ? undefined : Number(p.year ?? prior?.year ?? 0) || undefined;
    const transmission = p.transmission ?? prior?.transmission ?? 'Automatic';
    const fuel = p.fuel ?? prior?.fuel ?? 'Petrol';
    const description = String(p.description ?? prior?.description ?? '').trim();
    const photo = String(p.photo ?? prior?.photo ?? '');
    if (
      !Number.isInteger(seats) ||
      seats < 1 ||
      seats > 30 ||
      description.length > 600 ||
      !['Automatic', 'Manual'].includes(transmission) ||
      !['Petrol', 'Diesel', 'Hybrid', 'Electric', 'CNG'].includes(fuel)
    )
      throw Error('Invalid vehicle details.');
    if (
      (p.year || year) &&
      (!year || !Number.isInteger(year) || year < 1950 || year > new Date().getFullYear() + 1)
    )
      throw Error('Check the vehicle model year.');
    if (photo) {
      const base = process.env.SUPABASE_URL + '/storage/v1/object/public/rentwheels-cars/';
      const hosted =
        photo.startsWith(base) && /^[a-f0-9-]{36}\.(jpeg|png|webp)$/.test(photo.slice(base.length));
      const local =
        process.env.APP_MODE === 'demo' &&
        photo.length < 81000 &&
        /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(photo);
      if (!hosted && !local) throw Error('Please upload a valid vehicle photo.');
    }
    const details = { seats, year, transmission, fuel, description, photo };
    if (p.id) {
      const v = s.vehicles.find((v) => v.id === p.id);
      if (!v) throw Error('Vehicle not found.');
      Object.assign(v, {
        ...details,
        name: String(p.name).trim(),
        rate,
        type: p.type,
        active: !!p.active,
      });
      return v;
    }
    const plate = String(p.plate ?? '')
      .trim()
      .toUpperCase();
    if (!plate || s.vehicles.some((v) => v.plate.toUpperCase() === plate))
      throw Error('Enter a unique registration plate.');
    const v = {
      ...s.vehicles[0],
      id: crypto.randomUUID(),
      name: String(p.name).trim(),
      ...details,
      rate,
      type: p.type,
      plate,
      km: 0,
      serviceKm: 0,
      serviceDate: new Date().toISOString(),
      active: !!p.active,
    };
    s.vehicles.push(v);
    return v;
  }
  if (action === 'policies') {
    requireRole(role === 'admin');
    for (const key of Object.keys(s.policies) as (keyof State['policies'])[]) {
      const n = Number(p[key]);
      if (
        !Number.isFinite(n) ||
        n < 0 ||
        (['discount', 'refundPercent'].includes(key) && n > 100) ||
        (key === 'season' && n === 0)
      )
        throw Error('Invalid pricing policy.');
      s.policies[key] = n;
    }
    return s.policies;
  }
  if (action === 'assign') {
    requireRole(role === 'admin');
    const b = s.bookings.find((b) => b.id === p.id);
    if (!b || !b.driver || !['confirmed', 'active'].includes(b.status))
      throw Error('Select an upcoming driver-included booking.');
    if (!p.driverId) throw Error('Select a driver.');
    if (
      s.bookings.some(
        (x) =>
          x.id !== b.id &&
          x.driverId === p.driverId &&
          ['confirmed', 'active'].includes(x.status) &&
          overlaps(b.start, b.end, x.start, x.end),
      )
    )
      throw Error('Driver has an overlapping assignment.');
    b.driverId = p.driverId;
    return b;
  }
  if (action === 'deposit') {
    requireRole(staff);
    const b = s.bookings.find((b) => b.id === p.id);
    if (
      !b ||
      b.status !== 'completed' ||
      b.deposit !== 'refund_pending' ||
      !['refunded', 'withheld'].includes(p.status)
    )
      throw Error('Complete the rental before settling the deposit.');
    b.deposit = p.status;
    return b;
  }
  throw Error('Unknown operation.');
}
