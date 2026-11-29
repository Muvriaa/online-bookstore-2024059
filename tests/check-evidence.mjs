import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const dir='specs/001-catalog-search/evidence/';
const read=id=>JSON.parse(readFileSync(dir+id+'.json','utf8'));
const rows=r=>r.data.map(x=>x.results);
const result=[];
for(const file of readdirSync(dir).filter(f=>/^(N-|P-|SQL-|T029-).*\.json$/.test(f))){
 const e=read(file.slice(0,-5));assert(e.pass,file);assert.equal(e.before.status,0);assert.equal(e.after.status,0);
 if(e.expected==='failure'){assert.notEqual(e.result.status,0);assert.deepEqual(rows(e.before),rows(e.after));}
 result.push({case:e.id,status:e.result.status,pass:true});
}
const runtime=rows(read('SQL-runtime').result);assert.equal(runtime[0][0].foreign_keys,1);assert.equal(runtime[1][0].on_delete,'RESTRICT');assert.equal(runtime[1][0].on_update,'RESTRICT');assert.deepEqual(Object.values(runtime[6][0]),['sql','Ä',1,2,1,2]);
const unused=rows(read('SQL-unused-setup').result);assert.equal(unused[1][0].references_count,0);assert.deepEqual(unused[2],[]);assert.match(read('N-unused-trigger').result.stdout,/immutable category identity/);
for(const [id,table,column,expected]of [['category-min',0,'name','x'],['category-null',0,'name','x'],['category-max',0,'name','😀'.repeat(100)],['book-min',1,'title','x'],['book-null',1,'title','x'],['book-max',1,'title','😀'.repeat(200)]]){
 const e=read('P-'+id),before=rows(e.before),after=rows(e.after);assert.deepEqual(after[1-table],before[1-table]);assert.deepEqual(after[table].slice(0,-1),before[table]);const row=after[table].at(-1);assert.equal(row[column],expected);assert(row.id>0);if(table===1){assert.equal(row.author,id==='book-max'?'é'.repeat(100):'x');assert.equal(row.description,id==='book-max'?'x'.repeat(2000):'');assert.equal(row.stock,id==='book-max'?2147483647:0);assert.equal(row.price_cents,row.stock);}if(table===1){assert.equal(row.category_id,1);assert.equal(row.isbn,id==='book-min'?'9780000000084':id==='book-null'?'9780000000085':'9780000000086');}assert.equal(after[2].find(s=>s.name===(table===1?'categories':'books')).seq,before[2].find(s=>s.name===(table===1?'categories':'books')).seq);const seq=after[2].find(s=>s.name===(table===1?'books':'categories'));assert.equal(seq.seq,row.id);
}
const extreme=rows(read('P-extreme-exact').result);assert.equal(extreme[0][1].exact_id,'9007199254740991');assert.equal(extreme[1][1].exact_id,'9007199254740991');assert.equal(extreme[1][1].exact_category_id,'9007199254740991');
writeFileSync(dir+'evidence-validation.json',JSON.stringify({pass:true,cases:result.length,result},null,2));console.log(result.length+' case records verified; runtime, exact positive values, unchanged rows, sequences and extreme precision PASS');
