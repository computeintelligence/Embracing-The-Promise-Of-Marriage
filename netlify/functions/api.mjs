import serverless from 'serverless-http';
import { app } from '../../server.js';

// The whole Express app runs in this function: the API, the server-rendered blog,
// the sitemap and robots.txt. Static files in public/ are served by Netlify.
//
// Supabase is reached over HTTPS (see supabase.js), so no database handshake is
// needed here. The blog, its articles and the posts API fall back to the bundled
// content when the backend cannot be reached, so they keep working regardless.
export const handler = serverless(app);
