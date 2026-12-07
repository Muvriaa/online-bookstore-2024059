import { expect,it } from 'vitest';
import schema from '../migrations/0001_catalog.sql?raw';
import coreASchema from '../migrations/0002_purchase.sql?raw';
import seed from '../sql/seed.sql?raw';
import sample from '../data/books.sample.json';
import { exports } from 'cloudflare:workers';
import { db,migrate,snapshot } from './helpers/catalog';
it('seeds exact reference rows and fails duplicates without overwriting',async()=>{
 await migrate(schema.split('-- statement-break'));
 await migrate(coreASchema.split('-- statement-break'), '0002_purchase.sql');
 const statements=seed.split(';').map(s=>s.trim()).filter(Boolean);
 for(const sql of statements)await db.prepare(sql).run();
 expect((await snapshot()).books).toEqual(sample);
 expect((await snapshot()).categories).toEqual([{id:1,name:'Databases'},{id:2,name:'Artificial Intelligence'},{id:3,name:'Programming'}]);
 const before=await snapshot();
 const found:any[]=[];
 for(let page=1;page<=4;page++){const res=await exports.default.fetch('https://test/api/books?page_size=2&page='+page);expect(res.status).toBe(200);const data:any=await res.json();expect(data.total).toBe(6);found.push(...data.items);}
 expect(found.map(({category_name,...row})=>row)).toEqual(sample);
 for(const [q,ids]of [['SQL',[1]],[' sql ',[1]],['smith',[1]],['normalization',[]]]){const res=await exports.default.fetch('https://test/api/books?q='+encodeURIComponent(q as string));const data:any=await res.json();expect(data.items.map((b:any)=>b.id)).toEqual(ids);}
 expect(await snapshot()).toEqual(before);await expect(db.prepare(statements[0]).run()).rejects.toThrow();expect(await snapshot()).toEqual(before);
 const c:any=await db.prepare("INSERT INTO categories(name) VALUES ('Disposable seed advancement') RETURNING id").first();expect(c.id).toBeGreaterThan(3);
 const b:any=await db.prepare("INSERT INTO books(category_id,isbn,title,author,price_cents,stock) VALUES (?,'9780000000098','Fixture','Verifier',0,0) RETURNING id").bind(c.id).first();expect(b.id).toBeGreaterThan(6);
 await db.prepare('DELETE FROM books WHERE id=?').bind(b.id).run();await db.prepare('DELETE FROM categories WHERE id=?').bind(c.id).run();
});
