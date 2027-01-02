import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {canGenerateMonthlyPayroll,payrollGenerationCompanies,payrollGenerationTargetAvailable} from '../lib/payroll-generation-access.mjs';
import {permission,requestApprovalOwners,companies} from '../lib/modules.mjs';
const member=(role,email,permissions={},scope='*')=>({role,email,is_active:true,permissions,companies:scope});
const gm=member('admin',requestApprovalOwners.projects_director.email);
const finance=member('finance',requestApprovalOwners.finance.email,{'cost_changes:edit':false,'payroll:edit':true,'payroll:view':true,'payroll_batches:view':true});
test('only the designated active general manager and finance actor may generate payroll',()=>{
 assert.equal(canGenerateMonthlyPayroll(gm,permission),true);
 assert.equal(canGenerateMonthlyPayroll(finance,permission),true);
 assert.equal(canGenerateMonthlyPayroll({...finance,role:'project_manager'},permission),true);
 for(const role of ['project_manager','projects_director','administrative_assistant','hr','admin','finance','employee']){
  assert.equal(canGenerateMonthlyPayroll(member(role,'other@example.test',{'payroll:edit':true,'cost_changes:edit':true}),permission),false,role);
 }
 assert.equal(canGenerateMonthlyPayroll({...finance,is_active:false},permission),false);
 assert.equal(canGenerateMonthlyPayroll({...finance,permissions:{'payroll:edit':false}},permission),false);
 assert.equal(canGenerateMonthlyPayroll({...finance,permissions:{'salary_data:view':false}},permission),false);
 assert.equal(canGenerateMonthlyPayroll(null,permission),false);
});
test('generation is limited to current month, company scope and existing batch guard',()=>{
 const co=companies[0],second=companies[1],limited=member('finance',requestApprovalOwners.finance.email,{},JSON.stringify([co]));
 assert.deepEqual(payrollGenerationCompanies(limited),[co]);
 assert.deepEqual(payrollGenerationCompanies(finance),companies);
 assert.deepEqual(payrollGenerationCompanies({...limited,companies:'invalid'}),[]);
 const context={month:'2027-01',currentMonth:'2027-01',authorizedCompanies:[co],batches:[]};
 assert.equal(payrollGenerationTargetAvailable({...context,company:'__all__'}),true);
 assert.equal(payrollGenerationTargetAvailable({...context,company:co}),true);
 assert.equal(payrollGenerationTargetAvailable({...context,company:second}),false);
 assert.equal(payrollGenerationTargetAvailable({...context,company:co,month:'2026-12'}),false);
 assert.equal(payrollGenerationTargetAvailable({...context,company:co,batches:[{module:'payroll_batches',company:co,data:{month:'2027-01'}}]}),false);
});
test('UI and backend use same restricted generation gate and finance working-company selector',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const backend=readFileSync(new URL('../backend/payroll-cycle.ts',import.meta.url),'utf8');
 const erp=readFileSync(new URL('../backend/erp.ts',import.meta.url),'utf8');
 assert.ok(ui.includes('const canGeneratePayroll=canGenerateMonthlyPayroll(user,permission)'));
 assert.ok(ui.includes("if(!canGeneratePayroll){notify("));
 assert.ok(ui.includes('canGeneratePayroll&&payrollMonth===ksaMonth&&<button'));
 assert.ok(ui.includes('company:generationCompany,month:payrollMonth'));
 assert.ok(ui.includes('شركة العمل للتوليد'));
 assert.ok(backend.includes("const generationAllowed=action==='generate'&&canGenerateMonthlyPayroll(u,permission)"));
 assert.ok(backend.includes("if(action==='generate'&&!generationAllowed)return err("));
 assert.ok(backend.includes("!limitedUpdate&&!generationAllowed"));
 assert.ok(backend.includes("companies.filter(co=>allowed(u,co))"));
 assert.ok(backend.includes("if(month!==monthKsa())"));
 assert.ok(erp.includes("if(mod==='payroll_batches'&&!body.id)throw Error("));
});

test('current Saudi month is initialized before the authorized payroll generation check',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const month=ui.match(/^const ksaMonth=.*$/m);
 const availability=ui.match(/^const generationAvailable=.*$/m);
 assert.ok(month&&availability,'payroll generation declarations must exist');
 assert.ok(month.index<availability.index,'ksaMonth must be initialized before generationAvailable (authorized users previously entered the temporal dead zone)');
});
