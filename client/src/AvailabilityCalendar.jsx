import React, { useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { todayISO } from './api';
import { Loading, Notice, useLoad } from './shared';
import './availability.css';

function monthShift(month, amount) {
  const [year, number] = month.split('-').map(Number);
  const date = new Date(Date.UTC(year, number - 1 + amount, 1));
  return date.toISOString().slice(0, 7);
}
function monthLabel(month) {
  return new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01T00:00:00Z`));
}
function dayLabel(date) {
  return new Intl.DateTimeFormat('en', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
}
export function AvailabilityCalendar({ doctorId, date, setDate, slot, setSlot, isAdmin = false }) {
  const month = date.slice(0, 7);
  const today = todayISO();
  const state = useLoad(doctorId ? `/doctors/${encodeURIComponent(doctorId)}/availability?month=${month}` : null, undefined, true);
  useEffect(() => {
    if (!doctorId) return;
    const refresh = () => state.reload();
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener('focus', refresh);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, [doctorId, month]);
  useEffect(() => {
    if (slot && state.data && !state.data.days.some(d => d.date === date && d.slots.some(s => s.startAt === slot && s.state === 'AVAILABLE'))) setSlot('');
  }, [state.data, date, slot, setSlot]);
  if (!doctorId) return <p className="calendar-hint">Select a doctor to see dates and times.</p>;
  const offset = (new Date(`${month}-01T00:00:00Z`).getUTCDay() + 6) % 7;
  const selected = state.data?.days.find(d => d.date === date);
  const hasUpcomingSlots = state.data?.days.some(d => d.slots.some(s => s.state !== 'PAST'));
  const availableDates = (state.data?.days || []).filter(d => d.date >= today && d.slots.some(s => s.state === 'AVAILABLE'));
  const nextDate = availableDates.find(d => d.date > date) || availableDates.find(d => d.date !== date);
  function move(amount) {
    const next = monthShift(month, amount);
    setDate(next === today.slice(0, 7) ? today : `${next}-01`);
    setSlot('');
  }
  return <section className="availability" aria-label="Appointment availability">
    <div className="calendar-toolbar"><button type="button" className="calendar-arrow" aria-label="Previous month" disabled={month <= today.slice(0, 7)} onClick={() => move(-1)}><ChevronLeft size={19}/></button>
      <h3>{monthLabel(month)}</h3><button type="button" className="calendar-arrow" aria-label="Next month" onClick={() => move(1)}><ChevronRight size={19}/></button></div>
    <div className="calendar-legend"><span><i className="available-dot"/> Available</span><span><i className="booked-dot"/> Booked</span><span><i className="closed-dot"/> No slots</span></div>
    {state.data && state.error && <Notice error>Availability could not be refreshed. <button type="button" className="calendar-retry" onClick={state.reload}>Retry</button></Notice>}
    <Loading state={state.data ? { ...state, error: '' } : state}>
      {state.data && !hasUpcomingSlots &&
        <div className="calendar-hint"><p>No upcoming appointment times are scheduled for this doctor this month. Try another month or doctor.</p>
          <button type="button" className="calendar-next" onClick={() => move(1)}>View next month</button>
          {isAdmin && <Link className="text-link" to={`/portal?tab=Administration&section=Schedules&doctor=${encodeURIComponent(doctorId)}`}>Configure doctor schedule →</Link>}</div>}
      {hasUpcomingSlots && <><div className="calendar-grid">
        {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d => <span className="weekday" key={d}>{d}</span>)}
        {Array.from({ length: offset }, (_,i) => <span key={`blank-${i}`}/>)}
        {state.data?.days.map(day => {
          const available = day.slots.filter(s => s.state === 'AVAILABLE').length;
          const booked = day.slots.filter(s => s.state === 'BOOKED').length;
          const kind = day.date < today ? 'past' : available ? 'available' : booked ? 'booked' : 'closed';
          return <button type="button" key={day.date} className={`calendar-day ${kind} ${day.date === date ? 'chosen' : ''}`}
            disabled={day.date < today} aria-pressed={day.date === date} aria-label={`${dayLabel(day.date)}, ${available} available, ${booked} booked`}
            onClick={() => { setDate(day.date); setSlot(''); }}>
            <strong>{Number(day.date.slice(-2))}</strong><small>{available ? `${available} free` : booked ? 'Booked' : '—'}</small>
          </button>;
        })}
      </div>
      <div className="time-section"><h3>{dayLabel(date)}</h3><p>Choose an available time · {state.data?.timezone}</p>
        {selected?.slots.length ? <div className="time-grid">{selected.slots.map(s => <button type="button" key={s.startAt}
          className={`time-option ${s.state.toLowerCase()} ${slot === s.startAt ? 'chosen' : ''}`} disabled={s.state !== 'AVAILABLE'}
          aria-pressed={slot === s.startAt} onClick={() => setSlot(s.startAt)}>
          <strong>{s.label}</strong><small>{s.state === 'AVAILABLE' ? 'Available' : s.state === 'BOOKED' ? 'Booked' : 'Past'}</small>
        </button>)}</div> : <p>No appointment times scheduled for this date.</p>}
        {!selected?.slots.some(s => s.state === 'AVAILABLE') && nextDate &&
          <button type="button" className="calendar-next" onClick={() => { setDate(nextDate.date); setSlot(''); }}>
            Show available times · {dayLabel(nextDate.date)}
          </button>}
      </div></>}
    </Loading>
  </section>;
}
