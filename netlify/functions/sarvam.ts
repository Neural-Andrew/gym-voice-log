import type { Context } from '@netlify/functions';

const SARVAM_BASE = 'https://api.sarvam.ai';

export default async (req: Request, _context: Context) => {
  const apiKey = process.env.SARVAM_API_KEY;
  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: 'SARVAM_API_KEY is not configured on the server.' }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }

  // Extract everything after /api/sarvam (or /.netlify/functions/sarvam)
  const url = new URL(req.url);
  const subPath = url.pathname
    .replace(/^\/api\/sarvam/, '')
    .replace(/^\/\.netlify\/functions\/sarvam/, '');

  const targetUrl = `${SARVAM_BASE}${subPath}${url.search}`;

  const headers = new Headers();
  headers.set('api-subscription-key', apiKey);

  const contentType = req.headers.get('content-type');
  if (contentType) {
    // Preserve multipart boundary for Saaras v4, Dictate, and Document AI uploads
    headers.set('Content-Type', contentType);
  }

  const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
  const body = hasBody ? await req.arrayBuffer() : undefined;

  const upstream = await fetch(targetUrl, {
    method: req.method,
    headers,
    body,
  });

  const responseHeaders = new Headers();
  const upstreamType = upstream.headers.get('content-type');
  if (upstreamType) {
    responseHeaders.set('Content-Type', upstreamType);
  }

  return new Response(upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  });
};