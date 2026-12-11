import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { POSTS as ARTICLES } from './blog-posts.js';

const { Pool } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Supabase is the main backend. SUPABASE_DB_URL is its managed Postgres
// connection string; DATABASE_URL is the local development database used when
// Supabase is not configured.
const connectionString = process.env.SUPABASE_DB_URL || process.env.DATABASE_URL;
const managed = Boolean(process.env.SUPABASE_DB_URL);

export const pool = new Pool({
  connectionString,
  max: 10,
  // Supabase requires TLS. Its pooler certificate is not part of Node's trust
  // store, so verification is relaxed for the managed host only.
  ssl: managed ? { rejectUnauthorized: false } : undefined,
});

// an idle client error (a database restart or network blip) must not crash the
// server: the queries themselves already fail with a handled error
pool.on('error', (error) => console.error('Unexpected database client error', error.message));

const CHAPTERS = [
  ['God’s Original Design for Marriage', 11],
  ['Understanding Covenant Love', 16],
  ['Preparing for Marriage Emotionally and Spiritually', 20],
  ['Communication: The Lifeblood of Marriage', 26],
  ['Building Trust and Emotional Safety', 32],
  ['Conflict Resolution and Forgiveness', 37],
  ['Financial Unity and Shared Stewardship', 41],
  ['Building a Spiritual Life Together', 45],
  ['Intimacy, Romance, and Affection', 49],
  ['Understanding Roles and Responsibilities', 52],
  ['Managing Expectations and Differences', 59],
  ['Healing from Past Wounds and Trauma', 66],
  ['Marriage and Mental Wellness', 73],
  ['Parenting as a Unified Team', 80],
  ['Creating a Christ-Centred Home Culture', 88],
  ['Protecting Your Marriage from External Threats', 95],
  ['Marriage and Ministry', 101],
  ['Overcoming Difficult Seasons in Marriage', 111],
  ['Communication During Crisis and Stress', 121],
  ['Rebuilding After Betrayal and Broken Trust', 129],
  ['The Power of Prayer in Marriage', 138],
  ['Growing Old Together with Grace', 147],
  ['Building a Legacy That Outlives You', 156],
  ['Mentoring the Next Generation of Couples', 164],
  ['Conclusion: A Marriage That Reflects Christ', 173],
];

const FORMATS = [
  ['hardcover', 'Hardcover', 25000, 'Signed first edition · 180 pages'],
  ['digital', 'Digital', 20000, 'Instant eBook download'],
];

async function migrate() {
  const schema = await readFile(path.join(__dirname, 'supabase', 'schema.sql'), 'utf8');
  await pool.query(schema);
}

async function seed() {
  const { rows } = await pool.query('select count(*)::int as n from chapters');
  if (rows[0].n === 0) {
    for (const [i, [title, page]] of CHAPTERS.entries()) {
      await pool.query('insert into chapters (position, title, page) values ($1, $2, $3)', [i + 1, title, page]);
    }
  }

  // Articles ship with the code, so each boot refreshes the backend copy: the
  // site always serves the content of the commit that is deployed. Rows from
  // the earlier metadata-only seed carry no slug and are removed.
  await pool.query('delete from posts where slug is null');
  for (const post of ARTICLES) {
    await pool.query(
      `insert into posts (slug, chapter, title, excerpt, color_from, color_to, content, read_minutes, word_count, updated_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, now())
       on conflict (slug) do update set
         chapter = excluded.chapter,
         title = excluded.title,
         excerpt = excluded.excerpt,
         color_from = excluded.color_from,
         color_to = excluded.color_to,
         content = excluded.content,
         read_minutes = excluded.read_minutes,
         word_count = excluded.word_count,
         updated_at = now()`,
      [
        post.slug,
        post.chapter,
        post.h1,
        post.excerpt,
        post.colors[0],
        post.colors[1],
        JSON.stringify(post),
        post.readMinutes,
        post.wordCount,
      ],
    );
  }

  for (const [code, name, price, note] of FORMATS) {
    await pool.query(
      'insert into formats (code, name, price_cents, note) values ($1, $2, $3, $4) on conflict (code) do update set name = excluded.name, price_cents = excluded.price_cents, note = excluded.note',
      [code, name, price, note],
    );
  }
}

export async function init(retries = 30) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      await migrate();
      await seed();
      return;
    } catch (error) {
      if (attempt >= retries) throw error;
      console.log(`Database not ready (attempt ${attempt}): ${error.code || error.message}. Retrying…`);
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
}
