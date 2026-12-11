#!/usr/bin/env node
// Provisions the Supabase backend for this site:
//   1. applies supabase/schema.sql through the Supabase Management API
//   2. seeds the chapter list, the book formats and the blog articles
//   3. creates the public `media` storage bucket and uploads the site images
//
// Run it with the Supabase credentials in the environment (the platform delivers
// them to the container, they are never committed):
//   docker compose exec -T web node scripts/setup-supabase.mjs
//
// It reads SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SUPABASE_ACCESS_TOKEN and
// never prints their values. Safe to run repeatedly.
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { seedCatalog } from '../data.js';
import { POSTS } from '../blog-posts.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const IMAGES = path.join(__dirname, '..', 'public', 'images');
const BUCKET = 'media';

const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const token = process.env.SUPABASE_ACCESS_TOKEN || '';

if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required');
if (!token) throw new Error('SUPABASE_ACCESS_TOKEN is required to apply the schema');

const projectRef = new URL(url).hostname.split('.')[0];
const headers = { apikey: key, authorization: `Bearer ${key}` };
const TYPES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml' };

/* ---------- 1. schema ---------- */
const schema = await readFile(path.join(__dirname, '..', 'supabase', 'schema.sql'), 'utf8');
const applied = await fetch(`https://api.supabase.com/v1/projects/${projectRef}/database/query`, {
  method: 'POST',
  headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
  body: JSON.stringify({ query: schema }),
});

if (!applied.ok) throw new Error(`Could not apply supabase/schema.sql: ${applied.status} ${await applied.text()}`);
console.log('Schema applied (tables, indexes, row level security).');

/* ---------- 2. seed data ---------- */
await seedCatalog(POSTS);
console.log(`Seeded ${POSTS.length} articles, the chapter list and the book formats.`);

/* ---------- 3. public storage bucket ---------- */
const bucket = await fetch(`${url}/storage/v1/bucket`, {
  method: 'POST',
  headers: { ...headers, 'content-type': 'application/json' },
  body: JSON.stringify({ id: BUCKET, name: BUCKET, public: true }),
});

if (!bucket.ok) {
  const body = await bucket.text();
  if (!/already exists/i.test(body)) throw new Error(`Could not create the ${BUCKET} bucket: ${bucket.status} ${body}`);
  console.log(`Bucket "${BUCKET}" already exists.`);
} else {
  console.log(`Bucket "${BUCKET}" created (public read).`);
}

const files = (await readdir(IMAGES)).filter((file) => TYPES[path.extname(file).toLowerCase()]);

for (const file of files) {
  const upload = await fetch(`${url}/storage/v1/object/${BUCKET}/${file}`, {
    method: 'POST',
    headers: {
      ...headers,
      'content-type': TYPES[path.extname(file).toLowerCase()],
      'cache-control': 'public, max-age=31536000',
      'x-upsert': 'true',
    },
    body: await readFile(path.join(IMAGES, file)),
  });
  if (!upload.ok) throw new Error(`Could not upload ${file}: ${upload.status} ${await upload.text()}`);
  console.log(`Uploaded ${BUCKET}/${file}`);
}

const probe = await fetch(`${url}/storage/v1/object/public/${BUCKET}/${files[0]}`);
if (!probe.ok) throw new Error(`The public URL for ${BUCKET}/${files[0]} is not reachable: ${probe.status}`);
console.log(`Public media URL verified: ${url}/storage/v1/object/public/${BUCKET}/`);
console.log('Supabase backend is provisioned.');
