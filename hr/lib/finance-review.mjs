// Finance may change the payment channel, never the approved wage or deductions.
export function financeSplitAmounts(data,bankCents){
 const net=Math.round(Number(data.net)*100);
 if(!Number.isSafeInteger(bankCents)||bankCents<0||bankCents>net||!Number.isSafeInteger(net)||net<=0)throw Error('مبلغ التحويل يجب أن يكون بين صفر وصافي الراتب');
 if(Number.isInteger(Number(data.net))&&bankCents%100!==0)throw Error('أدخل مبلغًا صحيحًا بالريال دون كسور');
 const bank=bankCents/100,cash=(net-bankCents)/100;
 return {bank_amount:bank,cash_amount:cash,method:bank===0?'cash':cash===0?'bank':'mixed'};
}
export function financeApprovalMessage(rows,month,companyName){
 const groups=new Map(),seen=new Set();
 for(const row of rows){const d=row.data;if(seen.has(row.id)||!d.individual_finance_approved_at||Number(d.individual_finance_approved_revision)!==Number(row.revision)||d.paid_at||row.status==='paid'||d.excluded||d._deleted||d._archived)continue;
 const amounts=['net','bank_amount','cash_amount'].map(key=>d[key]!==null&&d[key]!==undefined&&d[key]!==''&&Number.isFinite(Number(d[key]))&&Number(d[key])>=0?Math.round(Number(d[key])*100):null);
 if(amounts.some(n=>!Number.isSafeInteger(n))||amounts[0]<=0||amounts[0]!==amounts[1]+amounts[2])continue;
 seen.add(row.id);
 const name=companyName(row.company),g=groups.get(name)||{bank:0,cash:0,count:0};g.bank+=Math.round(Number(d.bank_amount)*100);g.cash+=Math.round(Number(d.cash_amount)*100);g.count++;groups.set(name,g);}
 if(!seen.size)return '';
 const fmt=n=>(n/100).toLocaleString('en-US',{maximumFractionDigits:2});
 const lines=[...groups].map(([name,g])=>name+' ('+g.count+'): تحويل '+fmt(g.bank)+' | كاش '+fmt(g.cash)+' | الإجمالي '+fmt(g.bank+g.cash)+' ر.س');
 const total=[...groups.values()].reduce((a,g)=>({bank:a.bank+g.bank,cash:a.cash+g.cash}),{bank:0,cash:0});
 return ['تم اعتماد صرف رواتب شهر '+month+' لدى المدير المالي.',...lines,'الإجمالي: تحويل '+fmt(total.bank)+' | كاش '+fmt(total.cash)+' | الكلي '+fmt(total.bank+total.cash)+' ر.س','الاعتماد لا يعني تنفيذ الدفع الفعلي.'].join('\n');
}

// Manual WhatsApp acknowledgement is tied to the exact current approved payroll revision.
// It is not a delivery receipt and never records payment.
export function financeNoticeConfirmed(row){
 const d=row?.data||{};return Boolean(d.individual_finance_approved_at&&d.finance_notice_confirmed_at&&d.finance_notice_confirmed_by&&d.finance_notice_approval_at===d.individual_finance_approved_at&&Number(d.finance_notice_confirmed_revision)===Number(row.revision)&&Number(d.individual_finance_approved_revision)===Number(row.revision)&&Number(d.individual_finance_revision)===Number(row.revision)&&!d.paid_at&&row.status!=='paid'&&!d.excluded&&!d._deleted&&!d._archived);
}
