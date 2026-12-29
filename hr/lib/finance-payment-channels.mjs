// Independent evidence for each approved payment channel; amounts are integer cents.
const methods=['bank','cash'];
export const channelAmount=(row,method)=>methods.includes(method)&&row?.data?.[method+'_amount']!==null&&row?.data?.[method+'_amount']!==undefined&&row?.data?.[method+'_amount']!==''&&Number.isFinite(Number(row.data[method+'_amount']))&&Number(row.data[method+'_amount'])>=0?Math.round(Number(row.data[method+'_amount'])*100):null;
export function hasFinanceChannelEvidence(row){const evidence=row?.data?.finance_payment_channels;return evidence!=null&&(!evidence||typeof evidence!=='object'||Array.isArray(evidence)||Object.keys(evidence).length>0);}
export function financeChannelProof(row,method){
 const amount=channelAmount(row,method),proof=row?.data?.finance_payment_channels?.[method];
 return methods.includes(method)&&Number.isSafeInteger(amount)&&amount>0&&proof&&proof.amount_cents===amount&&typeof proof.reference==='string'&&proof.reference.trim()&&proof.reference.length<=200&&typeof proof.confirmed_by==='string'&&proof.confirmed_by.trim()&&typeof proof.confirmed_at==='string'&&Number.isFinite(Date.parse(proof.confirmed_at))?proof:null;
}
export function financePendingChannelAmount(row,method){return financeChannelProof(row,method)?0:channelAmount(row,method)??0;}
export function financeChannelPaymentPlan(row,method,confirmedCents,reference,actor,now){
 const bank=channelAmount(row,'bank'),cash=channelAmount(row,'cash'),net=Number(row?.data?.net)*100;
 if(!methods.includes(method)||!Number.isSafeInteger(bank)||!Number.isSafeInteger(cash)||!Number.isFinite(net)||Math.round(net)!==bank+cash||bank+cash<=0||channelAmount(row,method)<=0||confirmedCents!==channelAmount(row,method))throw Error('تغير توزيع الراتب أو مبلغ القناة؛ حدّث الكشف');
 if(row.status==='paid'||row.data.paid_at)throw Error('تم توثيق صرف الراتب بالفعل');
 const existing=row.data.finance_payment_channels??{};
 if(typeof existing!=='object'||Array.isArray(existing)||Object.keys(existing).some(key=>!methods.includes(key)||!financeChannelProof(row,key)))throw Error('توجد بيانات إثبات صرف غير متطابقة؛ راجع السجل المالي');
 if(financeChannelProof(row,method))throw Error('سبق توثيق الصرف بهذه الطريقة');
 if(typeof reference!=='string'||!reference.trim()||reference.length>200||typeof actor!=='string'||!actor.trim()||!Number.isFinite(Date.parse(now)))throw Error('مرجع وتاريخ إثبات الصرف مطلوبان');
 const channels={...existing,[method]:{amount_cents:confirmedCents,reference:reference.trim(),confirmed_by:actor,confirmed_at:now}};
 const fullyPaid=methods.every(key=>channelAmount(row,key)===0||Boolean(channels[key]));
 return {channels,fullyPaid};
}
