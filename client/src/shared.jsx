import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarDays, Menu, X, LogOut, Phone, Clock, MapPin, Stethoscope } from 'lucide-react';
import { request } from './api';

const Session = createContext(null);
export const useSession = () => useContext(Session);
export function SessionProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let live = true;
    localStorage.removeItem('harborview-demo');
    request('/auth/me')
      .then(data => { if (live) setUser(data.user || null); })
      .catch(() => { if (live) setUser(null); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, []);

  function select(account) { setUser(account || null); }
  async function logout() {
    try { await request('/auth/logout', { method: 'POST' }); } catch { /* ignore */ }
    setUser(null);
  }
  return <Session.Provider value={{ user, loading, select, logout }}>{children}</Session.Provider>;
}
export function useLoad(path, key, retainOnRefresh = false) {
  const [state, setState] = useState({ data: null, loading: true, error: '' });
  const [version, setVersion] = useState(0);
  const previous = useRef(null);
  useEffect(() => {
    let live = true;
    if (!path) { setState({ data: null, loading: false, error: '' }); return; }
    const sameRequest = previous.current?.path === path && previous.current?.key === key;
    previous.current = { path, key };
    setState(old => retainOnRefresh && sameRequest && old.data
      ? { ...old, loading: false, error: '' }
      : { data: null, loading: true, error: '' });
    request(path).then(data => { if (live) setState({ data, loading: false, error: '' }); })
      .catch(e => { if (live) setState(old => ({ data: retainOnRefresh && sameRequest ? old.data : null, loading: false, error: e.message })); });
    return () => { live = false; };
  }, [path, key, version, retainOnRefresh]);
  return { ...state, reload: () => setVersion(v => v + 1) };
}
export function Notice({ error, children }) {
  return children ? <div className={`notice ${error ? 'error' : 'success'}`} role={error ? 'alert' : 'status'}>{children}</div> : null;
}
export function Loading({ state, children }) {
  if (state.loading) return <div className="loading" role="status">Loading…</div>;
  if (state.error) return <Notice error><span>{state.error}</span>{state.reload && <button type="button" className="button secondary small" onClick={state.reload}>Retry</button>}</Notice>;
  return children;
}
export function Brand() {
  return <Link to="/" className="brand" aria-label="Hospital and Clinic home">
    <span className="brand-mark"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M15 3h10v12h12v10H25v12H15V25H3V15h12z" fill="currentColor"/><path d="M15 25c6 0 10-4 10-10" stroke="#fff" strokeWidth="2.5" fill="none"/></svg></span>
    <span>Hospital<small>CLINIC &amp; CARE</small></span>
  </Link>;
}
export function Layout() {
  const { user, logout } = useSession();
  const [menu, setMenu] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const menuButton = useRef(null);
  const previousPath = useRef(location.pathname);
  useEffect(() => {
    setMenu(false);
    if (previousPath.current !== location.pathname) {
      window.scrollTo(0, 0);
      previousPath.current = location.pathname;
    }
  }, [location.pathname]);
  const close = () => setMenu(false);
  async function handleLogout() {
    await logout();
    close();
    navigate('/');
  }
  if (user?.role === 'ADMIN' && location.pathname === '/portal') {
    return <>
      <header className="admin-topbar"><div className="admin-topbar-inner">
        <Brand/><span className="admin-topbar-divider"/><span className="admin-topbar-label">Administration</span>
        <div className="admin-topbar-actions"><Link to="/">Public website <ArrowRight size={15}/></Link>
          <button type="button" onClick={handleLogout}><LogOut size={16}/> Sign out</button></div>
      </div></header>
      <main><Outlet/></main>
    </>;
  }
  return <>
    <div className="topbar"><div className="container topbar-inner"><span><Clock size={14}/> Online appointments</span><span><MapPin size={14}/> Hospital &amp; Clinic</span></div></div>
    <a className="skip-link" href="#main-content">Skip to content</a>
    <header className="site-header" onKeyDown={e => { if (e.key === 'Escape' && menu) { close(); menuButton.current?.focus(); } }}><div className="container nav-inner">
      <Brand/>
      <button ref={menuButton} className="menu-toggle" onClick={() => setMenu(!menu)} aria-expanded={menu} aria-controls="main-navigation" aria-label="Toggle navigation">{menu ? <X/> : <Menu/>}</button>
      <nav id="main-navigation" className={menu ? 'nav open' : 'nav'} aria-label="Main navigation">
        {[['/', 'Home'], ['/about', 'About'], ['/departments', 'Departments'], ['/doctors', 'Doctors'], ['/contact', 'Contact']].map(([path, label]) =>
          <NavLink key={path} to={path} end={path === '/'} onClick={close}>{label}</NavLink>)}
        <div className="nav-actions">
          {user ? <><Link className="button small" to="/portal" onClick={close}>Dashboard <ArrowRight size={16}/></Link>
            <button className="icon-button" aria-label="Sign out" onClick={handleLogout}><LogOut size={18}/></button></>
            : <><Link className="login-link" to="/login" onClick={close}>Sign in</Link><Link className="button small" to="/book" onClick={close}>Book a visit <ArrowRight size={16}/></Link></>}
        </div>
      </nav>
    </div></header>
    <main id="main-content"><Outlet/></main>
    <footer><div className="container footer-grid"><div><Brand/><p>Thoughtful care, connected around you.</p></div>
      <div><h3>Explore</h3><Link to="/about">About the clinic</Link><Link to="/departments">Departments</Link><Link to="/doctors">Our doctors</Link></div>
      <div><h3>Get in touch</h3><Link to="/contact"><Phone size={15}/> Contact the clinic</Link></div>
    </div><div className="container footer-bottom">Hospital &amp; Clinic</div></footer>
  </>;
}
export function PageTitle({ eyebrow, title, children }) {
  return <div className="page-title"><div className="container"><span className="eyebrow">{eyebrow}</span><h1>{title}</h1>{children && <p>{children}</p>}</div></div>;
}
export function SectionHeading({ eyebrow, title, description, link, linkText }) {
  return <div className="section-heading"><div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2>{description && <p>{description}</p>}</div>
    {link && <Link className="text-link" to={link}>{linkText} <ArrowRight size={18}/></Link>}</div>;
}
export function DepartmentCard({ item, index = 0 }) {
  return <Link to={`/departments/${item.slug}`} className="department-card">
    <span className={`dept-icon tone-${index % 3}`}><Stethoscope size={25} aria-hidden="true"/></span>
    <h3>{item.name}</h3><p>{item.description}</p><span className="card-link">Explore department <ArrowRight size={16}/></span>
  </Link>;
}
export function Avatar({ name = '', index = 0 }) {
  const colors = [['#cde5dc', '#559789', '#d6a27f'], ['#dce6ed', '#617e91', '#b98260'], ['#e9dfd3', '#927c70', '#d3a181']];
  const [bg, coat, skin] = colors[index % 3];
  return <svg className="avatar" viewBox="0 0 120 120" role="img" aria-label={`Illustrated portrait of ${name}`}>
    <rect width="120" height="120" rx="16" fill={bg}/><circle cx="60" cy="48" r="28" fill="#344b4a"/>
    <path d="M17 120c2-26 19-39 43-39s42 13 44 39" fill={coat}/>
    <path d="M45 83l15 23 15-23-7-8H52z" fill="#f3f2e8"/>
    <path d="M53 69h14v17q-7 8-14 0z" fill={skin}/>
    <ellipse cx="60" cy="50" rx="20" ry="26" fill={skin}/>
    <path d="M39 46q2-25 22-25 19 0 21 21-12-2-21-13-7 13-22 17" fill="#344b4a"/>
    <path d="M48 84l-8 12 12 5-5 8 13 11m12-36 8 12-12 5 5 8-13 11" stroke="#e2eee6" strokeWidth="2" fill="none"/>
  </svg>;
}
export function DoctorPortrait({ doctor, index = 0 }) {
  const [failed, setFailed] = useState(false);
  if (!doctor?.profileImageUrl || failed) return <Avatar name={doctor?.fullName} index={index}/>;
  return <img className="avatar doctor-portrait" src={doctor.profileImageUrl} alt={`Portrait of ${doctor.fullName}`} onError={() => setFailed(true)}/>;
}
export function DoctorCard({ item, index = 0 }) {
  return <article className="doctor-card"><div className="doctor-card-head"><DoctorPortrait key={item.profileImageUrl || item._id} doctor={item} index={index}/><div><span className="pill">{item.specialty}</span><h3>{item.fullName}</h3>
    {item.experienceYears != null && <p>{item.experienceYears} {item.experienceYears === 1 ? 'year' : 'years'} of experience</p>}</div></div>
    <p>{item.bio}</p><div className="doctor-card-actions"><Link className="card-link" to={`/doctors/${item._id}`}>View profile <ArrowRight size={16}/></Link>
      <Link className="button secondary small" to={`/book?doctor=${encodeURIComponent(item._id)}`}>Book a visit</Link></div></article>;
}
export function BookLink() { return <Link className="button" to="/book"><CalendarDays size={18}/> Book a visit</Link>; }
