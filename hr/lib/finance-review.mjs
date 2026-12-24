// Finance may change the payment channel, never the approved wage or deductions.
export function financeSplitAmounts(data,bankCents){
 const net=Math.round(Number(data.net)*100);
 if(!Number.isSafeInteger(bankCents)||bankCents<0||bankCents>net||!Number.isSafeInteger(net)||net<=0)throw Error('مبلغ التحويل يجب أن يكون بين صفر وصافي الراتب');
 if(Number.isInteger(Number(data.net))&&bankCents%100!==0)throw Error('أدخل مبلغًا صحيحًا بالريال دون كسور');
 const bank=bankCents/100,cash=(net-bankCents)/100;
 return {bank_amount:bank,cash_amount:cash,method:bank===0?'cash':cash===0?'bank':'mixed'};
}
// WhatsApp supports emphasis and colored emoji, not custom text colors.
// Use these same company accents for the detailed PDF and in-app preview.
const noticeAccents={
 'مسكن الكيان':{emoji:'🟩',color:'#22513e'},'رياح الاعمار':{emoji:'🟦',color:'#315581'},
 'شركة البلد المتحدة':{emoji:'🟨',color:'#755126'},'شركة احواض الطاقة':{emoji:'🟪',color:'#644c8a'},
 'سمارت برووف':{emoji:'🟧',color:'#a45e2f'},'مشاريع حصن الحضارة':{emoji:'🟥',color:'#873e43'},
 'المعايير العصرية':{emoji:'🟫',color:'#65503a'},'مؤسسة المعايير العصرية لأعمال التكييف':{emoji:'🟫',color:'#65503a'},
 'بيت الكيان':{emoji:'⬛',color:'#465469'}
};
export const financeNoticeAccent=company=>noticeAccents[company]||{emoji:'🔹',color:'#22513e'};
export function financeApprovalMessage(rows,month,companyName){
 const groups=new Map(),seen=new Set();
 for(const row of rows){const d=row.data;if(seen.has(row.id)||!d.individual_finance_approved_at||Number(d.individual_finance_approved_revision)!==Number(row.revision)||d.paid_at||row.status==='paid'||d.excluded||d._deleted||d._archived)continue;
 const amounts=['net','bank_amount','cash_amount'].map(key=>d[key]!==null&&d[key]!==undefined&&d[key]!==''&&Number.isFinite(Number(d[key]))&&Number(d[key])>=0?Math.round(Number(d[key])*100):null);
 if(amounts.some(n=>!Number.isSafeInteger(n))||amounts[0]<=0||amounts[0]!==amounts[1]+amounts[2])continue;
 seen.add(row.id);
 const name=companyName(row.company),g=groups.get(name)||{bank:0,cash:0,count:0};g.bank+=Math.round(Number(d.bank_amount)*100);g.cash+=Math.round(Number(d.cash_amount)*100);g.count++;groups.set(name,g);}
 if(!seen.size)return '';
 const fmt=n=>(n/100).toLocaleString('en-US',{maximumFractionDigits:2});
 const lines=[...groups].flatMap(([name,g])=>[financeNoticeAccent(name).emoji+' *'+name+' ('+g.count+' موظف)*','تحويل: '+fmt(g.bank)+' | كاش: '+fmt(g.cash),'الصافي: *'+fmt(g.bank+g.cash)+' ر.س*','']);
 const total=[...groups.values()].reduce((a,g)=>({bank:a.bank+g.bank,cash:a.cash+g.cash}),{bank:0,cash:0});
 return ['*إشعار اعتماد الرواتب للصرف*','شهر المسير: *'+month+'*','تم الاعتماد لدى المدير المالي - حسب الشركة الكفيلة.','',...lines,'*الإجمالي العام ('+seen.size+' راتب)*','الإجمالي: تحويل '+fmt(total.bank)+' | كاش '+fmt(total.cash)+' | الكلي '+fmt(total.bank+total.cash)+' ر.س','','📎 كشف تفصيلي PDF حسب الشركة الكفيلة.','الاعتماد لا يعني تنفيذ الدفع الفعلي.'].join('\n');
}

// Manual WhatsApp acknowledgement is tied to the exact current approved payroll revision.
// It is not a delivery receipt and never records payment.
export function financeNoticeConfirmed(row){
 const d=row?.data||{};return Boolean(d.individual_finance_approved_at&&d.finance_notice_confirmed_at&&d.finance_notice_confirmed_by&&d.finance_notice_approval_at===d.individual_finance_approved_at&&Number(d.finance_notice_confirmed_revision)===Number(row.revision)&&Number(d.individual_finance_approved_revision)===Number(row.revision)&&Number(d.individual_finance_revision)===Number(row.revision)&&!d.paid_at&&row.status!=='paid'&&!d.excluded&&!d._deleted&&!d._archived);
}

// Client verification of committed changes against the authorized refreshed registers.
// The server still performs the actual revision-checked transaction and audit.
const finiteCents=value=>value!==null&&value!==undefined&&value!==''&&Number.isFinite(Number(value))?Math.round(Number(value)*100):null;
export function financeScheduleSaveVerified(records,previous,request,result){
 if(!Array.isArray(records)||result?.status!=='finance_schedule_adjusted'||!result.preview)return false;
 const row=records.find(r=>r.module==='payroll'&&r.id===previous.id),p=result.preview,d=row?.data||{};
 if(!row||Number(row.revision)!==Number(previous.revision)+1||Number(d.individual_finance_revision)!==Number(row.revision)||d.individual_finance_approved_at||d.paid_at||row.status==='paid'||!d.split_confirmed||d.month!==previous.data.month||row.company!==previous.company)return false;
 for(const [field,key] of [['net','net_cents'],['bank_amount','bank_cents'],['cash_amount','cash_cents'],['advance_deduction','advance_cents'],['scheduled_deduction','scheduled_cents']])if(finiteCents(d[field])!==p[key])return false;
 if(request.plan_kind==='additional')return finiteCents(d.finance_additional_deduction??0)===request.installment_cents&&finiteCents(d.deductions)===p.other_cents;
 if(!['advance','scheduled'].includes(request.plan_kind))return false;
 const plan=records.find(r=>r.module===(request.plan_kind==='advance'?'advances':'scheduled_deductions')&&r.id===request.plan_id);
 return Boolean(plan&&Number(plan.revision)===Number(request.plan_revision)+1&&finiteCents(plan.data?.monthly_deduction)===request.installment_cents&&finiteCents(plan.data?.installment_amount)===request.installment_cents&&Number(plan.data?.remaining_installments)===p.remaining_installments&&finiteCents(plan.data?.final_installment)===p.final_installment_cents);
}

// Patch exact committed revisions without reloading the full workspace. Never replace
// newer rows from another tab or add out-of-scope records absent from the register.
export function mergeFinanceScheduleRecords(records,patches){
 if(!Array.isArray(records)||!Array.isArray(patches))return records;
 const map=new Map(patches.map(p=>[p.id,p]));
 return records.map(row=>{
  const p=map.get(row.id);
  if(!p||p.module!==row.module||p.company!==row.company||Number(p.revision)!==Number(row.revision)+1)return row;
  return {...row,...p,data:{...row.data,...p.data}};
 });
}

export function financeNoticePending(row){const d=row?.data||{};return Boolean(row?.module==='payroll'&&d.individual_finance_sent_at&&d.individual_finance_approved_at&&Number(d.individual_finance_approved_revision)===Number(row.revision)&&Number(d.individual_finance_revision)===Number(row.revision)&&!d.paid_at&&row.status!=='paid'&&!d.excluded&&!d._deleted&&!d._archived&&Number(d.net)>0&&!financeNoticeConfirmed(row));}
export function financeNoticeCoversAll(pending,selected){const ids=new Set(selected.map(r=>r.id||r.row_id));return pending.length===ids.size&&pending.every(r=>ids.has(r.id));}
