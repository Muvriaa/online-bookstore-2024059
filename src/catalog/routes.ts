import type { Env } from './types';
import { CatalogError, errorResponse } from './errors';
import { CatalogStore } from './db';
import { pathId, pagination, searchQuery } from './validation';
export async function catalog(request: Request, env: Env): Promise<Response | null> {
    const url = new URL(request.url);
    const match = /^\/api\/(categories|books)(?:\/([^/]+))?$/.exec(url.pathname);
    if (!match) return null;
    try {
        // Reject public writes before reading bodies, IDs, or the database.
        if (request.method !== 'GET')
            throw new CatalogError(405, 'METHOD_NOT_ALLOWED', 'Method not allowed');
        const item = match[2] !== undefined;
        const id = item ? pathId(match[2]) : 0;
        const store = new CatalogStore(env.DB);
        if (match[1] === 'books')
            return Response.json(item ? await store.book(id) : await store.books(pagination(url.searchParams), searchQuery(url.searchParams)));
        return Response.json(item ? await store.category(id) : await store.categories(pagination(url.searchParams)));
    } catch (e) {
        return errorResponse(e);
    }
}
