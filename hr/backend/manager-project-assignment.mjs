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
 next.cost_allocations=parts.length?await validatedProjectAllocation(db,parts,project.id,(canonicalCompany(d.working_company)||canonicalCompany(employee.company)),projects,next):[];
 if(!changed&&d.project_name===next.project_name&&String(d.project_number||'')===next.project_number&&JSON.stringify(d.cost_allocations||[])===JSON.stringify(next.cost_allocations))return;
 // Existing payroll rows are snapshots of their own month. A new assignment
 // becomes the default only for new payroll rows; never rewrite existing costs.
 const result=await db.prepare(`WITH saved AS (
 UPDATE records SET data=?,revision=revision+1,updated_at=?,mutation=? WHERE id=? AND module='employees' AND revision=? RETURNING id
 ), logged AS (
 INSERT INTO audit(id,actor,record_id,action,at,details) SELECT ?,?,id,'manager_employee_project_assignment',?,? FROM saved
 ) SELECT id FROM saved`).bind(JSON.stringify(next),now,mutation,employee.id,employee.revision,
 crypto.randomUUID(),u.email,now,JSON.stringify({from_project:d.project_id,to_project:project.id,cost_allocations:next.cost_allocations,preserve_existing_payroll:true})).first();
 if(!result)throw Error('تغير سجل الموظف؛ حدّث الصفحة وأعد المحاولة');
}
