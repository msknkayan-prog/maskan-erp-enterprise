// Notifications follow the current action owner, not an administrator's broad access.
// This affects presentation only: the original records, permissions and workflow stay intact.
export function notificationFinancePhase(row){
 const module=row?.module,status=row?.status,d=row?.data||{};
 if(!row||d._deleted||d._archived||['paid','rejected','cancelled'].includes(status))return 'complete';
 // A returned or reopened draft belongs to the preparer again, even if a prior
 // submission timestamp is still present for audit purposes.
 if(['returned','draft','projects_director','projects_review','project_manager','manager_review','hr'].includes(status))return '';
 if(module==='leave_dues'&&(d.paid_at||d.payment_receipt||d.payment_reference))return 'complete';
 if(module==='advances'&&d.paid_at)return 'complete';
 if(module==='scheduled_deductions'&&d.finance_approval_at)return 'complete';
 if(['finance','finance_review','finance_approved'].includes(status))return 'pending';
 if(status==='approved'&&['advances','leave_dues','scheduled_deductions'].includes(module))return 'pending';
 return '';
}

// Assemble one visible request register from already permission-filtered sources.
export function notificationRequestRows({requests=[],finance=[],preparations=[],financeOwner=false}={}) {
 const result=[],seen=new Set();
 function add(kind,record,preparation){
  if(!record?.id)return;
  const phase=notificationFinancePhase(record);
  if(phase==='complete'||(kind==='finance'||phase==='pending')&&!financeOwner)return;
  // A finance-stage statement can never appear as an upstream preparation task.
  if(kind==='preparation'&&phase==='pending')return;
  const key='request:'+record.id;
  if(seen.has(key))return;
  seen.add(key);
  result.push({key,kind,record,preparation,updated:String(record.updated_at||record.created_at||preparation?.leave?.updated_at||'')});
 }
 // Finance handoffs and returned/preparation items take precedence over generic requests.
 for(const record of finance)add('finance',record);
 for(const preparation of preparations)if(preparation?.leave)add('preparation',preparation.dues||preparation.leave,preparation);
 for(const record of requests)add('request',record);
 return result.sort((a,b)=>b.updated.localeCompare(a.updated)||a.key.localeCompare(b.key));
}
