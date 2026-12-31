
import { useEffect, useState } from 'react';
import {
  Link,
  NavLink,
  Route,
  Routes,
  useNavigate,
  useParams
} from 'react-router-dom';

import {
  Activity,
  ArrowRight,
  Bell,
  CalendarDays,
  CheckCircle2,
  Clock3,
  LogOut,
  Menu,
  ShieldCheck,
  Zap
} from 'lucide-react';

import api, { SOCKET_URL } from './api';
import { AuthProvider, useAuth } from './AuthContext';
import { io } from 'socket.io-client';


function Shell() {
  const { user, logout } = useAuth();
  const [menu, setMenu] = useState(false);

  return <>
    <header className="topbar">
      <Link to="/" className="brand">
        <img className="brand-logo" src="/icons/js-monogram.png" alt="JS monogram" /> QueuePilot
      </Link>

      <button className="mobile-menu" onClick={() => setMenu(!menu)}>
        <Menu size={20} />
      </button>

      <nav className={menu ? 'nav open' : 'nav'}>
        <NavLink to="/">Explore</NavLink>

        {user && (
          <NavLink to={user.role === 'business_admin' ? '/admin' : '/dashboard'}>
            {user.role === 'business_admin' ? 'Business dashboard' : 'My appointments'}
          </NavLink>
        )}

        {user
          ? <button className="link-button" onClick={logout}>
              <LogOut size={15} /> Sign out
            </button>
          : <>
              <Link to="/login">Sign in</Link>
              <Link to="/register">Customer sign up</Link>
              <Link className="nav-cta" to="/register-business">
                Register business <ArrowRight size={15} />
              </Link>
            </>
        }
      </nav>
    </header>

    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/register" element={<AuthPage mode="register" />} />
      <Route path="/register-business" element={<BusinessOwnerRegister />} />
      <Route path="/dashboard" element={<CustomerDashboard />} />
      <Route path="/admin" element={<AdminDashboard />} />
      <Route path="/business/:id" element={<BusinessPage />} />
      <Route path="*" element={<NotFound />} />
    </Routes>

    <footer>
      © {new Date().getFullYear()} QueuePilot · A real-time queue management platform
    </footer>
  </>;
}


// HOME PAGE

function Home() {
  const [businesses, setBusinesses] = useState([]);
  const [error, setError] = useState('');
  const [selectedBusinessId, setSelectedBusinessId] = useState('');
  const [queue, setQueue] = useState([]);
  const [queueLoading, setQueueLoading] = useState(false);
  const [queueError, setQueueError] = useState('');

  useEffect(() => {
    let active = true;

    api.get('/businesses')
      .then(r => {
        if (!active) return;

        const list = r.data.businesses || [];

        setBusinesses(list);

        if (list.length) {
          setSelectedBusinessId(list[0]._id);
        }
      })
      .catch(e => {
        if (active) {
          setError(
            e.response?.data?.message ||
            'Could not load businesses. Is the API running?'
          );
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedBusinessId) {
      setQueue([]);
      return;
    }

    let active = true;

    const loadQueue = async () => {
      try {
        const r = await api.get(`/queue/${selectedBusinessId}`);

        if (active) {
          setQueue(r.data.appointments || []);
          setQueueError('');
        }
      } catch (e) {
        if (active) {
          setQueueError(
            e.response?.data?.message ||
            'Could not load the live queue.'
          );
        }
      } finally {
        if (active) {
          setQueueLoading(false);
        }
      }
    };

    setQueueLoading(true);
    loadQueue();

    const socket = io(SOCKET_URL);

    socket.on('connect', () => {
      socket.emit('join-business', selectedBusinessId);
    });

    socket.on('queue-updated', event => {
      if (
        !event?.businessId ||
        String(event.businessId) === String(selectedBusinessId)
      ) {
        loadQueue();
      }
    });

    return () => {
      active = false;
      socket.disconnect();
    };
  }, [selectedBusinessId]);

  const serving = queue.find(a => a.status === 'serving');
  const called = queue.find(a => a.status === 'called');
  const nextWaiting = queue.find(a => a.status === 'waiting');

  const waitingCount = queue.filter(a => a.status === 'waiting').length;

  const activeAppointment = serving || called;
  const waitMinutes = nextWaiting?.estimatedWaitMinutes;

  const formatWait = value =>
    Number.isFinite(Number(value))
      ? `~${Math.max(0, Number(value))} min`
      : '—';

  return <main>
    <section className="hero">
      <div className="hero-copy">
        <span className="eyebrow">
          <Zap size={14} /> SMARTER WAITING STARTS HERE
        </span>

        <h1>
          Less waiting.<br />
          <span>More living.</span>
        </h1>

        <p>
          One simple platform for booking appointments and tracking live queues
          at clinics, salons and service centres.
        </p>

        <div className="hero-actions">
          <a href="#businesses" className="button primary">
            Find a service <ArrowRight size={17} />
          </a>

          <Link to="/register" className="button secondary">
            Create an account
          </Link>
        </div>

        <div className="trust-row">
          <span><CheckCircle2 /> Easy booking</span>
          <span><CheckCircle2 /> Live updates</span>
          <span><CheckCircle2 /> Clear wait times</span>
        </div>
      </div>

      <div className="hero-card">
        <div className="card-top">
          <span className="live-dot" /> LIVE QUEUE
          <span className="mini-tag">REAL-TIME</span>
        </div>

        {businesses.length > 0 && (
          <label
            className="live-queue-business"
            style={{
              display: 'grid',
              gap: 6,
              margin: '12px 0',
              fontSize: 12
            }}
          >
            Choose provider

            <select
              aria-label="Choose provider for live queue"
              style={{
                width: '100%',
                padding: '9px 10px',
                borderRadius: 10,
                border: '1px solid #e5ded5',
                background: '#fff',
                color: '#39332e'
              }}
              value={selectedBusinessId}
              onChange={e => setSelectedBusinessId(e.target.value)}
            >
              {businesses.map(b => (
                <option key={b._id} value={b._id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
        )}

        {queueLoading
          ? <div className="queue-number">
              <small>LIVE QUEUE STATUS</small>
              <strong>…</strong>
              <span>Loading today's queue</span>
            </div>
          : <>
              <div className="queue-number">
                <small>
                  {serving ? 'NOW SERVING' : called ? 'NOW CALLING' : 'NOW SERVING'}
                </small>

                <strong>
                  {activeAppointment
                    ? `#${String(activeAppointment.tokenNumber).padStart(3, '0')}`
                    : '—'}
                </strong>

                <span>
                  {activeAppointment?.service?.name ||
                    (activeAppointment ? 'Current customer' : 'No active customer')}
                </span>
              </div>

              <div className="queue-progress">
                <span
                  style={{
                    width: `${
                      queue.length
                        ? Math.min(
                            100,
                            Math.round(
                              ((queue.length - waitingCount) / queue.length) * 100
                            )
                          )
                        : 0
                    }%`
                  }}
                />
              </div>

              <div className="queue-stats">
                <div>
                  <small>NEXT WAITING</small>
                  <b>
                    {nextWaiting
                      ? `#${String(nextWaiting.tokenNumber).padStart(3, '0')}`
                      : '—'}
                  </b>
                </div>

                <div>
                  <small>PEOPLE WAITING</small>
                  <b>{waitingCount}</b>
                </div>

                <div>
                  <small>EST. WAIT</small>
                  <b>{nextWaiting ? formatWait(waitMinutes) : '—'}</b>
                </div>
              </div>

              {!queue.length && (
                <div className="queue-note">
                  <Clock3 size={16} /> No active bookings for today yet.
                </div>
              )}

              {queue.length > 0 && (
                <div className="queue-note">
                  <Clock3 size={16} />
                  Queue refreshes automatically when the admin updates a token.
                </div>
              )}
            </>
        }

        {queueError && <div className="queue-note">{queueError}</div>}
      </div>
    </section>

    <section className="section" id="businesses">
      <div className="section-heading">
        <div>
          <span className="eyebrow">DISCOVER SERVICES</span>
          <h2>Find the right place</h2>
          <p>Choose a provider and book your spot in a few clicks.</p>
        </div>

        <span className="count-pill">{businesses.length} providers</span>
      </div>

      {error && <div className="alert">{error}</div>}

      <div className="business-grid">
        {businesses.map(b => <BusinessCard key={b._id} b={b} />)}
      </div>

      {!businesses.length && !error && (
        <div className="empty">Loading service providers…</div>
      )}
    </section>

    <section className="feature-strip">
      <div>
        <Activity />
        <b>Live queue tracking</b>
        <span>Know your place in line.</span>
      </div>

      <div>
        <CalendarDays />
        <b>Simple appointments</b>
        <span>Book around your schedule.</span>
      </div>

      <div>
        <ShieldCheck />
        <b>Role-based access</b>
        <span>Separate customer and business tools.</span>
      </div>
    </section>
  </main>;
}


// BUSINESS CARD

function BusinessCard({ b }) {
  return (
    <Link to={`/business/${b._id}`} className="business-card">
      <div className="business-icon">
        {b.category === 'Clinic'
          ? '✚'
          : b.category === 'Salon'
            ? '✦'
            : b.category === 'Diagnostic Centre'
              ? '⌕'
              : '▣'}
      </div>

      <div className="business-meta">
        <span>{b.category}</span>
        <h3>{b.name}</h3>
        <p>{b.description || b.address || 'Appointments available'}</p>
      </div>

      <div className="card-link">
        View services <ArrowRight size={16} />
      </div>
    </Link>
  );
}


// LOGIN AND CUSTOMER REGISTRATION

function AuthPage({ mode }) {
  const { login } = useAuth();
  const nav = useNavigate();

  const [form, setForm] = useState({
  name: '',
  email: '',
  phone: '',
  address: '',
  password: ''
});

  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const change = e => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  async function submit(e) {
    e.preventDefault();

    setError('');
    setBusy(true);

    try {
      const r = await api.post(`/auth/${mode}`, form);

      login(r.data);

      nav(
        r.data.user.role === 'business_admin'
          ? '/admin'
          : '/dashboard'
      );
    } catch (e) {
      setError(
        e.response?.data?.message ||
        'Could not connect to the server.'
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-wrap">
      <form className="auth-card" onSubmit={submit}>
        <span className="eyebrow">QUEUEPILOT ACCOUNT</span>

        <h1>
          {mode === 'login'
            ? 'Welcome back'
            : 'Create your account'}
        </h1>

        <p>
          {mode === 'login'
            ? 'Sign in to continue to your queue.'
            : 'Book and track appointments in one place.'}
        </p>

        {mode === 'register' && (
          <label>
            Full name
            <input
              name="name"
              value={form.name}
              onChange={change}
              minLength="2"
              required
              placeholder="Your name"
            />
          </label>
        )}

        <label>
          Email address
          <input
            name="email"
            type="email"
            value={form.email}
            onChange={change}
            required
            placeholder="you@example.com"
          />
        </label>
        {mode === 'register' && (
  <>
    <label>
      Mobile Number
      <input
        name="phone"
        type="tel"
        value={form.phone}
        onChange={change}
        minLength="10"
        maxLength="20"
        required
        placeholder="Enter your mobile number"
      />
    </label>

    <label>
      Address
      <textarea
        name="address"
        value={form.address}
        onChange={change}
        minLength="5"
        maxLength="300"
        required
        rows="3"
        placeholder="Enter your full address"
      />
    </label>
  </>
)}

        <label>
          Password
          <input
            name="password"
            type="password"
            value={form.password}
            onChange={change}
            minLength="8"
            required
            placeholder="At least 8 characters"
          />
        </label>

        {error && <div className="alert">{error}</div>}

        <button className="button primary full" disabled={busy}>
          {busy
            ? 'Please wait…'
            : mode === 'login'
              ? 'Sign in'
              : 'Create account'}
        </button>

        <div className="auth-switch">
          {mode === 'login'
            ? <>New here? <Link to="/register">Create an account</Link></>
            : <>Already registered? <Link to="/login">Sign in</Link></>}
        </div>
      </form>
    </main>
  );
}


// BUSINESS OWNER REGISTRATION

function BusinessOwnerRegister() {
  const { login } = useAuth();
  const nav = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    businessName: '',
    category: 'Salon',
    description: '',
    address: '',
    phone: '',
    openingTime: '09:00',
    closingTime: '18:00'
  });

  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const change = e => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  async function submit(e) {
    e.preventDefault();

    setError('');
    setBusy(true);

    try {
      const r = await api.post('/auth/register-business', form);

      login(r.data);
      nav('/admin');
    } catch (e) {
      setError(
        e.response?.data?.message ||
        'Business registration failed. Please try again.'
      );
    } finally {
      setBusy(false);
    }
  }

  const categories = [
    'Clinic',
    'Diagnostic Centre',
    'Salon',
    'Beauty Parlour',
    'Spa & Wellness',
    'Dental Clinic',
    'Hospital',
    'Vehicle Service Centre',
    'Repair Centre',
    'Electronics Repair',
    'Mobile Repair',
    'Tailoring & Boutique',
    'Education & Coaching',
    'Saree Pre Pleating & Box Folding',
    'Real Estate',
    'Automy',
    'Health Insurance',
    'Other'
  ];

  return (
    <main className="auth-wrap owner-register-wrap">
      <form className="auth-card owner-register-card" onSubmit={submit}>
        <span className="eyebrow">QUEUEPILOT FOR BUSINESSES</span>

        <h1>Register your business</h1>

        <p>
          Create an owner account and start managing your services,
          appointments and live queue.
        </p>

        <h3 className="form-section-title">Owner account</h3>

        <label>
          Owner full name
          <input
            name="name"
            value={form.name}
            onChange={change}
            minLength="2"
            maxLength="80"
            required
            placeholder="Your full name"
          />
        </label>

        <label>
          Email address
          <input
            name="email"
            type="email"
            value={form.email}
            onChange={change}
            required
            placeholder="owner@example.com"
          />
        </label>

        <label>
          Password
          <input
            name="password"
            type="password"
            value={form.password}
            onChange={change}
            minLength="8"
            required
            placeholder="At least 8 characters"
          />
        </label>

        <h3 className="form-section-title">Business details</h3>

        <label>
          Business name
          <input
            name="businessName"
            value={form.businessName}
            onChange={change}
            minLength="2"
            maxLength="100"
            required
            placeholder="Your business name"
          />
        </label>

        <label>
          Business category
          <select
            name="category"
            value={form.category}
            onChange={change}
            required
          >
            {categories.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </label>

        <label>
          Description
          <textarea
            name="description"
            value={form.description}
            onChange={change}
            maxLength="500"
            rows="3"
            placeholder="Briefly describe your business"
          />
        </label>

        <label>
          Address
          <input
            name="address"
            value={form.address}
            onChange={change}
            placeholder="Business address"
          />
        </label>

        <label>
          Phone number
          <input
            name="phone"
            value={form.phone}
            onChange={change}
            maxLength="20"
            placeholder="Contact number"
          />
        </label>

        <div className="time-fields">
          <label>
            Opening time
            <input
              name="openingTime"
              type="time"
              value={form.openingTime}
              onChange={change}
            />
          </label>

          <label>
            Closing time
            <input
              name="closingTime"
              type="time"
              value={form.closingTime}
              onChange={change}
            />
          </label>
        </div>

        {error && <div className="alert">{error}</div>}

        <button className="button primary full" disabled={busy}>
          {busy ? 'Registering…' : 'Create business account'}
        </button>

        <div className="auth-switch">
          Already have an account? <Link to="/login">Sign in</Link>
        </div>
      </form>
    </main>
  );
}


// BUSINESS DETAILS AND BOOKING

function BusinessPage() {
  const { id } = useParams();
  const { user } = useAuth();

  const [data, setData] = useState(null);
  const [service, setService] = useState('');
  const [date, setDate] = useState(new Date().toLocaleDateString('en-CA'));
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [language, setLanguage] = useState('en');
  const [translatedDescription, setTranslatedDescription] = useState('');
  const [translationBusy, setTranslationBusy] = useState(false);
  const [translationError, setTranslationError] = useState('');

  useEffect(() => {
    setLanguage('en');
    setTranslatedDescription('');
    api.get(`/businesses/${id}`)
      .then(r => {
        setData(r.data);
        setService(r.data.services[0]?._id || '');
      })
      .catch(e => {
        setErr(
          e.response?.data?.message ||
          'Could not load provider.'
        );
      });
  }, [id]);

  async function book() {
    setMsg('');
    setErr('');

    if (!user) {
      return setErr('Please sign in as a customer before booking.');
    }

    if (user.role !== 'customer') {
      return setErr('Only customer accounts can book appointments.');
    }

    try {
      const r = await api.post('/appointments', {
        businessId: id,
        serviceId: service,
        appointmentDate: date
      });

      setMsg(
        `Booking confirmed! Your token is #${r.data.appointment.tokenNumber}.`
      );
    } catch (e) {
      setErr(e.response?.data?.message || 'Booking failed.');
    }
  }

  async function changeDescriptionLanguage(nextLanguage) {
    setLanguage(nextLanguage);
    setTranslationError('');
    if (nextLanguage === 'en') {
      setTranslatedDescription('');
      return;
    }
    setTranslationBusy(true);
    try {
      const response = await api.post(`/businesses/${id}/translate`, { language: nextLanguage });
      setTranslatedDescription(response.data.translatedText || '');
    } catch (e) {
      setTranslationError(e.response?.data?.message || 'Translation is temporarily unavailable.');
      setLanguage('en');
      setTranslatedDescription('');
    } finally {
      setTranslationBusy(false);
    }
  }

  if (!data) {
    return <main className="section">{err || 'Loading provider…'}</main>;
  }

  return (
    <main className="section narrow">
      <Link to="/" className="back-link">← All providers</Link>

      <div className="detail-card">
        <span className="eyebrow">{data.business.category}</span>

        <h1>{data.business.name}</h1>

        <section className="business-description-block">
          <h2>About this business</h2>
          <p>{language === 'en' ? data.business.description : (translatedDescription || data.business.description)}</p>
          <div className="description-language-row">
            <label htmlFor="business-description-language">Translate description</label>
            <select
              id="business-description-language"
              value={language}
              onChange={e => changeDescriptionLanguage(e.target.value)}
              disabled={translationBusy}
            >
              <option value="en">English (original)</option>
              <option value="hi">हिन्दी</option>
              <option value="te">తెలుగు</option>
              <option value="ta">தமிழ்</option>
              <option value="kn">ಕನ್ನಡ</option>
              <option value="ml">മലയാളം</option>
              <option value="bn">বাংলা</option>
              <option value="mr">मराठी</option>
              <option value="gu">ગુજરાતી</option>
              <option value="pa">ਪੰਜਾਬੀ</option>
              <option value="ur">اردو</option>
              <option value="fr">Français</option>
              <option value="es">Español</option>
              <option value="de">Deutsch</option>
              <option value="it">Italiano</option>
              <option value="pt">Português</option>
              <option value="ar">العربية</option>
              <option value="zh">中文</option>
              <option value="ja">日本語</option>
              <option value="ko">한국어</option>
              <option value="ru">Русский</option>
            </select>
            {translationBusy && <small>Translating…</small>}
          </div>
          {translationError && <p className="translation-error">{translationError}</p>}
        </section>
        <p className="muted">{data.business.address}</p>

        <h3>Available services</h3>

        {data.services.map(s => (
          <label className="service-option" key={s._id}>
            <input
              type="radio"
              name="service"
              checked={service === s._id}
              onChange={() => setService(s._id)}
            />

            <span>
              <b>{s.name}</b>
              <small>{s.durationMinutes} min · ₹{s.price}</small>
            </span>
          </label>
        ))}

        {!data.services.length && (
          <p>No active services are available right now.</p>
        )}

        <label>
          Appointment date
          <input
            type="date"
            min={new Date().toLocaleDateString('en-CA')}
            value={date}
            onChange={e => setDate(e.target.value)}
          />
        </label>

        <button
          className="button primary full"
          disabled={!service}
          onClick={book}
        >
          Book appointment <ArrowRight size={16} />
        </button>

        {msg && <div className="success">{msg}</div>}
        {err && <div className="alert">{err}</div>}

        {/* CUSTOMER BUSINESS GALLERY */}

        <section className="customer-business-gallery">
          <span className="eyebrow">DISCOVER OUR BUSINESS</span>

          <h2>Our Gallery</h2>

          <p>
            Take a look at our business, facilities and services.
          </p>

          {((data.business.businessMedia || []).length + (data.business.businessImages || []).length) > 0 ? (
            <div className="business-gallery">
              {(data.business.businessMedia || []).map(media => (
                <a href={media.url} target="_blank" rel="noopener noreferrer" className="gallery-item" key={media._id}>
                  {media.type === 'video' ? (
                    <video src={media.url} controls preload="metadata" aria-label={`${data.business.name} business video`} />
                  ) : (
                    <img src={media.url} alt={`${data.business.name} gallery`} loading="lazy" />
                  )}
                  {media.type === 'video' && <span className="media-type-label">VIDEO</span>}
                </a>
              ))}
              {(data.business.businessImages || []).map(image => (
                <a href={image.url} target="_blank" rel="noopener noreferrer" className="gallery-item" key={image._id}>
                  <img src={image.url} alt={`${data.business.name} gallery`} loading="lazy" />
                </a>
              ))}
            </div>
          ) : (
            <div className="empty">Business photos and videos will be available soon.</div>
          )}
        </section>

      </div>
    </main>
  );
}


// CUSTOMER DASHBOARD



function CustomerDashboard() {
  const { user } = useAuth();

  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [notifications, setNotifications] = useState([]);
  const [pushEnabled, setPushEnabled] = useState(false);

  const [permission, setPermission] = useState(
    'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );

  // LOAD CUSTOMER APPOINTMENTS
  async function load() {
    try {
      const r = await api.get('/appointments/mine');
      const appointments = r.data.appointments || [];

      setItems(appointments);
      setError('');

      return appointments;
    } catch (e) {
      setError(
        e.response?.data?.message || 'Please sign in.'
      );

      return [];
    }
  }

  // LOAD APPOINTMENTS WHEN DASHBOARD OPENS
  useEffect(() => {
    load();
  }, []);

  // CHECK EXISTING PUSH SUBSCRIPTION
  useEffect(() => {
    let active = true;

    async function checkPushSubscription() {
      try {
        if (
          !('serviceWorker' in navigator) ||
          !('PushManager' in window) ||
          !('Notification' in window)
        ) {
          return;
        }

        const token = sessionStorage.getItem('qp_token');

        if (!token || Notification.permission !== 'granted') {
          return;
        }

        const registration =
          await navigator.serviceWorker.register('/sw.js');

        await navigator.serviceWorker.ready;

        const subscription =
          await registration.pushManager.getSubscription();

        if (!subscription || !active) {
          return;
        }

        await api.post(
          '/notifications/subscribe',
          subscription.toJSON()
        );

        if (active) {
          setPushEnabled(true);
          setPermission(Notification.permission);
        }
      } catch (error) {
        console.error(
          'Push subscription check failed:',
          error
        );
      }
    }

    checkPushSubscription();

    return () => {
      active = false;
    };
  }, []);

  // ENABLE PUSH NOTIFICATIONS
  async function enableBrowserNotifications() {
    try {
      setError('');

      if (
        !('serviceWorker' in navigator) ||
        !('PushManager' in window) ||
        !('Notification' in window)
      ) {
        setError(
          'Push notifications are not supported in this browser.'
        );
        return;
      }

      // iOS requires an installed Home Screen web app
      const isIOS = /iphone|ipad|ipod/i.test(
        navigator.userAgent
      );

      const isInstalledIOS =
        window.navigator.standalone === true ||
        window.matchMedia(
          '(display-mode: standalone)'
        ).matches;

      if (isIOS && !isInstalledIOS) {
        setError(
          'On iPhone, open QueuePilot in Safari, tap Share, and choose Add to Home Screen. Then open the installed app.'
        );
        return;
      }

      // ASK USER FOR PERMISSION
      const permissionResult =
        await Notification.requestPermission();

      setPermission(permissionResult);

      if (permissionResult !== 'granted') {
        setError(
          'Notification permission was not granted. Please enable notifications in browser settings.'
        );
        return;
      }

      // REGISTER SERVICE WORKER
      const registration =
        await navigator.serviceWorker.register('/sw.js');

      await navigator.serviceWorker.ready;

      // GET VAPID PUBLIC KEY
      const response = await api.get(
        '/notifications/public-key'
      );

      const publicKey = response.data.publicKey;

      if (!publicKey) {
        setError(
          'VAPID public key is missing on the server.'
        );
        return;
      }

      // CONVERT VAPID KEY
      const normalizedKey = publicKey
        .replace(/-/g, '+')
        .replace(/_/g, '/');

      const paddedKey = normalizedKey.padEnd(
        normalizedKey.length +
          (4 - normalizedKey.length % 4) % 4,
        '='
      );

      const applicationServerKey = Uint8Array.from(
        atob(paddedKey),
        c => c.charCodeAt(0)
      );

      // GET OR CREATE PUSH SUBSCRIPTION
      let subscription =
        await registration.pushManager.getSubscription();

      if (!subscription) {
        subscription =
          await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey
          });
      }

      // SAVE SUBSCRIPTION IN BACKEND
      await api.post(
        '/notifications/subscribe',
        subscription.toJSON()
      );

      setPushEnabled(true);
      setPermission('granted');
      setError('');

      alert('QueuePilot notifications enabled!');

    } catch (error) {
      console.error('Push notification error:', error);

      setError(
        error.response?.data?.message ||
        error.message ||
        'Unable to enable notifications.'
      );
    }
  }

  // SOCKET.IO REAL-TIME UPDATES
  useEffect(() => {
    const token = sessionStorage.getItem('qp_token');

    if (!token) return;

    const socket = io(SOCKET_URL, {
      auth: { token }
    });

    async function handleAppointmentUpdate(event) {
      const appointments = await load();

      if (event?.status !== 'called') {
        return;
      }

      const appointment = appointments.find(
        a => String(a._id) === String(event.appointmentId)
      );

      if (!appointment) return;

      const title = 'Your turn is here!';

      const message =
        `Your queue number #${appointment.tokenNumber} ` +
        `at ${appointment.business?.name || 'the business'} ` +
        'has been called. Please proceed to the counter.';

      const notification = {
        id: `${event.appointmentId}-${Date.now()}`,
        title,
        message,
        time: new Date().toLocaleTimeString()
      };

      // IN-APP NOTIFICATION
      setNotifications(previous => [
        notification,
        ...previous
      ].slice(0, 5));

      // Background/browser push is handled by the server
      // through Web Push and the service worker.
    }

    socket.on(
      'appointment-updated',
      handleAppointmentUpdate
    );

    socket.on('queue-updated', load);

    return () => {
      socket.off(
        'appointment-updated',
        handleAppointmentUpdate
      );

      socket.off('queue-updated', load);

      socket.disconnect();
    };
  }, []);

  // CANCEL APPOINTMENT
  async function cancel(id) {
    try {
      await api.patch(`/appointments/${id}/cancel`);
      await load();
    } catch (e) {
      setError(
        e.response?.data?.message ||
        'Could not cancel appointment.'
      );
    }
  }

  return (
    <main className="section narrow">

      <div className="section-heading">
        <div>
          <span className="eyebrow">CUSTOMER SPACE</span>

          <h2>
            Hello, {user?.name || 'there'}
          </h2>

          <p>
            Your appointments and queue status.
          </p>
        </div>

        <div
          style={{
            display: 'flex',
            gap: 10,
            flexWrap: 'wrap'
          }}
        >
          <Link to="/" className="button secondary">
            Book a service
          </Link>

          {!pushEnabled &&
            permission !== 'denied' &&
            permission !== 'unsupported' && (
              <button
                className="button primary"
                onClick={enableBrowserNotifications}
              >
                <Bell size={16} />
                Enable notifications
              </button>
            )}

          {pushEnabled && (
            <span className="status serving">
              Push notifications enabled
            </span>
          )}

          {permission === 'denied' && !pushEnabled && (
            <span className="status">
              Notifications blocked. Enable them in browser settings.
            </span>
          )}
        </div>
      </div>

      {error && (
        <div className="alert">{error}</div>
      )}

      {/* IN-APP NOTIFICATIONS */}

      {notifications.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <h3>
            <Bell size={18} /> Notifications
          </h3>

          {notifications.map(n => (
            <div
              key={n.id}
              style={{
                padding: 16,
                marginBottom: 10,
                borderRadius: 12,
                border: '1px solid #b7e4c7',
                background: '#f0fff4'
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 10
                }}
              >
                <strong>{n.title}</strong>

                <button
                  className="text-action"
                  onClick={() =>
                    setNotifications(previous =>
                      previous.filter(
                        item => item.id !== n.id
                      )
                    )
                  }
                >
                  Dismiss
                </button>
              </div>

              <p>{n.message}</p>

              <small>{n.time}</small>
            </div>
          ))}
        </div>
      )}

      {/* CUSTOMER APPOINTMENTS */}

      {items.length ? (
        items.map(a => (
          <div
            className="appointment-card"
            key={a._id}
          >
            <div>
              <span className="eyebrow">
                {a.business?.category} · {a.appointmentDate}
              </span>

              <h3>{a.business?.name}</h3>

              <p>
                {a.service?.name} · Token #{a.tokenNumber}
              </p>
            </div>

            <div className="appointment-side">
              <span className={`status ${a.status}`}>
                {a.status}
              </span>

              {a.status === 'waiting' && (
                <button
                  className="text-action"
                  onClick={() => cancel(a._id)}
                >
                  Cancel booking
                </button>
              )}
            </div>

            <div className="wait-line">
              Estimated wait: about {a.estimatedWaitMinutes} minutes
            </div>
          </div>
        ))
      ) : (
        !error && (
          <div className="empty">
            No appointments yet.{' '}
            <Link to="/">Explore providers</Link>
          </div>
        )
      )}

    </main>
  );
}


// BUSINESS OWNER DASHBOARD

function AdminDashboard() {
  const { user, logout } = useAuth();
  const nav = useNavigate();

const [items, setItems] = useState([]);
const [overview, setOverview] = useState({});
const [services, setServices] = useState([]);

// Business gallery supports an unlimited total number of photos/videos.
const [businessMedia, setBusinessMedia] = useState([]);
const [mediaBusy, setMediaBusy] = useState(false);
  const [profile, setProfile] = useState({
    name: '',
    category: 'Other',
    description: '',
    address: '',
    phone: '',
    openingTime: '09:00',
    closingTime: '18:00'
  });

  const [serviceForm, setServiceForm] = useState({
    name: '',
    description: '',
    durationMinutes: 15,
    price: 0
  });

  const [editingId, setEditingId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function load() {
    try {
      const [a, b, c, d] = await Promise.all([
        api.get('/appointments/business/today'),
        api.get('/analytics/overview'),
        api.get('/services/mine'),
        api.get('/businesses/mine')
      ]);

      setItems(a.data.appointments || []);
      setOverview(b.data.overview || {});
      setServices(c.data.services || []);

      const p = d.data.business || {};

      setBusinessMedia(p.businessMedia || []);

      setProfile({
        name: p.name || '',
        category: p.category || 'Other',
        description: p.description || '',
        address: p.address || '',
        phone: p.phone || '',
        openingTime: p.openingTime || '09:00',
        closingTime: p.closingTime || '18:00'
      });

      setError('');
    } catch (e) {
      setError(
        e.response?.data?.message ||
        'Could not load business dashboard.'
      );
    }
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    // UPDATED: sessionStorage instead of localStorage
    const token = sessionStorage.getItem('qp_token');

    if (!token) return;

    const s = io(SOCKET_URL, {
      auth: { token }
    });

    s.on('queue-updated', load);

    return () => s.disconnect();
  }, []);

  async function action(path, body) {
    try {
      await api.patch(path, body);
      setNotice('Queue updated.');
      await load();
    } catch (e) {
      setError(e.response?.data?.message || 'Action failed.');
    }
  }

  async function next() {
    try {
      const businessId = user?.business?._id || user?.business;

      await api.post(`/queue/${businessId}/next`);

      setNotice('Next token called.');
      await load();
    } catch (e) {
      setError(e.response?.data?.message || 'No waiting customers.');
    }
  }

  async function saveProfile(e) {
    e.preventDefault();

    setError('');
    setNotice('');

    try {
      await api.patch('/businesses/mine', profile);

      setNotice('Business profile updated.');

      await load();
    } catch (e) {
      setError(
        e.response?.data?.message ||
        'Could not update business profile.'
      );
    }
  }

// Upload photos/videos in batches of up to 10 files per request.
async function uploadBusinessMedia(e) {
  const files = Array.from(e.target.files || []);
  if (!files.length) return;
  setMediaBusy(true);
  setError('');
  setNotice('');
  try {
    const batchSize = 10;
    for (let index = 0; index < files.length; index += batchSize) {
      const formData = new FormData();
      files.slice(index, index + batchSize).forEach(file => formData.append('media', file));
      const response = await api.post('/businesses/mine/media', formData);
      setBusinessMedia(response.data.businessMedia || []);
    }
    setNotice(`${files.length} gallery file(s) uploaded successfully.`);
  } catch (e) {
    setError(e.response?.data?.message || 'Could not upload the selected photos/videos.');
    await load();
  } finally {
    setMediaBusy(false);
    e.target.value = '';
  }
}

async function deleteBusinessMedia(mediaId) {
  const confirmed = window.confirm('Are you sure you want to delete this gallery item?');
  if (!confirmed) return;
  setError('');
  setNotice('');
  try {
    const response = await api.delete(`/businesses/mine/media/${mediaId}`);
    setBusinessMedia(response.data.businessMedia || []);
    setNotice('Gallery item deleted successfully.');
  } catch (e) {
    setError(e.response?.data?.message || 'Could not delete this gallery item.');
  }
}

  // DELETE BUSINESS ACCOUNT

  async function deleteBusinessAccount() {
    const confirmed = window.confirm(
      'Are you sure you want to close your business account? Your business and services will disappear from Explore. Existing appointment records will be preserved. This action cannot be undone from your dashboard.'
    );

    if (!confirmed) return;

    setError('');
    setNotice('');

    try {
      const response = await api.delete('/businesses/mine');

      setNotice(
        response.data.message ||
        'Business account deactivated.'
      );

      logout();
      nav('/');
    } catch (e) {
      setError(
        e.response?.data?.message ||
        'Could not close your business account.'
      );
    }
  }

  // ADD OR UPDATE SERVICE

  async function saveService(e) {
    e.preventDefault();

    setError('');
    setNotice('');

    try {
      const payload = {
        ...serviceForm,
        durationMinutes: Number(serviceForm.durationMinutes),
        price: Number(serviceForm.price)
      };

      if (editingId) {
        await api.patch(`/services/${editingId}`, payload);
      } else {
        await api.post('/services', payload);
      }

      setServiceForm({
        name: '',
        description: '',
        durationMinutes: 15,
        price: 0
      });

      const wasEditing = Boolean(editingId);

      setEditingId('');

      setNotice(wasEditing ? 'Service updated.' : 'Service added.');

      await load();
    } catch (e) {
      setError(
        e.response?.data?.message ||
        'Could not save service.'
      );
    }
  }

  function editService(s) {
    setEditingId(s._id);

    setServiceForm({
      name: s.name || '',
      description: s.description || '',
      durationMinutes: s.durationMinutes || 15,
      price: s.price || 0
    });

    window.scrollTo({
      top: document.body.scrollHeight,
      behavior: 'smooth'
    });
  }

  // DELETE SERVICE

  async function deactivateService(id) {
    const confirmed = window.confirm(
      'Delete this service? It will disappear from the customer-facing page and customers will no longer be able to book it. Existing appointments will be preserved.'
    );

    if (!confirmed) return;

    setError('');
    setNotice('');

    try {
      await api.delete(`/services/${id}`);

      setNotice('Service deleted successfully.');

      await load();
    } catch (e) {
      setError(
        e.response?.data?.message ||
        'Could not delete service.'
      );
    }
  }

  const categories = [
    'Clinic',
    'Diagnostic Centre',
    'Salon',
    'Beauty Parlour',
    'Spa & Wellness',
    'Dental Clinic',
    'Hospital',
    'Vehicle Service Centre',
    'Repair Centre',
    'Electronics Repair',
    'Mobile Repair',
    'Tailoring & Boutique',
    'Education & Coaching',
    'Saree Pre Pleating & Box Folding',
    'Real Estate',
    'Automy',
    'Health Insurance',
    'Other'
  ];

  return (
    <main className="section">
      <div className="section-heading">
        <div>
          <span className="eyebrow">BUSINESS CONTROL CENTRE</span>

          <h2>
            {user?.business?.name || 'Business dashboard'}
          </h2>

          <p>
            Manage your business profile, services, appointments and live queue.
          </p>
        </div>

        <button className="button primary" onClick={next}>
          Call next token <ArrowRight size={16} />
        </button>
      </div>

      {error && <div className="alert">{error}</div>}
      {notice && <div className="success">{notice}</div>}

      <div className="metric-grid">
        {[
          ['Total bookings', overview.total ?? 0],
          ['Waiting', overview.waiting ?? 0],
          ['In service', overview.active ?? 0],
          ['Completed', overview.completed ?? 0]
        ].map(([label, value]) => (
          <div className="metric" key={label}>
            <span>{label}</span>
            <b>{value}</b>
          </div>
        ))}
      </div>

      {/* BUSINESS PROFILE */}

      <section className="owner-panel">
        <div className="owner-panel-heading">
          <div>
            <span className="eyebrow">BUSINESS SETTINGS</span>
            <h3>Business profile</h3>
          </div>
        </div>

        <form className="owner-form-grid" onSubmit={saveProfile}>
          <label>
            Business name
            <input
              value={profile.name}
              onChange={e => setProfile({
                ...profile,
                name: e.target.value
              })}
              required
              maxLength="100"
            />
          </label>

          <label>
            Category
            <select
              value={profile.category}
              onChange={e => setProfile({
                ...profile,
                category: e.target.value
              })}
            >
              {categories.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>

          <label className="span-two">
            Description
            <textarea
              rows="2"
              value={profile.description}
              onChange={e => setProfile({
                ...profile,
                description: e.target.value
              })}
            />
          </label>

          <label>
            Address
            <input
              value={profile.address}
              onChange={e => setProfile({
                ...profile,
                address: e.target.value
              })}
            />
          </label>

          <label>
            Phone
            <input
              value={profile.phone}
              onChange={e => setProfile({
                ...profile,
                phone: e.target.value
              })}
            />
          </label>

          <label>
            Opening time
            <input
              type="time"
              value={profile.openingTime}
              onChange={e => setProfile({
                ...profile,
                openingTime: e.target.value
              })}
            />
          </label>

          <label>
            Closing time
            <input
              type="time"
              value={profile.closingTime}
              onChange={e => setProfile({
                ...profile,
                closingTime: e.target.value
              })}
            />
          </label>

          <div className="span-two">
            <button className="button primary" type="submit">
              Save business profile
            </button>
          </div>
        </form>

        {/* DANGER ZONE */}

        <div className="danger-zone">
          <div>
            <span className="eyebrow">DANGER ZONE</span>

            <h4>Delete business account</h4>

            <p>
              Close your business account and remove your business
              and services from the public Explore page. Existing
              appointment records will be preserved.
            </p>
          </div>

          <button
            type="button"
            className="button danger-button"
            onClick={deleteBusinessAccount}
          >
            Delete Business Account
          </button>
        </div>
      </section>
      
      {/* BUSINESS PHOTO AND VIDEO GALLERY */}
      <section className="owner-panel">
        <div className="owner-panel-heading">
          <div>
            <span className="eyebrow">BUSINESS MEDIA GALLERY</span>
            <h3>Showcase your business</h3>
            <p>Upload as many photos and videos as you need. Files are added in batches; there is no total gallery item limit.</p>
          </div>
        </div>
        <div className="business-upload-area">
          <label className="button primary upload-label">
            {mediaBusy ? 'Uploading media…' : '＋ Upload photos and videos'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
              multiple
              disabled={mediaBusy}
              onChange={uploadBusinessMedia}
              hidden
            />
          </label>
          <small>Images: JPG, PNG, WEBP, GIF · Videos: MP4, WEBM, MOV · Maximum 100 MB per file · 10 files per request</small>
        </div>
        {businessMedia.length > 0 ? (
          <div className="business-gallery owner-gallery">
            {businessMedia.map(media => (
              <div className="gallery-item" key={media._id}>
                {media.type === 'video' ? (
                  <video src={media.url} controls preload="metadata" />
                ) : (
                  <img src={media.url} alt="Business gallery" />
                )}
                <span className="media-type-label">{media.type === 'video' ? 'VIDEO' : 'PHOTO'}</span>
                <button type="button" className="gallery-delete" disabled={mediaBusy} onClick={() => deleteBusinessMedia(media._id)}>Delete</button>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty">No business photos or videos uploaded yet.</div>
        )}
      </section>


      {/* SERVICE MANAGEMENT */}

      <section className="owner-panel">
        <div className="owner-panel-heading">
          <div>
            <span className="eyebrow">SERVICE MANAGEMENT</span>
            <h3>Your services</h3>

            <p>
              Add separate services offered by this business.
              Customers will see active services on your public page.
            </p>
          </div>
        </div>

        <div className="owner-service-list">
          {services.length
            ? services.map(s => (
                <div
                  className={`owner-service-row ${s.isActive ? '' : 'inactive'}`}
                  key={s._id}
                >
                  <div>
                    <b>{s.name}</b>

                    <p>
                      {s.description || 'No description'} ·
                      {' '}{s.durationMinutes} min · ₹{s.price}
                    </p>

                    <small>{s.isActive ? 'Active' : 'Inactive'}</small>
                  </div>

                  <div className="owner-service-actions">
                    {s.isActive && <>
                      <button
                        type="button"
                        onClick={() => editService(s)}
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        className="delete-service-button"
                        onClick={() => deactivateService(s._id)}
                      >
                        Delete
                      </button>
                    </>}
                  </div>
                </div>
              ))
            : <div className="empty">
                No services added yet. Add your first service below.
              </div>
          }
        </div>

        <form className="service-editor" onSubmit={saveService}>
          <h4>{editingId ? 'Edit service' : 'Add a new service'}</h4>

          <div className="owner-form-grid">
            <label>
              Service name
              <input
                value={serviceForm.name}
                onChange={e => setServiceForm({
                  ...serviceForm,
                  name: e.target.value
                })}
                required
                maxLength="100"
                placeholder="e.g. Haircut / General Consultation"
              />
            </label>

            <label>
              Description
              <input
                value={serviceForm.description}
                onChange={e => setServiceForm({
                  ...serviceForm,
                  description: e.target.value
                })}
                placeholder="Short service description"
              />
            </label>

            <label>
              Duration (minutes)
              <input
                type="number"
                min="5"
                max="240"
                value={serviceForm.durationMinutes}
                onChange={e => setServiceForm({
                  ...serviceForm,
                  durationMinutes: e.target.value
                })}
                required
              />
            </label>

            <label>
              Price (₹)
              <input
                type="number"
                min="0"
                step="0.01"
                value={serviceForm.price}
                onChange={e => setServiceForm({
                  ...serviceForm,
                  price: e.target.value
                })}
                required
              />
            </label>
          </div>

          <div className="form-actions">
            <button className="button primary" type="submit">
              {editingId ? 'Update service' : 'Add service'}
            </button>

            {editingId && (
              <button
                className="button secondary"
                type="button"
                onClick={() => {
                  setEditingId('');

                  setServiceForm({
                    name: '',
                    description: '',
                    durationMinutes: 15,
                    price: 0
                  });
                }}
              >
                Cancel edit
              </button>
            )}
          </div>
        </form>
      </section>

      {/* LIVE QUEUE */}

      <div className="table-wrap">
        <div className="table-title">
          <h3>Today's queue</h3>
          <span>{items.length} appointments</span>
        </div>

        {items.length
          ? <table>
              <thead>
  <tr>
    <th>Token</th>
    <th>Customer</th>
    <th>Phone Number</th>
    <th>Address</th>
    <th>Service</th>
    <th>Status</th>
    <th>Actions</th>
  </tr>
</thead>
              <tbody>
                {items.map(a => (
                  <tr key={a._id}>
  <td><b>#{a.tokenNumber}</b></td>
  <td>{a.customer?.name || 'N/A'}</td>
  <td>{a.customer?.phone || 'N/A'}</td>
  <td>{a.customer?.address || 'N/A'}</td>
  <td>{a.service?.name || 'N/A'}</td>

                    <td>
                      <span className={`status ${a.status}`}>
                        {a.status}
                      </span>
                    </td>

                    <td className="actions">
                      {a.status === 'waiting' && (
                        <button
                          onClick={() => action(
                            `/queue/manage/${a._id}`,
                            { status: 'called' }
                          )}
                        >
                          Call
                        </button>
                      )}

                      {a.status === 'called' && (
                        <button
                          onClick={() => action(
                            `/queue/manage/${a._id}`,
                            { status: 'serving' }
                          )}
                        >
                          Start
                        </button>
                      )}

                      {['called', 'serving'].includes(a.status) && (
                        <button
                          onClick={() => action(
                            `/queue/manage/${a._id}`,
                            { status: 'completed' }
                          )}
                        >
                          Complete
                        </button>
                      )}

                      {a.status === 'waiting' && (
                        <button
                          onClick={() => action(
                            `/queue/manage/${a._id}`,
                            { status: 'skipped' }
                          )}
                        >
                          Skip
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          : <div className="empty">
              No bookings for today yet.
            </div>
        }
      </div>
    </main>
  );
}


// NOT FOUND PAGE

function NotFound() {
  return (
    <main className="section narrow">
      <h1>Page not found</h1>
      <Link to="/">Return home</Link>
    </main>
  );
}


// MAIN APP

export default function App() {
  return (
    <AuthProvider>
      <Shell />
    </AuthProvider>
  );
}
