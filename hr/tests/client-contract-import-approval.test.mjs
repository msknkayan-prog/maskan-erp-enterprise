import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {contractUnitTypes,normalizeContractUnitType,inferContractUnitType} from '../lib/contract-unit-types.mjs';
import {scopeContains,scopeImportedContract,importedReviewPermissions,importedReviewCanArchive,importedDraft,importedDraftFields,sanitizeImportedDraft,validateImportedDraft,findImportConflict,normalizeImportNumber,pendingImportConflict,importedDraft as draftSource,importReviewReadiness} from '../lib/client-contract-import-review.mjs';
const src=readFileSync(new URL('../backend/client-finance.ts',import.meta.url),'utf8');
const ui=readFileSync(new URL('../app/client-contract-import-review.tsx',import.meta.url),'utf8');
const fn=new Function('env','identity','scopeContains','scopeImportedContract','importedReviewPermissions','importedReviewCanArchive','sanitizeImportedDraft','validateImportedDraft','findImportConflict','normalizeImportNumber','pendingImportConflict','importedDraft','contractUnitTypes','normalizeContractUnitType','inferContractUnitType',src.replace(/^import\b[^;\n]*;\r?\n/gm,'').replace(/^export /gm,'')+'\nreturn POST;');
const admin={role:'admin',companies:'*',projects:'*',email:'admin@example.invalid'};
const finance={...admin,role:'finance',email:'finance@example.invalid'};
const row={id:'review-1',company:'A',source_row:2,project_name:'Approved project',project_record_ids:['p1','p2'],source_values:{'رقم العقد':'C-1','تاريخ بداية المشروع':'2025','المبلغ الواصل':1000},review_status:'pending',review_revision:0,review_data:{},review_note:'',alias_of_row:null};
const d={...importedDraft(row),project_record_id:'p1',customer:'Customer',contract_no:'C-1',contract_type:'أعمال عظم',contract_status:'active',signed_date:'2025-01-01',start_date:'2025-01-01',end_date:'2027-01-01',project_manager:'Manager',base_ex_vat:'100000',vat_rate:'15',opening_received:'1000',opening_received_date:'2025-03-01',retention_percent:'0',project_progress_percent:'10'};
function fixture({actor=finance,entry=row,contracts=[],documents=[{id:'doc-1',review_id:'review-1',name:'contract.pdf',mime:'application/pdf',size:100,blob_key:'staged',content_hash:'a'.repeat(64),document_type:'contract',uploaded_by:'finance@example.invalid'}],projects=[{id:'p1',company:'A',data:JSON.stringify({name:'Current project',manager_name:'Manager'})}]}={}){
 const f={entry:structuredClone(entry),contracts:structuredClone(contracts),audit:[],events:[],documents:structuredClone(documents),financialDocuments:[]};
 const db={transaction:async work=>{const snapshot=structuredClone({entry:f.entry,contracts:f.contracts,audit:f.audit,documents:f.documents,financialDocuments:f.financialDocuments});try{return await work()}catch(e){Object.assign(f,snapshot);throw e}},prepare(sql){f.events.push(sql);return {bind(...args){return {
 async first(){if(sql.startsWith('SELECT * FROM client_contract_import_review'))return args[0]===f.entry.id?structuredClone(f.entry):null;if(sql.startsWith('SELECT id FROM client_documents'))return f.financialDocuments.find(d=>d.contract_id===args[0]&&d.content_hash===args[1]&&d.document_type===args[2]);if(sql.startsWith('SELECT id,company,data FROM records'))return projects.find(p=>p.id===args[0]);if(sql.startsWith('SELECT * FROM client_contracts'))return f.contracts.find(c=>c.id===args[0]);throw Error('unexpected query '+sql)},
 async all(){if(sql.startsWith('SELECT * FROM client_contract_import_documents'))return {results:f.documents.filter(d=>d.review_id===args[0])};if(sql.startsWith('SELECT * FROM client_contract_import_review WHERE company=')||sql.startsWith('SELECT * FROM client_contract_import_review WHERE COALESCE'))return {results:[f.entry].filter(x=>(x.review_data?.executing_company||x.company)===args[0])};if(sql.startsWith('SELECT id,company,contract_no,project_name'))return {results:f.contracts.filter(c=>c.company===args[0])};throw Error('unexpected query '+sql)},
 async run(){if(sql.startsWith('UPDATE client_contract_import_review SET review_data=')){f.entry.review_data=JSON.parse(args[0]);f.entry.review_note=args[1];f.entry.review_revision++;f.entry.reviewed_at='2025-09-01';f.entry.reviewed_by=args[2];}
 else if(sql.startsWith("UPDATE client_contract_import_review SET review_status='archived'")){assert.equal(args[1],f.entry.id);f.entry.review_status='archived';f.entry.archived_at='2026-12-27T00:00:00Z';f.entry.archived_by=args[0];f.entry.review_revision++;}
 else if(sql.startsWith("UPDATE client_contract_import_review SET review_status='pending'")){assert.equal(args[0],f.entry.id);f.entry.review_status='pending';f.entry.archived_at=null;f.entry.archived_by=null;f.entry.review_revision++;}
 else if(sql.startsWith('UPDATE client_contract_import_review SET review_status=')){f.entry.review_status=args[0];f.entry.review_data=JSON.parse(args[1]);f.entry.review_note=args[2];f.entry.approved_contract_id=args[3];f.entry.approved_by=args[4];f.entry.review_revision++;}
 else if(sql.startsWith('INSERT INTO client_contracts')){assert.equal(args.length,37);f.contracts.push({id:args[0],company:args[1],customer:args[2],project_name:args[3],contract_no:args[7],base_ex_vat:args[10],vat_rate:args[11],opening_received:args[28],project_record_id:args[30],contract_status:args[27]});}
 else if(sql.startsWith('INSERT INTO client_documents'))f.financialDocuments.push({id:args[0],contract_id:args[1],name:args[2],document_type:args[7],content_hash:args[8]});else if(sql.startsWith('UPDATE client_contract_import_documents SET financial_document_id'))f.documents.find(d=>d.id===args[1]).financial_document_id=args[0];else if(sql.startsWith('INSERT INTO audit'))f.audit.push({record_id:args[2],action:args[3],details:JSON.parse(args[5])});else throw Error('unexpected write '+sql)}
 }}}}};
 const post=fn({DB:db},async()=>actor,scopeContains,scopeImportedContract,importedReviewPermissions,importedReviewCanArchive,sanitizeImportedDraft,validateImportedDraft,findImportConflict,normalizeImportNumber,pendingImportConflict,importedDraft,contractUnitTypes,normalizeContractUnitType,inferContractUnitType);
 f.call=async(action,extra={})=>{const res=await post(new Request('https://example.invalid/client-finance',{method:'POST',body:JSON.stringify({action,review_id:f.entry.id,expected_revision:f.entry.review_revision,review_note:'Verified against signed contract',...extra})}));return {status:res.status,body:await res.json()}};
 return f;
}
test('source draft does not invent signing date, partial dates or received balances; retention defaults to zero',()=>{const x=importedDraft(row);assert.equal(x.signed_date,'');assert.equal(x.start_date,'');assert.equal(x.opening_received,'');assert.equal(x.retention_percent,'0');assert.equal(x.project_record_id,'');assert.equal(x.contract_no,'C-1')});
test('approval prevents missing and invalid dates and unverified opening receipt',()=>{for(const patch of [{signed_date:''},{signed_date:'2025-02-30'},{start_date:'2027-05-01'},{opening_received:''},{opening_received_date:''},{retention_percent:'-1'},{retention_percent:'101'},{vat_rate:''},{base_ex_vat:'0'},{opening_received:'120000'}])assert.throws(()=>validateImportedDraft({...d,...patch},row,'2026-12-27'));assert.equal(validateImportedDraft(d,row,'2026-12-27').base_ex_vat,100000)});
test('contract number normalization detects different punctuation, numeral formats and shared project records',()=>{assert.equal(normalizeImportNumber(' c-١ '),'C1');assert.ok(findImportConflict(row,d,[{company:'A',contract_no:'C ١',project_record_id:'other'}]));assert.ok(findImportConflict(row,d,[{company:'A',contract_no:'other',project_record_id:'p2'}]));assert.equal(findImportConflict(row,d,[{company:'B',contract_no:'C1',project_record_id:'p1'}]),null)});
test('finance can save incomplete draft with no contract or source modification',async()=>{const f=fixture();const source=structuredClone(f.entry.source_values);const saved=await f.call('save_import_review',{draft:importedDraft(row)});assert.equal(saved.status,200);assert.equal(f.entry.review_revision,1);assert.deepEqual(f.entry.source_values,source);assert.equal(f.contracts.length,0);assert.equal(f.audit[0].action,'client_contract_import_draft_saved')});
test('authorization rejects project manager, out-of-company and out-of-project edit and approve',async()=>{for(const actor of [{...finance,role:'project_manager',permissions:{'client_finance:view':true,'client_finance:edit':true,'client_finance:approve':true}},{...finance,companies:'["B"]'},{...finance,projects:'["else"]'},{...finance,permissions:{'client_finance:edit':false,'client_finance:approve':false}}]){const f=fixture({actor});assert.equal((await f.call('save_import_review',{draft:d})).status,403);assert.equal((await f.call('approve_import_review',{confirmed:true})).status,403);assert.equal(f.contracts.length,0)}}); 
test('alias, unauthorized project selection and stale revision cannot change a draft',async()=>{const f=fixture();assert.equal((await f.call('save_import_review',{draft:{...d,project_record_id:'unauthorized'}})).status,403);assert.notEqual((await f.call('save_import_review',{draft:d,expected_revision:99})).status,200);const a=fixture({entry:{...row,alias_of_row:1}});assert.notEqual((await a.call('save_import_review',{draft:d})).status,200)});
test('approval creates one financial contract, uses canonical project, and never changes employee/project or issues claims',async()=>{const f=fixture();assert.equal((await f.call('save_import_review',{draft:d})).status,200);assert.notEqual((await f.call('approve_import_review',{confirmed:false})).status,200);const res=await f.call('approve_import_review',{confirmed:true});assert.equal(res.status,200,res.body.error);assert.equal(f.contracts.length,1);assert.equal(f.contracts[0].project_record_id,'p1');assert.equal(f.contracts[0].project_name,'Current project');assert.equal(f.contracts[0].opening_received,1000);assert.equal(f.entry.review_status,'approved');assert.equal(f.entry.approved_contract_id,f.contracts[0].id);assert.ok(!f.events.some(q=>/UPDATE records|INSERT INTO client_claims|auto_generate_client_claims|INSERT INTO client_receipts/i.test(q)));const retry=await f.call('approve_import_review',{confirmed:true,expected_revision:1});assert.equal(retry.body.duplicate,true);assert.equal(f.contracts.length,1);assert.notEqual((await f.call('save_import_review',{draft:d})).status,200)});
test('approval refuses existing duplicate number or another contract on any linked project record',async()=>{for(const c of [{id:'old',company:'A',project_record_id:'other',contract_no:'c ١',contract_status:'active'},{id:'old',company:'A',project_record_id:'p2',contract_no:'old',contract_status:'archived'}]){const f=fixture({contracts:[c]});await f.call('save_import_review',{draft:d});const res=await f.call('approve_import_review',{confirmed:true});assert.notEqual(res.status,200);assert.match(res.body.error,/مكرر/);assert.equal(f.contracts.length,1);assert.equal(f.entry.review_status,'pending')}});
test('linking records a reviewed existing contract without editing financial amounts and rejects archived or foreign project',async()=>{const c={id:'old',company:'A',project_record_id:'p1',contract_no:'old',contract_status:'active',base_ex_vat:500};const f=fixture({contracts:[c]});const res=await f.call('link_import_review',{confirmed:true,existing_contract_id:'old'});assert.equal(res.status,200,res.body.error);assert.equal(f.entry.review_status,'linked');assert.deepEqual(f.contracts,[c]);for(const patch of [{contract_status:'archived'},{project_record_id:'other'},{company:'B'}]){const f2=fixture({contracts:[{...c,...patch}]});assert.notEqual((await f2.call('link_import_review',{confirmed:true,existing_contract_id:'old'})).status,200);assert.equal(f2.entry.review_status,'pending')}});
test('UI has edit, save, approval, existing link, search filters and native horizontal scrolling',()=>{for(const p of ['save_import_review','approve_import_review','link_import_review','expected_revision','تعديل واعتماد','البحث في العقود','حالة المراجعة','مدير المشروع','عرض الكل'])assert.ok(ui.includes(p),p);assert.ok(ui.includes('cf-contract-horizontal'));assert.ok(ui.includes('tabIndex={0}'));assert.ok(!ui.includes('شريط سحب الجدول الأفقي'));assert.ok(ui.includes('contractImportColumns.map'))});

test('readiness requires saved valid draft and a real primary attachment; conflicts stay in review',()=>{
 const ready={...row,review_revision:1,reviewed_at:'2025-01-01',review_data:d,import_documents:[{id:'doc',document_type:'contract'}]};
 assert.equal(importReviewReadiness(ready,[],[ready],'2026-12-27').ready,true);
 for(const patch of [{review_revision:0},{import_documents:[]},{review_data:{...d,signed_date:''}}])assert.equal(importReviewReadiness({...ready,...patch},[],[ready],'2026-12-27').ready,false);
 const duplicate={...ready,id:'another',project_record_ids:['other'],review_data:{...d,contract_no:'c ١'}};
 assert.equal(importReviewReadiness(ready,[],[ready,duplicate],'2026-12-27').ready,false);
});
test('bulk independently approves complete record and skips inaccessible record; retry does not duplicate contract, attachments or receipts',async()=>{
 const f=fixture();await f.call('save_import_review',{draft:d});
 const entries=[{review_id:f.entry.id,expected_revision:1},{review_id:'missing',expected_revision:1}];
 const res=await f.call('bulk_approve_import_reviews',{confirmed:true,entries});
 assert.equal(res.status,200,res.body.error);assert.deepEqual(res.body.results.map(r=>r.ok),[true,false]);
 assert.equal(f.contracts.length,1);assert.equal(f.financialDocuments.length,1);assert.equal(f.documents[0].financial_document_id,f.financialDocuments[0].id);
 const retry=await f.call('bulk_approve_import_reviews',{confirmed:true,entries:[entries[0]]});assert.equal(retry.body.results[0].duplicate,true);assert.equal(f.contracts.length,1);assert.equal(f.financialDocuments.length,1);
 assert.ok(!f.events.some(q=>/UPDATE records|INSERT INTO client_claims|INSERT INTO client_receipts/.test(q)));
});
test('bulk does not approve a draft without attached contract; repeated selection and unauthorized actors rejected',async()=>{
 const f=fixture({documents:[]});await f.call('save_import_review',{draft:d});const one={review_id:f.entry.id,expected_revision:1};
 const r=await f.call('bulk_approve_import_reviews',{confirmed:true,entries:[one]});assert.equal(r.body.results[0].ok,false);assert.match(r.body.results[0].error,/أرفق/);assert.equal(f.contracts.length,0);assert.equal(f.entry.review_status,'pending');
 assert.notEqual((await f.call('bulk_approve_import_reviews',{confirmed:true,entries:[one,one]})).status,200);
 const no=fixture({actor:{...finance,role:'project_manager'}});assert.equal((await no.call('bulk_approve_import_reviews',{confirmed:true,entries:[one]})).status,403);
});
test('unified register supports bulk, real staged files and all active contracts by default',()=>{for(const p of ['bulk_approve_import_reviews','upload_import_review','ContractAttachmentActions','delete_import_review_document','اعتماد جميع المكتملة',"useState('all')"])assert.ok(ui.includes(p),p)});


test('appendix upload is explicit in each register and review editor, and uses scoped upload/download APIs',()=>{
 const ledger=readFileSync(new URL('../app/client-finance.tsx',import.meta.url),'utf8');
 const cell=readFileSync(new URL('../app/contract-appendix-cell.tsx',import.meta.url),'utf8');
 const headers=Function('return '+ui.match(/const baseHeaders=(\[[\s\S]*?\]);/)[1])();
 assert.deepEqual(headers.slice(3,7).map(([label,full])=>[label,full]),[['رقم العقد','رقم العقد'],['العقود','ملفات العقد الأساسي'],['ملحق العقد','ملفات ملحقات العقد'],['تصنيف العقد','تصنيف العقد']]);
 assert.ok(ledger.includes('ledgerActions={ledgerContractActions}'));
 assert.match(ui,/upload\(files,'contract_appendix'\)/);
 assert.ok(ui.includes('permission.edit&&pending'));assert.ok(ui.includes('editable={docEdit}'));
 assert.ok(ui.includes('financial?ledgerEditable&&!archived'));assert.ok(ledger.includes('ledgerEditable={canEdit}'));
 assert.ok(cell.includes("documentType='contract_appendix'"));
 assert.ok(cell.includes('document_type:documentType'));
 assert.ok(ui.includes('documentType="contract"'));assert.ok(ui.includes('review={!financial}'));
 assert.ok(cell.includes("review?'upload_import_review':'upload'"));
 const attachmentActions=readFileSync(new URL('../app/contract-attachment-actions.tsx',import.meta.url),'utf8');
 assert.ok(cell.includes('ContractAttachmentActions'));assert.ok(attachmentActions.includes("review?'import_download':'download'"));
 assert.ok(cell.includes("review?'review_id':'contract_id'"));
 assert.ok(cell.includes('multiple hidden disabled='));
 assert.ok(!cell.includes('replaces_document_id'));
});
test('approval transfers attached appendices once without converting them into financial adjustments or primary contracts',async()=>{
 const primary={id:'doc-1',review_id:row.id,name:'contract.pdf',mime:'application/pdf',size:100,blob_key:'primary',content_hash:'a'.repeat(64),document_type:'contract',uploaded_by:finance.email};
 const annex={...primary,id:'annex-1',name:'annex.pdf',blob_key:'annex',content_hash:'b'.repeat(64),document_type:'contract_appendix'};
 const f=fixture({documents:[primary,annex]});await f.call('save_import_review',{draft:d});const result=await f.call('approve_import_review',{confirmed:true});
 assert.equal(result.status,200,result.body.error);assert.equal(f.contracts.length,1);assert.deepEqual(f.financialDocuments.map(x=>x.document_type),['contract','contract_appendix']);
 assert.ok(f.documents.every(x=>x.financial_document_id));assert.ok(!f.events.some(q=>/INSERT INTO client_adjustments|INSERT INTO client_claims|INSERT INTO client_receipts/.test(q)));
 await f.call('approve_import_review',{confirmed:true,expected_revision:1});assert.equal(f.financialDocuments.length,2);
 const missing=fixture({documents:[annex]});await missing.call('save_import_review',{draft:d});assert.notEqual((await missing.call('approve_import_review',{confirmed:true})).status,200);assert.equal(missing.contracts.length,0);
});

test('deleting an imported row archives only its own review ID; preserves source, draft and all attachments',async()=>{
 const f=fixture();await f.call('save_import_review',{draft:d});const draft=structuredClone(f.entry.review_data),source=structuredClone(f.entry.source_values),docs=structuredClone(f.documents);
 const response=await f.call('archive_import_review',{confirmed:true});assert.equal(response.status,200,response.body.error);assert.equal(f.entry.review_status,'archived');assert.equal(f.entry.review_revision,2);
 assert.deepEqual(f.entry.review_data,draft);assert.deepEqual(f.entry.source_values,source);assert.deepEqual(f.documents,docs);assert.equal(f.contracts.length,0);
 assert.ok(!f.events.some(q=>/DELETE FROM|UPDATE records|UPDATE client_contracts|UPDATE client_contract_import_documents|INSERT INTO client_claims/i.test(q)));
 assert.equal(f.audit.at(-1).action,'client_contract_import_archived');
 assert.equal((await f.call('archive_import_review',{confirmed:true,expected_revision:1})).body.duplicate,true);
 assert.equal(importReviewReadiness({...f.entry,import_documents:docs},[],[f.entry],'2026-12-27').ready,false);
 assert.notEqual((await f.call('approve_import_review',{confirmed:true})).status,200);
 const restored=await f.call('restore_import_review',{confirmed:true});assert.equal(restored.status,200,restored.body.error);assert.equal(f.entry.review_status,'pending');assert.equal(f.entry.review_revision,3);assert.equal(f.entry.archived_at,null);assert.deepEqual(f.documents,docs);assert.deepEqual(f.entry.review_data,draft);assert.equal(f.audit.at(-1).action,'client_contract_import_restored');
});
test('archive permission, full company/project scope, confirmation and stale revisions are enforced',async()=>{
 for(const actor of [{...finance,role:'project_manager',permissions:{'client_finance:view':true,'client_finance:delete':true}},{...finance,permissions:{'client_finance:delete':false}},{...finance,permissions:{'client_finance:view':false}},{...finance,is_active:false},{...finance,companies:'["B"]'},{...finance,projects:'["p1"]'}]){
  const f=fixture({actor});assert.equal((await f.call('archive_import_review',{confirmed:true})).status,403);assert.equal(f.entry.review_status,'pending');
 }
 const f=fixture();assert.notEqual((await f.call('archive_import_review',{confirmed:false})).status,200);assert.notEqual((await f.call('archive_import_review',{confirmed:true,expected_revision:9})).status,200);
 for(const entry of [{...row,review_status:'approved',approved_contract_id:'c1'},{...row,review_status:'linked',approved_contract_id:'c1'},{...row,alias_of_row:5}]){
  const f=fixture({entry});assert.notEqual((await f.call('archive_import_review',{confirmed:true})).status,200);assert.equal(f.entry.review_status,entry.review_status);
 }
});
test('archiving an incomplete duplicate removes it from pending conflicts without changing the sibling record',()=>{
 const current={...row,review_revision:1,review_data:d,reviewed_at:'2026-12-27',import_documents:[{id:'primary',document_type:'contract'}]};
 const sibling={...current,id:'review-2',source_row:3,review_data:{...d,contract_no:'C-2'}};
 assert.equal(importReviewReadiness(current,[],[current,sibling],'2026-12-27').ready,false);
 assert.equal(importReviewReadiness(current,[],[current,{...sibling,review_status:'archived'}],'2026-12-27').ready,true);
 assert.equal(sibling.review_status,'pending');
});
test('visible per-contract selection includes incomplete pending rows but sends only ready IDs to bulk approval',()=>{
 assert.ok(ui.includes('تحديد جميع العقود المطابقة'));
 assert.ok(ui.includes("permission.approve&&pending?<input type=\"checkbox\""));
 assert.ok(ui.includes("const selectableRows=filtered.flatMap(g=>g.entries).filter(r=>r.review_status==='pending')"));
 assert.ok(ui.includes('const selectedReady=readyFiltered.filter(r=>checked.includes(r.id))'));
 assert.ok(ui.includes('onClick={()=>bulk(selectedReady)}'));
 assert.ok(ui.includes('selectedIncomplete'));
 assert.ok(ui.includes("action:restoring?'restore_import_review':'archive_import_review'"));
 assert.ok(ui.includes('rowSpan={entries.length}'));
 assert.ok(ui.includes('حذف العقد'));
 assert.ok(ui.includes('استعادة العقد'));
});

test('payment certificate uses confirmed opening credit and prevents duplicated collected amounts',()=>{
 const ledger=readFileSync(new URL('../app/client-finance.tsx',import.meta.url),'utf8');
 const migration=readFileSync(new URL('../sql/client-installment-opening-credit.sql',import.meta.url),'utf8');
 assert.ok(ledger.includes('تأكيد وحفظ توزيع الرصيد السابق'));
 assert.ok(ledger.includes('مغطاة بالرصيد السابق'));
 assert.ok(ledger.includes('net_due_inc_vat:actualDue(i)'));
 assert.ok(src.includes("action==='save_opening_allocation'"));
 assert.ok(src.includes('client_installment_net_due(?::uuid)'));
 assert.ok(src.includes('بمبلغ')||src.includes('مجموع التوزيع لا يساوي الرصيد الافتتاحي'));
 assert.ok(migration.includes('opening_credit_confirmed_at IS NULL'));
 assert.ok(migration.includes('on conflict(installment_id) do nothing'));
 assert.ok(migration.includes('opening+previous_claims+net>gross_limit'));
 assert.ok(migration.includes('client_installment_contractual_gross'));
 assert.ok(migration.includes('round(due.net/(1+c.vat_rate),2)'));
});

test('bulk approval accepts an omitted or blank optional note, records confirmation and preserves the individual review evidence',async()=>{
 for(const review_note of [undefined,'','   ','مراجعة إضافية من المدير العام']){
  const f=fixture();
  const prior='مراجعة العقد الأصلية وتأكيد تاريخ الرصيد الافتتاحي';
  await f.call('save_import_review',{draft:d,review_note:prior});
  const entry={review_id:f.entry.id,expected_revision:f.entry.review_revision};
  const result=await f.call('bulk_approve_import_reviews',{confirmed:true,entries:[entry],review_note});
  assert.equal(result.status,200,result.body.error);
  assert.equal(result.body.results[0].ok,true,result.body.results[0].error);
  assert.equal(f.contracts.length,1);
  assert.ok(f.entry.review_note.includes(prior));
  const audit=f.audit.find(x=>x.action==='client_contract_import_approved');
  assert.equal(audit.details.previous_review_note,prior);
  assert.equal(audit.details.batch_approval_note,review_note?.trim()||'تم تأكيد مراجعة واعتماد العقد المكتمل ضمن الاعتماد الجماعي.');
  assert.ok(f.entry.review_note.includes(audit.details.batch_approval_note));
 }
});
test('bulk approval still requires explicit confirmation and preserves security and duplicate protections with no note',async()=>{
 const f=fixture();await f.call('save_import_review',{draft:d,review_note:''});
 const entries=[{review_id:f.entry.id,expected_revision:1}];
 const result=await f.call('bulk_approve_import_reviews',{confirmed:false,entries,review_note:''});
 assert.notEqual(result.status,200);
 assert.equal(f.contracts.length,0);
 assert.equal(f.entry.review_status,'pending');
});
test('bulk controls are enabled for ready records without typing a note; default note is recorded server-side',()=>{
 assert.doesNotMatch(ui,/!batchNote\.trim\(\)/);
 assert.match(ui,/loading\|\|!readyFiltered\.length\} onClick=\{\(\)=>bulk\(readyFiltered\)\}/);
 assert.match(ui,/loading\|\|!selectedReady\.length\} onClick=\{\(\)=>bulk\(selectedReady\)\}/);
 assert.match(ui,/ملاحظة الاعتماد الجماعي \(اختيارية\)/);
 assert.match(ui,/batchLock\.current=true/);
 assert.match(ui,/batchLock\.current=false/);
});


test('maintenance rate defaults to 0.005 percent without fabricating project costs or changing source evidence',async()=>{
 const source={...row,source_values:{...row.source_values},review_data:{}};
 assert.equal(importedDraft(source).maintenance_percent,'0.005');
 assert.equal(sanitizeImportedDraft({project_record_id:'p1'},source).maintenance_percent,'0.005');
 assert.equal(importedDraft({...source,review_data:{maintenance_percent:'0'}}).maintenance_percent,'0');
 const {projectMetrics}=await import('../lib/contract-project-metrics.mjs');
 assert.equal(projectMetrics({actual_project_cost:100000,maintenance_percent:0.005},{all:115000,ex:100000,paid:0}).maintenance,5);
 assert.equal(projectMetrics({actual_project_cost:1000000,maintenance_percent:0.005},{all:1150000,ex:1000000,paid:0}).maintenance,50);
 assert.equal(projectMetrics({actual_project_cost:null,maintenance_percent:0.005},{all:115000,ex:100000,paid:0}).maintenance,null);
 const {buildContractsXlsx,parseContractsXlsx,contractColumns}=await import('../lib/client-contracts-xlsx.mjs');
 const x={company:'A',contract_no:'T1',customer:'Customer',project_name:'Project',project_manager:'Manager',contract_type:'أعمال تكييف',signed_date:'2026-12-01',start_date:'2026-12-02',end_date:'2027-02-01',base_ex_vat:100000,vat_rate:15,actual_project_cost:100000,maintenance:500};
 for(const [rate,expected] of [[undefined,'0.005'],['0','0'],['0.005','0.005']]){
  const values={...x,maintenance_percent:rate};
  const parsed=parseContractsXlsx(buildContractsXlsx([contractColumns.map(([key])=>values[key]??'')]));
  assert.deepEqual(parsed.errors,[]);
  assert.equal(parsed.rows[0].maintenance_percent,expected);
 }
});

test('missing guarantee retention never blocks a complete attached contract approval',async()=>{
 const without={...d};delete without.retention_percent;
 assert.equal(validateImportedDraft(without,row,'2026-12-27').retention_percent,0);
 assert.equal(validateImportedDraft({...d,retention_percent:''},row,'2026-12-27').retention_percent,0);
 assert.equal(importedDraft({...row,source_values:{...row.source_values,'نسبة حجز الضمان %':10}}).retention_percent,'0');
 assert.equal(importedDraft({...row,review_data:{retention_percent:'3'}}).retention_percent,'3');
 const ready={...row,review_revision:1,reviewed_at:'2025-01-01',review_data:without,import_documents:[{id:'doc',document_type:'contract'}]};
 assert.equal(importReviewReadiness(ready,[],[ready],'2026-12-27').ready,true);
 const f=fixture();assert.equal((await f.call('save_import_review',{draft:without})).status,200);
 assert.equal(f.entry.review_data.retention_percent,'0');
 const approved=await f.call('approve_import_review',{confirmed:true});assert.equal(approved.status,200,approved.body.error);
 assert.equal(f.contracts.length,1);
});
test('contract search, filters, page size and bulk actions are compact and remain reachable',()=>{
 const financial=readFileSync(new URL('../app/client-finance.tsx',import.meta.url),'utf8');
 const begin=ui.indexOf('className="cf-controls cf-contract-toolbar" role="search"'),end=ui.indexOf('className="cf-controls cf-contract-toolbar cf-contract-bulk-toolbar"');
 const toolbar=ui.slice(begin,end);
 for(const label of ['البحث في العقود الموحدة','الشركة المنفذة','مدير المشروع','حالة المراجعة','سبب المراجعة','عدد الصفوف','مسح الفلاتر','مسح البحث'])assert.ok(toolbar.includes(label),label);
 assert.match(financial,/\.cf-contract-toolbar\{[^}]*flex-wrap:nowrap!important[^}]*overflow-x:auto/);
 assert.ok(financial.includes('ledgerActions={ledgerContractActions}'));assert.ok(!financial.includes('role="search" aria-label="البحث في العقود المسجلة ماليًا"'));
 assert.ok(ui.includes('cf-contract-bulk-toolbar'));
});


test('Arabic unit types are inferred conservatively and explicit unit values remain editable',()=>{
 for(const [description,type] of [['مشروع فلل الياسمين','فيلا'],['مشروع أدوار الريان','دور'],['عمارة الغدير','شقق'],['مشروع شقق المصيف','شقق'],['مشروع عمائر جوهرة الرمز','شقق'],['مكاتب برج الرمز','مكتب'],['عمائر ازدان 102 مكتب',null],['مشروع فلل وادوار الريان','متعدد الأنواع'],['تاون هاوس القصيم','تاون هاوس'],['مشروع مجهول',null]])assert.equal(inferContractUnitType(description),type);
 assert.equal(normalizeContractUnitType('أدوار'),'دور');assert.equal(normalizeContractUnitType('عمائر'),'شقق');assert.equal(normalizeContractUnitType('عمارة'),'شقق');assert.equal(normalizeContractUnitType('شقة'),'شقق');assert.ok(contractUnitTypes.includes('شقق'));assert.ok(!contractUnitTypes.includes('عمارة'));assert.ok(!contractUnitTypes.includes('شقة'));
 assert.equal(importedDraft({...row,project_name:'مشروع عمارة الغدير'}).unit_type,'شقق');
 assert.equal(importedDraft({...row,project_name:'مشروع عمارة الغدير',review_data:{unit_type:'شقة'}}).unit_type,'شقق');
 assert.equal(importedDraft({...row,project_name:'مشروع عمارة الغدير',review_revision:1,review_data:{unit_type:''}}).unit_type,'');
 assert.equal(sanitizeImportedDraft({...d,unit_type:'عمارة'},row).unit_type,'شقق');
});

test('authorized company correction preserves imported source and validates project ownership',async()=>{const f=fixture({projects:[{id:'p1',company:'A',data:JSON.stringify({name:'Current project'})},{id:'p3',company:'B',data:JSON.stringify({name:'Corrected project'})}]});const raw=structuredClone(f.entry.source_values);assert.equal((await f.call('save_import_review',{draft:{...d,executing_company:'B',project_record_id:'p3'}})).status,200);assert.equal(f.entry.company,'A');assert.deepEqual(f.entry.source_values,raw);assert.equal((await f.call('approve_import_review',{confirmed:true})).status,200);assert.equal(f.contracts[0].company,'B');assert.equal(f.contracts[0].project_record_id,'p3');assert.ok(!f.events.some(q=>/UPDATE records/.test(q)));const denied=fixture({actor:{...finance,companies:'["A"]'}});assert.equal((await denied.call('save_import_review',{draft:{...d,executing_company:'B',project_record_id:'p1'}})).status,403);});
