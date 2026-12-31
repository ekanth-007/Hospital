import React, { useEffect, useState } from 'react';
import { Download, Plus, Trash2 } from 'lucide-react';
import './clinical-draft.css';

const emptyMedicine = () => ({ name: '', dose: '', frequency: '', duration: '' });
export function ClinicalDraft({ reference, patientName }) {
  const [medicines, setMedicines] = useState([emptyMedicine()]);
  const [instructions, setInstructions] = useState('');
  const [report, setReport] = useState(null);
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    if (!report) { setPreview(''); return; }
    const url = URL.createObjectURL(report); setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [report]);
  function update(index, field, value) {
    setMedicines(items => items.map((item, i) => i === index ? { ...item, [field]: value } : item));
  }
  function download(e) {
    e.preventDefault();
    const lines = ['Prescription draft', 'Patient: ' + (patientName || 'Patient'), 'Visit: ' + reference, '',
      ...medicines.map((m, i) => (i + 1) + '. ' + m.name + ' | ' + m.dose + ' | ' + m.frequency + ' | ' + m.duration),
      '', 'Instructions: ' + instructions];
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/plain' }));
    const link = document.createElement('a'); link.href = url; link.download = 'prescription-draft-' + reference + '.txt'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function selectReport(e) {
    const file = e.target.files?.[0]; setError(''); setReport(null);
    if (!file) return;
    if (!['application/pdf', 'image/png', 'image/jpeg'].includes(file.type) || file.size > 10 * 1024 * 1024) {
      setError('Choose a PDF, PNG or JPEG file up to 10 MB.'); e.target.value = ''; return;
    }
    setReport(file);
  }
  return <details className="clinical-draft"><summary>Prescription and lab report drafts</summary>
    <p>Drafts stay in this screen and are cleared when you leave. Publishing to the patient portal is unavailable.</p>
    <form onSubmit={download}><h3>Prescription draft</h3>
      {medicines.map((m, i) => <div className="medicine-row" key={i}>
        {[['name','Medicine'], ['dose','Dose'], ['frequency','Frequency'], ['duration','Duration']].map(([field, label]) =>
          <label key={field}>{label}<input required maxLength={150} value={m[field]} onChange={e => update(i, field, e.target.value)}/></label>)}
        {medicines.length > 1 && <button type="button" className="button secondary small" onClick={() => setMedicines(items => items.filter((_, j) => j !== i))}><Trash2 size={15}/> Remove</button>}
      </div>)}
      <label>Instructions<textarea maxLength={2000} value={instructions} onChange={e => setInstructions(e.target.value)}/></label>
      <div className="row wrap"><button type="button" className="button secondary small" onClick={() => setMedicines(items => [...items, emptyMedicine()])}><Plus size={16}/> Add medicine</button>
        <button className="button small"><Download size={16}/> Download draft</button></div>
    </form>
    <div className="report-draft"><h3>Lab report preview</h3>
      <label>Select PDF or image<input type="file" accept="application/pdf,image/png,image/jpeg" onChange={selectReport}/></label>
      {error && <p role="alert">{error}</p>}
      {report && preview && <><p>{report.name}</p>{report.type === 'application/pdf'
        ? <iframe title="Lab report preview" src={preview}/>
        : <img src={preview} alt="Selected lab report preview"/>}</>}
    </div>
  </details>;
}
