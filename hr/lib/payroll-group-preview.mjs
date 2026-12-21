// The UI may only confirm rows whose current preview has a server-issued receipt.
export const reviewItemPayload=({row_id,batch_id,revision,batch_revision})=>({row_id,batch_id,revision,batch_revision});
export function groupReviewCandidates(queue,entries,ids){
 if(!queue?.group||!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length)return null;
 const byId=new Map(queue.items.map(item=>[item.row_id,item]));
 const selected=ids.map(id=>byId.get(id));
 return selected.every(item=>item&&(queue.stage||!item.already_reviewed)&&entries?.[item.row_id]?.preview&&entries[item.row_id].receipt&&!entries[item.row_id].error&&!entries[item.row_id].confirmed)?selected:null;
}
// Preview is a read-only endpoint. Retry only transport/temporary service errors,
 // never a business validation or a payroll mutation.
export async function fetchPayrollPreviewWithRetry(fetchPreview,{attempts=3,timeoutMs=20000,delay=ms=>new Promise(resolve=>setTimeout(resolve,ms)),isCurrent=()=>true}={}){
 let last;
 for(let attempt=0;attempt<attempts&&isCurrent();attempt++){
  const controller=new AbortController();
  let timer;
  try{
   const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Object.assign(Error('انتهت مهلة تحميل المعاينة'),{temporary:true}));},timeoutMs);});
   return await Promise.race([Promise.resolve().then(()=>fetchPreview(controller.signal)),timeout]);
  }catch(error){
   last=error;
   const temporary=error?.temporary||error?.name==='AbortError'||error instanceof TypeError||error?.status===429||error?.status>=500;
   if(!temporary||attempt===attempts-1||!isCurrent())throw error;
  }finally{clearTimeout(timer);}
  await delay(500*(attempt+1));
 }
 throw last||Error('أغلقت نافذة المعاينة');
}
export async function loadPayrollPreviewPool(items,fetchPreview,onResult,isCurrent=()=>true,concurrency=4){
 let next=0;
 async function worker(){
  while(isCurrent()&&next<items.length){
   const item=items[next++];
   let result;
   try{result=await fetchPreview(item);if(!result?.preview||!result?.receipt)throw Error('تعذر تحميل نسخة المراجعة');}
   catch(e){result={error:e?.message||'تعذر تحميل بيانات الموظف'};}
   if(isCurrent())onResult(item,result);
  }
 }
 await Promise.all(Array.from({length:Math.min(items.length,Math.max(1,concurrency))},worker));
}

// A transaction can commit even if the browser loses its POST response. Only a
// fresh server projection with a current basket revision proves the move.
export function confirmedBasketSelection(items,rows){
 if(!Array.isArray(items)||!items.length||!Array.isArray(rows))return false;
 const byId=new Map(rows.map(r=>[r.id,r]));
 return items.every(item=>{
  const r=byId.get(item.row_id),b=byId.get(item.batch_id),d=r?.data||{};
  return r?.module==='payroll'&&b?.module==='payroll_batches'&&d.batch_id===item.batch_id&&
   ['draft','manager_review','projects_review'].includes(b.status)&&!b.data?._deleted&&!b.data?._archived&&
   !d.excluded&&!d._deleted&&!d._archived&&!d.paid_at&&!d.individual_finance_sent_at&&!d.individual_finance_approved_at&&r.status!=='paid'&&
   Number(r.revision)>Number(item.revision)&&Boolean(d.projects_basket_approved_at)&&Number(d.projects_basket_revision)===Number(r.revision);
 });
}
// One mutation only; reconciliation is read-only, including when the response
// is lost or delayed. A blocked atomic approval must never be silently retried.
export async function reconcileBasketSubmission(items,submit,readRows,{delay=ms=>new Promise(resolve=>setTimeout(resolve,ms)),pollAfter=7000,attempts=5}={}){
 const pending=Promise.resolve().then(submit).then(result=>({result}),error=>({error}));
 let outcome=null;
 for(let i=0;i<attempts;i++){
  if(!outcome)outcome=await Promise.race([pending,delay(pollAfter).then(()=>null)]);
  if(outcome?.error?.blocked?.length)throw outcome.error;
  const rows=await readRows().catch(()=>null);
  if(confirmedBasketSelection(items,rows))return {submitted:items.length,rows,recovered:!outcome?.result};
  if(outcome&&i+1<attempts)await delay(1500);
 }
 const error=Error(outcome?.error?.message||'تعذر التحقق من انتقال الرواتب إلى السلة. حدّث المسير قبل إعادة الاعتماد.');
 error.reconcileRequired=true;throw error;
}
