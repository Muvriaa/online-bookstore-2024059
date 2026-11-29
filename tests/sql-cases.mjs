import {runCase,rows,sql} from './verify-local.mjs';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const state='.wrangler/catalog-sql-20261125',extreme='.wrangler/catalog-extreme-20261125',out='specs/001-catalog-search/evidence/';
const q=s=>"'"+s.replaceAll("'","''")+"'";
const base={category_id:'1',isbn:q('9780000000090'),title:q('Fixture'),author:q('Verifier'),description:q(''),price_cents:'0',stock:'0'};
const insert=(obj)=>'INSERT INTO books ('+Object.keys(obj).join(',')+') VALUES ('+Object.values(obj).join(',')+');';
const negatives=[['category-pk',"INSERT INTO categories(id,name) VALUES (1,'Duplicate')"],['book-pk',insert({...base,id:'1'})],['unused-trigger','UPDATE categories SET id=101 WHERE id=4'],['book-trigger','UPDATE books SET id=101 WHERE id=1'],['referenced-trigger','UPDATE categories SET id=101 WHERE id=1'],['referenced-delete','DELETE FROM categories WHERE id=1'],['multi-fk',"UPDATE books SET title='Must not persist',category_id=999999 WHERE id=1"],['multi-unique',"UPDATE books SET title='Must not persist',isbn='9780000000012' WHERE id=1"]];
for(const [field,values] of Object.entries({category_id:['NULL','0','-1','1.5','9007199254740992','999999'],isbn:['NULL',q('123'),q('１２３４５６７８９０１２３'),q('9780000000011'),"'123456789012'||char(0)"],title:['NULL',q(''),q(' x'),q('x'.repeat(201)),"'x'||char(0)"],author:['NULL',q(''),q('x '),q('x'.repeat(201)),"'x'||char(0)"],description:['NULL',q('x'.repeat(2001)),"'x'||char(0)"],price_cents:['NULL','-1','2147483648','1.5',q('bad')],stock:['NULL','-1','2147483648','1.5',q('bad')]})) values.forEach((value,i)=>{
 negatives.push([field+'-insert-'+i,insert({...base,[field]:value})]);
 // ISBN duplicate update targets seed book 2 so seed ISBN 1 actually conflicts.
 negatives.push([field+'-update-'+i,'UPDATE books SET '+field+'='+value+' WHERE id='+(field==='isbn'&&i===3?2:1)]);
});
for(const [i,value]of ['NULL',q(''),q(' x'),q('x'.repeat(101)),"'x'||char(0)"].entries())for(const mode of ['insert','update'])negatives.push(['name-'+mode+'-'+i,mode==='insert'?'INSERT INTO categories(name) VALUES ('+value+')':'UPDATE categories SET name='+value+' WHERE id=4']);
for(const [i,id]of ['0','-1','9007199254740992'].entries()){negatives.push(['category-id-'+i,'INSERT INTO categories(id,name) VALUES ('+id+",'Invalid')"]);negatives.push(['book-id-'+i,insert({...base,id})]);}
const positive=[['category-min',"INSERT INTO categories(name) VALUES ('x')"],['category-null',"INSERT INTO categories(id,name) VALUES (NULL,'x')"],['category-max',"INSERT INTO categories(name) VALUES ("+q('😀'.repeat(100))+')'],['book-min',insert(Object.fromEntries(Object.entries({...base,isbn:q('9780000000084'),title:q('x'),author:q('x')}).filter(([key])=>key!=='description')))],['book-null',insert({...base,id:'NULL',isbn:q('9780000000085'),title:q('x'),author:q('x')})],['book-max',insert({...base,isbn:q('9780000000086'),title:q('😀'.repeat(200)),author:q('é'.repeat(100)),description:q('x'.repeat(2000)),price_cents:'2147483647',stock:'2147483647'})]];
const inventory={state,extreme,negatives,positive};
writeFileSync(out+'sql-inventory.json',JSON.stringify(inventory,null,2));
if(process.argv[2]==='inventory'){console.log(negatives.length+' negative cases; '+positive.length+' positive boundaries');process.exit(0);}
function init(path,seed){assert(!existsSync(path),'State already exists: '+path);const r=spawnSync('npx',['wrangler','d1','migrations','apply','bookstore-db','--local','--persist-to',path],{encoding:'utf8',env:{...process.env,WRANGLER_LOG_PATH:process.cwd()+'/.wrangler/logs',WRANGLER_SEND_METRICS:'false'}});writeFileSync(out+(seed?'migration-sql':'migration-extreme')+'.json',JSON.stringify({status:r.status,stdout:r.stdout,stderr:r.stderr},null,2));assert.equal(r.status,0);if(seed)runCase('SQL-setup-seed',path,readFileSync('sql/seed.sql','utf8'));}
if(process.argv[2]==='negative'){
 init(state,true);runCase('SQL-unused-setup',state,"INSERT INTO categories(name) VALUES ('Unused trigger fixture'); SELECT c.*, (SELECT count(*) FROM books b WHERE b.category_id=c.id) AS references_count FROM categories c WHERE id=4; SELECT * FROM categories WHERE id=101;");
 runCase('SQL-runtime',state,"PRAGMA foreign_keys; PRAGMA foreign_key_list(books); PRAGMA table_info(categories); PRAGMA table_info(books); PRAGMA index_list(books); SELECT type,name,sql FROM sqlite_schema WHERE tbl_name IN ('books','categories') ORDER BY type,name; SELECT lower('SQL'),lower('Ä'),length('😀'),length('é'),length('a'||char(0)||'b'),instr('a'||char(0)||'b',char(0));");
 for(const [id,command]of negatives)runCase('N-'+id,state,command,'failure');
}
if(process.argv[2]==='positive'){
 for(const [id,command]of positive)runCase('P-'+id,state,command);
 runCase('P-lengths',state,'SELECT id,length(name) FROM categories ORDER BY id; SELECT id,isbn,length(title),length(author),length(description),price_cents,stock FROM books ORDER BY id');
 for(const table of ['books','categories']){
 const command=table==='books'?insert({...base,isbn:q('9780000000099')}):"INSERT INTO categories(name) VALUES ('Nonreuse fixture')";
 const first=runCase('P-'+table+'-nonreuse-create',state,command);const index=table==='books'?1:0;const id=rows(first.after)[index].at(-1).id;
 runCase('P-'+table+'-nonreuse-delete',state,'DELETE FROM '+table+' WHERE id='+id);
 const next=runCase('P-'+table+'-nonreuse-recreate',state,command);assert(rows(next.after)[index].at(-1).id>id);
 }
 init(extreme,false);
 for(const id of ['1','9007199254740991']){
 runCase('P-extreme-category-'+id,extreme,"INSERT INTO categories(id,name) VALUES ("+id+",'Safe identity')");
 runCase('P-extreme-book-'+id,extreme,insert({...base,id,category_id:id,isbn:q(id==='1'?'9780000000087':'9780000000088')}));
 }
 runCase('P-extreme-exact',extreme,'SELECT CAST(id AS TEXT) AS exact_id,name FROM categories ORDER BY id; SELECT CAST(id AS TEXT) AS exact_id,CAST(category_id AS TEXT) AS exact_category_id,isbn FROM books ORDER BY id');
 runCase('SQL-integrity',state,'PRAGMA foreign_key_check; PRAGMA integrity_check');
}
