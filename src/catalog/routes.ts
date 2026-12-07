import type { Env } from './types';
import { CatalogError, errorResponse } from './errors';
import { CatalogStore } from './db';
import { pathId, pagination, searchQuery } from './validation';

export async function catalog(
    request: Request,
    env: Env,
): Promise<Response | null> {
    const url = new URL(request.url);

    if (url.pathname === '/api/books/search') {
        try {
            if (request.method !== 'GET')
                throw new CatalogError(
                    405,
                    'METHOD_NOT_ALLOWED',
                    'Method not allowed',
                );

            const q = searchQuery(url.searchParams);

            if (!q)
                throw new CatalogError(
                    400,
                    'VALIDATION_ERROR',
                    'Search query is required',
                    'q',
                );

            const modes = url.searchParams.getAll('mode');

            if (modes.length > 1)
                throw new CatalogError(
                    400,
                    'VALIDATION_ERROR',
                    'Mode must occur once',
                    'mode',
                );

            const mode = modes[0] ?? 'like';

            if (mode !== 'like' && mode !== 'fts')
                throw new CatalogError(
                    400,
                    'VALIDATION_ERROR',
                    'Mode must be like or fts',
                    'mode',
                );

            const store = new CatalogStore(env.DB);
            return Response.json(
                await store.searchBooks(q, mode),
            );
        } catch (e) {
            return errorResponse(e);
        }
    }

    const match =
        /^\/api\/(categories|books)(?:\/([^/]+))?$/.exec(
            url.pathname,
        );

    if (!match) return null;

    try {
        if (request.method !== 'GET')
            throw new CatalogError(
                405,
                'METHOD_NOT_ALLOWED',
                'Method not allowed',
            );

        const item = match[2] !== undefined;
        const id = item ? pathId(match[2]) : 0;
        const store = new CatalogStore(env.DB);

        if (match[1] === 'books') {
            return Response.json(
                item
                    ? await store.book(id)
                    : await store.books(
                        pagination(url.searchParams),
                        searchQuery(url.searchParams),
                    ),
            );
        }

        return Response.json(
            item
                ? await store.category(id)
                : await store.categories(
                    pagination(url.searchParams),
                ),
        );
    } catch (e) {
        return errorResponse(e);
    }
}
