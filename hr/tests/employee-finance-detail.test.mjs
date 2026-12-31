import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {employeeFinancialDetailAccess,payrollFinancialBreakdown,employeeFinancialRecords,leaveRequestFinancialAccess,leaveRequestFinancialContext} from '../lib/employee-finance-detail.mjs';
import {requestApprovalOwners} from '../lib/modules.mjs';
test('read-only financial detail is authorized for designated Finance and GM with all view permissions',()=>{
 const finance={role:'finance',email:requestApprovalOwners.finance.email,is_active:true};
 const gm={role:'admin',email:requestApprovalOwners.projects_director.email,is_active:true};
 assert.equal(employeeFinancialDetailAccess(finance,()=>true,()=>true),true);assert.equal(employeeFinancialDetailAccess(gm,()=>true,()=>true),true);
 assert.equal(employeeFinancialDetailAccess({...finance,role:'hr'},()=>true,()=>true),false);
 assert.equal(employeeFinancialDetailAccess({...finance,email:'other@invalid.test'},()=>true,()=>true),false);
 assert.equal(employeeFinancialDetailAccess(finance,()=>false,()=>true),false);assert.equal(employeeFinancialDetailAccess(finance,()=>true,(_,m)=>m!=='payroll'),false);
});
test('stored financial totals reconcile exactly, one-off and manual deductions are subsets, not counted twice',()=>{
 const r=payrollFinancialBreakdown({data:{salary:5000,basic:3250,housing:1250,transport:500,bonus:100,extra_allowance:100,overtime:50,absence_deduction:50,advance_deduction:500,unscheduled_advance_deduction:100,scheduled_deduction:200,deductions:400,finance_additional_deduction:250,net:4100,bank_amount:3000,cash_amount:1100}});
 assert.equal(r.earned,525000);assert.equal(r.deduct,115000);assert.equal(r.net,410000);assert.equal(r.netMatches,true);assert.equal(r.splitMatches,true);
});
test('correctly recognizes rounded payout and missing or inconsistent recorded data',()=>{
 const r=payrollFinancialBreakdown({data:{salary:5000,absence_deduction:0.37,net:5000,bank_amount:3000,cash_amount:2000,payout_rounding:{net_before:4999.63,adjustment:0.37}}});assert.equal(r.netMatches,true);assert.equal(r.rounding,37);
 assert.equal(payrollFinancialBreakdown({data:{}}).netMatches,null);assert.equal(payrollFinancialBreakdown({data:{salary:100,net:90,bank_amount:40,cash_amount:40}}).splitMatches,false);
});
test('employee records scoped to exact identifier, planned deductions not considered paid, missing read grant prevents showing balances',()=>{
 const r=(module,id,data,status='draft')=>({id,module,company:'A',status,data});
 const rows=[r('employees','emp',{name:'A'}),r('employees','other',{name:'A'}),r('advances','loan',{employee_id:'emp',amount:2000,paid_at:'2026-11-01'},'paid'),r('advances','otherLoan',{employee_id:'other',amount:9000,paid_at:'2026-11-01'},'paid'),r('repayments','rep',{advance_id:'loan',amount:500}),r('payroll_batches','paid',{},'paid'),r('payroll_batches','open',{}),r('payroll','p1',{employee_id:'emp',batch_id:'paid',paid_at:'2026-11-30',month:'2026-11',scheduled_deduction_allocations:[{deduction_id:'sched',amount:100}]}),r('payroll','p2',{employee_id:'emp',batch_id:'open',month:'2026-12',scheduled_deduction_allocations:[{deduction_id:'sched',amount:100}]}),r('scheduled_deductions','sched',{employee_id:'emp',amount:500,projects_approval_decision:'approve'},'approved')];
 const result=employeeFinancialRecords(rows,'emp',{advances:true,repayments:true,scheduled:true});
 assert.equal(result.payroll.length,2);assert.equal(result.loans.length,1);assert.equal(result.loans[0].balance,150000);assert.equal(result.scheduled[0].balance,40000);assert.equal(employeeFinancialRecords(rows,'emp',{advances:true}).loans[0].balance,null);assert.equal(employeeFinancialRecords(rows,'emp',{}).loans.length,0);
});
test('all financial review uses a view-only modal with no mutation or hidden network access',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8'),f=readFileSync(new URL('../app/finance-disbursement.tsx',import.meta.url),'utf8'),d=readFileSync(new URL('../app/employee-financial-details.tsx',import.meta.url),'utf8');
 assert.match(ui,/financeEmployeeDetails&&financialDetailsAllowed\(\)/);assert.doesNotMatch(f.slice(f.indexOf('className="finance-notice-toolbar"'),f.indexOf('{noticeWorkspaceOpen&&')),/البيانات المالية للموظفين/);assert.match(f,/onFinancialDetails\(row\)/);assert.match(d,/صافي الراتب المحفوظ/);assert.doesNotMatch(d,/fetch\(|onSubmit=|method:\s*['"]POST/);
});

test('leave finance annex is restricted to designated finance and requires separate print permission',()=>{
 const finance={role:'finance',email:requestApprovalOwners.finance.email,is_active:true};
 const gm={role:'admin',email:requestApprovalOwners.projects_director.email,is_active:true};
 assert.equal(leaveRequestFinancialAccess(finance,()=>true,()=>true),true);
 assert.equal(leaveRequestFinancialAccess(gm,()=>true,()=>true),false);
 assert.equal(leaveRequestFinancialAccess(finance,()=>true,(_,m)=>m!=='leave'),false);
 assert.equal(leaveRequestFinancialAccess(finance,(_,m,a)=>a!=='print',()=>true,{print:true}),false);
 assert.equal(leaveRequestFinancialAccess(finance,(_,m,a)=>a!=='print',()=>true),true);
});
test('leave financial details use exact stored request and employee; show start month and newest available month without merging pay amounts',()=>{
 const r=(module,id,data,status='approved',company='A')=>({id,module,company,status,data});
 const request=r('leave','l',{employee_id:'e',start:'2026-11-09'});
 const rows=[request,r('employees','e',{salary:5000}),r('employees','someone',{salary:9000}),r('payroll','p1',{employee_id:'e',month:'2026-11',salary:5000}),r('payroll','p2',{employee_id:'e',month:'2026-12',salary:5000}),r('payroll','p3',{employee_id:'e',month:'2026-10'}),r('payroll','other',{employee_id:'someone',month:'2026-12'}),r('leave_dues','due',{leave_id:'l',employee_id:'e',net:6000}),r('leave_dues','old',{leave_id:'other',employee_id:'e',net:100}),r('leave_dues','unrelated',{employee_id:'someone',leave_id:'other',net:9999})];
 const ctx=leaveRequestFinancialContext(rows,{...request,data:{...request.data,employee_id:'someone'}},{dues:true});
 assert.equal(ctx.ledger.employee.id,'e');assert.equal(ctx.requestMonth,'2026-11');assert.deepEqual(ctx.payroll.map(x=>x.row.id),['p2','p1']);assert.deepEqual(ctx.currentDues.map(x=>x.id),['due']);assert.deepEqual(ctx.otherDues.map(x=>x.id),['old']);
 assert.equal(leaveRequestFinancialContext(rows,{...request,company:'B'},{dues:true}),null);
 assert.equal(leaveRequestFinancialContext(rows,request,{}).currentDues.length,0);
});
