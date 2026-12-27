import { useEffect, useState, type ReactNode } from 'react';
import { CarFront, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { customerAuth as client } from './customerAuth';

export default function CustomerGate({
  children,
}: {
  children: (id: string, logout: () => void, db: typeof client) => ReactNode;
}) {
  const [id, setId] = useState(''),
    [checking, setChecking] = useState(true),
    [busy, setBusy] = useState(false),
    [signup, setSignup] = useState(false),
    [show, setShow] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  const [session, setSession] = useState<{ token: string; uid: string } | null>(null);
  useEffect(() => {
    const { data } = client.auth.onAuthStateChange((_event, s) => {
      if (!s) {
        setSession(null);
        setId('');
        setChecking(false);
        return;
      }
      setSession((prev) =>
        prev?.token === s.access_token ? prev : { token: s.access_token, uid: s.user.id },
      );
    });
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!session) return;
    let active = true;
    const verify = async () => {
      const { data, error } = await client
        .from('profiles')
        .select('id,role')
        .eq('id', session.uid)
        .maybeSingle();
      if (!active) return;
      if (error || !data || data.role !== 'customer') {
        setId('');
        setError(
          error || !data
            ? 'Unable to verify your customer profile. Please sign in again.'
            : 'This site is for customer accounts only. Staff must use the private portal.',
        );
        await client.auth.signOut({ scope: 'local' });
      } else setId(data.id);
      if (active) setChecking(false);
    };
    void verify();
    return () => {
      active = false;
    };
  }, [session]);
  async function logout() {
    setChecking(true);
    setId('');
    setError('');
    setNotice('');
    setSignup(false);
    setShow(false);
    const { error } = await client.auth.signOut({ scope: 'local' });
    if (error) {
      setError('Could not finish signing out. Please retry.');
      setChecking(false);
    }
  }
  if (!checking && id && id === session?.uid) return children(id, logout, client);
  return (
    <main className="gate">
      <section className="gate-card" aria-label="Customer access">
        <div className="brand">
          <span className="brand-icon">
            <CarFront size={24} />
          </span>
          RENT<span>WHEELS</span>
        </div>
        {checking ? (
          <p role="status">Checking your session…</p>
        ) : (
          <>
            <h1>{signup ? 'Create an account' : 'Customer sign in'}</h1>
            <p>
              {signup
                ? 'Register to explore the fleet and manage your bookings.'
                : 'Sign in to browse cars and manage your bookings.'}
            </p>
            <form
              key={String(signup)}
              onSubmit={async (e) => {
                e.preventDefault();
                const form = new FormData(e.currentTarget);
                const email = String(form.get('email')).trim(),
                  password = String(form.get('password'));
                setNotice('');
                setError('');
                if (signup && password !== form.get('confirm')) {
                  setError('Passwords do not match.');
                  return;
                }
                setBusy(true);
                try {
                  const { data, error } = signup
                    ? await client.auth.signUp({
                        email,
                        password,
                        options: { data: { name: String(form.get('name')).trim() } },
                      })
                    : await client.auth.signInWithPassword({ email, password });
                  if (error) {
                    setError(error.message);
                    return;
                  }
                  if (!data.session) {
                    setNotice('Check your email to confirm your account, then sign in.');
                    setSignup(false);
                  }
                } catch {
                  setError('Unable to connect. Check your connection and try again.');
                } finally {
                  setBusy(false);
                }
              }}
            >
              {signup && (
                <label>
                  Full name
                  <input name="name" required autoComplete="name" maxLength={80} pattern=".*\S.*" />
                </label>
              )}
              <label>
                Email
                <input
                  name="email"
                  type="email"
                  placeholder="you@example.com"
                  required
                  autoComplete="email"
                />
              </label>
              <div className="gate-secret">
                <label>
                  Password
                  <input
                    name="password"
                    type={show ? 'text' : 'password'}
                    autoComplete={signup ? 'new-password' : 'current-password'}
                    minLength={signup ? 8 : undefined}
                    required
                    placeholder={signup ? 'At least 8 characters' : 'Your password'}
                  />
                </label>
                <button
                  type="button"
                  aria-label={show ? 'Hide password' : 'Show password'}
                  onClick={() => setShow(!show)}
                >
                  {show ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {signup && (
                <label>
                  Confirm password
                  <input
                    name="confirm"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                  />
                </label>
              )}
              {error && (
                <div role="alert" className="form-error">
                  {error}
                </div>
              )}
              {notice && <div role="status">{notice}</div>}
              <button className="button" disabled={busy}>
                {busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}
                <ArrowRight size={18} />
              </button>
            </form>
            <button
              className="text-button"
              disabled={busy}
              onClick={() => {
                setSignup(!signup);
                setShow(false);
                setError('');
                setNotice('');
              }}
            >
              {signup ? 'Already registered? Sign in' : 'New to RentWheels? Create account'}
            </button>
          </>
        )}
        <small>Customer demo · Bookings and payments are simulated.</small>
      </section>
    </main>
  );
}
