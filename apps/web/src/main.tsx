import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createClient } from '@supabase/supabase-js';
import {
  ArrowUpRight,
  ArrowRight,
  Check,
  ChevronRight,
  CarFront,
  CalendarDays,
  Gauge,
  Users,
  ShieldCheck,
  Menu,
  X,
  LayoutDashboard,
  Wrench,
  Receipt,
  LogOut,
  MapPin,
  Star,
  Search,
  Bell,
  Plus,
  Settings,
  Wallet,
  AtSign,
} from 'lucide-react';
import { Feedback, VehicleDetails } from './CustomerFeatures';
import './style.css';
import { demoRequest, resetDemo } from './publicDemo';
declare const PUBLIC_SIMULATION: boolean;
const env = (import.meta as any).env;
const supabase =
  !PUBLIC_SIMULATION && env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY
    ? createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY)
    : null;
const money = (v: number) =>
  new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency: 'PKR',
    maximumFractionDigits: 0,
  }).format(v || 0);
const date = (s: string) =>
  new Date(s).toLocaleString('en-PK', {
    timeZone: 'Asia/Karachi',
    dateStyle: 'medium',
    timeStyle: 'short',
  });
const initialDate = (offset: number) => {
  const d = new Date(Date.now() + offset * 86400000);
  d.setHours(10, 0, 0, 0);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
function App({
  customerId,
  logout,
  client,
}: {
  customerId?: string;
  logout?: () => void;
  client?: import('@supabase/supabase-js').SupabaseClient;
}) {
  const [mode, setMode] = useState(''),
    [role, setRole] = useState('customer'),
    [page, setPage] = useState('discover'),
    [catalog, setCatalog] = useState<any[]>([]),
    [workspace, setWorkspace] = useState<any>(null),
    [start, setStart] = useState(initialDate(1)),
    [end, setEnd] = useState(initialDate(4)),
    [type, setType] = useState('All vehicles'),
    [search, setSearch] = useState(''),
    [bookingSearch, setBookingSearch] = useState(''),
    [maxPrice, setMaxPrice] = useState(''),
    [selected, setSelected] = useState<any>(null),
    [quote, setQuote] = useState<any>(null),
    [driver, setDriver] = useState(false),
    [extras, setExtras] = useState<string[]>([]),
    [payment, setPayment] = useState('cash'),
    [notice, setNotice] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [session, setSession] = useState<any>(null),
    [auth, setAuth] = useState(false),
    [signup, setSignup] = useState(false),
    [password, setPassword] = useState(''),
    [confirmPassword, setConfirmPassword] = useState(''),
    [mobile, setMobile] = useState(false),
    [editor, setEditor] = useState<any>(null),
    [reportStart, setReportStart] = useState(''),
    [reportEnd, setReportEnd] = useState('');
  async function request(path: string, body?: any) {
    if (PUBLIC_SIMULATION) return demoRequest(path, body, customerId!, client!);
    const r = await fetch('/api/' + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        'Content-Type': 'application/json',
        'X-Demo-Role': role,
        ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const d = await r.json();
    if (!r.ok) throw Error(d.message || 'Request failed');
    return d;
  }
  const refreshId = React.useRef(0);
  async function refresh() {
    const id = ++refreshId.current;
    try {
      const c = await request(
        `catalog?start=${encodeURIComponent(new Date(start).toISOString())}&end=${encodeURIComponent(new Date(end).toISOString())}`,
      );
      if (id !== refreshId.current) return;
      setMode(c.mode);
      setCatalog(c.vehicles);
      if (c.mode === 'demo' || session) {
        const w = await request('workspace');
        if (id !== refreshId.current) return;
        setWorkspace(w);
        if (c.mode !== 'demo' && role !== w.role) {
          setRole(w.role);
          navigate(w.role === 'customer' ? 'discover' : 'dashboard');
        }
      } else setWorkspace(null);
    } catch (e: any) {
      if (id === refreshId.current) setError(e.message);
    }
  }
  useEffect(() => {
    if (supabase) {
      let userId: string | undefined;
      const { data } = supabase.auth.onAuthStateChange((_e, s) => {
        if (userId !== s?.user.id) {
          userId = s?.user.id;
          ++refreshId.current;
          setWorkspace(null);
          setEditor(null);
          setSelected(null);
          setRole('customer');
          navigate('discover');
        }
        setSession(s);
      });
      return () => data.subscription.unsubscribe();
    }
  }, []);
  useEffect(() => {
    refresh();
    // Supabase returns the role with the workspace. Only demo role switches need a reload.
  }, [mode === 'demo' ? role : 'customer', session]);
  useEffect(() => {
    if (!selected) return;
    let current = true;
    setQuote(null);
    request('quote', {
      vehicleId: selected.id,
      start: new Date(start).toISOString(),
      end: new Date(end).toISOString(),
      driver,
      extras,
    })
      .then((q) => {
        if (current) setQuote(q);
      })
      .catch((e) => setError(e.message));
    return () => {
      current = false;
    };
  }, [selected, start, end, driver, extras]);
  async function act(action: string, payload: any) {
    setBusy(true);
    setError('');
    try {
      const result = await request('action', { action, payload });
      await refresh();
      setNotice(
        action === 'book'
          ? 'Your journey is reserved. Simulated payment recorded.'
          : 'Changes saved successfully.',
      );
      return result;
    } catch (e: any) {
      setError(e.message);
      return null;
    } finally {
      setBusy(false);
    }
  }
  const staff = ['admin', 'fleet_manager'].includes(role);
  const filtered = catalog.filter(
    (v) =>
      (type === 'All vehicles' || v.type === type) &&
      v.name.toLowerCase().includes(search.toLowerCase()) &&
      (!maxPrice || v.rate <= Number(maxPrice)),
  );
  const vehicles = workspace?.vehicles || catalog,
    bookings = workspace?.bookings || [];
  const vehicle = (id: string) => vehicles.find((v: any) => v.id === id);
  const [fleetQuery, setFleetQuery] = useState(''),
    [fleetFilter, setFleetFilter] = useState('All vehicles');
  const fleet = (staff && page === 'fleet' ? vehicles : []).map((v: any) => ({
    ...v,
    ...serviceStatus(v, workspace?.maintenance || [], bookings),
  }));
  const matches = (v: any) =>
    (v.name + ' ' + v.plate).toLowerCase().includes(fleetQuery.trim().toLowerCase());
  const visibleFleet = fleet.filter(
    (v: any) =>
      matches(v) &&
      (fleetFilter === 'All vehicles' ||
        v.health === fleetFilter ||
        (fleetFilter === 'Scheduled' && v.open.length)),
  );
  const history =
    workspace?.maintenance.filter((m: any) =>
      visibleFleet.some((v: any) => v.id === m.vehicleId),
    ) || [];
  const bookingQuery = bookingSearch.trim().toLowerCase();
  const filteredBookings = bookings.filter((b: any) => {
    if (!bookingQuery) return true;
    const vehicleName = vehicle(b.vehicleId)?.name || '';
    const searchable = [
      vehicleName,
      b.id,
      b.status,
      b.payment,
      b.driver ? 'with driver' : 'self drive',
      b.deposit,
      date(b.start),
      date(b.end),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return searchable.includes(bookingQuery);
  });
  useEffect(() => {
    if (!session || mode !== 'supabase') return;
    const check = () => {
      if (!document.hidden && !busy && !editor && !selected && page !== 'settings') void refresh();
    };
    window.addEventListener('focus', check);
    const timer = window.setInterval(check, 60000);
    return () => {
      window.removeEventListener('focus', check);
      window.clearInterval(timer);
    };
  }, [session, mode, page, busy, editor, selected, start, end, role]);
  function navigate(p: string) {
    if (PUBLIC_SIMULATION && !['discover', 'bookings', 'feedback'].includes(p)) return;
    if (mode === 'supabase' && !session && p !== 'discover') {
      setAuth(true);
      return;
    }
    setPage(p);
    setMobile(false);
    setError('');
  }
  function reserve(v: any) {
    if (mode !== 'demo' && !session) {
      setAuth(true);
      return;
    }
    setSelected(v);
    setDriver(false);
    setExtras([]);
    setQuote(null);
  }
  function formValues(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    return Object.fromEntries(new FormData(e.currentTarget));
  }
  const nav =
    role === 'customer'
      ? [
          ['discover', 'Discover'],
          ['bookings', 'My bookings'],
          ['feedback', 'Reviews & wishlist'],
        ]
      : role === 'driver'
        ? [
            ['dashboard', 'Overview'],
            ['bookings', 'My assignments'],
          ]
        : [
            ['dashboard', 'Overview'],
            ['bookings', 'Bookings'],
            ['fleet', 'Fleet & maintenance'],
            ...(role === 'admin'
              ? [
                  ['revenue', 'Revenue'],
                  ['reports', 'Reports'],
                  ['feedback', 'Feedback'],
                  ['settings', 'Pricing & team'],
                ]
              : []),
          ];
  return (
    <>
      <div className="demo-strip">
        <span className="dot" />
        {PUBLIC_SIMULATION
          ? 'DEMO · Simulated bookings & payments · This tab only'
          : mode === 'demo'
            ? 'INTERACTIVE DEMO · Simulated payments · Local demo identities'
            : mode === 'supabase'
              ? 'SUPABASE CONNECTED · Payments are simulated'
              : 'Connecting to RentWheels…'}
        <span>PAKISTAN · PKR</span>
      </div>
      <header>
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            navigate(role === 'customer' ? 'discover' : 'dashboard');
          }}
        >
          <span className="brand-icon">
            <CarFront size={25} />
          </span>
          RENT<span>WHEELS</span>
          <i />
        </a>
        <nav className={mobile ? 'open' : ''}>
          {nav.map(([p, label]) => (
            <button className={page === p ? 'nav-active' : ''} onClick={() => navigate(p)} key={p}>
              {label}
            </button>
          ))}
        </nav>
        <div className="header-actions">
          {PUBLIC_SIMULATION ? (
            <button className="icon-btn" title="Sign out" aria-label="Sign out" onClick={logout}>
              <LogOut size={18} />
            </button>
          ) : mode === 'demo' ? (
            <label className="role-select">
              <Users size={14} />
              <select
                aria-label="Demo role"
                value={role}
                onChange={(e) => {
                  setWorkspace(null);
                  setRole(e.target.value);
                  setPage(e.target.value === 'customer' ? 'discover' : 'dashboard');
                }}
              >
                {['customer', 'admin', 'fleet_manager', 'driver'].map((r) => (
                  <option key={r} value={r}>
                    {r.replace('_', ' ')}
                  </option>
                ))}
              </select>
            </label>
          ) : session ? (
            <button className="icon-btn" title="Sign out" onClick={() => supabase?.auth.signOut()}>
              <LogOut size={18} />
            </button>
          ) : (
            <button className="button small" onClick={() => setAuth(true)}>
              Sign in <ArrowUpRight size={15} />
            </button>
          )}
          <button
            className="menu icon-btn"
            onClick={() => setMobile(!mobile)}
            aria-label="Toggle navigation"
          >
            <Menu />
          </button>
        </div>
      </header>
      {error && (
        <div className="alert error" role="alert">
          {error}
          <button onClick={() => setError('')} aria-label="Dismiss error">
            <X size={16} />
          </button>
        </div>
      )}
      {notice && (
        <div className="alert success" role="status">
          <Check size={18} />
          {notice}
          <button onClick={() => setNotice('')} aria-label="Dismiss notice">
            <X size={16} />
          </button>
        </div>
      )}
      {page === 'discover' ? (
        <>
          <section className="hero">
            <div className="hero-shade" />
            <div className="hero-content">
              <div className="eyebrow">
                <span /> THE ROAD IS YOURS
              </div>
              <h1>
                A better class
                <br />
                of <em>journey.</em>
              </h1>
              <p>
                Exceptional cars. Effortless rentals.
                <br />
                Discover Pakistan on your own terms.
              </p>
              <button
                className="button"
                onClick={() =>
                  document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' })
                }
              >
                Explore the collection <ArrowUpRight size={19} />
              </button>
              <div className="hero-proof">
                <div className="stars">★★★★★</div>
                <span>Built for memorable journeys</span>
              </div>
            </div>
            <div className="hero-caption">
              <span>THE ART OF MOVING FORWARD</span>
              <b>
                PAKISTAN <i>EDITION</i>
              </b>
            </div>
          </section>
          <section className="search-wrap">
            <form
              className="search-bar"
              onSubmit={(e) => {
                e.preventDefault();
                refresh();
                document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              <label>
                <span>
                  <MapPin size={14} /> PICKUP LOCATION
                </span>
                <strong>Lahore, Pakistan</strong>
                <small>Single location · by appointment</small>
              </label>
              <label>
                <span>
                  <CalendarDays size={14} /> PICKUP DATE & TIME
                </span>
                <input
                  aria-label="Pickup date and time"
                  type="datetime-local"
                  required
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                />
              </label>
              <label>
                <span>
                  <CalendarDays size={14} /> RETURN DATE & TIME
                </span>
                <input
                  aria-label="Return date and time"
                  type="datetime-local"
                  required
                  value={end}
                  min={start}
                  onChange={(e) => setEnd(e.target.value)}
                />
              </label>
              <button className="button" type="submit">
                <Search size={18} /> Find your drive
              </button>
            </form>
          </section>
          <section className="benefits">
            <div>
              <ShieldCheck />
              <span>
                <strong>Confidence, included</strong>
                <small>Transparent pricing. No surprises.</small>
              </span>
            </div>
            <div>
              <CarFront />
              <span>
                <strong>Carefully maintained</strong>
                <small>Service-aware fleet, every time.</small>
              </span>
            </div>
            <div>
              <Wallet />
              <span>
                <strong>Your way to pay</strong>
                <small>Cash, bank, card & mobile wallet.</small>
              </span>
            </div>
          </section>
          <main id="collection">
            <div className="section-heading">
              <div>
                <div className="eyebrow">CURATED FOR YOUR JOURNEY</div>
                <h2>
                  Find your perfect drive<span>.</span>
                </h2>
              </div>
              <span className="muted">From everyday escapes to extraordinary arrivals.</span>
            </div>
            <div className="filter-row">
              <div className="tabs">
                {['All vehicles', 'Sedan', 'SUV', 'Hatchback', 'Van'].map((t) => (
                  <button key={t} onClick={() => setType(t)} className={type === t ? 'active' : ''}>
                    {t}
                  </button>
                ))}
              </div>
              <div className="inline-filters">
                <input
                  aria-label="Search car"
                  placeholder="Search collection…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <input
                  type="number"
                  aria-label="Maximum daily price"
                  placeholder="Max PKR/day"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                />
              </div>
            </div>
            <div className="result-count">
              {filtered.length} vehicles in the collection{' '}
              <span>Rates per 24-hour rental day · Availability checked on search</span>
            </div>
            <div className="car-grid">
              {filtered.map((v, i) => (
                <article className="car-card" key={v.id}>
                  <div className="car-image">
                    <Photo vehicle={v} />
                    <span className="car-tag">
                      {v.type === 'SUV'
                        ? 'PREMIUM SELECTION'
                        : i === 1
                          ? 'CUSTOMER FAVORITE'
                          : v.type.toUpperCase()}
                    </span>
                    <span className={'availability ' + (!v.available ? 'unavailable' : '')}>
                      <i />
                      {v.available ? 'Available' : 'Unavailable'}
                    </span>
                  </div>
                  <div className="car-info">
                    <div className="car-title">
                      <div>
                        <small>
                          {v.year} {v.type} COLLECTION
                        </small>
                        <h3>{v.name}</h3>
                      </div>
                      <span className="rating">
                        <Star size={13} fill="currentColor" /> 4.9 <small>DEMO</small>
                      </span>
                    </div>
                    <div className="specs">
                      <span>
                        <Users size={15} />
                        {v.seats} seats
                      </span>
                      <span>
                        <Gauge size={15} />
                        {v.transmission}
                      </span>
                      <span>
                        <CarFront size={15} />
                        {v.fuel || 'Petrol'}
                      </span>
                    </div>
                    {v.description && <p className="car-description">{v.description}</p>}
                    <div className="car-bottom">
                      <div>
                        <strong>{money(v.rate)}</strong>
                        <small> / day</small>
                      </div>
                      <button
                        aria-label={`Book ${v.name}`}
                        disabled={!v.available}
                        onClick={() => reserve(v)}
                      >
                        <ArrowUpRight size={21} />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            {!filtered.length && (
              <Empty
                title="No cars match your search"
                text="Try another vehicle type or a higher daily budget."
              />
            )}
            <p className="image-note">
              Some images are illustrations. Ratings are demo content. Confirm the exact vehicle
              with the operator.
            </p>
          </main>
          <section className="journey-banner">
            <div>
              <div className="eyebrow">LESS PLANNING. MORE LIVING.</div>
              <h2>
                Your next chapter
                <br />
                starts with a key.
              </h2>
              <p>From city streets to mountain roads, make it a journey worth taking.</p>
            </div>
            <button
              className="button"
              onClick={() => {
                setType('All vehicles');
                document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              Choose your car <ArrowUpRight size={18} />
            </button>
          </section>
        </>
      ) : (
        <main className="workspace">
          <div className="section-heading">
            <div>
              <div className="eyebrow">YOUR RENTWHEELS WORKSPACE · {role.replace('_', ' ')}</div>
              <h2>
                {page === 'feedback'
                  ? role === 'admin'
                    ? 'Customer feedback'
                    : 'Reviews & wishlist'
                  : page === 'dashboard'
                    ? 'Every journey, in view.'
                    : page === 'bookings'
                      ? role === 'customer'
                        ? 'Your journeys.'
                        : role === 'driver'
                          ? 'Your assignments.'
                          : 'Booking operations.'
                      : page === 'fleet'
                        ? 'A fleet in fine form.'
                        : page === 'revenue'
                          ? 'Revenue'
                          : page === 'reports'
                            ? 'Performance, made clear.'
                            : 'The details that drive it.'}
              </h2>
            </div>
            <span className="workspace-symbol">
              {page === 'fleet' ? (
                <Wrench />
              ) : page === 'bookings' ? (
                <CalendarDays />
              ) : (
                <LayoutDashboard />
              )}
            </span>
          </div>
          {!workspace ? (
            <Empty
              title="Sign in to continue"
              text="Your bookings and workspace are available after signing in."
              action={() => setAuth(true)}
              label="Sign in"
            />
          ) : (
            <>
              {page === 'feedback' && ['customer', 'admin'].includes(role) && (
                <Feedback
                  db={PUBLIC_SIMULATION ? client : mode === 'supabase' ? supabase : null}
                  admin={role === 'admin'}
                  users={workspace.users}
                  vehicles={vehicles}
                />
              )}
              {page === 'dashboard' && (
                <>
                  <div className="stats">
                    {[
                      ['Total bookings', bookings.length],
                      ['On the road', bookings.filter((b: any) => b.status === 'active').length],
                      ['Upcoming', bookings.filter((b: any) => b.status === 'confirmed').length],
                      ...(staff ? [['Fleet vehicles', vehicles.length]] : []),
                    ].map(([k, v]) => (
                      <div className="stat" key={k}>
                        <small>{k}</small>
                        <strong>{v}</strong>
                        <span>Current workspace</span>
                      </div>
                    ))}
                  </div>
                  <div className="dashboard-grid">
                    <section className="panel">
                      <h3>Operations at a glance</h3>
                      {bookings
                        .slice(-5)
                        .reverse()
                        .map((b: any) => (
                          <div className="list-row" key={b.id}>
                            <CarFront size={19} />
                            <div>
                              <strong>{vehicle(b.vehicleId)?.name}</strong>
                              <small>{date(b.start)}</small>
                            </div>
                            <Badge text={b.status} />
                          </div>
                        ))}
                      {!bookings.length && (
                        <Empty title="A fresh start" text="New reservations will appear here." />
                      )}
                      <button className="text-button" onClick={() => navigate('bookings')}>
                        View all bookings <ArrowRight size={15} />
                      </button>
                    </section>
                    <section className="panel">
                      <h3>
                        <Bell size={17} /> Activity & reminders
                      </h3>
                      {[...workspace.reminders, ...workspace.notifications.slice(-6).reverse()].map(
                        (n: any, i: number) => (
                          <div className="notification" key={n.id + i}>
                            <span className="dot" />
                            {n.message}
                          </div>
                        ),
                      )}
                      {!workspace.reminders.length && !workspace.notifications.length && (
                        <p className="muted">
                          You’re all caught up. Return reminders appear here within 24 hours of the
                          due time.
                        </p>
                      )}
                      {staff &&
                        vehicles
                          .filter(
                            (v: any) =>
                              v.km - v.serviceKm >= 5000 ||
                              Date.now() - Date.parse(v.serviceDate) >= 90 * 86400000,
                          )
                          .map((v: any) => (
                            <p className="warning" key={v.id}>
                              {v.name} needs service and is blocked from new bookings.
                            </p>
                          ))}
                    </section>
                  </div>
                </>
              )}
              {page === 'bookings' && (
                <>
                  {bookings.length === 0 ? (
                    <Empty
                      title={role === 'driver' ? 'No assigned trips yet' : 'No journeys yet'}
                      text={
                        role === 'customer'
                          ? 'Your next adventure is waiting. Choose a car to get started.'
                          : 'Reservations and assignments will appear here.'
                      }
                      action={role === 'customer' ? () => navigate('discover') : undefined}
                      label="Explore cars"
                    />
                  ) : (
                    <>
                      <div className="booking-search">
                        <label>
                          <span>
                            <Search size={15} /> Search bookings
                          </span>
                          <input
                            type="search"
                            value={bookingSearch}
                            onChange={(e) => setBookingSearch(e.target.value)}
                            placeholder="Search car, status, reference, payment…"
                            aria-label="Search bookings"
                          />
                        </label>
                        {bookingSearch && (
                          <small className="muted">
                            {filteredBookings.length} result
                            {filteredBookings.length === 1 ? '' : 's'}
                          </small>
                        )}
                      </div>
                      {filteredBookings.length === 0 ? (
                        <Empty
                          title="No matching bookings"
                          text="Try a different vehicle name, booking status, or reference."
                          action={() => setBookingSearch('')}
                          label="Clear search"
                        />
                      ) : (
                        <div className="booking-list">
                          {[...filteredBookings].reverse().map((b: any) => (
                            <article className="booking-card" key={b.id}>
                              <Photo vehicle={vehicle(b.vehicleId)} />
                              <div className="booking-main">
                                <div className="car-title">
                                  <h3>{vehicle(b.vehicleId)?.name}</h3>
                                  <Badge text={b.status} />
                                </div>
                                <small className="muted">
                                  REF {b.id.slice(0, 8).toUpperCase()}
                                </small>
                                <p>
                                  {date(b.start)} <ArrowRight size={14} /> {date(b.end)}
                                </p>
                                <div className="booking-meta">
                                  <span>{b.driver ? 'With driver' : 'Self drive'}</span>
                                  {b.quote && (
                                    <span>
                                      {money(b.quote.total)} · {b.payment.replace('_', ' ')}
                                    </span>
                                  )}
                                  {b.deposit && <span>Deposit: {b.deposit.replace('_', ' ')}</span>}
                                </div>
                                {b.returned && (
                                  <p>
                                    Late fee: {money(b.returned.penalty)} · {b.returned.lateHours}{' '}
                                    extra hours
                                  </p>
                                )}
                                {b.refund !== undefined && (
                                  <p>Simulated refund: {money(b.refund)}</p>
                                )}
                                {b.pickup && (
                                  <small>
                                    Pickup: {b.pickup.km} km · Fuel {b.pickup.fuel}% ·{' '}
                                    {b.pickup.notes}
                                  </small>
                                )}
                                {b.returned && (
                                  <small>
                                    Return: {b.returned.km} km · Fuel {b.returned.fuel}% ·{' '}
                                    {b.returned.notes}
                                  </small>
                                )}
                                <div className="booking-actions">
                                  {(role === 'customer' || role === 'admin') &&
                                    b.status === 'confirmed' && (
                                      <button
                                        className="outline small"
                                        disabled={busy}
                                        onClick={() => setEditor({ kind: 'cancel', booking: b })}
                                      >
                                        Cancel booking
                                      </button>
                                    )}
                                  {staff && ['confirmed', 'active'].includes(b.status) && (
                                    <button
                                      className="button small"
                                      onClick={() =>
                                        setEditor({
                                          kind: b.status === 'confirmed' ? 'pickup' : 'return',
                                          booking: b,
                                        })
                                      }
                                    >
                                      {b.status === 'confirmed' ? 'Record pickup' : 'Record return'}
                                    </button>
                                  )}
                                  {role === 'admin' &&
                                    b.driver &&
                                    ['confirmed', 'active'].includes(b.status) && (
                                      <select
                                        aria-label="Assign driver"
                                        value={b.driverId || ''}
                                        onChange={(e) =>
                                          act('assign', { id: b.id, driverId: e.target.value })
                                        }
                                      >
                                        <option value="">Assign driver</option>
                                        {workspace.drivers.map((d: any) => (
                                          <option value={d.id} key={d.id}>
                                            {d.name}
                                          </option>
                                        ))}
                                      </select>
                                    )}
                                  {staff &&
                                    b.status === 'completed' &&
                                    b.deposit === 'refund_pending' && (
                                      <>
                                        <button
                                          className="outline small"
                                          onClick={() =>
                                            act('deposit', { id: b.id, status: 'refunded' })
                                          }
                                        >
                                          Refund deposit
                                        </button>
                                        <button
                                          className="outline small"
                                          onClick={() =>
                                            act('deposit', { id: b.id, status: 'withheld' })
                                          }
                                        >
                                          Withhold deposit
                                        </button>
                                      </>
                                    )}
                                </div>
                              </div>
                            </article>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
              {page === 'fleet' && staff && (
                <>
                  <div className="toolbar">
                    <p className="muted">
                      Service interval: 5,000 km or 90 days. Overdue vehicles are blocked
                      automatically.
                    </p>
                    {role === 'admin' && (
                      <button
                        className="button small"
                        onClick={() => setEditor({ kind: 'vehicle' })}
                      >
                        <Plus size={16} /> Add vehicle
                      </button>
                    )}
                  </div>
                  <div className="fleet-tools">
                    <input
                      type="search"
                      aria-label="Search fleet"
                      placeholder="Search model or plate"
                      value={fleetQuery}
                      onChange={(e) => setFleetQuery(e.target.value)}
                    />
                    <div className="fleet-filters">
                      {['All vehicles', 'Due now', 'Due soon', 'Scheduled', 'On rent'].map((f) => (
                        <button
                          key={f}
                          aria-pressed={fleetFilter === f}
                          onClick={() => setFleetFilter(f)}
                        >
                          {f}{' '}
                          <b>
                            {
                              fleet.filter(
                                (v: any) =>
                                  matches(v) &&
                                  (f === 'All vehicles' ||
                                    (f === 'Scheduled' ? v.open.length : v.health === f)),
                              ).length
                            }
                          </b>
                        </button>
                      ))}
                    </div>
                  </div>
                  {!visibleFleet.length && (
                    <p className="panel">No vehicles match these filters.</p>
                  )}
                  <div className="fleet-grid">
                    {visibleFleet.map((v: any) => (
                      <section className="panel fleet-card" key={v.id}>
                        <Photo vehicle={v} />
                        <div className="car-title">
                          <h3>{v.name}</h3>
                          <span className={'health ' + (v.due ? 'urgent' : v.soon ? 'soon' : '')}>
                            {v.health}
                          </span>
                        </div>
                        <p className="muted">
                          {v.plate} · {v.type} · {money(v.rate)}/day {!v.active && ' · Hidden'}
                        </p>
                        <div
                          className={'service-meter ' + (v.due ? 'urgent' : v.soon ? 'soon' : '')}
                        >
                          <span style={{ width: `${v.progress}%` }} />
                        </div>
                        <div className="list-row">
                          <small>{v.km.toLocaleString()} km odometer</small>
                          <small>
                            {v.remaining < 0
                              ? -v.remaining + ' km overdue'
                              : v.remaining + ' km left'}
                          </small>
                        </div>
                        <small>Last interval reset: {date(v.serviceDate)}</small>
                        <small>
                          Next service by {v.deadline} or{' '}
                          {Number(v.serviceKm + 5000).toLocaleString()} km
                        </small>
                        {v.open.map((m: any) => (
                          <div key={m.id} className="appointment">
                            <b>
                              {Date.parse(m.end) < Date.now()
                                ? 'Review overdue'
                                : Date.parse(m.start) <= Date.now()
                                  ? 'In workshop'
                                  : 'Scheduled'}
                            </b>{' '}
                            · {date(m.start)}
                            <br />
                            {m.notes}
                            <button
                              className="text-button"
                              onClick={() => {
                                setError('');
                                setEditor({ kind: 'cancelBlock', block: m, vehicle: v });
                              }}
                            >
                              Cancel block
                            </button>
                          </div>
                        ))}
                        <div className="booking-actions">
                          <button
                            className="outline small"
                            disabled={v.onRent}
                            title={v.onRent ? 'Return the vehicle first' : undefined}
                            onClick={() => {
                              setError('');
                              setEditor({ kind: 'service', vehicle: v });
                            }}
                          >
                            Log service
                          </button>
                          <button
                            className="outline small"
                            onClick={() => {
                              setError('');
                              setEditor({ kind: 'block', vehicle: v });
                            }}
                          >
                            Schedule block
                          </button>
                          {role === 'admin' && (
                            <button
                              className="text-button"
                              onClick={() => setEditor({ kind: 'vehicle', vehicle: v })}
                            >
                              Edit
                            </button>
                          )}
                        </div>
                      </section>
                    ))}
                  </div>
                  <section className="panel">
                    <h3>Maintenance history & scheduled blocks</h3>
                    {history.length ? (
                      history
                        .slice()
                        .reverse()
                        .map((m: any) => (
                          <div className="list-row" key={m.id}>
                            <div>
                              <strong>{vehicle(m.vehicleId)?.name}</strong>
                              <small>
                                {m.category && (
                                  <b>
                                    {m.category} · {money(m.cost)} · {m.km.toLocaleString()} km{' '}
                                    {m.workshop && ' · ' + m.workshop}
                                    <br />
                                  </b>
                                )}
                                {m.notes} {m.reason && ' · Cancelled: ' + m.reason} ·{' '}
                                {date(m.start)} {m.end !== m.start && ' – ' + date(m.end)}
                              </small>
                            </div>
                            <Badge
                              text={
                                m.cancelledAt
                                  ? 'cancelled'
                                  : m.completed
                                    ? 'completed'
                                    : 'scheduled'
                              }
                            />
                          </div>
                        ))
                    ) : (
                      <p className="muted">No maintenance records for the current selection.</p>
                    )}
                  </section>
                </>
              )}
              {page === 'revenue' && role === 'admin' && (
                <Revenue bookings={bookings} vehicles={vehicles} />
              )}
              {page === 'reports' && role === 'admin' && (
                <>
                  <div className="toolbar">
                    <label>
                      From
                      <input
                        type="date"
                        value={reportStart}
                        onChange={(e) => setReportStart(e.target.value)}
                      />
                    </label>
                    <label>
                      Through
                      <input
                        type="date"
                        value={reportEnd}
                        onChange={(e) => setReportEnd(e.target.value)}
                      />
                    </label>
                    <button
                      className="outline small"
                      onClick={() => {
                        const rows = reportRows(bookings, vehicles, reportStart, reportEnd);
                        const csv = [
                          'Vehicle,Bookings,Rental revenue PKR,Utilization percent',
                          ...rows.map(
                            (r: any) =>
                              `${csvField(r.name)},${r.count},${r.revenue},${r.utilization}`,
                          ),
                        ].join('\n');
                        const a = document.createElement('a');
                        a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
                        a.download = 'rentwheels-report.csv';
                        a.click();
                        URL.revokeObjectURL(a.href);
                      }}
                    >
                      Export CSV
                    </button>
                  </div>
                  <div className="stats">
                    {[
                      [
                        'Rental revenue',
                        money(
                          reportRows(bookings, vehicles, reportStart, reportEnd).reduce(
                            (s: number, r: any) => s + r.revenue,
                            0,
                          ),
                        ),
                      ],
                      [
                        'Completed rentals',
                        bookings.filter(
                          (b: any) =>
                            b.status === 'completed' && inReport(b, reportStart, reportEnd),
                        ).length,
                      ],
                      [
                        'Held deposits',
                        money(
                          bookings
                            .filter((b: any) => b.deposit === 'held')
                            .reduce((n: number, b: any) => n + b.quote.deposit, 0),
                        ),
                      ],
                    ].map(([k, v]) => (
                      <div className="stat" key={k}>
                        <small>{k}</small>
                        <strong>{v}</strong>
                      </div>
                    ))}
                  </div>
                  <section className="panel">
                    <h3>Vehicle performance</h3>
                    <p className="muted">
                      Revenue uses completed rental return dates and excludes deposits. Utilization
                      uses reserved hours overlapping the selected period. Held deposits show the
                      current balance.
                    </p>
                    <div className="table-scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>Vehicle</th>
                            <th>Completed rentals</th>
                            <th>Rental revenue</th>
                            <th>Utilization</th>
                          </tr>
                        </thead>
                        <tbody>
                          {reportRows(bookings, vehicles, reportStart, reportEnd).map((r: any) => (
                            <tr key={r.name}>
                              <td>{r.name}</td>
                              <td>{r.count}</td>
                              <td>{money(r.revenue)}</td>
                              <td>
                                <div className="util">
                                  <span style={{ width: r.utilization + '%' }} />
                                </div>
                                {r.utilization}%
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </>
              )}
              {page === 'settings' && role === 'admin' && (
                <div className="dashboard-grid">
                  <section className="panel">
                    <h3>
                      <Settings size={18} /> Pricing & cancellation policies
                    </h3>
                    <p className="muted">
                      Changes affect new quotes. Confirmed bookings retain their price.
                    </p>
                    <form
                      key={JSON.stringify(workspace.policies)}
                      className="form-grid"
                      onSubmit={(e) => act('policies', formValues(e))}
                    >
                      {Object.entries(workspace.policies).map(([k, v]) => (
                        <label key={k}>
                          {
                            (
                              {
                                deposit: 'Security deposit (PKR)',
                                lateHourly: 'Late return / hour (PKR)',
                                season: 'Season multiplier',
                                discount: '7+ day discount (%)',
                                cancelHours: 'Free cancellation notice (hours)',
                                refundPercent: 'Late cancellation refund (%)',
                                driverDaily: 'Driver per day (PKR)',
                                wifiDaily: 'Wi-Fi per day (PKR)',
                                childSeatDaily: 'Child seat per day (PKR)',
                              } as any
                            )[k]
                          }
                          <input
                            name={k}
                            type="number"
                            min="0"
                            step={k === 'season' ? '0.1' : '1'}
                            defaultValue={v as number}
                            required
                          />
                        </label>
                      ))}
                      <button disabled={busy} className="button">
                        Save policies <Check size={16} />
                      </button>
                    </form>
                  </section>
                  <section className="panel">
                    <h3>
                      <Users size={18} /> Team & access
                    </h3>
                    {mode === 'demo' ? (
                      <p className="muted">
                        Use the role selector to explore all four demo identities. In Supabase mode,
                        registered accounts appear here for an administrator to assign roles.
                      </p>
                    ) : (
                      workspace.users.map((u: any) => (
                        <div key={u.id} className="list-row">
                          <span>{u.name || u.id.slice(0, 8)}</span>
                          <select
                            aria-label={`Role for ${u.name}`}
                            disabled={u.id === workspace.userId}
                            value={u.role}
                            onChange={async (e) => {
                              try {
                                await request('role', { id: u.id, role: e.target.value });
                                refresh();
                                setNotice('Account role updated.');
                              } catch (e: any) {
                                setError(e.message);
                              }
                            }}
                          >
                            {['customer', 'admin', 'fleet_manager', 'driver'].map((r) => (
                              <option key={r}>{r}</option>
                            ))}
                          </select>
                        </div>
                      ))
                    )}
                    <h3 className="spaced">Payment methods</h3>
                    <p className="muted">
                      Cash, bank transfer, card, and mobile wallet are recorded as simulated
                      payments. No bank or card details are collected.
                    </p>
                  </section>
                </div>
              )}
              {role === 'customer' && (
                <section className="panel spaced">
                  <h3>
                    <Bell size={17} /> Your notifications
                  </h3>
                  {[...workspace.reminders, ...workspace.notifications].map((n: any, i: number) => (
                    <div className="notification" key={n.id + i}>
                      {n.message}
                    </div>
                  ))}
                  {!workspace.notifications.length && !workspace.reminders.length && (
                    <p className="muted">
                      Booking confirmations and 24-hour return reminders will appear here.
                    </p>
                  )}
                </section>
              )}
            </>
          )}
        </main>
      )}
      <footer>
        <div>
          <a className="brand" href="#">
            RENT<span>WHEELS</span>
            <i />
          </a>
          <p>Exceptional cars. Unforgettable journeys.</p>
        </div>
        <div>
          <span>Lahore, Pakistan</span>
          {PUBLIC_SIMULATION ? (
            <button
              className="text-button"
              onClick={() => {
                if (window.confirm('Clear your demo bookings in this tab?')) resetDemo(customerId!);
              }}
            >
              Reset demo data
            </button>
          ) : (
            <small>Single-operator rental experience</small>
          )}
        </div>
        <div>
          <a
            className="threads-link"
            href="https://www.threads.net/"
            target="_blank"
            rel="noopener noreferrer"
          >
            <AtSign size={15} aria-hidden="true" />
            Threads
            <ArrowUpRight size={13} aria-hidden="true" />
          </a>
          <span>Drive your story.</span>
          <small>© {new Date().getFullYear()} RentWheels · Semester project</small>
        </div>
      </footer>
      {selected && (
        <Modal title="Make it your journey." close={() => setSelected(null)}>
          <div className="reservation-car">
            <Photo vehicle={selected} />
            <div>
              <small>{selected.type}</small>
              <h3>{selected.name}</h3>
              <span>{money(selected.rate)} / day</span>
            </div>
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!quote) return;
              const r = await act('book', {
                vehicleId: selected.id,
                start: new Date(start).toISOString(),
                end: new Date(end).toISOString(),
                driver,
                extras,
                payment,
                expectedTotal: quote.total,
              });
              if (r) {
                setSelected(null);
                navigate('bookings');
              }
            }}
          >
            <div className="form-grid">
              <label>
                Pickup
                <input
                  required
                  type="datetime-local"
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                />
              </label>
              <label>
                Return
                <input
                  required
                  type="datetime-local"
                  min={start}
                  value={end}
                  onChange={(e) => setEnd(e.target.value)}
                />
              </label>
            </div>
            <div className="options">
              <label>
                <input
                  type="checkbox"
                  checked={driver}
                  onChange={(e) => setDriver(e.target.checked)}
                />{' '}
                Professional driver{' '}
                <span>{money(workspace?.policies.driverDaily ?? 2500)}/day</span>
              </label>
              {[
                ['wifi', 'Onboard Wi-Fi', workspace?.policies.wifiDaily ?? 300],
                ['child_seat', 'Child seat', workspace?.policies.childSeatDaily ?? 500],
              ].map(([id, label, rate]) => (
                <label key={id}>
                  <input
                    type="checkbox"
                    checked={extras.includes(String(id))}
                    onChange={(e) =>
                      setExtras(
                        e.target.checked ? [...extras, String(id)] : extras.filter((x) => x !== id),
                      )
                    }
                  />
                  {label}
                  <span>PKR {rate}/day</span>
                </label>
              ))}
            </div>
            {quote ? (
              <div className="price-breakdown">
                {[
                  ['Rental · ' + quote.days + ' days', quote.rental],
                  ['Long-stay discount', -quote.discount],
                  ['Extras', quote.extras],
                  ['Driver', quote.driver],
                  ['Refundable security deposit', quote.deposit],
                ].map(([k, v]) => (
                  <div key={k}>
                    <span>{k}</span>
                    <span>{money(Number(v))}</span>
                  </div>
                ))}
                <div className="total">
                  <strong>Total</strong>
                  <strong>{money(quote.total)}</strong>
                </div>
              </div>
            ) : (
              <p>Calculating quote…</p>
            )}
            <label>
              Simulated payment method
              <select value={payment} onChange={(e) => setPayment(e.target.value)}>
                <option value="cash">Cash</option>
                <option value="bank_transfer">Bank transfer</option>
                <option value="card">Card (simulation)</option>
                <option value="wallet">Mobile wallet (simulation)</option>
              </select>
            </label>
            <p className="fine-print">
              All times shown in your device’s local time when selecting dates; booking records
              display Pakistan time. Free cancellation until {workspace?.policies.cancelHours ?? 24}{' '}
              hours before pickup; then {workspace?.policies.refundPercent ?? 80}% of rental charges
              plus deposit returned. No real payment is taken.
            </p>
            <button disabled={busy || !quote} className="button full">
              {busy ? 'Reserving…' : 'Confirm reservation'} <ArrowRight size={18} />
            </button>
          </form>
        </Modal>
      )}
      {auth && (
        <Modal
          title={signup ? 'Your journey starts here.' : 'Welcome back.'}
          close={() => {
            setAuth(false);
            setPassword('');
            setConfirmPassword('');
            setSignup(false);
          }}
        >
          <form
            className="form-grid single"
            onSubmit={async (e) => {
              const p = formValues(e);
              if (signup && String(p.password) !== String(p.confirm_password)) {
                setError('Passwords do not match. Please re-enter your password.');
                return;
              }
              if (!supabase) {
                setError('Configure the browser Supabase variables before signing in.');
                return;
              }
              setBusy(true);
              const { error } = signup
                ? await supabase.auth.signUp({
                    email: String(p.email),
                    password: String(p.password),
                    options: { data: { name: p.name, username: p.username } },
                  })
                : await supabase.auth.signInWithPassword({
                    email: String(p.email),
                    password: String(p.password),
                  });
              setBusy(false);
              if (error) setError(error.message);
              else {
                setAuth(false);
                setPassword('');
                setConfirmPassword('');
                setNotice(
                  signup
                    ? 'Account created. Check your email if confirmation is enabled.'
                    : 'Signed in successfully.',
                );
              }
            }}
          >
            {signup && (
              <>
                <label>
                  Full name
                  <input name="name" autoComplete="name" required />
                </label>
                <label>
                  User name
                  <input name="username" autoComplete="username" required />
                </label>
              </>
            )}
            <label>
              Email
              <input name="email" type="email" autoComplete="email" required />
            </label>
            <label>
              Password
              <input
                name="password"
                type="password"
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={signup ? 'new-password' : 'current-password'}
                required
              />
            </label>
            {signup && (
              <label>
                Confirm password
                <input
                  name="confirm_password"
                  type="password"
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  aria-invalid={confirmPassword.length > 0 && password !== confirmPassword}
                  required
                />
                {confirmPassword.length > 0 && password !== confirmPassword && (
                  <small className="password-mismatch">Passwords do not match</small>
                )}
                {confirmPassword.length > 0 && password === confirmPassword && (
                  <small className="password-match">Passwords match</small>
                )}
              </label>
            )}
            <button className="button" disabled={busy}>
              {signup ? 'Create account' : 'Sign in'} <ArrowRight size={17} />
            </button>
            <button
              className="text-button"
              type="button"
              onClick={() => {
                setSignup(!signup);
                setPassword('');
                setConfirmPassword('');
                setError('');
              }}
            >
              {signup ? 'Already a member? Sign in' : 'New to RentWheels? Create account'}
            </button>
          </form>
        </Modal>
      )}
      {editor && (
        <Modal
          title={
            editor.kind === 'cancelBlock'
              ? 'Cancel maintenance block?'
              : editor.kind === 'cancel'
                ? 'Cancel this journey?'
                : editor.kind === 'vehicle'
                  ? 'Vehicle details'
                  : editor.kind === 'block'
                    ? 'Schedule maintenance.'
                    : editor.kind === 'service'
                      ? 'Record completed service.'
                      : editor.kind === 'pickup'
                        ? 'Ready for the road.'
                        : 'Welcome home.'
          }
          close={() => setEditor(null)}
        >
          <form
            className="form-grid single"
            onSubmit={async (e) => {
              const p: any = formValues(e);
              let payload: any = { ...p };
              if (editor.kind === 'cancelBlock') payload.id = editor.block.id;
              if (['pickup', 'return', 'cancel'].includes(editor.kind))
                payload.id = editor.booking.id;
              if (['service', 'block'].includes(editor.kind)) payload.vehicleId = editor.vehicle.id;
              if (editor.kind === 'service') payload.lastService = editor.vehicle.serviceDate;
              if (editor.kind === 'block') {
                payload.start = new Date(p.start).toISOString();
                payload.end = new Date(p.end).toISOString();
              }
              if (editor.kind === 'vehicle') {
                payload.id = editor.vehicle?.id;
                if (p.photoPending === 'yes') {
                  setError('Wait for the photo upload to finish.');
                  return;
                }
                payload.active = p.active === 'on';
              }
              const r = await act(editor.kind, payload);
              if (r) setEditor(null);
            }}
          >
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            {editor.kind === 'cancelBlock' ? (
              <>
                <p>
                  {editor.vehicle.name} · {editor.vehicle.plate}
                  <br />
                  {date(editor.block.start)} – {date(editor.block.end)}
                </p>
                <label>
                  Cancellation reason
                  <textarea name="reason" required maxLength={250} />
                </label>
                <small>
                  This releases the scheduled time. The service interval remains unchanged.
                </small>
              </>
            ) : editor.kind === 'service' ? (
              <ServiceForm v={editor.vehicle} />
            ) : editor.kind === 'cancel' ? (
              <p className="muted">
                This releases the vehicle immediately. The server calculates a simulated refund
                according to the current cancellation policy. This cannot be undone.
              </p>
            ) : editor.kind === 'vehicle' ? (
              <>
                <label>
                  Vehicle name
                  <input name="name" required defaultValue={editor.vehicle?.name} />
                </label>
                <VehicleDetails
                  vehicle={editor.vehicle}
                  db={mode === 'supabase' ? supabase : null}
                />
                <label>
                  Category
                  <select name="type" defaultValue={editor.vehicle?.type || 'Sedan'}>
                    {['Sedan', 'SUV', 'Van', 'Hatchback'].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Daily rate (PKR)
                  <input
                    name="rate"
                    type="number"
                    min="1"
                    required
                    defaultValue={editor.vehicle?.rate}
                  />
                </label>
                {!editor.vehicle && (
                  <label>
                    Registration plate
                    <input name="plate" required />
                  </label>
                )}
                <label className="checkbox">
                  <input
                    type="checkbox"
                    name="active"
                    defaultChecked={editor.vehicle?.active ?? true}
                  />{' '}
                  Available in catalog
                </label>
              </>
            ) : (
              <>
                {['pickup', 'return'].includes(editor.kind) && (
                  <>
                    <label>
                      Odometer (km)
                      <input
                        type="number"
                        name="km"
                        min={vehicle(editor.booking.vehicleId)?.km}
                        defaultValue={vehicle(editor.booking.vehicleId)?.km}
                        required
                      />
                    </label>
                    <label>
                      Fuel level (%)
                      <input name="fuel" type="number" min="0" max="100" required />
                    </label>
                  </>
                )}
                {editor.kind === 'block' && (
                  <>
                    <label>
                      Start
                      <input name="start" type="datetime-local" defaultValue={start} required />
                    </label>
                    <label>
                      End
                      <input name="end" type="datetime-local" defaultValue={end} required />
                    </label>
                  </>
                )}
                <label>
                  Condition / maintenance notes
                  <textarea name="notes" required rows={3} />
                </label>
              </>
            )}
            <button disabled={busy} className="button">
              {busy
                ? 'Saving…'
                : ['cancel', 'cancelBlock'].includes(editor.kind)
                  ? 'Confirm cancellation'
                  : 'Save record'}{' '}
              <Check size={17} />
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
function Photo({ vehicle }: { vehicle: any }) {
  if (vehicle?.photo)
    return (
      <div className="vehicle-photo custom-photo">
        <img src={vehicle.photo} alt={vehicle.name} />
      </div>
    );
  const id = ['v1', 'v2', 'v3', 'v4', 'v5', 'v6'].indexOf(vehicle?.id);
  const i = id >= 0 ? id : ({ SUV: 0, Sedan: 1, Van: 4, Hatchback: 5 } as any)[vehicle?.type] || 0;
  return (
    <div
      role="img"
      aria-label={`${vehicle?.name || 'Vehicle'} — AI-generated illustrative image`}
      className="vehicle-photo"
      style={{ '--photo-position': `${(i % 3) * 50}% ${i < 3 ? 0 : 100}%` } as React.CSSProperties}
    />
  );
}
function Badge({ text }: { text: string }) {
  return <span className={'badge ' + text}>{text.replace('_', ' ')}</span>;
}
function Empty({
  title,
  text,
  action,
  label,
}: {
  title: string;
  text: string;
  action?: () => void;
  label?: string;
}) {
  return (
    <div className="empty">
      <CarFront size={35} />
      <h3>{title}</h3>
      <p>{text}</p>
      {action && (
        <button className="button small" onClick={action}>
          {label}
          <ArrowUpRight size={15} />
        </button>
      )}
    </div>
  );
}
function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const previous = document.activeElement as HTMLElement;
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (e.key === 'Tab') {
        const els = document.querySelectorAll<HTMLElement>(
          '.modal button:not(:disabled),.modal input,.modal select,.modal textarea',
        );
        const first = els[0],
          last = els[els.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener('keydown', key);
    document.body.style.overflow = 'hidden';
    document.querySelector<HTMLElement>('.modal button')?.focus();
    return () => {
      document.removeEventListener('keydown', key);
      document.body.style.overflow = '';
      previous?.focus();
    };
  }, []);
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <section role="dialog" aria-modal="true" aria-label={title} className="modal">
        <div className="modal-heading">
          <h2>{title}</h2>
          <button className="icon-btn" aria-label="Close dialog" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
function inReport(b: any, start: string, end: string) {
  const t = Date.parse(b.returned?.at || b.end);
  return (
    (!start || t >= Date.parse(start + 'T00:00:00+05:00')) &&
    (!end || t <= Date.parse(end + 'T23:59:59.999+05:00'))
  );
}
function reportRows(bookings: any[], vehicles: any[], start: string, end: string) {
  const a = start ? Date.parse(start + 'T00:00:00+05:00') : Date.now() - 30 * 86400000,
    z = end ? Date.parse(end + 'T23:59:59+05:00') : Date.now();
  return vehicles.map((v) => {
    const done = bookings.filter(
      (b) => b.vehicleId === v.id && b.status === 'completed' && inReport(b, start, end),
    );
    const ms = bookings
      .filter((b) => b.vehicleId === v.id && b.status !== 'cancelled')
      .reduce(
        (n, b) =>
          n + Math.max(0, Math.min(z, Date.parse(b.end)) - Math.max(a, Date.parse(b.start))),
        0,
      );
    return {
      name: v.name,
      count: done.length,
      revenue: done.reduce(
        (n, b) =>
          n + (b.revenue?.total ?? b.quote.total - b.quote.deposit + (b.returned?.penalty || 0)),
        0,
      ),
      utilization: z > a ? Math.min(100, Math.round((ms / (z - a)) * 100)) : 0,
    };
  });
}
const root = createRoot(document.getElementById('root')!);
if (PUBLIC_SIMULATION) {
  const CustomerGate = React.lazy(() => import('./CustomerGate'));
  root.render(
    <React.Suspense fallback={<main className="gate">Loading RentWheels…</main>}>
      <CustomerGate>
        {(customerId, logout, client) => (
          <App client={client} key={customerId} customerId={customerId} logout={logout} />
        )}
      </CustomerGate>
    </React.Suspense>,
  );
} else root.render(<App />);

function serviceStatus(v: any, history: any[], bookings: any[]) {
  const now = Date.now(),
    elapsed = (now - Date.parse(v.serviceDate)) / 86400000;
  const remaining = 5000 - (v.km - v.serviceKm),
    due = remaining <= 0 || elapsed >= 90,
    soon = remaining <= 500 || elapsed >= 83;
  const open = history
    .filter((m) => m.vehicleId === v.id && !m.completed)
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  const onRent = bookings.some((b) => b.vehicleId === v.id && b.status === 'active');
  const deadline = new Date(Date.parse(v.serviceDate) + 90 * 86400000).toLocaleDateString('en-GB', {
    timeZone: 'Asia/Karachi',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  return {
    open,
    remaining,
    deadline,
    due,
    soon,
    onRent,
    progress: Math.min(100, Math.max(0, 100 - remaining / 50, elapsed / 0.9)),
    health: onRent
      ? 'On rent'
      : due
        ? 'Due now'
        : open.some((m) => Date.parse(m.start) <= now && Date.parse(m.end) > now)
          ? 'In service'
          : soon
            ? 'Due soon'
            : 'On track',
  };
}
function ServiceForm({ v }: { v: any }) {
  const [km, setKm] = useState(String(v.km)),
    [category, setCategory] = useState('Routine service'),
    [reset, setReset] = useState(true);
  return (
    <>
      <div className="service-identity">
        <Photo vehicle={v} />
        <div>
          <strong>{v.name}</strong>
          <small>
            {v.plate} · {v.km.toLocaleString()} km
          </small>
        </div>
      </div>
      {v.open.length > 0 && (
        <label>
          Appointment to close
          <select name="blockId" defaultValue="">
            <option value="">Unscheduled work · keep appointments</option>
            {v.open.map((m: any) => (
              <option value={m.id} key={m.id}>
                {date(m.start)} · {m.notes}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="service-fields">
        <label>
          Service type
          <select
            name="category"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setReset(e.target.value === 'Routine service');
            }}
          >
            {[
              'Routine service',
              'Oil & filters',
              'Brakes',
              'Tyres',
              'Inspection',
              'Repair',
              'Other',
            ].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Workshop or technician
          <input name="workshop" maxLength={100} placeholder="Optional" />
        </label>
        <label>
          Odometer (km)
          <input
            name="km"
            type="number"
            min={v.km}
            max={9999999}
            value={km}
            onChange={(e) => setKm(e.target.value)}
            required
          />
        </label>
        <label>
          Cost (PKR)
          <input name="cost" type="number" min="0" max="100000000" defaultValue="0" required />
        </label>
      </div>
      <label>
        Service performed
        <textarea
          name="notes"
          required
          maxLength={1000}
          rows={3}
          placeholder="List work completed, parts replaced and follow-up checks."
        />
      </label>
      <div className="interval">
        <label>
          <input type="checkbox" checked={reset} onChange={(e) => setReset(e.target.checked)} />{' '}
          Reset routine service interval
        </label>
        <input type="hidden" name="reset" value={reset ? 'yes' : 'no'} />
        <small>
          {reset
            ? 'Next service at ' +
              (Number(km) + 5000).toLocaleString() +
              ' km or in 90 days, whichever comes first.'
            : 'Current interval stays in place. Service due by ' +
              v.deadline +
              ' or ' +
              (v.serviceKm + 5000).toLocaleString() +
              ' km.'}
        </small>
      </div>
    </>
  );
}
function csvField(value: string) {
  const safe = /^\s*[=+@-]/.test(value) ? "'" + value : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}
function Revenue({ bookings, vehicles }: { bookings: any[]; vehicles: any[] }) {
  const [from, setFrom] = useState(''),
    [to, setTo] = useState(''),
    [car, setCar] = useState('');
  const invalid = !!(from && to && from > to);
  const rows = bookings
    .filter(
      (b) => b.status === 'completed' && (!car || car === b.vehicleId) && inReport(b, from, to),
    )
    .map((b) => {
      const rental = b.revenue?.rental ?? b.quote.total - b.quote.deposit,
        fee = b.revenue?.lateFee ?? b.returned?.penalty ?? 0;
      return {
        id: b.id,
        at: b.revenue?.at || b.returned?.at || b.end,
        name:
          b.revenue?.vehicleName || vehicles.find((v) => v.id === b.vehicleId)?.name || b.vehicleId,
        rental,
        fee,
        total: rental + fee,
      };
    })
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const base = rows.reduce((n, r) => n + r.rental, 0),
    fees = rows.reduce((n, r) => n + r.fee, 0);
  const groups = new Map<string, number>();
  rows.forEach((r) => groups.set(r.name, (groups.get(r.name) || 0) + r.total));
  const ranking = [...groups].sort((a, b) => b[1] - a[1]);
  function download() {
    const csv = [
      'Reference,Return date (PKT),Vehicle,Rental PKR,Late fee PKR,Simulated revenue PKR',
      ...rows.map((r) =>
        [csvField(r.id), csvField(date(r.at)), csvField(r.name), r.rental, r.fee, r.total].join(
          ',',
        ),
      ),
    ].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'rentwheels-simulated-revenue.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 500);
  }
  return (
    <section className="ledger">
      <p className="muted">
        Simulated earnings from completed returns · Pakistan time. Excludes deposits, cancellations
        and operating costs. No funds were collected.
      </p>
      <div className="ledger-filters">
        <label>
          From
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          Through
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <label>
          Vehicle
          <select value={car} onChange={(e) => setCar(e.target.value)}>
            <option value="">All vehicles</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name} · {v.plate}
              </option>
            ))}
          </select>
        </label>
        <button
          className="text-button"
          onClick={() => {
            setFrom('');
            setTo('');
            setCar('');
          }}
        >
          Reset
        </button>
        <button className="outline small" disabled={!rows.length} onClick={download}>
          Export CSV
        </button>
      </div>
      {invalid ? (
        <p role="alert">Choose an end date on or after the start date.</p>
      ) : (
        <>
          <div className="ledger-totals">
            {[
              ['Simulated revenue', money(base + fees)],
              ['Rental charges', money(base)],
              ['Late fees', money(fees)],
              ['Returns', rows.length],
            ].map(([label, value]) => (
              <div key={label}>
                <small>{label}</small>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          {rows.length ? (
            <>
              <section className="panel">
                <h3>Revenue by vehicle name</h3>
                {ranking.map(([name, n]) => (
                  <div className="earning" key={name}>
                    <div>
                      {name}
                      <strong>{money(n)}</strong>
                    </div>
                    <div className="service-meter">
                      <span style={{ width: (100 * n) / Math.max(1, ranking[0][1]) + '%' }} />
                    </div>
                  </div>
                ))}
              </section>
              <section className="panel">
                <h3>Return ledger</h3>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        {['Returned', 'Vehicle', 'Reference', 'Rental', 'Late fee', 'Total'].map(
                          (h) => (
                            <th key={h}>{h}</th>
                          ),
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => (
                        <tr key={r.id}>
                          <td>{date(r.at)}</td>
                          <td>{r.name}</td>
                          <td title={r.id}>{r.id.slice(0, 8).toUpperCase()}</td>
                          <td>{money(r.rental)}</td>
                          <td>{money(r.fee)}</td>
                          <td>{money(r.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          ) : (
            <section className="panel">
              <h3>No completed returns</h3>
              <p className="muted">
                Record a return in Bookings or broaden your filters to see earnings here.
              </p>
            </section>
          )}
        </>
      )}
    </section>
  );
}
