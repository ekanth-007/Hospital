import React from 'react';
import { ArrowRight, CalendarDays, CircleDollarSign, ClipboardList, Clock, IndianRupee, RefreshCw, Stethoscope, Users } from 'lucide-react';
import { formatTime } from './api';
import { formatRupees } from './PaymentPanel';
import { Loading, useLoad } from './shared';
import './overview.css';

const statuses = [
  ['REQUESTED', 'Requested', '#c58a35'], ['CONFIRMED', 'Confirmed', '#3979b8'],
  ['CHECKED_IN', 'Checked in', '#7964b5'], ['COMPLETED', 'Completed', '#21866e'],
  ['CANCELLED', 'Cancelled', '#85939a'], ['REJECTED', 'Rejected', '#c76161']
];
const statusLabel = value => statuses.find(([key]) => key === value)?.[1] || value;
function dayLabel(date) {
  return new Intl.DateTimeFormat('en', { weekday: 'short', timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z'));
}
function StatusRing({ counts }) {
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  let position = 0;
  const segments = statuses.filter(([key]) => counts[key] > 0).map(([key, , color]) => {
    const start = position;
    position += counts[key] / total * 100;
    return color + ' ' + start + '% ' + position + '%';
  });
  return <div className="status-layout">
    <div className="status-ring" style={{ background: segments.length ? 'conic-gradient(' + segments.join(',') + ')' : '#e7eeec' }}>
      <div><strong>{total}</strong><small>Visits</small></div>
    </div>
    <div className="status-legend">{statuses.map(([key, label, color]) => <div key={key}>
      <span><i style={{ background: color }}/>{label}</span><strong>{counts[key] || 0}</strong>
    </div>)}</div>
  </div>;
}
function VisitChart({ days }) {
  const max = Math.max(1, ...days.map(d => d.count));
  return <div className="visit-chart" role="img" aria-label={days.map(d => d.date + ': ' + d.count).join(', ')}>
    <div className="chart-grid"><div className="chart-columns">{days.map((d, i) => <div className="chart-column" key={d.date}>
      <div className="chart-track"><span className={i === days.length - 1 ? 'chart-fill current' : 'chart-fill'}
        style={{ height: (d.count / max * 100) + '%' }}><b>{d.count > 0 ? d.count : ''}</b></span></div>
      <small>{dayLabel(d.date)}</small>
    </div>)}</div></div>
  </div>;
}
export function HospitalOverview({ openSection, openAppointments, openPatients }) {
  const state = useLoad('/admin/overview');
  const data = state.data;
  const cards = data ? [
    ['Patients', data.totals.patients, Users, 'mint', 'Registered patients', openPatients],
    ['Listed doctors', data.totals.doctors, Stethoscope, 'blue', data.totals.departments + ' active departments', () => openSection('Doctors')],
    ['Appointments today', data.totals.todayAppointments, CalendarDays, 'violet', data.totals.pendingRequests + ' requests pending overall', openAppointments],
    ['Received this month', formatRupees(data.totals.receivedThisMonthPaise), IndianRupee, 'amber', 'For visits this month', openAppointments]
  ] : [];
  return <section className="overview">
    <div className="overview-header">
      <div><span className="eyebrow">HOSPITAL OPERATIONS</span><h1>Hospital overview</h1>
        <p>Monitor visits, staff and daily operations in one place.</p></div>
      <div className="overview-tools">{data && <span><CalendarDays size={15}/>{data.today} · {data.timezone}</span>}
        <button type="button" className="button secondary small" onClick={state.reload}><RefreshCw size={16}/> Refresh</button></div>
    </div>
    <Loading state={state}>{data && <>
      <div className="overview-cards">{cards.map(([label, value, Icon, tone, detail, action]) =>
        <button type="button" className="overview-card" key={label} onClick={action}>
          <span className={'overview-icon ' + tone}><Icon size={21}/></span>
          <ArrowRight className="metric-arrow" size={16} aria-hidden="true"/>
          <span className="metric-label">{label}</span><strong>{value}</strong>
          <small>{detail}</small>
        </button>)}</div>
      <div className="overview-analytics">
        <article className="overview-panel">
          <div className="overview-panel-heading"><div><h2>Appointment activity</h2><p>Scheduled visits over the last 7 days</p></div>
            <span className="overview-chip">7 days</span></div>
          <VisitChart days={data.byDay}/>
        </article>
        <article className="overview-panel">
          <div className="overview-panel-heading"><div><h2>Appointment status</h2><p>Visits this month</p></div></div>
          <StatusRing counts={data.statusCounts}/>
        </article>
      </div>
      <article className="overview-panel">
        <div className="overview-panel-heading"><div><h2>Upcoming appointments</h2><p>Next scheduled visits and requests</p></div>
          <button type="button" className="overview-link" onClick={openAppointments}>View all <ArrowRight size={15}/></button></div>
        {data.upcoming.length ? <div className="overview-table-wrap"><table className="overview-table">
          <thead><tr><th>Reference</th><th>Doctor</th><th>Date &amp; time</th><th>Status</th></tr></thead>
          <tbody>{data.upcoming.map(a => <tr key={a._id}><td>{a.reference}</td><td>{a.doctorName || 'Doctor'}</td>
            <td>{formatTime(a.startAt)}</td><td><span className={'visit-status ' + a.status.toLowerCase()}>{statusLabel(a.status)}</span></td></tr>)}</tbody>
        </table></div> : <p className="overview-empty">No upcoming appointments.</p>}
      </article>
      <div className="overview-bottom">
        <article className="overview-panel"><div className="overview-panel-heading"><div><h2><ClipboardList size={18}/> Needs attention</h2><p>Items for the admin team</p></div></div>
          <div className="overview-list">
            {[
              ['Doctors without active schedules', data.attention.doctorsWithoutSchedule, () => openSection('Schedules')],
              ['Doctors without fees', data.attention.doctorsWithoutFee, () => openSection('Doctors')],
              ['Pending payment records', data.attention.pendingPayments, openAppointments],
              ['Contact enquiries', data.totals.enquiries, () => openSection('Enquiries')]
            ].map(([label, count, action]) => <button type="button" key={label} onClick={action}><span>{label}</span><strong>{count} <ArrowRight size={14}/></strong></button>)}
          </div>
        </article>
        <article className="overview-panel"><div className="overview-panel-heading"><div><h2><CircleDollarSign size={18}/> Payment records</h2><p>Received for this month’s visits</p></div></div>
          <div className="overview-list"><div><span>Cash</span><strong>{formatRupees(data.totals.cashReceivedPaise)}</strong></div>
            <div><span>Online</span><strong>{formatRupees(data.totals.onlineReceivedPaise)}</strong></div></div>
        </article>
      </div>
      <div className="overview-bottom">
        <article className="overview-panel"><div className="overview-panel-heading"><div><h2>Departments</h2><p>Listed doctors by active department</p></div>
          <button className="overview-link" onClick={() => openSection('Departments')}>Manage <ArrowRight size={15}/></button></div>
          <div className="overview-list">{data.departments.map(d => <div key={d.name}><span>{d.name}</span><strong>{d.doctorCount} doctors</strong></div>)}</div>
          {!data.departments.length && <p className="overview-empty">No active departments.</p>}
        </article>
        <article className="overview-panel"><div className="overview-panel-heading"><div><h2><Clock size={18}/> Recent activity</h2><p>Latest recorded admin activity</p></div>
          <button className="overview-link" onClick={() => openSection('Audit')}>View history <ArrowRight size={15}/></button></div>
          <div className="overview-list">{data.activity.map((a, i) => <div key={a.occurredAt + '-' + i}>
            <span>{a.action.replaceAll('_', ' ')}<small>{formatTime(a.occurredAt)}</small></span></div>)}</div>
          {!data.activity.length && <p className="overview-empty">No recent activity.</p>}
        </article>
      </div>
    </>}</Loading>
  </section>;
}
