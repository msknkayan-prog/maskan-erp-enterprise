import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {payrollSubmissionNotices,groupPayrollSubmissionNotices} from '../lib/payroll-submission-notices.mjs';
import {magdiGeneralManagerEmail} from '../lib/project-manager-roster.mjs';
const month='2026-12',manager='manager@example.invalid',other='other@example.invalid';
const batch={module:'payroll_batches',id:'b',company:'A',status:'draft',revision:1,data:{month}};
const employee=(id,owner,company='A')=>({id,module:'employees',code:'E-'+id,company,in_manager_register:true,current_employee_manager_email:owner,current_employee_manager_name:owner===manager?'مدير أول':'مدير آخر',data:{name:'موظف '+id,working_company:company}});
const salary=(id,employeeId,extra={})=>({id,module:'payroll',company:'A',status:'draft',revision:2,assigned_for_review:true,payroll_employee_eligible:true,current_employee_manager_name:'مدير أول',data:{employee_id:employeeId,batch_id:'b',month,employee_number:'E-'+employeeId,employee_name:'اسم سابق',...extra}});
const rows=[batch,employee('one',manager),employee('two',other),employee('sent',manager),employee('basket',manager),employee('paid',manager),employee('returned',manager),employee('gm',magdiGeneralManagerEmail),employee('invalid',manager),employee('unassigned',''),employee('excluded',manager),
 salary('p1','one'),{...salary('p2','two'),assigned_for_review:false},
 salary('p3','sent',{manager_projects_sent_at:'2026-12-20'}),
 salary('p4','basket',{projects_basket_approved_at:'2026-12-20'}),
 salary('p5','paid',{paid_at:'2026-12-20'}),
 salary('p6','returned',{manager_projects_returned_at:'2026-12-20'}),
 salary('p7','gm'),{...salary('p8','invalid'),payroll_employee_eligible:false},
 {...salary('p9','unassigned'),assigned_for_review:false},salary('p10','excluded',{excluded:true})];
const admin={email:'admin@example.invalid',role:'admin'};
const own={email:manager,role:'project_manager'};
const monitor=(data=rows)=>payrollSubmissionNotices({rows:data,month,user:admin,canMonitorAll:true});
test('general supervisory notice lists only assigned current-month unsent salaries, grouped by actual owner',()=>{
 const result=monitor();
 assert.deepEqual(result.map(x=>x.id).sort(),['p1','p2','p6']);
 assert.equal(result.find(x=>x.id==='p1').employeeName,'موظف one');assert.equal(result.find(x=>x.id==='p1').employeeNumber,'E-one');
 assert.equal(result.find(x=>x.id==='p6').status,'أعيد للمدير · بانتظار إعادة الإرسال');
 assert.equal(groupPayrollSubmissionNotices(result).length,2);
 assert.equal(groupPayrollSubmissionNotices(result).find(g=>g.managerEmail===manager).items.length,2);
 assert.ok(result.every(n=>!('net' in n)&&!('salary' in n)));
});
test('manager scope is restricted by both current assignment and server assigned_for_review flag',()=>{
 const result=payrollSubmissionNotices({rows,month,user:own,canMonitorOwn:true});
 assert.deepEqual(result.map(n=>n.id).sort(),['p1','p6']);
 const mismatch=rows.map(r=>r.id==='p2'?{...r,assigned_for_review:true}:r);
 assert.deepEqual(payrollSubmissionNotices({rows:mismatch,month,user:own,canMonitorOwn:true}).map(n=>n.id).sort(),['p1','p6']);
 assert.deepEqual(payrollSubmissionNotices({rows,month,user:own}),[]);
 assert.deepEqual(payrollSubmissionNotices({rows,month,user:{...own,is_active:false},canMonitorOwn:true}),[]);
});
test('reminder disappears on individual submission, finance handoff, whole-company closure, and assignment change',()=>{
 const changed=rows.map(r=>r.id==='p1'?{...r,data:{...r.data,manager_projects_sent_at:'now'}}:r);
 assert.ok(!monitor(changed).some(n=>n.id==='p1'));
 const finance=rows.map(r=>r.id==='p1'?{...r,data:{...r.data,individual_finance_sent_at:'now'}}:r);
 assert.ok(!monitor(finance).some(n=>n.id==='p1'));
 assert.equal(monitor(rows.map(r=>r.id==='b'?{...r,status:'finance_review'}:r)).length,0);
 const transferred=rows.map(r=>r.id==='one'?{...r,current_employee_manager_email:other,current_employee_manager_name:'مدير آخر'}:r);
 assert.ok(!payrollSubmissionNotices({rows:transferred,month,user:own,canMonitorOwn:true}).some(n=>n.id==='p1'));
 assert.equal(monitor(transferred).find(n=>n.id==='p1').managerEmail,other);
});
test('notices do not duplicate an employee or include closed, ungenerated, wrong-month or wrong-company rows',()=>{
 const duplicate=salary('p1-dup','one');
 assert.equal(monitor([...rows,duplicate]).filter(n=>n.employeeId==='one').length,1);
 assert.ok(!monitor([...rows,{...duplicate,data:{...duplicate.data,manager_projects_sent_at:'now'}}]).some(n=>n.employeeId==='one'));
 assert.equal(payrollSubmissionNotices({rows,month:'2026-11',user:admin,canMonitorAll:true}).length,0);
 assert.equal(monitor(rows.map(r=>r.id==='b'?{...r,status:'projects_review'}:r)).length,1); // only explicitly returned salary
 assert.ok(!monitor(rows.map(r=>r.id==='one'?{...r,data:{...r.data,working_company:'B'}}:r)).some(n=>n.id==='p1'));
});
test('actual notice card has an employee link, canonical name and grouped count, and no pay amounts',()=>{
 const url=new URL('../app/payroll-submission-notices.tsx',import.meta.url),code=ts.transpileModule(readFileSync(url,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const module={exports:{}};new Function('require','module','exports',code)(createRequire(url),module,module.exports);
 const html=renderToStaticMarkup(React.createElement(module.exports.PayrollSubmissionNotices,{notices:monitor(),month,monitorAll:true,onOpen:()=>{}}));
 assert.match(html,/رواتب لم تُرسل إلى إدارة المشاريع/);assert.match(html,/3 موظف/);assert.match(html,/فتح المسير/);assert.match(html,/موظف one/);assert.doesNotMatch(html,/اسم سابق|صافي الراتب/);
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.match(ui,/notificationCount=notificationRows.length/);
 assert.match(ui,/payrollSubmissionNoticeAccess&&payrollUnsentNotices.length>0&&<PayrollSubmissionNotices/);
 assert.match(ui,/setPayrollRegisterSearch\(item.employeeNumber\|\|item.employeeName\)/);
 assert.match(ui,/month:ksaMonth,user,canMonitorAll:canMonitorAllPayrollNotices/);
});
