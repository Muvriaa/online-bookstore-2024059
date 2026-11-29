import {spawn} from 'node:child_process';
import {writeFileSync,createWriteStream,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {sql,rows} from '../../../tests/verify-local.mjs';
const state='.wrangler/catalog-validation-20261125',out='specs/001-catalog-search/evidence/';
const sample=JSON.parse(readFileSync('data/books.sample.json','utf8'));
const snapshot="SELECT * FROM categories ORDER BY id; SELECT * FROM books ORDER BY id; SELECT name,seq FROM sqlite_sequence WHERE name IN ('books','categories') ORDER BY name;";
const responses=[];
async function start(n){
 const args=['wrangler','dev','--local','--ip','127.0.0.1','--port','8787','--persist-to',state];
 const child=spawn(process.execPath,['node_modules/wrangler/bin/wrangler.js',...args.slice(1)],{env:{...process.env,WRANGLER_LOG_PATH:process.cwd()+'/.wrangler/logs',WRANGLER_SEND_METRICS:'false'},stdio:['ignore','pipe','pipe']});
 const log=createWriteStream(out+'http-server-'+n+'.log');child.stdout.pipe(log);child.stderr.pipe(log);
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Server readiness timeout')),30000);child.stdout.on('data',data=>{if(data.toString().includes('Ready on')){clearTimeout(timer);resolve();}});child.on('exit',code=>{clearTimeout(timer);reject(new Error('Server exited '+code));});});
 return child;
}
async function stop(child){await new Promise((resolve,reject)=>{child.once('exit',resolve);child.kill('SIGINT');setTimeout(()=>reject(new Error('Server stop timeout')),15000).unref();});}
async function get(path){const r=await fetch('http://127.0.0.1:8787'+path);const body=await r.json();responses.push({path,status:r.status,body});assert.equal(r.status,200);return body;}
const before=sql(state,snapshot);let child;
try{
 child=await start(1);assert.deepEqual(await get('/api/health'),{status:'ok',service:'online-bookstore',phase:'starter'});
 const books=[];for(let page=1;page<=4;page++){const data=await get('/api/books?page_size=2&page='+page);assert.equal(data.total,6);books.push(...data.items);}
 assert.deepEqual(books.map(({category_name,...b})=>b),sample); for(const b of books)assert.equal(b.category_name,{1:'Databases',2:'Artificial Intelligence',3:'Programming'}[b.category_id]);
 for(const [q,ids]of [['SQL',[1]],[' sql ',[1]],['smith',[1]],['normalization',[]]])assert.deepEqual((await get('/api/books?q='+encodeURIComponent(q))).items.map(b=>b.id),ids);
 assert.deepEqual((await get('/api/books?page=9007199254740991&page_size=100')).items,[]);
 await stop(child);child=null;const afterStop=sql(state,snapshot);assert.deepEqual(rows(afterStop),rows(before));
 child=await start(2);const restarted=await get('/api/books');assert.deepEqual(restarted.items,books);await stop(child);child=null;
 const after=sql(state,snapshot),foreignKey=sql(state,'PRAGMA foreign_key_check;'),integrity=sql(state,'PRAGMA integrity_check;');assert.deepEqual(rows(after),rows(before));assert.deepEqual(rows(foreignKey),[[]]);
 writeFileSync(out+'http-restart-resumed.json',JSON.stringify({command:process.execPath+' node_modules/wrangler/bin/wrangler.js dev --local --ip 127.0.0.1 --port 8787 --persist-to '+state,state,before,afterStop,after,foreignKey,integrity,responses,smokePass:true,restartPersistencePass:true,integrityPass:integrity.status===0,overallPass:false},null,2));console.log('HTTP six exact books, search, loopback restart and full snapshots PASS; integrity result recorded separately, not passed');
}finally{if(child)await stop(child);}
