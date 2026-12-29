import {canonicalCustomerName,customerNameKey,sameCustomer} from './customer-names.mjs';
import {displayCompany,unifiedContractValues} from './unified-contract-register.mjs';
import {claimCompanyCss} from './company-claim-theme.mjs';
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const cents=v=>v==null||v===''||!Number.isFinite(Number(v))?null:Math.round(Number(v)*100);
const sum=values=>values.some(v=>v==null)?null:values.reduce((a,b)=>a+b,0);
const money=v=>v==null?'غير مسجل':(v/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const eligible=r=>Boolean(r?._financial&&r.alias_of_row==null&&['approved','linked'].includes(r.review_status)&&!['archived','draft'].includes(r._financial.contract_status));
export function customerStatementOptions(scopedRows){
 const map=new Map();
 for(const r of scopedRows||[]){if(!eligible(r))continue;const v=unifiedContractValues(r),customer=canonicalCustomerName(v.customer),company=displayCompany(r);
  if(!customer||!company)continue;
  const key=JSON.stringify([company,customerNameKey(customer)]);
  if(!map.has(key))map.set(key,{key,company,customer,count:0});
  map.get(key).count++;
 }
 return [...map.values()].sort((a,b)=>a.customer.localeCompare(b.customer,'ar')||a.company.localeCompare(b.company,'ar'));
}
// No source-only, archived, draft or out-of-scope lines; each authoritative ledger contract once.
export function customerStatementData(scopedRows,selection,receipts=[],claims=[]){
 if(!selection?.company||!selection?.customer)return null;
 const seen=new Set(),entries=[];
 for(const r of scopedRows||[]){
  if(!eligible(r)||displayCompany(r)!==selection.company||!sameCustomer(unifiedContractValues(r).customer,selection.customer))continue;
  const id=String(r._financial.id);if(seen.has(id))continue;seen.add(id);
  const v=unifiedContractValues(r),claimRows=claims.filter(cl=>String(cl.contract_id)===id&&cl.status==='issued'),receiptRows=receipts.filter(rc=>String(rc.contract_id)===id);
  const claimOutstanding=claimRows.map(cl=>{const amount=cents(cl.amount_inc_vat),paid=sum(receiptRows.filter(rc=>rc.claim_id===cl.id).map(rc=>cents(rc.amount_inc_vat)));return amount==null||paid==null?null:Math.max(0,amount-paid);});
  entries.push({id,contract:v.contract_no||'—',project:v.project_name||'—',status:v.contract_status||'—',gross:cents(v.total_inc_vat),opening:cents(v.opening_received),newPaid:cents(v.new_received),paid:cents(v.amount_paid),balance:cents(v.amount_remaining),issuedOutstanding:sum(claimOutstanding),openingDate:v.opening_received_date||r._financial.opening_received_date||''});
 }
 if(!entries.length)return null;
 entries.sort((a,b)=>a.project.localeCompare(b.project,'ar')||a.contract.localeCompare(b.contract,'ar'));
 const byId=new Map(entries.map(e=>[e.id,e])),batch=new Map(),seenReceipts=new Set();
 for(const r of receipts||[]){
  const id=String(r.contract_id);if(!byId.has(id)||!r.id||seenReceipts.has(String(r.id)))continue;seenReceipts.add(String(r.id));
  const key=JSON.stringify([id,r.collection_batch_id||r.id]);
  const item=batch.get(key)||{contract:byId.get(id).contract,project:byId.get(id).project,date:String(r.paid_at||'').slice(0,10),reference:r.reference||'—',method:r.method||'—',amount:0};
  item.amount=sum([item.amount,cents(r.amount_inc_vat)]);batch.set(key,item);
 }
 return {company:selection.company,customer:selection.customer,entries,transactions:[...batch.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.contract.localeCompare(b.contract)),totals:Object.fromEntries(['gross','opening','newPaid','paid','balance','issuedOutstanding'].map(k=>[k,sum(entries.map(e=>e[k]))]))};
}
export function buildCustomerStatementHtml(d,{brand='',logo='',corporate={},printedAt='',showTransactions=false}={}){
 if(!d?.entries?.length)return '';
 const name=brand||d.company,theme=claimCompanyCss(d.company),t=d.totals;
 const keys=['gross','opening','newPaid','paid','balance','issuedOutstanding'];
 const cols=keys.map(k=>'<td dir="ltr">'+money(t[k])+'</td>').join('');
 const rows=d.entries.map((e,i)=>'<tr><td>'+String(i+1)+'</td><td>'+esc(e.project)+'</td><td>'+esc(e.contract)+'</td><td>'+esc(e.status)+'</td>'+keys.map(k=>'<td dir="ltr">'+money(e[k])+'</td>').join('')+'</tr>').join('');
 const tx=d.transactions.map(r=>'<tr><td>'+esc(r.date||'—')+'</td><td>'+esc(r.contract)+'</td><td>'+esc(r.project)+'</td><td>'+esc(r.reference)+'</td><td>'+esc(r.method)+'</td><td dir="ltr">'+money(r.amount)+'</td></tr>').join('');
 const subject='كشف حساب '+d.customer+' — '+name;
 const message='السادة / '+d.customer+' المحترمين،\nتحية طيبة،\nنرفق لكم كشف حساب العقود حتى '+printedAt+' للاطلاع والمطابقة.\nوتفضلوا بقبول فائق الاحترام.\n'+name;
 const mail='mailto:?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(message);
 return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${esc(subject)}</title><style>
 @page{size:A4 landscape;margin:10mm}*{box-sizing:border-box}body{margin:0;font:11px/1.45 Tahoma,Arial,sans-serif;color:#243229;${theme}}
 header{display:grid;grid-template-columns:1fr 95px 1fr;align-items:center;border-bottom:2px solid var(--claim-primary);padding:6px 0;gap:9px;break-inside:avoid}header strong{font-size:16px;color:var(--claim-primary)}header img{width:90px;height:65px;object-fit:contain}header small{text-align:left}
 h1{font-size:20px;text-align:center;background:var(--claim-primary);color:#fff;padding:7px;margin:8px 0;border-radius:6px;print-color-adjust:exact}h2{font-size:13px;color:var(--claim-primary);margin:10px 0 5px;break-after:avoid}.meta{display:flex;gap:10px;justify-content:space-between;flex-wrap:wrap;border:1px solid var(--claim-line);padding:6px;background:var(--claim-soft);margin:6px 0}
 table{width:100%;border-collapse:collapse;table-layout:auto}th,td{border:1px solid var(--claim-line);padding:5px 6px;text-align:center;overflow-wrap:anywhere;vertical-align:middle}th{background:var(--claim-primary);color:#fff;font-weight:700}tbody tr:nth-child(even){background:var(--claim-soft)}tfoot td{font-weight:bold;background:var(--claim-soft);color:var(--claim-edge)}td[dir=ltr]{font-variant-numeric:tabular-nums;white-space:nowrap}thead{display:table-header-group}tfoot{display:table-row-group}tr{break-inside:avoid}p.note{margin:7px 0;line-height:1.45;font-size:10px}footer{border-top:2px solid var(--claim-primary);margin-top:9px;padding:7px;display:flex;justify-content:space-between;gap:10px;break-inside:avoid}button,a.action{display:inline-block;background:var(--claim-primary);color:white;border:0;border-radius:6px;padding:8px 12px;margin:8px 5px;text-decoration:none;cursor:pointer;font-weight:bold}@media print{button,a.action,.no-print{display:none!important}body{print-color-adjust:exact;-webkit-print-color-adjust:exact}}
 </style></head><body><header><strong>${esc(name)}</strong>${logo?'<img alt="شعار الشركة" src="'+esc(logo)+'">':'<div></div>'}<small>السجل التجاري: ${esc(corporate.commercial_registration||'—')}<br>التاريخ: ${esc(printedAt)}</small></header>
 <h1>كشف حساب العميل / Customer Account Statement</h1><div class="meta"><strong>العميل: ${esc(d.customer)}</strong><span>الشركة المنفذة: ${esc(d.company)}</span><span>عدد العقود: ${d.entries.length} · العملة: ر.س</span></div>
 <table><thead><tr><th>م</th><th>المشروع</th><th>رقم العقد</th><th>حالة العقد</th><th>قيمة العقد شامل الضريبة</th><th>الرصيد الافتتاحي المحصل</th><th>التحصيل الجديد</th><th>إجمالي المحصل</th><th>متبقي العقد</th><th>مطالبات صادرة غير محصلة</th></tr></thead><tbody>${rows}</tbody><tfoot><tr><td colspan="4">الإجمالي (ر.س)</td>${cols}</tr></tfoot></table>
 ${showTransactions?'<h2>تفاصيل التحصيلات الجديدة المسجلة (بعد الرصيد الافتتاحي)</h2><table><thead><tr><th>التاريخ</th><th>العقد</th><th>المشروع</th><th>المرجع</th><th>طريقة الدفع</th><th>المبلغ</th></tr></thead><tbody>'+(tx||'<tr><td colspan="6">لا توجد تحصيلات جديدة مسجلة.</td></tr>')+'</tbody></table>':''}
 <p class="note">يشمل الكشف العقود المعتمدة في السجل المالي فقط ضمن الشركة المبينة. جميع القيم شاملة الضريبة. متبقي العقد لا يعني أنه مستحق للدفع حاليًا؛ عمود المطالبات الصادرة غير المحصلة جزء من المتبقي وليس مبلغًا يضاف إليه. يرجى المطابقة والإبلاغ عن أي اختلاف.</p>
 <footer><span>إعداد الإدارة المالية: __________________</span><span>اعتماد: __________________</span><span>${esc(corporate.email||'')} ${esc(corporate.phone||corporate.mobile||'')}</span></footer>
 <button onclick="window.print()">طباعة / حفظ PDF</button><a class="action" href="${esc(mail)}">تجهيز رسالة للعميل</a><small class="no-print">احفظ PDF ثم أرفقه بالرسالة وأدخل البريد الصحيح قبل الإرسال.</small></body></html>`;
}
