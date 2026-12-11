import serverless from 'serverless-http';
import { app } from '../../server.js';
import { init } from '../../db.js';

const handle = serverless(app);

let ready;

export async function handler(event, context) {
  if (!ready) ready = init();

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

  return handle(event, context);
}
