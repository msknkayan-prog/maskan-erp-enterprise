// Contractual schedule and cash coverage are separate from certification.
// Amounts are in cents to preserve the total and avoid phantom balances.
const cents=value=>Math.max(0,Math.round(Number(value||0)*100));
const money=value=>value/100;
const coveragePercent=(covered,gross)=>gross<=0||covered<=0?0:covered>=gross?100:Math.max(.01,Math.min(99.99,Math.round(covered*10000/gross)/100));
const validPercent=value=>value!==null&&value!==undefined&&value!==''&&Number.isFinite(Number(value))&&Number(value)>=0&&Number(value)<=100;
const iso=value=>String(value||'').slice(0,10);
const sequence=(a,b)=>Number(a.sequence_no||0)-Number(b.sequence_no||0)||String(a.id).localeCompare(String(b.id));
const requiresExtraEvidence=i=>/(حسن\s*(الأعمال|اعمال|أعمال|التنفيذ)|حجز\s*الضمان|فترة\s*(الضمان|الصيانة)|بعد\s*(مرور\s*)?(سنة|عام|اثني عشر شهر|12\s*شهر|١٢\s*شهر)|بعد\s*(\d+|[٠-٩]+)\s*(يوم|أيام)\s*(من|عمل)|بعد\s*انتهاء\s*(مدة|فترة)\s*(الضمان|الصيانة))/i.test(String(i.description||'')+' '+String(i.title||''));
const signingOnly=i=>/(?:مقدمة\s*)?(?:عند|بعد)\s*توقيع\s*(?:العقد|الاتفاقية|الإتفاقية)/.test(String(i.description||'').trim())&&!/(بعد الانتهاء|بعد التنفيذ|بعد إنجاز|مقابل سند)/.test(String(i.description||''));
export function paymentForecast(contract,scope,date){
 const c=contract||{}, payments=(scope?.installments||[]).filter(i=>i.status==='scheduled').slice().sort(sequence);
 const receipts=scope?.receipts||[], claims=scope?.claims||[];
 const opening=cents(c.opening_received), manualCount=payments.filter(i=>i.opening_credit_confirmed_at).length;
 const manual=payments.length>0&&manualCount===payments.length;
 // Keep any excess opening balance separate from the contractual schedule.
 let grossBase=0;
 const grossById=new Map(payments.map(i=>{
  const next=grossBase+cents(i.amount_ex_vat),vat=Number(c.vat_rate||0);
  const gross=i.contractual_gross!=null?cents(i.contractual_gross):Math.max(0,Math.round(next*(1+vat))-Math.round(grossBase*(1+vat)));
  grossBase=next;return [i.id,gross];
 }));
 const scheduledGross=[...grossById.values()].reduce((a,b)=>a+b,0);
 const allocatable=Math.min(opening,scheduledGross);
 const excess=Math.max(0,opening-scheduledGross);
 const manualValid=manual&&payments.every(i=>i.opening_credit_inc_vat!=null&&Number.isFinite(Number(i.opening_credit_inc_vat))&&Number(i.opening_credit_inc_vat)>=0&&cents(i.opening_credit_inc_vat)<=grossById.get(i.id))&&payments.reduce((v,i)=>v+cents(i.opening_credit_inc_vat),0)===allocatable;
 const partialManual=manualCount>0&&!manualValid;
 const blockedScope=Number(c.retention_percent||0)>0||receipts.some(r=>!r.claim_id&&!r.installment_id)||partialManual||excess>0;
 const progress=validPercent(c.project_progress_percent)?Number(c.project_progress_percent):null;
 const validStatus=['active','completed'].includes(c.contract_status);
 let left=opening, cumulative=0, totalAllocated=0, paidCount=0, estimated=0;
 const rows=new Map();
 for(const i of payments){
  const gross=grossById.get(i.id);
  const percent=i.payment_percent!=null&&i.payment_percent!==''?Number(i.payment_percent):NaN;
  // Fixed-amount items have no contractual % threshold; require explicit stage verification.
  const threshold=Number.isFinite(percent)&&percent>0?Math.min(100,cumulative+percent):null;
  if(threshold!==null)cumulative=threshold;
  const credit=manualValid?Math.min(gross,cents(i.opening_credit_inc_vat)):partialManual?0:Math.min(left,gross);
  left=Math.max(0,left-credit); totalAllocated+=credit;
  const claim=claims.find(cl=>cl.installment_id===i.id&&cl.status!=='cancelled');
  const claimPaid=claim?receipts.filter(r=>r.claim_id===claim.id).reduce((a,r)=>a+cents(r.amount_inc_vat),0):0;
  const directPaid=receipts.filter(r=>!r.claim_id&&r.installment_id===i.id).reduce((a,r)=>a+cents(r.amount_inc_vat),0);
  const covered=Math.min(gross,credit+directPaid+claimPaid);
  // A proposed opening allocation is not evidence that this particular installment was collected.
  const confirmedOpening=manualValid?credit:0;
  const confirmedReceipt=Math.min(Math.max(0,gross-confirmedOpening),directPaid+claimPaid);
  const confirmedCovered=confirmedOpening+confirmedReceipt;
  const fullyCoveredConfirmed=gross>0&&confirmedCovered>=gross;
  const balance=Math.max(0,gross-covered);
  const passedDate=!i.due_date||iso(i.due_date)<=date;
  const verified=validPercent(i.progress_percent)&&Number(i.progress_percent)===100;
  const isAdvance=signingOnly(i)&&!!iso(c.signed_date)&&iso(c.signed_date)<=date;
  const extraEvidence=requiresExtraEvidence(i);
  const reached=validStatus&&passedDate&&(verified||(!extraEvidence&&(isAdvance||(threshold!==null&&progress!==null&&progress+1e-6>=threshold))));
  // A partial receipt identifies a remaining payment balance for review, not proof that the milestone was achieved.
  // Keep date, warranty and settlement restrictions; only an independently verified stage can authorize a claim.
  const partialBalance=validStatus&&passedDate&&!extraEvidence&&covered>0&&balance>0;
  const estimateFromPartial=!claim&&!reached&&partialBalance&&!blockedScope;
  const estimate=!claim&&(reached||estimateFromPartial)&&!blockedScope?balance:0;
  if(gross>0&&covered>=gross)paidCount++;
  estimated+=estimate;
  rows.set(i.id,{gross:money(gross),opening:money(credit),covered:money(covered),remaining:money(balance),coveragePercent:coveragePercent(covered,gross),confirmedPercent:coveragePercent(confirmedCovered,gross),estimate:money(estimate),estimateFromPartial,threshold,verified,reached,confirmed:manualValid||opening===0,confirmedOpening:money(confirmedOpening),confirmedReceipt:money(confirmedReceipt),directReceipt:money(directPaid),claimReceipt:money(claimPaid),confirmedCovered:money(confirmedCovered),fullyCoveredConfirmed,blockedScope,fullyCovered:gross>0&&covered>=gross});
 }
 return {rows,unallocated:money(Math.max(0,opening-totalAllocated)),allocated:money(totalAllocated),estimated:money(estimated),paidCount,manualValid,partialManual,excess:money(excess)};
}

// Presentation only: the colour is based on confirmed cash, never on a
// projected opening allocation or a manager's certification.
export function collectionDisplay(row,due=null){
 const gross=cents(row?.gross),confirmed=Math.min(gross,cents(row?.confirmedCovered));
 const proposed=Math.min(gross,Math.max(confirmed,cents(row?.covered)));
 const pending=Math.max(0,proposed-confirmed);
 const state=gross>0&&confirmed===gross?'paid':confirmed>0?'partial':pending>0?'proposed':Number(due)>0?'unpaid':'waiting';
 return {state,amount:money(confirmed),pending:money(pending),remaining:money(gross-confirmed),percent:coveragePercent(confirmed,gross)};
}

// The financial remainder is the complement of distributed cash, not a
// technical milestone. Keep proposed allocations explicitly distinguishable.
export function collectionRemainingPercent(row){
 const gross=cents(row?.gross);
 if(!gross)return 0;
 const distributed=Math.min(gross,cents(row?.covered));
 return coveragePercent(gross-distributed,gross);
}

// A single actual bank/cash receipt may be split into mutually exclusive legs.
// First clear outstanding issued claims; then allocate to eligible unclaimed
// installments in contractual order. Never reprice an approved document.
export function planContractCollection(c,scope,amount,date){
 if(!['active','completed'].includes(c?.contract_status))throw Error('العقد متوقف أو مؤرشف');
 if(String(c.notes||'').split('\n').some(line=>line.trim().startsWith('مراجعة إلزامية قبل المطالبة:')))throw Error('العقد موقوف للمراجعة الإلزامية');
 const value=Number(amount);if(!Number.isFinite(value)||value<=0||cents(value)<=0)throw Error('أدخل مبلغ التحصيل الفعلي');
 const payments=(scope.installments||[]).filter(i=>i.status==='scheduled').slice().sort(sequence);
 const claims=scope.claims||[],receipts=scope.receipts||[],forecast=paymentForecast(c,scope,date);
 let left=cents(value);const legs=[];
 const allocate=(cap,target)=>{const take=Math.min(left,Math.max(0,cap));if(take>0){legs.push({...target,amount_inc_vat:money(take)});left-=take;}};
 // Use issued claims only, within the claim's frozen amount.
 const issued=claims.filter(cl=>cl.status==='issued').slice().sort((a,b)=>{
  const i=payments.find(p=>p.id===a.installment_id),j=payments.find(p=>p.id===b.installment_id);
  return sequence(i||{id:a.id},j||{id:b.id})||String(a.id).localeCompare(String(b.id));
 });
 for(const cl of issued){
  const already=receipts.filter(r=>r.claim_id===cl.id).reduce((a,r)=>a+cents(r.amount_inc_vat),0);
  allocate(cents(cl.amount_inc_vat)-already,{claim_id:cl.id,installment_id:null,label:cl.claim_no||'مطالبة صادرة'});
 }
 if(left>0){
  if(cents(c.opening_received)>0&&!forecast.manualValid)throw Error('ثبّت توزيع الرصيد الافتتاحي أولًا');
  if(forecast.excess>0||Number(c.retention_percent||0)>0||receipts.some(r=>!r.claim_id&&!r.installment_id))throw Error('يلزم تسوية الرصيد أو حجز الضمان قبل توزيع تحصيل عام');
  for(const i of payments){
   if(left<=0)break;
   if(i.pm_approved_at||claims.some(cl=>cl.installment_id===i.id))continue;
   const row=forecast.rows.get(i.id);
   allocate(cents(row?.remaining),{claim_id:null,installment_id:i.id,label:i.installment_no||i.title||'دفعة تعاقدية'});
  }
 }
 if(left>0)throw Error('المبلغ أكبر من الدفعات القابلة للتوزيع؛ راجع المطالبات المعتمدة غير الصادرة أو جدول العقد');
 return legs;
}

// Explicit site confirmation is a technical fact, unaffected by forecast or cash allocation.
export function siteEntitlement(installment,row,date){
 const i=installment||{},confirmed=Boolean(i.site_due_confirmed_at);
 if(!confirmed)return {confirmed:false,revoked:Boolean(i.site_due_revoked_at),due:0,overdue:false,dueDate:null,status:i.site_due_revoked_at?'revoked':'unconfirmed'};
 const gross=cents(row?.gross),covered=Math.min(gross,cents(row?.confirmedCovered));
 const due=money(gross-covered),dueDate=iso(i.site_due_date||i.due_date||i.site_due_confirmed_at),overdue=due>0&&!!dueDate&&dueDate<date;
 return {confirmed:true,revoked:false,due,overdue,dueDate,status:due===0?'site_paid':overdue?'site_overdue':'site_due'};
}

// Display financial percentages without rounding a positive residual to zero
// or a partially collected payment to 100%. Keep the exact cents unchanged.
export function formatCollectionRatio(amount,gross){
 const g=cents(gross),a=Math.min(g,cents(amount));
 if(!g||!a)return '0.00%';
 if(a===g)return '100.00%';
 const p=100*a/g;
 if(p<.01)return '<0.01%';
 if(p>99.99)return '>99.99%';
 return p.toFixed(2)+'%';
}
