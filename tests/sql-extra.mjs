import {runCase} from './verify-local.mjs';
import {writeFileSync} from 'node:fs';
const state='.wrangler/catalog-sql-20261125',out='specs/001-catalog-search/evidence/';
const cases=[];
for(const field of ['name','title','author','description','isbn']){
 const table=field==='name'?'categories':'books',id=field==='name'?4:1;
 cases.push(['blob-'+field,'UPDATE '+table+' SET '+field+"=X'4142' WHERE id="+id]);
}
for(const field of ['title','author','description'])cases.push(['nul-after-max-'+field,'UPDATE books SET '+field+"='"+'x'.repeat(field==='description'?2000:200)+"'||char(0)||'hidden' WHERE id=1"]);
writeFileSync(out+'sql-extra-inventory.json',JSON.stringify(cases,null,2));
if(process.argv[2]==='run')for(const [id,sql]of cases)runCase('N-extra-'+id,state,sql,'failure');

if(process.argv[2]==='positive'){
 runCase('P-affinity',state,"INSERT INTO books(category_id,isbn,title,author,price_cents,stock) VALUES (1,'9780000000079','Affinity fixture','Verifier','0',1.0); SELECT id,isbn,typeof(price_cents) AS price_type,typeof(stock) AS stock_type,description FROM books WHERE isbn='9780000000079';");
}
