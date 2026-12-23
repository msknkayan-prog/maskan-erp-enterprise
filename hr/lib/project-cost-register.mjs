import {projectedPayrollPayout} from './payroll-payout-rounding.mjs';
import {approvedPaidLeaves,eligibleForPayroll} from './paid-leave.mjs';

export function projectAllocationParts(d){return Array.isArray(d.cost_allocations)&&d.cost_allocations.length?d.cost_allocations:[{project_id:d.cost_project_id||d.project_id||'',percent:100}];}
export function validProjectAllocation(parts){return Array.isArray(parts)&&parts.length>0&&parts.length<=100&&parts.every(p=>p&&p.project_id&&Number.isFinite(Number(p.percent))&&Number(p.percent)>0&&Number(p.percent)<=100&&Math.abs(Number(p.percent)*100-Math.round(Number(p.percent)*100))<1e-6)&&new Set(parts.map(p=>p.project_id)).size===parts.length&&parts.reduce((n,p)=>n+Math.round(Number(p.percent)*100),0)===10000;}
export function apportionCost(value,parts){let used=0,weight=0;const total=Math.round(Number(value||0)*100);return parts.map((p,i)=>{weight+=Math.round(Number(p.percent)*100);const next=i===parts.length-1?total:Math.round(total*weight/10000);const amount=(next-used)/100;used=next;return amount;});}

// Read only the authorized workspace projection. Keep cost-center record IDs independent.
// Payroll snapshots, not the current employee master allocations, define the month.
const cents=value=>Math.round(Number(value)*100);
const numeric=value=>value!==null&&value!==undefined&&value!==''&&Number.isFinite(Number(value));
export function projectCostRegister(records,month,{assignedOnly=false}={}){
 const batches=new Map(),employees=new Map(),byProject=new Map();
 for(const row of records){
  if(row.data?._deleted||row.data?._archived)continue;
  if(row.module==='payroll_batches'&&row.data?.month===month)batches.set(row.id,row);
  if(row.module==='employees')employees.set(row.id,row);
 }
 const paidLeaveIds=new Set(approvedPaidLeaves(records,month).map(row=>row.data.employee_id));
 let availableRows=0,incomplete=0,unallocated=0;
 const seen=new Set();
 for(const row of records){
  const d=row.data||{},batch=batches.get(d.batch_id);
  if(row.module!=='payroll'||!batch||d._deleted||d._archived||d.excluded||(d.month&&d.month!==month)||(assignedOnly&&row.assigned_for_review!==true)||seen.has(row.id))continue;
  seen.add(row.id);
  const paid=batch.status==='paid'||row.status==='paid'||Boolean(d.paid_at);
  if(!paid&&(row.payroll_return_hold||!(typeof row.payroll_employee_eligible==='boolean'?row.payroll_employee_eligible:eligibleForPayroll(employees.get(d.employee_id),paidLeaveIds,records,month))))continue;
  availableRows++;
  const payout=projectedPayrollPayout(row,batch);
  if(!numeric(d.salary)||!numeric(payout.net)){incomplete++;continue;}
  let parts=projectAllocationParts(d);
  const invalid=!validProjectAllocation(parts);
  if(invalid)parts=[{project_id:d.cost_project_id||d.project_id||'',percent:100}];
  if(!parts[0].project_id){unallocated++;continue;}
  const gross=apportionCost(d.salary,parts),net=apportionCost(payout.net,parts);
  for(let i=0;i<parts.length;i++){
   const p=parts[i],key=p.project_id;
   let item=byProject.get(key);
   if(!item){item={grossCents:0,netCents:0,employees:new Set(),details:[]};byProject.set(key,item);}
   item.grossCents+=cents(gross[i]);item.netCents+=cents(net[i]);item.employees.add(d.employee_id||row.id);
   item.details.push({id:row.id,employeeId:d.employee_id||row.id,name:d.employee_name||employees.get(d.employee_id)?.data?.name||'—',code:d.employee_number||d.employee_code||employees.get(d.employee_id)?.data?.code||'—',company:paid?d.cost_company||row.company:d.working_company||row.company,percent:Number(p.percent),gross:gross[i],net:net[i],paid,allocationReview:invalid});
  }
 }
 return {batchCount:batches.size,availableRows,incomplete,unallocated,byProject:new Map([...byProject].map(([id,item])=>[id,{gross:item.grossCents/100,net:item.netCents/100,count:item.employees.size,details:item.details.sort((a,b)=>String(a.name).localeCompare(String(b.name),'ar'))}]))};
}
export function visibleProjectCostTotals(projects,byProject){
 let gross=0,net=0,loaded=0;const employees=new Set();
 for(const p of projects){const v=byProject.get(p.id);if(!v)continue;loaded++;gross+=cents(v.gross);net+=cents(v.net);for(const d of v.details)employees.add(d.employeeId);}
 return {gross:gross/100,net:net/100,loaded,employees:employees.size};
}
