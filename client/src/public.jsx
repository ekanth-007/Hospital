import React, { useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, CalendarDays, Check, Clock, HeartPulse, Mail, MapPin, ShieldCheck, Stethoscope, Users } from 'lucide-react';
import { request, todayISO } from './api';
import { AvailabilityCalendar } from './AvailabilityCalendar';
import { FacilitiesSection } from './FacilitiesSection';
import { PublicReviews } from './PublicReviews';
import { formatRupees, PaymentPanel } from './PaymentPanel';
import { DoctorPortrait, BookLink, DepartmentCard, DoctorCard, Loading, Notice, PageTitle, SectionHeading, useLoad, useSession } from './shared';

export function Home() {
  const departments = useLoad('/departments');
  const doctors = useLoad('/doctors');
  const content = useLoad('/content/home');
  const facilities = useLoad('/content/facilities');
  return <>
    <section className="hero"><div className="container hero-grid">
      <div className="hero-copy"><span className="eyebrow"><span className="eyebrow-line"/> HOSPITAL &amp; CLINIC</span>
        <h1>{content.data?.title || 'Hospital & Clinic'}<span className="hero-period">.</span></h1>
        <p>{content.data?.body || 'Browse departments and doctors, and request an appointment.'}</p>
        <div className="hero-actions"><BookLink/><Link to="/doctors" className="button secondary">Explore doctors <ArrowRight size={18}/></Link></div>
        <div className="hero-details"><span><CalendarDays size={17}/> Online appointments</span><span><Users size={17}/> Specialist care</span></div>
      </div>
      <div className="hero-art"><img src="/clinic.svg" alt="Illustration of a clinic building"/>
        <div className="art-caption"><span className="caption-icon"><HeartPulse size={20}/></span><span><strong>Hospital &amp; Clinic</strong></span></div>
      </div>
    </div></section>
    <section className="section container"><SectionHeading eyebrow="OUR DEPARTMENTS" title="Care for every need" description="Explore our departments and find the care that fits your needs." link="/departments" linkText="All departments"/>
      <Loading state={departments}><div className="three-grid">{departments.data?.slice(0,3).map((d,i) => <DepartmentCard key={d._id} item={d} index={i}/>)}</div>
        {!departments.data?.length && <p>No departments have been published yet.</p>}</Loading>
    </section>
    <FacilitiesSection content={facilities.data}/>
    <section className="soft-section"><div className="section container"><SectionHeading eyebrow="OUR SPECIALISTS" title="Meet our doctors" link="/doctors" linkText="All doctors"/>
      <Loading state={doctors}><div className="three-grid">{doctors.data?.slice(0,3).map((d,i) => <DoctorCard key={d._id} item={d} index={i}/>)}</div>
        {!doctors.data?.length && <p>No doctors have been listed yet.</p>}</Loading>
    </div></section>
    <section className="container section"><div className="cta"><div><span className="eyebrow">PLAN YOUR VISIT</span><h2>Ready to request an appointment?</h2><p>Choose a doctor and an available time that works for you.</p></div><BookLink/></div></section>
  </>;
}
export function About() {
  const content = useLoad('/content/about');
  return <><PageTitle eyebrow="ABOUT US" title="About the hospital"/>
    <div className="container section split"><div>{content.loading ? <p>Loading…</p> : content.data
      ? <><h2>{content.data.title}</h2><p>{content.data.body}</p></> : <p>Hospital information has not been published yet.</p>}
      <BookLink/></div><img className="about-art" src="/clinic.svg" alt="Illustration of a clinic building"/></div></>;
}
export function Departments() {
  const state = useLoad('/departments');
  return <><PageTitle eyebrow="OUR CARE" title="Departments">Explore the services available at the clinic.</PageTitle>
    <div className="container section"><Loading state={state}><div className="three-grid">{state.data?.map((d,i) => <DepartmentCard key={d._id} item={d} index={i}/>)}</div></Loading></div></>;
}
export function DepartmentDetail() {
  const { slug } = useParams();
  const state = useLoad(`/departments/${encodeURIComponent(slug)}`);
  const doctors = useLoad(state.data ? `/doctors?departmentId=${state.data._id}` : null);
  return <div className="container section"><Link className="text-link" to="/departments">← All departments</Link>
    <Loading state={state}><h1>{state.data?.name}</h1><p>{state.data?.description}</p><h2>Doctors in this department</h2>
      <Loading state={doctors}><div className="three-grid">{doctors.data?.map((d,i) => <DoctorCard key={d._id} item={d} index={i}/>)}</div>
        {!doctors.data?.length && <p>No doctors listed yet.</p>}</Loading>
    </Loading></div>;
}
export function Doctors() {
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');
  const departments = useLoad('/departments');
  const doctors = useLoad('/doctors');
  const filtered = (doctors.data || []).filter(d => (!department || d.departmentId === department)
    && ((d.fullName || '') + ' ' + (d.specialty || '')).toLowerCase().includes(search.trim().toLowerCase()));
  return <><PageTitle eyebrow="OUR SPECIALISTS" title="Find a doctor">Search by name or specialty, or browse by department.</PageTitle>
    <div className="container section"><div className="filters"><label>Search doctors<input value={search} onChange={e => setSearch(e.target.value)} placeholder="Name or specialty"/></label>
      <label>Department<select value={department} onChange={e => setDepartment(e.target.value)}><option value="">All departments</option>{departments.data?.map(d => <option key={d._id} value={d._id}>{d.name}</option>)}</select></label></div>
      <Loading state={doctors}><div className="three-grid">{filtered.map((d,i) => <DoctorCard key={d._id} item={d} index={i}/>)}</div>
        {!filtered.length && <div className="public-empty"><p>No matching doctors found.</p>
          {(search || department) && <button type="button" className="button secondary small" onClick={() => { setSearch(''); setDepartment(''); }}>Clear filters</button>}</div>}</Loading></div></>;
}
export function DoctorDetail() {
  const { id } = useParams();
  const state = useLoad(`/doctors/${encodeURIComponent(id)}`);
  return <div className="container section"><Link className="text-link" to="/doctors">← All doctors</Link><Loading state={state}>
    <div className="profile-hero"><DoctorPortrait key={state.data?.profileImageUrl || id} doctor={state.data}/><div><span className="pill">{state.data?.specialty}</span><h1>{state.data?.fullName}</h1>
      <p>{state.data?.experienceYears} years of experience</p><Link className="button" to={`/book?doctor=${id}`}>Book a visit <ArrowRight size={18}/></Link></div></div>
    <h2>About the doctor</h2><p>{state.data?.bio}</p><h2>Qualifications</h2><p>{state.data?.qualifications?.join(' · ')}</p>
    {state.data?.registrationNumber && <p>Medical registration · {state.data.registrationNumber}</p>}
    {!!state.data?.languages?.length && <p>Languages · {state.data.languages.join(', ')}</p>}
    {state.data?.clinicPhone && <p>Clinic contact · {state.data.clinicPhone}</p>}<PublicReviews doctorId={id}/></Loading></div>;
}
export function Contact() {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  async function submit(e) {
    e.preventDefault(); if (submitting) return;
    const form = e.currentTarget; setMessage(''); setError(''); setSubmitting(true);
    try { await request('/contact', { method: 'POST', body: Object.fromEntries(new FormData(form)) }); form.reset(); setMessage('Your enquiry has been recorded.'); }
    catch (err) { setError(err.message); } finally { setSubmitting(false); }
  }
  return <><PageTitle eyebrow="CONTACT" title="Get in touch">Send an enquiry to the clinic.</PageTitle>
    <div className="container section split"><div className="panel"><h2>Contact form</h2><form onSubmit={submit}>
      <label>Name<input name="name" required maxLength={300}/></label><label>Email<input name="email" type="email" required/></label>
      <label>Message<textarea name="message" required minLength={5} maxLength={2000} rows={5}/></label><button className="button" disabled={submitting}>{submitting ? 'Sending…' : 'Send enquiry'} <Mail size={17}/></button>
      <Notice>{message}</Notice><Notice error>{error}</Notice></form></div>
      <div className="panel"><h2>Clinic information</h2><p>Use the form to contact the clinic.</p></div>
    </div></>;
}
export function Login() {
  const { select } = useSession();
  const navigate = useNavigate(); const location = useLocation();
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  async function submit(e) {
    e.preventDefault(); setError(''); setSubmitting(true);
    try {
      const data = await request('/auth/login', { method: 'POST', body: Object.fromEntries(new FormData(e.currentTarget)) });
      select(data.user);
      navigate(location.state?.next || '/portal', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }
  return <><PageTitle eyebrow="ACCOUNT ACCESS" title="Sign in to your account">Access your appointments and clinic workspace securely.</PageTitle>
    <div className="container section narrow"><div className="panel">
      <form onSubmit={submit}>
        <label>Email<input type="email" name="email" autoComplete="email" required/></label>
        <label>Password<input type="password" name="password" autoComplete="current-password" required/></label>
        <button className="button" disabled={submitting}>{submitting ? 'Signing in…' : 'Sign in'} <ArrowRight size={18}/></button>
        <Notice error>{error}</Notice>
      </form>
      <p>New patient? <Link className="text-link" to="/register" state={location.state}>Create an account</Link></p></div></div></>;
}
export function Register() {
  const { select } = useSession(); const navigate = useNavigate(); const location = useLocation();
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  async function submit(e) {
    e.preventDefault(); setError(''); setSubmitting(true);
    try {
      const data = await request('/auth/register', { method: 'POST', body: Object.fromEntries(new FormData(e.currentTarget)) });
      select(data.user);
      navigate(location.state?.next || '/portal', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }
  return <><PageTitle eyebrow="PATIENT ACCOUNT" title="Create an account">Register to request and manage your appointments securely.</PageTitle>
    <div className="container section narrow"><div className="panel"><form onSubmit={submit}>
      <label>Full name<input name="fullName" autoComplete="name" required maxLength={300}/></label>
      <label>Email<input type="email" name="email" autoComplete="email" required/></label>
      <label>Password<input type="password" name="password" autoComplete="new-password" minLength={8} maxLength={128} required/></label>
      <button className="button" disabled={submitting}>{submitting ? 'Creating account…' : 'Create account'} <ArrowRight size={18}/></button><Notice error>{error}</Notice>
    </form><p>Already have an account? <Link className="text-link" to="/login" state={location.state}>Sign in</Link></p></div></div></>;
}
export function Book() {
  const { user, loading: sessionLoading } = useSession();
  const [params] = useSearchParams();
  const doctors = useLoad('/doctors');
  const [doctorId, setDoctor] = useState(params.get('doctor') || '');
  const patientProfile = useLoad(user?.role === 'PATIENT' ? '/profile' : null, user?._id);
  const [unknownCondition, setUnknownCondition] = useState(false);
  const paymentOptions = useLoad(doctorId ? `/doctors/${encodeURIComponent(doctorId)}/payment-options` : null);
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const initialDate = params.get('date') || '';
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(initialDate) && Number.isFinite(Date.parse(initialDate)) &&
    new Date(initialDate).toISOString().slice(0, 10) === initialDate && initialDate >= todayISO();
  const [date, setDate] = useState(validDate ? initialDate : todayISO());
  const [slot, setSlot] = useState(params.get('time') || '');
  const [result, setResult] = useState(null); const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [signInRequired, setSignInRequired] = useState(false);
  const calendarRef = useRef(null);
  const [refresh, setRefresh] = useState(0);
  const nextParams = new URLSearchParams();
  if (doctorId) nextParams.set('doctor', doctorId);
  if (date) nextParams.set('date', date);
  if (slot) nextParams.set('time', slot);
  const next = `/book?${nextParams}`;
  async function submit(e) {
    e.preventDefault();
    if (submitting) return;
    setError(''); setSignInRequired(false);
    const form = new FormData(e.currentTarget);
    const reportedCondition = unknownCondition ? 'Not known / not diagnosed' : String(form.get('reportedCondition') || '').trim();
    const symptoms = String(form.get('symptoms') || '').trim();
    if (!doctorId || !slot) {
      setError(doctorId ? 'Select an available time before requesting an appointment. If no times are shown, try another date or doctor.' : 'Select a doctor first.');
      calendarRef.current?.focus();
      calendarRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (!reportedCondition || symptoms.length < 5) { setError('Enter a condition or select “I do not know the diagnosis”, and describe your symptoms.'); return; }
    setSubmitting(true);
    try {
      const row = await request('/appointments', { method: 'POST', body: { doctorId, startAt: slot, paymentMethod,
        reportedCondition, symptoms } });
      setResult(row);
    } catch (err) {
      if (err.status === 401) { setSignInRequired(true); setError('Your session expired. Sign in again to continue.'); }
      else if (err.code === 'SLOT_UNAVAILABLE' || err.status === 409) {
        setError('This time is no longer available. Please select another time.');
        setRefresh(v => v + 1); setSlot('');
      } else {
        const details = Object.values(err.fields || {}).flat().filter(Boolean).join(' ');
        setError(details || err.message);
      }
    } finally { setSubmitting(false); }
  }
  return <><PageTitle eyebrow="APPOINTMENTS" title="Request a visit">Choose a doctor and see available and booked appointment times.</PageTitle>
    <div className="container section booking-container"><div className="panel">
      {result ? <><Notice><Check size={18}/> Appointment requested</Notice><h2>Reference {result.reference}</h2><p>Staff will review your request.</p>
        <PaymentPanel row={result} role="PATIENT" onChange={setResult}/><Link className="button" to="/portal">View appointments</Link></> :
      <form onSubmit={submit}>
          {doctors.error && <Notice error>{doctors.error}</Notice>}
          {!doctors.loading && !doctors.error && !doctors.data?.length && <Notice error>No doctors are currently listed. Please contact the clinic.</Notice>}
          <label>Doctor<select required disabled={doctors.loading || !doctors.data?.length} value={doctorId} onChange={e => { setDoctor(e.target.value); setSlot(''); setPaymentMethod('CASH'); }}>
          <option value="">Select a doctor</option>{doctors.data?.map(d => <option key={d._id} value={d._id}>{d.fullName} · {d.specialty}</option>)}</select></label>
          <div ref={calendarRef} tabIndex={-1} aria-label="Choose appointment time">
            <AvailabilityCalendar key={refresh} doctorId={doctorId} date={date} setDate={setDate} slot={slot} setSlot={setSlot} isAdmin={user?.role === 'ADMIN'}/>
          </div>
          {sessionLoading ? <p>Loading your account…</p> : user?.role === 'PATIENT' ? <>
          {doctorId && <Loading state={paymentOptions}><p>Consultation fee · {formatRupees(paymentOptions.data?.feePaise)}</p>
            <label>Payment method<select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)}>
              <option value="CASH">Cash at clinic</option><option value="ONLINE" disabled={!paymentOptions.data?.onlineAvailable}>UPI online</option>
            </select></label></Loading>}
          <Loading state={patientProfile}>{patientProfile.data && <div className="patient-summary">
            <h3>Patient information</h3><p>{patientProfile.data.user.fullName} · {patientProfile.data.user.email}</p>
            <p>Phone · {patientProfile.data.profile?.phone || 'Not provided'}</p>
            <p>Date of birth · {patientProfile.data.profile?.dateOfBirth || 'Not provided'}</p>
            <Link className="text-link" to="/portal?tab=Profile">Update patient profile</Link>
          </div>}</Loading>
          <label>Known condition or diagnosed disease
            <input name="reportedCondition" maxLength={80} required={!unknownCondition} disabled={unknownCondition} placeholder="Enter a known diagnosis"/>
          </label>
          <label className="inline-check"><input type="checkbox" checked={unknownCondition} onChange={e => setUnknownCondition(e.target.checked)}/>
            I do not know the diagnosis
          </label>
          <label>Symptoms and reason for visit<textarea name="symptoms" required minLength={5} maxLength={180} rows={4}
            placeholder="Describe your symptoms and how long you have had them"/></label>
          <p>This information will be shared with the doctor for this appointment.</p>
            {!slot && <p>Select an available date and time above to request an appointment.</p>}
            <button className="button" disabled={submitting}>{submitting ? 'Requesting…' : 'Request appointment'} <ArrowRight size={18}/></button>
        </> : <div className="hero-actions">
          <Link className="button" to="/login" state={{ next }}>Sign in to book</Link>
          <Link className="button secondary" to="/register" state={{ next }}>Register</Link>
        </div>}
        <Notice error>{error}</Notice>
          {signInRequired && <Link className="button" to="/login" state={{ next }}>Sign in again</Link>}
      </form>}
    </div></div></>;
}
export function NotFound() {
  return <div className="container section narrow"><h1>Page not found</h1><Link className="button" to="/">Return home</Link></div>;
}
