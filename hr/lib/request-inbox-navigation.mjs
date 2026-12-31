// Presentation only: consume the already authorized pending rows. Never grant access or change workflow state.
export const requestInboxStages=Object.freeze([
 {id:'preparation',title:'إعداد الطلب والمراجعة'},
 {id:'manager',title:'مدير المشروع / المدير المباشر'},
 {id:'projects',title:'إدارة المشاريع'},
 {id:'hr',title:'شؤون الموظفين'},
 {id:'finance',title:'الإدارة المالية'},
 {id:'other',title:'إجراءات أخرى'}
]);
export function requestInboxStage(row){
 const status=row?.status;
 if(status==='draft'||status==='returned'){
  if(row?.module==='scheduled_deductions'&&status==='draft')return 'projects';
  if(['appointments','terminations'].includes(row?.module))return 'hr';
  return 'preparation';
 }
 if(['project_manager','manager_review'].includes(status))return 'manager';
 if(['projects_director','projects_review'].includes(status))return 'projects';
 if(status==='hr')return 'hr';
 if(['finance','finance_review','finance_approved'].includes(status))return 'finance';
 if(status==='approved'&&['advances','leave_dues','scheduled_deductions'].includes(row?.module))return 'finance';
 return 'other';
}
export function requestInboxGroups(rows=[]){
 const groups=requestInboxStages.map(stage=>({...stage,records:[]}));
 const byId=new Map(groups.map(group=>[group.id,group]));
 const seen=new Set();
 for(const row of rows){
  if(!row?.id||seen.has(row.id))continue;
  seen.add(row.id);
  byId.get(requestInboxStage(row)).records.push(row);
 }
 return groups;
}
// Retain exact-status deep links from notices, plus ordered stage tabs.
export function requestInboxMatchesStage(row,filter){
 if(!filter)return true;
 return filter.startsWith('group:')?requestInboxStage(row)===filter.slice(6):row?.status===filter;
}
// The finance officer may also have the project_manager role. The workspace API
// still enforces its company, module and record permissions before this filter.
export function financeInboxHandoff(row){
 if(!row||row.data?._deleted||row.data?._archived)return false;
 const status=row.status;
 if(row.module==='payroll_batches')return ['finance_review','finance_approved'].includes(status);
 if(row.module==='advances')return ['approved','finance','finance_approved'].includes(status)&&!row.data?.paid_at;
 if(row.module==='leave_dues')return ['approved','finance','finance_approved'].includes(status)&&!row.data?.paid_at;
 if(row.module==='scheduled_deductions')return status==='approved'&&!row.data?.finance_approval_at;
 return ['leave','settlements','resignations'].includes(row.module)&&status==='finance';
}
