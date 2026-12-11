#!/usr/bin/env node
// Provisions the Supabase backend for this site:
//   1. applies supabase/schema.sql and seeds chapters, articles and formats
//   2. creates the public `media` storage bucket
//   3. uploads the site images into that bucket
//
// Run it with the Supabase credentials in the environment (they are delivered to
// the container by the platform, never committed):
//   docker compose exec -T web node scripts/setup-supabase.mjs
//
// It reads SUPABASE_DB_URL, SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY and never
// prints their values.
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { init, pool } from '../db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const IMAGES = path.join(__dirname, '..', 'public', 'images');
const BUCKET = 'media';

const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

if (!process.env.SUPABASE_DB_URL) throw new Error('SUPABASE_DB_URL is not set');
if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required');

const headers = { apikey: key, authorization: `Bearer ${key}` };
const TYPES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml' };

/* ---------- 1. schema and seed data ---------- */
await init(1);
const counts = await pool.query(
  'select (select count(*)::int from chapters) as chapters, (select count(*)::int from posts where content is not null) as posts, (select count(*)::int from formats) as formats',
);
console.log('Database ready:', counts.rows[0]);

/* ---------- 2. public storage bucket ---------- */
let response = await fetch(`${url}/storage/v1/bucket`, {
  method: 'POST',
  headers: { ...headers, 'content-type': 'application/json' },
  body: JSON.stringify({ id: BUCKET, name: BUCKET, public: true }),
});

if (!response.ok) {
  const body = await response.text();
  if (!/already exists/i.test(body)) throw new Error(`Could not create the ${BUCKET} bucket: ${response.status} ${body}`);
  console.log(`Bucket "${BUCKET}" already exists.`);
} else {
  console.log(`Bucket "${BUCKET}" created (public read).`);
}

/* ---------- 3. site images ---------- */
const files = (await readdir(IMAGES)).filter((file) => TYPES[path.extname(file).toLowerCase()]);

for (const file of files) {
  const body = await readFile(path.join(IMAGES, file));
  const upload = await fetch(`${url}/storage/v1/object/${BUCKET}/${file}`, {
    method: 'POST',
    headers: {
      ...headers,
      'content-type': TYPES[path.extname(file).toLowerCase()],
      'cache-control': 'public, max-age=31536000',
      'x-upsert': 'true',
    },
    body,
  });
  if (!upload.ok) throw new Error(`Could not upload ${file}: ${upload.status} ${await upload.text()}`);
  console.log(`Uploaded ${BUCKET}/${file}`);
}

const probe = await fetch(`${url}/storage/v1/object/public/${BUCKET}/${files[0]}`);
if (!probe.ok) throw new Error(`The public URL for ${BUCKET}/${files[0]} is not reachable: ${probe.status}`);
console.log(`Public media URL verified: ${url}/storage/v1/object/public/${BUCKET}/`);

await pool.end();
console.log('Supabase backend is provisioned.');
