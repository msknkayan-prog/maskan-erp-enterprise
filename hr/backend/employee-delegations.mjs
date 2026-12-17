import {isEmployeeAllocationEligible,canDelegateEmployee,employeeManagerAssignment,scopeIncludes} from '../lib/employee-manager-scope.mjs';
import {canonicalCompany} from './modules.mjs';
import {validatedProjectAllocation} from './project-allocation.mjs';
import {isAuthorizedProjectManagerAccount,magdiProjectManagerName} from './project-manager-roster.mjs';

export async function saveEmployeeDelegations(db,actor,body,now,mutation){
 if(actor.role!=='admin')throw Error('403');
 const email=String(body.email||'').trim().toLowerCase();
 const manager=await db.prepare('SELECT email,role,is_active,companies,projects FROM members WHERE lower(email)=?').bind(email).first();
 if(!isAuthorizedProjectManagerAccount(manager,magdiProjectManagerName))throw Error('اختر حساب مدير مشروع نشطًا');
 const records=(await db.prepare("SELECT id,module,company,data,revision FROM records WHERE module IN ('employees','projects','project_managers')").all()).results.map(r=>({...r,data:JSON.parse(r.data)}));
 const allocationDecisions=(await db.prepare("SELECT id,module,status,data FROM records WHERE module IN ('work_suspensions','terminations')").all()).results.map(r=>({...r,data:JSON.parse(r.data)}));
 const byId=new Map(records.map(r=>[r.id,r]));
 let edits=body.edits;
 if(edits===undefined){
  // Older clients send the whole selection for the manager's active company roster.
  const ids=body.employee_ids;
  if(!Array.isArray(ids)||ids.length>2000||ids.some(id=>typeof id!=='string'||byId.get(id)?.module!=='employees')||new Set(ids).size!==ids.length)throw Error('قائمة الموظفين المحددين غير صالحة');
  const selected=new Set(ids);
  edits=[];
  for(const row of records.filter(r=>r.module==='employees')){
   const assignment=employeeManagerAssignment(row,records);
   const current=assignment.source==='delegated'&&assignment.email===email;
   if(!selected.has(row.id)&&(!current||!isEmployeeAllocationEligible(row,allocationDecisions)||!assignment.validProject||!scopeIncludes(manager.companies,assignment.company,canonicalCompany)))continue;
   if(current!==selected.has(row.id))edits.push({id:row.id,revision:row.revision,assigned:!current});
  }
 }
 if(!Array.isArray(edits)||edits.length>1000||new Set(edits.map(e=>e?.id)).size!==edits.length)throw Error('قائمة تغييرات التكليف غير صالحة');
 const changes=[];
 for(const edit of edits){
  const row=byId.get(edit?.id);
  if(row?.module!=='employees'||typeof edit.assigned!=='boolean'||row.revision!==edit.revision)throw Error('تغير سجل الموظف؛ حدّث القائمة وأعد المحاولة');
  const assignment=employeeManagerAssignment(row,records);
  const current=assignment.source==='delegated'&&assignment.email===email;
  if(edit.assigned&&(!isEmployeeAllocationEligible(row,allocationDecisions)||!canDelegateEmployee(manager,row,assignment)))throw Error('تعذر التكليف. راجع المدير المباشر والمشروع وشركة العمل في بيانات الموظف.');
  if(!edit.assigned&&!current)throw Error('تغيّر تكليف الموظف؛ حدّث القائمة');
  if(edit.assigned===current)continue;
  const data={...row.data};
  if(edit.assigned)data.delegated_manager_email=email;
  else delete data.delegated_manager_email;
  if(data.cost_allocations?.length)await validatedProjectAllocation(db,data.cost_allocations,data.project_id,assignment.company,byId,data);
  changes.push({id:row.id,revision:row.revision,data,assigned:edit.assigned});
 }
 if(!changes.length)return {ok:true,changed:0,selected:body.employee_ids?.length??0};
 // Audit and updates share the database adapter's transaction lock. A stale row
 // or a changed account scope rejects the entire set before any record is written.
 const saved=await db.prepare(`WITH proposed AS (
 SELECT * FROM jsonb_to_recordset(?::jsonb) AS p(id text,revision integer,data jsonb)
 ), valid AS (
 SELECT count(*)=(SELECT count(*) FROM proposed) AS ok FROM proposed p
 JOIN records r ON r.id=p.id AND r.module='employees' AND r.revision=p.revision
 ), saved AS (
 UPDATE records r SET data=p.data::text,revision=r.revision+1,updated_at=?,mutation=?
 FROM proposed p WHERE r.id=p.id AND (SELECT ok FROM valid) AND EXISTS (
 SELECT 1 FROM members m WHERE lower(m.email)=? AND m.is_active=true AND m.role=?
 AND m.companies IS NOT DISTINCT FROM ? AND m.projects IS NOT DISTINCT FROM ?) RETURNING r.id
 ), logged AS (
 INSERT INTO audit(id,actor,record_id,action,at,details) SELECT ?,?,?,'manager_employees_assigned',?,?
 WHERE EXISTS(SELECT 1 FROM saved)
 ) SELECT count(*) AS count FROM saved`).bind(JSON.stringify(changes),now,mutation,email,manager.role,manager.companies,manager.projects,crypto.randomUUID(),actor.email,email,now,JSON.stringify({manager:email,changes:changes.map(({id,assigned})=>({employee_id:id,assigned}))})).first();
 if(Number(saved?.count)!==changes.length)throw Error('تغيرت بيانات التكليف؛ حدّث القائمة وأعد المحاولة');
 return {ok:true,changed:changes.length,selected:body.employee_ids?.length??changes.filter(c=>c.assigned).length};
}
