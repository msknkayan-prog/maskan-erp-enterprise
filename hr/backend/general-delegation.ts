// @ts-nocheck
import {env} from './runtime.ts';
import {identity,POST as erpPost} from './erp.ts';
import {POST as payrollPost} from './payroll-cycle.ts';
import {runGrantedCommand} from './gm-execution.mjs';
import {saudiDate,assignedEmployeeScopeRequired,visible} from './modules.mjs';

const db=env.DB;
const respond=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
function fail(message,status=400){throw Object.assign(new Error(message),{status})}
const forbidden=()=>fail('هذه العملية خارج نطاق التفويض أو مدته',403);
const errorResponse=e=>respond({error:e.status?e.message:'تعذر إتمام العملية؛ حدّث الصفحة وأعد المحاولة'},e.status||(['401','403'].includes(e.message)?Number(e.message):500));
const day=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
const requestTypes=['leave','advances','resignations','leave_dues','settlements'];
const payrollStages=['manager_review','projects_review'];
const draftApprovals=['scheduled_deductions','work_suspensions'];
const logLabels={gm_delegation_create:'إنشاء التفويض',gm_delegation_revoke:'إنهاء التفويض',employee_manager:'تغيير المدير المباشر',project_manager:'تعيين مدير مشروع',account_status:'تغيير حالة حساب',approve:'اعتماد',projects_approve:'اعتماد المسير',return:'إعادة للمراجعة',reject:'رفض الطلب'};
const isPending=r=>r.module==='payroll_batches'?payrollStages.includes(r.status):(requestTypes.includes(r.module)&&r.status==='projects_director'||draftApprovals.includes(r.module)&&r.status==='draft');
const readRow=r=>({...r,data:JSON.parse(r.data||'{}')});
const activeAccounts=()=>db.prepare(`SELECT a.id::text AS id,m.employee_id,m.email,coalesce(nullif(m.username,''),m.email) AS name,m.role,m.is_active
 FROM members m JOIN auth.users a ON lower(a.email)=lower(m.email) WHERE a.email_confirmed_at IS NOT NULL ORDER BY name`).all().then(r=>r.results);
async function grants(actor){
 const sql=`SELECT g.id::text,g.owner_id::text,g.deputy_id::text,g.owner_email,g.deputy_email,g.starts_on::text,g.ends_on::text,g.leave_id,g.approvals,g.management,
  coalesce(nullif(m.username,''),g.deputy_email) deputy_name,coalesce(nullif(o.username,''),g.owner_email) owner_name,
  CASE WHEN g.revoked_at IS NOT NULL THEN 'revoked'
   WHEN o.is_active IS DISTINCT FROM true OR o.role IS DISTINCT FROM 'admin' OR m.is_active IS DISTINCT FROM true OR m.role='admin' OR d.id IS NULL OR a.id IS NULL THEN 'unavailable'
   WHEN g.leave_id IS NOT NULL AND (l.id IS NULL OR l.status NOT IN ('approved','paid','finance') OR coalesce(l.data::jsonb->>'_deleted','false') IN ('true','1')
    OR l.data::jsonb->>'employee_id' IS DISTINCT FROM o.employee_id OR coalesce(l.data::jsonb->>'start','9999')>g.starts_on::text OR coalesce(l.data::jsonb->>'end','')<g.ends_on::text) THEN 'unavailable'
   WHEN g.ends_on < ?::date OR (g.leave_id IS NOT NULL AND
     (nullif(l.data::jsonb->>'actual_return','')<=? OR EXISTS(SELECT 1 FROM records t WHERE t.module='returns' AND t.status IN ('completed','approved') AND t.data::jsonb->>'leave_id'=l.id AND coalesce(t.data::jsonb->>'_deleted','false') NOT IN ('true','1') AND nullif(t.data::jsonb->>'actual_return','')<=?))) THEN 'ended'
   WHEN g.starts_on > ?::date THEN 'scheduled' ELSE 'active' END AS state
 FROM gm_delegations g LEFT JOIN auth.users a ON a.id=g.owner_id AND lower(a.email)=lower(g.owner_email)
 LEFT JOIN members o ON lower(o.email)=lower(a.email)
 LEFT JOIN auth.users d ON d.id=g.deputy_id AND lower(d.email)=lower(g.deputy_email)
 LEFT JOIN members m ON lower(m.email)=lower(d.email)
 LEFT JOIN records l ON l.id=g.leave_id AND l.module='leave'
 WHERE g.owner_id=?::uuid OR g.deputy_id=?::uuid ORDER BY g.created_at DESC`;
 const today=saudiDate();
 return (await db.prepare(sql).bind(today,today,today,today,actor.userId,actor.userId).all()).results;
}
async function audit(actor,grant,action,target,details={}){
 await db.prepare('INSERT INTO audit(id,actor,record_id,action,at,details) VALUES(?,?,?,?,?,?)')
  .bind(crypto.randomUUID(),actor.email,target,action,new Date().toISOString(),JSON.stringify({delegation_id:grant.id,on_behalf_of:grant.owner_email,deputy:grant.deputy_email,...details})).run();
}
async function availableLeaves(actor){
 if(!actor.employee_id)return [];
 const today=saudiDate();
 return (await db.prepare(`SELECT id,data::jsonb->>'start' AS start_date,data::jsonb->>'end' AS end_date FROM records l WHERE module='leave'
  AND status IN ('approved','paid','finance') AND data::jsonb->>'employee_id'=? AND data::jsonb->>'end'>=?
  AND coalesce(data::jsonb->>'_deleted','false') NOT IN ('true','1') AND coalesce(nullif(data::jsonb->>'actual_return',''),'9999')>?
  AND NOT EXISTS (SELECT 1 FROM records t WHERE t.module='returns' AND t.status IN ('completed','approved') AND t.data::jsonb->>'leave_id'=l.id AND coalesce(t.data::jsonb->>'_deleted','false') NOT IN ('true','1') AND nullif(t.data::jsonb->>'actual_return','')<=?)
  ORDER BY start_date`).bind(actor.employee_id,today,today,today).all()).results;
}
async function create(actor,body){
 if(actor.role!=='admin')forbidden();
 const accounts=await activeAccounts();
 const deputy=accounts.find(m=>m.id===body.deputy_id&&m.is_active&&m.role!=='admin');
 if(!deputy||deputy.id===actor.userId)fail('اختر حساب بديل نشطًا');
 const {start,end,approvals,management}=body;
 if(!day(start)||!day(end)||end<start||end<saudiDate())fail('راجع تاريخ بداية التفويض ونهايته');
 if(typeof approvals!=='boolean'||typeof management!=='boolean'||!(approvals||management))fail('اختر صلاحية واحدة على الأقل');
 if(body.leave_id){
  const leave=(await availableLeaves(actor)).find(r=>r.id===body.leave_id);
  if(!leave||start<leave.start_date||end>leave.end_date)fail('يجب أن تكون مدة التفويض ضمن إجازتك المعتمدة');
 }else if(body.confirm_leave!==true)fail('أكّد فترة إجازتك قبل حفظ التفويض');
 const existing=await grants(actor);
 if(existing.some(g=>['active','scheduled'].includes(g.state)&&g.owner_id===actor.userId&&g.starts_on<=end&&g.ends_on>=start))fail('يوجد تفويض متداخل خلال هذه الفترة',409);
 const grant={id:crypto.randomUUID(),owner_email:actor.email,deputy_email:deputy.email};
 await db.prepare(`INSERT INTO gm_delegations(id,owner_id,deputy_id,owner_email,deputy_email,starts_on,ends_on,leave_id,approvals,management)
  VALUES(?::uuid,?::uuid,?::uuid,?,?,?::date,?::date,?,?,?)`).bind(grant.id,actor.userId,deputy.id,actor.email,deputy.email,start,end,body.leave_id||null,approvals,management).run();
 await audit(actor,grant,'gm_delegation_create',grant.id,{start,end,approvals,management,leave_id:body.leave_id||null});
 return {ok:true,id:grant.id};
}
async function delegatedScope(actor){
 if(!assignedEmployeeScopeRequired(actor))return null;
 return (await db.prepare("SELECT * FROM records").all()).results.map(readRow);
}
function delegatedRecordAllowed(actor,id,records){
 if(!records)return true;
 const row=records.find(r=>r.id===id);
 if(!row||!visible(actor,row,records)||row.data?._deleted||row.data?._archived)return false;
 if(row.module==='payroll_batches'){
  const lines=records.filter(r=>r.module==='payroll'&&r.data?.batch_id===row.id&&!r.data.excluded&&!r.data._deleted&&!r.data._archived);
  return lines.length>0&&lines.every(r=>visible(actor,r,records));
 }
 if(row.module==='projects')return records.filter(r=>r.module==='employees'&&r.data?.project_id===row.id&&!r.data._deleted&&!r.data._archived).every(r=>visible(actor,r,records));
 return true;
}
async function listApprovals(actor){
 const scope=await delegatedScope(actor);
 const records=(await db.prepare(`SELECT r.id,r.module,r.company,r.code,r.status,r.revision,r.data,
 e.data::jsonb->>'name' AS employee_name,coalesce(r.data::jsonb->>'employee_id',l.data::jsonb->>'employee_id') AS subject_id,
  CASE WHEN r.module='payroll_batches' THEN (SELECT sum((p.data::jsonb->>'net')::numeric) FROM records p WHERE p.module='payroll' AND p.data::jsonb->>'batch_id'=r.id AND coalesce(p.data::jsonb->>'excluded','false') NOT IN ('1','true')) END AS payroll_net
  FROM records r LEFT JOIN records l ON l.module='leave' AND l.id=r.data::jsonb->>'leave_id'
  LEFT JOIN records e ON e.module='employees' AND e.id=coalesce(r.data::jsonb->>'employee_id',l.data::jsonb->>'employee_id')
 WHERE (r.module IN ('leave','advances','resignations','settlements','leave_dues') AND r.status='projects_director'
 OR r.module IN ('scheduled_deductions','work_suspensions') AND r.status='draft' OR r.module='payroll_batches' AND r.status IN ('manager_review','projects_review')) AND coalesce(r.data::jsonb->>'_deleted','false') NOT IN ('true','1') ORDER BY r.updated_at DESC`).all()).results.map(readRow);
 return records.filter(r=>(!actor.employee_id||r.subject_id!==actor.employee_id)&&delegatedRecordAllowed(actor,r.id,scope)).map(r=>({id:r.id,module:r.module,company:r.company,code:r.code,status:r.status,revision:r.revision,name:r.employee_name||r.data.employee_snapshot?.name||'',month:r.data.month,start:r.data.start,end:r.data.end,amount:r.payroll_net??r.data.net??r.data.amount??r.data.net_dues??r.data.total_dues,reason:r.data.reason||r.data.notes||'',days:r.data.days,leave_type:r.data.leave_type,count:r.data.employee_count}));
}
async function managementOptions(actor){
 const scope=await delegatedScope(actor);
 const rows=(await db.prepare(`SELECT id,module,company,revision,coalesce(data::jsonb->>'name',code,id) AS name,data::jsonb->>'code' AS code,
  coalesce(data::jsonb->>'manager',data::jsonb->>'manager_name') AS manager
  FROM records WHERE module IN ('employees','projects') AND coalesce(data::jsonb->>'_deleted','false') NOT IN ('true','1')
  AND coalesce(data::jsonb->>'_archived','false') NOT IN ('true','1') ORDER BY name`).all()).results;
 const accounts=(await activeAccounts()).filter(m=>m.role!=='admin'&&(!scope||m.employee_id&&delegatedRecordAllowed(actor,m.employee_id,scope)));
 return {rows:rows.filter(r=>delegatedRecordAllowed(actor,r.id,scope)),accounts};
}
async function keepCommand(actor,grant,body){
 const action=body.operation,scope=await delegatedScope(actor);
 let command,handler=erpPost,target;
 if(action==='decision'){
  if(!grant.approvals)forbidden();
  const raw=await db.prepare("SELECT id,module,data,status,revision FROM records WHERE id=?").bind(String(body.target||'')).first();
  if(!raw)fail('السجل غير متاح',404);
  const row=readRow(raw);
  if(!isPending(row)||row.data._deleted||!delegatedRecordAllowed(actor,row.id,scope))forbidden();
  const linked=row.data.leave_id&&await db.prepare("SELECT data::jsonb->>'employee_id' AS employee_id FROM records WHERE module='leave' AND id=?").bind(row.data.leave_id).first();
  if(actor.employee_id&&[row.data.employee_id,linked?.employee_id].includes(actor.employee_id))forbidden();
  if(body.revision!==row.revision)fail('تغير الطلب؛ حدّث القائمة',409);
  const decision=body.decision,note=String(body.note||'').trim().slice(0,1000);
  if(!['approve','return','reject'].includes(decision)||decision!=='approve'&&!note)fail('اختر قرارًا وأدخل سبب الإعادة أو الرفض');
  if(draftApprovals.includes(row.module)&&decision==='return')fail('اختر الاعتماد أو الرفض');
  if(row.module==='payroll_batches'){
   if(decision==='reject')fail('يمكن اعتماد المسير أو إعادته للمراجعة');
   command={action:decision==='approve'?'projects_approve':'return',batch_id:row.id,batch_revision:row.revision,revision:row.revision,note};handler=payrollPost;
  }else command={action:row.module==='leave_dues'?'leave_dues_workflow':'transition',module:row.module,id:row.id,revision:row.revision,decision,note};
  target=row.id;
 }else if(action==='employee_manager'||action==='project_manager'){
  if(!grant.management)forbidden();
  const module=action==='employee_manager'?'employees':'projects';
  const row=await db.prepare('SELECT id,revision,data FROM records WHERE id=? AND module=?').bind(String(body.target||''),module).first();
  if(!row||JSON.parse(row.data)._archived||JSON.parse(row.data)._deleted||!delegatedRecordAllowed(actor,row.id,scope))fail('السجل غير متاح');
  if(row.revision!==body.revision)fail('تغير السجل؛ حدّث القائمة',409);
  const next=(await activeAccounts()).find(m=>m.id===body.manager_id&&m.role==='project_manager'&&m.is_active);
  if(!next||scope&&(!next.employee_id||!delegatedRecordAllowed(actor,next.employee_id,scope))||next.id===actor.userId||module==='employees'&&row.id===actor.employee_id)fail('اختر مدير مشروع آخر لديه حساب نشط');
  command=module==='employees'?{action:'set_employee_direct_manager',module,id:row.id,revision:row.revision,direct_manager_mode:'selected',manager_email:next.email}:{action:'assign_project_manager',module,project_id:row.id,revision:row.revision,manager_email:next.email};
  target=row.id;
 }else if(action==='account_status'){
  if(!grant.management)forbidden();
  const member=(await activeAccounts()).find(m=>m.id===body.target&&m.role!=='admin');
  if(!member||scope&&(!member.employee_id||!delegatedRecordAllowed(actor,member.employee_id,scope))||member.id===actor.userId||typeof body.enabled!=='boolean')forbidden();
  if(member.is_active===body.enabled)fail('تغيرت حالة الحساب؛ حدّث القائمة',409);
  command={action:'set_member_status',email:member.email,is_active:body.enabled};target=member.email;
 }else forbidden();
 const res=await runGrantedCommand(actor,()=>handler(new Request('https://internal.invalid/',{method:'POST',body:JSON.stringify(command)})));
 const result=await res.json();
 if(!res.ok||result.ok!==true)fail(result.error||'تعذر إتمام العملية',res.ok?409:res.status);
 await audit(actor,grant,'gm_delegation_action',target,{operation:action,decision:command.decision||command.action,module:command.module||(action==='account_status'?'members':'payroll_batches'),note:command.note});
 return {ok:true};
}
async function loadView(actor){
 const all=await grants(actor);
 const deputyGrants=all.filter(g=>g.deputy_id===actor.userId&&g.state==='active');
 const history=all.length?(await db.prepare(`SELECT a.id,a.at,a.actor,a.action,a.details,a.record_id FROM audit a JOIN gm_delegations g ON g.id::text=a.details::jsonb->>'delegation_id'
  WHERE a.action IN ('gm_delegation_create','gm_delegation_revoke','gm_delegation_action') AND (g.owner_id=?::uuid OR g.deputy_id=?::uuid)
  ORDER BY a.at DESC LIMIT 50`).bind(actor.userId,actor.userId).all()).results.map(r=>{
   const d=JSON.parse(r.details);return {id:r.id,at:r.at,actor:r.actor,reference:r.record_id,label:logLabels[r.action]||logLabels[d.operation]||logLabels[d.decision]||'إجراء بالتفويض'};
  }):[];
 const owner=actor.role==='admin';
 const ownerAccounts=owner?(await activeAccounts()).filter(m=>m.role!=='admin'&&m.is_active):[];
 return {owner,history,today:saudiDate(),grants:all,choices:ownerAccounts.map(({id,name})=>({id,name})),leaves:owner?await availableLeaves(actor):[],
  approvals:deputyGrants.some(g=>g.approvals)?await listApprovals(actor):[],
  management:deputyGrants.some(g=>g.management)?await managementOptions(actor):null,actor_id:actor.userId};
}
export async function GET(){try{
 return respond(await db.transaction(async()=>loadView(await identity())));
}catch(e){return errorResponse(e)}}
export async function POST(req){try{
 const body=await req.json();
 return respond(await db.transaction(async()=>{
  const actor=await identity();
  if(body.action==='create')return create(actor,body);
  const grant=(await grants(actor)).find(g=>g.id===body.grant_id);
  if(!grant)forbidden();
  if(body.action==='revoke'){
   if(actor.role!=='admin'||grant.owner_id!==actor.userId)forbidden();
   const changed=await db.prepare('UPDATE gm_delegations SET revoked_at=now() WHERE id=?::uuid AND revoked_at IS NULL').bind(grant.id).run();
   if(changed.meta.changes)await audit(actor,grant,'gm_delegation_revoke',grant.id);
   return {ok:true};
  }
  if(body.action!=='execute'||grant.deputy_id!==actor.userId||grant.state!=='active')forbidden();
  return keepCommand(actor,grant,body);
 }));
}catch(e){return errorResponse(e)}}
