// Blog content for "Embracing the Promise of Marriage" by Dumisani H Nyamane.
// Each post lives in its own module under content/posts/ and is drawn from a chapter of the book.
import communication from './content/posts/how-to-communicate-better-in-marriage.js';
import trust from './content/posts/how-to-rebuild-trust-in-marriage.js';
import conflict from './content/posts/conflict-resolution-in-marriage-and-forgiveness.js';
import money from './content/posts/money-problems-in-marriage-financial-unity.js';
import wounds from './content/posts/how-past-wounds-affect-marriage-and-how-to-heal.js';
import drift from './content/posts/why-couples-drift-apart-and-how-to-reconnect.js';

export const BOOK_TITLE = 'Embracing the Promise of Marriage';
export const AUTHOR = 'Dumisani H Nyamane';

const countWords = (html) =>
  String(html)
    .replace(/<[^>]+>/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length;

// article body copy only — intro, sections, sub-sections and lists (not FAQ or excerpt)
const bodyText = (post) =>
  [
    ...(post.intro || []),
    ...post.sections.flatMap((section) => [
      ...(section.paras || []),
      ...(section.list || []),
      ...(section.subs || []).flatMap((sub) => [...(sub.paras || []), ...(sub.list || [])]),
    ]),
  ].join(' ');

// reading time and schema wordCount stay accurate as the copy changes
const withMetrics = (post) => {
  const wordCount = countWords(bodyText(post));
  return { ...post, wordCount, readMinutes: Math.max(1, Math.round(wordCount / 220)) };
};

export const POSTS = [communication, trust, conflict, money, wounds, drift].map(withMetrics);

export const bySlug = new Map(POSTS.map((post) => [post.slug, post]));
