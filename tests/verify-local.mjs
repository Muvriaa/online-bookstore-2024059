import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import assert from 'node:assert/strict';
const root=process.cwd(),out=root+'/specs/001-catalog-search/evidence';
const env={...process.env,WRANGLER_LOG_PATH:root+'/.wrangler/logs',WRANGLER_SEND_METRICS:'false'};
export function sql(state,command){const args=['wrangler','d1','execute','bookstore-db','--local','--persist-to',state,'--command',command,'--json'];const r=spawnSync('npx',args,{cwd:root,env,encoding:'utf8'});let data;try{data=JSON.parse(r.stdout);}catch{}return {command:'npx '+args.map(v=>JSON.stringify(v)).join(' '),status:r.status,stdout:r.stdout,stderr:r.stderr,data};}
const snapshot="SELECT * FROM categories ORDER BY id; SELECT * FROM books ORDER BY id; SELECT name,seq FROM sqlite_sequence WHERE name IN ('books','categories') ORDER BY name;";
export function rows(r){assert.equal(r.status,0,r.stderr);return r.data.map(v=>v.results);}
export function runCase(id,state,command,expected='success'){
 const before=sql(state,snapshot),result=sql(state,command),after=sql(state,snapshot);
 let pass=false,error;try{rows(before);rows(after);if(expected==='failure'){assert.notEqual(result.status,0);assert.match(result.stdout+result.stderr,/constraint|immutable/i);assert.deepEqual(rows(after),rows(before));}else assert.equal(result.status,0,result.stderr);pass=true;}catch(e){error=e.message;}
 const record={id,state,expected,before,result,after,pass,error};writeFileSync(out+'/'+id+'.json',JSON.stringify(record,null,2));console.log(id,pass?'PASS':'FAIL');if(!pass)throw new Error(error);return record;
}
if(process.argv[2]==='seed'){
 const state='.wrangler/catalog-validation-20261125';const seed=readFileSync('sql/seed.sql','utf8');const record=runCase('T029-seed',state,seed);const data=rows(record.after);assert.deepEqual(data[1],JSON.parse(readFileSync('data/books.sample.json','utf8')));assert.deepEqual(data[0],[{id:1,name:'Databases'},{id:2,name:'Artificial Intelligence'},{id:3,name:'Programming'}]);console.log('Exact six-book and category comparison PASS');
}
