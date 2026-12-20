// @ts-nocheck
import {env} from './runtime.ts';
import {identity} from './erp.ts';
import {canonicalCompany,permittedRead,permission,permissionChoices,saudiDate,visible,restrictedDirectorPayroll} from './modules.mjs';
import {employeeManagerAssignment,managerRegisterIncludes,scopeIncludes} from '../lib/employee-manager-scope.mjs';
import {currentPeriod,periodBounds,reviewRoles,validateForm,departmentForm,currentRubric,reviewState,reviewWorkflowRights} from '../lib/performance-review.mjs';

import {departmentPermissionKey,reviewDepartment} from '../lib/department-review.mjs';

function inDepartment(user,name){
 if(!['project_manager','projects_director'].includes(user.role))return true;
 return permissionChoices(user.permissions)[departmentPermissionKey(reviewDepartment(name))]!==false;
}
const db=env.DB;
const send=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
const fail=(status,message)=>{throw Object.assign(new Error(message),{status})};
const handleError=e=>send({error:e.status?e.message:'تعذّر تحميل أو حفظ التقييم. حدّث السجل وأعد المحاولة.'},e.status||(['401','403'].includes(e.message)?Number(e.message):500));
const permitted=(u,action)=>permission(u,'performance_reviews',action);
function checkPeriod(period){
 const bounds=periodBounds(period);
 if(!bounds||bounds.start>saudiDate())fail(400,'اختر فترة تقييم بدأت بالفعل.');
 return bounds;
}
function authorize(u){
 if(!reviewRoles.includes(u.role)||!permittedRead(u,'employees')||!permitted(u,'view'))fail(403,'ليست لديك صلاحية عرض تقييمات الأداء.');
}
async function roster(u){
 const all=(await db.prepare("SELECT id,module,company,code,data FROM records WHERE module IN ('employees','projects','project_managers')").all()).results.map(row=>({...row,data:JSON.parse(row.data)}));
 return all.filter(r=>r.module==='employees').flatMap(r=>{
  const assignment=employeeManagerAssignment(r,all),company=assignment.company;
  const assigned=managerRegisterIncludes(u,r,assignment);
  if(['project_manager','projects_director'].includes(u.role)&&(!inDepartment(u,r.data.department)||!assigned&&(u.role==='project_manager'||restrictedDirectorPayroll(u)||!permitted(u,'approve'))))return [];
  if(u.role!=='admin'&&!visible(u,{...r,company},all))return [];
  const d=r.data;
  const direct=all.find(x=>x.module==='project_managers'&&!x.data._deleted&&!x.data._archived&&canonicalCompany(x.company)===company&&assignment.email&&String(x.data.email||'').trim().toLowerCase()===assignment.email);
  const manager=direct?.data?.name||(assignment.source==='delegated'?assignment.email:assignment.directName||assignment.project?.data?.manager_name||assignment.email);
  const snapshot={id:r.id,name:d.name||r.code||r.id,code:d.code||r.code||'',company,job:d.job||'',department:d.department||'',project:assignment.validProject?assignment.project.data.name||'':'',manager:manager||'',hire:d.hire_date||''};
  const active=!d._deleted&&!d._archived&&!['inactive','غير نشط'].includes(d.employment_status||d.employee_status);
  return [{snapshot,active,assigned}];
 });
}
function scopeReview(u,row){
 return !row||u.role==='admin'||(scopeIncludes(u.companies,row.company,canonicalCompany)&&inDepartment(u,row.snapshot.department));
}
function rights(user,employeeId,assigned,review){
 const result=reviewWorkflowRights(user,employeeId,assigned,review,{
  create:permitted(user,'create'),edit:permitted(user,'edit'),approve:permitted(user,'approve'),
  print:permitted(user,'print')&&permission(user,'employees','print')
 });
 if(['project_manager','projects_director'].includes(user.role)&&!assigned)return {...result,edit:false,submit:false,projects:result.projects&&!restrictedDirectorPayroll(user)};
 return result;
}
function publicRow(row){
 if(!row)return null;
 const endorsements=Object.fromEntries(Object.entries(row.endorsements||{}).map(([key,sign])=>[key,{name:sign.name,at:sign.at}]));
 return {id:row.id,period:row.period,status:reviewState(row.status),revision:row.revision,version:row.version,snapshot:row.snapshot,form:row.form,endorsements,return_note:row.return_note,updated_at:row.updated_at};
}
export async function GET(req){
 try{return await db.transaction(async()=>{
  const u=await identity();authorize(u);
  const period=new URL(req.url).searchParams.get('period')||currentPeriod(saudiDate()),bounds=checkPeriod(period);
  const reviews=(await db.prepare('SELECT * FROM performance_reviews WHERE period=?').bind(period).all()).results;
  const byEmployee=new Map(reviews.map(row=>[row.employee_id,row]));
  const employees=(await roster(u)).flatMap(({snapshot,active,assigned})=>{
   const review=byEmployee.get(snapshot.id);
   if(u.role==='projects_director'&&!assigned&&review?.status!=='projects_review')return [];
   if(!scopeReview(u,review)||(!review&&(!active||snapshot.hire>bounds.end)))return [];
   return [{employee:review?.snapshot||snapshot,review:publicRow(review)||null,assignment_scope:assigned?'direct':'projects_review',rights:rights(u,snapshot.id,assigned,review)}];
  });
  return send({period,employees});
 })}catch(e){return handleError(e)}
}
export async function POST(req){
 try{
  const body=await req.json().catch(()=>null);
  if(!body||typeof body.employee_id!=='string'||!['save','submit','approve','return'].includes(body.action))fail(400,'عملية تقييم غير صالحة.');
  return await db.transaction(async()=>{
   const u=await identity();authorize(u);
   const bounds=checkPeriod(body.period), id=body.employee_id;
   const employee=(await roster(u)).find(e=>e.snapshot.id===id);
   if(!employee)fail(403,'الموظف خارج نطاق صلاحيتك.');
   const row=await db.prepare('SELECT * FROM performance_reviews WHERE employee_id=? AND period=? FOR UPDATE').bind(id,body.period).first();
   if(u.role==='projects_director'&&!employee.assigned&&row?.status!=='projects_review')fail(403,'التقييم خارج نطاق تخصيصك واعتماد إدارة المشاريع.');
   if(!scopeReview(u,row))fail(403,'التقييم خارج نطاق صلاحيتك.');
   if(!row&&(!employee.active||employee.snapshot.hire>bounds.end))fail(400,'الموظف غير متاح لهذه الدورة.');
   if(body.revision!==(row?.revision||0))fail(409,'تغيّر التقييم لدى مستخدم آخر. حدّث القائمة وراجع آخر نسخة.');
   const access=rights(u,id,employee.assigned,row),a=body.action;
   if(!(a==='save'&&access.edit||a==='submit'&&access.submit||(a==='approve'||a==='return')&&access.projects))fail(403,'العملية غير متاحة في هذه المرحلة أو لهذا الحساب.');
   let form=row?.form,status=row?.status||'draft',note=row?.return_note||'',signs={...(row?.endorsements||{})};
   const stamp={actor_id:u.userId,name:u.username||u.displayName||u.email,at:new Date().toISOString()};
   if(a==='save'||a==='submit'){
    const upgrade=Boolean(row&&row.version<currentRubric&&body.upgrade===true);
    const expectedVersion=upgrade||!row?currentRubric:row.version;
    if(upgrade&&a!=='save')fail(400,'احفظ تحديث المسودة قبل إرسالها.');
    if(expectedVersion>=2){
     const template=departmentForm(row?.snapshot||employee.snapshot,expectedVersion);
     if(body.form?.rubric!==expectedVersion||body.form.profile!==template.profile||body.form.job!==template.job)
      fail(409,'تغيّر القسم أو المسمى أو إصدار النموذج. حدّث السجل وافتح التقييم مجددًا.');
     if(upgrade&&(Object.values(body.form.scores||{}).some(score=>score!=null)||Object.keys(body.form.notApplicable||{}).length))
      fail(400,'احفظ التحويل إلى نموذج الوظيفة أولًا ثم قيّم البنود الجديدة.');
    }else if((body.form?.rubric||1)!==1)fail(400,'أكّد تحويل المسودة أولًا.');
    try{form=validateForm(body.form,a==='submit')}catch(e){fail(400,e.message)}
    if(a==='submit'){status='projects_review';signs={manager:stamp};note=''}
   }else if(a==='return'){
    note=typeof body.note==='string'?body.note.trim():'';
    if(!note||note.length>600)fail(400,'أدخل سبب الإعادة في ٦٠٠ حرف أو أقل.');
    status='draft';signs={};
   }else{status='approved';signs.projects=stamp}
   const recordId=row?.id||crypto.randomUUID(),args=[form.rubric||1,JSON.stringify(form),status,JSON.stringify(signs),note];
   if(row)await db.prepare('UPDATE performance_reviews SET version=?,form=?::jsonb,status=?,endorsements=?::jsonb,return_note=?,revision=revision+1,updated_at=now() WHERE id=?::uuid').bind(...args,recordId).run();
   else await db.prepare('INSERT INTO performance_reviews(id,employee_id,period,company,snapshot,version,form,status,endorsements,return_note) VALUES(?::uuid,?,?,?,?::jsonb,?,?::jsonb,?,?::jsonb,?)').bind(recordId,id,body.period,employee.snapshot.company,JSON.stringify(employee.snapshot),...args).run();
   await db.prepare('INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),u.email,recordId,'performance_'+a,stamp.at,JSON.stringify({employee_id:id,period:body.period,status,revision:(row?.revision||0)+1,...(a==='return'?{reason:note}:{})})).run();
   const saved=await db.prepare('SELECT * FROM performance_reviews WHERE id=?::uuid').bind(recordId).first();
   return send({review:publicRow(saved),rights:rights(u,id,employee.assigned,saved)});
  });
 }catch(e){return handleError(e)}
}
