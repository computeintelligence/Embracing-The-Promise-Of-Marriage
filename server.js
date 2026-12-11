import express from 'express';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomBytes } from 'node:crypto';
import { POSTS } from './blog-posts.js';
import { listChapters, listFormats, getFormat, saveMessage, saveSubscriber, saveOrder, ping, seedCatalog } from './data.js';
import { listPosts, findPost } from './posts.js';
import { renderBlogIndex, renderPost, renderSitemap, renderRobots } from './blog.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', true);
app.use(express.json({ limit: '32kb' }));

const clean = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const isEmail = (value) =>
  typeof value === 'string' && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());

const wrap = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

app.get(
  '/api/health',
  wrap(async (req, res) => {
    await ping();
    res.json({ ok: true, backend: 'supabase' });
  }),
);

app.get(
  '/api/chapters',
  wrap(async (req, res) => {
    res.json(await listChapters());
  }),
);

app.get(
  '/api/posts',
  wrap(async (req, res) => {
    const posts = await listPosts();
    res.json(
      posts.map((p) => ({
        slug: p.slug,
        chapter: p.chapter,
        title: p.h1,
        excerpt: p.excerpt,
        readMinutes: p.readMinutes,
        colorFrom: p.colors[0],
        colorTo: p.colors[1],
      })),
    );
  }),
);

/* ---------- SEO: server-rendered blog, sitemap and robots ---------- */
app.get('/blog', (req, res) => res.type('html').send(renderBlogIndex(req)));
app.get(
  '/blog/:slug',
  wrap(async (req, res) => {
    const post = await findPost(req.params.slug);
    if (!post) return res.status(404).type('html').send(renderBlogIndex(req));
    res.type('html').send(renderPost(req, post));
  }),
);
app.get('/sitemap.xml', (req, res) => res.type('application/xml').send(renderSitemap(req)));
app.get('/robots.txt', (req, res) => res.type('text/plain').send(renderRobots(req)));

app.get(
  '/api/formats',
  wrap(async (req, res) => {
    res.json(await listFormats());
  }),
);

app.post(
  '/api/contact',
  wrap(async (req, res) => {
    const name = clean(req.body?.name, 120);
    const email = clean(req.body?.email, 254);
    const subject = clean(req.body?.subject, 160);
    const message = clean(req.body?.message, 4000);

    if (!name || !isEmail(email) || !message) {
      return res.status(400).json({ error: 'Please add your name, a valid email address and a message.' });
    }

    await saveMessage({ name, email, subject, message });
    res.status(201).json({ ok: true });
  }),
);

app.post(
  '/api/newsletter',
  wrap(async (req, res) => {
    const email = clean(req.body?.email, 254);
    if (!isEmail(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });

    await saveSubscriber(email.toLowerCase());
    res.status(201).json({ ok: true });
  }),
);

app.post(
  '/api/orders',
  wrap(async (req, res) => {
    const name = clean(req.body?.name, 120);
    const email = clean(req.body?.email, 254);
    const note = clean(req.body?.note, 500);
    const formatCode = clean(req.body?.format, 32);
    const quantity = Number(req.body?.quantity);

    if (!name || !isEmail(email)) {
      return res.status(400).json({ error: 'Please add your name and a valid email address.' });
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      return res.status(400).json({ error: 'Quantity must be between 1 and 20.' });
    }

    const format = await getFormat(formatCode);
    if (!format) {
      return res.status(400).json({ error: 'Please choose a book format.' });
    }

    const unitPrice = format.priceCents;
    const total = unitPrice * quantity;
    const orderNumber = `EPM-${Date.now().toString(36).toUpperCase()}-${randomBytes(2).toString('hex').toUpperCase()}`;

    await saveOrder({
      order_number: orderNumber,
      name,
      email,
      format_code: formatCode,
      quantity,
      unit_price_cents: unitPrice,
      total_cents: total,
      note,
    });

    res.status(201).json({ ok: true, orderNumber, totalCents: total, formatName: format.name });
  }),
);

app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'], maxAge: 0 }));

app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.use((req, res) => res.status(404).json({ error: 'Not found' }));

app.use((error, req, res, next) => {
  console.error(error);
  res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
});

const isEntry = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntry) {
  // The server starts before the backend answers so that the blog, its articles
  // and the static pages keep serving even when Supabase cannot be reached. The
  // catalogue and the articles are synced to Supabase in the background.
  app.listen(PORT, '0.0.0.0', () => console.log(`Embracing the Promise listening on http://0.0.0.0:${PORT}`));
  seedCatalog(POSTS).catch((error) =>
    console.error('Could not sync the catalogue to Supabase; serving the bundled content.', error.message),
  );
}

export { app };
