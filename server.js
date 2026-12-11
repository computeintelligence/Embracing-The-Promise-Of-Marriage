import express from 'express';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomBytes } from 'node:crypto';
import { pool, init } from './db.js';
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
    await pool.query('select 1');
    res.json({ ok: true });
  }),
);

app.get(
  '/api/chapters',
  wrap(async (req, res) => {
    const { rows } = await pool.query('select position, title, page from chapters order by position');
    res.json(rows);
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
    const { rows } = await pool.query(
      'select code, name, price_cents as "priceCents", note, currency from formats order by price_cents desc',
    );
    res.json(rows);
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

    await pool.query('insert into messages (name, email, subject, message) values ($1, $2, $3, $4)', [
      name,
      email,
      subject,
      message,
    ]);
    res.status(201).json({ ok: true });
  }),
);

app.post(
  '/api/newsletter',
  wrap(async (req, res) => {
    const email = clean(req.body?.email, 254);
    if (!isEmail(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });

    await pool.query('insert into subscribers (email) values ($1) on conflict (email) do nothing', [
      email.toLowerCase(),
    ]);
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

    const format = await pool.query('select code, name, price_cents from formats where code = $1', [formatCode]);
    if (format.rowCount === 0) {
      return res.status(400).json({ error: 'Please choose a book format.' });
    }

    const unitPrice = format.rows[0].price_cents;
    const total = unitPrice * quantity;
    const orderNumber = `EPM-${Date.now().toString(36).toUpperCase()}-${randomBytes(2).toString('hex').toUpperCase()}`;

    await pool.query(
      `insert into orders (order_number, name, email, format_code, quantity, unit_price_cents, total_cents, note)
       values ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [orderNumber, name, email, formatCode, quantity, unitPrice, total, note],
    );

    res.status(201).json({ ok: true, orderNumber, totalCents: total, formatName: format.rows[0].name });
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
  // The server starts before the database is ready so that the blog, its
  // articles and the static pages keep serving even when the backend cannot be
  // reached. Schema and seed data are applied in the background.
  app.listen(PORT, '0.0.0.0', () => console.log(`Embracing the Promise listening on http://0.0.0.0:${PORT}`));
  init().catch((error) =>
    console.error('Database initialisation failed; database-backed routes stay unavailable until it succeeds.', error.message),
  );
}

export { app };
