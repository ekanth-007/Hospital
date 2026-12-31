import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { request } from './api';
import { Notice } from './shared';
import './payments.css';

export const formatRupees = paise => paise == null ? 'Fee not set' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(paise / 100);
function paymentLink(row) {
  const params = new URLSearchParams({ pa: row.paymentUpiId, pn: row.paymentPayeeName || row.doctorName || 'Clinic',
    am: (row.paymentAmountPaise / 100).toFixed(2), cu: 'INR', tn: row.reference });
  return `upi://pay?${params}`;
}
export function PaymentPanel({ row, role, onChange }) {
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  if (!row.paymentMethod) return null;
  const active = !['CANCELLED','REJECTED'].includes(row.status);
  async function update(action) {
    setBusy(true); setError('');
    try { const updated = await request(`/appointments/${row._id}/payment/${action}`, { method: 'POST' }); onChange?.(updated); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  const status = { PENDING: 'Pending', REPORTED: 'Patient reported payment', RECEIVED: 'Received (confirmed by doctor)' }[row.paymentStatus] || 'Pending';
  const showQr = active && role === 'PATIENT' && row.paymentMethod === 'ONLINE' && row.paymentUpiId && row.paymentStatus !== 'RECEIVED';
  return <div className="payment-panel">
    <div className="payment-heading"><strong>Payment · {row.paymentMethod === 'ONLINE' ? 'UPI online' : 'Cash'}</strong><span className="pill">{status}</span></div>
    <p>{formatRupees(row.paymentAmountPaise)}</p>
    {showQr && <div className="payment-qr"><QRCodeSVG value={paymentLink(row)} size={172} level="M" title="UPI payment QR code"/>
      <div><strong>{row.paymentPayeeName}</strong><p>{row.paymentUpiId}</p><p>Scan with a UPI app or open one on this device.</p>
        <a className="text-link" href={paymentLink(row)}>Open UPI app</a></div></div>}
    {active && role === 'PATIENT' && row.paymentMethod === 'ONLINE' && row.paymentStatus === 'PENDING' &&
      <button className="button secondary small" disabled={busy} onClick={() => update('report')}>I have paid</button>}
    {active && role === 'DOCTOR' && ['PENDING','REPORTED'].includes(row.paymentStatus) &&
      <button className="button secondary small" disabled={busy} onClick={() => update('receive')}>
        {row.paymentMethod === 'CASH' ? 'Mark cash received' : 'Mark online payment received'}</button>}
    {row.paymentStatus === 'REPORTED' && <p>Awaiting the doctor’s confirmation.</p>}
    <Notice error>{error}</Notice>
  </div>;
}
