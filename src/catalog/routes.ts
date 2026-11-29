import type { Env } from './types';
import { CatalogError, errorResponse } from './errors';
import { CatalogStore } from './db';
import { parseBody, pathId, pagination, whitelist, textField, bookInput, searchQuery } from './validation';
export async function catalog(request: Request, env: Env): Promise<Response | null> {
    const url = new URL(request.url);
    const match = /^\/api\/(categories|books)(?:\/([^/]+))?$/.exec(url.pathname);
    if (!match)
        return null;
    try {
        const item = match[2] !== undefined;
        const method = request.method;
        if (!(item ? ['GET', 'PATCH', 'DELETE'] : ['GET', 'POST']).includes(method))
            throw new CatalogError(405, 'METHOD_NOT_ALLOWED', 'Method not allowed');
        const id = item ? pathId(match[2]) : 0;
        const store = new CatalogStore(env.DB);
        if (match[1] === 'books') {
            if (method === 'GET')
                return Response.json(item ? await store.book(id) : await store.books(pagination(url.searchParams), searchQuery(url.searchParams)));
            if (method === 'DELETE') {
                await store.deleteBook(id);
                return new Response(null, { status: 204 });
            }
            if (method === 'POST' || method === 'PATCH')
                return Response.json(await store.writeBook(bookInput(await parseBody(request), method === 'POST'), item ? id : undefined), { status: method === 'POST' ? 201 : 200 });
            throw new CatalogError(405, 'METHOD_NOT_ALLOWED', 'Method not allowed');
        }
        if (method === 'GET')
            return Response.json(item ? await store.category(id) : await store.categories(pagination(url.searchParams)));
        if (method === 'DELETE') {
            await store.deleteCategory(id);
            return new Response(null, { status: 204 });
        }
        const body = await parseBody(request);
        whitelist(body, ['name'], method === 'POST' ? ['name'] : []);
        const name = textField(body.name, 'name', 100);
        return Response.json(method === 'POST' ? await store.createCategory(name) : await store.updateCategory(id, name), { status: method === 'POST' ? 201 : 200 });
    }
    catch (e) {
        return errorResponse(e);
    }
}
