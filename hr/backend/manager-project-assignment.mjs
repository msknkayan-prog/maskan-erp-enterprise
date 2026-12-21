import {employeeProjectCompanyMatches} from '../lib/employee-project-company.mjs';
import {canonicalCompany,permittedRead,visible} from './modules.mjs';
import {validatedProjectAllocation} from './project-allocation.mjs';

const email=value=>String(value||'').trim().toLowerCase();
const managerRole=u=>['project_manager','projects_director'].includes(u.role);

export function mayAssignEmployee(u,employee,records){
 if(!managerRole(u)||!permittedRead(u,'employees')||!permittedRead(u,'projects')||employee.data._archived||employee.data._deleted||!visible(u,employee,records,true))return false;
 return true;
}

export async function saveManagerAssignment(db,u,body,now,mutation){
 if(!managerRole(u))throw Error('403');
 const records=(await db.prepare("SELECT id,module,company,data,revision FROM records WHERE module IN ('employees','projects','project_managers')").all()).results.map(r=>({...r,data:JSON.parse(r.data)}));
 const employee=records.find(r=>r.id===body.id&&r.module==='employees');
 if(!employee||!mayAssignEmployee(u,employee,records))throw Error('403');
 if(employee.revision!==body.revision)throw Error('تغير سجل الموظف؛ حدّث الصفحة');
 const project=records.find(r=>r.module==='projects'&&r.id===body.project_id);
 const eligible=p=>p&&!p.data._archived&&!p.data._deleted&&visible(u,p,records,true);
 if(!eligible(project))throw Error('اختر مشروعًا متاحًا ضمن نطاقك');
 if(!employeeProjectCompanyMatches(project.company,project.data._shared_companies,employee.company,employee.data.working_company))throw Error('المشروع الأساسي لا يتبع شركة الموظف');
 const d=employee.data,changed=project.id!==d.project_id;
 if(changed&&u.role==='project_manager'&&email(project.data.manager_email)!==email(u.email))throw Error('اختر مشروعًا تحت إدارتك');
 const parts=body.cost_allocations;
 if(!Array.isArray(parts)||parts.length>100)throw Error('توزيع التكلفة غير صالح');
 const projects=new Map(records.filter(r=>r.module==='projects').map(r=>[r.id,r]));
 if(parts.some(p=>!eligible(projects.get(p?.project_id))))throw Error('مشروع التكلفة خارج نطاقك');
 const next={...d,project_id:project.id,project_name:project.data.name||'',project_number:String(project.data.project_number||'')};
 if(changed&&!d._direct_manager_manual&&!d.delegated_manager_email){
  next.manager=project.data.manager_name||'';next.manager_email=email(project.data.manager_email);
  next.supervisor_account=next.manager_email;next.manager_phone=project.data.manager_phone||'';next.direct_manager_id='';
 }
 next.cost_allocations=parts.length?await validatedProjectAllocation(db,parts,project.id,canonicalCompany(d.working_company||employee.company),projects,next):[];
 if(!changed&&d.project_name===next.project_name&&String(d.project_number||'')===next.project_number&&JSON.stringify(d.cost_allocations||[])===JSON.stringify(next.cost_allocations))return;
 const inherited=next.cost_allocations.length?next.cost_allocations:[{project_id:project.id,percent:100}];
 // One statement updates the employee, open payroll and audit only if the revision matches.
 const result=await db.prepare(`WITH saved AS (
 UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='employees' AND revision=? RETURNING id
 ), open_rows AS (
 SELECT p.id,p.data::jsonb AS d FROM records p JOIN records b ON b.id=p.data::jsonb->>'batch_id'
 JOIN saved s ON s.id=p.data::jsonb->>'employee_id'
 WHERE p.module='payroll' AND b.module='payroll_batches' AND b.status IN ('draft','manager_review')
 AND COALESCE(p.data::jsonb->>'excluded','false')<>'true' AND p.status<>'paid'
 AND NULLIF(p.data::jsonb->>'paid_at','') IS NULL
 AND NULLIF(p.data::jsonb->>'individual_finance_sent_at','') IS NULL AND NULLIF(p.data::jsonb->>'individual_finance_approved_at','') IS NULL
 AND NULLIF(p.data::jsonb->>'manager_projects_sent_at','') IS NULL AND NULLIF(p.data::jsonb->>'projects_basket_approved_at','') IS NULL
 ), splits AS (
 SELECT id,d,COALESCE(d->>'cost_project_override','false')='true' OR
 (COALESCE(d->>'employee_allocation_inherited','false')<>'true' AND EXISTS(
 SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(d->'cost_allocations')='array' THEN d->'cost_allocations' ELSE '[]'::jsonb END) part
 WHERE part->>'project_id' IS DISTINCT FROM COALESCE(d->>'cost_project_id',d->>'project_id') OR (part->>'percent')::numeric<>100)) AS manual FROM open_rows
 ), synced AS (
 UPDATE records p SET data=(s.d || ?::text::jsonb || jsonb_build_object('review_reason',concat_ws('؛ ',nullif(s.d->>'review_reason',''),'تغير تخصيص مشاريع الموظف؛ يلزم إعادة المراجعة')) || CASE WHEN s.manual THEN '{}'::jsonb ELSE ?::text::jsonb END)::text,
 revision=p.revision+1,updated_at=?,mutation=? FROM splits s WHERE p.id=s.id AND (NOT s.manual OR s.d->>'project_id' IS DISTINCT FROM ?) RETURNING p.id
 ), logged AS (
 INSERT INTO audit(id,actor,record_id,action,at,details) SELECT ?,?,id,'manager_employee_project_assignment',?,? FROM saved
 ) SELECT id FROM saved`).bind(JSON.stringify(next),now,mutation,employee.id,employee.revision,
 JSON.stringify({project_id:project.id,project_name:project.data.name||'',project_number:next.project_number,employee_project_synced_at:now,manager_reviewed:false,split_confirmed:false,reviewed_by:null,reviewed_at:null,manager_reviewed_by:null,manager_reviewed_at:null,needs_review:true}),
 JSON.stringify({cost_project_id:project.id,cost_project_name:project.data.name||'',cost_allocations:inherited,employee_allocation_inherited:Boolean(next.cost_allocations.length)}),
 now,mutation,project.id,crypto.randomUUID(),u.email,now,JSON.stringify({from_project:d.project_id,to_project:project.id,cost_allocations:next.cost_allocations})).first();
 if(!result)throw Error('تغير سجل الموظف؛ حدّث الصفحة وأعد المحاولة');
}
