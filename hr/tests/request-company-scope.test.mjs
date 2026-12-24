import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {employeeRequestModules,isEmployeeRequestModule,requestEmployeeMatchesCompany,requestEmployeeRecord,requestDisplayCompany,requestMatchesCompany,leaveRequestEmployees} from '../lib/request-company-scope.mjs';
const sponsor='شركة احواض الطاقة',work='مسكن الكيان',other='شركة البلد المتحدة',companies=[sponsor,work,other];
const emp=(id,company,working,sponsorCompany,extra={})=>({id,module:'employees',company,data:{working_company:working,sponsor_company:sponsorCompany},...extra});
const request=(module,id,company=work,extra={})=>({id,module,company,data:{employee_id:'e1',...extra}});
test('all employee request modules group on sponsor even when recorded work company differs',()=>{
 const employee=emp('e1',sponsor,work,sponsor);
 assert.equal(requestEmployeeMatchesCompany(employee,'',companies),true);
 const records=[employee,...employeeRequestModules.map((m,i)=>request(m,'r'+i))];
 const idx=new Map(records.map(r=>[r.id,r]));
 for(const r of records.slice(1)){
  assert.equal(requestDisplayCompany(r,idx,companies),sponsor,r.module);
  assert.equal(requestMatchesCompany(r,sponsor,idx,companies),true,r.module);
  assert.equal(requestMatchesCompany(r,work,idx,companies),false,r.module);
  assert.equal(r.company,work);
 }
 for(const module of ['payroll','payroll_batches','vehicles','office_rents','projects']){
  const r=request(module,'other');
  assert.equal(isEmployeeRequestModule(module),false);
  assert.equal(requestDisplayCompany(r,idx,companies),work);
 }
});
test('linked returns, leave dues and repayments resolve employee without moving source records',()=>{
 const employee=emp('e1',sponsor,work,sponsor);
 const leave=request('leave','l',work),advance=request('advances','a',other);
 const ret={id:'r',module:'returns',company:work,data:{leave_id:'l'}};
 const due={id:'d',module:'leave_dues',company:work,data:{leave_id:'l'}};
 const pay={id:'p',module:'repayments',company:other,data:{advance_id:'a'}};
 const opening={id:'o',module:'repayments',company:other,data:{_opening_employee_id:'e1'}};
 const idx=new Map([employee,leave,advance,ret,due,pay,opening].map(r=>[r.id,r]));
 for(const r of [ret,due,pay,opening]){assert.equal(requestEmployeeRecord(r,idx).id,'e1');assert.equal(requestDisplayCompany(r,idx,companies),sponsor);}
 assert.equal(pay.company,other);
});
test('authorized employee filtering and fallback do not expose hidden or missing personnel',()=>{
 const employee=emp('e1',sponsor,work,sponsor,{in_manager_register:false});
 const idx=new Map([[employee.id,employee]]);
 assert.equal(requestEmployeeMatchesCompany(employee,sponsor,companies,'e1'),false);
 assert.equal(requestDisplayCompany(request('leave','l',other),idx,companies),other);
 assert.equal(requestDisplayCompany(request('leave','u',other,{employee_id:'missing',employee_snapshot:{sponsor_company:sponsor}}),new Map(),companies),sponsor);
 assert.equal(requestDisplayCompany(request('leave','u',other,{employee_id:'missing',employee_snapshot:{working_company:sponsor}}),new Map(),companies),other);
});
test('forms and inbox use shared projection; save ownership, loan accounting and payroll scopes stay separate',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 for(const marker of ['isEmployeeRequestModule(r.module)?requestDisplayCompany','requestEmployeeMatchesCompany(r,edit.requestCompanyFilter||edit.company,companies','requestMatchesCompany(r,company,requestRecordIndex,companies)','const recordCompany=employee?.company||edit.company','company:recordCompany,data:next','advanceRepaymentCompany(advance','availableReturnLeaves(rows,\'\').filter','requestEmployeeMatchesCompany(employee,company,companies)','const summaryLoans=allAdvances.filter(a=>requestMatchesCompany','const repayments=rows.filter(r=>r.module===\'repayments\'&&!r.data?._deleted&&requestMatchesCompany','canonicalCompany(r.data?.working_company||r.company)===payrollCompany'])assert.ok(ui.includes(marker),marker);
});

test('leave directory shows active sponsored staff without any saved leave requests and opens an unsaved form',()=>{
 const employees=Array.from({length:6},(_,i)=>emp('active'+i,sponsor,i===5?sponsor:work,sponsor,{status:'active'}));
 const draft=emp('draft',sponsor,sponsor,sponsor,{status:'draft'}), inactive=emp('inactive',sponsor,sponsor,sponsor,{status:'inactive'}), hidden=emp('hidden',sponsor,work,sponsor,{status:'active',in_manager_register:false});
 const all=[...employees,draft,inactive,hidden];
 assert.equal(leaveRequestEmployees(all,sponsor,companies).length,6);
 assert.equal(leaveRequestEmployees(all,work,companies).length,0);
 assert.equal(leaveRequestEmployees(all,'',companies).length,6);
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 for(const marker of ['الموظفون النشطون — رفع طلب إجازة','leaveRequestEmployees(rows,company,companies)','startEditWithEmployee(null,e)','requestCompanyFilter:employeeSponsorshipCompany(leaveEmployee,companies)','setEdit({company:recordCompany,requestCompanyFilter:employeeSponsorshipCompany(leaveEmployee,companies),data:defaultData})'])assert.ok(ui.includes(marker),marker);
});
