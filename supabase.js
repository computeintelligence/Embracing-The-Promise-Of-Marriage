// Server-side Supabase client.
//
// The site talks to Supabase over its HTTPS APIs (PostgREST for data, Storage for
// media). That works from the sandbox and from Netlify functions alike, and needs
// no direct Postgres socket.
//
// Only the service role key is used, and only on the server: no anon key is ever
// sent to the browser, and the key never leaves this process.

const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

export const configured = Boolean(url && key);

async function request(path, { method = 'GET', body, prefer } = {}) {
  if (!configured) throw new Error('Supabase is not configured');

  const response = await fetch(`${url}${path}`, {
    method,
    headers: {
      apikey: key,
      authorization: `Bearer ${key}`,
      'content-type': 'application/json',
      ...(prefer ? { prefer } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const text = await response.text();
  if (!response.ok) {
    throw new Error(`Supabase ${method} ${path} failed (${response.status}): ${text.slice(0, 300)}`);
  }
  return text ? JSON.parse(text) : null;
}

export const select = (table, query = '') => request(`/rest/v1/${table}${query ? `?${query}` : ''}`);

export const insert = (table, rows) =>
  request(`/rest/v1/${table}`, { method: 'POST', body: rows, prefer: 'return=minimal' });

export const insertIgnoringDuplicates = (table, rows, conflict) =>
  request(`/rest/v1/${table}?on_conflict=${conflict}`, {
    method: 'POST',
    body: rows,
    prefer: 'resolution=ignore-duplicates,return=minimal',
  });

export const upsert = (table, rows, conflict) =>
  request(`/rest/v1/${table}?on_conflict=${conflict}`, {
    method: 'POST',
    body: rows,
    prefer: 'resolution=merge-duplicates,return=minimal',
  });
