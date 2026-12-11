import pg from 'pg';

const { Pool } = pg;

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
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

const POSTS = [
  [4, 'Listening is a love language', 'Most of us listen to reply. Here is how to listen to understand.', '#f8d2b3', '#f4aab5'],
  [7, 'Talking about money without fighting', 'Transparency, shared goals and why secrecy costs more than debt.', '#f4aab5', '#d58fb4'],
  [16, 'Guarding your marriage online', 'Screens, comparison and the quiet drift into emotional distance.', '#f7cf7e', '#f4aab5'],
  [13, 'Mental health is not a spiritual failure', 'Anxiety, burnout and how a spouse can be a safe place to struggle.', '#e9a0bd', '#f7cf7e'],
  [11, 'The expectations you never said out loud', 'Unspoken assumptions cause quiet resentment. Say them early.', '#f8d2b3', '#f7cf7e'],
  [20, 'Forgiveness is not the same as trust', 'One is a decision; the other is earned over time.', '#f8d2b3', '#e9a0bd'],
];

const FORMATS = [
  ['hardcover', 'Hardcover', 25000, 'Signed first edition · 180 pages'],
  ['digital', 'Digital', 20000, 'Instant eBook download'],
];

async function migrate() {
  await pool.query(`
    create table if not exists chapters (
      id serial primary key,
      position int not null,
      title text not null,
      page int not null
    );
    create table if not exists posts (
      id serial primary key,
      chapter int not null,
      title text not null,
      excerpt text not null,
      color_from text not null,
      color_to text not null
    );
    create table if not exists formats (
      code text primary key,
      name text not null,
      price_cents int not null,
      note text not null default '',
      currency text not null default 'ZAR'
    );
    create table if not exists orders (
      id serial primary key,
      order_number text unique not null,
      name text not null,
      email text not null,
      format_code text not null references formats(code),
      quantity int not null,
      unit_price_cents int not null,
      total_cents int not null,
      note text not null default '',
      status text not null default 'pending',
      created_at timestamptz not null default now()
    );
    create table if not exists messages (
      id serial primary key,
      name text not null,
      email text not null,
      subject text not null default '',
      message text not null,
      created_at timestamptz not null default now()
    );
    create table if not exists subscribers (
      id serial primary key,
      email text unique not null,
      created_at timestamptz not null default now()
    );
  `);
}

async function seed() {
  const { rows } = await pool.query('select count(*)::int as n from chapters');
  if (rows[0].n === 0) {
    for (const [i, [title, page]] of CHAPTERS.entries()) {
      await pool.query('insert into chapters (position, title, page) values ($1, $2, $3)', [i + 1, title, page]);
    }
  }

  const posts = await pool.query('select count(*)::int as n from posts');
  if (posts.rows[0].n === 0) {
    for (const [chapter, title, excerpt, from, to] of POSTS) {
      await pool.query(
        'insert into posts (chapter, title, excerpt, color_from, color_to) values ($1, $2, $3, $4, $5)',
        [chapter, title, excerpt, from, to],
      );
    }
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
