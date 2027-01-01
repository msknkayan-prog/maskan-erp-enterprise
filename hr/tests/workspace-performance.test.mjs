import test from 'node:test';
import assert from 'node:assert/strict';
import {retainUnchangedProjection,firstById,createInFlightRequestGroup} from '../lib/workspace-performance.mjs';

test('unchanged authorized projection retains reference; same-revision redactions, ownership and permissions invalidate it',()=>{
 const old=[{id:'e',revision:1,module:'employees',assigned_for_review:true,data:{salary:1200}}];
 assert.equal(retainUnchangedProjection(old,structuredClone(old)),old);
 for(const next of [[{...old[0],data:{}}],[{...old[0],assigned_for_review:false}],[],[{...old[0],revision:2}]]){
  assert.equal(retainUnchangedProjection(old,next),next);
 }
 const before={role:'hr',permissions:{'salary_data:view':true}};
 const after={role:'hr',permissions:{'salary_data:view':false}};
 assert.equal(retainUnchangedProjection(before,after),after);
});
test('indexed payroll employee lookups match Array.find for missing, duplicate and unrelated records',()=>{
 const rows=[{id:'e',module:'projects'},{id:'e',module:'employees',data:{salary:1200}},{id:'e',module:'employees',data:{salary:1500}}];
 const index=firstById(rows,'employees');
 for(const id of ['e','missing'])assert.equal(index.get(id),rows.find(r=>r.module==='employees'&&r.id===id));
});

import {employeeManagerAssignment,effectiveEmployeeManagerDisplay} from '../lib/employee-manager-scope.mjs';
import {payrollReturnHold,payrollReturnHoldIndex,payrollReturnHoldForMonth} from '../lib/return-to-work.mjs';
test('in-flight reads coalesce only identical actor/scope keys and always refresh after settlement',async()=>{
 const group=createInFlightRequestGroup();let calls=0,resolve;
 const first=group('admin:members',()=>{calls++;return new Promise(r=>{resolve=r})});
 assert.equal(group('admin:members',()=>assert.fail('duplicate fetch')),first);
 const other=group('hr:choices',async()=>{calls++;return ['limited']});
 assert.deepEqual(await other,['limited']);assert.equal(calls,2);
 resolve(['admin']);assert.deepEqual(await first,['admin']);
 assert.deepEqual(await group('admin:members',async()=>['updated']),['updated']);
 await assert.rejects(group('admin:members',async()=>{throw Error('failed')}),/failed/);
 assert.deepEqual(await group('admin:members',async()=>['retry']),['retry']);
});
test('narrow manager directory preserves assignment and display with unrelated and ambiguous rows',()=>{
 const company='مسكن الكيان',project={id:'p',module:'projects',company,data:{manager_email:'owner@test.invalid',manager_name:'Owner'}};
 const directory=[project,{id:'m',module:'project_managers',company,data:{name:'Direct',email:'direct@test.invalid'}}];
 const all=[{id:'p',module:'payroll',company,data:{}},...directory,{id:'m2',module:'project_managers',company,data:{name:'Direct',email:'other@test.invalid',_archived:true}}];
 const subset=all.filter(r=>['projects','project_managers'].includes(r.module));
 for(const data of [{project_id:'p'},{project_id:'p',manager:'Direct'},{project_id:'p',manager_email:'direct@test.invalid'},{project_id:'p',delegated_manager_email:'other@test.invalid'},{project_id:'p',_manager_assignment_excluded:true},{project_id:'missing'}]){
  const employee={id:'e',module:'employees',company,data};const before=employeeManagerAssignment(employee,all),after=employeeManagerAssignment(employee,subset);
  assert.deepEqual(after,before);assert.equal(effectiveEmployeeManagerDisplay(after,subset),effectiveEmployeeManagerDisplay(before,all));
 }
});
test('bulk indexed return holds agree with individual validation across months',()=>{
 const rows=[{id:'e',module:'employees',status:'active',data:{}},{id:'l',module:'leave',status:'approved',data:{employee_id:'e',start:'2026-12-10',end:'2026-12-11',leave_type:'annual'}}];
 const today='2026-12-21',index=payrollReturnHoldIndex(rows,today);
 for(const employee of ['e','missing'])for(const month of ['2026-11','2026-12','2027-01'])assert.deepEqual(payrollReturnHoldForMonth(index.get(employee),month),payrollReturnHold(rows,employee,month,today));
});

test('committed payroll patch updates only the selected revision and keeps other rows and master data unchanged',async()=>{
 const {applyPayrollWorkflowPatches}=await import('../lib/workspace-performance.mjs');
 const batch={id:'b',module:'payroll_batches',company:'A',revision:8,data:{month:'2026-12'}},salary={id:'s',module:'payroll',company:'A',revision:2,data:{batch_id:'b',employee_id:'e',net:3400,projects_basket_approved_at:'before'}},other={id:'s2',module:'payroll',company:'A',revision:2,data:{batch_id:'b',employee_id:'e2',net:2000}};
 const rows=[batch,salary,other],patch={id:'s',batch_id:'b',batch_revision:8,previous_revision:2,revision:3,changes:{projects_basket_approved_at:null,split_confirmed:false}};
 const next=applyPayrollWorkflowPatches(rows,[patch],['s']);
 assert.ok(next);assert.equal(next[1].revision,3);assert.equal(next[1].data.net,3400);assert.equal(next[1].data.projects_basket_approved_at,null);assert.equal(next[0],batch);assert.equal(next[2],other);assert.equal(rows[1].revision,2);
 for(const candidate of [{...patch,previous_revision:1},{...patch,batch_revision:7},{...patch,id:'s2'},{...patch,changes:{employee_id:'other'}}])assert.equal(applyPayrollWorkflowPatches(rows,[candidate],['s']),null);
 assert.equal(applyPayrollWorkflowPatches(rows,[patch],['s'],false),null);
 assert.equal(applyPayrollWorkflowPatches(rows,[patch],['s','s2']),null);
});

import {createSnapshotValueReader,createRegisterSearchMatcher} from '../lib/workspace-performance.mjs';
import {readFileSync} from 'node:fs';
const normalizeArabicSearch=value=>String(value??'').normalize('NFKC').toLocaleLowerCase('ar').replace(/[\u064B-\u065F\u0670]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/ـ/g,'').replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/\s+/g,' ').trim();
test('snapshot readers cache zero, empty and undefined; refreshed projections never reuse old data',()=>{
 let calls=0;
 const row={data:{zero:0,empty:''}};
 const read=createSnapshotValueReader((r,k)=>{calls++;return r.data[k]});
 for(let i=0;i<10;i++){assert.equal(read(row,'zero'),0);assert.equal(read(row,'empty'),'');assert.equal(read(row,'missing'),undefined)}
 assert.equal(calls,3);
 const updated={data:{zero:2}};
 assert.equal(read(updated,'zero'),2);
 const newRead=createSnapshotValueReader(()=>undefined);
 assert.equal(newRead(row,'zero'),undefined);
});
test('Arabic multi-word and numeric register search matches the prior full haystack and respects refreshed scope',()=>{
 const all=Array.from({length:175},(_,i)=>({id:i,company:i%2?'مسكن الكيان':'رياح الإعمار',data:{name:i%3===0?'عَلِي مُحَمَّد':'أحمد إسماعيل',code:String(40000+i),notes:i%7===0?'حالة نشطة':'',manager:'محمد يوسف'}}));
 const raw=r=>[r.company,r.data.name,r.data.code,JSON.stringify(r.data)];
 let calculations=0;
 const derived=r=>{calculations++;return [r.id%2?'المكتب الفني':'مشروع شقق الندى',r.id%5===0?'محمد أحمد':'محمد إسماعيل',r.id===3?0:undefined]};
 const match=createRegisterSearchMatcher(normalizeArabicSearch,raw,derived);
 const queries=['ع','عل','على','علي محمد','٤٠٠٠٣','محمد إسماعيل','شقق الندى أحمد','نشطه','مسكن الكيان ۴۰۰۰۱','غير موجود',''];
 for(const query of queries){
  const words=normalizeArabicSearch(query).split(' ').filter(Boolean);
  const expected=all.filter(r=>words.every(w=>normalizeArabicSearch([...raw(r),...(r.id%2?['المكتب الفني']:['مشروع شقق الندى']),r.id%5===0?'محمد أحمد':'محمد إسماعيل',r.id===3?0:undefined].join(' ')).includes(w)));
  assert.deepEqual(all.filter(r=>match(r,words)),expected);
 }
 assert.ok(calculations<=all.length,'derived values calculated at most once per authorized row');
 const before=calculations;
 for(const query of queries){const words=normalizeArabicSearch(query).split(' ').filter(Boolean);all.filter(r=>match(r,words))}
 assert.equal(calculations,before);
 const managerScope=all.filter(r=>r.id<5);
 assert.ok(managerScope.filter(r=>match(r,['محمد'])).every(r=>r.id<5));
 const refreshed=createRegisterSearchMatcher(normalizeArabicSearch,raw,()=>['مدير جديد']);
 assert.equal(refreshed(all[1],['مدير','جديد']),true);
 assert.equal(refreshed(all[1],['المكتب','الفني']),false);
});
test('heavy register search fields are computed once for 175 employees across ten queries',()=>{
 const rows=Array.from({length:175},(_,i)=>({id:i,name:'موظف '+i}));
 const fields=Array.from({length:45},(_,i)=>'field'+i);
 let oldReads=0,newReads=0;
 const queries=Array.from({length:10},(_,i)=>['مدير'+i]);
 const lookup=(row,key)=>key==='field0'?'مدير'+row.id%10:key+row.id;
 const oldStart=performance.now();
 const results=queries.map(words=>rows.filter(row=>words.every(word=>normalizeArabicSearch([row.name,...fields.map(key=>{oldReads++;return lookup(row,key)})].join(' ')).includes(word))).map(r=>r.id));
 const previousMs=performance.now()-oldStart;
 const read=createSnapshotValueReader((row,key)=>{newReads++;return lookup(row,key)});
 const match=createRegisterSearchMatcher(normalizeArabicSearch,row=>[row.name],row=>fields.map(key=>read(row,key)));
 const newStart=performance.now();
 for(let i=0;i<queries.length;i++)assert.deepEqual(rows.filter(row=>match(row,queries[i])).map(r=>r.id),results[i]);
 const cachedMs=performance.now()-newStart;
 assert.equal(oldReads,78750);assert.equal(newReads,7875);
 console.log('Register search synthetic benchmark: '+oldReads+' -> '+newReads+' field reads; '+previousMs.toFixed(2)+' ms -> '+cachedMs.toFixed(2)+' ms.');
});
test('main register searches publish local drafts and render a limited employee page without truncating exports',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/function RegisterSearchInput\(/);
 assert.match(ui,/setTimeout\(\(\)=>publish\(next\),120\)/);
 assert.match(ui,/baseList\.filter\(r=>registerSearchMatch\(r,searchWords\)\)/);
 assert.match(ui,/const displayList=module==='employees'\?list\.slice\(0,employeeVisibleLimit\):list/);
 assert.match(ui,/module==='leave'\?leaveCompactEntries:displayList\.map\(row=>\(\{row\}\)\)/);
 assert.match(ui,/function exportRows\(\).*?list\.map\(r=>/s);
 assert.match(ui,/const tableRows=list\.map\(/);
});
