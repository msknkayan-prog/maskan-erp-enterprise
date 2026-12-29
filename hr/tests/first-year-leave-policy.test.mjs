import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as modules from '../lib/modules.mjs';
import * as backend from '../backend/modules.mjs';
const at='2026-07-01',hire_date='2026-01-01';
for(const [label,m] of [['frontend',modules],['backend',backend]]){
 test(label+': accrues through first service year instead of zeroing earned leave',()=>{
  assert.equal(m.annualLeave(hire_date,at).accrued,10.5);
  assert.equal(m.annualLeave(hire_date,'2026-02-01').accrued,1.75);
  assert.equal(m.annualLeave(hire_date,'2027-01-01').accrued,21);
  assert.equal(m.annualLeave('2027-01-01',at).accrued,0);
  assert.equal(m.annualLeave('2024-02-29','2025-02-28').accrued,21);
  assert.equal(m.firstYearLeaveStatus({hire_date:'2024-02-29'},'2025-02-27').anniversary,'2025-02-28');
  assert.equal(m.firstYearLeaveStatus({hire_date:'2024-02-29'},'2025-02-28').firstYear,false);
 });
 test(label+': earned balance and approved paid usage are independent of early permission',()=>{
  const past=[{data:{leave_type:'annual',days:3,paid_days:3,balance_deducted:true}},{data:{leave_type:'sick',days:2,paid_days:2}},{data:{leave_type:'annual',days:5,paid_days:0,unpaid_days:5}}];
  const data={hire_date,opening_leave_confirmed:'yes',opening_leave:'2'};
  const a=m.employeeLeaveBalanceSummary(data,past,at);
  assert.equal(a.accrued,10.5);assert.equal(a.entitled,12.5);assert.equal(a.used,3);assert.equal(a.remaining,9.5);assert.equal(a.available,0);assert.equal(a.policy,'after_year');
  const b=m.employeeLeaveBalanceSummary({...data,first_year_leave_policy:'allow_early'},past,at);
  assert.equal(b.available,9);assert.equal(b.remaining,a.remaining);assert.equal(b.entitled,a.entitled);
  assert.equal(data.opening_leave,'2');assert.equal(m.employeeLeaveBalanceSummary(data,past,'2027-01-01').available,20);
 });
 test(label+': policy blocks only early scheduling, not calendar-anniversary dates',()=>{
  const data={hire_date};
  assert.throws(()=>m.assertFirstYearLeaveAllowed(data,at,at),/مدير المشروع/);
  assert.doesNotThrow(()=>m.assertFirstYearLeaveAllowed({...data,first_year_leave_policy:'allow_early'},at,at));
  assert.doesNotThrow(()=>m.assertFirstYearLeaveAllowed(data,'2027-01-01',at));
  assert.doesNotThrow(()=>m.assertFirstYearLeaveAllowed(data,'2027-02-01','2027-01-02'));
 });
 test(label+': future contract dates do not accelerate first-year accrual, opening/manual balances are preserved',()=>{
  const d={hire_date,contract_expiry_mode:'manual',contract_expiry:'2027-01-01',opening_leave_confirmed:'yes',opening_leave:'2'};
  assert.equal(m.leaveAccrualAsOf(d,at),at);assert.equal(m.employeeLeaveBalanceSummary(d,[],at).entitled,12.5);
  assert.equal(m.employeeLeaveBalanceSummary({hire_date,leave_balance_mode:'manual',manual_leave_entitlement:'8'},[],at).entitled,8);
 });
}
test('server scopes and audits persisted policy separately from general employee updates',()=>{
 const server=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.match(server,/body\.action==='set_first_year_leave_policy'/);
 assert.match(server,/!visible\(u,employee,directory\)\|\|!canSetFirstYearLeavePolicy/);
 assert.match(server,/managerRegisterIncludes\(u,employee,employeeManagerAssignment\(employee,records\)\)/);
 assert.match(server,/first_year_leave_policy_changed/);
 assert.match(server,/delete data\.first_year_leave_policy/);
 assert.match(server,/employee_leave_summary:employeeLeaveBalanceSummary/);
 assert.match(server,/assertFirstYearLeaveAllowed\(e,start\)/);
});
test('register and leave request show safe summary, policy, and manager control',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const register=readFileSync(new URL('../lib/employee-register.mjs',import.meta.url),'utf8');
 assert.match(ui,/set_first_year_leave_policy/);
 assert.match(ui,/can_set_first_year_leave_policy/);
 assert.match(ui,/firstYearPolicyControl/);
 assert.match(ui,/employee_leave_summary/);
 assert.match(register,/first_year_leave_policy/);
});
