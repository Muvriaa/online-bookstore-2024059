/**
 * Online Bookstore — Week 15 starter Worker.
 *
 * Catalog/search implement the approved 001-catalog-search specification.
 * Purchases and other future features remain outside this Worker.
 */
import { catalog } from './catalog/routes';
import { purchase } from './purchase';
import type { Env } from './catalog/types';
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === 'GET' && url.pathname === '/api/health') {
      return Response.json({
        status: 'ok',
        service: 'online-bookstore',
        phase: 'starter',
      });
    }

    if (request.method === 'GET' && url.pathname === '/') {
      return new Response(
        'Online Bookstore starter is running. Check GET /api/health.\n',
        { headers: { 'content-type': 'text/plain; charset=utf-8' } },
      );
    }

    const purchaseResponse = await purchase(request, env);
    if (purchaseResponse) return purchaseResponse;

    const response = await catalog(request, env);
    if (response) return response;
    return Response.json({ error: 'Not Found' }, { status: 404 });
  },
};
