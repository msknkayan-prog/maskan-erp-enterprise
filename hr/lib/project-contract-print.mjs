// Print a scoped project register with the company's existing financial form identity.
// No database mutation; pending/archived/source-only contracts never enter approved totals.
import {unifiedContractValues} from './unified-contract-register.mjs';
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const known=v=>v!==''&&v!=null&&Number.isFinite(Number(v));
const money=v=>known(v)?Number(v).toLocaleString('ar-SA',{minimumFractionDigits:2,maximumFractionDigits:2})+' ر.س':'غير مسجل';
const val=v=>v===null||v===undefined||v===''?'غير مسجل':String(v);
const date=v=>v?String(v).slice(0,10):'غير مسجل';
const percent=v=>known(v)?String(Number(v))+'%':'غير مسجل';
const profitPercent=v=>known(v)?Number(v).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:false})+'%':'غير مسجل';
const uniq=items=>[...new Set(items.filter(v=>v!==null&&v!==undefined&&String(v).trim()).map(String))].join(' · ')||'غير مسجل';
const sum=(items,key)=>items.length&&items.every(x=>known(x.values[key]))?Math.round(items.reduce((n,x)=>n+Number(x.values[key]),0)*100)/100:null;
export function projectPrintData(group){
 const entries=(group?.entries||[]).filter(r=>r.alias_of_row==null).map(row=>{
  const values=unifiedContractValues(row);
  const approved=!!row._financial&&['approved','linked'].includes(row.review_status);
  const status=row.review_status==='archived'?'مؤرشف — خارج الإجماليات':approved?'معتمد ماليًا':row.review_status==='pending'?'غير معتمد — للمراجعة': 'بيانات المصدر فقط — السجل المالي غير متاح';
  const docs=(row.import_documents||[]).filter(d=>!d.deleted_at);
  return {values,approved,status,primary:docs.filter(d=>d.document_type==='contract').length,appendix:docs.filter(d=>d.document_type==='contract_appendix').length};
 });
 const approved=entries.filter(e=>e.approved);
 const totals=Object.fromEntries(['base_ex_vat','total_inc_vat','amount_paid','amount_remaining','earned','due','actual_project_cost','maintenance','profit'].map(k=>[k,sum(approved,k)]));
 // Aggregate ratio is based on total cost, never the average of contract ratios.
 totals.profitPercent=known(totals.profit)&&known(totals.actual_project_cost)&&totals.actual_project_cost>0?Math.round(totals.profit/totals.actual_project_cost*10000)/100:null;
 return {name:group?.name||group?.project_name||'المشروع',company:group?.company||'',codes:uniq(group?.codes||[]),customers:uniq(entries.map(e=>e.values.customer)),managers:uniq(entries.map(e=>e.values.project_manager)),entries,approvedCount:approved.length,totals};
}
const lines=rows=>rows.map(([label,value])=>'<tr><th>'+esc(label)+'</th><td>'+esc(value)+'</td></tr>').join('');
const pair=(a,b)=>'<tr'+(a[0]==='الربح المتوقع قبل الضريبة'?' class="profit-row"':'')+'><th>'+esc(a[0])+'</th><td>'+esc(a[1])+'</td><th>'+esc(b[0])+'</th><td>'+esc(b[1])+'</td></tr>';
function card(entry){
 const v=entry.values;
 const fields=[
  [['العميل',val(v.customer)],['تصنيف العقد',val(v.contract_type)]],
  [['مدير المشروع',val(v.project_manager)],['مهندس الموقع',val(v.site_engineer)]],
  [['القسم',val(v.department)],['الموقع',val(v.site_location)]],
  [['حالة المشروع',val(v.contract_status)],['نسبة الإنجاز',percent(v.project_progress_percent)]],
  [['تاريخ التوقيع',date(v.signed_date)],['تاريخ البداية',date(v.start_date)]],
  [['تاريخ النهاية',date(v.end_date)],['تاريخ الإغلاق',date(v.closure_date)]],
  [['عدد الوحدات',val(v.unit_count)],['نوع الوحدة',val(v.unit_type)]],
  [['قيمة العقد قبل الضريبة',money(v.base_ex_vat)],['قيمة العقد شامل الضريبة',money(v.total_inc_vat)]],
  [['الرصيد الافتتاحي',money(v.opening_received)],['تاريخ الرصيد',date(v.opening_received_date)]],
  [['المبلغ المحصّل',money(v.amount_paid)],['المتبقي من العقد',money(v.amount_remaining)]],
  [['المستحق حسب الإنجاز',money(v.earned)],['المتبقي المستحق',money(v.due)]],
  [['حجز الضمان',percent(v.retention_percent)],['خصم الصيانة',percent(v.maintenance_percent)]],
  [['التكلفة الفعلية قبل الضريبة',money(v.actual_project_cost)],['تكلفة الوحدة',money(v.unitCost)]],
  [['قيمة خصم الصيانة',money(v.maintenance)],['المرفقات',entry.primary+' عقد أساسي · '+entry.appendix+' ملحق']],
  [['الربح المتوقع قبل الضريبة',money(v.profit)],['نسبة الربح إلى التكلفة',profitPercent(v.profitPercent)]]
 ];
 return '<section class="contract"><h2>رقم العقد: '+esc(val(v.contract_no))+' <span class="'+(entry.approved?'ok':'review')+'">'+esc(entry.status)+'</span></h2><table class="fields"><tbody>'+fields.map(([a,b])=>pair(a,b)).join('')+'</tbody></table></section>';
}
export function buildProjectPrintHtml(group,{brand='',logo='',corporate={},printedAt=''}={}){
 const data=projectPrintData(group),t=data.totals;
 const company=brand||data.company;
 const image=logo?'<img alt="شعار الشركة" data-print-brand="logo" data-brand-source="'+esc(logo)+'"/>':'<div></div>';
 const summaryRows=[['قيمة العقود قبل الضريبة',money(t.base_ex_vat)],['قيمة العقود شاملة الضريبة',money(t.total_inc_vat)],['المبالغ المحصّلة',money(t.amount_paid)],['المتبقي من العقود',money(t.amount_remaining)],['المستحق حسب الإنجاز',money(t.earned)],['المتبقي المستحق',money(t.due)],['إجمالي التكلفة الفعلية قبل الضريبة',money(t.actual_project_cost)],['إجمالي خصم الصيانة',money(t.maintenance)],['إجمالي الربح المتوقع قبل الضريبة',money(t.profit)],['نسبة الربح إلى إجمالي التكلفة',profitPercent(t.profitPercent)]];
 return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>سجل بيانات المشروع — ${esc(data.name)}</title><style>
 @page{size:A4 portrait;margin:12mm}*{box-sizing:border-box}body{font:12px Tahoma,Arial,sans-serif;color:#20231e;margin:0}
 header{display:grid;grid-template-columns:minmax(0,1fr) auto 35mm;gap:12px;align-items:center;padding:6px 0 10px;border-bottom:2px solid #c4a558}header :is(img,canvas)[data-print-brand="logo"]{grid-column:3;grid-row:1;justify-self:end;width:35mm;height:25mm;object-fit:contain}header .brand{grid-column:1;grid-row:1;text-align:right}header .license{grid-column:2;grid-row:1}header .brand{text-align:right;border-bottom:2px solid #c4a558;padding:12px 0;font-weight:bold;font-size:16px}header .license{text-align:center;border-bottom:2px solid #c4a558;padding:12px 0}
 h1{text-align:center;font-size:19px;margin:12px 0}h2{font-size:13px;background:#151515;color:#e0bb62;padding:8px;margin:14px 0 0;break-after:avoid;print-color-adjust:exact;-webkit-print-color-adjust:exact}h2 span{float:left;padding:2px 7px;border-radius:3px;color:#fff;font-size:11px}.ok{background:#285143}.review{background:#965532}
 table{border-collapse:collapse;width:100%;table-layout:fixed}td,th{border:1px solid #6c685d;padding:5px 7px;text-align:right;overflow-wrap:anywhere;vertical-align:top}.fields th{width:20%;background:#f8f4e9}.fields td{width:30%}.fields .profit-row th,.fields .profit-row td{background:#f2f4ef;font-weight:700;color:#26352d;print-color-adjust:exact;-webkit-print-color-adjust:exact}tbody tr:nth-child(even){background:#faf9f4}thead th,.heading{background:#151515;color:#e0bb62;font-weight:bold;print-color-adjust:exact;-webkit-print-color-adjust:exact}.summary th{width:48%}.caption{font-size:11px;color:#6b6350;margin:6px 0 10px}.meta{border:1px solid #c7ae72;padding:8px 12px;margin:10px 0;line-height:1.8;overflow-wrap:anywhere}
 .sign{display:grid;grid-template-columns:repeat(3,1fr);border:1px solid #444;break-inside:avoid}.sign>div{padding:10px;border-left:1px solid #444;min-height:78px}.sign>div:last-child{border-left:0}.sign p{margin-top:16px;border-bottom:1px dotted #aaa}footer{margin-top:13px;border-top:3px solid #b99b53;padding:9px;text-align:center;font-size:10px}button{background:#b89449;padding:9px 15px;border:0;margin-top:12px;cursor:pointer}@media print{button{display:none}tr,.sign,header{break-inside:avoid}h1,h2,h3{break-after:avoid}}
 </style></head><body><header><div class="brand">${esc(company)}</div>${image}<div class="license">السجل التجاري: ${esc(corporate.commercial_registration||'—')}</div></header>
 <h1>سجل بيانات المشروع والعقود</h1><div class="meta"><b>المشروع:</b> ${esc(data.name)} · <b>رمز المشروع:</b> ${esc(data.codes)}<br/><b>العميل:</b> ${esc(data.customers)} · <b>مدير المشروع:</b> ${esc(data.managers)}<br/><b>العقود الظاهرة في التقرير:</b> ${data.entries.length} · <b>معتمدة ماليًا:</b> ${data.approvedCount}</div>
 <h2>ملخص مالي — العقود المعتمدة فقط</h2>${data.approvedCount?'<table class="summary"><tbody>'+lines(summaryRows)+'</tbody></table>':'<p class="caption">لا توجد عقود معتمدة ماليًا في نطاق هذا التقرير.</p>'}<p class="caption">لا تدخل المسودات أو العقود المؤرشفة أو بيانات المصدر فقط في الإجماليات. الأرقام غير المسجلة لا تُحتسب صفرًا. الربح المتوقع = قيمة العقد قبل الضريبة − التكلفة الفعلية − قيمة خصم الصيانة. نسبة الربح = الربح ÷ التكلفة.</p>
 ${data.entries.map(card).join('')}
 <h3 class="heading" style="text-align:center;padding:8px;margin:18px 0 0">الاعتماد والتوقيع / APPROVAL &amp; SIGNATURE</h3><div class="sign"><div><b>الإعداد</b><p>الاسم:</p><p>التوقيع:</p></div><div><b>مدير المشروع</b><p>${esc(data.managers)}</p><p>التوقيع:</p></div><div><b>المراجعة المالية</b><p>الاسم:</p><p>التوقيع:</p></div></div>
 <footer>${esc(company)} | ${esc(corporate.phone||corporate.mobile||'')} | ${esc(corporate.email||'')} | طباعة ${esc(printedAt)}</footer><button disabled onclick="window.print()">طباعة / حفظ PDF</button></body></html>`;
}
