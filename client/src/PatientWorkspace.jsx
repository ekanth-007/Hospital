import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CalendarDays, CreditCard, FileHeart, FileText, Heart, LayoutDashboard, LifeBuoy, Pill, Stethoscope, UserRound } from 'lucide-react';
import { formatTime, request } from './api';
import { formatRupees, PaymentPanel } from './PaymentPanel';
import { Loading, Notice, useLoad } from './shared';
import { PublicReviews } from './PublicReviews';
import './patient-workspace.css';

const links = [
  ['Overview', LayoutDashboard], ['My profile', UserRound], ['Find doctors', Stethoscope],
  ['Appointments', CalendarDays], ['Medical history', FileHeart], ['Prescriptions', Pill],
  ['Lab reports', FileText], ['Billing', CreditCard], ['Feedback', Heart],
  ['Notifications', Bell], ['Support', LifeBuoy]
];
const isUpcoming = a => ['REQUESTED', 'CONFIRMED', 'CHECKED_IN'].includes(a.status) && new Date(a.startAt) >= new Date();
const isPrevious = a => a.status === 'COMPLETED' || new Date(a.startAt) < new Date();
function downloadSummary(row) {
  const text = ['Visit summary', 'Reference: ' + row.reference, 'Doctor: ' + row.doctorName,
    'Date: ' + formatTime(row.startAt), 'Status: ' + row.status, 'Patient-reported information:', row.reasonForVisit || 'Not provided'].join('\n');
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  const link = document.createElement('a'); link.href = url; link.download = 'visit-' + row.reference + '.txt'; link.click();
  URL.revokeObjectURL(url);
}
function VisitList({ rows, empty = 'No appointments to display.' }) {
  return rows.length ? <div className="patient-visit-list">{rows.map(a => <div className="patient-visit" key={a._id}>
    <div><strong>{a.doctorName || 'Doctor'}</strong><p>{formatTime(a.startAt)} · {a.reference}</p></div>
    <span className="patient-badge">{a.status.replaceAll('_', ' ')}</span>
  </div>)}</div> : <p>{empty}</p>;
}
function Overview({ user, visits, go }) {
  const rows = visits.data || [];
  const upcoming = rows.filter(isUpcoming);
  const previous = rows.filter(isPrevious).reverse();
  const pending = rows.filter(a => a.paymentStatus === 'PENDING' || a.paymentStatus === 'REPORTED')
    .filter(a => !['CANCELLED','REJECTED'].includes(a.status));
  return <>
    <div className="patient-welcome"><span className="eyebrow">PATIENT WORKSPACE</span><h1>Welcome, {user.fullName}</h1>
      <p>Manage your visits and keep track of your care.</p><Link className="button" to="/book">Request a visit</Link></div>
    <Loading state={visits}>
      <div className="patient-metrics">{[
        ['Upcoming visits', upcoming.length, 'Appointments'], ['Previous visits', previous.length, 'Appointments'],
        ['Pending payments', pending.length, 'Billing']
      ].map(([label, count, target]) => <button key={label} type="button" onClick={() => go(target)}><span>{label}</span><strong>{count}</strong></button>)}</div>
      <section className="patient-panel"><div className="patient-panel-head"><h2>Upcoming appointments</h2>
        <button className="overview-link" onClick={() => go('Appointments')}>View appointments</button></div>
        <VisitList rows={upcoming.slice(0, 5)} empty="No upcoming appointments."/></section>
      <section className="patient-panel"><div className="patient-panel-head"><h2>Previous appointments</h2>
        <button className="overview-link" onClick={() => go('Medical history')}>View history</button></div>
        <VisitList rows={previous.slice(0, 3)} empty="No previous appointments."/></section>
      <section className="patient-panel"><div className="patient-panel-head"><h2>Care updates</h2>
        <button className="overview-link" onClick={() => go('Notifications')}>View updates</button></div>
        <p>{rows.length ? 'Latest appointment: ' + rows[rows.length - 1].reference + ' · ' + rows[rows.length - 1].status.replaceAll('_', ' ') : 'No appointment updates yet.'}</p>
        <div className="patient-quick-links">{['Medical history', 'Prescriptions', 'Lab reports', 'Billing'].map(item =>
          <button type="button" className="button secondary small" key={item} onClick={() => go(item)}>{item}</button>)}</div>
      </section>
    </Loading>
  </>;
}
function History({ visits }) {
  return <section className="patient-panel"><h2>Visit history</h2><p>Past visits and information you reported when booking.</p>
    <Loading state={visits}>{(visits.data || []).filter(isPrevious).reverse().map(a => <article className="patient-visit" key={a._id}>
      <div><strong>{a.doctorName}</strong><p>{formatTime(a.startAt)}</p><p className="patient-history-text">{a.reasonForVisit || 'No reported details.'}</p></div>
      <button className="button secondary" onClick={() => downloadSummary(a)}>Download summary</button></article>)}
      {!visits.data?.some(isPrevious) && <p>No past visits yet.</p>}</Loading></section>;
}
function Billing({ visits }) {
  return <section className="patient-panel"><h2>Billing and payment history</h2>
    <p>Consultation amounts and payment status recorded for your appointments.</p>
    <Loading state={visits}>{visits.data?.map(a => <article className="patient-bill" key={a._id}>
      <strong>{a.reference} · {a.doctorName}</strong><p>{formatTime(a.startAt)} · {formatRupees(a.paymentAmountPaise)}</p>
      <PaymentPanel row={a} role="PATIENT" onChange={visits.reload}/></article>)}
      {!visits.data?.length && <p>No billing records yet.</p>}</Loading></section>;
}
function FindDoctors() {
  const doctors = useLoad('/doctors');
  const [search, setSearch] = useState('');
  const [specialty, setSpecialty] = useState('');
  const specialties = [...new Set((doctors.data || []).map(d => d.specialty).filter(Boolean))].sort();
  const filtered = (doctors.data || []).filter(d => (!specialty || d.specialty === specialty)
    && (d.fullName + ' ' + d.specialty).toLowerCase().includes(search.toLowerCase().trim()));
  return <section className="patient-panel"><h2>Find doctors</h2>
    <div className="patient-filters"><label>Search<input value={search} onChange={e => setSearch(e.target.value)} placeholder="Name or specialty"/></label>
      <label>Specialty<select value={specialty} onChange={e => setSpecialty(e.target.value)}><option value="">All specialties</option>
        {specialties.map(s => <option key={s}>{s}</option>)}</select></label></div>
    <Loading state={doctors}><div className="patient-visit-list">{filtered.map(d => <article className="patient-visit" key={d._id}>
      <div><strong>{d.fullName}</strong><p>{d.specialty}</p></div>
      <Link className="button secondary small" to={'/book?doctor=' + encodeURIComponent(d._id)}>View availability</Link>
    </article>)}</div>{!filtered.length && <p>No matching doctors.</p>}</Loading>
  </section>;
}
function Feedback({ visits }) {
  const reviews = useLoad('/patient/reviews');
  const [doctorId, setDoctorId] = useState('');
  const [rating, setRating] = useState('5');
  const [comment, setComment] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const doctors = [...new Map((visits.data || []).filter(a => a.status === 'COMPLETED').map(a => [a.doctorId, a.doctorName])).entries()];
  async function submit(e) {
    e.preventDefault(); setError(''); setNotice(''); setBusy(true);
    try {
      await request('/patient/reviews', { method: 'POST', body: { ...(doctorId ? { doctorId } : {}), rating: Number(rating), comment } });
      setComment(''); setNotice('Review submitted.'); reviews.reload();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return <section className="patient-panel"><h2>Feedback</h2><p>Reviews are public. Please avoid personal medical information.</p>
    <form onSubmit={submit}><label>Review for<select value={doctorId} onChange={e => setDoctorId(e.target.value)}>
      <option value="">Hospital</option>{doctors.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      <label>Rating<select value={rating} onChange={e => setRating(e.target.value)}>{[5,4,3,2,1].map(n => <option key={n}>{n}</option>)}</select></label>
      <label>Review<textarea required minLength={5} maxLength={1000} value={comment} onChange={e => setComment(e.target.value)}/></label>
      <button className="button" disabled={busy}>Submit review</button><Notice>{notice}</Notice><Notice error>{error}</Notice></form>
    <h3>Your reviews</h3><Loading state={reviews}>{reviews.data?.map(r => <p key={r._id}>{r.rating}/5 · {r.comment}</p>)}
      {!reviews.data?.length && <p>No reviews submitted.</p>}</Loading></section>;
}
function Support({ user }) {
  const [message, setMessage] = useState('');
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError(''); setSuccess('');
    try {
      await request('/contact', { method: 'POST', body: { name: user.fullName, email: user.email, message } });
      setMessage(''); setSuccess('Your enquiry was sent to the hospital.');
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return <section className="patient-panel"><h2>Contact support</h2><p>Send an enquiry to the hospital help desk.</p>
    <form onSubmit={submit}><label>Message<textarea required minLength={5} maxLength={2000} value={message} onChange={e => setMessage(e.target.value)}/></label>
      <button className="button" disabled={busy}>Send enquiry</button><Notice>{success}</Notice><Notice error>{error}</Notice></form></section>;
}
function Notifications({ visits }) {
  const alerts = useLoad('/patient/notifications');
  const [error, setError] = useState('');
  async function markRead(id) {
    setError('');
    try { await request('/patient/notifications/' + encodeURIComponent(id) + '/read', { method: 'POST' }); alerts.reload(); }
    catch (err) { setError(err.message); }
  }
  return <section className="patient-panel"><h2>Notifications</h2>
    <Loading state={alerts}>{[...(alerts.data || [])].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).map(n =>
      <article className="patient-visit" key={n._id}><div><strong>{n.title}</strong><p>{n.message}</p>
        {n.createdAt && <small>{formatTime(n.createdAt)}</small>}</div>
        {n.readAt ? <span className="patient-badge">Read</span> : <button className="button secondary small" onClick={() => markRead(n._id)}>Mark as read</button>}
      </article>)}
      {!alerts.data?.length && <p>No hospital alerts yet.</p>}</Loading><Notice error>{error}</Notice>
    <h3>Appointment updates</h3><Loading state={visits}><VisitList rows={visits.data || []} empty="No appointment updates yet."/></Loading>
  </section>;
}
export function PatientWorkspace({ user, initial = 'Overview', renderAppointments, renderProfile }) {
  const [section, setSection] = useState(initial);
  const visits = useLoad('/appointments', user._id);
  const go = target => setSection(target);
  return <div className="patient-workspace"><div className="patient-shell">
    <aside className="patient-nav" aria-label="Patient navigation"><strong>Patient portal</strong>
      <nav>{links.map(([name, Icon]) => <button type="button" key={name} aria-current={section === name ? 'page' : undefined}
        className={section === name ? 'active' : ''} onClick={() => go(name)}><Icon size={18}/>{name}</button>)}</nav></aside>
    <div className="patient-content">
      {section === 'Overview' && <Overview user={user} visits={visits} go={go}/>}
      {section === 'My profile' && renderProfile()}
      {section === 'Appointments' && renderAppointments()}
      {section === 'Find doctors' && <FindDoctors/>}
      {section === 'Medical history' && <History visits={visits}/>}
      {section === 'Prescriptions' && <section className="patient-panel"><h2>Prescriptions</h2><p>No prescription records are currently published in this portal.</p></section>}
      {section === 'Lab reports' && <section className="patient-panel"><h2>Lab reports</h2><p>No lab reports are currently published in this portal.</p></section>}
      {section === 'Billing' && <Billing visits={visits}/>}
      {section === 'Feedback' && <><Feedback visits={visits}/><PublicReviews/></>}
      {section === 'Notifications' && <Notifications visits={visits}/>}
      {section === 'Support' && <Support user={user}/>}
    </div>
  </div></div>;
}
