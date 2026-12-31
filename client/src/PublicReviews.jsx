import React from 'react';
import { Loading, useLoad } from './shared';

export function PublicReviews({ doctorId }) {
  const state = useLoad(doctorId ? '/reviews?doctorId=' + encodeURIComponent(doctorId) : '/reviews');
  const rows = (state.data || []).filter(r => doctorId ? r.doctorId === doctorId : !r.doctorId);
  return <section className="patient-panel"><h2>Reviews</h2><Loading state={state}>
    {rows.map(r => <article className="patient-visit" key={r._id}><strong>{r.rating}/5</strong><p>{r.comment}</p></article>)}
    {!rows.length && <p>No reviews yet.</p>}
  </Loading></section>;
}
