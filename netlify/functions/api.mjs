import serverless from 'serverless-http';
import { app } from '../../server.js';
import { init } from '../../db.js';

const handle = serverless(app);

// Routes that read or write the database. Everything else — the blog, its
// articles, the sitemap, robots.txt and the posts API — is served from code and
// must keep working when the database is unreachable or not yet configured.
const DB_ROUTES = new Set(['/api/chapters', '/api/formats', '/api/contact', '/api/newsletter', '/api/orders']);

let ready;

export async function handler(event, context) {
  if (DB_ROUTES.has(event.path)) {
    // a single attempt: the function timeout is shorter than the local retry loop
    if (!ready) ready = init(1);

    try {
      await ready;
    } catch (error) {
      ready = undefined;
      console.error('Database initialisation failed', error);
      return {
        statusCode: 503,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ error: 'Database unavailable' }),
      };
    }
  }

  return handle(event, context);
}
