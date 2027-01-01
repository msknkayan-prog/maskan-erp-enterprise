import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {healthInsuranceAccess,healthInsuranceCompanies,healthInsuranceNoticeCompanies,healthInsurancePolicyReminders,healthInsuranceDashboardSummary,normalizeHealthPolicy,healthPolicyEmployee,healthInsuranceDefaultSelection,healthInsuranceEmployeeProjection,healthInsurancePolicyPlan} from '../lib/health-insurance.mjs';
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
 for(const id of ['two','inactive','archived','resigned','outside'])assert.throws(()=>build({selected:[{id,revision:2}]}));
 const e=healthInsuranceEmployeeProjection({...rows[0],data:next});assert.equal(e.policyNumber,'H-123');assert.equal(e.policyStart,'2026-12-01');
 assert.equal(healthInsuranceEmployeeProjection({...rows[0],data:{...next,health_insurance_expiry:'2028-01-01'}}).policyNumber,'');
 assert.equal(healthInsuranceDefaultSelection(healthInsuranceEmployeeProjection(rows[4]),a),false);
 assert.throws(()=>build({selected:[{id:'outside',revision:2}]})); // company policy is limited to its own sponsorship
 assert.equal(healthInsuranceDefaultSelection({...healthInsuranceEmployeeProjection(rows[4]),policyId:'p'},a,'p'),false);
});
test('stale revisions, duplicate employees, unconfirmed coverage and future/expired applied policies fail; metadata-only save is safe',()=>{
 assert.throws(()=>build({revision:1}));assert.throws(()=>build({selected:[{id:'one',revision:1}]}));assert.throws(()=>build({selected:[{id:'one',revision:2},{id:'one',revision:2}]}));assert.throws(()=>build({confirmed:false}));
 assert.throws(()=>build({today:'2026-11-30'}));assert.throws(()=>build({today:'2027-12-01'}));
 assert.equal(build({selected:[],confirmed:false,today:'2026-11-30'}).changes.length,0);
 assert.throws(()=>build({selected:[],confirmed:false}),/حدد الموظفين/);
 const next=build().changes[0].next;assert.equal(build({employees:[{...rows[0],data:next}]}).changes.length,0);
});
test('policy panel is in iqama register and uses authenticated service with revision-bound transactional bulk update and audit',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8'),panel=readFileSync(new URL('../app/health-insurance-policies.tsx',import.meta.url),'utf8'),edge=readFileSync(new URL('../backend/health-insurance.ts',import.meta.url),'utf8'),proxy=readFileSync(new URL('../app/api/[service]/route.ts',import.meta.url),'utf8');
 const start=ui.indexOf("{module==='iqama_register'&&allowed.includes('employees')"),register=ui.slice(start,ui.indexOf("{assetWorkspaceActive&&renderAssetRenewal(false)}",start));
 assert.match(register,/<HealthInsurancePolicies user=\{user\} company=\{company\}/);assert.match(register,/رقم بوليصة التأمين/);
 assert.match(panel,/healthInsuranceDefaultSelection/);assert.match(panel,/confirmed:apply&&confirmed/);assert.match(panel,/حفظ البوليصة فقط/);
 assert.match(proxy,/service==='health-insurance'\?'maskan-health-insurance'/);assert.match(edge,/sessionMember\(claims.session_id,auth.id,auth.email\)/);
 assert.match(edge,/db.transaction\(async\(\)=>/);assert.match(edge,/healthInsuranceCompanies\(user\).includes\(company\)/);
 assert.match(edge,/r.module='employees' AND r.company=\? AND r.revision=x.revision/);assert.match(edge,/health_insurance_employee_updated/);assert.match(edge,/health_insurance_policy_saved/);
 assert.doesNotMatch(edge,/module='payroll'|pay_employee_finance|finance_approve/);
});

test('policy alerts appear exactly 30 calendar days before expiry, persist after expiry, count only linked sponsored employees, and enforce company scope',()=>{
 const next=build().changes[0].next,pol={module:'health_insurance_policies',id:'p',company:a,data:normalizeHealthPolicy(policy)};
 const covered={...rows[0],data:next},outside={...rows[4],data:{...next,sponsorship:'no'}},wrongSponsor={...rows[0],id:'wrong',data:{...next,sponsor_company:b}},mismatch={...rows[0],id:'mismatch',data:{...next,health_insurance_expiry:'2028-01-01'}};
 const people=[covered,covered,outside,wrongSponsor,mismatch,rows[2],rows[1]];
 const run=(today,user=admin)=>healthInsurancePolicyReminders({user,policies:[pol,pol,{...pol,id:'other',company:b}],employees:people,today});
 assert.equal(run('2027-10-30').length,0);
 const notice=run('2027-10-31',hr);assert.equal(notice.length,1);
 assert.deepEqual({...notice[0]}, {id:'p',company:a,number:'H-123',insurer:'شركة اختبار',end:'2027-11-30',daysRemaining:30,covered:1,eligible:3});
 assert.equal(run('2027-11-30',hr)[0].daysRemaining,0);assert.equal(run('2027-12-01',hr)[0].daysRemaining,-1);
 assert.equal(run('2027-10-31',{role:'finance'}).length,0);assert.equal(run('2027-10-31',admin).length,2);
});
test('designated HR can see only company aggregates without acquiring company policy mutation access; read-only HR may view notices',()=>{
 const official={...hr,email:'magdiosman0@gmail.com',permissions:'{"assigned_payroll_only":true}'};
 assert.deepEqual(healthInsuranceNoticeCompanies(official),[a]);assert.equal(healthInsuranceAccess(official),false);
 assert.deepEqual(healthInsuranceNoticeCompanies({...official,email:'other@example.test'}),[]);
 assert.deepEqual(healthInsuranceNoticeCompanies({...hr,permissions:'{"employees:edit":false}'}),[a]);assert.equal(healthInsuranceAccess({...hr,permissions:'{"employees:edit":false}'}),false);
});
test('in-app expiry reminders remain on the dashboard, outside the request count, with secure scoped aggregate service',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8'),panel=readFileSync(new URL('../app/health-insurance-policies.tsx',import.meta.url),'utf8'),notices=readFileSync(new URL('../app/health-insurance-notices.tsx',import.meta.url),'utf8'),edge=readFileSync(new URL('../backend/health-insurance.ts',import.meta.url),'utf8');
 assert.match(ui,/notificationCount=notificationRows.length/);assert.match(ui,/insuranceNotices.allowed&&<HealthInsuranceNotices/);assert.match(ui,/insuranceNotices.allowed\|\|lastSync/);assert.match(ui,/<HealthInsuranceNotices state=\{insuranceNotices\}/);assert.match(ui,/setInsuranceNoticeVersion\(n=>n\+1\);return refresh\(false,true\)/);
 assert.match(notices,/\/api\/health-insurance\?action=notices/);assert.match(notices,/n.covered/);assert.match(notices,/setInterval\(load,120000\)/);
 assert.match(edge,/params.get\('action'\)==='notices'/);assert.match(edge,/healthInsuranceNoticeCompanies\(user\)/);assert.match(edge,/return json\(\{notices:healthInsurancePolicyReminders/);
 assert.match(panel,/snapshot.employees.filter\(e=>healthInsuranceSponsorMatches\(e,chosen\)\)/);assert.match(panel,/\(!activePeriod\|\|!employees.length\)&&<button/);
});

test('dashboard insurance expiry counts company-scoped policy records, not covered employees, and never reports a false zero',()=>{
 const expired={id:'p1',company:a,daysRemaining:-1,covered:100};
 const today={id:'p2',company:b,daysRemaining:0,covered:50};
 const soon={id:'p3',company:a,daysRemaining:30,covered:30};
 const later={id:'p4',company:a,daysRemaining:31,covered:99};
 const state={allowed:true,loading:false,error:'',notices:[expired,expired,today,soon,later,{id:'x',company:a,daysRemaining:NaN}]};
 assert.deepEqual(healthInsuranceDashboardSummary(state),{verified:true,expired:1,upcoming:2,total:3,expiry:'expired'});
 assert.deepEqual(healthInsuranceDashboardSummary(state,a),{verified:true,expired:1,upcoming:1,total:2,expiry:'expired'});
 assert.deepEqual(healthInsuranceDashboardSummary(state,b),{verified:true,expired:0,upcoming:1,total:1,expiry:'due-soon'});
 assert.equal(healthInsuranceDashboardSummary({...state,notices:[]}).expiry,'normal');
 assert.equal(healthInsuranceDashboardSummary({...state,loading:true}).verified,false);
 assert.equal(healthInsuranceDashboardSummary({...state,error:'network'}).expiry,'normal');
 assert.equal(healthInsuranceDashboardSummary({...state,allowed:false}).total,0);
});
test('insurance expiry KPI uses the authorized notice feed, opens the existing follow-up and highlights dated records',()=>{
 const ui=readFileSync(new URL('../app/ui.tsx',import.meta.url),'utf8');
 const css=readFileSync(new URL('../app/dashboard-compact.css',import.meta.url),'utf8');
 const notices=readFileSync(new URL('../app/health-insurance-notices.tsx',import.meta.url),'utf8');
 assert.match(ui,/healthInsuranceDashboardSummary\(insuranceNotices,company\)/);
 assert.match(ui,/\['انتهاء بوليصات التأمين',policySummary.verified\?policySummary.total:'—'/);
 assert.match(ui,/c\[4\]==='insurance_policies'&&insuranceNotices.allowed/);
 assert.match(ui,/target==='insurance_policies'\?openDashboardPolicyNotices\(\)/);
 assert.match(ui,/id="dashboard-policy-notices"/);
 assert.match(ui,/data-expiry=\{target==='insurance_policies'\?policySummary.expiry:iqamaStatus==='expired'&&Number\(value\)>0\?'expired'/);
 assert.match(notices,/data-expiry=\{n.daysRemaining<0\?'expired':'due-soon'\}/);
 assert.match(css,/metric-tile\[data-expiry="expired"\] \{\s*background:#84252d/);
 assert.match(css,/tr.expiry-row\[data-expiry="expired"\] > td/);
});
