// @ts-nocheck
import {env,sessionMember} from './runtime.ts';
import {healthInsuranceCompanies,healthInsuranceNoticeCompanies,healthPolicyEmployee,healthInsuranceEmployeeProjection,healthInsurancePolicyPlan,healthInsurancePolicyReminders} from '../lib/health-insurance.mjs';
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const parse=r=>({...r,data:JSON.parse(r.data||'{}')});
async function authenticate(req){
 const authorization=req.headers.get('Authorization')||'';
 if(!authorization.startsWith('Bearer '))throw Error('401');
 const response=await fetch(Deno.env.get('SUPABASE_URL')+'/auth/v1/user',{headers:{Authorization:authorization,apikey:Deno.env.get('SUPABASE_ANON_KEY')!},cache:'no-store'});
 if(!response.ok)throw Error('401');
 const auth=await response.json();
 if(!auth.id||!auth.email||!auth.email_confirmed_at)throw Error('403');
 const payload=authorization.slice(7).split('.')[1],claims=JSON.parse(atob(payload.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(payload.length/4)*4,'=')));
 const verified=await sessionMember(claims.session_id,auth.id,auth.email);
 if(!verified.session_active)throw Error('401');
 const member=verified.member;
 if(!member||member.is_active===false||!healthInsuranceNoticeCompanies(member).length)throw Error('403');
 return member;
}
const db=env.DB;
async function dataFor(company){
 const records=(await db.prepare("SELECT id,module,company,code,data,revision FROM records WHERE module='employees' AND company=? ORDER BY id").bind(company).all()).results.map(parse);
 const policy=await db.prepare("SELECT id,revision,data,updated_at FROM records WHERE module='health_insurance_policies' AND company=? AND code=?").bind(company,company).first();
 return {records,policy:policy?parse(policy):null};
}
Deno.serve(async req=>{try{
 const user=await authenticate(req);
 if(!['GET','POST'].includes(req.method))return json({error:'غير موجود'},405);
 const raw=req.method==='POST'?await req.text():'';if(raw.length>150000)return json({error:'الطلب كبير'},400);
 const body=req.method==='POST'?JSON.parse(raw):null;
 const params=new URL(req.url).searchParams;
 if(req.method==='GET'&&params.get('action')==='notices')return await db.readTransaction(async()=>{
  const scope=healthInsuranceNoticeCompanies(user),slots=scope.map(()=>'?').join(',');
  const all=(await db.prepare("SELECT id,module,company,data FROM records WHERE module IN ('employees','health_insurance_policies') AND company IN ("+slots+")").bind(...scope).all()).results.map(parse);
  return json({notices:healthInsurancePolicyReminders({user,policies:all.filter(r=>r.module==='health_insurance_policies'),employees:all.filter(r=>r.module==='employees')})});
 });
 const company=body?.company||params.get('company')||'';
 if(!healthInsuranceCompanies(user).includes(company))throw Error('403');
 if(req.method==='GET')return await db.readTransaction(async()=>{
  const {records,policy}=await dataFor(company);
  return json({company,policy:policy?{id:policy.id,revision:policy.revision,...policy.data,updated_at:policy.updated_at}:null,employees:records.filter(r=>healthPolicyEmployee(r,company)).map(healthInsuranceEmployeeProjection)});
 });
 if(body.action!=='save_health_insurance_policy')return json({error:'غير موجود'},400);
 return await db.transaction(async()=>{
  const {records,policy}=await dataFor(company),now=new Date().toISOString(),mutation=crypto.randomUUID(),id=policy?.id||crypto.randomUUID();
  const plan=healthInsurancePolicyPlan({user,company,policy:body.policy,previous:policy,revision:body.revision,employees:records,selected:body.selected,confirmed:body.confirmed,policyId:id});
  const stmt=policy?db.prepare("UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='health_insurance_policies' AND revision=?").bind(JSON.stringify(plan.data),now,mutation,id,policy.revision):db.prepare("INSERT INTO records(id,module,company,code,data,status,revision,created_by,created_at,updated_at,mutation) VALUES(?,'health_insurance_policies',?,?,?,'approved',1,?,?,?,?)").bind(id,company,company,JSON.stringify(plan.data),user.email,now,now,mutation);
  const write=await stmt.run();if(write.meta.changes!==1)throw Error('تغيرت البوليصة؛ أعد المحاولة');
  // Bind JSON strings as text first: postgres.js otherwise serializes a JSON string as a JSON scalar.
  // A single locked database transaction updates only the named fields on the exact selected revisions.
  if(plan.changes.length){
   const edits=plan.changes.map(c=>({id:c.row.id,revision:c.row.revision,data:JSON.stringify(c.next)}));
   const changed=await db.prepare("UPDATE records AS r SET data=x.data,revision=r.revision+1,updated_at=?,mutation=? FROM jsonb_to_recordset(?::text::jsonb) AS x(id text,revision integer,data text) WHERE r.id=x.id AND r.module='employees' AND r.company=? AND r.revision=x.revision").bind(now,mutation,JSON.stringify(edits),company).run();
   if(changed.meta.changes!==edits.length)throw Error('تغير سجل الموظف أثناء الحفظ؛ أعد المحاولة');
   const audit=plan.changes.map(c=>({audit_id:crypto.randomUUID(),id:c.row.id,details:JSON.stringify({company,policy_id:id,previous_expiry:c.row.data.health_insurance_expiry||'',previous_policy:c.row.data.health_insurance_policy_number||'',number:plan.data.number,start:plan.data.start,end:plan.data.end})}));
   await db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) SELECT x.audit_id,?,x.id,'health_insurance_employee_updated',?,x.details FROM jsonb_to_recordset(?::text::jsonb) AS x(audit_id text,id text,details text)").bind(user.email,now,JSON.stringify(audit)).run();
  }
  await db.prepare("INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),user.email,id,'health_insurance_policy_saved',now,JSON.stringify({company,previous:policy?.data||null,next:plan.data,selected:plan.selected,updated:plan.changes.length})).run();
  return json({ok:true,company,policy:{id,revision:(policy?.revision||0)+1,...plan.data},selected:plan.selected,updated:plan.changes.length});
 });
}catch(e){if(e.code)console.error('health_insurance_save_db_error',String(e.code),String(e.constraint_name||''));const status=e.message==='401'?401:e.message==='403'?403:400;return json({error:status===401?'يرجى تسجيل الدخول':status===403?'لا تملك صلاحية إدارة بوليصات هذه الشركة':e.code?'تعذر إتمام الحفظ؛ أعد تحميل النافذة':String(e.message||'تعذر حفظ بيانات التأمين')},status);}});
