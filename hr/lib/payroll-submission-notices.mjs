// Derive reminders from the authorized server projection. Never infer ownership
// from the project or the historical payroll sender; current independent assignment wins.
import {managerPayrollHandoffState} from './manager-payroll-handoff.mjs';
import {magdiGeneralManagerEmail} from './project-manager-roster.mjs';
const account=value=>String(value||'').trim().toLowerCase();
const active=r=>r&&!r.data?._deleted&&!r.data?._archived;

export function payrollSubmissionNotices({rows=[],month,user,canMonitorAll=false,canMonitorOwn=false,companyKey=value=>String(value||'').trim()}={}){
 if(!user?.email||user.is_active===false||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||(!canMonitorAll&&!canMonitorOwn))return [];
 const actor=account(user.email),employees=new Map(rows.filter(r=>r.module==='employees'&&active(r)&&r.in_manager_register!==false).map(r=>[r.id,r]));
 const batchById=new Map(rows.filter(r=>r.module==='payroll_batches'&&r.data?.month===month&&active(r)).map(r=>[r.id,r]));
 const notices=new Map(),reservedEmployees=new Set();
 for(const row of rows){
  if(row.module!=='payroll'||row.data?.month!==month||!active(row)||row.data?.excluded)continue;
  const d=row.data,batch=batchById.get(d.batch_id);
  // A submitted/approved/payed duplicate must not create another reminder.
  if(batch&&(d.manager_projects_sent_at||d.projects_basket_approved_at||d.individual_finance_sent_at||d.individual_finance_approved_at||d.paid_at||row.status==='paid'||['finance_review','finance_approved','finance','paid'].includes(batch.status)))reservedEmployees.add(d.employee_id);
  if(!batch||row.payroll_employee_eligible!==true||d.projects_basket_approved_at)continue;
  const master=employees.get(d.employee_id);
  // Payroll's assigned_for_review flag is the server's actual handoff scope;
  // global users require the current employee assignment to identify the manager.
  const owner=account(master?.current_employee_manager_email||row.current_employee_manager_email||(!canMonitorAll&&canMonitorOwn&&row.assigned_for_review===true?actor:''));
  if(!owner||owner===magdiGeneralManagerEmail||(!canMonitorAll&&(!canMonitorOwn||owner!==actor||row.assigned_for_review!==true)))continue;
  if(master&&companyKey(master.data?.working_company||master.company)!==companyKey(batch.company))continue;
  if(row.company!==batch.company)continue;
  const state=managerPayrollHandoffState(row,batch,owner);
  if(!['pending','reviewed'].includes(state))continue;
  const employeeId=String(d.employee_id||'');
  if(!employeeId)continue;
  const employeeNumber=String(master?.data?.code||master?.code||d.employee_number||'');
  const employeeName=String(master?.data?.name||d.employee_name||'موظف');
  const managerName=String(master?.current_employee_manager_name||row.current_employee_manager_name||'المدير المباشر');
  const status=d.manager_projects_returned_at?'أعيد للمدير · بانتظار إعادة الإرسال':state==='reviewed'&&!d.monthly_inputs_pending?'تمت المراجعة · بانتظار الإرسال':'بانتظار المراجعة والإرسال';
  const notice={id:row.id,employeeId,employeeNumber,employeeName,managerEmail:owner,managerName,company:batch.company,batchId:batch.id,month,status};
  if(!notices.has(employeeId))notices.set(employeeId,notice);
 }
 return [...notices.values()].filter(n=>!reservedEmployees.has(n.employeeId)).sort((a,b)=>a.managerName.localeCompare(b.managerName,'ar')||a.employeeName.localeCompare(b.employeeName,'ar'));
}
export function groupPayrollSubmissionNotices(notices=[]){
 const groups=new Map();
 for(const notice of notices){if(!groups.has(notice.managerEmail))groups.set(notice.managerEmail,{managerEmail:notice.managerEmail,managerName:notice.managerName,items:[]});groups.get(notice.managerEmail).items.push(notice);}
 return [...groups.values()].sort((a,b)=>a.managerName.localeCompare(b.managerName,'ar'));
}
