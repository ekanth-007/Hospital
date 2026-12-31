import React, { useState } from 'react';
import { formatTime, request } from './api';
import { formatRupees } from './PaymentPanel';
import { Loading, Notice, useLoad } from './shared';
import './admin-operations.css';

function BillEditor({ bill, reload }) {
  const [amount, setAmount] = useState(bill.amountPaise == null ? '' : String(bill.amountPaise / 100));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function save(received = false) {
    setBusy(true); setError('');
    try {
      await request('/admin/billing/' + encodeURIComponent(bill._id), { method: 'PATCH',
        body: { amountPaise: Math.round(Number(amount) * 100), ...(received ? { received: true } : {}) } });
      reload();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return <article className="patient-panel"><h3>{bill.reference} · {bill.patientName}</h3>
    <p>{bill.doctorName} · {formatTime(bill.startAt)} · {bill.method || 'Not set'} · {bill.status || 'PENDING'}</p>
    {bill.status === 'RECEIVED' ? <strong>Received · {formatRupees(bill.amountPaise)}</strong> :
      <form onSubmit={e => { e.preventDefault(); save(); }}>
        <label>Bill amount (₹)<input type="number" min="0.01" max="100000" step="0.01" required value={amount} onChange={e => setAmount(e.target.value)}/></label>
        <div className="row wrap"><button className="button secondary" disabled={busy}>Save amount</button>
          <button className="button" type="button" disabled={busy || !(Number(amount) > 0) || Number(amount) > 100000}
            onClick={() => save(true)}>Record payment received</button></div>
      </form>}<Notice error>{error}</Notice>
  </article>;
}
export function AdminBilling() {
  const bills = useLoad('/admin/billing');
  return <section className="operations-stack"><h2>Billing management</h2>
    <p>Manage consultation amounts and record payments received by the hospital.</p>
    <Loading state={bills}>{bills.data?.map(b => <BillEditor key={b._id + '-' + b.status + '-' + b.amountPaise} bill={b} reload={bills.reload}/>)}
      {!bills.data?.length && <p>No bills available.</p>}</Loading></section>;
}
export function AdminNotifications() {
  const patients = useLoad('/reception/patients');
  const [patientId, setPatientId] = useState('');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError(''); setSuccess('');
    try {
      await request('/admin/notifications', { method: 'POST', body: { patientId, title, message } });
      setTitle(''); setMessage(''); setSuccess('Notification sent to the patient portal.');
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return <section className="patient-panel"><h2>Patient notifications</h2><p>Send a portal alert. Keep messages free of medical details.</p>
    <Loading state={patients}><form onSubmit={submit}>
      <label>Patient<select required value={patientId} onChange={e => setPatientId(e.target.value)}><option value="">Select patient</option>
        {patients.data?.map(p => <option key={p._id} value={p._id}>{p.fullName}</option>)}</select></label>
      <label>Title<input required maxLength={100} value={title} onChange={e => setTitle(e.target.value)}/></label>
      <label>Message<textarea required minLength={5} maxLength={500} value={message} onChange={e => setMessage(e.target.value)}/></label>
      <button className="button" disabled={busy}>Send notification</button><Notice>{success}</Notice><Notice error>{error}</Notice>
    </form></Loading></section>;
}
