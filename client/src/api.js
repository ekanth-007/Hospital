export async function request(path, { method = 'GET', body } = {}) {
  let response;
  try {
    response = await fetch(`/api/v1${path}`, {
      method,
      credentials: 'include',
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
      ...(body !== undefined ? { body: JSON.stringify(body) } : {})
    });
  } catch {
    throw new Error('Cannot reach the clinic server. Please try again.');
  }
  let payload;
  try { payload = await response.json(); }
  catch { throw new Error('The clinic server returned an unexpected response. Please try again.'); }
  if (!response.ok || !payload.success) {
    const error = new Error(payload.error?.message || 'Unable to complete the request');
    error.status = response.status;
    error.code = payload.error?.code;
    error.fields = payload.error?.fields;
    throw error;
  }
  return payload.data;
}
export const hospitalZone = import.meta.env.VITE_HOSPITAL_TIMEZONE || 'Asia/Kolkata';
export function today() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: hospitalZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date())
    .reduce((a, p) => ({ ...a, [p.type]: p.value }), {});
}
export function todayISO() { const d = today(); return `${d.year}-${d.month}-${d.day}`; }
export function formatTime(value) {
  return new Intl.DateTimeFormat('en-IN', { timeZone: hospitalZone, dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}
