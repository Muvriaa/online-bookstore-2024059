import { describe, expect, it } from 'vitest';
import { exports } from 'cloudflare:workers';
import { beforeAll } from 'vitest';
import { migrate } from './helpers/catalog';
import schema from '../migrations/0001_catalog.sql?raw';
beforeAll(()=>migrate(schema.split('-- statement-break')));

describe('Week 15 starter Worker', () => {
  it('GET /api/health returns starter health status', async () => {
    const response = await exports.default.fetch('https://example.test/api/health');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      status: 'ok',
      service: 'online-bookstore',
      phase: 'starter',
    });
  });

  it('serves the D1-backed catalog', async () => {
    const response = await exports.default.fetch('https://example.test/api/books');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({items:[],page:1,page_size:20,total:0});
  });
});

it('preserves root and unrelated fallback',async()=>{
 const root=await exports.default.fetch('https://test/');expect(await root.text()).toBe('Online Bookstore starter is running. Check GET /api/health.\n');
 const missing=await exports.default.fetch('https://test/unrelated');expect(missing.status).toBe(404);expect(await missing.json()).toEqual({error:'Not Found'});
});
