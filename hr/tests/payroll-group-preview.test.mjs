import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {groupReviewCandidates,loadPayrollPreviewPool,fetchPayrollPreviewWithRetry,reviewItemPayload,confirmedBasketSelection,reconcileBasketSubmission} from '../lib/payroll-group-preview.mjs';
function loadComponent(path){
 const url=new URL(path,import.meta.url);
 const code=ts.transpileModule(readFileSync(url,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const module={exports:{}};
 new Function('require','module','exports',code)(createRequire(url),module,module.exports);
 return module.exports;
}
const {PayrollGroupPreviewDialog}=loadComponent('../app/payroll-preview-review.tsx');
const items=Array.from({length:4},(_,i)=>({row_id:'row'+i,batch_id:'batch',batch_revision:12,revision:3,employee_name:'موظف اختباري '+i,employee_number:'EMP'+i,company:'شركة الاختبار',already_reviewed:i===3}));
const queue={group:true,kind:'projects',items};
const result=item=>({preview:{employee_name:item.employee_name,employee_number:item.employee_number,company:item.company,employee:{basic:3000},salary:{basic:3000,housing:1000,transport:500,net:4500,cash_amount:4500,bank_amount:0}},receipt:{signature:item.row_id}});
const entries=Object.fromEntries(items.map(item=>[item.row_id,result(item)]));
const render=(props={})=>renderToStaticMarkup(React.createElement(PayrollGroupPreviewDialog,{queue,entries,loading:false,saving:false,onConfirm:()=>{},onClose:()=>{},onRefresh:()=>{},...props}));
const reviewButton=html=>[...html.matchAll(/<button\b[^>]*>[^<]*<\/button>/g)].map(x=>x[0]).find(b=>b.includes('تمت مراجعة المحدد'));
test('bulk dialog renders every selected employee at once including already reviewed, and enables explicit confirmation',()=>{
 const html=render();
 for(const item of items){assert.ok(html.includes(item.employee_name));assert.ok(html.includes(item.employee_number));}
 assert.match(html,/معاينة جماعية لرواتب الموظفين \(4\)/);
 assert.match(html,/تمت مراجعة المحدد \(3\)/);
 assert.doesNotMatch(reviewButton(html),/disabled/);
 assert.equal((html.match(/فتح بيانات الموظف/g)||[]).length,4);
 assert.match(html,/عرض جميع التفاصيل/);
 assert.doesNotMatch(html,/الموظف 1 من 4/);
});
test('all intended rows remain visible during load, incomplete and errored selection cannot confirm',()=>{
 const html=render({entries:{row0:entries.row0,row1:{error:'تعذر التحقق'}},loading:true});
 for(const item of items)assert.ok(html.includes(item.employee_number));
 assert.match(reviewButton(html),/disabled/);
 assert.match(html,/إغلاق وتحديث المسير/);
 assert.match(render({saving:true}),/<button[^>]*disabled=.[^>]*>جارٍ حفظ المراجعات…<\/button>/);
});
test('confirmation selection requires exact authorized queue IDs and fresh receipts; reviewed rows are not reconfirmed',()=>{
 assert.deepEqual(groupReviewCandidates(queue,entries,['row2','row0']),[items[2],items[0]]);
 for(const selected of [[],['row0','row0'],['unknown'],['row0','row3']])assert.equal(groupReviewCandidates(queue,entries,selected),null);
 assert.equal(groupReviewCandidates(queue,{...entries,row0:{...entries.row0,confirmed:true}},['row0']),null);
 assert.equal(groupReviewCandidates(queue,{...entries,row0:{...entries.row0,error:'failed'}},['row0']),null);
 assert.equal(groupReviewCandidates(queue,{...entries,row0:{preview:entries.row0.preview}},['row0']),null);
 assert.deepEqual(reviewItemPayload(items[0]),{row_id:'row0',batch_id:'batch',revision:3,batch_revision:12});
});
test('bounded preview pool loads all selected rows individually, isolates errors and cancels stale updates',async()=>{
 let active=0,max=0;const results={};
 await loadPayrollPreviewPool(items,async item=>{active++;max=Math.max(max,active);try{await new Promise(r=>setTimeout(r,5));if(item.row_id==='row1')throw Error('failed');return result(item);}finally{active--;}},(item,data)=>results[item.row_id]=data,()=>true,2);
 assert.equal(max,2);assert.equal(Object.keys(results).length,4);assert.equal(results.row1.error,'failed');
 assert.equal(results.row2.receipt.signature,'row2');
 let current=true,calls=0,updates=0;
 await loadPayrollPreviewPool(items,async item=>{calls++;current=false;return result(item);},()=>updates++,()=>current,1);
 assert.equal(calls,1);assert.equal(updates,0);
});
test('failed employees have explicit reasons and a separate control for selecting only the ready rows',()=>{
 const html=render({entries:{row0:entries.row0,row1:{...entries.row1,error:'تخصيص مشروع الموظف يحتاج تصحيحًا'},row2:entries.row2,row3:entries.row3}});
 assert.match(html,/تحديد الجاهزين فقط \(2\)/);
 assert.match(html,/تخصيص مشروع الموظف يحتاج تصحيحًا/);
 assert.match(reviewButton(html),/disabled/);
});
test('combined review-and-stage dialog includes previously reviewed and unreviewed rows in one confirmation',()=>{
 const combined={...queue,stage:true};
 const html=render({queue:combined});
 for(const item of items)assert.ok(html.includes(item.employee_name));
 assert.match(html,/تأكيد المراجعة والاعتماد للسلة \(4\)/);
 assert.doesNotMatch(html,/تمت مراجعة المحدد/);
 assert.equal([...html.matchAll(/<input\b[^>]*>/g)].filter(m=>m[0].includes('type="checkbox"')&&m[0].includes('checked=""')).length,4);
 assert.deepEqual(groupReviewCandidates(combined,entries,items.map(i=>i.row_id)),items);
 assert.equal(groupReviewCandidates(combined,{...entries,row3:{error:'blocked'}},items.map(i=>i.row_id)),null);
 assert.match(render({queue:combined,loading:true}),/<button[^>]*disabled=""[^>]*>تأكيد المراجعة والاعتماد للسلة \(4\)<\/button>/);
});

const group33=Array.from({length:33},(_,i)=>({row_id:'salary'+i,batch_id:'batch33',revision:4}));
const staged33=[{id:'batch33',module:'payroll_batches',status:'draft',data:{}},...group33.map(item=>({id:item.row_id,module:'payroll',status:'draft',revision:5,data:{batch_id:item.batch_id,projects_basket_approved_at:'2026-12-20',projects_basket_revision:5}}))];
test('33 salaries leave review only when all current revision stamps confirm the actual basket',()=>{
 assert.equal(confirmedBasketSelection(group33,staged33),true);
 assert.equal(confirmedBasketSelection(group33,staged33.slice(0,-1)),false);
 assert.equal(confirmedBasketSelection(group33,staged33.map(r=>r.id==='salary0'?{...r,revision:6}:r)),false);
 assert.equal(confirmedBasketSelection(group33,staged33.map(r=>r.id==='salary0'?{...r,data:{...r.data,individual_finance_sent_at:'now'}}:r)),false);
});
test('lost POST response after commit reconciles 33 actual rows without a second mutation',async()=>{
 let calls=0,reads=0;
 const result=await reconcileBasketSubmission(group33,async()=>{calls++;throw Error('connection lost')},async()=>{reads++;return reads===1?[]:staged33},{delay:async()=>{},attempts:3});
 assert.equal(calls,1);assert.equal(reads,2);assert.equal(result.submitted,33);assert.equal(result.recovered,true);
});
test('delayed POST can be reconciled from a committed read without waiting for the response',async()=>{
 let calls=0;
 const result=await reconcileBasketSubmission(group33,()=>{calls++;return new Promise(()=>{})},async()=>staged33,{delay:async()=>{},attempts:2});
 assert.equal(result.submitted,33);assert.equal(calls,1);
});
test('unverified outcome locks retry, blocked atomic approval never claims completion',async()=>{
 let calls=0;
 await assert.rejects(reconcileBasketSubmission(group33,async()=>{calls++;return {submitted:33}},async()=>[],{delay:async()=>{},attempts:2}),e=>e.reconcileRequired===true);
 assert.equal(calls,1);
 const blocked=Object.assign(Error('blocked'),{blocked:[{id:'salary0'}]});
 await assert.rejects(reconcileBasketSubmission(group33,async()=>{throw blocked},async()=>{throw Error('must not read')},{delay:()=>new Promise(()=>{}),attempts:2}),e=>e===blocked);
 const html=render({queue:{...queue,stage:true,reconcileRequired:true},error:'لم تصل نتيجة مؤكدة من الخادم'});
 assert.match(html,/إغلاق وتحديث المسير/);
 assert.match(html,/<button[^>]*disabled=""[^>]*>تأكيد المراجعة والاعتماد للسلة \(4\)<\/button>/);
});

test('59 selected salaries stay selected and confirmation shows the actual count until every receipt is available',()=>{
 const list=Array.from({length:59},(_,i)=>({...items[0],row_id:'bulk'+i,employee_name:'اختبار '+i,employee_number:'N'+i}));
 const q={...queue,stage:true,items:list};
 const ready=Object.fromEntries(list.slice(0,40).map(item=>[item.row_id,result(item)]));
 const failed={...ready,...Object.fromEntries(list.slice(40).map(item=>[item.row_id,{error:'تعذر التحميل مؤقتًا'}]))};
 const blocked=render({queue:q,entries:failed,onRetry:()=>{}});
 assert.match(blocked,/تأكيد المراجعة والاعتماد للسلة \(59\)/);
 assert.match(blocked,/<button[^>]*disabled=""[^>]*>تأكيد المراجعة والاعتماد للسلة \(59\)<\/button>/);
 assert.match(blocked,/إعادة تحميل المتعذر \(19\)/);
 assert.match(blocked,/جاهز 40 من 59/);
 const all=Object.fromEntries(list.map(item=>[item.row_id,result(item)]));
 assert.equal(groupReviewCandidates(q,all,list.map(i=>i.row_id)).length,59);
 assert.doesNotMatch(render({queue:q,entries:all}).match(/<button[^>]*>تأكيد المراجعة والاعتماد للسلة \(59\)<\/button>/)[0],/disabled/);
});
test('preview retry handles a transient failure without dropping the row or retrying a business rejection',async()=>{
 let calls=0;
 const value=await fetchPayrollPreviewWithRetry(async()=>{if(++calls===1)throw Object.assign(Error('busy'),{status:503});return result(items[0]);},{delay:async()=>{}});
 assert.equal(calls,2);assert.ok(value.receipt);
 calls=0;await assert.rejects(fetchPayrollPreviewWithRetry(async()=>{calls++;throw Object.assign(Error('changed'),{status:409});},{delay:async()=>{}}),/changed/);assert.equal(calls,1);
 await assert.rejects(fetchPayrollPreviewWithRetry(()=>new Promise(()=>{}),{attempts:1,timeoutMs:5}),/مهلة/);
});
