import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {employeeManagerAssignment,managerStaffOverview,effectiveEmployeeManagerDisplay,displayedEmployeeAssignment} from '../lib/employee-manager-scope.mjs';
const company='مسكن الكيان',owner='ahmed@example.test',direct='ismail@example.test';
const p={id:'p',module:'projects',company,data:{name:'مشروع الرمال',manager_email:owner,manager_name:'محمد أحمد'}};
const dir={id:'d',module:'project_managers',company,data:{email:direct,name:'محمد إسماعيل سليمان إسحاق'}};
const employee=(id,manager,extra={})=>({id,module:'employees',company,status:'draft',data:{name:id,employment_status:'active',project_id:'p',manager_email:manager,...extra}});
const workers=[employee('40037',direct),employee('40117',direct),employee('30026',direct),employee('other',owner),employee('legacy',''),employee('unassigned','',{_manager_assignment_excluded:true}),employee('unresolved','',{manager:'غير معروف'}),employee('inactive',direct,{employment_status:'inactive'})];
test('independent assignment overrides project ownership in manager roster, without changing the project',()=>{
 const rows=[p,dir,...workers,workers[0]];
 const a=managerStaffOverview(rows,owner,company,'2026-12-20'),b=managerStaffOverview(rows,direct,company,'2026-12-20');
 assert.equal(a.ownedCount,1);assert.equal(a.employeeCount,2);assert.deepEqual(a.groups[0].staff.map(e=>e.id),['other','legacy']);
 assert.equal(b.ownedCount,0);assert.equal(b.independentCount,1);assert.equal(b.employeeCount,3);assert.deepEqual(b.groups[0].staff.map(e=>e.id),['40037','40117','30026']);
 assert.equal(p.data.manager_email,owner);
});
test('authoritative display assignment respects scope, and projections never affect server assignment',()=>{
 const e={...workers[0],current_employee_manager_email:direct,current_employee_manager_name:dir.data.name};
 const stub={...workers[1],in_manager_register:false};
 const rows=[p,dir,e,stub];
 assert.equal(managerStaffOverview(rows,direct,company).employeeCount,1);
 assert.equal(managerStaffOverview(rows,direct,'رياح الاعمار').employeeCount,0);
 const projected={...e,current_employee_manager_email:owner};
 assert.equal(displayedEmployeeAssignment(projected,rows).email,owner);
 assert.equal(employeeManagerAssignment(projected,rows).email,direct);
});
test('employee manager label does not incorrectly fall back to project owner',()=>{
 const rows=[p,dir,...workers];
 assert.equal(effectiveEmployeeManagerDisplay(employeeManagerAssignment(workers[0],rows),rows),dir.data.name);
 assert.equal(effectiveEmployeeManagerDisplay(employeeManagerAssignment(workers[5],rows),rows),'غير مخصص');
 assert.match(effectiveEmployeeManagerDisplay(employeeManagerAssignment(workers[6],rows),rows),/غير مرتبط بحساب/);
 assert.equal(effectiveEmployeeManagerDisplay(employeeManagerAssignment(workers[0],rows),rows,()=> 'الاسم الكامل'), 'الاسم الكامل');
});
test('both ERP and manager register use effective assignment',()=>{
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8'),ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 assert.ok(erp.includes('current_employee_manager_name:name,current_project_manager_name:name'));
 assert.ok(erp.includes('r.in_manager_register===false)return r'));
 assert.ok(ui.includes('managerStaffOverview(rows,row.data?.email,row.company,saudiDate())'));
 assert.ok(ui.includes('المدير المباشر الحالي'));
 assert.ok(!ui.includes('assignedProjects.some(p=>p.id===e.data?.project_id)'));
});

