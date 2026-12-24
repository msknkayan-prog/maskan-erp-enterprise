import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {healthInsuranceAccess,healthInsuranceCompanies,normalizeHealthPolicy,healthPolicyEmployee,healthInsuranceDefaultSelection,healthInsuranceEmployeeProjection,healthInsurancePolicyPlan} from '../lib/health-insurance.mjs';
const a='مسكن الكيان',b='رياح الاعمار';
const admin={role:'admin',companies:'*',projects:'*',permissions:'{}'};
const hr={role:'hr',companies:JSON.stringify([a]),projects:'*',permissions:'{}'};
const employee=(id,company=a,extra={})=>({id,company,module:'employees',revision:2,data:{name:id,code:id,employment_status:'active',sponsorship:'yes',salary:4000,working_company:b,health_insurance_expiry:'2026-12-31',...extra}});
const rows=[employee('one'),employee('two',b),employee('leave',a,{employment_status:'on_leave'}),employee('inactive',a,{employment_status:'inactive'}),employee('outside',a,{sponsorship:'no',sponsor_company:b}),employee('archived',a,{_archived:true}),employee('resigned',a,{resignation_final:true})];
const policy={number:'  H-123  ',insurer:'شركة اختبار',start:'2026-12-01',end:'2027-11-30'};
const build=(extra={})=>healthInsurancePolicyPlan({user:admin,company:a,policy,previous:null,revision:0,employees:rows,selected:[{id:'one',revision:2}],confirmed:true,policyId:'p',today:'2026-12-24',...extra});
test('health insurance company management requires full employee edit scope; assigned HR/managers and other companies are denied',()=>{
 assert.equal(healthInsuranceAccess(admin),true);assert.deepEqual(healthInsuranceCompanies(hr),[a]);
 for(const user of [{role:'finance'},{role:'project_manager'}, {...hr,projects:'["p"]'},{...hr,permissions:'{"assigned_payroll_only":true}'},{...hr,permissions:'{"employees:edit":false}'},{...hr,is_active:false}])assert.equal(healthInsuranceAccess(user),false);
 assert.throws(()=>build({user:hr,company:b}),/403/);
});
test('company policy normalization validates required number and actual ordered Gregorian dates',()=>{
 assert.deepEqual(normalizeHealthPolicy(policy),{...policy,number:'H-123'});
 for(const p of [{...policy,number:''},{...policy,start:'2026-02-30'},{...policy,end:'2026-01-01'}])assert.throws(()=>normalizeHealthPolicy(p));
});
test('bulk update uses employer record rather than working company, protects inactive/archived/resigned and preserves other data',()=>{
 const plan=build();assert.equal(plan.changes.length,1);assert.equal(plan.selected,1);
 const {next}=plan.changes[0];assert.equal(next.health_insurance_expiry,'2027-11-30');assert.equal(next.health_insurance_start,'2026-12-01');assert.equal(next.health_insurance_policy_number,'H-123');assert.equal(next.health_insurance_policy_company,a);assert.equal(next.salary,4000);assert.equal(next.working_company,b);
 assert.equal(rows[0].data.health_insurance_expiry,'2026-12-31');assert.equal(healthPolicyEmployee(rows[1],a),false);assert.equal(healthPolicyEmployee(rows[2],a),true);
 for(const id of ['two','inactive','archived','resigned'])assert.throws(()=>build({selected:[{id,revision:2}]}));
 const e=healthInsuranceEmployeeProjection({...rows[0],data:next});assert.equal(e.policyNumber,'H-123');assert.equal(e.policyStart,'2026-12-01');
 assert.equal(healthInsuranceEmployeeProjection({...rows[0],data:{...next,health_insurance_expiry:'2028-01-01'}}).policyNumber,'');
 assert.equal(healthInsuranceDefaultSelection(healthInsuranceEmployeeProjection(rows[4]),a),false);
 assert.equal(build({selected:[{id:'outside',revision:2}]}).changes.length,1); // explicit verified enrollment only
});
test('stale revisions, duplicate employees, unconfirmed coverage and future/expired applied policies fail; metadata-only save is safe',()=>{
 assert.throws(()=>build({revision:1}));assert.throws(()=>build({selected:[{id:'one',revision:1}]}));assert.throws(()=>build({selected:[{id:'one',revision:2},{id:'one',revision:2}]}));assert.throws(()=>build({confirmed:false}));
 assert.throws(()=>build({today:'2026-11-30'}));assert.throws(()=>build({today:'2027-12-01'}));
 assert.equal(build({selected:[],confirmed:false,today:'2026-11-30'}).changes.length,0);
 const next=build().changes[0].next;assert.equal(build({employees:[{...rows[0],data:next}]}).changes.length,0);
});
test('policy panel is in iqama register and uses authenticated service with revision-bound transactional bulk update and audit',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8'),panel=readFileSync(new URL('../app/health-insurance-policies.tsx',import.meta.url),'utf8'),edge=readFileSync(new URL('../backend/health-insurance.ts',import.meta.url),'utf8'),proxy=readFileSync(new URL('../app/api/[service]/route.ts',import.meta.url),'utf8');
 const start=ui.indexOf("{module==='iqama_register'&&allowed.includes('employees')"),register=ui.slice(start,ui.indexOf("{(module==='overview'||assetWorkspaceActive)",start));
 assert.match(register,/<HealthInsurancePolicies user=\{user\} company=\{company\}/);assert.match(register,/رقم بوليصة التأمين/);
 assert.match(panel,/healthInsuranceDefaultSelection/);assert.match(panel,/confirmed:apply&&confirmed/);assert.match(panel,/حفظ البوليصة فقط/);
 assert.match(proxy,/service==='health-insurance'\?'maskan-health-insurance'/);assert.match(edge,/sessionMember\(claims.session_id,auth.id,auth.email\)/);
 assert.match(edge,/db.transaction\(async\(\)=>/);assert.match(edge,/healthInsuranceCompanies\(user\).includes\(company\)/);
 assert.match(edge,/r.module='employees' AND r.company=\? AND r.revision=x.revision/);assert.match(edge,/health_insurance_employee_updated/);assert.match(edge,/health_insurance_policy_saved/);
 assert.doesNotMatch(edge,/module='payroll'|pay_employee_finance|finance_approve/);
});
