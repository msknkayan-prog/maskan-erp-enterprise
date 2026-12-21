import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {payrollSelectionKey,dispatchPayrollSelection} from '../lib/manager-actions.mjs';

function loadComponent(path){
 const url=new URL(path,import.meta.url);
 const code=ts.transpileModule(readFileSync(url,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const module={exports:{}};
 new Function('require','module','exports',code)(createRequire(url),module,module.exports);
 return module.exports;
}
const {ManagerGroupReviewPanel,UnifiedPayrollBasket}=loadComponent('../app/manager-actions.tsx');
const {PayrollSelectionBar,PayrollPreviewDialog}=loadComponent('../app/payroll-preview-review.tsx');
const rows=['a','b'].map(id=>({id,revision:3,company:'A',data:{batch_id:'b',net:1000,employee_name:id,manager_projects_sent_at:'2026-12-20'}}));
const selection=rows.map(payrollSelectionKey),none=()=>false,all=()=>true,noop=()=>{};
const buttons=html=>[...html.matchAll(/<button\b[^>]*>[^<]*<\/button>/g)].map(x=>x[0]);
const approval=html=>buttons(html).filter(b=>b.includes('مراجعة واعتماد المحدد للسلة'));
test('actual manager group renders exactly one enabled collective approval at zero reviewed, with preview and approval combined',()=>{
 const props={items:rows,identity:r=>({name:r.id,number:r.id}),saving:false,canApprove:true,onApprove:noop,onReject:noop,onReview:()=>null,selection,onSelectionChange:noop,isReviewed:none,onPreviewSelection:noop};
 const html=renderToStaticMarkup(React.createElement(ManagerGroupReviewPanel,props));
 assert.equal(approval(html).length,1);assert.doesNotMatch(approval(html)[0],/disabled/);
 assert.doesNotMatch(html,/اعتماد جماعي للمراجعين/);
 const preview=buttons(html).find(b=>b.includes('فتح بيانات المحدد للمراجعة'));
 assert.equal(preview,undefined);
 assert.match(html,/تأكيد واحد يراجع الرواتب ويضيفها للسلة/);
 const empty=renderToStaticMarkup(React.createElement(ManagerGroupReviewPanel,{...props,selection:[]}));
 assert.match(approval(empty)[0],/disabled/);
 const complete=renderToStaticMarkup(React.createElement(ManagerGroupReviewPanel,{...props,isReviewed:all}));
 assert.doesNotMatch(approval(complete)[0],/disabled/);
});
test('actual company register keeps approval actionable before review and routes selected rows without implicit additions',()=>{
 const html=renderToStaticMarkup(React.createElement(PayrollSelectionBar,{items:rows,selected:rows,selection,ready:none,canStage:true,saving:false,onSelectAll:noop,onSelectReviewed:noop,onClear:noop,onReview:noop,onStage:noop}));
 assert.equal(approval(html).length,1);assert.doesNotMatch(approval(html)[0],/disabled/);assert.doesNotMatch(html,/فتح بيانات المحدد/);
 let actions=[];
 dispatchPayrollSelection(rows.slice(0,1),none,false,keys=>actions.push(['preview',keys]),keys=>actions.push(['stage',keys]));
 dispatchPayrollSelection(rows.slice(0,1),all,false,keys=>actions.push(['preview',keys]),keys=>actions.push(['stage',keys]));
 dispatchPayrollSelection([],all,false,keys=>actions.push(['preview',keys]),keys=>actions.push(['stage',keys]));
 assert.deepEqual(actions,[['preview',[selection[0]]],['stage',[selection[0]]]]);
});
test('actual preview shows error recovery and prevents confirming an unfetched or errored salary',()=>{
 const base={queue:{index:0,kind:'projects',items:rows},saving:false,loading:false,preview:null,onConfirm:noop,onSkip:noop,onClose:noop,onRetry:noop,onRefresh:noop};
 const html=renderToStaticMarkup(React.createElement(PayrollPreviewDialog,{...base,error:'تعذر تحميل البيانات'}));
 assert.match(html,/إعادة تحميل المعاينة/);assert.match(html,/إغلاق وتحديث المسير/);
 assert.match(buttons(html).find(b=>b.includes('تمت المراجعة · التالي')),/disabled/);
 const preview={employee_name:'موظف اختباري',employee:{basic:3000},salary:{net:1000},month:'2026-12',company:'A'};
 const ready=renderToStaticMarkup(React.createElement(PayrollPreviewDialog,{...base,preview,error:''}));
 assert.match(ready,/موظف اختباري/);assert.doesNotMatch(buttons(ready).find(b=>b.includes('تمت المراجعة · التالي')),/disabled/);
});

test('unified basket exposes a single combined send action and retains select-all and clear controls',()=>{
 const html=renderToStaticMarkup(React.createElement(UnifiedPayrollBasket,{items:rows,stateOf:()=> 'approved',identity:r=>({name:r.id,number:r.id}),managerName:()=> 'مدير',saving:false,canApprove:true,canNotifyExecutive:true,onSend:noop,onReturn:noop}));
 const actions=buttons(html).filter(b=>b.includes('إرسال المحدد للمالية'));
 assert.equal(actions.length,1);
 assert.match(actions[0],/إشعار المدير التنفيذي/);
 assert.match(actions[0],/disabled/);
 assert.match(html,/تحديد الكل \(2\)/);
 assert.doesNotMatch(html,/إرسال الكل حسب الفلتر|مشاركة المسير عبر واتساب|>إرسال للمالية<\/button>/);
 const restricted=renderToStaticMarkup(React.createElement(UnifiedPayrollBasket,{items:rows,stateOf:()=> 'approved',identity:r=>({name:r.id,number:r.id}),managerName:()=> 'مدير',saving:false,canApprove:true,canNotifyExecutive:false,onSend:noop,onReturn:noop}));
 assert.doesNotMatch(restricted,/إشعار المدير التنفيذي/);
});
