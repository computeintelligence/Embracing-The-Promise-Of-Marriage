// Book data served by the backend.
//
// Supabase is the main backend. The chapter list and the book formats fall back
// to the copies that ship with the code when the backend cannot be reached or has
// not been seeded yet, so the site never renders with missing content.
import { select, insert, insertIgnoringDuplicates, upsert } from './supabase.js';

export const CHAPTERS = [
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

export const FORMATS = [
  { code: 'hardcover', name: 'Hardcover', priceCents: 25000, note: 'Signed first edition · 180 pages', currency: 'ZAR' },
  { code: 'digital', name: 'Digital', priceCents: 20000, note: 'Instant eBook download', currency: 'ZAR' },
];

const chapterRows = () => CHAPTERS.map(([title, page], index) => ({ position: index + 1, title, page }));

export async function listChapters() {
  try {
    const rows = await select('chapters', 'select=position,title,page&order=position.asc');
    if (rows.length) return rows;
  } catch (error) {
    console.error('Could not read the contents from the backend; using the bundled chapter list.', error.message);
  }
  return chapterRows();
}

export async function listFormats() {
  try {
    const rows = await select('formats', 'select=code,name,priceCents:price_cents,note,currency&order=price_cents.desc');
    if (rows.length) return rows;
  } catch (error) {
    console.error('Could not read the book formats from the backend; using the bundled formats.', error.message);
  }
  return FORMATS;
}

// Orders are priced from the backend record only: a fallback price could charge
// an amount the backend does not agree with.
export async function getFormat(code) {
  const rows = await select('formats', `select=code,name,priceCents:price_cents&code=eq.${encodeURIComponent(code)}`);
  return rows[0] || null;
}

export const saveMessage = (row) => insert('messages', row);

export const saveSubscriber = (email) => insertIgnoringDuplicates('subscribers', [{ email }], 'email');

export const saveOrder = (row) => insert('orders', row);

export const ping = () => select('formats', 'select=code&limit=1');

// Keeps the backend copy of the catalogue and the articles in step with the code
// that is deployed. Idempotent: every row is upserted on its natural key.
export async function seedCatalog(articles) {
  await upsert('chapters', chapterRows(), 'position');
  await upsert(
    'formats',
    FORMATS.map(({ code, name, priceCents, note, currency }) => ({ code, name, price_cents: priceCents, note, currency })),
    'code',
  );
  await upsert(
    'posts',
    articles.map((post) => ({
      slug: post.slug,
      chapter: post.chapter,
      title: post.h1,
      excerpt: post.excerpt,
      color_from: post.colors[0],
      color_to: post.colors[1],
      content: post,
      read_minutes: post.readMinutes,
      word_count: post.wordCount,
      updated_at: new Date().toISOString(),
    })),
    'slug',
  );
}
