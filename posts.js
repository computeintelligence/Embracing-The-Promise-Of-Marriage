// Article catalogue served by the backend.
//
// Articles live in Supabase (table `posts`, column `content`) so the deployed
// site reads its content from the backend. The modules in content/posts are the
// seed source and the fallback: if the backend is unreachable or has not been
// provisioned yet, the bundled articles are served instead, so the blog never
// disappears from the site.
import { pool } from './db.js';
import { POSTS } from './blog-posts.js';

const TTL = 60_000;
let cache = { at: 0, posts: POSTS };

async function fromDatabase() {
  const { rows } = await pool.query(
    'select content from posts where content is not null order by chapter, id',
  );
  const posts = rows.map((row) => row.content).filter((post) => post && post.slug);
  return posts.length ? posts : null;
}

export async function listPosts() {
  if (Date.now() - cache.at < TTL) return cache.posts;

  try {
    cache = { at: Date.now(), posts: (await fromDatabase()) || POSTS };
  } catch (error) {
    console.error('Could not read articles from the database; serving the bundled articles.', error.message);
    cache = { at: Date.now(), posts: cache.posts.length ? cache.posts : POSTS };
  }

  return cache.posts;
}

export async function findPost(slug) {
  const posts = await listPosts();
  return posts.find((post) => post.slug === slug) || null;
}
