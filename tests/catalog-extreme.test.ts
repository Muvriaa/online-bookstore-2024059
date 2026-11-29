import { expect,it } from 'vitest';
import schema from '../migrations/0001_catalog.sql?raw';
import { db,migrate,snapshot } from './helpers/catalog';
// This test file gets its own plugin runtime. Never mix extreme sequences with
// ordinary generated-ID fixtures, never reset sequences or explicitly reuse IDs.
it('stores exact minimum and maximum safe entity and foreign-key IDs',async()=>{
 await migrate(schema.split('-- statement-break'));
 for(const id of [1,9007199254740991]){
 await db.prepare('INSERT INTO categories(id,name) VALUES (?,?)').bind(id,'Safe identity').run();
 await db.prepare('INSERT INTO books(id,category_id,isbn,title,author,price_cents,stock) VALUES (?,?,?,?,?,?,?)').bind(id,id,id===1?'9780000000087':'9780000000088','Safe identity','Verifier',0,0).run();
 }
 expect((await db.prepare('SELECT CAST(id AS TEXT) AS id FROM categories ORDER BY id').all()).results).toEqual([{id:'1'},{id:'9007199254740991'}]);
 expect((await db.prepare('SELECT CAST(id AS TEXT) AS id,CAST(category_id AS TEXT) AS category_id FROM books ORDER BY id').all()).results).toEqual([{id:'1',category_id:'1'},{id:'9007199254740991',category_id:'9007199254740991'}]);
 const before=await snapshot();await expect(db.prepare("INSERT INTO categories(name) VALUES ('Overflow generation')").run()).rejects.toThrow();expect(await snapshot()).toEqual(before);
});
