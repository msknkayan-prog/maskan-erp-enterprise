import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=(name)=>readFileSync(new URL('../app/'+name,import.meta.url),'utf8');
const review=app('client-contract-import-review.tsx'),ledger=app('client-finance.tsx'),files=app('contract-appendix-cell.tsx'),fileActions=app('contract-attachment-actions.tsx'),css=app('globals.css');
test('both contract registers use horizontal tables and two synchronized scrollbars',()=>{
 for(const ui of [review,ledger]){
  assert.match(ui,/cf-table cf-contract-dense cf-contract-horizontal/);
  assert.match(ui,/cf-contract-inline cf-contract-row-actions/);
  assert.match(ui,/cf-contract-summary-row/);
 }
 assert.equal((review.match(/tableRef\.current\.scrollLeft=-\(scrollMax-Number\(e.target.value\)\)/g)||[]).length,2);
 assert.equal((ledger.match(/ledgerRef\.current\.scrollLeft=-\(ledgerMax-Number\(e.target.value\)\)/g)||[]).length,2);
 assert.match(css,/\.cf-contract-horizontal > table \{[\s\S]{0,180}width:max-content!important/);
 assert.match(css,/\.cf-contract-horizontal > table > :is\(thead,tbody\) > tr > :is\(th,td\) \{[\s\S]{0,180}white-space:nowrap!important/);
 assert.match(css,/\.cf-contract-inline \{[\s\S]{0,180}flex-flow:row nowrap!important/);
});
test('status, all 46 original source columns and attachment actions remain visible horizontally',()=>{
 assert.match(review,/cf-contract-inline cf-contract-row-status/);
 assert.match(review,/contractImportColumns\.map\(name=><th key=\{name\}>\{name\}<\/th>\)/);
 assert.match(review,/contractImportColumns\.map\(\(name,i\)=><td key=\{name\}>\{fmt\(row\.source_values\?\.\[name\],i\)\}<\/td>\)/);
 assert.match(files,/cf-contract-inline cf-contract-attachments/);
 assert.match(files,/cf-contract-inline cf-contract-file-links/);
 assert.match(files,/aria-expanded=\{filesOpen\}/);
 assert.match(files,/uploadContractAttachment\(file,params\)/);
 assert.match(files,/<ContractAttachmentActions/);
 assert.match(fileActions,/new URLSearchParams\(\{\[review\?'import_download':'download'\]:document.id\}\)/);
 assert.match(fileActions,/downloadContractAttachment\(params\(\)\)/);
});
