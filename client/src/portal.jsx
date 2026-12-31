import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarDays, ClipboardList, Settings, UserRound, Users, ArrowRight } from 'lucide-react';
import { formatTime, request, todayISO } from './api';
import { Loading, Notice, PageTitle, useLoad, useSession } from './shared';
import { PaymentPanel } from './PaymentPanel';
import { HospitalOverview } from './HospitalOverview';
import { AdminWorkspace } from './AdminWorkspace';
import { PeopleDirectory } from './PeopleDirectory';
import { EnquiryInbox } from './EnquiryInbox';
import { PatientWorkspace } from './PatientWorkspace';
import { AdminBilling, AdminNotifications } from './AdminOperations';
import { ClinicalDraft } from './ClinicalDraft';

function useAction() {
  const [error, setError] = useState(''); const [success, setSuccess] = useState('');
  async function run(path, method, body, after) {
    setError(''); setSuccess('');
    try {
      const data = await request(path, { method, body });
      setSuccess('Changes saved.'); after?.(data); return true;
    } catch (e) { setError(e.message); return false; }
  }
  return { run, feedback: <><Notice>{success}</Notice><Notice error>{error}</Notice></> };
}
function FormFields({ fields, initial = {} }) {
  return fields.map(f => <label key={f.name}>{f.label}
    {f.type === 'select' ? <select name={f.name} defaultValue={initial[f.name] ?? ''} required={f.required !== false}>
      <option value="">Select</option>{f.options?.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
      : f.type === 'checkbox' ? <input className="checkbox" type="checkbox" name={f.name} defaultChecked={initial[f.name] ?? true}/>
      : f.type === 'textarea' ? <textarea name={f.name} defaultValue={initial[f.name] || ''} required={f.required !== false} rows={3}/>
      : <input name={f.name} type={f.type === 'money' ? 'number' : f.type || 'text'} defaultValue={initial[f.name] ?? ''}
        required={f.required !== false} min={f.min} max={f.max} step={f.type === 'money' ? '0.01' : undefined}/>}
  </label>);
}
function Editor({ title, fields, initial = {}, onSubmit, submitLabel = 'Save' }) {
  async function submit(e) {
    e.preventDefault(); const form = e.currentTarget; const data = new FormData(form); const values = {};
    for (const field of fields) {
      const value = data.get(field.name);
      if (field.type === 'checkbox') values[field.name] = data.has(field.name);
        else if (field.type === 'money') { if (value !== '') values[field.name] = Math.round(Number(value) * 100); }
      else if (field.type === 'number') values[field.name] = Number(value);
      else if (field.type === 'list') values[field.name] = String(value || '').split(',').map(v => v.trim()).filter(Boolean);
      else if (field.required === false && value === '') {
        if (field.name !== 'password') values[field.name] = value;
      } else values[field.name] = value;
    }
    if (await onSubmit(values)) { if (!Object.keys(initial).length) form.reset(); }
  }
  return <div className="panel"><h3>{title}</h3><form onSubmit={submit}><FormFields fields={fields} initial={initial}/><button className="button">{submitLabel}</button></form></div>;
}
const transitions = { REQUESTED: ['CONFIRMED','CANCELLED','REJECTED'], CONFIRMED: ['CHECKED_IN','CANCELLED'], CHECKED_IN: ['COMPLETED'] };
const actionNames = { CONFIRMED: 'Confirm', CANCELLED: 'Cancel', REJECTED: 'Reject', CHECKED_IN: 'Check in', COMPLETED: 'Complete' };
function Reschedule({ row, user, close, refresh }) {
  const [date, setDate] = useState(todayISO()); const [slot, setSlot] = useState('');
  const slots = useLoad(`/doctors/${row.doctorId}/slots?date=${date}`);
  const action = useAction(user);
  return <form className="inline-form" onSubmit={e => { e.preventDefault(); action.run(`/appointments/${row._id}/reschedule`, 'PATCH', { startAt: slot }, () => { refresh(); close(); }); }}>
    <label>New date<input type="date" min={todayISO()} value={date} required onChange={e => { setDate(e.target.value); setSlot(''); }}/></label>
    <label>New time<select required value={slot} onChange={e => setSlot(e.target.value)}><option value="">Select time</option>{slots.data?.map(s => <option key={s.startAt} value={s.startAt}>{s.label}</option>)}</select></label>
    <div className="row"><button className="button small" disabled={!slot}>Reschedule</button><button type="button" className="button secondary small" onClick={close}>Close</button></div>{action.feedback}
  </form>;
}
function PatientBrief({ appointmentId }) {
  const [open, setOpen] = useState(false);
  const brief = useLoad(open ? `/appointments/${encodeURIComponent(appointmentId)}/patient-brief` : null);
  return <details className="patient-brief" onToggle={e => setOpen(e.currentTarget.open)}>
    <summary>Patient information and symptoms</summary>
    {open && <Loading state={brief}>{brief.data && <div className="patient-summary">
      <p><strong>Name</strong> · {brief.data.fullName || 'Not provided'}</p>
      <p><strong>Email</strong> · {brief.data.email || 'Not provided'}</p>
      <p><strong>Phone</strong> · {brief.data.phone || 'Not provided'}</p>
      <p><strong>Date of birth</strong> · {brief.data.dateOfBirth || 'Not provided'}</p>
      <strong>Patient-reported condition and symptoms</strong>
      <p className="reported-details">{brief.data.reportedDetails || 'No details provided for this appointment.'}</p>
    </div>}</Loading>}
  </details>;
}
function AppointmentRow({ row, user, refresh }) {
  const [reschedule, setReschedule] = useState(false); const action = useAction(user);
  const allowed = (transitions[row.status] || []).filter(s => user.role === 'PATIENT' ? row.status === 'REQUESTED' && s === 'CANCELLED'
    : user.role === 'DOCTOR' ? s === 'COMPLETED' : s !== 'COMPLETED');
  const canReschedule = user.role === 'PATIENT' ? row.status === 'REQUESTED' : user.role !== 'DOCTOR' && ['REQUESTED','CONFIRMED'].includes(row.status);
  return <article className="panel appointment-row"><div className="row between"><span className="pill">{row.status.replaceAll('_',' ')}</span><small>{row.reference}</small></div>
    <h3>{row.doctorName}</h3><p><CalendarDays size={16}/> {formatTime(row.startAt)} · Hospital time</p>
    {user.role !== 'PATIENT' && <p>Patient · {row.patientName}</p>}
    {user.role === 'DOCTOR' && <PatientBrief appointmentId={row._id}/>}
    {user.role === 'DOCTOR' && ['CHECKED_IN','COMPLETED'].includes(row.status) &&
      <ClinicalDraft reference={row.reference} patientName={row.patientName}/>}
    <PaymentPanel row={row} role={user.role} onChange={refresh}/>
    <div className="row wrap">{allowed.map(s => <button key={s} className="button secondary small" onClick={() => action.run(`/appointments/${row._id}/status`, 'PATCH', { status: s }, refresh)}>{actionNames[s]}</button>)}
      {canReschedule && <button className="button secondary small" onClick={() => setReschedule(!reschedule)}>Reschedule</button>}</div>
    {reschedule && <Reschedule row={row} user={user} close={() => setReschedule(false)} refresh={refresh}/>}{action.feedback}
  </article>;
}
function DoctorPayments() {
  const settings = useLoad('/doctor/payment-settings');
  const action = useAction();
  return <><h2>Payment settings</h2><Loading state={settings}>
    <div className="panel"><p>Set your consultation fee and UPI ID to show a payment QR to patients who choose online payment.</p>
      <form key={settings.data?.doctorId || 'new'} onSubmit={e => {
        e.preventDefault(); const data = new FormData(e.currentTarget);
        action.run('/doctor/payment-settings', 'PUT', { upiId: String(data.get('upiId') || '').trim(),
          feePaise: Math.round(Number(data.get('fee')) * 100) }, settings.reload);
      }}>
        <label>Consultation fee (₹)<input name="fee" type="number" min="0.01" max="100000" step="0.01" required
          defaultValue={settings.data?.feePaise ? settings.data.feePaise / 100 : ''}/></label>
        <label>UPI ID<input name="upiId" placeholder="yourname@bank" defaultValue={settings.data?.upiId || ''}/></label>
        <p>Leave UPI ID empty for cash-only appointments.</p><button className="button">Save payment settings</button>
      </form>{action.feedback}</div>
  </Loading></>;
}
function Appointments({ user }) {
  const [status, setStatus] = useState(''); const [date, setDate] = useState(''); const [doctor, setDoctor] = useState('');
  const doctors = useLoad(user.role === 'RECEPTIONIST' || user.role === 'ADMIN' ? '/doctors' : null);
  const rows = useLoad(`/appointments?status=${status}&date=${date}&doctorId=${doctor}`, user._id);
  return <><div className="row between wrap"><h2>Appointments</h2>{user.role === 'PATIENT' && <Link className="button small" to="/book">Request a visit <ArrowRight size={16}/></Link>}</div>
    <div className="summary-grid">{[['Displayed', rows.data?.length || 0], ['Requested', rows.data?.filter(r => r.status === 'REQUESTED').length || 0],
      ['Confirmed', rows.data?.filter(r => r.status === 'CONFIRMED').length || 0]].map(([label,count]) =>
      <div className="summary-card" key={label}><span>{label}</span><strong>{count}</strong></div>)}</div>
    <div className="filters"><label>Status<select value={status} onChange={e => setStatus(e.target.value)}><option value="">All statuses</option>{['REQUESTED','CONFIRMED','CHECKED_IN','COMPLETED','CANCELLED','REJECTED'].map(s => <option key={s}>{s}</option>)}</select></label>
      <label>Date<input type="date" value={date} onChange={e => setDate(e.target.value)}/></label>
      {doctors.data && <label>Doctor<select value={doctor} onChange={e => setDoctor(e.target.value)}><option value="">All doctors</option>
        {doctors.data.map(d => <option value={d._id} key={d._id}>{d.fullName}</option>)}</select></label>}</div>
    <Loading state={rows}><div className="stack">{rows.data?.map(row => <AppointmentRow key={row._id} row={row} user={user} refresh={rows.reload}/>)}
      {!rows.data?.length && <div className="panel">No appointments to display.</div>}</div></Loading></>;
}
function Profile({ user }) {
  const profile = useLoad('/profile', user._id); const action = useAction();
  return <><h2>Patient profile</h2><Loading state={profile}>{profile.data && <Editor title="Profile details"
    initial={{ fullName: profile.data.user.fullName, phone: profile.data.profile?.phone || '', dateOfBirth: profile.data.profile?.dateOfBirth || '' }}
    fields={[{ name: 'fullName', label: 'Full name' }, { name: 'phone', label: 'Phone', required: false }, { name: 'dateOfBirth', label: 'Date of birth', type: 'date', required: false }]}
    onSubmit={v => action.run('/profile', 'PATCH', v, profile.reload)}/>}</Loading>{action.feedback}</>;
}
function Reception({ user }) {
  const patients = useLoad('/reception/patients', user._id); const action = useAction();
  return <><Loading state={patients}><PeopleDirectory people={patients.data || []} kind="Patient"/></Loading>
    <details className="directory-register"><summary>Register a patient</summary><Editor title="Patient details" fields={[
    { name: 'fullName', label: 'Full name' },
    { name: 'email', label: 'Email', type: 'email' },
    { name: 'phone', label: 'Phone', required: false },
    { name: 'dateOfBirth', label: 'Date of birth', type: 'date', required: false },
    { name: 'password', label: 'Initial password (optional)', type: 'password', required: false }
  ]}
    onSubmit={v => action.run('/reception/patients', 'POST', v, patients.reload)} submitLabel="Register patient"/>{action.feedback}</details></>;
}
function ScheduleEditor({ user, doctor }) {
  const state = useLoad(`/admin/doctors/${doctor}/schedule`, user._id);
  return <Loading state={state}>{state.data && <ScheduleForm key={doctor} user={user} doctor={doctor} rows={state.data.filter(s => s.isActive)}/>}</Loading>;
}
function ScheduleForm({ user, doctor, rows }) {
  const days = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const [values, setValues] = useState(days.map((_,i) => ({ dayOfWeek: i, startTime: rows.find(s => s.dayOfWeek === i)?.startTime || '09:00',
    endTime: rows.find(s => s.dayOfWeek === i)?.endTime || '17:00', slotDurationMinutes: 30, isActive: !!rows.find(s => s.dayOfWeek === i),
    effectiveFrom: rows.find(s => s.dayOfWeek === i)?.effectiveFrom || '', effectiveTo: rows.find(s => s.dayOfWeek === i)?.effectiveTo || '' })));
  const action = useAction(user);
  function change(i, patch) { setValues(v => v.map((s,j) => i === j ? { ...s, ...patch } : s)); }
  return <form className="panel" onSubmit={e => { e.preventDefault(); action.run(`/admin/doctors/${doctor}/schedule`, 'PUT',
    values.filter(v => v.isActive).map(({ effectiveFrom, effectiveTo, ...rest }) => ({ ...rest, ...(effectiveFrom ? { effectiveFrom } : {}), ...(effectiveTo ? { effectiveTo } : {}) }))); }}>
    <h3>Weekly availability</h3>{values.map((v,i) => <div className="schedule-block" key={i}><div className="schedule-row">
      <label className="day-check"><input type="checkbox" checked={v.isActive} onChange={e => change(i, { isActive: e.target.checked })}/>{days[i]}</label>
      <label>Start<input type="time" step="1800" value={v.startTime} disabled={!v.isActive} onChange={e => change(i, { startTime: e.target.value })}/></label>
      <label>End<input type="time" step="1800" value={v.endTime} disabled={!v.isActive} onChange={e => change(i, { endTime: e.target.value })}/></label>
    </div>{v.isActive && <details><summary>Effective dates · {days[i]}</summary><div className="schedule-row">
      <label>From<input type="date" value={v.effectiveFrom} onChange={e => change(i, { effectiveFrom: e.target.value })}/></label>
      <label>Through<input type="date" min={v.effectiveFrom || undefined} value={v.effectiveTo} onChange={e => change(i, { effectiveTo: e.target.value })}/></label>
    </div></details>}</div>)}<button className="button">Save schedule</button>{action.feedback}</form>;
}
const nameField = { name: 'name', label: 'Department name' };
const slugField = { name: 'slug', label: 'URL slug' };
const activeField = { name: 'isActive', label: 'Active', type: 'checkbox' };
function Admin({ user, section: tab, initialDoctor, onSectionChange, openAppointments, openPatients }) {
  const [selected, setSelected] = useState(initialDoctor || '');
  const [creatingDoctor, setCreatingDoctor] = useState(false);
  const depts = useLoad(['Departments','Doctors'].includes(tab) ? '/admin/departments' : null, user._id);
  const doctors = useLoad(['Doctors','Schedules'].includes(tab) ? '/admin/doctors' : null, user._id);
  const users = useLoad(tab === 'Users' ? '/admin/users' : null, user._id);
  const content = useLoad(tab === 'Content' ? '/admin/content' : null, user._id);
  const audit = useLoad(tab === 'Audit' ? '/admin/audit' : null, user._id);
  const enquiries = useLoad(tab === 'Enquiries' ? '/admin/enquiries' : null, user._id);
  const action = useAction(user);
  const deptFields = [nameField, slugField, { name: 'description', label: 'Description', type: 'textarea' }, activeField];
  const doctorFields = [{ name: 'fullName', label: 'Doctor name' }, { name: 'email', label: 'Email', type: 'email' },
    { name: 'password', label: 'Initial password (optional)', type: 'password', required: false },
    { name: 'departmentId', label: 'Department', type: 'select', options: depts.data?.map(d => ({ value: d._id, label: d.name })) },
    { name: 'specialty', label: 'Specialty' }, { name: 'qualifications', label: 'Qualifications (comma separated)', type: 'list', required: false },
    { name: 'registrationNumber', label: 'Medical registration number' },
    { name: 'languages', label: 'Languages spoken (comma separated)', type: 'list', required: false },
    { name: 'clinicPhone', label: 'Public clinic contact number', type: 'tel', required: false },
    { name: 'feePaise', label: 'Consultation fee (₹)', type: 'money', min: 0.01, max: 100000, required: false },
    { name: 'profileImageUrl', label: 'Public profile photo URL', type: 'url', required: false },
    { name: 'experienceYears', label: 'Years of experience', type: 'number', min: 0, max: 70 },
    { name: 'bio', label: 'Biography', type: 'textarea' }, { name: 'publiclyListed', label: 'Publicly listed', type: 'checkbox' }];
  const selectedDept = depts.data?.find(d => d._id === selected);
  const selectedDoctor = doctors.data?.find(d => d._id === selected);
  const selectedContent = content.data?.find(d => d.slug === selected);
  function choose(t) { onSectionChange(t); }
  function selectList(rows, label, value = '_id') {
    return <label>{label}<select value={selected} onChange={e => setSelected(e.target.value)}><option value="">Select or create new</option>
      {rows?.map(r => <option key={r[value]} value={r[value]}>{r.fullName || r.name || r.title}</option>)}</select></label>;
  }
  return <>
    {tab === 'Overview' && <HospitalOverview openSection={choose} openAppointments={openAppointments} openPatients={openPatients}/>}
    {tab === 'Billing' && <AdminBilling/>}
    {tab === 'Notifications' && <AdminNotifications/>}
    {tab === 'Departments' && <Loading state={depts}><div className="panel">{selectList(depts.data, 'Department')}</div>
      <Editor key={selected} title={selectedDept ? 'Edit department' : 'New department'} fields={deptFields} initial={selectedDept || {}}
        onSubmit={v => action.run(selectedDept ? `/admin/departments/${selected}` : '/admin/departments', selectedDept ? 'PATCH' : 'POST', v, depts.reload)}/></Loading>}
    {tab === 'Doctors' && <Loading state={doctors}><PeopleDirectory people={doctors.data || []} kind="Doctor" selected={selected}
      onSelect={id => { setSelected(id); setCreatingDoctor(false); }}/>
      <button type="button" className="button secondary" onClick={() => { setSelected(''); setCreatingDoctor(true); }}>Register a doctor</button>
      {(selectedDoctor || creatingDoctor) && <Editor key={selected} title={selectedDoctor ? 'Edit doctor profile' : 'Register a doctor'} fields={selectedDoctor ? doctorFields.filter(f => f.name !== 'email' && f.name !== 'password') : doctorFields}
        initial={selectedDoctor ? { ...selectedDoctor, feePaise: selectedDoctor.feePaise == null ? '' : selectedDoctor.feePaise / 100,
          qualifications: selectedDoctor.qualifications?.join(', '), languages: selectedDoctor.languages?.join(', ') } : {}}
        submitLabel={selectedDoctor ? 'Save doctor profile' : 'Register doctor'}
      onSubmit={v => action.run(selectedDoctor ? `/admin/doctors/${selected}` : '/admin/doctors', selectedDoctor ? 'PATCH' : 'POST', v, row => {
            if (!selectedDoctor) onSectionChange('Schedules', row._id);
          doctors.reload();
        })}/>}
        {selectedDoctor && <button className="button secondary" onClick={() => onSectionChange('Schedules', selected)}>Configure doctor schedule</button>}</Loading>}
      {tab === 'Schedules' && <><div className="panel">{selectList(doctors.data, 'Doctor')}</div>{selected && <ScheduleEditor user={user} doctor={selected}/>}</>}
    {tab === 'Users' && <><Editor title="Create staff account" fields={[{ name: 'fullName', label: 'Full name' },{ name: 'email', label: 'Email', type: 'email' },
      { name: 'password', label: 'Initial password (optional)', type: 'password', required: false },
      { name: 'role', label: 'Role', type: 'select', options: ['RECEPTIONIST','ADMIN'].map(v => ({ value: v, label: v })) }]} onSubmit={v => action.run('/admin/users', 'POST', v, users.reload)} submitLabel="Create account"/>
      <Loading state={users}><div className="panel"><h3>Accounts</h3>{users.data?.map(u => <div className="row between wrap list-line" key={u._id}><span>{u.fullName} · {u.role} · {u.status}</span>
        {u._id !== user._id && <button className="button secondary small" onClick={() => action.run(`/admin/users/${u._id}`, 'PATCH', { status: u.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE' }, users.reload)}>{u.status === 'ACTIVE' ? 'Disable' : 'Activate'}</button>}</div>)}</div></Loading></>}
    {tab === 'Content' && <Loading state={content}><div className="panel">{selectList(content.data, 'Page', 'slug')}</div>
      <Editor key={selected} title="Edit content" initial={selectedContent || {}} fields={[slugField,{ name: 'title', label: 'Title' },{ name: 'body', label: 'Body', type: 'textarea' },{ name: 'published', label: 'Published', type: 'checkbox' }]}
        onSubmit={v => action.run(`/admin/content/${v.slug}`, 'PUT', v, content.reload)}/></Loading>}
    {tab === 'Audit' && <Loading state={audit}><div className="panel"><h3>Audit history</h3>{audit.data?.map(a => <p key={a._id}>{a.action} · {formatTime(a.occurredAt)}</p>)}{!audit.data?.length && <p>No events yet.</p>}</div></Loading>}
    {tab === 'Enquiries' && <EnquiryInbox state={enquiries}/>}
    {action.feedback}</>;
}
export function Portal() {
  const { user, loading } = useSession();
  const [params] = useSearchParams();
  const [tab, setTab] = useState(() => params.get('tab') || '');
  const [section, setSection] = useState(() => params.get('section') === 'Schedules' ? 'Schedules' : 'Overview');
  const [doctorSelection, setDoctorSelection] = useState(() => params.get('doctor') || '');
  if (loading) return <div className="container section narrow"><div className="loading" role="status">Loading…</div></div>;
  if (!user) return <div className="container section narrow"><h1>Sign in required</h1>
    <Link className="button" to="/login" state={{ next: `/portal?${params}` }}>Sign in</Link></div>;
  if (user.role === 'PATIENT') {
    const initial = params.get('tab') === 'Profile' ? 'My profile' : params.get('tab') === 'Appointments' ? 'Appointments' : 'Overview';
    return <PatientWorkspace user={user} initial={initial} renderAppointments={() => <Appointments user={user}/>}
      renderProfile={() => <Profile user={user}/>}/>;
  }
  const tabs = ['Appointments', ...(user.role === 'PATIENT' ? ['Profile'] : []), ...(user.role === 'DOCTOR' ? ['Payments'] : []), ...(['RECEPTIONIST','ADMIN'].includes(user.role) ? ['Patients'] : []), ...(user.role === 'ADMIN' ? ['Administration'] : [])];
  const activeTab = tabs.includes(tab) ? tab : user.role === 'ADMIN' ? 'Administration' : 'Appointments';
  function navigateAdmin(target, doctor = '') {
    if (target === 'Appointments' || target === 'Patients') { setTab(target); return; }
    setSection(target); setDoctorSelection(doctor); setTab('Administration');
  }
  if (user.role === 'ADMIN') {
    const current = activeTab === 'Administration' ? section : activeTab;
    return <AdminWorkspace user={user} current={current} onNavigate={navigateAdmin}>
      {current === 'Appointments' ? <Appointments user={user}/> : current === 'Patients' ? <Reception user={user}/>
        : <Admin key={section} user={user} section={section} initialDoctor={doctorSelection} onSectionChange={navigateAdmin}
          openAppointments={() => setTab('Appointments')} openPatients={() => setTab('Patients')}/>}
    </AdminWorkspace>;
  }
  return <><PageTitle eyebrow={`${user.role} WORKSPACE`} title={`Hello, ${user.fullName}`}>Manage your clinic workspace.</PageTitle>
    <div className="container section portal-grid"><aside className="portal-nav" aria-label="Workspace navigation">{tabs.map((t,i) => {
      const Icon = [CalendarDays,UserRound,Users,Settings,ClipboardList][['Appointments','Profile','Patients','Administration','Payments'].indexOf(t)] || ClipboardList;
      return <button key={t} className={activeTab === t ? 'selected' : ''} onClick={() => setTab(t)}><Icon size={18}/>{t}</button>;
    })}</aside>
    <div className="portal-main">{activeTab === 'Appointments' && <Appointments user={user}/>}
      {activeTab === 'Profile' && <Profile user={user}/>} {activeTab === 'Patients' && <Reception user={user}/>}
      {activeTab === 'Payments' && <DoctorPayments/>}
      {activeTab === 'Administration' && <Admin user={user} openAppointments={() => setTab('Appointments')} openPatients={() => setTab('Patients')}/>}</div></div></>;
}
