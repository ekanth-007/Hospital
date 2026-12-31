import React, { useState } from 'react';
import { Check, Send } from 'lucide-react';
import { formatTime, request } from './api';
import { Loading, Notice } from './shared';
import './enquiry-inbox.css';

function Enquiry({ row, onChange }) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const status = row.status || 'NEW';
  async function act(action) {
    if (busy) return;
    setBusy(true); setError('');
    try {
      await request('/admin/enquiries/' + encodeURIComponent(row._id) + '/' + action, {
        method: 'POST', ...(action === 'reply' ? { body: { message } } : {})
      });
      setMessage(''); onChange();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <article className="enquiry-item">
    <div className="enquiry-heading"><div><h3>{row.name}</h3><p>{row.email}</p></div>
      <span className={'enquiry-status ' + status.toLowerCase()}>{status === 'REPLIED' ? 'Reply sent' : status}</span></div>
    {row.createdAt && <small>Received {formatTime(row.createdAt)}</small>}
    <p className="enquiry-message">{row.message}</p>
    {status === 'NEW' && <button type="button" className="button secondary" disabled={busy} onClick={() => act('approve')}><Check size={16}/> Approve enquiry</button>}
    {status === 'APPROVED' && <form onSubmit={e => { e.preventDefault(); act('reply'); }}>
      <label>Email reply<textarea value={message} onChange={e => setMessage(e.target.value)} required minLength={5} maxLength={5000} rows={4}
        placeholder="Write your response to the sender"/></label>
      <button className="button" disabled={busy || message.trim().length < 5}><Send size={16}/> {busy ? 'Sending…' : 'Send reply'}</button>
    </form>}
    {status === 'REPLIED' && row.repliedAt && <small>Replied {formatTime(row.repliedAt)}</small>}
    {status === 'SENDING' && <p>Delivery is being processed. Refresh to check the status.</p>}
    <Notice error>{error}</Notice>
  </article>;
}
export function EnquiryInbox({ state }) {
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const rows = [...(state.data || [])].filter(row => (filter === 'ALL' || (row.status || 'NEW') === filter)
    && (row.name + ' ' + row.email).toLowerCase().includes(search.trim().toLowerCase()));
  return <Loading state={state}><section className="enquiry-inbox">
    <div className="enquiry-heading"><div><h2>Enquiry inbox</h2><p>Review, approve and reply to contact enquiries.</p></div>
      <button type="button" className="button secondary" onClick={state.reload}>Refresh</button></div>
    <div className="patient-filters"><label>Search enquiries<input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Name or email"/></label>
      <label>Status<select value={filter} onChange={e => setFilter(e.target.value)}>{['ALL','NEW','APPROVED','SENDING','REPLIED'].map(s => <option key={s}>{s}</option>)}</select></label></div>
    {rows.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
      .map(row => <Enquiry key={row._id} row={row} onChange={state.reload}/>)}
    {!rows.length && <p>No matching enquiries.</p>}
  </section></Loading>;
}
