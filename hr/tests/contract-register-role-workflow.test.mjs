import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Buffer} from 'node:buffer';
import {paymentForecast,planContractCollection,siteEntitlement} from '../lib/contract-payment-forecast.mjs';
import * as review from '../lib/client-contract-import-review.mjs';
import * as units from '../lib/contract-unit-types.mjs';
import {unifiedContractRows,groupUnifiedContracts,prioritizeAttachedContractGroups,visibleContractGroups} from '../lib/unified-contract-register.mjs';
import {filterImportedContractGroups} from '../lib/contract-search.mjs';
import {readContractAttachment,downloadContractAttachment,deleteContractAttachment,CONTRACT_ATTACHMENT_PART} from '../lib/contract-attachment-upload.mjs';

const src=readFileSync(new URL('../backend/client-finance.ts',import.meta.url),'utf8');
const bindings={...review,...units,Buffer,planContractCollection};
const build=new Function('env','identity',...Object.keys(bindings),src.replace(/^import\b[^;\n]*;\r?\n/gm,'').replace(/^export /gm,'')+'\nreturn {GET,POST};');
// Fixtures mirror the all-company, all-project and finance edit/view scope of the two roles;
// no production credentials, financial records, or mutations are used.
const actors=[
 {role:'admin',companies:'*',projects:'*',is_active:true,permissions:'{}',email:'admin@example.invalid'},
 {role:'finance',companies:'*',projects:'*',is_active:true,permissions:JSON.stringify({'client_finance:view':true,'client_finance:edit':true,'client_finance:approve':true}),email:'finance@example.invalid'}
];
function fixture(actor){
 const contracts=Array.from({length:96},(_,i)=>({id:'c'+i,company:i%2?'B':'A',contract_no:'CTR-'+i,customer:'عميل',project_name:'مشروع '+i,project_manager:'مدير',project_record_id:'p'+i,contract_status:i===95?'archived':'active',contract_type:'أعمال عظم',signed_date:'2025-01-01',start_date:'2025-01-01',end_date:'2026-12-31',base_ex_vat:100000,vat_rate:.15,retention_percent:0,opening_received:0,unit_type:'فيلا',notes:''}));
 // A second contract in the same company supplies a normalized duplicate-number check.
 const imports=Array.from({length:206},(_,i)=>{const approved=i<95,alias=i>=204,company=i%2?'B':'A';return {id:'r'+i,source_row:i+2,source_file_id:'fixture',source_version:1,company,project_name:'مشروع '+i,project_record_ids:['p'+i],customer:'عميل',source_contract_no:'CTR-'+i,review_status:approved?'approved':'pending',approved_contract_id:approved?'c'+i:null,alias_of_row:alias?102+(i-204):null,source_values:{'رقم العقد':'CTR-'+i},review_data:{},review_revision:0,review_reasons:[]};});
 const bytes=new Uint8Array(CONTRACT_ATTACHMENT_PART+13);bytes.set(Buffer.from('%PDF-1.7'));bytes[bytes.length-1]=93;
 const doc={id:'doc-ledger',contract_id:'c0',name:'contract.pdf',mime:'application/pdf',size:bytes.length,blob_key:'same',document_type:'contract'};
 const imp={id:'doc-review',review_id:'r100',name:'review.pdf',mime:'application/pdf',size:bytes.length,blob_key:'same',document_type:'contract'};
 const events=[],audit=[],writes=[],installments=[],claims=[],receipts=[];
 const db={transaction:async fn=>fn(),prepare(sql){return {sql,bind(...args){return {
 readFirst:async()=>first(sql,args),first:async()=>first(sql,args),
 all:async()=>({results:all(sql,args)}),
 run:async()=>{writes.push({sql,args});if(sql.startsWith('UPDATE client_contracts SET project_progress_percent=')){const c=contracts.find(c=>c.id===args[1]);assert.ok(c);c.project_progress_percent=args[0];}
 else if(sql.startsWith('UPDATE client_contracts SET actual_project_cost=')){const c=contracts.find(c=>c.id===args[1]);assert.ok(c);c.actual_project_cost=args[0];}
 else if(sql.startsWith('UPDATE client_contracts SET')){const c=contracts.find(c=>c.id===args.at(-1));assert.ok(c);c.notes=args[18];c.contract_no=args[1];c.base_ex_vat=args[9];c.vat_rate=args[10];c.retention_percent=args[17];c.opening_received=args[26];c.opening_received_date=args[27];}
 else if(sql.startsWith('UPDATE client_installments SET site_due_confirmed_at=?')){const i=installments.find(i=>i.id===args[4]&&i.contract_id===args[5]);assert.ok(i);Object.assign(i,{site_due_confirmed_at:args[0],site_due_confirmed_by:args[1],site_due_confirmed_name:args[2],site_due_date:args[3],progress_percent:100});}
 else if(sql.startsWith('UPDATE client_installments SET site_due_confirmed_at=NULL')){const i=installments.find(i=>i.id===args[3]&&i.contract_id===args[4]);assert.ok(i);Object.assign(i,{site_due_confirmed_at:null,site_due_confirmed_by:null,site_due_confirmed_name:null,site_due_date:null,site_due_revoked_at:args[0],site_due_revoked_by:args[1],site_due_revoked_reason:args[2]});}
 else if(sql.startsWith('UPDATE client_installments SET amount_ex_vat=')){const i=installments.find(i=>i.id===args[2]&&i.contract_id===args[3]);assert.ok(i);i.amount_ex_vat=args[0];i.percentage_basis=args[1];}
 else if(sql.startsWith('UPDATE client_documents SET deleted_at=')){assert.equal(args[1],doc.id);assert.equal(args[2],doc.contract_id);doc.deleted_at='2026-12-28';doc.deleted_by=args[0];}
 else if(sql.startsWith('UPDATE client_contract_import_documents SET deleted_at=')){assert.equal(args[1],imp.id);imp.deleted_at='2026-12-28';imp.deleted_by=args[0];}
 else if(sql.startsWith('INSERT INTO client_receipts')){const [id,contract_id,claim_id,paid_at,amount_inc_vat,method,reference,created_by,request_key,installment_id,collection_batch_id]=args;receipts.push({id,contract_id,claim_id,paid_at,amount_inc_vat,method,reference,created_by,request_key,installment_id,collection_batch_id});}
 else if(sql.startsWith('INSERT INTO audit'))audit.push(args);
 else throw Error('unexpected write '+sql);return {changes:1};}
 }},read:async()=>{if(sql.includes('client_contract_import_review'))return {results:imports.map(r=>({...r,import_documents:r.id===imp.review_id&&!imp.deleted_at?[imp]:[]}))};throw Error(sql)},
 first:async()=>first(sql,[]) }},
 readBatch:async stmts=>stmts.map(s=>({results:s.sql.includes('FROM client_contracts')?contracts:s.sql.includes('FROM client_installments ORDER BY')?installments:(s.sql.includes('FROM client_claims ORDER BY')||s.sql.includes('FROM client_claims cl'))?claims:s.sql.includes('FROM client_receipts ORDER BY')?receipts:s.sql.includes('FROM client_documents d')?[doc]:[]}))};
 function first(sql,a){events.push({sql,a});
  if(sql.startsWith('SELECT auto_generate_client_claims'))return {ok:true};
  if(sql.startsWith('SELECT * FROM client_installments WHERE id='))return installments.find(i=>i.id===a[0]&&i.contract_id===a[1])||null;
  if(sql.startsWith('SELECT * FROM client_contracts WHERE id='))return contracts.find(c=>c.id===a[0])?{...contracts.find(c=>c.id===a[0])}:null;
  if(sql.startsWith('SELECT * FROM client_contract_import_documents'))return a[0]===imp.id&&!imp.deleted_at&&(!a[1]||a[1]===imp.review_id)?imp:null;
  if(sql.startsWith('SELECT * FROM client_documents WHERE id='))return a[0]===doc.id&&!doc.deleted_at&&(!a[1]||a[1]===doc.contract_id)?doc:null;
  if(sql.startsWith('SELECT id FROM client_ai_imports WHERE document_id='))return doc.protected?{id:'approved-ai'}:null;
  if(sql.startsWith('SELECT * FROM client_contract_import_review WHERE id='))return imports.find(r=>r.id===a[0]);
  if(sql.startsWith('SELECT substring(bytes'))return {bytes:bytes.slice(a[0]-1,a[0]-1+a[1])};
  if(sql.startsWith('SELECT count(*) AS count FROM client_installments'))return {count:installments.filter(i=>i.contract_id===a[0]).length};
  if(sql.startsWith('SELECT count(*) AS count FROM client_receipts'))return {count:receipts.filter(i=>i.contract_id===a[0]).length};
  if(sql.startsWith('SELECT id,company,data FROM records'))return {id:a[0],company:'A',data:JSON.stringify({name:'مشروع 0'})};
  if(sql.startsWith('SELECT id FROM client_receipts WHERE contract_id=? AND request_key=?'))return receipts.find(i=>i.contract_id===a[0]&&i.request_key===a[1])||null;
  if(sql.startsWith('SELECT id FROM client_claims'))return claims.find(i=>i.contract_id===a[0])||null;
  if(sql.startsWith('SELECT id FROM client_installments'))return installments.find(i=>i.contract_id===a[0]&&(i.pm_approved_at||i.opening_credit_confirmed_at))||null;
  throw Error('unexpected first '+sql);
 }
 function all(sql,a){if(sql.startsWith('SELECT kind,amount_ex_vat,approved_at'))return [];
  if(sql.startsWith('SELECT amount_inc_vat FROM client_receipts WHERE contract_id=? AND claim_id=?'))return receipts.filter(i=>i.contract_id===a[0]&&i.claim_id===a[1]);
  if(sql.startsWith('SELECT * FROM client_receipts WHERE contract_id='))return receipts.filter(i=>i.contract_id===a[0]);
  if(sql.startsWith('SELECT * FROM client_claims WHERE contract_id='))return claims.filter(i=>i.contract_id===a[0]);
  if(sql.startsWith('SELECT *,client_installment_contractual_gross(id) AS contractual_gross FROM client_installments'))return installments.filter(i=>i.contract_id===a[0]&&i.status==='scheduled');
  if(sql.startsWith('SELECT paid_at,amount_inc_vat'))return receipts.filter(i=>i.contract_id===a[0]);
  if(sql.startsWith('SELECT i.id,i.amount_ex_vat,i.payment_percent'))return installments.filter(i=>i.contract_id===a[0]&&i.status!=='cancelled').map(i=>({...i}));
  if(sql.startsWith('SELECT id,contract_no,project_record_id FROM client_contracts'))return contracts.filter(c=>c.company===a[0]&&c.id!==a[1]);
  throw Error('unexpected all '+sql);}
 const {GET,POST}=build({DB:db},async()=>actor,...Object.values(bindings));
 const fetcher=(url,opts={})=>GET(new Request(new URL(url,'https://example.invalid'),opts));
 const post=body=>POST(new Request('https://example.invalid/api/client-finance',{method:'POST',body:JSON.stringify(body)}));
 return {contracts,imports,bytes,doc,imp,audit,writes,installments,claims,receipts,fetcher,post};
}
for(const actor of actors){
 test(actor.role+' can read the entire unified ledger without counting approved source rows twice',async()=>{
  const f=fixture(actor);
  const imported=await f.fetcher('/api/client-finance?import_review=1'),ledger=await f.fetcher('/api/client-finance?exclude_import_review=1');
  assert.equal(imported.status,200);assert.equal(ledger.status,200);
  const {contract_import_review}=await imported.json(),data=await ledger.json();
  const rows=unifiedContractRows(contract_import_review,data.contracts,data.documents);
  const active=rows.filter(r=>r.review_status!=='archived');assert.equal(active.length,204);
  assert.equal(new Set(active.map(r=>r.id)).size,204);
  assert.equal(active.filter(r=>r._financial).length,95);assert.equal(active.filter(r=>r.review_status==='pending').length,109);
  assert.equal(f.writes.length,0);
 });
 test(actor.role+' can open and download both types of contract attachment, including multiple chunks',async t=>{
  const f=fixture(actor);for(const params of [new URLSearchParams({download:f.doc.id}),new URLSearchParams({import_download:f.imp.id})]){
   const {blob,meta}=await readContractAttachment(params,f.fetcher);assert.equal(meta.mime,'application/pdf');assert.equal(blob.size,f.bytes.length);assert.deepEqual(new Uint8Array(await blob.arrayBuffer()),f.bytes);
   let clicked=false,downloadName;const prev=Object.getOwnPropertyDescriptor(globalThis,'document');
   Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement(){return {click(){clicked=true;downloadName=this.download},remove(){}}},body:{append(){}}}});
   try{t.mock.method(globalThis,'setTimeout',(fn)=>{fn();return 0});await downloadContractAttachment(params,f.fetcher);assert.equal(clicked,true);assert.equal(downloadName,meta.name)}
   finally{t.mock.restoreAll();if(prev)Object.defineProperty(globalThis,'document',prev);else delete globalThis.document;}
  }
  assert.equal(f.writes.length,0);
 });
 test(actor.role+' can delete only an unprotected attachment while preserving the contract and preventing stale import downloads',async()=>{
  const f=fixture(actor);f.imp.financial_document_id=f.doc.id;
  const alias='/api/client-finance?import_download='+f.imp.id+'&download_info=1';
  assert.equal((await f.fetcher(alias)).status,200);
  const unchanged=JSON.stringify(f.contracts);
  f.doc.protected=true;
  const blocked=await f.post({action:'delete_document',contract_id:'c0',document_id:f.doc.id});
  assert.equal(blocked.status,400);assert.match((await blocked.json()).error,/اعتمدت منه دفعات/);assert.equal(f.writes.length,0);
  f.doc.protected=false;
  const wrong=await f.post({action:'delete_document',contract_id:'c1',document_id:f.doc.id});
  assert.equal(wrong.status,400);assert.equal(f.writes.length,0);
  const ok=await f.post({action:'delete_document',contract_id:'c0',document_id:f.doc.id});
  assert.equal(ok.status,200,(await ok.clone().json()).error);assert.equal(f.doc.deleted_by,actor.email);assert.equal(JSON.stringify(f.contracts),unchanged);
  assert.equal(f.writes.length,2);assert.ok(f.audit.some(args=>args.includes('client_contract_document_removed')));
  assert.equal((await f.fetcher('/api/client-finance?download='+f.doc.id+'&download_info=1')).status,400);
  assert.equal((await f.fetcher(alias)).status,400);
 });
 test(actor.role+' can delete an individual file from either unified register column using the correct scoped API',async()=>{
  const f=fixture(actor),post=(url,init)=>{assert.equal(url,'/api/client-finance');assert.equal(init.method,'POST');return f.post(JSON.parse(init.body))};
  const before=JSON.stringify([f.contracts,f.imports]);
  // A file may only be deleted by its own contract or review row.
  await assert.rejects(()=>deleteContractAttachment({targetId:'r101',documentId:f.imp.id,review:true},post),/المرفق غير متاح للحذف/);
  assert.equal(f.writes.length,0);
  f.imp.financial_document_id=f.doc.id;
  await assert.rejects(()=>deleteContractAttachment({targetId:'r100',documentId:f.imp.id,review:true},post),/المرفق غير متاح للحذف/);
  delete f.imp.financial_document_id;
  assert.equal((await deleteContractAttachment({targetId:'r100',documentId:f.imp.id,review:true},post)).ok,true);
  assert.equal(f.imp.deleted_by,actor.email);assert.equal((await f.fetcher('/api/client-finance?import_download='+f.imp.id+'&download_info=1')).status,400);
  assert.equal((await deleteContractAttachment({targetId:'c0',documentId:f.doc.id},post)).ok,true);
  assert.equal(f.doc.deleted_by,actor.email);assert.equal(JSON.stringify([f.contracts,f.imports]),before);
  assert.equal(f.writes.length,4);
 });
 test(actor.role+' can correct all financial contract inputs before approval and reprice existing percentage rows without duplicates',async()=>{
  const f=fixture(actor),c=f.contracts[0];c.opening_received=20000;c.opening_received_date='2026-12-27';
  f.installments.push(...[33.33,33.33,33.34].map((p,i)=>({id:'i'+i,contract_id:c.id,amount_ex_vat:100000*p/100,percentage_basis:100000,payment_percent:p,status:'scheduled',item_total:0})));
  const input={action:'update_contract',contract_id:c.id,base_ex_vat:110000.01,vat_rate:10,retention_percent:2,opening_received:21000,opening_received_date:'2026-12-26'};
  const missing=await f.post(input);assert.equal(missing.status,400);assert.match((await missing.json()).error,/أكد سبب/);assert.equal(f.writes.length,0);
  const confirmed={...input,financial_confirmed:true,financial_change_reason:'تصحيح قيمة العقد الموقعة'};
  const ok=await f.post(confirmed);assert.equal(ok.status,200,(await ok.clone().json()).error);assert.equal((await ok.json()).repriced_installments,3);
  assert.equal(c.base_ex_vat,110000.01);assert.equal(c.vat_rate,.1);assert.equal(c.retention_percent,2);assert.equal(c.opening_received,21000);assert.equal(c.opening_received_date,'2026-12-26');
  assert.equal(f.installments.length,3);assert.equal(Math.round(f.installments.reduce((z,i)=>z+i.amount_ex_vat,0)*100),11000001);assert.ok(f.installments.every(i=>i.percentage_basis===110000.01));
  assert.deepEqual(f.installments.map(i=>i.payment_percent),[33.33,33.33,33.34]);assert.equal(f.claims.length,0);assert.equal(f.receipts.length,0);
  assert.equal(f.writes.filter(w=>w.sql.startsWith('UPDATE client_installments SET amount_ex_vat')).length,3);
  const audit=JSON.parse(f.audit.at(-1).at(-1));assert.equal(audit.previous_base,100000);assert.equal(audit.base_ex_vat,110000.01);assert.equal(audit.schedule_changes.length,3);
  const count=f.writes.length;f.installments[0].pm_approved_at='2026-12-28';
  const denied=await f.post({...confirmed,base_ex_vat:120000});assert.equal(denied.status,400);assert.match((await denied.json()).error,/مطالبات أو تحصيلات أو دفعات معتمدة/);assert.equal(f.writes.length,count);
 });
 test(actor.role+' can record confirmed excess opening as a reviewable credit but cannot silently create one',async()=>{
  const f=fixture(actor),c=f.contracts[0];c.opening_received=100000;c.opening_received_date='2026-12-27';
  const correction={action:'update_contract',contract_id:c.id,base_ex_vat:80000,financial_confirmed:true,financial_change_reason:'تصحيح قيمة العقد'};
  const denied=await f.post(correction);assert.equal(denied.status,400);assert.match((await denied.json()).error,/الرصيد الافتتاحي يتجاوز قيمة العقد/);assert.equal(f.writes.length,0);
  const ok=await f.post({...correction,overpayment_confirmed:true});assert.equal(ok.status,200,(await ok.clone().json()).error);
  assert.equal(c.opening_received,100000);assert.equal(c.base_ex_vat,80000);assert.equal(JSON.parse(f.audit.at(-1).at(-1)).overpayment_confirmed,true);
 });
 test(actor.role+' edits the same financial contract and rejects duplicate normalized contract numbers',async()=>{
  const f=fixture(actor);const ok=await f.post({action:'update_contract',contract_id:'c0',notes:'ملاحظة اختبار'});
  assert.equal(ok.status,200,(await ok.clone().json()).error);assert.equal(f.contracts[0].notes,'ملاحظة اختبار');assert.equal(f.contracts.length,96);
  assert.ok(f.writes.some(x=>x.sql.startsWith('UPDATE client_contracts SET')));assert.ok(!f.writes.some(x=>x.sql.startsWith('INSERT INTO client_contracts')));
  const count=f.writes.length;
  const bad=await f.post({action:'update_contract',contract_id:'c0',contract_no:'ctr ٢',identity_confirmed:true,identity_change_reason:'test'});
  assert.equal(bad.status,400);assert.match((await bad.json()).error,/رقم العقد مستخدم/);assert.equal(f.writes.length,count);assert.equal(f.contracts[0].contract_no,'CTR-0');
 });
}
test('compact workspace retains both role actions, status filters, attachment preview and reversible expansion',()=>{
 const ui=readFileSync(new URL('../app/client-finance.tsx',import.meta.url),'utf8');
 const register=readFileSync(new URL('../app/client-contract-import-review.tsx',import.meta.url),'utf8');
 const attachment=readFileSync(new URL('../app/contract-attachment-actions.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');
 assert.ok(ui.includes('cf-compact-topbar'));assert.ok(ui.includes('ledgerEditable={canEdit}'));
 for(const term of ['cf-register-expanded','توسيع الجدول','إنهاء التوسيع','فلاتر إضافية','اعتماد جماعي','عرض الكل','ledgerActions(financial)'])assert.ok(register.includes(term),term);
 for(const term of ["run('view')","run('download')",'readContractAttachment(params())','downloadContractAttachment(params())','<iframe'])assert.ok(attachment.includes(term),term);
 assert.ok(attachment.includes("typeof onDelete==='function'"));assert.ok(attachment.includes("onClick={()=>onDelete(document)}"));assert.ok(ui.includes("onDelete={canEdit&&current.contract_status!=='archived'?deleteAttachedContract:null}"));assert.ok(register.includes("onDelete={permission.edit?file=>removeDoc(file.id):null}"));
 assert.match(css,/\.cf-register-expanded \.cf-import-pinned\{flex:1 1 auto;max-height:none!important/);
});

test('both unified register attachment columns expose local and scoped deletion without opening the edit modal',()=>{
 const cell=readFileSync(new URL('../app/contract-appendix-cell.tsx',import.meta.url),'utf8');
 const rows=readFileSync(new URL('../app/client-contract-import-review.tsx',import.meta.url),'utf8');
 assert.match(cell,/onDelete=\{editable\?remove:null\}/);
 assert.match(cell,/deleteContractAttachment\(\{targetId,documentId:doc.id,review\}\)/);
 assert.match(cell,/filesOpen&&createPortal/);
 assert.match(cell,/aria-haspopup="dialog" aria-expanded=\{filesOpen\}/);
 assert.doesNotMatch(cell,/files.length===1\|\|filesOpen/);
 assert.match(cell,/files.length\?<div className="cf-contract-inline cf-contract-file-links"/);
 assert.match(cell,/window.confirm/);
 assert.match(cell,/setRemoved\(prev=>\[\.\.\.prev,doc.id\]\)/);
 assert.equal((rows.match(/onDeleteReload=\{financial\?onAttachmentRefresh:onReload\}/g)||[]).length,2);
 assert.match(rows,/financial\?ledgerEditable&&!archived:permission.edit&&pending/);
});

test('contract review enables all editable data inputs and provides reason and explicit financial confirmation',()=>{
 const ui=readFileSync(new URL('../app/client-finance.tsx',import.meta.url),'utf8');
 const edit=ui.slice(ui.indexOf('{contractEditOpen&&current'),ui.indexOf('{newOpen&&'));
 assert.doesNotMatch(edit,/readOnly=|reviewAmountLocked|reviewIdentityLocked/);
 assert.match(edit,/\['base_ex_vat','قيمة العقد قبل الضريبة','number'\]/);
 assert.match(edit,/\['vat_rate','نسبة الضريبة %','number'\]/);
 assert.match(ui,/financial_confirmed:financialChanged,financial_change_reason,overpayment_confirmed/);
});

test('contract attachments are prioritized across mixed projects before pagination without losing or duplicating rows',()=>{
 const row=(id,p,docs=[],extras={})=>({id,company:'A',project_name:'مشروع '+p,project_record_ids:[p],import_documents:docs,...extras});
 const main={id:'main',document_type:'contract'},appendix={id:'app',document_type:'contract_appendix'},deleted={id:'deleted',document_type:'contract',deleted_at:'2026-12-28'};
 const rows=[row('no-a','p1',[],{review_data:{contract_attachment_reference:'old reference'}}),row('appendix-a','p1',[appendix]),row('main-a','p1',[main]),row('deleted-a','p1',[deleted]),row('no-b','p2',[{document_type:'receipt'}]),row('main-b','p2',[main],{_financial:{company:'A'}}),row('both-c','p3',[main,appendix]),row('deleted-appendix','p4',[{...appendix,deleted_at:'2026-12-28'}])];
 const groups=groupUnifiedContracts(rows),original=JSON.stringify(groups);
 const sorted=prioritizeAttachedContractGroups(groups);
 assert.deepEqual(sorted.flatMap(g=>g.entries.map(r=>r.id)),['main-a','main-b','both-c','appendix-a','no-a','deleted-a','no-b','deleted-appendix']);
 assert.equal(new Set(sorted.map(g=>g.key)).size,sorted.length);
 assert.equal(JSON.stringify(groups),original);
 assert.equal(sorted.flatMap(g=>g.entries).length,rows.length);
 assert.ok(sorted.every(g=>g.entries.every(r=>r.project_record_ids[0]===g.project_record_ids[0])));
 assert.deepEqual(visibleContractGroups(sorted,4).flatMap(g=>g.entries.map(r=>r.id)),['main-a','main-b','both-c','appendix-a']);
 assert.equal(visibleContractGroups(sorted,5).flatMap(g=>g.entries).length,5);
 assert.equal(visibleContractGroups(sorted,0).length,0);
 assert.equal(visibleContractGroups(sorted,5000).flatMap(g=>g.entries).length,rows.length);
 const matches=filterImportedContractGroups(groups,{query:'p1'});
 assert.deepEqual(prioritizeAttachedContractGroups(matches).flatMap(g=>g.entries.map(r=>r.id)),['main-a','appendix-a','no-a','deleted-a']);
});
test('unified register prioritizes filtered contracts, retains distinct project count and paginates actual contract rows',()=>{
 const ui=readFileSync(new URL('../app/client-contract-import-review.tsx',import.meta.url),'utf8');
 assert.ok(ui.includes('const filtered=prioritizeAttachedContractGroups(filteredProjects)'));
 assert.ok(ui.includes('const visibleGroups=visibleContractGroups(filtered,limit)'));
 assert.ok(ui.includes('visibleGroups.map((group,i)'));
 assert.ok(ui.includes('{filteredProjects.length} مشروع · {matchedRows} عقد مطابق'));
 assert.ok(ui.includes('const entries=filtered.flatMap'));
 assert.ok(ui.includes('Math.min(limit,matchedRows)'));
});


test('general manager updates project progress directly, reloads every installment, and recalculates unpaid entitlements without duplicate collections',async()=>{
 const f=fixture(actors[0]),c=f.contracts[0];c.project_progress_percent=30;c.opening_received=34500;
 f.installments.push(...[30,30,40].map((p,k)=>({id:'gm'+k,contract_id:c.id,status:'scheduled',sequence_no:k+1,amount_ex_vat:1000*p,payment_percent:p,opening_credit_inc_vat:k===0?34500:0,opening_credit_confirmed_at:'2026-12-28',progress_percent:0,description:'بعد إنجاز المرحلة'})));
 const ledger=async()=>{const r=await f.fetcher('/api/client-finance?exclude_import_review=1');assert.equal(r.status,200);const d=await r.json();assert.equal(d.installments.length,3);return paymentForecast(d.contracts.find(x=>x.id===c.id),{installments:d.installments,receipts:d.receipts,claims:d.claims},'2026-12-28')};
 const before=await ledger();assert.equal(before.estimated,0);assert.equal(before.rows.get('gm0').fullyCoveredConfirmed,true);
 const fixed=JSON.stringify(f.installments);
 const result=await f.post({action:'update_project_progress',contract_id:c.id,project_progress_percent:60});assert.equal(result.status,200,(await result.clone().json()).error);
 const after=await ledger();assert.equal(after.estimated,34500);assert.equal(after.rows.get('gm0').fullyCoveredConfirmed,true);assert.equal(after.rows.get('gm1').estimate,34500);assert.equal(after.rows.get('gm2').estimate,0);
 const high=await f.post({action:'update_project_progress',contract_id:c.id,project_progress_percent:100});assert.equal(high.status,200);assert.equal((await ledger()).estimated,80500);
 const lower=await f.post({action:'update_project_progress',contract_id:c.id,project_progress_percent:30});assert.equal(lower.status,200);assert.equal((await ledger()).estimated,0);
 const invalid=await f.post({action:'update_project_progress',contract_id:c.id,project_progress_percent:101});assert.equal(invalid.status,400);assert.equal(c.project_progress_percent,30);
 assert.equal(JSON.stringify(f.installments),fixed);assert.equal(f.claims.length,0);assert.equal(f.receipts.length,0);assert.equal(f.audit.filter(a=>a.includes('client_project_progress_updated')).length,3);
 const ui=readFileSync(new URL('../app/client-finance.tsx',import.meta.url),'utf8');assert.ok(ui.includes("const canProgress=user?.role==='admin'||"));assert.ok(ui.includes('aria-label="تعديل نسبة الإنجاز الفعلية"'));assert.ok(ui.includes('<th>بيان الدفعة</th>'));assert.ok(ui.includes('setData(result)'));assert.ok(ui.includes('await reload()'));assert.ok(ui.includes('data-payment-state={e.state}'));assert.ok(ui.includes("className={forecastColor(i)}"));assert.ok(ui.includes('data-collection-state={cash.state}'));assert.ok(ui.includes('cash=collectionDisplay(row,site.confirmed?site.due:e.due)'));
});


test('all claims show computed remaining collection percentage while technical approval remains independently guarded',()=>{
 const ui=readFileSync(new URL('../app/client-finance.tsx',import.meta.url),'utf8');
 assert.ok(ui.includes('نسبة المتبقي بعد التوزيع %'));
 assert.ok(ui.includes('value={display} readOnly'));
 assert.ok(ui.includes('collectionRemainingPercent(row)'));
 assert.ok(ui.includes('technicalProgressEditor(i)'));
 assert.ok(ui.includes('Number(i.progress_percent)===100&&actualDue(i)>0'));
 assert.ok(ui.includes('dueAmount(x)'));assert.ok(ui.includes('money(cash.remaining)'));
 assert.ok(ui.includes('row.remaining'));
});

test('advance register has compact horizontal rows and local scrolling without dropping actions or filters',()=>{
 const css=readFileSync(new URL('../app/professional-workspace.css',import.meta.url),'utf8');
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const compact=css.split('/* Advances: shorter controls')[1];
 assert.ok(compact);
 assert.match(compact,/\.advance-kpis\s*\{[^}]*display:flex;[^}]*flex-wrap:nowrap;[^}]*overflow-x:auto/);
 assert.match(compact,/\.advance-filterbar\s*\{[^}]*flex-wrap:nowrap;[^}]*overflow-x:auto/);
 assert.match(compact,/\.advance-directory-table\s*\{[^}]*overflow:auto;[^}]*max-width:100%/);
 assert.match(compact,/table\.employee-register > :is\(thead,tbody\) > tr > :is\(th,td\)\s*\{[^}]*white-space:nowrap!important/);
 assert.match(compact,/\.advance-directory-table :is\(\.row-actions,\.employee-actions-horizontal\)\s*\{[^}]*flex-wrap:nowrap!important/);
 assert.ok(ui.includes('aria-label="التحريك الأفقي لجدول السلف"'));
 assert.ok(ui.includes('className="advance-filterbar"'));
 assert.ok(ui.includes('className="table-wrap advance-directory-table"'));
});

test('actual contract receipt is split once over existing issued claim and next installment, with idempotent retry and no changes to contract',async()=>{
 const f=fixture(actors[0]),c=f.contracts[0],original=JSON.stringify(c);
 f.installments.push({id:'i1',contract_id:c.id,status:'scheduled',sequence_no:1,installment_no:'1',payment_percent:10,amount_ex_vat:10000,contractual_gross:11500,progress_percent:100},{id:'i2',contract_id:c.id,status:'scheduled',sequence_no:2,installment_no:'2',payment_percent:10,amount_ex_vat:10000,contractual_gross:11500,progress_percent:0});
 f.claims.push({id:'cl1',contract_id:c.id,installment_id:'i1',claim_no:'CLM-1',status:'issued',amount_inc_vat:11500});
 const req={action:'add_receipt',contract_id:c.id,request_key:crypto.randomUUID(),paid_at:'2026-12-28',amount_inc_vat:15000,reference:'BANK-0001',method:'تحويل بنكي',expected_allocations:[{claim_id:'cl1',installment_id:null,amount_inc_vat:11500},{claim_id:null,installment_id:'i2',amount_inc_vat:3500}]};
 const r=await f.post(req);assert.equal(r.status,200,JSON.stringify(await r.clone().json()));assert.equal(f.receipts.length,2);assert.equal(f.receipts.reduce((a,b)=>a+b.amount_inc_vat,0),15000);
 assert.equal(new Set(f.receipts.map(x=>x.collection_batch_id)).size,1);
 assert.equal(f.receipts[0].claim_id,'cl1');assert.equal(f.receipts[1].installment_id,'i2');assert.equal(f.claims.length,1);assert.equal(JSON.stringify(c),original);
 const again=await f.post(req);assert.equal(again.status,200);assert.equal((await again.json()).duplicate,true);assert.equal(f.receipts.length,2);
 const repeat=await f.post({...req,request_key:crypto.randomUUID()});assert.equal(repeat.status,400);assert.equal(f.receipts.length,2);
 const mismatch=await f.post({...req,amount_inc_vat:15001});assert.equal(mismatch.status,400);assert.equal(f.receipts.length,2);
 const forecast=paymentForecast(c,{installments:f.installments,claims:f.claims,receipts:f.receipts},'2026-12-28');
 assert.equal(forecast.rows.get('i1').fullyCoveredConfirmed,true);assert.equal(forecast.rows.get('i2').remaining,8000);assert.equal(forecast.rows.get('i2').estimate,8000);
 assert.equal(forecast.rows.get('i2').verified,false);assert.equal(f.audit.filter(a=>a.includes('client_payment_received')).length,1);
});
test('collection API refuses unauthorized role, mandatory hold, excess and stale allocation preview without writes',async()=>{
 const req={action:'add_receipt',contract_id:'c0',request_key:crypto.randomUUID(),paid_at:'2026-12-28',amount_inc_vat:1,reference:'R1',method:'تحويل بنكي'};
 let f=fixture({...actors[0],role:'project_manager',permissions:'{}'});assert.equal((await f.post(req)).status,403);assert.equal(f.receipts.length,0);
 f=fixture(actors[1]);f.contracts[0].notes='مراجعة إلزامية قبل المطالبة: تحقق';assert.equal((await f.post(req)).status,400);assert.equal(f.receipts.length,0);
 f=fixture(actors[1]);f.installments.push({id:'i1',contract_id:'c0',status:'scheduled',sequence_no:1,amount_ex_vat:100,contractual_gross:115});
 assert.equal((await f.post({...req,amount_inc_vat:116})).status,400);assert.equal(f.receipts.length,0);
 assert.equal((await f.post({...req,expected_allocations:[{installment_id:'wrong',amount_inc_vat:1}]})).status,400);assert.equal(f.receipts.length,0);
});

test('site due confirmation is permanent against cash changes, and only projects_director can revoke or re-confirm after revocation',async()=>{const actor={...actors[0]},f=fixture(actor),i={id:'i-site',contract_id:'c0',status:'scheduled',sequence_no:1,installment_no:'P1',amount_ex_vat:10000,contractual_gross:11500,progress_percent:0,due_date:'2025-01-01'};f.installments.push(i);const action={action:'set_installment_site_due',contract_id:'c0',installment_id:i.id,confirmed:true};const approval=await f.post({...action,site_due:true});assert.equal(approval.status,200);const response=await approval.json();assert.equal(response.installment.id,i.id);assert.ok(response.installment.site_due_confirmed_at);const at=i.site_due_confirmed_at;assert.ok(at);assert.equal(i.progress_percent,100);assert.equal(f.claims.length,0);assert.equal(f.receipts.length,0);
 assert.equal((await f.post({...action,site_due:true})).status,200);assert.equal(i.site_due_confirmed_at,at);assert.equal(f.audit.length,1);
 assert.equal((await f.post({...action,site_due:false,reason:'review'})).status,403);actor.role='finance';actor.permissions=actors[1].permissions;assert.equal((await f.post({...action,site_due:false,reason:'review'})).status,403);assert.equal(i.site_due_confirmed_at,at);
 actor.role='project_manager';actor.permissions=JSON.stringify({'client_finance:view':true,'client_installments:approve':true});assert.equal((await f.post({...action,site_due:false,reason:'review'})).status,403);
 actor.role='projects_director';actor.permissions='{}';assert.equal((await f.post({...action,site_due:false,reason:''})).status,400);assert.equal((await f.post({...action,site_due:false,reason:'تصحيح تحقق الموقع'})).status,200);assert.equal(i.site_due_confirmed_at,null);assert.ok(i.site_due_revoked_at);assert.equal(f.audit.length,2);assert.equal(f.claims.length,0);assert.equal(f.receipts.length,0);
 actor.role='admin';assert.equal((await f.post({...action,site_due:true})).status,403);actor.role='projects_director';assert.equal((await f.post({...action,site_due:true})).status,200);assert.ok(i.site_due_confirmed_at);assert.equal(f.audit.length,3);});

test('admin site approval reload reconciles actual and overdue totals across contracts independently from cash and estimated claims',async()=>{
 const actor={...actors[0]},f=fixture(actor);
 const a=f.contracts[0],b=f.contracts[1];a.project_progress_percent=100;a.notes='مراجعة إلزامية قبل المطالبة: مستندات';b.project_progress_percent=100;
 const past='2025-01-01',future='2099-01-01';
 const payment=(id,c,gross,due_date)=>({id,contract_id:c.id,installment_no:id,status:'scheduled',sequence_no:1,amount_ex_vat:gross/1.15,contractual_gross:gross,progress_percent:0,payment_percent:100,due_date});
 const first=payment('i-site-paid',a,11500,past),part=payment('i-site-part',a,23000,past),unpaid=payment('i-site-unpaid',b,34500,past),later=payment('i-site-future',b,11500,future);
 a.opening_received=11500;Object.assign(first,{opening_credit_inc_vat:11500,opening_credit_confirmed_at:past});Object.assign(part,{opening_credit_inc_vat:0,opening_credit_confirmed_at:past,sequence_no:2});later.sequence_no=2;
 f.installments.push(first,part,unpaid,later);
 f.receipts.push({id:'rec-fixture',contract_id:a.id,claim_id:null,installment_id:part.id,amount_inc_vat:3000});
 const ui=readFileSync(new URL('../app/client-finance.tsx',import.meta.url),'utf8');
 const start=ui.indexOf('const n=x=>'),end=ui.indexOf('const money=x=>',start);assert.ok(start>=0&&end>start);
 const overview=new Function('paymentForecast','siteEntitlement',ui.slice(start,end)+';return projectClaimOverview;')(paymentForecast,siteEntitlement);
 const readLedger=async date=>{const r=await f.fetcher('/api/client-finance?exclude_import_review=1');assert.equal(r.status,200);const d=await r.json();
  const rows=d.contracts.filter(c=>c.id===a.id||c.id===b.id).map(c=>overview(c,{installments:d.installments.filter(i=>i.contract_id===c.id),claims:d.claims.filter(cl=>cl.contract_id===c.id),receipts:d.receipts.filter(r=>r.contract_id===c.id)},date));
  return {d,rows,due:rows.reduce((s,o)=>s+o.siteDue,0),overdue:rows.reduce((s,o)=>s+o.siteOverdue,0)};
 };
 let summary=await readLedger('2026-12-28');assert.equal(summary.due,0);assert.equal(summary.overdue,0);
 const confirm=async i=>f.post({action:'set_installment_site_due',contract_id:i.contract_id,installment_id:i.id,site_due:true,confirmed:true});
 assert.equal((await confirm(later)).status,400);
 for(const i of [first,part,unpaid]){const res=await confirm(i);assert.equal(res.status,200,JSON.stringify(await res.clone().json()));assert.ok((await res.json()).installment.site_due_confirmed_at);}
 summary=await readLedger('2026-12-28');assert.equal(summary.due,54500);assert.equal(summary.overdue,54500);assert.equal(summary.rows[0].siteDue,20000);assert.equal(summary.rows[0].estimated,0);assert.equal(summary.rows[1].siteDue,34500);
 assert.equal(summary.rows[0].siteApprovedCount,2);assert.equal(summary.rows[1].siteApprovedCount,1);assert.ok(summary.rows[0].label.includes('متأخرة السداد'));
 assert.equal(summary.d.claims.length,0);assert.equal(summary.d.receipts.length,1);assert.equal(f.audit.length,3);assert.equal(a.opening_received,11500);
 assert.equal((await confirm(part)).status,200);assert.equal(f.audit.length,3);
 f.receipts.push({id:'rec-fixture2',contract_id:a.id,claim_id:null,installment_id:part.id,amount_inc_vat:20000});
 summary=await readLedger('2026-12-28');assert.equal(summary.due,34500);assert.equal(summary.overdue,34500);assert.equal(summary.rows[0].siteDue,0);assert.equal(summary.rows[0].siteApprovedCount,2);
 assert.ok(summary.d.installments.find(i=>i.id===part.id).site_due_confirmed_at);assert.equal(summary.d.claims.length,0);
});


test('project cost-only edits respect role, scope, archived status and concurrent edits without modifying financial history',async()=>{
 for(const actor of actors){
  const f=fixture(actor),c=f.contracts[0];c.opening_received=23000;c.unit_count=3;c.maintenance_percent=.005;
  const saved={...c};const action={action:'update_project_cost',contract_id:c.id,actual_project_cost:65000.25,expected_actual_project_cost:null};
  const r=await f.post(action);assert.equal(r.status,200,(await r.clone().json()).error);
  assert.deepEqual(c,{...saved,actual_project_cost:65000.25});
  assert.equal(f.audit.filter(x=>x.includes('client_project_cost_updated')).length,1);
  assert.equal(f.writes.filter(x=>x.sql.startsWith('UPDATE')).length,1);
  assert.equal((await f.post(action)).status,400);
  assert.equal((await f.post({...action,actual_project_cost:-1,expected_actual_project_cost:65000.25})).status,400);
  assert.equal((await f.post({...action,actual_project_cost:'',expected_actual_project_cost:65000.25})).status,400);
  assert.equal((await f.post({...action,contract_id:'c95'})).status,400);
  assert.equal((await f.post({...action,actual_project_cost:0,expected_actual_project_cost:65000.25})).status,200);
  assert.equal(c.actual_project_cost,0);assert.equal(f.installments.length,0);assert.equal(f.claims.length,0);assert.equal(f.receipts.length,0);
 }
 const scoped=fixture({...actors[1],companies:'["B"]'});assert.equal((await scoped.post({action:'update_project_cost',contract_id:'c0',actual_project_cost:1,expected_actual_project_cost:null})).status,403);
 const manager=fixture({...actors[0],role:'project_manager'});assert.equal((await manager.post({action:'update_project_cost',contract_id:'c0',actual_project_cost:1,expected_actual_project_cost:null})).status,403);
});
