import { useEffect, useState, type FormEvent } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { Star, Heart, MessageSquare, Lightbulb, RefreshCw, Upload } from 'lucide-react';

const kinds = ['Review', 'Wishlist', 'Complaint', 'Suggestion'];
const icons = [Star, Heart, MessageSquare, Lightbulb];
type Entry = {
  id: string;
  customer_id: string;
  created_at: string;
  kind: string;
  subject: string;
  message: string;
  rating: number | null;
  status: string;
  reply: string;
};
const demoKey = 'rentwheels-offline-feedback';
function demoRows(): Entry[] {
  return JSON.parse(sessionStorage.getItem(demoKey) || '[]');
}

export function Feedback({
  db,
  admin,
  users,
  vehicles,
}: {
  db?: SupabaseClient | null;
  admin: boolean;
  users: any[];
  vehicles: any[];
}) {
  const [kind, choose] = useState(admin ? 'All' : 'Review'),
    [rows, setRows] = useState<Entry[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [rating, setRating] = useState(0),
    [query, setQuery] = useState('');
  async function refresh() {
    setError('');
    if (!db) {
      setRows(demoRows());
      return;
    }
    const { data, error } = await db
      .from('customer_feedback')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) setError('Unable to load messages. Please refresh.');
    else setRows(data || []);
  }
  useEffect(() => {
    void refresh();
  }, [db]);
  async function save(e: FormEvent<HTMLFormElement>, item?: Entry) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget,
      f = new FormData(form);
    const text = (k: string) => String(f.get(k) || '').trim();
    setNotice('');
    setError('');
    const request = {
      kind,
      subject: text('subject'),
      message: text('message'),
      rating: kind === 'Review' ? rating : null,
    };
    const changes = { status: text('status'), reply: text('reply') };
    if (!item && (!request.subject || !request.message || request.rating === 0)) {
      setError('Complete all fields and select a rating for reviews.');
      return;
    }
    setBusy(true);
    try {
      if (db) {
        const table = db.from('customer_feedback');
        const { error } = await (
          item ? table.update(changes).eq('id', item.id) : table.insert(request)
        )
          .select('id')
          .single();
        if (error) throw error;
      } else {
        const list = demoRows();
        sessionStorage.setItem(
          demoKey,
          JSON.stringify(
            item
              ? list.map((r) => (r.id === item.id ? { ...r, ...changes } : r))
              : [
                  {
                    ...request,
                    customer_id: 'demo-customer',
                    created_at: new Date().toISOString(),
                    status: 'New',
                    reply: '',
                    id: crypto.randomUUID(),
                  },
                  ...list,
                ],
          ),
        );
      }
      if (!item) {
        form.reset();
        setRating(0);
      }
      setNotice(
        item
          ? 'Response saved.'
          : kind === 'Wishlist'
            ? 'Car request added to your wishlist.'
            : 'Thank you. Your message was submitted.',
      );
      await refresh();
    } catch {
      setError('Could not save your message. Please check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }
  const visible = rows.filter(
    (r) =>
      (!admin || kind === 'All' || kind === r.kind) &&
      [r.subject, r.message, r.status, r.kind]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  return (
    <>
      <p className="muted">
        {admin
          ? 'Review requests, track issues and reply directly to each customer.'
          : 'Messages go privately to RentWheels admins. Do not include passwords or payment details.'}
      </p>
      <div className="fleet-filters feedback-tabs">
        {(admin ? ['All', ...kinds] : kinds).map((k) => {
          const Icon = icons[kinds.indexOf(k)];
          return (
            <button
              key={k}
              disabled={busy}
              aria-pressed={k === kind}
              onClick={() => {
                choose(k);
                setNotice('');
                setError('');
                setRating(0);
              }}
            >
              {Icon && <Icon size={15} />}
              {k}
              {admin ? ' (' + rows.filter((r) => k === 'All' || r.kind === k).length + ')' : ''}
            </button>
          );
        })}
      </div>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {notice && (
        <p className="feedback-notice" role="status">
          {notice}
        </p>
      )}
      <div className={admin ? '' : 'feedback-columns'}>
        {!admin && (
          <form className="panel form-grid single" key={kind} onSubmit={(e) => save(e)}>
            <h3>
              {kind === 'Wishlist'
                ? 'Which car should we add?'
                : kind === 'Complaint'
                  ? 'Tell us what went wrong'
                  : kind === 'Review'
                    ? 'Rate your experience'
                    : 'Share an idea'}
            </h3>
            {kind === 'Review' && (
              <div role="group" aria-label="Star rating" className="stars">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    type="button"
                    key={n}
                    aria-label={n + ' stars'}
                    aria-pressed={n === rating}
                    onClick={() => setRating(n)}
                  >
                    <Star size={25} fill={rating >= n ? 'currentColor' : 'none'} />
                  </button>
                ))}
                <span>{rating || '–'} / 5</span>
              </div>
            )}
            <label>
              {kind === 'Wishlist'
                ? 'Make and model'
                : kind === 'Review'
                  ? 'Vehicle or service'
                  : 'Subject'}
              <input
                name="subject"
                required
                maxLength={120}
                list={kind === 'Review' ? 'car-names' : undefined}
                placeholder={
                  kind === 'Wishlist'
                    ? 'e.g. Toyota Land Cruiser'
                    : kind === 'Review'
                      ? 'Choose a car or type a service'
                      : 'A short title'
                }
              />
            </label>
            <datalist id="car-names">
              {vehicles.map((v) => (
                <option key={v.id} value={v.name} />
              ))}
            </datalist>
            <label>
              {kind === 'Wishlist' ? 'What would you like about this car?' : 'Message'}
              <textarea
                name="message"
                rows={5}
                maxLength={2000}
                required
                placeholder={
                  kind === 'Wishlist'
                    ? 'Preferred year, features or daily budget'
                    : 'Share the details here…'
                }
              />
            </label>
            <button className="button" disabled={busy}>
              {busy
                ? 'Saving…'
                : kind === 'Wishlist'
                  ? 'Add to wishlist'
                  : 'Send ' + kind.toLowerCase()}
            </button>
          </form>
        )}
        <section className="panel feedback-history">
          <div className="toolbar">
            <h3>{admin ? 'Inbox' : 'My submissions'}</h3>
            <button className="text-button" onClick={refresh} aria-label="Refresh messages">
              <RefreshCw size={17} />
            </button>
          </div>
          {admin && (
            <input
              type="search"
              aria-label="Search messages"
              placeholder="Search by subject, status or message"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          )}
          {!visible.length && (
            <p className="muted">
              {admin ? 'No matching messages.' : 'Your requests and replies will appear here.'}
            </p>
          )}
          {visible.map((r) => (
            <article key={r.id} className="feedback-item">
              <small>
                {r.kind} {r.rating && '· ' + r.rating + ' / 5 ★'} ·{' '}
                {new Date(r.created_at).toLocaleDateString('en-GB')} · {r.status}
              </small>
              <h4>{r.subject}</h4>
              {admin && (
                <small>
                  {users.find((u) => u.id === r.customer_id)?.name || 'Customer'} ·{' '}
                  {r.customer_id.slice(0, 8)}
                </small>
              )}
              <p>{r.message}</p>
              {admin ? (
                <details>
                  <summary>Respond or update status</summary>
                  <form className="form-grid single" onSubmit={(e) => save(e, r)}>
                    <label>
                      Status
                      <select name="status" defaultValue={r.status}>
                        {['New', 'In progress', 'Resolved'].map((k) => (
                          <option key={k}>{k}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Reply
                      <textarea name="reply" defaultValue={r.reply} maxLength={2000} rows={3} />
                    </label>
                    <button disabled={busy} className="outline small">
                      Save response
                    </button>
                  </form>
                </details>
              ) : (
                r.reply && (
                  <div className="interval">
                    <strong>RentWheels replied</strong>
                    <p>{r.reply}</p>
                  </div>
                )
              )}
            </article>
          ))}
        </section>
      </div>
    </>
  );
}

export function VehicleDetails({ vehicle, db }: { vehicle: any; db?: SupabaseClient | null }) {
  const [photo, setPhoto] = useState(vehicle?.photo || ''),
    [error, setError] = useState(''),
    [uploading, setUploading] = useState(false);
  async function upload(file: File) {
    setError('');
    setUploading(true);
    try {
      if (
        !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
        file.size > 2 * 1024 * 1024
      )
        throw Error('Use a JPG, PNG or WebP image up to 2 MB.');
      const bitmap = await createImageBitmap(file);
      bitmap.close();
      if (!db) {
        if (file.size > 60000) throw Error('For local demo mode choose a photo under 60 KB.');
        const reader = new FileReader();
        reader.readAsDataURL(file);
        setPhoto(
          await new Promise<string>((resolve, reject) => {
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(reader.error);
          }),
        );
      } else {
        const bucket = db.storage.from('rentwheels-cars');
        const { data, error } = await bucket.upload(
          crypto.randomUUID() + '.' + file.type.split('/')[1],
          file,
          { contentType: file.type },
        );
        if (error) throw Error('Upload failed. Check your admin access and connection.');
        setPhoto(bucket.getPublicUrl(data.path).data.publicUrl);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to open this image.');
    } finally {
      setUploading(false);
    }
  }
  return (
    <>
      <div className="vehicle-upload">
        {photo && <img src={photo} alt="Vehicle preview" />}
        <label>
          <Upload size={16} /> Vehicle photo
          <input
            type="file"
            disabled={uploading}
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void upload(file);
            }}
          />
        </label>
        <small>
          {uploading
            ? 'Uploading…'
            : db
              ? 'Public photo · JPG, PNG or WebP up to 2 MB. Upload starts on selection.'
              : 'Local demo · up to 60 KB'}
        </small>
        {photo && (
          <button type="button" className="text-button" onClick={() => setPhoto('')}>
            Use default illustration
          </button>
        )}
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        <input type="hidden" name="photo" value={photo} />
        <input type="hidden" name="photoPending" value={uploading ? 'yes' : 'no'} />
      </div>
      <div className="service-fields">
        <label>
          Model year
          <input
            type="number"
            name="year"
            min={1950}
            max={new Date().getFullYear() + 1}
            defaultValue={vehicle?.year ?? ''}
          />
        </label>
        <label>
          Seats
          <input
            type="number"
            name="seats"
            min={1}
            max={30}
            defaultValue={vehicle?.seats ?? 5}
            required
          />
        </label>
        <label>
          Fuel
          <select name="fuel" defaultValue={vehicle?.fuel || 'Petrol'}>
            {['Petrol', 'Diesel', 'Hybrid', 'Electric', 'CNG'].map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </label>
        <label>
          Transmission
          <select name="transmission" defaultValue={vehicle?.transmission || 'Automatic'}>
            <option>Automatic</option>
            <option>Manual</option>
          </select>
        </label>
      </div>
      <label>
        Description & features
        <textarea
          name="description"
          maxLength={600}
          rows={3}
          defaultValue={vehicle?.description}
          placeholder="Air conditioning, luggage space, safety features…"
        />
      </label>
    </>
  );
}
