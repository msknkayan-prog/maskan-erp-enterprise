// @ts-nocheck
'use client';
import {canonicalFinancialCustomerSave} from '../lib/customer-names.mjs';
import {contractSearchTerms,ledgerContractMatches} from '../lib/contract-search.mjs';
import {uploadContractAttachment,handleAttachmentDownload} from '../lib/contract-attachment-upload.mjs';
import {DraftField} from './draft-field';
import {prepareBrandedPrintWindow} from '../lib/single-page-print.mjs';
import {buildProjectPrintHtml} from '../lib/project-contract-print.mjs';
import PaymentCertificate from './payment-certificate';
import PaymentClaim from './payment-claim';
import ContractImportReview from './client-contract-import-review';
import ContractAttachmentActions from './contract-attachment-actions';
import ContractAddendumSection from './contract-addendum-section';
import {useEffect,useMemo,useState,useRef} from 'react';
import {companyLogoPath,companyOfficialName} from '../lib/company-brand.mjs';
import {claimCompanyTheme,claimCompanyCss} from '../lib/company-claim-theme.mjs';
import {buildContractsXlsx,parseContractsXlsx,exportContractRows} from '../lib/client-contracts-xlsx.mjs';
import {validateAISchedule} from '../lib/contract-ai.mjs';
import {paymentForecast,collectionDisplay,collectionRemainingPercent,planContractCollection,siteEntitlement,formatCollectionRatio} from '../lib/contract-payment-forecast.mjs';
import {projectMetrics} from '../lib/contract-project-metrics.mjs';
import {projectSelectionGroups,projectChoiceDetail,financeProjectChoices,contractProjectMatches} from '../lib/project-groups.mjs';
function ContractProjectOptions({projects}){return projectSelectionGroups(projects).map(group=>group.projects.length===1?<option key={group.key} value={group.projects[0].id}>{group.name} · {projectChoiceDetail(group.projects[0])}</option>:<optgroup key={group.key} label={group.name}>{group.projects.map(p=><option key={p.id} value={p.id}>{projectChoiceDetail(p)}</option>)}</optgroup>);}
const collectionLabels={paid:'محصلة بالكامل',partial:'محصلة جزئيًا',proposed:'توزيع غير مثبت',unpaid:'لم تُحصّل',waiting:'لم تُحصّل بعد'};
const kinds=['سباكة وكهرباء','تشطيبات عامة','أعمال عظم','أعمال تكييف','أعمال دفاع مدني'];
const n=x=>Number(x||0);
const laterReviewNote=value=>String(value||'').split(/\r?\n/).find(line=>/^(مراجعة لاحقة مطلوبة:|مراجعة إلزامية قبل المطالبة:|مراجعة لاحقة:|مراجعة مالية مطلوبة:)/.test(line.trim()))||'';
const dateOnly=v=>String(v??'').slice(0,10);
const claimHold=c=>String(c?.notes||'').split('\n').some(line=>line.trim().startsWith('مراجعة إلزامية قبل المطالبة:'));
const roundClaim=v=>Math.round(v*100)/100;
const claimBalance=(cl,receipts)=>Math.max(0,roundClaim(n(cl.amount_inc_vat)-receipts.filter(r=>r.claim_id===cl.id).reduce((a,r)=>a+n(r.amount_inc_vat),0)));
function evaluateConfirmedClaimEligibility(c,i,scope,progress,date){
 const hold=claimHold(c),existing=scope.claims.filter(cl=>cl.installment_id===i.id),cl=existing.find(cl=>cl.status!=='cancelled'),eligible=['active','completed'].includes(c.contract_status);
 if(cl?.status==='issued'){const due=claimBalance(cl,scope.receipts);return {state:due>0?'issued':'paid',label:due>0?'مطالبة صادرة — بانتظار التحصيل':'مطالبة محصلة',color:'#285143',due,claim:cl};}
 if(cl?.status==='ready')return {state:hold?'hold':'ready',label:hold?'موقوفة للمراجعة':'جاهزة للإصدار',color:hold?'#a61b1b':'#285143',due:hold?null:n(cl.amount_inc_vat),claim:cl};
 if(!eligible||i.status!=='scheduled'||existing.length)return {state:'unavailable',label:'غير متاحة',color:'#777',due:0};
 if(hold)return {state:'hold',label:'مراجعة إلزامية قبل المطالبة',color:'#a61b1b',due:null};
 if(progress===''||!Number.isFinite(Number(progress))||Number(progress)<0||Number(progress)>100)return {state:'waiting',label:'نسبة غير صالحة',color:'#a61b1b',due:0};
 if(Number(progress)<100)return {state:'waiting',label:'لم يتحقق شرط الدفعة',color:'#98692c',due:0};
 if(i.due_date&&dateOnly(i.due_date)>date)return {state:'waiting',label:'لم يحل الموعد',color:'#98692c',due:0};
 if(!i.site_due_confirmed_at)return {state:'waiting',label:'بانتظار تأكيد الاستحقاق من الموقع',color:'#98692c',due:0};
 const scheduled=scope.installments.filter(p=>p.status==='scheduled');
 const allocated=!n(c.opening_received)||(scheduled.length>0&&scheduled.every(p=>p.opening_credit_confirmed_at)&&Math.round(scheduled.reduce((a,p)=>a+n(p.opening_credit_inc_vat),0)*100)===Math.round(n(c.opening_received)*100));
 if(!allocated||n(c.retention_percent)>0||scope.receipts.some(r=>!r.claim_id&&!r.installment_id)||i.net_due==null)return {state:'hold',label:'تسوية الرصيد أو الضمان مطلوبة',color:'#a61b1b',due:null};
 const due=n(i.net_due);
 if(due<=0)return {state:'paid',label:'مغطاة بالتحصيل السابق',color:'#285143',due:0};
 if(Number(progress)!==Number(i.progress_percent||0))return {state:'draft',label:'مؤهلة بعد حفظ النسبة',color:'#98692c',due};
 return {state:'due',label:'مستحقة — بانتظار اعتماد مدير المشروع',color:'#285143',due};
}
// Display forecasts without treating the general project progress as certified stage completion.
function evaluateClaimEligibility(c,i,scope,progress,date,forecast=paymentForecast(c,scope,date)){
 const actual=evaluateConfirmedClaimEligibility(c,i,scope,progress,date),row=forecast.rows.get(i.id);
 if(actual.claim||actual.state==='due')return {...actual,color:actual.state==='paid'?'#23563b':actual.due>0?'#a61b1b':actual.color};
 if(row?.fullyCoveredConfirmed)return {...actual,state:'paid',label:'محصلة ومثبتة',color:'#23563b',due:0};
 if(row?.fullyCovered)return {...actual,state:'allocation_pending',label:'تحصيل سابق — بانتظار تثبيت التوزيع',color:'#79561c',due:0};
 if(row?.estimate>0)return {...actual,state:'estimated',label:claimHold(c)?'مستحق محسوب · مراجعة إلزامية':row.estimateFromPartial?'متبقي دفعة محصلة جزئيًا · بانتظار التحقق':'مستحق حسب الإنجاز · بانتظار التحقق',color:'#a61b1b',due:row.estimate};
 return actual;
}
function projectClaimOverview(c,scope,date){
 const payments=scope.installments.filter(i=>i.status!=='cancelled'),forecast=paymentForecast(c,scope,date),evaluated=payments.map(i=>evaluateClaimEligibility(c,i,scope,String(i.progress_percent??0),date,forecast));
 const site=payments.map(i=>siteEntitlement(i,forecast.rows.get(i.id),date)),siteDue=roundClaim(site.reduce((a,x)=>a+x.due,0)),siteOverdue=roundClaim(site.filter(x=>x.overdue).reduce((a,x)=>a+x.due,0));
 const issued=scope.claims.filter(cl=>cl.status==='issued'),ready=scope.claims.filter(cl=>cl.status==='ready'),due=evaluated.filter(e=>e.state==='due');
 const held=claimHold(c)||forecast.excess>0||evaluated.some(e=>['hold','allocation_pending'].includes(e.state)),outstanding=roundClaim(issued.reduce((a,cl)=>a+claimBalance(cl,scope.receipts),0));
 const estimates=evaluated.filter((e,index)=>e.state==='estimated'&&!site[index].confirmed),estimated=roundClaim(estimates.reduce((a,e)=>a+n(e.due),0));
 const state=claimHold(c)||forecast.excess>0?'hold':siteDue>0||due.length||ready.length||estimates.length?'due':outstanding>0?'issued':evaluated.length>0&&evaluated.every(e=>e.state==='paid')?'paid':held?'hold':!payments.length?'missing':'waiting';
 return {payments:payments.length,siteDue,siteOverdue,siteApprovedCount:site.filter(x=>x.confirmed).length,siteOverdueCount:site.filter(x=>x.overdue).length,claimCount:scope.claims.filter(cl=>cl.status!=='cancelled').length,readyCount:ready.length,dueCount:due.length,estimatedCount:estimates.length,estimated,covered:roundClaim([...forecast.rows.values()].reduce((a,r)=>a+r.confirmedCovered,0)),tentative:roundClaim([...forecast.rows.values()].reduce((a,r)=>a+Math.max(0,r.covered-r.confirmedCovered),0)),unallocated:forecast.unallocated,issuedTotal:roundClaim(issued.reduce((a,cl)=>a+n(cl.amount_inc_vat),0)),issuable:roundClaim(due.reduce((a,e)=>a+n(e.due),0)+(claimHold(c)?0:ready.reduce((a,cl)=>a+n(cl.amount_inc_vat),0))),outstanding,held,state,label:siteOverdue>0?'مستحقة فعليًا ومتأخرة السداد':siteDue>0?'مستحقة فعليًا ومعتمدة موقعيًا':({hold:claimHold(c)?'موقوفة للمراجعة':forecast.excess>0?'رصيد زائد للمراجعة':'بانتظار التسوية',due:estimates.length?'مستحقة حسابيًا':'مستحقة',paid:'محصلة ومثبتة',issued:'صادرة بانتظار التحصيل',missing:'لا يوجد جدول دفعات',waiting:'لا مطالبة جديدة مستحقة'})[state]};
}
const money=x=>n(x).toLocaleString('ar-SA',{minimumFractionDigits:2,maximumFractionDigits:2});
const today=()=>new Date(Date.now()+3*3600000).toISOString().slice(0,10);
const projectDuration=(start,end)=>{
 start=dateOnly(start);end=dateOnly(end);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}$/.test(end))return null;
 const a=Date.parse(start+'T00:00:00Z'),b=Date.parse(end+'T00:00:00Z');
 if(!Number.isFinite(a)||!Number.isFinite(b)||b<a)return null;
 return Math.round((b-a)/86400000)+1;
};
const durationLabel=(start,end)=>{const days=projectDuration(start,end);return days===null?'حدد تاريخي البداية والنهاية':days+' يوم تقويمي (شامل يوم البداية والنهاية)';};
const documentLabels={contract:'العقد الأساسي',contract_appendix:'ملحق العقد',extra:'مستند الأعمال الإضافية',deduction:'مرفق الخصم',claim:'مرفق المطالبة المالية',receipt:'سند استلام الدفعة',other:'مستند آخر'};
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const blank={company:'',customer:'',project_record_id:'',project_name:'',project_manager:'',contract_no:'',contract_type:kinds[0],start_date:today(),end_date:today(),signed_date:today(),base_ex_vat:'',vat_rate:'15',customer_phone:'',customer_email:'',customer_vat_no:'',site_location:'',contract_subject:'',client_reference:'',retention_percent:'0',contract_status:'active',notes:'',project_progress_percent:'',closure_date:'',unit_count:'',unit_type:'',actual_project_cost:'',maintenance_percent:'0.005',opening_received:'0',opening_received_date:'',proposed_project_name:'',department:'',site_engineer:'',proposed_department:'',contract_addendum:'',contract_attachment_reference:''};
const contractExtraFields=[["proposed_project_name","اسم المشروع المقترح للاستبدال"],["department","القسم"],["site_engineer","مهندس الموقع"],["proposed_department","القسم المقترح"],["contract_addendum","ملحق العقد (وصف أو مرجع)"],["contract_attachment_reference","رابط أو مرجع إرفاق العقد"]];
function ContractExtraFields({value,onChange}){return <>{contractExtraFields.filter(([key])=>key!=='contract_addendum').map(([key,label])=><label key={key}>{label}<input type="text" value={value[key]??''} onChange={e=>onChange(key,e.target.value)} maxLength={key.startsWith('contract_')?2000:250}/></label>)}</>;}
const safeContractReference=value=>{try{const u=new URL(String(value));return u.protocol==='https:'&&!u.username&&!u.password?u.href:null;}catch{return null;}};
function ContractReference({value}){const url=safeContractReference(value);return url?<a href={url} target="_blank" rel="noopener noreferrer">فتح الرابط</a>:<span title={value||''}>{value||'—'}</span>;}
const projectStatusLabels={active:'ساري',completed:'مكتمل',suspended:'متوقف',archived:'مؤرشف'};
import {contractUnitTypes as unitTypes} from '../lib/contract-unit-types.mjs';
const metricFields=[['project_progress_percent','نسبة الإنجاز الفعلية %','number',100,'.01'],['closure_date','تاريخ الإغلاق','date'],['unit_count','عدد الوحدات','number',undefined,'1'],['actual_project_cost','التكلفة الفعلية للمشروع قبل الضريبة (ر.س)','number',undefined,'.01'],['maintenance_percent','نسبة خصم الصيانة من التكلفة %','number',100,'.00001']];
function ProjectFields({value,onChange,includeStatus=false}){return <>{includeStatus&&<label>حالة المشروع<select value={value.contract_status||'active'} onChange={e=>onChange('contract_status',e.target.value)}>{Object.entries(projectStatusLabels).filter(([k])=>k!=='archived').map(([k,t])=><option key={k} value={k}>{t}</option>)}</select></label>}{metricFields.map(([key,label,type,max,step])=><label key={key}>{label}<input type={type} min={type==='number'?(key==='unit_count'?1:0):undefined} max={max} step={step} value={value[key]??''} onChange={e=>onChange(key,e.target.value)}/></label>)}<label>نوع الوحدة<select value={value.unit_type??''} onChange={e=>onChange('unit_type',e.target.value)}><option value="">غير محدد</option>{unitTypes.map(x=><option key={x}>{x}</option>)}</select></label><small className="cf-full">نسبة خصم الصيانة الافتراضية 0.005% من تكلفة المشروع؛ وهي قابلة للتعديل صراحة عند الحاجة. أدخل التكلفة دون الصيانة المحتسبة هنا لتجنب ازدواج الخصم. تُترك البيانات غير المتاحة فارغة.</small></>}
const p0={title:'',description:'',amount_ex_vat:'',payment_percent:'',due_date:today(),progress_percent:'0',milestone_type:'contractual'};
const item0={installment_id:'',item_code:'',description:'',quantity:'1',unit:'بند',unit_price_ex_vat:''};
const a0={kind:'extra',description:'',amount_ex_vat:'',approved_at:today()};
const r0={paid_at:today(),amount_inc_vat:'',method:'تحويل بنكي',reference:'',claim_id:''};
/* Only contract register toolbars: one line on desktop, independently scrollable on smaller screens. */
const contractToolbarCss=`
.client-finance .cf-workspace-nav{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:12px 0 16px}
.client-finance .cf-workspace-nav button{display:flex;flex-direction:column;align-items:flex-start;text-align:right;gap:6px;padding:16px;min-height:88px;border:1px solid #b7984b;border-radius:10px;background:#fffdf7;color:#5d461c;white-space:normal;line-height:1.5}
.client-finance .cf-workspace-nav button[aria-expanded=true]{background:#a88432;color:#fff;border-color:#987427}
.client-finance .cf-workspace-nav button strong{font-size:16px}
.client-finance .cf-workspace-nav button small{color:inherit;font-size:12px;font-weight:500}
.client-finance .cf-workspace-panel{min-width:0;max-width:100%}
@media(max-width:560px){.client-finance .cf-workspace-nav{grid-template-columns:1fr;gap:8px}.client-finance .cf-workspace-nav button{min-height:68px;padding:12px}}
.client-finance .cf-claims-layout{display:block;min-width:0}
.client-finance .cf-claims-projects,.client-finance .cf-claims-detail{border:1px solid #dfcfad;border-radius:10px;padding:12px;background:#fff;margin:12px 0;min-width:0}
.client-finance .cf-claims-projects .cf-table{max-height:400px;overflow:auto;margin:8px 0 0;scrollbar-width:thin}
.client-finance .cf-claims-projects table{min-width:850px}
.client-finance .cf-claims-projects th{position:sticky;top:0;z-index:1}
.client-finance .cf-claims-projects th,.client-finance .cf-claims-detail .cf-table th{background:#957126;color:#fff;font-weight:800}
.client-finance .cf-claims-projects td{background:#fff;vertical-align:middle}
.client-finance .cf-claims-projects tr:nth-child(even) td{background:#faf9f5}
.client-finance .cf-claims-projects tr[data-selected=true] td{background:#f8f1df;border-color:#c8b37e}
.client-finance .cf-claims-projects td:first-child{white-space:normal;min-width:200px}
.client-finance .cf-claim-amount{white-space:nowrap;font-weight:800;font-variant-numeric:tabular-nums}
.client-finance .cf-claim-pill{display:inline-block;border-radius:5px;padding:5px 8px;font-weight:800;white-space:normal;background:#f1f0ea;color:#665b43}
.client-finance .cf-claim-pill[data-state=paid]{background:#e5f3e9;color:#23563b}
.client-finance .cf-claim-pill[data-state=due],.client-finance .cf-claim-pill[data-state=estimated],.client-finance .cf-claim-pill[data-state=ready],.client-finance .cf-claim-pill[data-state=issued]{background:#fce8e8;color:#a61b1b}
.client-finance .cf-payment-covered{color:#23563b!important;background:#e5f3e9!important;font-weight:800}
.client-finance .cf-payment-due{color:#a61b1b!important;background:#fce8e8!important;font-weight:800}
.client-finance .cf-claim-pill[data-state=hold]{background:#fce8e8;color:#a61b1b}

.client-finance .cf-claim-pill[data-state=allocation_pending],.client-finance .cf-claim-pill[data-state=waiting],.client-finance .cf-claim-pill[data-state=draft],.client-finance .cf-claim-pill[data-state=missing]{background:#faf0d9;color:#79561c}
.client-finance .cf-claims-detail .cf-table{max-width:100%;overflow:auto}
@media(max-width:900px){.client-finance .cf-claims-projects,.client-finance .cf-claims-detail{padding:8px}.client-finance .cf-claims-projects .cf-table{max-height:330px}}

.client-finance .cf-contract-toolbar{display:flex!important;flex-wrap:nowrap!important;align-items:center!important;gap:6px!important;max-width:100%;min-width:0;overflow-x:auto;overflow-y:hidden;padding:6px 8px!important;margin:6px 0!important;background:#f6f8f5;border:1px solid #d6ddd3;border-radius:7px;scrollbar-width:thin}
.client-finance .cf-contract-toolbar > :is(input,select,button),.client-finance .cf-contract-toolbar .cf-actions > button{box-sizing:border-box;min-height:34px;height:34px;max-height:34px;margin:0!important;font-size:12px!important;line-height:1.2!important}
.client-finance .cf-contract-toolbar > input{border:1px solid #c7d2ce;border-radius:5px;background:white;padding:5px 7px}
.client-finance .cf-contract-toolbar > select{flex:0 1 145px;min-width:110px;padding:4px 6px;border:1px solid #ccd4cf;border-radius:5px;background:white;text-overflow:ellipsis}
.client-finance .cf-contract-toolbar > .cf-contract-state-filter{flex-basis:172px;min-width:133px}
.client-finance .cf-contract-toolbar > .cf-contract-page-size{flex:0 0 88px;min-width:88px}
.client-finance .cf-contract-toolbar > .cf-contract-query{flex:1 1 265px;min-width:190px;width:auto;background:#fff;border:1px solid #7298b8}
.client-finance .cf-contract-toolbar > .cf-contract-note{flex:1 1 210px;min-width:150px;width:auto}
.client-finance .cf-contract-toolbar > button,.client-finance .cf-contract-toolbar .cf-actions > button{flex:0 0 auto;white-space:nowrap;padding:5px 9px!important}
.client-finance .cf-contract-toolbar > .cf-contract-match{white-space:nowrap;flex:0 0 auto;font-size:11px;color:#254c6b}
.client-finance .cf-contract-toolbar > .cf-actions{display:flex;align-items:center;flex:0 0 auto;gap:5px;flex-wrap:nowrap}
.client-finance .cf-contract-bulk-toolbar{background:#f5f8f5}

/* Claims desk: prioritize visible rows without changing the print or contract-register layouts. */
@media screen {
 main#workspace-content:has(> .client-finance #cf-claim-workspace) > .page-heading{
  min-height:0!important;padding:8px 14px!important;margin:0 0 7px!important;gap:12px!important;align-items:center!important;width:100%;max-width:none;
 }
 main#workspace-content:has(> .client-finance #cf-claim-workspace) > .page-heading h1{font-size:clamp(18px,1.55vw,24px)!important;line-height:1.25!important;margin:0!important}
 main#workspace-content:has(> .client-finance #cf-claim-workspace) > .page-heading .workspace-term{display:block;font-size:11px!important;line-height:1.3;margin-top:2px}
 main#workspace-content:has(> .client-finance #cf-claim-workspace) > .page-heading .company-picker{display:flex;flex-direction:row;align-items:center;gap:7px;min-width:0;width:auto}
 main#workspace-content:has(> .client-finance #cf-claim-workspace) > .page-heading .company-picker label{white-space:nowrap;margin:0!important;font-size:12px!important}
 main#workspace-content:has(> .client-finance #cf-claim-workspace) > .page-heading .company-picker select{width:clamp(150px,17vw,255px);min-height:32px!important;height:32px!important;margin:0!important;padding:3px 8px!important;font-size:12px!important}
 .client-finance:has(#cf-claim-workspace) > .cf-compact-topbar{margin:4px 0!important;padding:4px 7px!important;gap:6px}
 .client-finance #cf-claim-workspace{width:100%;max-width:100%;min-width:0}
 .client-finance #cf-claim-workspace .cf-claims-summary{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px!important;margin:5px 0!important}
 .client-finance #cf-claim-workspace .cf-claims-summary>div{display:flex;flex-direction:row;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:4px!important;min-height:36px;padding:6px 8px!important;border-radius:6px}
 .client-finance #cf-claim-workspace .cf-claims-summary small{font-size:11px!important;line-height:1.4;color:#667067}
 .client-finance #cf-claim-workspace .cf-claims-summary strong{font-size:13px!important;line-height:1.4;overflow-wrap:anywhere;text-align:start;max-width:100%;font-variant-numeric:tabular-nums}
 .client-finance #cf-claim-workspace .cf-claims-toolbar{margin:5px 0!important;padding:4px 6px!important;gap:5px!important}
 .client-finance #cf-claim-workspace .cf-claims-toolbar > :is(input,button){height:30px!important;min-height:30px!important;max-height:30px!important;font-size:12px!important;padding:3px 7px!important}
 .client-finance #cf-claim-workspace .cf-claims-filter-label{display:inline-flex;flex:0 0 auto;align-items:center;gap:5px;min-width:0;white-space:nowrap;font-size:11px!important;margin:0!important}
 .client-finance #cf-claim-workspace .cf-claims-filter-label select{height:30px!important;min-height:30px!important;max-width:160px;width:135px;border-radius:5px;padding:3px 6px!important;margin:0!important;font-size:12px!important;border:1px solid #d1c39d;background:#fff}
 .client-finance #cf-claim-workspace .cf-claims-layout{display:block;width:100%;min-width:0;margin:0}
 .client-finance #cf-claim-workspace :is(.cf-claims-projects,.cf-claims-detail){margin:6px 0!important;padding:6px 8px!important;border-radius:7px;width:100%;min-width:0}
 .client-finance #cf-claim-workspace .cf-claims-projects .cf-head{align-items:center;gap:6px;margin-bottom:5px!important;line-height:1.4}
 .client-finance #cf-claim-workspace .cf-claims-projects .cf-head>div{display:flex;align-items:center;flex-wrap:wrap;gap:6px 12px;min-width:0}
 .client-finance #cf-claim-workspace .cf-claims-projects .cf-head h3{font-size:14px!important;line-height:1.35!important;margin:0!important}
 .client-finance #cf-claim-workspace .cf-claims-projects .cf-head small{font-size:11px!important;color:#6b756c;line-height:1.4}
 .client-finance #cf-claim-workspace .cf-claims-projects .cf-table{max-height:clamp(280px,56vh,650px);margin:4px 0 0!important;overflow:auto}
 .client-finance #cf-claim-workspace .cf-claims-projects table{width:100%;min-width:850px;table-layout:auto}
 .client-finance #cf-claim-workspace :is(.cf-claims-projects,.cf-claims-detail) .cf-table :is(th,td){padding:4px 7px!important;line-height:1.4!important;font-size:12px!important;vertical-align:middle}
 .client-finance #cf-claim-workspace .cf-claims-projects th{white-space:nowrap}
 .client-finance #cf-claim-workspace .cf-claims-projects td:first-child{min-width:220px;white-space:normal;overflow-wrap:anywhere}
 .client-finance #cf-claim-workspace .cf-claims-projects td:first-child>strong{display:block;font-size:12px;line-height:1.35}
 .client-finance #cf-claim-workspace .cf-claims-projects td small{margin-top:2px!important;line-height:1.3;font-size:10.5px!important}
 .client-finance #cf-claim-workspace .cf-claims-projects td.cf-project-claims-window>small{display:inline-block;margin-inline-start:5px!important;white-space:nowrap}
 .client-finance #cf-claim-workspace .cf-claims-projects .cf-project-new-collection{text-align:center!important;vertical-align:middle!important;min-width:120px}.client-finance #cf-claim-workspace .cf-claims-projects .cf-project-new-collection strong,.client-finance #cf-claim-workspace .cf-claims-projects .cf-project-new-collection button{display:block;margin:3px auto!important}
 .client-finance #cf-claim-workspace .cf-claims-projects td button{padding:3px 7px!important;min-height:27px!important;font-size:11px!important;line-height:1.3!important;white-space:nowrap}
 .client-finance #cf-claim-workspace .cf-claim-pill{padding:3px 6px!important;line-height:1.3;font-size:11px!important}
 .client-finance #cf-claim-workspace .cf-detail{padding:8px!important;margin:6px 0!important;min-width:0;width:100%}
 .client-finance #cf-claim-workspace .cf-detail .cf-head{margin:0 0 6px!important;gap:6px}
 .client-finance #cf-claim-workspace .cf-detail .cf-head h3{font-size:15px!important;margin:0 0 3px!important;line-height:1.35!important}
 .client-finance #cf-claim-workspace .cf-detail .cf-head p{margin:2px 0!important;font-size:11px!important;line-height:1.4}
 .client-finance #cf-claim-workspace .cf-readiness{padding:6px 8px!important;margin:5px 0!important}
 .client-finance #cf-claim-workspace .cf-readiness-grid{gap:5px}
 .client-finance #cf-claim-workspace .cf-stat-grid{margin:5px 0!important;gap:5px}
 .client-finance #cf-claim-workspace .cf-stat-grid>div{padding:6px 8px!important;gap:3px!important;min-height:0}
 .client-finance #cf-claim-workspace .cf-stat-grid strong{font-size:13px!important}
 .client-finance #cf-claim-workspace .cf-claims-detail h3{margin:0 0 4px!important;font-size:14px!important;line-height:1.4!important}
 .client-finance #cf-claim-workspace .cf-claims-detail p{margin:4px 0!important;line-height:1.5;font-size:12px!important}
 .client-finance #cf-claim-workspace .cf-claims-detail .cf-table{margin:5px 0!important}
 @media(max-width:900px){.client-finance #cf-claim-workspace .cf-claims-summary{grid-template-columns:repeat(2,minmax(0,1fr))}.client-finance #cf-claim-workspace .cf-claims-projects .cf-table{max-height:53vh}}
 @media(max-width:560px){
  main#workspace-content:has(> .client-finance #cf-claim-workspace) > .page-heading{flex-direction:column;align-items:stretch!important;gap:6px!important}
  main#workspace-content:has(> .client-finance #cf-claim-workspace) > .page-heading .company-picker{justify-content:space-between}
  .client-finance #cf-claim-workspace .cf-claims-summary{grid-template-columns:1fr}
  .client-finance #cf-claim-workspace .cf-claims-toolbar{flex-wrap:wrap!important;overflow-x:visible!important}
  .client-finance #cf-claim-workspace .cf-claims-toolbar .cf-contract-query{flex:1 0 100%;min-width:0}
  .client-finance #cf-claim-workspace .cf-claims-filter-label{flex:1 1 auto}
 }
}
/* The claims desk uses gold for navigation, red for unpaid amounts and green exclusively for fully collected rows. */
@media screen{
 .client-finance .cf-claim-intro{display:flex;align-items:center;justify-content:space-between;gap:6px 12px;flex-wrap:wrap;padding:4px 0 7px;border-bottom:1px solid #d9c69b;margin-bottom:6px}
 .client-finance .cf-claim-intro h3{font-size:15px!important;line-height:1.4!important;margin:0!important;flex:1 1 260px;overflow-wrap:anywhere}
 .client-finance .cf-claim-intro .cf-actions button{min-height:28px!important;padding:4px 8px!important;font-size:11px!important}
 .client-finance .cf-claim-overview{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr) minmax(0,1fr);gap:7px;margin:6px 0 8px;align-items:stretch}
 .client-finance .cf-claim-info-column{border:1px solid #d8c698;border-radius:6px;background:#fff;min-width:0;overflow:hidden}
 .client-finance .cf-claim-info-column h4{background:#e9d2a0;color:#594318;font-size:12px!important;line-height:1.4!important;margin:0!important;padding:5px 8px;border-bottom:1px solid #c6a968}
 .client-finance .cf-claim-info-column dl{margin:0;padding:0;display:block}
 .client-finance .cf-claim-info-column dl>div{display:grid;grid-template-columns:minmax(100px,43%) minmax(0,1fr);gap:6px;padding:4px 8px;border-bottom:1px solid #eee5d1;align-items:center;min-height:25px}
 .client-finance .cf-claim-info-column dl>div:nth-child(even){background:#faf8f3}
 .client-finance .cf-claim-info-column dl>div:last-child{border-bottom:0}
 .client-finance .cf-claim-info-column dt,.client-finance .cf-claim-info-column dd{font-size:11.5px!important;line-height:1.4;margin:0;overflow-wrap:anywhere}
 .client-finance .cf-claim-info-column dt{color:#71664e}.client-finance .cf-claim-info-column dd{font-weight:700;color:#342a17;text-align:start;font-variant-numeric:tabular-nums}
 .client-finance .cf-claim-info-column dd[dir=ltr]{text-align:right;white-space:normal}
 .client-finance .cf-claim-info-column dd.cf-claim-debt{color:#a61b1b}
 .client-finance .cf-collection-warning{color:#79561c!important}
 .client-finance .cf-claim-review-note{border:1px solid #e2a6a6;border-radius:5px;background:#fff6f6;color:#a61b1b;padding:4px 8px;margin:5px 0}
 .client-finance .cf-claim-review-note summary{cursor:pointer;font-weight:700;font-size:11px!important;line-height:1.4}
 .client-finance .cf-claim-review-note p{margin:4px 0!important;font-size:11px!important;line-height:1.5;overflow-wrap:anywhere}
 .client-finance .cf-claim-schedule .cf-head{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap}
 .client-finance .cf-claim-schedule .cf-claim-legend{margin:0!important}
 .client-finance .cf-claims-detail .cf-alert{margin:4px 0!important;padding:5px 8px!important;line-height:1.4!important}
 .client-finance .cf-claims-detail .cf-alert button{min-height:28px!important;padding:3px 7px!important}
 .client-finance .cf-collection-cell{font-variant-numeric:tabular-nums;text-align:center;min-width:105px}
 .client-finance .cf-collection-cell strong,.client-finance .cf-collection-cell small{display:block;white-space:normal;text-align:center}
 .client-finance .cf-collection-cell strong{font-weight:800;font-size:12px!important;white-space:nowrap}
 .client-finance .cf-collection-cell small{font-size:10.5px!important;line-height:1.35;color:inherit;margin-top:2px!important}
 .client-finance #cf-claim-workspace td.cf-collection-cell[data-collection-state=paid]{background:#dff1e4!important;color:#185e35!important;border-inline-start:2px solid #6eae82!important}
 .client-finance #cf-claim-workspace td.cf-collection-cell[data-collection-state=partial]{background:#fff1c9!important;color:#805819!important;border-inline-start:2px solid #d6b45e!important}
 .client-finance #cf-claim-workspace td.cf-collection-cell[data-collection-state=proposed]{background:#fbf3df!important;color:#79561c!important;border-inline-start:2px dashed #c8a85d!important}
 .client-finance #cf-claim-workspace td.cf-collection-cell[data-collection-state=unpaid]{background:#fce8e8!important;color:#a61b1b!important;border-inline-start:2px solid #dba4a5!important}
 .client-finance #cf-claim-workspace td.cf-collection-cell[data-collection-state=waiting]{background:#f7f5f0!important;color:#746c58!important}
 .client-finance .cf-project-progress-editor{display:flex;align-items:end;gap:8px;flex-wrap:wrap;padding:6px 8px;margin:6px 0;background:#faf8f3;border:1px solid #dfd4ba;border-radius:6px}.client-finance .cf-project-progress-editor label{min-width:140px;max-width:190px}.client-finance .cf-project-progress-editor small{align-self:center;color:#665b43;flex:1 1 180px}
 .client-finance .cf-claim-legend,.client-finance .cf-opening-review{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;margin:5px 0 8px}
 .client-finance .cf-claim-legend span{padding:3px 8px;border:1px solid #dfd4ba;border-radius:5px;font-size:11px!important;background:#fbfaf5;color:#79561c}
 .client-finance .cf-claim-legend .paid{background:#e5f3e9;color:#23563b;border-color:#b5d1bf}.client-finance .cf-claim-legend .partial{background:#fff1c9;color:#805819;border-color:#d6b45e}.client-finance .cf-claim-legend .due{background:#fce8e8;color:#a61b1b;border-color:#e6b7bc}
 .client-finance .cf-opening-review{background:#fff8e8;border:1px solid #e1ce9e;padding:6px 8px;border-radius:6px}

 .client-finance #cf-claim-workspace .cf-claim-payment-table table :is(th,td){text-align:center!important;vertical-align:middle!important}
 .client-finance #cf-claim-workspace .cf-claim-payment-table :is(.cf-payment-description,.cf-payment-description details,.cf-payment-description summary){text-align:center!important;vertical-align:middle!important}
 .client-finance #cf-claim-workspace .cf-claim-payment-table .cf-payment-description{min-width:220px;max-width:520px;white-space:normal}
 .client-finance .cf-collection-stack,.client-finance .cf-due-stack{display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;gap:4px;line-height:1.35;text-align:center!important}
 .client-finance .cf-collection-stack .cf-cash-ratio{display:block!important;font-size:12px;font-weight:800;font-variant-numeric:tabular-nums;text-align:center;white-space:nowrap;direction:ltr}
 .client-finance .cf-site-status{display:block;font-size:10px;text-align:center;line-height:1.35}
 .client-finance .cf-schedule-ratios{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px;padding:7px 9px;border-bottom:1px solid #dbe2d6;background:#f6f8f4}
 .client-finance .cf-schedule-ratios>div{display:flex;align-items:center;justify-content:center;gap:8px;flex:1 1 180px;font-size:12px;padding:3px 8px;border-inline-end:1px solid #d8e0d3}.client-finance .cf-schedule-ratios>div:last-child{border:0}.client-finance .cf-schedule-ratios strong{font-size:15px;color:#405b3f;direction:ltr}
 .client-finance .cf-site-check-label{display:grid;place-items:center;min-width:33px;min-height:33px;border:1px solid #8a996f;border-radius:5px;cursor:pointer;background:white}.client-finance .cf-site-check-label:has(input:disabled){cursor:default;opacity:.68}.client-finance .cf-site-check-label input{width:20px!important;height:20px!important;accent-color:#536b42;cursor:pointer;opacity:1!important}
 .client-finance .cf-site-dialog-backdrop{position:fixed;inset:0;background:#14201977;z-index:24000;display:flex;align-items:center;justify-content:center;padding:18px}
 .client-finance .cf-site-dialog{width:min(520px,100%);background:white;padding:18px;border:1px solid #637d55;border-radius:12px;box-shadow:0 8px 30px #14201940;direction:rtl;text-align:right}.client-finance .cf-site-dialog h3{padding:10px 13px;background:#586744;color:#fff;border-radius:8px;margin:0 0 12px;font-size:16px}.client-finance .cf-site-dialog textarea{display:block;width:100%;min-height:66px;box-sizing:border-box;margin:7px 0;padding:7px}.client-finance .cf-site-dialog .cf-site-dialog-actions{display:flex;gap:8px;justify-content:flex-start;margin-top:14px}.client-finance .cf-site-dialog .cf-site-info{font-size:12px;color:#46513d;line-height:1.6}
 .client-finance .cf-site-approval{display:grid;justify-items:center;gap:3px;min-width:76px}.client-finance .cf-site-approval input{accent-color:#546744}.client-finance .cf-claim-pill[data-state=site_paid]{background:#e5f3e9;color:#23563b}.client-finance .cf-claim-pill[data-state=site_due],.client-finance .cf-claim-pill[data-state=site_overdue]{background:#fce8e8;color:#a61b1b}.client-finance .cf-claim-pill[data-state=unconfirmed],.client-finance .cf-claim-pill[data-state=revoked]{background:#faf0d9;color:#79561c}
 .client-finance .cf-collection-progress{display:flex;flex-direction:column;align-items:center;gap:3px;min-width:100px}.client-finance .cf-collection-percent{display:flex;align-items:center;justify-content:center;gap:3px;padding:2px 4px;border-radius:4px;font-variant-numeric:tabular-nums}.client-finance .cf-collection-percent input{background:transparent!important;color:inherit!important;text-align:center;width:76px!important;min-width:66px!important;min-height:26px!important;height:26px!important;font-weight:800;border:1px solid #d8d4ca}.client-finance .cf-collection-tentative{color:#79561c;background:#faf0d9}.client-finance .cf-collection-note,.client-finance .cf-technical-progress summary{font-size:10.5px!important;color:#79561c}.client-finance .cf-technical-progress{max-width:156px}.client-finance .cf-technical-progress summary{cursor:pointer}.client-finance .cf-collection-explanation{font-size:11px;color:#665b43;margin:4px 0 8px}
 .client-finance .cf-claim-payment-table table,.client-finance .cf-claim-ledger-table table{width:100%;table-layout:auto;min-width:920px}
 .client-finance .cf-claim-dates{display:grid;gap:3px;white-space:nowrap;font-size:10.5px;line-height:1.3}
 .client-finance .cf-claim-payment-table .cf-approval-check{position:sticky;right:0;z-index:1;width:55px;min-width:55px;text-align:center;background:#f8f2e3;border-left:1px solid #c8b37e}
 .client-finance .cf-claim-payment-table th.cf-approval-check{z-index:2;background:#957126;color:#fff}
 .client-finance .cf-approval-check input[type=checkbox]{width:18px;height:18px;min-height:0;margin:0;vertical-align:middle;accent-color:#a78336;cursor:pointer}
 .client-finance .cf-approval-check input:disabled{cursor:default}
 .client-finance .cf-payment-description{min-width:210px;max-width:390px;text-align:right;white-space:normal;overflow-wrap:anywhere}
 .client-finance .cf-payment-description > strong,.client-finance .cf-payment-description > small{display:block}
 .client-finance :is(.cf-claim-payment-table,.cf-claim-ledger-table) details{max-width:420px;text-align:right;color:#78643b}
 .client-finance :is(.cf-claim-payment-table,.cf-claim-ledger-table) details summary{cursor:pointer;font-size:10.5px!important}
 .client-finance .cf-payment-actions{min-width:145px;white-space:normal}
 .client-finance .cf-payment-actions button{display:inline-flex;min-height:26px!important;padding:3px 7px!important;font-size:11px!important;margin:2px!important;border-radius:5px;white-space:nowrap}
 .client-finance .cf-receipt-button{border-color:#a78336;color:#654c1c;background:#fff8e8}
 .client-finance .cf-claim-register-totals{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:6px 0}
 .client-finance .cf-claim-debt{color:#a61b1b}
 .client-finance .cf-opening-input{min-width:86px!important;width:105px!important;max-width:100%;min-height:29px!important;height:29px;font-size:12px!important}
 .client-finance .cf-inline-receipt{border:1px solid #c8b37e;background:#fffcf4;padding:8px;border-radius:6px}
 .client-finance :is(.cf-claim-payment-table,.cf-claim-ledger-table) tbody tr>td{background:#fff!important}
 .client-finance :is(.cf-claim-payment-table,.cf-claim-ledger-table) tbody tr:nth-child(even)>td{background:#faf8f3!important}
 .client-finance #cf-claim-workspace :is(.cf-claim-payment-table,.cf-claim-ledger-table) td.cf-payment-due{background:#fce8e8!important;color:#a61b1b!important}
 @media(max-width:1050px){.client-finance .cf-claim-overview{grid-template-columns:repeat(2,minmax(0,1fr))}.client-finance .cf-claim-info-column:first-child{grid-column:1/-1}}
 @media(max-width:640px){.client-finance .cf-claim-overview{grid-template-columns:1fr}.client-finance .cf-claim-info-column:first-child{grid-column:auto}.client-finance .cf-claim-register-totals{grid-template-columns:repeat(2,minmax(0,1fr))}}
}

`;
export default function ClientFinance({user,company,profiles,companyList,projectManagers=[]}){
 const [data,setData]=useState({contracts:[],installments:[],installment_items:[],adjustments:[],claims:[],receipts:[],documents:[]});
 const [importedRows,setImportedRows]=useState([]),[importedLoading,setImportedLoading]=useState(true),[importedError,setImportedError]=useState('');
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[ledgerLoadError,setLedgerLoadError]=useState('');
 const [selected,setSelected]=useState(''),[newOpen,setNewOpen]=useState(false),[contract,setContract]=useState(blank);
 const [tab,setTab]=useState('installments'),[installment,setInstallment]=useState(p0),[item,setItem]=useState(item0),[adjustment,setAdjustment]=useState(a0),[receipt,setReceipt]=useState(r0);
 const [workspaceOpen,setWorkspaceOpen]=useState(true);
 const [contractEditOpen,setContractEditOpen]=useState(false),[editContract,setEditContract]=useState(blank),[approvalEdit,setApprovalEdit]=useState(null);
 const [costEdit,setCostEdit]=useState(null);
 const [search,setSearch]=useState(''),[showArchived,setShowArchived]=useState(false),[statusFilter,setStatusFilter]=useState(''),[registerOpen,setRegisterOpen]=useState(true);
 const [documentLink,setDocumentLink]=useState({document_type:'contract',adjustment_id:'',claim_id:'',receipt_id:''}),[initialContractFile,setInitialContractFile]=useState(null);
 const [pendingDocumentFile,setPendingDocumentFile]=useState(null),[replaceDocumentId,setReplaceDocumentId]=useState('');
 const [importPreview,setImportPreview]=useState(null),[importOpen,setImportOpen]=useState(false);
 const [proposals,setProposals]=useState({}),[aiBusy,setAiBusy]=useState(false);
 const [certificate,setCertificate]=useState(null),[confirmed,setConfirmed]=useState('');
 const [claimPreview,setClaimPreview]=useState(null),[progressDrafts,setProgressDrafts]=useState({});
 const [claimReceipt,setClaimReceipt]=useState(null),[siteApprovalDraft,setSiteApprovalDraft]=useState(null);
 const [contractReceipt,setContractReceipt]=useState(null);
 const [allocation,setAllocation]=useState({});
 const [claimFilter,setClaimFilter]=useState('all');
 const attempts=useRef(new Set()),inFlight=useRef(false),bulkRun=useRef(false),bulkStop=useRef(false);
 const [bulkStatus,setBulkStatus]=useState(null);
 const ledgerRef=useRef(null),[ledgerMax,setLedgerMax]=useState(0),[ledgerPos,setLedgerPos]=useState(0);
 const syncLedger=()=>{const el=ledgerRef.current;if(el){setLedgerMax(Math.max(0,el.scrollWidth-el.clientWidth));setLedgerPos(Math.abs(el.scrollLeft));}};
 useEffect(()=>{const el=ledgerRef.current;if(!el)return;syncLedger();const ro=new ResizeObserver(syncLedger);ro.observe(el);if(el.firstElementChild)ro.observe(el.firstElementChild);return ()=>ro.disconnect()},[workspaceOpen,tab,registerOpen,data.contracts.length,search,statusFilter,showArchived]);
 const [analysisErrors,setAnalysisErrors]=useState({});
 const [aiStatus,setAiStatus]=useState({ready:null,message:'فحص الاتصال بخدمة AI…'});
 const [aiDocumentId,setAiDocumentId]=useState(''),[aiContractFile,setAiContractFile]=useState(null);
 useEffect(()=>{
  let active=true;
  fetch('/api/client-contract-ai',{cache:'no-store'}).then(async res=>{
    const json=await res.json().catch(()=>({}));
    if(active)setAiStatus({ready:res.ok?Boolean(json.ready):false,message:json.message||json.error||'تعذر فحص الاتصال'});
  }).catch(()=>{if(active)setAiStatus({ready:false,message:'تعذر الاتصال بخدمة تحليل العقود. تحقق من إعدادات المنصة.'})});
  return ()=>{active=false};
 },[user?.email]);
 const privileges=(()=>{try{return typeof user?.permissions==='string'?JSON.parse(user.permissions||'{}'):user?.permissions||{}}catch{return {}}})();
 const isProjectManager=user?.role==='project_manager';
 const canEdit=!isProjectManager&&(user?.role==='admin'||(user?.role==='finance'&&privileges['client_finance:edit']!==false)||privileges['client_finance:edit']===true);
 const canAllocateOpening=canEdit&&(user?.role==='admin'||user?.role==='finance'||privileges['client_finance:approve']===true);
 const canCertify=isProjectManager&&privileges['client_finance:view']===true&&privileges['client_installments:approve']===true;
 const canRevokeSite=user?.role==='projects_director',canConfirmSite=canCertify||canRevokeSite||user?.role==='admin';
 const canProgress=user?.role==='admin'||(isProjectManager&&privileges['client_finance:view']===true&&privileges['client_finance_progress:edit']===true);
 const canInstallmentProgress=canEdit||canCertify||canProgress;
 const canPrint=!isProjectManager||privileges['client_finance:print']===true;
 const canExport=!isProjectManager||privileges['client_finance:export']===true;
 const canArchive=!isProjectManager&&(user?.role==='admin'||(privileges['client_finance:delete']!==false&&(user?.role==='finance'||privileges['client_finance:delete']===true)));
 const canApprove=!isProjectManager&&(user?.role==='admin'||user?.role==='projects_director'||privileges['client_finance:approve']===true);
 const reload=async()=>{setLoading(true);setLedgerLoadError('');try{const response=await fetch('/api/client-finance?exclude_import_review=1',{cache:'no-store',signal:AbortSignal.timeout(45000)});const result=await response.json();if(!response.ok)throw Error(result.error||'تعذر تحميل المطالبات');setData(result);setError('');}catch(e){const message=e.name==='TimeoutError'?'انتهت مهلة تحميل المستحقات؛ أعد المحاولة.':e.message;setLedgerLoadError(message);setError(message)}finally{setLoading(false)}};
 // Independent request: the imported workbook must remain visible even when the active ledger is slow.
 const reloadImported=async()=>{setImportedLoading(true);setImportedError('');try{
  const response=await fetch('/api/client-finance?import_review=1',{cache:'no-store',signal:AbortSignal.timeout(25000)});
  const result=await response.json();
  if(!response.ok)throw Error(result.error||'تعذر تحميل سجل العقود المستوردة');
  if(!Array.isArray(result.contract_import_review))throw Error('لم تصل بيانات السجل المستورد من الخدمة. أعد المحاولة.');
  setImportedRows(result.contract_import_review);
 }catch(e){setImportedError(e.name==='TimeoutError'?'انتهت مهلة تحميل العقود المستوردة. أعد المحاولة.':e.message)}finally{setImportedLoading(false)}};
 useEffect(()=>{reloadImported();reload()},[]);
 const userCompanies=(()=>{try{return user?.companies==='*'||!user?.companies?companyList:JSON.parse(user.companies)}catch{return []}})();
 const canonicalContracts=data.contracts.map(contract=>{const p=profiles.find(r=>r.module==='projects'&&r.id===contract.project_record_id&&!r.data?._deleted&&!r.data?._archived);return p?{...contract,project_name:p.data.name,department:contract.department||p.data.department||'',site_engineer:contract.site_engineer||p.data.site_engineer||''}:contract;});
 const companyContracts=canonicalContracts.filter(c=>!company||c.company===company);
 const archivedCount=companyContracts.filter(c=>c.contract_status==='archived').length;
 const ledgerSearch=contractSearchTerms(search);
 const ledgerProjectMap=useMemo(()=>new Map(profiles.filter(r=>r.module==='projects'&&!r.data?._deleted&&!r.data?._archived).map(r=>[String(r.id),r])),[profiles]);
 const ledgerOriginalMap=useMemo(()=>new Map(data.contracts.map(c=>[c.id,c])),[data.contracts]);
 const contracts=companyContracts.filter(c=>(showArchived?c.contract_status==='archived':c.contract_status!=='archived')&&(!statusFilter||c.contract_status===statusFilter)&&(ledgerContractMatches(ledgerSearch,c,ledgerProjectMap.get(String(c.project_record_id)))||ledgerContractMatches(ledgerSearch,ledgerOriginalMap.get(c.id)||c,ledgerProjectMap.get(String(c.project_record_id)))));
 const current=!showArchived?companyContracts.find(c=>c.id===selected&&c.contract_status!=='archived'):null;
 const openContractList=archived=>{setShowArchived(archived);setStatusFilter('');setSelected('');setRegisterOpen(true);setContractEditOpen(false);};
 const contractFiles=data.documents.filter(d=>d.contract_id===selected&&['contract','contract_appendix'].includes(d.document_type));
 const projectOptions=(companyKey,selectedId='')=>financeProjectChoices(profiles,companyKey,selectedId);
 const matchingProject=(companyKey,name,id)=>{
  const matches=projectOptions(companyKey,id).filter(r=>id?r.id===id:r.data.name.trim()===String(name||'').trim());
  return matches.length===1?matches[0].data:null;
 };
 const eligible=!!current&&['active','completed'].includes(current.contract_status);
 const mandatoryHold=claimHold(current);
 const openClaimDesk=()=>{const list=companyContracts.filter(c=>['active','completed'].includes(c.contract_status)),target=(eligible?current:null)||list.find(c=>data.installments.some(i=>i.contract_id===c.id&&i.status==='scheduled'))||list[0];setShowArchived(false);setStatusFilter('');setSearch('');setClaimFilter('all');setRegisterOpen(false);setSelected(target?.id||'');setTab('claims');setWorkspaceOpen(true);};
 const openContractDesk=()=>{setShowArchived(false);setStatusFilter('');setSearch('');setRegisterOpen(true);setTab('installments');setWorkspaceOpen(true);};
 const sources=contractFiles.filter((d,index,list)=>!d.imported&&list.findIndex(f=>(f.content_hash||f.id)===(d.content_hash||d.id))===index);
 const aiPreview=sources.some(d=>d.id===aiDocumentId)?proposals[aiDocumentId]:null;
 const setAiPreview=change=>setProposals(prev=>({...prev,[aiDocumentId]:typeof change==='function'?change(prev[aiDocumentId]):change}));
 const overdue=data.installments.filter(i=>i.status==='scheduled'&&i.due_date&&!i.pm_approved_at&&dateOnly(i.due_date)<today()&&companyContracts.some(c=>c.id===i.contract_id&&c.contract_status!=='archived')&&!data.claims.some(cl=>cl.installment_id===i.id&&cl.status==='issued'));
 const pendingClaims=data.claims.filter(cl=>cl.status==='ready'&&companyContracts.some(c=>c.id===cl.contract_id&&c.contract_status!=='archived'));
 const sum=arr=>arr.reduce((a,b)=>a+n(b),0);
 const items=(key)=>data[key].filter(x=>x.contract_id===selected);
 const scheduledPayments=items('installments').filter(i=>i.status==='scheduled').sort((a,b)=>n(a.sequence_no)-n(b.sequence_no));
 const claimScopeByContract=useMemo(()=>{const scopes=new Map();for(const key of ['installments','claims','receipts'])for(const row of data[key]||[]){if(!scopes.has(row.contract_id))scopes.set(row.contract_id,{installments:[],claims:[],receipts:[]});scopes.get(row.contract_id)[key].push(row);}return scopes;},[data.installments,data.claims,data.receipts]);
 const claimScope=id=>claimScopeByContract.get(id)||{installments:[],claims:[],receipts:[]};
 const claimPayments=items('installments').filter(i=>i.status!=='cancelled').sort((a,b)=>n(a.sequence_no)-n(b.sequence_no));
 const selectedForecast=useMemo(()=>paymentForecast(current,claimScope(current?.id),today()),[current,claimScopeByContract]);
 const paymentGross=i=>i.contractual_gross!=null?n(i.contractual_gross):Math.round(n(i.amount_ex_vat)*(1+n(current?.vat_rate))*100)/100;
 const allocationReady=!n(current?.opening_received)||(scheduledPayments.length>0&&scheduledPayments.every(i=>i.opening_credit_confirmed_at)&&Math.round(sum(scheduledPayments.map(i=>i.opening_credit_inc_vat))*100)===Math.round(n(current?.opening_received)*100));
 const allocationSettled=!n(current?.opening_received)||selectedForecast.manualValid;
 const excessOpening=selectedForecast.excess;
 const unlinkedReceipts=items('receipts').some(r=>!r.claim_id&&!r.installment_id);
 const blockedDue=mandatoryHold||!allocationReady||n(current?.retention_percent)>0||unlinkedReceipts;
 const actualDue=i=>i.net_due!=null?n(i.net_due):Math.max(0,roundClaim(paymentGross(i)-n(i.opening_credit_inc_vat)-(selectedForecast.rows.get(i.id)?.directReceipt||0)));
 const valueOf=i=>allocation[i.id]??(selectedForecast.rows.has(i.id)&&!selectedForecast.partialManual?String(selectedForecast.rows.get(i.id).opening):i.opening_credit_inc_vat==null?'':String(i.opening_credit_inc_vat));
 const allocationTotal=Math.round(sum(scheduledPayments.map(i=>valueOf(i)))*100)/100;
 const proposeAllocation=()=>{let left=Math.round(n(current.opening_received)*100);const out={};for(const i of scheduledPayments){const v=Math.min(left,Math.round(paymentGross(i)*100));out[i.id]=(v/100).toFixed(2);left-=v;}setAllocation(out)};
 const saveAllocation=async()=>{if(!window.confirm('تأكيد توزيع المقبوضات السابقة حسب البنود الظاهرة؟ هذه العملية لا تسجل تحصيلًا جديدًا.'))return;if(await execute({action:'save_opening_allocation',contract_id:selected,confirmed:true,allocations:scheduledPayments.map(i=>({id:i.id,amount_inc_vat:valueOf(i)}))},'تم حفظ توزيع الرصيد الافتتاحي'))setAllocation({})};
 useEffect(()=>{setAllocation({});setConfirmed('');setProgressDrafts({});setClaimPreview(null);setApprovalEdit(null);setClaimReceipt(null);setSiteApprovalDraft(null)},[selected]);
 const summary=(c)=>{
  const adjust=data.adjustments.filter(x=>x.contract_id===c.id&&x.approved_at);
  const ex=n(c.base_ex_vat)+sum(adjust.map(x=>(x.kind==='extra'?1:-1)*n(x.amount_ex_vat)));
  const exCents=Math.round(ex*100),vatCents=Math.round(exCents*n(c.vat_rate));
  const vat=vatCents/100,all=(exCents+vatCents)/100;
  const opening=n(c.opening_received),newPaid=sum(data.receipts.filter(x=>x.contract_id===c.id).map(x=>x.amount_inc_vat));
  const paid=opening+newPaid;
  const scheduled=sum(data.installments.filter(x=>x.contract_id===c.id&&x.status!=='cancelled').map(x=>x.amount_ex_vat));
  const b={ex,vat,all,paid,opening,newPaid,remaining:all-paid,scheduled,unscheduled:ex-scheduled};
  return {...b,...projectMetrics(c,b),contract_attachment_count:data.documents.filter(d=>d.contract_id===c.id&&d.document_type==='contract').length};
 };
 const receiptBatches=()=>{const groups=new Map();for(const r of items('receipts')){const key=r.collection_batch_id||r.id;if(!groups.has(key))groups.set(key,{...r,id:key,amount_inc_vat:0,legs:[]});const b=groups.get(key);b.amount_inc_vat=roundClaim(b.amount_inc_vat+n(r.amount_inc_vat));b.legs.push(r);}return [...groups.values()].sort((a,b)=>String(b.paid_at).localeCompare(String(a.paid_at)));};
 const receiptTargetName=r=>r.claim_id?(data.claims.find(cl=>cl.id===r.claim_id)?.claim_no||'مطالبة'):(r.installment_id?(data.installments.find(i=>i.id===r.installment_id)?.installment_no||'دفعة تعاقدية'):'تحصيل غير موزع');
 const receiptContract=contractReceipt?canonicalContracts.find(c=>c.id===contractReceipt.contract_id):null;
 const receiptPlan=(()=>{if(!receiptContract||!contractReceipt?.amount_inc_vat)return {legs:[],error:''};try{
  if(roundClaim(n(contractReceipt.amount_inc_vat))>roundClaim(summary(receiptContract).remaining))throw Error('المبلغ يتجاوز المتبقي من العقد');
  return {legs:planContractCollection(receiptContract,claimScope(receiptContract.id),contractReceipt.amount_inc_vat,contractReceipt.paid_at),error:''};
 }catch(e){return {legs:[],error:e.message}}})();
 const openContractReceipt=c=>{if(!canEdit||busy||claimHold(c)||!['active','completed'].includes(c.contract_status)||summary(c).remaining<=0)return;setContractReceipt({...r0,contract_id:c.id,paid_at:today(),request_key:crypto.randomUUID()});requestAnimationFrame(()=>document.querySelector('#cf-new-collection')?.scrollIntoView({block:'nearest',behavior:'smooth'}));};
 const saveContractReceipt=async e=>{
  e.preventDefault();if(!canEdit||busy||!receiptContract||claimHold(receiptContract)||!receiptPlan.legs.length||receiptPlan.error||!contractReceipt.reference.trim())return;
  if(!window.confirm('تأكيد استلام '+money(contractReceipt.amount_inc_vat)+' ر.س فعليًا للعقد '+receiptContract.contract_no+'؟ سيوزع على '+receiptPlan.legs.length+' بند وفق التسلسل المعروض.'))return;
  const saved=await execute({action:'add_receipt',...contractReceipt,expected_allocations:receiptPlan.legs},'تم تثبيت التحصيل الجديد وتحديث رصيد العقد والمطالبات تلقائيًا');
  if(saved){setContractReceipt(null);setSelected(receiptContract.id);setTab('claims');}
 };
 const readiness=(c)=>{
  if(!c)return [];
  const scheduled=data.installments.filter(i=>i.contract_id===c.id&&i.status!=='cancelled');
  const readyClaims=data.claims.filter(cl=>cl.contract_id===c.id&&cl.status==='ready');
  const files=data.documents.filter(d=>d.contract_id===c.id&&['contract','contract_appendix'].includes(d.document_type));
  const email=String(c.customer_email||'').trim();
  const unscheduled=summary(c).unscheduled;
  return [
   {key:'document',label:'ملف العقد',ok:files.length>0,details:files.length?files.length+' ملف محفوظ':'ملف العقد غير مرفق',tab:'documents'},
   {key:'schedule',label:'جدول الدفعات',ok:scheduled.length>0&&Math.abs(unscheduled)<.01,details:scheduled.length+' دفعة · غير موزع '+money(unscheduled)+' ر.س',tab:'installments'},
   {key:'claims',label:'مطالبات مستحقة',ok:readyClaims.length===0,details:readyClaims.length?readyClaims.length+' مطالبة جاهزة للإصدار':'لا توجد مطالبة تنتظر الإصدار',tab:'claims'},
   {key:'email',label:'بريد العميل',ok:/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email),details:email||'غير مسجل',tab:'contract'}
  ];
 };
 const activeCompanyBalances=companyContracts.filter(c=>c.contract_status!=='archived').map(summary);
 // All authorized active contracts in the company scope, independent of table search.
 const totalReceivable=activeCompanyBalances.reduce((x,b)=>x+Math.round(Math.max(0,b.remaining)*100),0)/100;
 const totalEarnedDue=activeCompanyBalances.reduce((x,b)=>x+(b.due==null?0:Math.round(Math.max(0,b.due)*100)),0)/100;
 const missingProgress=activeCompanyBalances.filter(b=>b.due==null).length;
 const execute=async(obj,success,onSaved)=>{
  if(!canEdit&&!(obj.action==='set_installment_site_due'&&(obj.site_due===true?canConfirmSite:canRevokeSite))&&!(canPrint&&obj.action==='record_claim_delivery'&&obj.event==='printed')&&!(canCertify&&obj.action==='approve_due_installment')&&!(canInstallmentProgress&&obj.action==='update_installment_progress')&&!(canProgress&&obj.action==='update_project_progress')&&!(canArchive&&['delete_contract','archive_contract','restore_contract'].includes(obj.action))&&!(canApprove&&obj.action==='approve_adjustment')){setError('ليس لديك صلاحية تنفيذ هذه العملية');return null;}setBusy(true);setNotice('');setError('');
  try{const r=await fetch('/api/client-finance',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(canonicalFinancialCustomerSave(obj))});const x=await r.json();if(!r.ok)throw Error(x.error||'تعذر حفظ البيانات');setNotice(success);if(onSaved)onSaved(x);await reload();return x;}
  catch(e){setError(e.message);return null}finally{setBusy(false)}
 };
 const uploadDocument=async(file,contractId,link={document_type:'contract'})=>{
 if(!file||!contractId||!canEdit)return false;
 const params=new URLSearchParams({action:'upload',contract_id:contractId,name:file.name,document_type:link.document_type||'contract'});
 for(const key of ['adjustment_id','claim_id','receipt_id','replaces_document_id'])if(link[key])params.set(key,link[key]);
 return uploadContractAttachment(file,params);
};
const analyzeContractAI=async(documentId,contractId,refresh=false)=>{
 if(!documentId||!contractId||inFlight.current||bulkRun.current)return;
 inFlight.current=true;
 attempts.current.add(documentId);
 setAiBusy(true);
 setAnalysisErrors(prev=>({...prev,[documentId]:''}));
 try{
  const r=await fetch('/api/client-contract-ai',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contract_id:contractId,document_id:documentId,refresh})});
  const j=await r.json();
  if(!r.ok||j.contract_id!==contractId||j.document_id!==documentId)throw Error(j.error||'تعذر قراءة العقد');
  setProposals(prev=>({...prev,[documentId]:j}));
 }catch(err){setAnalysisErrors(prev=>({...prev,[documentId]:err.message}));}
 finally{inFlight.current=false;setAiBusy(false)}
};
// Batch extraction is scoped to the authorized ledger and never approves or issues.
 const batchAnalyze=async()=>{
  if(!canEdit||bulkRun.current||inFlight.current||busy)return;
  const targets=[],skipped=[];
  for(const c of canonicalContracts.filter(c=>['active','completed'].includes(c.contract_status))){
   if(data.installments.some(i=>i.contract_id===c.id&&i.status!=='cancelled'))continue;
   const docs=data.documents.filter(d=>d.contract_id===c.id&&d.document_type==='contract'&&!d.imported);
   const distinct=docs.filter((d,i)=>docs.findIndex(x=>(x.content_hash||x.id)===(d.content_hash||d.id))===i);
   if(distinct.some(d=>d.has_draft||proposals[d.id]?.stored))continue;
   if(distinct.length===1)targets.push({c,d:distinct[0]});
   else skipped.push(c.contract_no+' — '+(distinct.length?'أكثر من نسخة مختلفة؛ يلزم تحديد العقد الأساسي':'لا يوجد مرفق أساسي'));
  }
  if(!targets.length){setBulkStatus({done:0,total:0,saved:0,errors:skipped,running:false});return;}
  bulkRun.current=true;bulkStop.current=false;setAiBusy(true);
  let done=0,saved=0;const errors=[...skipped];
  setBulkStatus({done,total:targets.length,saved,errors:[...errors],running:true});
  try{
   for(const {c,d} of targets){
    if(bulkStop.current)break;
    try{
     const r=await fetch('/api/client-contract-ai',{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(65000),body:JSON.stringify({contract_id:c.id,document_id:d.id,refresh:false})});
     const j=await r.json();
     if(!r.ok||j.contract_id!==c.id||j.document_id!==d.id||!j.stored)throw Error(j.error||'لم يتم حفظ المسودة');
     attempts.current.add(d.id);setProposals(prev=>({...prev,[d.id]:j}));saved++;
     if(!j.installments?.length)errors.push(c.contract_no+' — المرفق يحتاج مراجعة يدوية، لم تستخرج دفعات مؤكدة');
    }catch(e){errors.push(c.contract_no+' — '+e.message);}
    done++;setBulkStatus({done,total:targets.length,saved,errors:[...errors],running:true});
   }
   await reload();
  }finally{bulkRun.current=false;setAiBusy(false);setBulkStatus({done,total:targets.length,saved,errors:[...errors],running:false});}
 };
 // Analyse each distinct contract file once. Keep edits separate when the user changes contracts.
useEffect(()=>{
 setConfirmed('');setCertificate(null);setAiContractFile(null);setPendingDocumentFile(null);setReplaceDocumentId('');
 setAiDocumentId('');setDocumentLink({document_type:'contract',adjustment_id:'',claim_id:'',receipt_id:''});
},[selected,company]);
useEffect(()=>{
 if(!eligible||!canEdit||loading||busy||aiBusy||bulkRun.current||tab!=='installments'||aiContractFile||items('installments').length>=30||summary(current).unscheduled<=.005)return;
 if(!sources.some(d=>d.id===aiDocumentId))setAiDocumentId(sources[0]?.id||'');
 const next=sources.find(d=>!attempts.current.has(d.id));
 if(next)void analyzeContractAI(next.id,current.id);
},[selected,company,eligible,canEdit,data,tab,loading,busy,aiBusy,aiContractFile,aiDocumentId]);
const extractFromContract=async()=>{
 if(!eligible||!canEdit||busy||aiBusy)return;
 setError('');setNotice('');
 if(aiContractFile){
  setBusy(true);
  try{
   const saved=await uploadDocument(aiContractFile,current.id,{document_type:'contract'});
   setAiContractFile(null);setAiDocumentId(saved.id);await reload();
   setNotice('حُفظ المرفق. تظهر النسب وشروط الاستحقاق تلقائيًا للمراجعة.');
  }catch(err){setError(err.message)}finally{setBusy(false)}
 }else if(aiDocumentId){
  if(aiPreview&&!window.confirm('إعادة التحليل ستستبدل تعديلات المسودة لهذا المرفق. هل تريد المتابعة؟'))return;
  await analyzeContractAI(aiDocumentId,current.id,true);
 }
};
const installmentClaim=i=>data.claims.find(cl=>cl.installment_id===i.id&&cl.status!=='cancelled');
const progressValue=i=>progressDrafts[i.id]??String(i.progress_percent??0);
const progressValid=i=>progressValue(i)!==''&&Number.isFinite(Number(progressValue(i)))&&Number(progressValue(i))>=0&&Number(progressValue(i))<=100;
const progressDirty=i=>progressValid(i)&&Number(progressValue(i))!==Number(i.progress_percent||0);
const saveInstallmentProgress=async i=>{
 if(!eligible||!canInstallmentProgress||busy||!progressValid(i)||!progressDirty(i))return;
 if(await execute({action:'update_installment_progress',contract_id:current.id,installment_id:i.id,expected_progress_percent:Number(i.progress_percent||0),progress_percent:Number(progressValue(i))},'تم حفظ نسبة تحقق شرط الدفعة')){setProgressDrafts(prev=>{const next={...prev};delete next[i.id];return next});setConfirmed('');}
};
const technicalProgressEditor=i=>{const locked=!eligible||i.status!=='scheduled'||!!i.pm_approved_at||!!i.site_due_confirmed_at||data.claims.some(cl=>cl.installment_id===i.id);return canInstallmentProgress&&!locked?<div style={{display:'flex',gap:4,alignItems:'center',justifyContent:'center'}}><input type="number" aria-label={'نسبة تحقق شرط الدفعة '+i.installment_no} min="0" max="100" step=".01" disabled={busy} value={progressValue(i)} onChange={e=>{setProgressDrafts(prev=>({...prev,[i.id]:e.target.value}));setConfirmed('')}} style={{width:84}}/><span>%</span><button type="button" disabled={busy||!progressValid(i)||!progressDirty(i)} onClick={()=>saveInstallmentProgress(i)}>حفظ</button></div>:<b>{n(i.progress_percent).toFixed(2)}%</b>};
const progressEditor=i=>{const row=selectedForecast.rows.get(i.id),percentage=collectionRemainingPercent(row),tentative=Boolean(row&&row.covered>row.confirmedCovered),display=formatCollectionRatio(row?.remaining,row?.gross);
 return <div className="cf-collection-progress"><div className={'cf-collection-percent '+(row?.fullyCoveredConfirmed?'cf-payment-covered':tentative?'cf-collection-tentative':'')}><input type="text" dir="ltr" aria-label={'نسبة متبقي الدفعة بعد توزيع التحصيل '+i.installment_no} title={'المتبقي '+money(row?.remaining)+' ر.س؛ النسبة الحسابية المعروضة '+percentage.toFixed(2)+'%'} value={display} readOnly tabIndex={-1}/></div>{tentative&&<small className="cf-collection-note">توزيع تقديري</small>}<details className="cf-technical-progress"><summary>تحقق فني {n(i.progress_percent).toFixed(2)}%</summary>{technicalProgressEditor(i)}</details></div>};
const claimEligibility=i=>evaluateClaimEligibility(current,i,claimScope(current.id),progressValue(i),today(),selectedForecast);
const forecastCredit=i=>{const row=selectedForecast.rows.get(i.id);return row?row.opening+row.directReceipt+row.claimReceipt:n(i.opening_credit_inc_vat)};
const siteFor=i=>siteEntitlement(i,selectedForecast.rows.get(i.id),today());
const siteLabels={site_due:'مستحقة ومعتمدة موقعيًا',site_overdue:'مستحقة ومتأخرة السداد',site_paid:'مستحقة ومحصلّة بالكامل',revoked:'أُلغي الاستحقاق بتوجيه مدير عام المشاريع',unconfirmed:'بانتظار تأكيد الموقع'};
const forecastColor=i=>siteFor(i).confirmed?(siteFor(i).due>0?'cf-payment-due':'cf-payment-covered'):claimEligibility(i).due>0?'cf-payment-due':claimEligibility(i).state==='paid'?'cf-payment-covered':'';
const dueAmount=i=>{const e=claimEligibility(i),row=selectedForecast.rows.get(i.id),site=siteFor(i);return <div className="cf-due-stack"><b dir="ltr">{site.confirmed?money(site.due):e.claim&&e.due!=null?money(e.due):'—'}</b>{!site.confirmed&&e.state==='estimated'&&<small>تقديري <b dir="ltr">{money(e.due)}</b></small>}<small className="cf-site-status" data-site-state={site.status}>{siteLabels[site.status]}</small>{site.confirmed&&site.overdue&&<small>متأخرة منذ {site.dueDate}</small>}{e.claim&&<small>{e.label}</small>}{row&&row.remaining>0&&(e.due==null||Math.abs(row.remaining-e.due)>.005)&&<small>متبقي الدفعة {money(row.remaining)}</small>}</div>};
 const previewInstallment=(i,sequence,sourceDraft=false)=>{
 if(!current||!canPrint||!Number.isFinite(Number(i.amount_ex_vat))||Number(i.amount_ex_vat)<=0)return;
 const contractualEx=Math.round(Number(i.amount_ex_vat)*100)/100;
 const projected=sourceDraft?null:claimEligibility(i);
 const due=projected?.due>0?roundClaim(projected.due):null;
 const ex=due==null?contractualEx:roundClaim(due/(1+n(current.vat_rate))),vat=due==null?roundClaim(ex*n(current.vat_rate)):roundClaim(due-ex);
 setClaimPreview({id:'preview-'+(i.id||sequence),status:'preview',contract_id:current.id,installment_id:i.id,claim_no:'—',preview_reference:'PV-'+(i.installment_no||current.contract_no+'-P'+String(sequence||i.sequence_no||1).padStart(2,'0')),amount_ex_vat:ex,vat_amount:vat,amount_inc_vat:Math.round((ex+vat)*100)/100,certificate_data:{sequence_no:sequence||i.sequence_no,title:i.title,condition:i.description,payment_percent:i.payment_percent,source:i.source||'',percentage_basis:summary(current).ex,preview_note:sourceDraft?'مسودة من العقد المرفق؛ يلزم مطابقة المصدر واعتماد الجدول قبل الاستحقاق.':(due==null?'قيمة الدفعة التعاقدية قبل تسوية التحصيلات؛ ':'مسودة صافي المبلغ بعد المحصل السابق؛ ')+claimEligibility(i).label+' — ليست مطالبة صادرة.'}});
 };
 const issueClaim=cl=>{if(canPrint&&cl.status==='ready')setClaimPreview(cl);};
 const confirmIssueClaim=async cl=>{
 if(!canEdit||busy||mandatoryHold||cl.status!=='ready'||!data.installments.find(i=>i.id===cl.installment_id)?.site_due_confirmed_at)return;
 if(!window.confirm('إصدار المطالبة '+cl.claim_no+' بمبلغ '+money(cl.amount_inc_vat)+' ريال شامل الضريبة؟ سيستخدم النموذج ختم الشركة المحفوظ إن وجد؛ لا يسجل تحصيل.'))return;
 const result=await execute({action:'issue_claim',contract_id:current.id,claim_id:cl.id},'تم إصدار المطالبة رسميًا');if(result?.claim&&canPrint)setClaimPreview(result.claim);
};
const certifyInstallment=async i=>{
 if(!canCheckInstallment(i))return;
 if(!window.confirm('توليد المطالبة عن الدفعة المعتمدة موقعيًا بصافي '+money(actualDue(i))+' ر.س؟ لا يسجّل أي تحصيل.'))return;
 const result=await execute({action:'approve_due_installment',contract_id:current.id,contract_no:current.contract_no,installment_id:i.id,
  confirmed:true,payment_percent:i.payment_percent==null?null:Number(i.payment_percent),amount_ex_vat:n(i.amount_ex_vat),vat_rate:n(current.vat_rate),net_due_inc_vat:actualDue(i)},'تم اعتماد الدفعة');
 if(result?.claim){
  setConfirmed('');
  setNotice('المستخلص '+result.claim.certificate_no+' محفوظ في المطالبات والمستخلصات. لم يُسجّل أي تحصيل.');
  if(canPrint)setClaimPreview(result.claim);
 }
};
const canCheckInstallment=i=>eligible&&canCertify&&!busy&&!blockedDue&&!progressDirty(i)&&!!i.site_due_confirmed_at&&!i.pm_approved_at&&claimEligibility(i).state==='due'&&Number(i.progress_percent)===100&&actualDue(i)>0;
const canToggleSite=i=>eligible&&!busy&&i.status==='scheduled'&&n(i.amount_ex_vat)>0&&(i.site_due_confirmed_at?canRevokeSite:canConfirmSite&&(!i.site_due_revoked_at||canRevokeSite)&&(!i.due_date||dateOnly(i.due_date)<=today()));
const siteDisabledReason=i=>!eligible?'العقد متوقف':busy?'جارٍ الحفظ':i.status!=='scheduled'?'الدفعة غير مجدولة':n(i.amount_ex_vat)<=0?'قيمة الدفعة غير صالحة':i.site_due_confirmed_at&&!canRevokeSite?'مثبت — الإلغاء لمدير عام المشاريع':i.site_due_revoked_at&&!canRevokeSite?'إعادة الاعتماد لمدير عام المشاريع':!canConfirmSite?'لا توجد صلاحية اعتماد الموقع':i.due_date&&dateOnly(i.due_date)>today()?'لم يحل الاستحقاق: '+dateOnly(i.due_date):'تأكيد الاستحقاق الموقعي';
const changeSiteDue=(i,value)=>{if(!canToggleSite(i))return;setError('');setSiteApprovalDraft({contract_id:current.id,installment_id:i.id,name:i.title,number:i.installment_no||String(i.sequence_no||''),site_due:value,reason:''})};
const saveSiteApproval=async()=>{const draft=siteApprovalDraft;if(!draft||busy||draft.contract_id!==current?.id||(!draft.site_due&&!draft.reason.trim()))return;
 const i=data.installments.find(x=>x.id===draft.installment_id&&x.contract_id===draft.contract_id);
 if(!i||!canToggleSite(i)){setError('تغيرت حالة الدفعة أو الصلاحية؛ حدّث السجل أولًا');return;}
 const response=await execute({action:'set_installment_site_due',contract_id:draft.contract_id,installment_id:draft.installment_id,site_due:draft.site_due,confirmed:true,reason:draft.reason},draft.site_due?'تم تثبيت الاستحقاق الموقعي؛ لم يتغير التحصيل':'تم إلغاء الاستحقاق الموقعي وتوثيق السبب؛ لم تتغير الحركات المالية',saved=>{if(saved.installment)setData(prev=>({...prev,installments:prev.installments.map(x=>x.id===saved.installment.id?{...x,...saved.installment}:x)}));});
 if(response){setProgressDrafts(prev=>{const next={...prev};delete next[i.id];return next});setConfirmed('');setSiteApprovalDraft(null);}
};
const siteApprovalControl=i=><div className="cf-site-approval"><label className="cf-site-check-label" title={siteDisabledReason(i)}><input type="checkbox" aria-label={'اعتماد استحقاق الدفعة من الموقع '+(i.installment_no||i.sequence_no)} checked={!!i.site_due_confirmed_at} disabled={!canToggleSite(i)} onChange={e=>changeSiteDue(i,e.target.checked)}/></label>{i.site_due_confirmed_at?<small title={i.site_due_confirmed_name||''}>{dateOnly(i.site_due_confirmed_at)}</small>:i.site_due_revoked_at?<small title={i.site_due_revoked_reason||''}>ملغى</small>:!canToggleSite(i)&&!busy?<small title={siteDisabledReason(i)}>{siteDisabledReason(i)}</small>:<small>اعتماد</small>}</div>;
const dueCell=(i,compact=false)=><>{!compact&&siteApprovalControl(i)}{claimActionCell(i)}</>;
const claimActionCell=i=>{
 const projection=selectedForecast.rows.get(i.id);
 const claim=data.claims.find(cl=>cl.installment_id===i.id);
 if(claim?.status==='cancelled')return 'مطالبة ملغاة — راجع السجل';
 if(claim?.certificate_data)return <><strong>معتمدة · {claim.certificate_data.approved_on}</strong><small>{claim.certificate_data.manager_name}</small>
  {canEdit&&claim.status==='ready'&&<button type="button" className="cf-primary" disabled={busy||mandatoryHold||!i.site_due_confirmed_at} onClick={()=>issueClaim(claim)}>إصدار وتوليد المطالبة</button>}{canPrint&&<button type="button" onClick={()=>setClaimPreview(claim)}>{claim.status==='issued'?'المطالبة PDF':'معاينة المطالبة'}</button>}{canPrint?<button type="button" onClick={()=>setCertificate(claim)}>المستخلص PDF</button>:<small>{claim.certificate_no}</small>}</>;
 if(!eligible||i.status!=='scheduled'||claim)return 'غير متاحة للاعتماد';
 if(mandatoryHold)return 'موقوفة — مراجعة إلزامية';
 if(projection?.fullyCovered)return <strong style={{color:projection.fullyCoveredConfirmed?'#23563b':'#79561c'}}>{projection.fullyCoveredConfirmed?'تحصيل سابق مثبت — لا مطالبة جديدة':'بانتظار تثبيت التوزيع'}</strong>;
 if(!i.site_due_confirmed_at)return 'بانتظار اعتماد الموقع';
 if(!progressValid(i)||Number(progressValue(i))<100)return 'أكمل تحقق شرط الدفعة إلى 100%';
 if(progressDirty(i)||Number(i.progress_percent)!==100)return 'احفظ نسبة التحقق أولًا';
 if(i.due_date&&dateOnly(i.due_date)>today())return 'لم يحل موعدها';
 if(blockedDue||i.net_due==null)return n(current?.retention_percent)>0?'مراجعة حجز الضمان مطلوبة':unlinkedReceipts?'توجد تحصيلات غير مرتبطة':'بانتظار تسوية الرصيد السابق';
 if(actualDue(i)<=0)return <strong style={{color:'#285143'}}>مغطاة بالرصيد السابق — لا مطالبة</strong>;
 if(!canCertify)return isProjectManager?'يلزم تفويض اعتماد الدفعات':'بانتظار مدير المشروع';
 return <button type="button" className="cf-primary" disabled={!canCheckInstallment(i)} onClick={()=>certifyInstallment(i)}>توليد المطالبة</button>;
};
 const approveAISchedule=async()=>{
 if(!aiPreview||!eligible||aiPreview.contract_id!==current.id||aiPreview.document_id!==aiDocumentId)return;
 if(items('installments').length+aiPreview.installments.length>30){setError('مجموع الدفعات يتجاوز 30 دفعة للعقد');return;}
 const problems=validateAISchedule(aiPreview.installments,{remaining:summary(current).unscheduled,basis:summary(current).ex});
 if(problems.length){setError(problems.join(' | '));return;}
 const result=await execute({action:'approve_ai_schedule',contract_id:current.id,document_id:aiPreview.document_id,installments:aiPreview.installments},'حُفظ جدول النسب والشروط في تفاصيل العقد');
 if(result){setAiPreview(null);setAiContractFile(null);setAiDocumentId('');setTab('installments');setNotice('تم تأكيد وحفظ '+result.imported+' دفعات. يُنشأ المستخلص فور اعتماد مدير المشروع للدفعة المستحقة.');}
};
const updateAISchedule=(i,key,value)=>setAiPreview(prev=>({...prev,installments:prev.installments.map((p,index)=>index===i?{...p,[key]:value,...(key==='payment_percent'?{amount_ex_vat:p.source_amount_ex_vat!==''&&p.source_amount_ex_vat!=null?p.source_amount_ex_vat:value===''?'':Math.round(summary(current).ex*Number(value))/100}:{})}:p)}));
const updateAIItem=(i,j,key,value)=>setAiPreview(prev=>({...prev,installments:prev.installments.map((p,index)=>index!==i?p:{...p,items:p.items.map((item,x)=>x===j?{...item,[key]:value}:item)})}));
const register=async e=>{e.preventDefault();if(busy)return;const result=await execute({action:'create_contract',...contract},'تم تسجيل العقد وربطه بالشركة');if(result){
 setSelected(result.id);setContract(blank);setNewOpen(false);
 if(initialContractFile){setBusy(true);try{const document=await uploadDocument(initialContractFile,result.id,{document_type:'contract'});setNotice('تم تسجيل العقد وإرفاق ملف العقد الأصلي');await reload();if(document?.id){setAiDocumentId(document.id);setTab('installments');}}catch(err){setError('العقد محفوظ لكن فشل رفع ملفه: '+err.message);}finally{setBusy(false);setInitialContractFile(null)}}
}};
 const openEditContract=(c)=>{
 if(!canEdit||!c||c.contract_status==='archived'||busy||loading)return;
 setError('');setNotice('');setShowArchived(false);setSelected(c.id);
 setEditContract({...c,signed_date:dateOnly(c.signed_date),start_date:dateOnly(c.start_date),end_date:dateOnly(c.end_date),closure_date:dateOnly(c.closure_date),opening_received_date:dateOnly(c.opening_received_date),vat_rate:String(n(c.vat_rate)*100)});
 setContractEditOpen(true);
};
 const openProjectCost=(c)=>{
  if(!canEdit||!c||c.contract_status==='archived'||busy||loading)return;
  setError('');setNotice('');setCostEdit({contract:c,value:c.actual_project_cost??''});
 };
 const saveProjectCost=async e=>{
  e.preventDefault();if(!costEdit||busy||!canEdit)return;
  const value=costEdit.value;
  if(value===''||!Number.isFinite(Number(value))||Number(value)<0||Number(value)>1e12){setError('أدخل تكلفة فعلية صحيحة بالريال');return;}
  const result=await execute({action:'update_project_cost',contract_id:costEdit.contract.id,actual_project_cost:value,expected_actual_project_cost:costEdit.contract.actual_project_cost??null},'تم حفظ التكلفة الفعلية وتحديث مؤشرات الربحية');
  if(result)setCostEdit(null);
 };
 const saveContract=async e=>{e.preventDefault();const currentRecord=canonicalContracts.find(x=>x.id===editContract.id);if(!currentRecord)return setError('العقد المطلوب تعديله غير موجود');
 const changed=editContract.company!==currentRecord.company||editContract.contract_no!==currentRecord.contract_no;
 let identity_change_reason='';if(changed){identity_change_reason=window.prompt('سبب تغيير الشركة المنفذة أو رقم العقد (إلزامي). لن تتغير تخصيصات الموظفين أو بيانات المرفق الأصلي.')||'';if(!identity_change_reason.trim())return setError('سبب تعديل هوية العقد مطلوب');if(!window.confirm('تأكيد تغيير هوية العقد؟ تحقق من المستند الموقع والشركة الصحيحة والرصيد الافتتاحي.'))return;}
 const amountChanged=Math.round(n(editContract.base_ex_vat)*100)!==Math.round(n(currentRecord.base_ex_vat)*100);
 const financialChanged=amountChanged||Math.abs(n(editContract.vat_rate)/100-n(currentRecord.vat_rate))>0.0000001||
  Math.round(n(editContract.opening_received)*100)!==Math.round(n(currentRecord.opening_received)*100)||
  dateOnly(editContract.opening_received_date)!==dateOnly(currentRecord.opening_received_date)||
  n(editContract.retention_percent)!==n(currentRecord.retention_percent);
 let financial_change_reason='',overpayment_confirmed=false;
 if(financialChanged){
  financial_change_reason=window.prompt('سبب التعديل المالي (إلزامي): سيتم توثيق القيمة السابقة والجديدة دون تسجيل تحصيل أو اعتماد دفعة جديدة.')||'';
  if(!financial_change_reason.trim())return setError('سبب التعديل المالي مطلوب');
  const oldBalance=summary(currentRecord),newGross=Math.round((oldBalance.ex-n(currentRecord.base_ex_vat)+n(editContract.base_ex_vat))*(1+n(editContract.vat_rate)/100)*100)/100;
  const over=n(editContract.opening_received)>newGross+.005;
  const message='تأكيد تعديل البيانات المالية؟\nإجمالي العقد السابق: '+money(oldBalance.all)+' ر.س\nالإجمالي الجديد: '+money(newGross)+' ر.س'+(amountChanged?'\nتعاد حساب مبالغ الدفعات غير المعتمدة حسب النسب الأصلية.':'')+(over?'\nتنبيه: الرصيد الافتتاحي يتجاوز إجمالي العقد. سيظهر فرق دائن للمراجعة.':'')+'\nلا تُسجل مطالبات أو مقبوضات جديدة.';
  if(!window.confirm(message))return;
  overpayment_confirmed=over;
 }
 const saved=await execute({action:'update_contract',contract_id:currentRecord.id,...editContract,vat_rate:Number(editContract.vat_rate),identity_confirmed:changed,identity_change_reason,financial_confirmed:financialChanged,financial_change_reason,overpayment_confirmed},'تم حفظ تعديلات العقد رقم '+currentRecord.contract_no);
 if(saved){setContractEditOpen(false);await reloadImported();}
 };
 const archiveContract=async(target=current)=>{
  if(!target||!canArchive||busy||target.contract_status==='archived')return;
  if(!window.confirm('هل تؤكد نقل العقد رقم '+target.contract_no+' إلى قائمة العقود المحذوفة؟\nسيُحفظ العقد وجميع سجلاته المالية ومرفقاته، ويمكن استعادته.'))return;
  const res=await execute({action:'archive_contract',contract_id:target.id},'تم نقل العقد إلى قائمة العقود المحذوفة');
  if(res&&selected===target.id){setSelected('');setContractEditOpen(false);}
 };
 const restoreContract=async(target=current)=>{
  if(!target||!canArchive||busy||target.contract_status!=='archived')return;
  if(!window.confirm('هل تؤكد استعادة العقد '+target.contract_no+' إلى سجل العقود؟'))return;
  await execute({action:'restore_contract',contract_id:target.id},'تمت استعادة العقد بنجاح');
 };
 // Reuse the same permission-checked actions at both ends of the wide financial ledger.
 const ledgerContractActions=(c,beforeOpen=()=>{})=><div className="cf-contract-inline cf-contract-row-actions" style={{display:'flex',flexWrap:'wrap',alignItems:'center',gap:4,minWidth:canEdit||canArchive?180:70}}>
  {c.contract_status==='archived'?(canArchive?<button type="button" disabled={busy||loading} onClick={()=>restoreContract(c)}>استعادة العقد</button>:<small>مؤرشف</small>):<>
   <button type="button" disabled={busy||loading} onClick={()=>{beforeOpen();setSelected(c.id);setTab('installments');setAiContractFile(null);requestAnimationFrame(()=>document.querySelector('.cf-layout .cf-detail')?.scrollIntoView({block:'start',behavior:'smooth'}))}}>فتح العقد</button>
   {canEdit&&<button type="button" className="cf-primary" disabled={busy||loading} onClick={()=>{beforeOpen();openEditContract(c)}}>مراجعة وتعديل</button>}
   {canArchive&&<button type="button" className="cf-delete-action" title="نقل إلى العقود المحذوفة مع حفظ السجل والمرفقات" disabled={busy||loading} onClick={()=>archiveContract(c)}>حذف العقد</button>}
  </>}
 </div>;
 const reviewHistoryProtected=!!current&&(data.receipts.some(r=>r.contract_id===current.id)||data.claims.some(cl=>cl.contract_id===current.id)||data.installments.some(i=>i.contract_id===current.id&&(i.pm_approved_at||i.opening_credit_confirmed_at)));
 const reviewDocuments=current?data.documents.filter(d=>d.contract_id===current.id&&['contract','contract_appendix'].includes(d.document_type)&&!d.deleted_at):[];
 const uploadReviewAppendices=async files=>{
  if(!canEdit||busy||!current||current.contract_status==='archived'||!files.length)return;
  const targetId=current.id;setBusy(true);setError('');setNotice('');let saved=0,duplicates=0;
  try{for(const file of files){const result=await uploadDocument(file,targetId,{document_type:'contract_appendix'});if(result?.duplicate)duplicates++;else if(result?.ok)saved++;}setNotice((saved?'تم إرفاق '+saved+' ملف ملحق. ':'')+(duplicates?duplicates+' ملف مرفق سابقًا.':''));}
  catch(e){setError((saved?'تم حفظ '+saved+' ملف قبل التعذر. ':'')+(e.message||'تعذر رفع الملحق'));}
  finally{try{await reload();await reloadImported();}catch{setError('تعذر تحديث المرفقات؛ حدّث القائمة للتحقق من الملفات المحفوظة.');}finally{setBusy(false)}}
 };
 const addItem=async e=>{e.preventDefault();if(await execute({action:'add_installment_item',contract_id:selected,...item},'تم ربط بند الدفعة بالعقد'))setItem(item0)};
 const addPay=async e=>{e.preventDefault();if(items('installments').length>=30){setError('الحد الأقصى 30 دفعة لكل عقد');return;}if(await execute({action:'add_installment',contract_id:selected,...installment},'تم تسجيل دفعة العقد برقم تلقائي وربطها بموعد الاستحقاق')){setInstallment(p0)}};
 const addAdjust=async e=>{e.preventDefault();if(await execute({action:'add_adjustment',contract_id:selected,...adjustment},'تم تسجيل ملحق العقد')){setAdjustment(a0)}};
 const recordClientApproval=async e=>{e.preventDefault();if(await execute({action:'record_claim_client_approval',contract_id:selected,...approvalEdit},'تم حفظ تاريخ اعتماد العميل'))setApprovalEdit(null)};
 const openClaimReceipt=cl=>{
  if(!canEdit||busy||mandatoryHold||cl.status!=='issued'||cl.contract_id!==current?.id)return;
  const balance=claimBalance(cl,items('receipts'));if(balance<=0)return;
  setClaimReceipt({...r0,paid_at:today(),amount_inc_vat:balance.toFixed(2),claim_id:cl.id,contract_id:current.id,request_key:crypto.randomUUID()});
  requestAnimationFrame(()=>document.querySelector('.cf-inline-receipt')?.scrollIntoView({block:'center',behavior:'smooth'}));
 };
 const saveClaimReceipt=async e=>{
  e.preventDefault();const draft=claimReceipt;if(!draft||!canEdit||busy||mandatoryHold||draft.contract_id!==current?.id)return;
  const cl=items('claims').find(c=>c.id===draft.claim_id&&c.status==='issued');
  if(!cl||n(draft.amount_inc_vat)<=0||roundClaim(n(draft.amount_inc_vat))>claimBalance(cl,items('receipts'))||!draft.reference.trim()||draft.paid_at>today()){setError('تحقق من مبلغ وتاريخ ومرجع التحصيل الفعلي.');return;}
  if(!window.confirm('تأكيد استلام '+money(draft.amount_inc_vat)+' ر.س فعليًا للمطالبة '+cl.claim_no+'؟ سيُسجل سند قبض ويرتبط بالمطالبة.'))return;
  const saved=await execute({action:'add_receipt',...draft},'تم تسجيل التحصيل المرتبط بالمطالبة وتحديث الرصيد');
  if(saved)setClaimReceipt(null);
 };
 const addReceipt=async e=>{e.preventDefault();const key=receipt.request_key||crypto.randomUUID();setReceipt(p=>({...p,request_key:key}));const saved=await execute({action:'add_receipt',contract_id:selected,...receipt,request_key:key},'تم تسجيل الدفعة وتوليد سند استلام مستقل وتحديث الرصيد');if(saved){setReceipt({...r0,paid_at:today(),request_key:crypto.randomUUID()});const receiptNo=saved.collection_batch_id?'REC-'+saved.collection_batch_id:'REC-'+saved.id;setNotice('تم حفظ سند الاستلام '+receiptNo+'؛ يمكنك طباعته من سجل الدفعات');}};
 const saveAttachedContract=async()=>{
 if(!pendingDocumentFile||!current||!canEdit){setError('اختر ملفًا للحفظ أولًا');return;}
 setBusy(true);setError('');
 try{
  const file=await uploadDocument(pendingDocumentFile,current.id,{...documentLink,replaces_document_id:replaceDocumentId||undefined});
  setPendingDocumentFile(null);setReplaceDocumentId('');
  setNotice('تم حفظ الملف '+(replaceDocumentId?'واستبدال النسخة السابقة.':'وربطه بالعقد.')+' ويمكن فتحه من سجل المرفقات.');
  await reload();
  if(['contract','contract_appendix'].includes(documentLink.document_type)&&file?.id){
   setAiDocumentId(file.id);setAiContractFile(null);setTab('installments');
  }
 }catch(err){setError(err.message)}finally{setBusy(false)}
};
const deleteAttachedContract=async(doc)=>{
 if(!canEdit||!current||busy||current.contract_status==='archived'||String(doc.contract_id)!==String(current.id))return;
 if(!window.confirm('حذف المرفق '+doc.name+' من العقد؟ لن يُحذف العقد أو تتغير قيمته أو مطالباته. سيُحتفظ بسجل العملية لأغراض المراجعة.'))return;
 const result=await execute({action:'delete_document',contract_id:current.id,document_id:doc.id},'تم مسح المرفق من قائمة الملفات النشطة مع حفظ سجل التدقيق');
 if(result){
  setData(prev=>({...prev,documents:prev.documents.filter(d=>d.id!==doc.id)}));
  if(replaceDocumentId===doc.id){setReplaceDocumentId('');setPendingDocumentFile(null);}
  await reloadImported();
 }
};
 const downloadExcel=(filename,values,omitReferences=false)=>{
  const xlsx=buildContractsXlsx(values,false,false,omitReferences);
  const url=URL.createObjectURL(new Blob([xlsx],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
  const a=document.createElement('a');a.href=url;a.download=filename;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 const exportAllContracts=()=>downloadExcel('عقود_العملاء_'+today()+'.xlsx',exportContractRows(contracts,summary),true);
 const downloadTemplate=()=>downloadExcel('قالب_استيراد_عقود_العملاء.xlsx',[]);
 const handleImportFile=async(e)=>{
  const file=e.target.files?.[0];if(!file)return;
  setError('');setNotice('');
  try{
   if(!/\.xlsx$/i.test(file.name))throw Error('يُقبل ملف XLSX فقط');
   const parsed=parseContractsXlsx(new Uint8Array(await file.arrayBuffer()));
   const scopeSet=new Set(userCompanies);
   for(const row of parsed.rows){
    if(!scopeSet.has(row.company)){parsed.errors.push('السطر '+row.line+': الشركة خارج صلاحيات المستخدم');continue;}
    const choices=contractProjectMatches(profiles,row);
    if(choices.length===1){row.project_record_id=choices[0].id;row.project_name=choices[0].data.name;row.department=row.department||choices[0].data.department||'';row.site_engineer=row.site_engineer||choices[0].data.site_engineer||'';}
    else if(choices.length>1)parsed.errors.push('السطر '+row.line+': أكثر من مشروع مركزي مطابق؛ تحقق من الاسم.');
   }
   const already=new Set(canonicalContracts.map(c=>c.company+'::'+c.contract_no));
   for(const row of parsed.rows)if(already.has(row.company+'::'+row.contract_no))parsed.errors.push('السطر '+row.line+': رقم العقد مسجل مسبقًا');
   setImportPreview({...parsed,filename:file.name});
  }catch(err){setImportPreview(null);setError(err.message);}
  e.target.value='';
 };
 const saveBulk=async()=>{
  if(!importPreview?.rows.length||importPreview.errors.length)return;
  const r=await execute({action:'bulk_import_contracts',contracts:importPreview.rows},'اكتمل استيراد '+importPreview.rows.length+' عقد بنجاح');
  if(r){setImportPreview(null);setImportOpen(false);}
 };
 const recordClaimDelivery=async(claim,event,recipient='')=>{
  if(!current||!claim||!canPrint||!['issued','ready'].includes(claim.status))return false;
  if(event!=='printed'&&(!canEdit||claim.status!=='issued'))return false;
  const result=await execute({action:'record_claim_delivery',contract_id:current.id,claim_id:claim.id,event,recipient,confirmed:event!=='email_prepared'},event==='printed'?'تم توثيق الطباعة / حفظ PDF':event==='email_confirmed'?'تم توثيق الإرسال الفعلي كما أكدته':'تم تجهيز رسالة البريد، لم تُرسل بعد');
  return Boolean(result);
 };
 const claimDateTime=v=>{if(!v)return '—';const d=new Date(v);return Number.isNaN(d.valueOf())?'—':d.toLocaleString('ar-SA-u-ca-gregory',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});};
 const deliveryDates=cl=>cl?<div className="cf-claim-dates"><small>طباعة: {claimDateTime(cl.last_printed_at)}{cl.last_printed_status==='ready'?' (مسودة)':''}</small><small>إرسال مؤكد: {claimDateTime(cl.last_email_sent_at)}</small>{cl.last_email_prepared_at&&(!cl.last_email_sent_at||cl.last_email_prepared_at>cl.last_email_sent_at)&&<small>بريد مجهز: {claimDateTime(cl.last_email_prepared_at)}</small>}</div>:'—';
 const prepareClientEmail=async(claim,address)=>{
  if(!current||!claim||claim.status!=='issued'||!canEdit)return null;
  address=String(address||'').trim();
  if(!/^[^@\s,;]+@[^@\s,;]+\.[^@\s,;]+$/.test(address)){setError('أدخل بريد العميل الصحيح');return null;}
  const installment=data.installments.find(x=>x.id===claim.installment_id);
  const subject='مطالبة مالية رقم '+claim.claim_no+' — عقد '+current.contract_no;
  const body='السادة / '+current.customer+' المحترمون،\n\nنرفق لكم المطالبة المالية رقم '+claim.claim_no+' المتعلقة بمشروع '+current.project_name+' ورقم العقد '+current.contract_no+'.\n'
   +'رقم الدفعة: '+(installment?.installment_no||'—')+'\n'
   +'قيمة المطالبة شامل ضريبة القيمة المضافة: '+money(claim.amount_inc_vat)+' ريال سعودي.\n'
   +'نرجو مراجعة واعتماد المطالبة وفق شروط العقد.\n\n'
   +'وتفضلوا بقبول فائق الاحترام،\n'+companyOfficialName(current.company,profiles);
  if(!await recordClaimDelivery(claim,'email_prepared',address))return null;
  return 'mailto:'+encodeURIComponent(address)+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
 };
 const printProjectRegister=group=>{
  if(!canPrint||!group?.entries?.length)return;
  const corporate=profiles.find(x=>x.module==='company_profiles'&&x.company===group.company)?.data||{};
  const logo=companyLogoPath(group.company,profiles);
  const html=buildProjectPrintHtml(group,{brand:companyOfficialName(group.company,profiles),logo:logo?new URL(logo,location.origin).href:'',corporate,printedAt:today()});
  const win=window.open('','_blank');if(!win){setError('يرجى السماح بفتح نافذة الطباعة');return;}
  win.opener=null;win.document.write(html);win.document.close();void prepareBrandedPrintWindow(win,{fit:{}});
 };
 const printFinanceRegister=(kind,entry=null)=>{
  if(!current||!canPrint)return;
  const corporate=profiles.find(x=>x.module==='company_profiles'&&x.company===current.company)?.data||{};
  const logo=companyLogoPath(current.company,profiles);
  const labels={contract:'سجل العقد وبيانات المشروع',installments:'جدول الدفعات وبنودها',adjustments:'سجل الأعمال الإضافية والخصومات',receipts:'سجل الدفعات المستلمة',documents:'سجل مرفقات العقود',claims:'كشف المطالبات المالية'};
  const rowsByType={
   contract:[['رقم العقد',current.contract_no],['اسم العميل',current.customer],['اسم المشروع',current.project_name],['تصنيف العقد',current.contract_type],['مدير المشروع',current.project_manager],['تاريخ توقيع العقد',dateOnly(current.signed_date)],['بداية المشروع',dateOnly(current.start_date)],['نهاية المشروع',dateOnly(current.end_date)],['مدة تنفيذ المشروع',durationLabel(current.start_date,current.end_date)],['قيمة العقد قبل الضريبة',money(summary(current).ex)+' ر.س'],['قيمة العقد شامل الضريبة',money(summary(current).all)+' ر.س'],['المدفوع شامل الضريبة',money(summary(current).paid)+' ر.س'],['المتبقي شامل الضريبة',money(summary(current).remaining)+' ر.س']],
   installments:items('installments').map(x=>[x.title,(dateOnly(x.due_date)||'بتحقق المرحلة')+' | '+(x.payment_percent==null?'مبلغ ثابت':n(x.payment_percent)+'%')+' | نسبة المتبقي بعد التوزيع '+collectionRemainingPercent(selectedForecast.rows.get(x.id)).toFixed(2)+'% | تحقق فني '+n(x.progress_percent)+'% | '+money(x.amount_ex_vat)+' ر.س قبل الضريبة | متبقي الدفعة '+money(selectedForecast.rows.get(x.id)?.remaining??0)+' ر.س']),
   adjustments:items('adjustments').map(x=>[x.kind==='deduction'?'خصم: '+x.description:'أعمال إضافية: '+x.description,money(x.amount_ex_vat)+' ر.س | '+(x.approved_at?'اعتمد بتاريخ '+x.approved_at:'قيد الاعتماد')]),
   receipts:[['الرصيد الافتتاحي حتى '+(dateOnly(current.opening_received_date)||'—'),money(summary(current).opening)+' ر.س'],...receiptBatches().map(x=>[x.paid_at+' | REC-'+x.id+' | '+x.reference,money(x.amount_inc_vat)+' ر.س | '+x.method])],
   documents:items('documents').map(x=>[documentLabels[x.document_type]||'مرفق عام',x.name+' | '+String(x.created_at||'').slice(0,10)]),
   claims:[
    ['إجمالي المطالبات الصادرة شامل الضريبة',money(sum(items('claims').filter(x=>x.status==='issued').map(x=>x.amount_inc_vat)))+' ر.س'],
    ['متبقي تحصيل المطالبات الصادرة',money(sum(items('claims').filter(x=>x.status==='issued').map(x=>claimBalance(x,items('receipts')))))+' ر.س'],
    ...items('claims').map(x=>[x.claim_no,(x.submitted_at||x.raised_at||'—')+' | '+money(x.amount_inc_vat)+' ر.س | '+(x.status==='issued'?(claimBalance(x,items('receipts'))===0?'محصلة':'متبقي '+money(claimBalance(x,items('receipts')))):(x.status==='ready'?'جاهزة للإصدار':'ملغاة'))]),
    ...claimPayments.filter(i=>{const r=selectedForecast.rows.get(i.id);return (r?.confirmedOpening??0)>0||(r?.directReceipt??0)>0}).map(i=>['تحصيل مثبت • '+i.installment_no,money(selectedForecast.rows.get(i.id).confirmedOpening+selectedForecast.rows.get(i.id).directReceipt)+' ر.س — دون إصدار مطالبة جديدة'])
   ]
  };
  let rows=entry?
   kind==='installments'?[['رقم الدفعة',entry.installment_no||'—'],['الدفعة',entry.title],['تاريخ الاستحقاق',dateOnly(entry.due_date)],['نسبة المتبقي بعد التوزيع',collectionRemainingPercent(selectedForecast.rows.get(entry.id)).toFixed(2)+'%'],['الاستحقاق الموقعي',siteLabels[siteFor(entry).status]],['المستحق الفعلي',money(siteFor(entry).due)+' ر.س'],['تحقق فني',n(entry.progress_percent)+'%'],['المتبقي من الدفعة',money(selectedForecast.rows.get(entry.id)?.remaining??0)+' ر.س'],['القيمة قبل الضريبة',money(entry.amount_ex_vat)+' ر.س'],...data.installment_items.filter(x=>x.installment_id===entry.id).map(x=>['بند '+x.item_code,x.description+' | '+x.quantity+' '+x.unit+' × '+money(x.unit_price_ex_vat)])]:
   kind==='adjustments'?[['نوع الملحق',entry.kind==='deduction'?'خصم من العقد':'أعمال إضافية'],['الوصف',entry.description],['القيمة قبل الضريبة',money(entry.amount_ex_vat)+' ر.س'],['تاريخ الاعتماد',entry.approved_at||'غير معتمد']]:
   kind==='receipts'?[['رقم سند الاستلام','REC-'+entry.id],['تاريخ استلام الدفعة',entry.paid_at],['المبلغ شامل الضريبة',money(entry.amount_inc_vat)+' ر.س'],['طريقة الاستلام',entry.method],['مرجع العملية',entry.reference],...(entry.legs||[]).map(r=>['توزيع على '+receiptTargetName(r),money(r.amount_inc_vat)+' ر.س'])]:
   kind==='documents'?[['نوع المستند',documentLabels[entry.document_type]||'مرفق'],['اسم الملف',entry.name],['تاريخ الرفع',String(entry.created_at||'').slice(0,10)],['رفع بواسطة',entry.uploaded_by]]:(rowsByType[kind]||[]):(rowsByType[kind]||[]);
  const claimPrintSchedule=kind==='claims'?claimPayments.map(i=>{const e=claimEligibility(i),row=selectedForecast.rows.get(i.id),site=siteFor(i),cash=collectionDisplay(row,site.confirmed?site.due:e.due);return '<tr><td><strong>'+esc(i.title)+'</strong><small>'+esc(i.installment_no||'')+' · '+esc(i.description||'')+'</small></td><td class="num">'+esc(money(summary(current).all))+'</td><td>'+esc(i.payment_percent==null?'—':n(i.payment_percent).toFixed(2)+'%')+'</td><td>'+esc(formatCollectionRatio(row?.remaining,row?.gross))+'</td><td class="num">'+esc(money(paymentGross(i)))+'</td><td class="num collection-'+cash.state+'"><strong>'+esc(money(cash.amount))+'</strong><small dir="ltr">'+esc(formatCollectionRatio(cash.amount,row?.gross))+'</small><small>'+esc(collectionLabels[cash.state])+(cash.pending>0?' · مقترح '+esc(money(cash.pending)):'')+'</small></td><td class="num">'+esc(money(cash.remaining))+'</td><td class="num '+(e.due>0?'claim-due':'')+'">'+esc(site.confirmed?money(site.due):e.claim&&e.due!=null?money(e.due):'—')+(!site.confirmed&&e.state==='estimated'?'<small>تقديري '+esc(money(e.due))+'</small>':'')+'<small>'+esc(siteLabels[site.status])+'</small></td></tr>'}).join(''):'';
  const claimPrintIssued=kind==='claims'?items('claims').slice().sort((a,b)=>n(a.project_claim_sequence||Number.MAX_SAFE_INTEGER)-n(b.project_claim_sequence||Number.MAX_SAFE_INTEGER)||String(a.created_at||'').localeCompare(String(b.created_at||''))).map(cl=>{const balance=cl.status==='issued'?claimBalance(cl,items('receipts')):null,paid=balance==null?0:roundClaim(n(cl.amount_inc_vat)-balance),cash=collectionDisplay({gross:cl.amount_inc_vat,confirmedCovered:paid,covered:paid},balance);return '<tr><td>'+esc(cl.claim_no||'—')+'</td><td>'+esc(dateOnly(cl.submitted_at||cl.issued_at)||'—')+'</td><td class="num">'+esc(money(summary(current).all))+'</td><td class="num">'+esc(money(cl.amount_inc_vat))+'</td><td class="num '+(balance==null?'':'collection-'+cash.state)+'">'+esc(balance==null?'—':money(paid))+'</td><td class="num '+(balance>0?'claim-due':'')+'">'+esc(balance==null?'—':money(balance))+'</td><td>'+esc(cl.status==='issued'?(balance===0?'محصلة':'صادرة'):cl.status==='ready'?'جاهزة للإصدار':'ملغاة')+'</td><td>'+esc(claimDateTime(cl.last_printed_at))+'</td><td>'+esc(claimDateTime(cl.last_email_sent_at))+'</td></tr>'}).join(''):'';
  const claimPrintContent=kind==='claims'?'<div class="claim-print-summary">'+[['قيمة العقد',summary(current).all],['المحصل حتى الآن',actualReceived],['المحصل الموزع المثبت',confirmedDistributed],['محصل غير موزع / غير مثبت',remainingToDistribute],['المتبقي من العقد',summary(current).remaining],['المستحق الفعلي من الموقع',selectedOverview?.siteDue||0],['متأخر السداد',selectedOverview?.siteOverdue||0]].map(([label,value])=>'<div><small>'+esc(label)+'</small><strong>'+esc(money(value))+' ر.س</strong></div>').join('')+'</div><h3>جدول الدفعات وتوزيع التحصيل · ر.س شامل الضريبة</h3><table class="claim-print-table"><colgroup><col style="width:22%"><col style="width:13%"><col style="width:7%"><col style="width:9%"><col style="width:11%"><col style="width:13%"><col style="width:11%"><col style="width:14%"></colgroup><thead><tr><th>بيان الدفعة</th><th>قيمة العقد شامل الضريبة</th><th>النسبة</th><th>المتبقي %</th><th>قيمة الدفعة</th><th>المحصل حتى الآن</th><th>متبقي الدفعة</th><th>المستحق الآن</th></tr></thead><tbody>'+(claimPrintSchedule||'<tr><td colspan="8">لا يوجد جدول دفعات معتمد</td></tr>')+'</tbody></table><h3>المطالبات المسجلة (الصافي بعد المحصل السابق)</h3><table class="claim-print-table claim-print-issued"><thead><tr><th>رقم المطالبة</th><th>التاريخ</th><th>قيمة العقد</th><th>الإجمالي</th><th>المحصل</th><th>المتبقي</th><th>الحالة</th><th>الطباعة المؤكدة</th><th>الإرسال المؤكد</th></tr></thead><tbody>'+(claimPrintIssued||'<tr><td colspan="9">لا توجد مطالبات مسجلة</td></tr>')+'</tbody></table><p class="claim-print-note">التحصيل السابق يظهر في جدول الدفعات، ولا يُعاد احتسابه كمطالبة أو سند قبض. المبالغ التقديرية بانتظار تحقق شرط الدفعة واعتمادها.</p>':'';
  const name=labels[kind]||'سجل مالي';
  const brand=companyOfficialName(current.company,profiles);
  const image=logo?'<img alt="شعار الشركة" data-print-brand="logo" data-brand-source="'+esc(new URL(logo,location.origin).href)+'"/>':'';
  const html=`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${esc(name)} - ${esc(current.contract_no)}</title><style>
   @page{size:A4 portrait;margin:12mm}*{box-sizing:border-box}body{font:12px Tahoma,Arial,sans-serif;color:#20231e}
   header{display:grid;grid-template-columns:minmax(0,1fr) auto 35mm;gap:12px;align-items:center;padding:6px 0 10px;border-bottom:2px solid #c4a558}
   header :is(img,canvas)[data-print-brand="logo"]{grid-column:3;grid-row:1;justify-self:end;width:35mm;height:25mm;object-fit:contain}header .brand{grid-column:1;grid-row:1;text-align:right}header .license{grid-column:2;grid-row:1}header .brand{text-align:right;border-bottom:2px solid #c4a558;padding:12px 0;font-weight:bold;font-size:16px}header .license{text-align:center;border-bottom:2px solid #c4a558;padding:12px 0}
   h1{text-align:center;margin:15px 0;font-size:20px}table{border-collapse:collapse;width:100%;table-layout:fixed}th,td{border:1px solid #343434;padding:11px 9px;text-align:right;overflow-wrap:anywhere}thead th,.heading{background:#151515;color:#e0bb62;font-weight:bold;-webkit-print-color-adjust:exact;print-color-adjust:exact}tbody tr:nth-child(even){background:#f8f4e9}th:first-child{width:37%}
   .meta{border:1px solid #c7ae72;padding:10px;margin:12px 0;display:flex;justify-content:space-between;gap:15px}
   .sign{display:grid;grid-template-columns:repeat(3,1fr);border:1px solid #444}.sign>div{padding:12px;border-left:1px solid #444;min-height:110px}.sign>div:last-child{border-left:0}.sign p{margin-top:25px;border-bottom:1px dotted #aaa}
   footer{margin-top:15px;border-top:3px solid #b99b53;padding:10px;text-align:center;font-size:10px}
   button{background:#b89449;padding:9px 15px;border:0;margin-top:15px;cursor:pointer}@media print{button{display:none}tr,.sign{break-inside:avoid}}
   body.claim-register-print header{border-top:0;border-bottom:2px solid #a78336;padding-bottom:10px}body.claim-register-print header :is(img,canvas)[data-print-brand="logo"]{width:36mm;height:25mm}body.claim-register-print h1{background:#a78336;color:#fff;padding:10px;margin:12px 0;print-color-adjust:exact;-webkit-print-color-adjust:exact}body.claim-register-print table th,body.claim-register-print table td{border-color:#c5ab72;padding:8px 9px;line-height:1.6}body.claim-register-print thead th,body.claim-register-print .heading{background:#a78336;color:#fff}body.claim-register-print tbody th{background:#f5ead0;color:#624a1c}body.claim-register-print .sign{border-color:#c5ab72}body.claim-register-print thead{display:table-header-group}body.claim-register-print{print-color-adjust:exact;-webkit-print-color-adjust:exact}body.claim-register-print .claim-print-summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border:1px solid #c5ab72;margin:9px 0;break-inside:avoid}body.claim-register-print .claim-print-summary>div{border:1px solid #dfcfaa;padding:6px 8px;background:#fbf6e8}body.claim-register-print .claim-print-summary small,body.claim-register-print .claim-print-summary strong{display:block;line-height:1.5}body.claim-register-print .claim-print-table{font-size:9pt}body.claim-register-print .claim-print-table th,body.claim-register-print .claim-print-table td{padding:5px 4px;line-height:1.4;vertical-align:middle}body.claim-register-print .claim-print-table th:first-child{width:auto}body.claim-register-print .claim-print-table small{display:block;font-size:8pt;color:inherit}body.claim-register-print .claim-print-table .num{text-align:center;font-variant-numeric:tabular-nums}body.claim-register-print .collection-paid{background:#dff1e4!important;color:#185e35}body.claim-register-print .collection-partial{background:#fff1c9!important;color:#805819}body.claim-register-print .collection-proposed{background:#fbf3df!important;color:#79561c}body.claim-register-print .collection-unpaid,body.claim-register-print .claim-due{background:#fce8e8!important;color:#a61b1b}body.claim-register-print .collection-waiting{background:#f7f5f0!important;color:#746c58}body.claim-register-print .claim-print-note{font-size:9pt;color:#685b3d;line-height:1.5}body.claim-register-print h3{font-size:11pt;color:#654c1c;break-after:avoid;margin:12px 0 4px}
   body.claim-register-print[data-company-theme] h1,body.claim-register-print[data-company-theme] thead th,body.claim-register-print[data-company-theme] .heading{background:var(--claim-primary)!important;color:#fff!important}body.claim-register-print[data-company-theme] header{border-bottom-color:var(--claim-primary)}body.claim-register-print[data-company-theme] .brand,body.claim-register-print[data-company-theme] .license,body.claim-register-print[data-company-theme] footer{border-color:var(--claim-primary)}body.claim-register-print[data-company-theme] tbody th,body.claim-register-print[data-company-theme] .claim-print-summary>div{background:var(--claim-soft);color:var(--claim-edge)}body.claim-register-print[data-company-theme] .claim-print-summary,body.claim-register-print[data-company-theme] .claim-print-table th,body.claim-register-print[data-company-theme] .claim-print-table td{border-color:var(--claim-line)}body.claim-register-print[data-company-theme] h3:not(.heading){color:var(--claim-primary)}
   </style></head><body class="${kind==='claims'?'claim-register-print':''}" data-company-theme style="${claimCompanyCss(current.company)}"><header><div class="brand">${esc(brand)}</div>${image}<div class="license">السجل التجاري: ${esc(corporate.commercial_registration||'—')}</div></header>
   <h1>${esc(name)}</h1><div class="meta"><span>العميل: ${esc(current.customer)}</span><span>المشروع: ${esc(current.project_name)}</span><span>رقم العقد: ${esc(current.contract_no)}</span></div>
   ${kind==='claims'?claimPrintContent:'<table><thead><tr><th>البيان / Description</th><th>القيمة / Details</th></tr></thead><tbody>'+(rows.length?rows.map(([label,value])=>'<tr><th>'+esc(label)+'</th><td>'+esc(value)+'</td></tr>').join(''):'<tr><td colspan="2">لا توجد سجلات مدخلة</td></tr>')+'</tbody></table>'}
   <h3 class="heading" style="text-align:center;padding:9px;margin:22px 0 0">الاعتماد والتوقيع / APPROVAL & SIGNATURE</h3>
   <div class="sign"><div><b>الإعداد</b><p>الاسم:</p><p>التوقيع:</p></div><div><b>مدير المشروع</b><p>${esc(current.project_manager)}</p><p>التوقيع:</p></div><div><b>المراجعة المالية / العميل</b><p>الاسم:</p><p>التوقيع:</p></div></div>
   <footer>${esc(brand)} | ${esc(corporate.phone||corporate.mobile||'')} | ${esc(corporate.email||'')} | طباعة ${esc(today())}</footer><button disabled onclick="window.print()">طباعة / حفظ PDF</button></body></html>`;
  const win=window.open('','_blank');if(!win){setError('يرجى السماح بفتح نافذة الطباعة');return;}win.opener=null;win.document.write(html);win.document.close();void prepareBrandedPrintWindow(win,{fit:{landscape:kind==='claims'}});
 };
 const printDoc=(kind,cl)=>{if(!canPrint)return;
  if(kind==='claim'&&cl){setClaimPreview(cl);return;}
  if(kind==='certificate'&&cl?.certificate_data){setCertificate(cl);return;}
  if(!current)return;
  const amount=cl?n(cl.amount_ex_vat):summary(current).ex,vat=cl?n(cl.vat_amount):summary(current).vat,gross=amount+vat;
  const related=cl?data.installments.find(i=>i.id===cl.installment_id):null;
  const itemized=related?data.installment_items.filter(i=>i.installment_id===related.id):[];
  const received=cl?data.receipts.filter(x=>x.claim_id===cl.id):data.receipts.filter(x=>x.contract_id===current.id);
  const receivedTotal=sum(received.map(x=>x.amount_inc_vat));
  const ordered=data.installments.filter(x=>x.contract_id===current.id).sort((a,b)=>n(a.sequence_no)-n(b.sequence_no));
  const previousIds=new Set(related?ordered.filter(x=>n(x.sequence_no)<n(related.sequence_no)).map(x=>x.id):[]);
  const previousClaims=data.claims.filter(x=>x.contract_id===current.id&&previousIds.has(x.installment_id)&&x.status==='issued');
  const previousAmount=sum(previousClaims.map(x=>x.amount_ex_vat));
  const previousVat=sum(previousClaims.map(x=>x.vat_amount));
  const previousGross=previousAmount+previousVat;
  const cumulativeAmount=previousAmount+amount;
  const cumulativeVat=previousVat+vat;
  const cumulativeGross=previousGross+gross;
  const basis=summary(current).ex;
  const previousPercent=basis>0?previousAmount/basis*100:0;
  const currentPercent=basis>0?amount/basis*100:0;
  const cumulativePercent=basis>0?cumulativeAmount/basis*100:0;
  const logosrc=companyLogoPath(current.company,profiles)||'';
  const corporate=profiles.find(x=>x.module==='company_profiles'&&x.company===current.company)?.data||{};
  const officialEnglish=corporate.english_name||(current.company==='مسكن الكيان'?'MASKAN ALKAYAN CONTRACTING CO.':current.company);
  const paidContract=summary(current).paid;
  const issuer=cl?.created_by||user?.email||'—';
  const docDate=cl?.submitted_at||cl?.issued_at?.slice(0,10)||cl?.raised_at||today();
  const documentTitle=kind==='certificate'?'مستخلص أعمال':'مطالبة مالية';
  const documentEn=kind==='certificate'?'Payment Certificate':'Payment Claim';
  const baseLines=itemized.map(x=>({code:x.item_code,desc:x.description+' — '+x.quantity+' '+x.unit+' × '+money(x.unit_price_ex_vat),percent:amount>0?100*n(x.amount_ex_vat)/amount:0,amount:n(x.amount_ex_vat)}));
  const assigned=baseLines.reduce((total,x)=>total+x.amount,0);
  const remainder=Math.max(0,Math.round((amount-assigned)*100)/100);
  const rows=related?(baseLines.length?[...baseLines,...(remainder>0?[{code:'—',desc:'باقي الدفعة — '+related.title,percent:amount>0?100*remainder/amount:0,amount:remainder}]:[])]:[{code:'1',desc:related.title+' — '+(related.description||'حسب جدول الدفعات'),percent:summary(current).ex>0?100*amount/summary(current).ex:0,amount}])
    :[{code:'1',desc:current.contract_type+' — '+current.project_name,percent:100,amount}];
  const html=`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${esc(documentTitle)} - ${esc(current.contract_no)}</title><style>
 @page{size:A4 portrait;margin:11mm}*{box-sizing:border-box}body{font-family:Tahoma,Arial,sans-serif;color:#181818;background:white;font-size:11px;line-height:1.65}header{display:grid;grid-template-columns:minmax(0,1fr) auto 35mm;gap:12px;align-items:center;border-bottom:2px solid #b79b4c;padding:6px 0 10px;direction:rtl}header .brand{text-align:center;border-bottom:2px solid #b79b4c}header .brand strong{display:block;font-size:16px}header .brand small{font:700 10px Arial,sans-serif}header :is(img,canvas)[data-print-brand="logo"]{grid-column:3;grid-row:1;justify-self:end;width:35mm;height:25mm;object-fit:contain}header .brand{grid-column:1;grid-row:1;text-align:right}header .reg{grid-column:2;grid-row:1}header .reg{text-align:center;border-bottom:2px solid #b79b4c;padding:10px 0}.party{display:flex;justify-content:space-between;margin:10px 0;font-weight:700}table{border-collapse:collapse;width:100%;table-layout:fixed;margin:8px 0}th,td{border:1px solid #222;padding:8px;text-align:center;word-break:break-word}th{font-size:10px}thead th,.dark{background:#101010;color:#d8b24d;font-weight:bold;-webkit-print-color-adjust:exact;print-color-adjust:exact}.document-name{background:#fff!important;color:#171717!important;font-size:18px}.document-name span{display:block;font-size:12px;color:#a88533;font-weight:700}.white{background:white!important;color:#222!important}.meta{font-size:10px}.meta th{width:21%}.certificate-summary{width:100%;margin:15px 0}.certificate-summary thead th{background:#101010;color:#d8b24d}.certificate-summary .total{background:#eee5d2;font-weight:800}.summary td:nth-child(1){font-weight:bold}.summary tr:last-child{background:#eee5d2;font-weight:bold}.approval-title{text-align:center;border:1px solid #222;background:#101010;color:#dbb959;padding:7px;font-weight:bold;margin-top:24px;-webkit-print-color-adjust:exact;print-color-adjust:exact}.approvals{display:grid;grid-template-columns:repeat(3,1fr);border:1px solid #222;border-top:0}.approvals>div{border-left:1px solid #222;padding:8px;min-height:120px}.approvals>div:last-child{border-left:0}.approvals b{display:block;border-bottom:1px solid #666;padding-bottom:7px;text-align:center}.approvals p{border-bottom:1px dotted #bbb;margin:14px 0}.footer{margin-top:18px;padding:10px;border:1px solid #aa8c40;border-top:3px solid #a88b3e;text-align:center}.notes{color:#555;font-size:10px}button{background:#b89449;border:0;padding:10px 18px;cursor:pointer}@media print{button{display:none}table tr,.approvals{break-inside:avoid}}
 body[data-company-theme] thead th,body[data-company-theme] .dark,body[data-company-theme] .approval-title{background:var(--claim-primary);color:#fff}body[data-company-theme] .document-name span{color:var(--claim-primary)}body[data-company-theme] .certificate-summary .total,body[data-company-theme] .summary tr:last-child{background:var(--claim-soft);color:var(--claim-edge)}body[data-company-theme] header .brand,body[data-company-theme] header .reg,body[data-company-theme] .footer{border-color:var(--claim-primary)}
 </style></head><body data-company-theme style="${claimCompanyCss(current.company)}">
 <header><div class="brand"><strong>${esc(companyOfficialName(current.company,profiles))}</strong><small>${esc(officialEnglish)}</small></div>${logosrc?'<img data-print-brand="logo" data-brand-source="'+esc(new URL(logosrc,location.origin).href)+'" alt="الشعار">':'<div style="font-weight:bold;text-align:center;color:#a88b3e">'+esc(companyOfficialName(current.company,profiles))+'</div>'}<div class="reg">السجل التجاري: ${esc(corporate.commercial_registration||'—')}</div></header>
 <div class="party"><span>السادة: ${esc(current.customer)} المحترمون</span><span>رقم العقد: ${esc(current.contract_no)} · رقم الدفعة: ${esc(related?.installment_no||'—')}</span></div>
 <table><thead><tr><th>رقم المستند #</th><th>التاريخ Date</th><th>النوع Type</th><th colspan="2" class="document-name">${documentTitle}<span>${documentEn}</span></th><th>القيمة شامل الضريبة</th></tr></thead><tbody><tr><td>${esc(cl?.claim_no||current.contract_no)}</td><td>${esc(dateOnly(docDate))}</td><td>${esc(current.contract_type)}</td><td colspan="2">${esc(current.project_name)}</td><td>${money(gross)} ر.س</td></tr></tbody></table>
 <table><thead><tr><th>اسم العميل Customer</th><th colspan="2">اسم المشروع Project Name</th><th colspan="2">رقم العقد Project / Contract No.</th></tr></thead><tbody><tr><td>${esc(current.customer)}</td><td colspan="2">${esc(current.project_name)}</td><td colspan="2">${esc(current.contract_no)}</td></tr></tbody></table>
 <table class="meta"><tbody><tr><th>مدير المشروع</th><td>${esc(current.project_manager)}</td><th>بداية المشروع</th><td>${esc(dateOnly(current.start_date))}</td><th>نهاية المشروع</th><td>${esc(dateOnly(current.end_date))}</td></tr><tr><th>توقيع العقد</th><td>${esc(dateOnly(current.signed_date))}</td><th>مدة التنفيذ</th><td colspan="3">${esc(durationLabel(current.start_date,current.end_date))}</td></tr><tr><th>تاريخ رفع المطالبة</th><td>${esc(dateOnly(cl?.submitted_at)||'لم تُرفع بعد')}</td><th>تاريخ استلام الدفعة</th><td>${esc(received.map(x=>x.paid_at).join('، ')||'لم يتم')}</td><th>مُصدر المستند</th><td>${esc(issuer)}</td></tr><tr><th>السجل التجاري</th><td>${esc(corporate.commercial_registration||'—')}</td><th>الرقم الضريبي</th><td>${esc(corporate.vat_registration||'—')}</td><th>رقم العميل الضريبي</th><td>${esc(current.customer_vat_no||'—')}</td></tr></tbody></table>
 <table><thead><tr><th>#</th><th>رقم البند Item Code</th><th>وصف البند / Claim Description</th><th>نسبة المطالبة Claim %</th><th>قبل الضريبة</th></tr></thead><tbody>${rows.map((r,i)=>'<tr><td>'+(i+1)+'</td><td>'+esc(r.code)+'</td><td>'+esc(r.desc)+'</td><td>'+r.percent.toFixed(2)+'%</td><td>'+money(r.amount)+'</td></tr>').join('')}</tbody></table>
 <table class="certificate-summary"><thead><tr><th>البيان / Description</th><th>السابق / Previous</th><th>الحالي / Current</th><th>الإجمالي التراكمي / Cumulative</th></tr></thead><tbody>
 <tr><td>نسبة الإنجاز المستخلصة %</td><td>${previousPercent.toFixed(2)}%</td><td>${currentPercent.toFixed(2)}%</td><td>${cumulativePercent.toFixed(2)}%</td></tr>
 <tr><td>قيمة المستخلص قبل الضريبة</td><td>${money(previousAmount)}</td><td>${money(amount)}</td><td>${money(cumulativeAmount)}</td></tr>
 <tr><td>ضريبة القيمة المضافة ${money(n(current.vat_rate)*100)}%</td><td>${money(previousVat)}</td><td>${money(vat)}</td><td>${money(cumulativeVat)}</td></tr>
 <tr class="total"><td>الإجمالي شامل ضريبة القيمة المضافة</td><td>${money(previousGross)}</td><td>${money(gross)}</td><td>${money(cumulativeGross)}</td></tr>
 <tr><td>المدفوع مقابل المطالبة الحالية</td><td>—</td><td>${money(receivedTotal)}</td><td>—</td></tr>
 <tr><td>المتبقي للمطالبة الحالية</td><td>—</td><td>${money(gross-receivedTotal)}</td><td>—</td></tr>
 </tbody></table><div class="notes">السابق يشمل المطالبات الصادرة قبل رقم هذه الدفعة، وليس جميع المطالبات المجدولة أو المدفوعات النقدية.</div>
 <div class="approval-title">الاعتماد والتوقيع / APPROVAL & SIGNATURE</div><div class="approvals"><div><b>الشركة المصدرة للمطالبة المالية</b><p>الشركة: ${esc(companyOfficialName(current.company,profiles))}</p><p>الممثل: ${esc(issuer)}</p><p>التوقيع / الختم: ........................</p></div><div><b>مدير المشروع</b><p>الاسم: ${esc(current.project_manager)}</p><p>التوقيع: ........................</p><p>التاريخ: ........................</p></div><div><b>اعتماد العميل</b><p>الجهة: ${esc(current.customer)}</p><p>اسم المفوض: ........................</p><p>التوقيع / الختم: ........................</p></div></div>
 <div class="footer">
 <strong>يرجى سداد قيمة المطالبة وفق العقد وتحويل المستحق إلى بيانات الحساب الرسمي للشركة:</strong>
 <div style="margin:8px auto;border:1px solid #d5bf8e;padding:9px">
 اسم البنك: ${esc(corporate.bank_name||'غير مسجل في هوية الشركة')} ·
 الآيبان: <b dir="ltr">${esc(corporate.iban||'غير مسجل')}</b> ·
 رقم الحساب: ${esc(corporate.bank_account||'غير مسجل')}
 </div>
 <div>هاتف: ${esc(corporate.phone||corporate.mobile||'—')} · بريد: ${esc(corporate.email||'—')} · العنوان: ${esc(corporate.address||corporate.city||'—')}</div>
 <div class="notes">مستند صادر من نظام مسكن الكيان — ${esc(current.company)} — تاريخ الطباعة ${esc(today())}. هذه المطالبة ليست فاتورة ضريبية إلا إذا أُصدرت وفق المتطلبات النظامية.</div></div><button disabled onclick="window.print()">طباعة / حفظ PDF</button></body></html>`;
  const w=window.open('','_blank');if(!w){setError('اسمح بالنوافذ المنبثقة للطباعة');return;}w.opener=null;w.document.write(html);w.document.close();void prepareBrandedPrintWindow(w,{fit:{}});
 };
 const allProjectClaimRows=tab==='claims'?contracts.map(c=>({c,overview:projectClaimOverview(c,claimScope(c.id),today())})):[];
 const projectClaimRows=allProjectClaimRows.filter(({overview})=>claimFilter==='all'||(claimFilter==='overdue'?overview.siteOverdue>0:claimFilter==='due'?overview.siteDue>0:overview.state===claimFilter));
 const totalSiteDue=roundClaim(allProjectClaimRows.reduce((a,{overview})=>a+overview.siteDue,0)),totalSiteOverdue=roundClaim(allProjectClaimRows.reduce((a,{overview})=>a+overview.siteOverdue,0));
 const scheduledEstimated=roundClaim(allProjectClaimRows.reduce((a,{overview})=>a+overview.estimated,0));
 const totalIssuedClaims=roundClaim(allProjectClaimRows.reduce((a,{overview})=>a+overview.issuedTotal,0));
 const totalOutstandingClaims=roundClaim(allProjectClaimRows.reduce((a,{overview})=>a+overview.outstanding,0));
 const totalContractCollected=roundClaim(allProjectClaimRows.reduce((a,{c})=>a+summary(c).paid,0));
 const issuedClaims=items('claims').filter(cl=>cl.status==='issued');
 const issuedGross=roundClaim(sum(issuedClaims.map(cl=>cl.amount_inc_vat)));
 const issuedRemaining=roundClaim(sum(issuedClaims.map(cl=>claimBalance(cl,items('receipts')))));
 const historicalCollections=claimPayments.filter(i=>{const r=selectedForecast.rows.get(i.id);return (r?.confirmedOpening??0)>0||(r?.directReceipt??0)>0});
 const selectedOverview=current?projectClaimOverview(current,claimScope(current.id),today()):null;
 const confirmedDistributed=selectedOverview?.covered??0;
 const actualReceived=current?summary(current).paid:0;
 const remainingToDistribute=Math.max(0,roundClaim(actualReceived-confirmedDistributed));
 const selectedNewDue=roundClaim((selectedOverview?.issuable??0)+(selectedOverview?.estimated??0));
 const confirmOpeningHere=!mandatoryHold&&canAllocateOpening&&!allocationSettled&&scheduledPayments.length>0&&!scheduledPayments.some(i=>i.pm_approved_at)&&!items('claims').some(cl=>cl.status!=='cancelled')&&n(current?.opening_received)>0;
 const openingValuesValid=confirmOpeningHere&&scheduledPayments.every(i=>valueOf(i)!==''&&Number.isFinite(Number(valueOf(i)))&&n(valueOf(i))>=0&&n(valueOf(i))<=paymentGross(i))&&Math.round(allocationTotal*100)===Math.round(n(current?.opening_received)*100);
 return <section className="client-finance" dir="rtl">
  <style>{contractToolbarCss}</style>
  {siteApprovalDraft&&<div className="cf-site-dialog-backdrop" role="presentation"><section className="cf-site-dialog" role="dialog" aria-modal="true" aria-labelledby="cf-site-dialog-title"><h3 id="cf-site-dialog-title">{siteApprovalDraft.site_due?'تأكيد استحقاق الدفعة من الموقع':'إلغاء اعتماد الاستحقاق الموقعي'}</h3><strong>{siteApprovalDraft.name}</strong><small dir="ltr">{siteApprovalDraft.number}</small>{siteApprovalDraft.site_due?<p className="cf-site-info">أؤكد بعد التحقق من الموقع أن شرط الدفعة تحقق وأنها مستحقة فعليًا بغض النظر عن التحصيل. لا يمكن إلغاء هذا الاعتماد إلا بواسطة مدير عام المشاريع.</p>:<label>سبب الإلغاء<textarea autoFocus required value={siteApprovalDraft.reason} onChange={e=>setSiteApprovalDraft(p=>({...p,reason:e.target.value}))}/></label>}<p className="cf-site-info">لا يغيّر هذا الإجراء أي مبلغ محصل ولا يصدر مطالبة مالية تلقائيًا.</p>{error&&<div className="cf-alert" role="alert">{error}</div>}<div className="cf-site-dialog-actions"><button type="button" className="cf-primary" disabled={busy||(!siteApprovalDraft.site_due&&!siteApprovalDraft.reason.trim())} onClick={saveSiteApproval}>{busy?'جارٍ حفظ الاعتماد…':siteApprovalDraft.site_due?'تأكيد وحفظ الاعتماد':'تأكيد إلغاء الاعتماد'}</button><button type="button" disabled={busy} onClick={()=>{setSiteApprovalDraft(null);setError('')}}>إلغاء</button></div></section></div>}

  {canPrint&&certificate&&<PaymentCertificate claim={certificate} profiles={profiles} onClose={()=>setCertificate(null)}/>} 
  {canPrint&&claimPreview&&current&&<PaymentClaim key={claimPreview.id+'-'+claimPreview.status} claim={claimPreview} contract={current} installment={data.installments.find(i=>i.id===claimPreview.installment_id)} profiles={profiles} claims={items('claims')} projectClaims={data.claims.filter(cl=>data.contracts.some(c=>c.id===cl.contract_id&&(c.id===current.id||(current.project_record_id&&c.project_record_id===current.project_record_id))))} busy={busy} onIssue={canEdit&&!mandatoryHold&&data.installments.find(i=>i.id===claimPreview.installment_id)?.site_due_confirmed_at?()=>confirmIssueClaim(claimPreview):undefined} onSend={canEdit&&claimPreview.status==='issued'?(address)=>prepareClientEmail(claimPreview,address):undefined} onConfirmEmail={canEdit&&claimPreview.status==='issued'?(address)=>recordClaimDelivery(claimPreview,'email_confirmed',address):undefined} onConfirmPrint={['ready','issued'].includes(claimPreview.status)?()=>recordClaimDelivery(claimPreview,'printed'):undefined} onClose={()=>setClaimPreview(null)}/>} 
  <div className="cf-compact-topbar">
   <nav className="cf-workspace-nav cf-compact-nav" aria-label="نوافذ إدارة العقود والمطالبات">
    <button type="button" aria-expanded={workspaceOpen&&tab!=='claims'} aria-controls="cf-contract-workspace" onClick={openContractDesk}><strong>إدارة العقود والاستحقاقات</strong></button>
    <button type="button" aria-expanded={workspaceOpen&&tab==='claims'} aria-controls="cf-claim-workspace" onClick={openClaimDesk}><strong>المطالبات المالية واستحقاقات العملاء</strong></button>
   </nav>
   {workspaceOpen&&<button type="button" className="cf-compact-close" onClick={()=>setWorkspaceOpen(false)}>إغلاق النافذة</button>}
  </div>
  {error&&<div className="cf-alert">{error}<button onClick={()=>setError('')}>إغلاق</button></div>}{notice&&<div className="cf-ok">{notice}</div>}
  {workspaceOpen&&<section className="cf-workspace-panel" id={tab==='claims'?'cf-claim-workspace':'cf-contract-workspace'} aria-label={tab==='claims'?'المطالبات المالية والاستحقاقات':'إدارة العقود والاستحقاقات'}>
  {tab!=='claims'?<>
   <div className="cf-contract-quickbar">
    <div className="cf-brief cf-summary-compact"><div><small>متبقي العقود</small><strong>{loading?'جارٍ التحميل':money(totalReceivable)+' ر.س'}</strong></div><div><small>المستحق حسب الإنجاز</small><strong>{loading?'—':money(totalEarnedDue)+' ر.س'}</strong>{missingProgress>0&&<small title="عقود بلا نسبة إنجاز (غير محتسبة)">({missingProgress} دون نسبة)</small>}</div></div>
    <div className="cf-actions cf-quick-actions">
     {canEdit&&!showArchived&&<button className="cf-primary" onClick={()=>{setInitialContractFile(null);setContract({...blank,company:company||userCompanies?.[0]||''});setNewOpen(true)}}>+ عقد عميل</button>}
     <details className="cf-gold-menu"><summary>أدوات العقود</summary><div className="cf-gold-menu-content"><button type="button" onClick={downloadTemplate}>تنزيل قالب Excel</button>{canEdit&&!showArchived&&<button type="button" onClick={()=>setImportOpen(true)}>Load Excel — استيراد العقود</button>}</div></details>
    </div>
   </div>
  <ContractImportReview executingCompanies={userCompanies} rows={importedRows} loading={importedLoading} error={importedError} ledgerLoading={loading} ledgerError={ledgerLoadError} onReload={reloadImported} onRefresh={()=>Promise.all([reloadImported(),reload()])} onLedgerReload={reload} company={company} profiles={profiles} user={user} contracts={canonicalContracts} documents={data.documents} receipts={data.receipts} claims={data.claims} summary={summary} ledgerActions={ledgerContractActions} onEditLedger={openEditContract} onEditCost={openProjectCost} ledgerEditable={canEdit} ledgerBusy={busy||loading} canExport={canExport} canPrint={canPrint} onPrintProject={printProjectRegister} onApproved={reload} onOpenContract={id=>{setShowArchived(false);setSearch('');setStatusFilter('');setSelected(id);setTab('installments');requestAnimationFrame(()=>document.querySelector('.cf-layout .cf-detail')?.scrollIntoView({block:'start',behavior:'smooth'}))}}/>
  <small className="cf-compact-footnote">الإجماليات للمعتمد ماليًا فقط؛ مبالغ المراجعة استرشادية.</small>
  </>:<>
   <div className="cf-brief cf-claims-summary" aria-label="إجماليات العقود المطابقة (شاملة الضريبة)"><div><small>إجمالي المطالبات الصادرة</small><strong>{loading?'—':money(totalIssuedClaims)+' ر.س'}</strong></div><div><small>المحصل من العقود</small><strong>{loading?'—':money(totalContractCollected)+' ر.س'}</strong></div><div><small>متبقي تحصيل المطالبات</small><strong style={{color:totalOutstandingClaims>0?'#a61b1b':undefined}}>{loading?'—':money(totalOutstandingClaims)+' ر.س'}</strong></div><div><small>المستحق الفعلي من الموقع</small><strong style={{color:totalSiteDue>0?'#a61b1b':undefined}}>{loading?'—':money(totalSiteDue)+' ر.س'}</strong><small style={{color:totalSiteOverdue>0?'#a61b1b':undefined,fontWeight:totalSiteOverdue>0?700:undefined}}>متأخر السداد: {money(totalSiteOverdue)} ر.س</small>{scheduledEstimated>0&&<small>تقديري غير معتمد: {money(scheduledEstimated)}</small>}</div></div>
   <div className="cf-controls cf-contract-toolbar cf-claims-toolbar" role="search" aria-label="البحث في مطالبات المشاريع"><input className="cf-contract-query" type="search" aria-label="البحث عن مشروع أو عقد" placeholder="اسم العميل أو المشروع أو رقم العقد" value={search} onChange={e=>setSearch(e.target.value)} autoComplete="off"/><label className="cf-claims-filter-label">حالة الاستحقاق <select aria-label="حالة الاستحقاق" value={claimFilter} onChange={e=>setClaimFilter(e.target.value)}><option value="all">الجميع</option><option value="due">مستحقة فعليًا</option><option value="overdue">متأخرة السداد</option><option value="paid">مغطاة بالتحصيل</option><option value="hold">موقوفة / تسوية</option><option value="issued">صادرة بانتظار التحصيل</option><option value="waiting">غير مستحقة</option><option value="missing">دون جدول دفعات</option></select></label><button type="button" onClick={()=>setSearch('')} disabled={!search}>مسح البحث</button><button type="button" onClick={reload} disabled={loading}>تحديث المستحقات</button><strong className="cf-contract-match" role="status">{projectClaimRows.length} مشروع / عقد مطابق</strong></div>
   {loading&&<p>جارٍ تحميل بيانات المطالبات…</p>}
  </>}
   <div className={'cf-layout '+(tab==='claims'?'cf-claims-layout':'')} style={tab==='claims'?undefined:{gridTemplateColumns:'minmax(0,1fr)'}}>{tab==='claims'?<section className="cf-claims-projects" aria-label="مشاريع المطالبات المالية">
 <div className="cf-head"><div><h3>المشاريع والمطالبات المالية</h3><small>اختر نافذة مطالبات المشروع لعرض الدفعات والمستخلصات أسفل الجدول. جميع المبالغ شاملة الضريبة.</small></div></div>
 {contractReceipt&&receiptContract&&canEdit&&<form id="cf-new-collection" className="cf-form cf-inline-receipt cf-contract-new-collection" onSubmit={saveContractReceipt}>
  <h4 className="cf-full">تسجيل تحصيل جديد · {receiptContract.project_name} · {receiptContract.contract_no}</h4>
  <div className="cf-full cf-brief"><div><small>إجمالي الواصل الآن</small><strong>{money(summary(receiptContract).paid)} ر.س</strong></div><div><small>متبقي العقد</small><strong>{money(summary(receiptContract).remaining)} ر.س</strong></div><div><small>الواصل بعد التسجيل</small><strong>{money(summary(receiptContract).paid+n(contractReceipt.amount_inc_vat))} ر.س</strong></div></div>
  <label>مبلغ التحصيل شامل الضريبة<input type="number" required min=".01" max={Math.max(0,roundClaim(summary(receiptContract).remaining))} step=".01" value={contractReceipt.amount_inc_vat} onChange={e=>setContractReceipt(p=>({...p,amount_inc_vat:e.target.value}))}/></label>
  <label>تاريخ الاستلام<input type="date" required max={today()} min={n(receiptContract.opening_received)>0&&receiptContract.opening_received_date?new Date(Date.parse(dateOnly(receiptContract.opening_received_date))+86400000).toISOString().slice(0,10):undefined} value={contractReceipt.paid_at} onChange={e=>setContractReceipt(p=>({...p,paid_at:e.target.value}))}/></label>
  <label>طريقة الاستلام<select value={contractReceipt.method} onChange={e=>setContractReceipt(p=>({...p,method:e.target.value}))}><option>تحويل بنكي</option><option>نقدًا</option><option>شيك</option></select></label>
  <label>مرجع التحويل / سند القبض<input required maxLength={200} value={contractReceipt.reference} onChange={e=>setContractReceipt(p=>({...p,reference:e.target.value}))}/></label>
  {receiptPlan.error&&<div className="cf-full cf-alert" role="alert">{receiptPlan.error}</div>}
  {!!receiptPlan.legs.length&&<div className="cf-full cf-table"><table><thead><tr><th>المطالبة / الدفعة</th><th>نوع التوزيع</th><th>المبلغ المخصص</th></tr></thead><tbody>{receiptPlan.legs.map((l,i)=><tr key={i}><td>{l.label}</td><td>{l.claim_id?'سداد مطالبة صادرة':'تحصيل على دفعة العقد'}</td><td>{money(l.amount_inc_vat)} ر.س</td></tr>)}</tbody></table></div>}
  <button type="submit" className="cf-primary" disabled={busy||!receiptPlan.legs.length||!!receiptPlan.error||!contractReceipt.reference.trim()}>تأكيد تسجيل وتوزيع التحصيل</button><button type="button" disabled={busy} onClick={()=>setContractReceipt(null)}>إلغاء</button>
 </form>}
 <div className="cf-table"><table><thead><tr><th>المشروع / العقد</th><th>التحصيل الجديد (ر.س)</th><th>المحصل الموزع (ر.س)</th><th>نافذة المطالبات</th><th>حالة الاستحقاق / المطالبات</th><th>المستحق الفعلي / المتأخر (ر.س)</th><th>صادرة غير محصلة (ر.س)</th><th>المتبقي من العقد (ر.س)</th></tr></thead><tbody>{projectClaimRows.map(({c,overview})=>{const b=summary(c),cash=collectionDisplay({gross:b.all,confirmedCovered:overview.covered,covered:overview.covered+overview.tentative},overview.issuable+overview.estimated+overview.outstanding);return <tr key={c.id} data-selected={selected===c.id}><td style={{borderInlineStart:'4px solid '+claimCompanyTheme(c.company).primary}}><strong style={{color:claimCompanyTheme(c.company).primary}}>{c.project_name}</strong><small>{c.company} · {c.customer} · {c.contract_no}</small></td><td className="cf-claim-amount cf-project-new-collection"><strong dir="ltr">{money(b.newPaid)}</strong>{canEdit&&<button type="button" className="cf-receipt-button" disabled={busy||claimHold(c)||!['active','completed'].includes(c.contract_status)||b.remaining<=0} title={claimHold(c)?'موقوف للمراجعة':b.remaining<=0?'العقد مغطى بالتحصيل':'تسجيل مبلغ جديد وتوزيعه'} onClick={()=>openContractReceipt(c)}>+ تسجيل تحصيل</button>}</td><td className="cf-claim-amount cf-collection-cell" data-collection-state={cash.state}><div className="cf-collection-stack"><strong dir="ltr">{money(cash.amount)}</strong><b className="cf-cash-ratio" dir="ltr">{formatCollectionRatio(cash.amount,b.all)}</b><small>{collectionLabels[cash.state]}</small></div>{overview.tentative>0&&<small style={{color:'#79561c'}}>بانتظار تثبيت {money(overview.tentative)}</small>}{overview.unallocated>0&&<small style={{color:'#a61b1b'}}>رصيد زائد {money(overview.unallocated)}</small>}</td><td className="cf-project-claims-window"><button type="button" className={selected===c.id?'cf-primary':''} aria-pressed={selected===c.id} onClick={()=>{setSelected(c.id);setTab('claims');setAiContractFile(null);requestAnimationFrame(()=>document.querySelector('.cf-claims-layout .cf-detail')?.scrollIntoView({block:'start',behavior:'smooth'}))}}>{selected===c.id?'عرض التفاصيل':'فتح المطالبات'}</button><small>{overview.payments} دفعة · {overview.claimCount} مطالبة</small></td><td><span className="cf-claim-pill" data-state={overview.siteDue>0?'due':overview.state}>{overview.label}</span>{overview.siteApprovedCount>0&&<small>{overview.siteApprovedCount} دفعة معتمدة موقعيًا</small>}{overview.held&&overview.state!=='hold'&&<small style={{color:'#a61b1b'}}>بعض الدفعات تحتاج تسوية</small>}{overview.dueCount>0&&<small>{overview.dueCount} بانتظار اعتماد المدير</small>}{overview.estimatedCount>0&&<small>{overview.estimatedCount} دفعة محسوبة — بانتظار تحقق الشروط</small>}{overview.readyCount>0&&<small>{overview.readyCount} {overview.state==='hold'?'موقوفة':'جاهزة للإصدار'}</small>}</td><td className={'cf-claim-amount '+(overview.siteDue>0?'cf-payment-due':'')}>{money(overview.siteDue)}{overview.siteOverdue>0&&<small>متأخر {money(overview.siteOverdue)} · {overview.siteOverdueCount} دفعة</small>}{overview.estimated>0&&<small>تقديري (غير معتمد) {money(overview.estimated)}</small>}{overview.state==='hold'&&<small>مراجعة قبل الإصدار</small>}</td><td className={'cf-claim-amount '+(overview.outstanding>0?'cf-payment-due':'')}>{money(overview.outstanding)}</td><td className="cf-claim-amount" style={{color:b.remaining<-.005?'#a61b1b':undefined}}>{money(b.remaining)}{b.remaining<-.005&&<small>زيادة تحصيل — للمراجعة</small>}</td></tr>})}{!projectClaimRows.length&&<tr><td colSpan={8}>لا توجد مشاريع مطابقة للفلاتر الحالية.</td></tr>}</tbody></table></div>
 </section>:null}
  <div className="cf-detail">{current?<>{tab==='claims'?<div className="cf-claim-intro"><h3>{current.project_name}</h3><div className="cf-actions">{canEdit&&<button type="button" onClick={()=>openEditContract(current)}>مراجعة وتعديل العقد</button>}{canPrint&&<button type="button" onClick={()=>printFinanceRegister('contract')}>طباعة بيانات العقد</button>}<button type="button" onClick={()=>setTab('installments')}>جدول العقد والمرفقات</button><button type="button" onClick={()=>setTab('receipts')}>الدفعات المستلمة</button></div></div>:<div className="cf-head"><div><h3>{current.project_name}</h3><p>{current.customer} | <strong>رقم العقد: {current.contract_no}</strong> | {current.contract_type}</p><p>مدير المشروع: <b>{current.project_manager}</b>{tab!=='claims'&&<> · تاريخ التوقيع {dateOnly(current.signed_date)} · من {dateOnly(current.start_date)} إلى {dateOnly(current.end_date)} · <b>مدة التنفيذ: {durationLabel(current.start_date,current.end_date)}</b></>}</p>{tab!=='claims'&&<><p>الموقع: {current.site_location||'غير محدد'} · هاتف العميل: {current.customer_phone||'—'}</p><p>بريد العميل: {current.customer_email||'—'} · الرقم الضريبي: {current.customer_vat_no||'—'}</p></>}</div><div className="cf-actions">{canEdit&&<button onClick={()=>openEditContract(current)}>مراجعة وتعديل العقد</button>}{tab!=='claims'&&canArchive&&(current.contract_status==='archived'?<button onClick={()=>restoreContract(current)}>استعادة العقد</button>:<button onClick={()=>archiveContract(current)} disabled={busy} style={{color:'#9d341c',borderColor:'#a94a35'}}>حذف العقد</button>)}<button onClick={()=>printFinanceRegister('contract')}>طباعة بيانات العقد</button>{tab!=='claims'&&canEdit&&<button onClick={()=>{setDocumentLink({document_type:'contract',adjustment_id:'',claim_id:'',receipt_id:''});setTab('documents')}}>إرفاق العقد</button>}</div></div>}
  {laterReviewNote(current.notes)&&(tab==='claims'?<details className="cf-claim-review-note" open={mandatoryHold||undefined}><summary>{mandatoryHold?'مراجعة إلزامية قبل المطالبة':'ملاحظة مراجعة العقد'}</summary><p>{laterReviewNote(current.notes)}</p></details>:<div role="note" style={{padding:'10px 12px',margin:'8px 0',border:'1px solid #e2a6a6',background:'#fff1f1',borderRadius:6,color:'#a61b1b',fontWeight:700,whiteSpace:'normal',overflowWrap:'anywhere'}}>{laterReviewNote(current.notes)}</div>)}
  {summary(current).remaining<-.005&&<div role="status" style={{padding:'10px 12px',margin:'8px 0',border:'1px solid #e2a6a6',background:'#fff1f1',borderRadius:6,...{color:'#a61b1b',fontWeight:700}}}>مراجعة مالية لاحقة: التحصيل يتجاوز إجمالي العقد بمبلغ {money(-summary(current).remaining)} ر.س. قد يكون الفرق أعمالًا إضافية أو ملحقًا. لا يُعد الفرق زيادة معتمدة في قيمة العقد؛ تحقق من المستندات مع المالية.</div>}
  {canEdit&&eligible&&!matchingProject(current.company,current.project_name,current.project_record_id)?.manager_email&&<div className="cf-preview">تحقق من مطابقة اسم المشروع لسجل المشاريع وربطه بحساب مدير واحد، لتمكين اعتماد الدفعات.</div>}
  {tab!=='claims'&&<div className="cf-readiness" aria-label="فحص جاهزية العقد"><div className="cf-readiness-title"><b>فحص جاهزية العقد للتشغيل</b><small>النواقص والمهام الحالية</small></div><div className="cf-readiness-grid">{readiness(current).map(entry=><div key={entry.key} className={'cf-readiness-item '+(entry.ok?'ok':'needs-action')}><span>{entry.ok?'✓':'!'}</span><strong>{entry.label}</strong><small>{entry.details}</small>{entry.key==='email'?canEdit&&<button type="button" onClick={()=>openEditContract(current)}>تحديث البيانات</button>:<button type="button" onClick={()=>setTab(entry.tab)}>فتح السجل</button>}</div>)}</div></div>}
  {tab==='claims'?<div className="cf-claim-overview" aria-label="بيانات العقد والتحصيل والاستحقاق">
   <section className="cf-claim-info-column"><h4>بيانات العقد</h4><dl>
    <div><dt>رقم العقد</dt><dd dir="ltr">{current.contract_no||'—'}</dd></div>
    <div><dt>العميل</dt><dd>{current.customer||'—'}</dd></div>
    <div><dt>الشركة</dt><dd>{current.company||'—'}</dd></div>
    <div><dt>تصنيف العقد</dt><dd>{current.contract_type||'—'}</dd></div>
    <div><dt>مدير المشروع</dt><dd>{current.project_manager||'—'}</dd></div>
   </dl></section>
   <section className="cf-claim-info-column"><h4>الملخص المالي · ر.س شامل الضريبة</h4><dl>
    <div><dt>قيمة العقد</dt><dd dir="ltr">{money(summary(current).all)}</dd></div>
    <div><dt>المحصل حتى الآن</dt><dd dir="ltr">{money(actualReceived)}</dd></div>
    <div><dt>المتبقي من العقد</dt><dd dir="ltr" className={summary(current).remaining<0?'cf-claim-debt':''}>{money(summary(current).remaining)}</dd></div>
    <div><dt>المطالبات الصادرة</dt><dd dir="ltr">{money(issuedGross)}</dd></div>
    <div><dt>متبقي تحصيل الصادر</dt><dd dir="ltr" className={issuedRemaining>0?'cf-claim-debt':''}>{money(issuedRemaining)}</dd></div>
   </dl></section>
   <section className="cf-claim-info-column"><h4>توزيع التحصيل والاستحقاق</h4><dl>
    <div><dt>نسبة الإنجاز</dt><dd>{current.project_progress_percent==null?'غير محددة':n(current.project_progress_percent).toFixed(2)+'%'}</dd></div>
    <div><dt>المحصل الموزع المثبت</dt><dd dir="ltr">{money(confirmedDistributed)}</dd></div>
    <div><dt>محصل غير موزع / غير مثبت</dt><dd dir="ltr" className={remainingToDistribute>0?'cf-collection-warning':''}>{money(remainingToDistribute)}</dd></div>
    <div><dt>المستحق الفعلي من الموقع</dt><dd dir="ltr" className={selectedOverview?.siteDue>0?'cf-claim-debt':''}>{money(selectedOverview?.siteDue)}</dd></div><div><dt>متأخر السداد</dt><dd dir="ltr" className={selectedOverview?.siteOverdue>0?'cf-claim-debt':''}>{money(selectedOverview?.siteOverdue)}</dd></div>
    <div><dt>حالة التوزيع</dt><dd><span className="cf-claim-pill" data-state={mandatoryHold||blockedDue?'hold':remainingToDistribute>0?'allocation_pending':'waiting'}>{mandatoryHold?'موقوف للمراجعة':blockedDue?'يلزم تسوية':remainingToDistribute>0?'بانتظار تثبيت':'تمت المطابقة'}</span></dd></div>
   </dl></section>
  </div>:<div className="cf-stat-grid">{[['قيمة العقد قبل الضريبة',summary(current).ex],['ضريبة القيمة المضافة',summary(current).vat],['العقد شامل الضريبة',summary(current).all],['الرصيد الافتتاحي',summary(current).opening],['الدفعات الجديدة',summary(current).newPaid],['المدفوع من العملاء',summary(current).paid],['المتبقي شامل الضريبة',summary(current).remaining],['نسبة حجز الضمان',n(current.retention_percent)]].map(([label,value])=><div key={label}><small>{label}</small><strong>{money(value)}</strong><small>ريال سعودي</small></div>)}</div>}
  {canProgress&&current.contract_status!=='archived'&&<form className="cf-form cf-project-progress-editor" aria-label="تعديل نسبة الإنجاز الفعلية" onSubmit={e=>{e.preventDefault();execute({action:'update_project_progress',contract_id:current.id,project_progress_percent:new FormData(e.currentTarget).get('progress')},'تم حفظ نسبة الإنجاز وتحديث استحقاق الدفعات')}} key={current.id+'-'+current.project_progress_percent}><label>نسبة الإنجاز الفعلية %<input name="progress" required type="number" min="0" max="100" step=".01" defaultValue={current.project_progress_percent??''}/></label><button className="cf-primary" disabled={busy||loading}>حفظ نسبة الإنجاز</button><small>تتحدث مبالغ الاستحقاق والألوان تلقائيًا بعد الحفظ، دون تغيير نسب الدفعات أو التحصيلات المثبتة.</small></form>}
  {tab!=='claims'&&<div className="cf-tabs">{[['installments','بنود الدفعات'],['claims','فتح نافذة المطالبات المالية'],['receipts','الدفعات المستلمة'],['adjustments','الأعمال الإضافية والخصومات'],['documents','العقد والمرفقات']].map(([k,t])=><button key={k} className={tab===k?'on':''} onClick={()=>setTab(k)}>{t}</button>)}</div>}
  {tab==='installments'&&<>
  {n(current.opening_received)>0&&scheduledPayments.length>0&&<div className="cf-preview"><strong>توزيع الرصيد الافتتاحي ({money(current.opening_received)} ر.س حتى {dateOnly(current.opening_received_date)})</strong><p>يُوزَّع المحصل تلقائيًا حسب ترتيب الدفعات ويتحدث مع قيمة العقد والرصيد. راجع التوزيع وأكده قبل إصدار مطالبة؛ لا يُنشأ سند تحصيل جديد.</p>{!mandatoryHold&&!allocationSettled&&canAllocateOpening&&!scheduledPayments.some(i=>i.pm_approved_at)&&<><button type="button" onClick={proposeAllocation} disabled={busy}>اقتراح توزيع حسب ترتيب الدفعات</button><span> · الموزع {money(allocationTotal)} · المتبقي {money(n(current.opening_received)-allocationTotal)}</span><button type="button" className="cf-primary" disabled={busy||scheduledPayments.some(i=>valueOf(i)===''||n(valueOf(i))<0||n(valueOf(i))>paymentGross(i))||Math.round(allocationTotal*100)!==Math.round(n(current.opening_received)*100)} onClick={saveAllocation}>تأكيد وحفظ توزيع الرصيد السابق</button></>}{allocationSettled&&<strong> · تم تثبيت التوزيع ضمن قيمة الدفعات</strong>}{excessOpening>0&&<strong className="cf-collection-warning"> · رصيد زائد {money(excessOpening)} ر.س — للمراجعة دون تكرار أو مطالبة جديدة</strong>}</div>}
  <p className="cf-preview">عدد الدفعات المسجلة: <b>{items('installments').length} / 30</b> · النسب المثبتة: <b>{sum(scheduledPayments.map(i=>i.payment_percent)).toFixed(2)}%</b>. النسب ثابتة من العقد؛ تتغير قيمها عند تعديل قيمة العقد قبل اعتماد المستحقات. الأحمر: مستحق محسوب. الأخضر: مغطى بالتحصيل.</p>
  
  <p>جدول الاستحقاقات — المتبقي لتوزيع الدفعات قبل الضريبة: <b>{money(summary(current).unscheduled)} ر.س</b> <button type="button" onClick={()=>printFinanceRegister('installments')}>طباعة جدول الدفعات</button></p><div className="cf-table"><table><thead><tr><th>رقم الدفعة</th><th>اعتماد الدفعة المستحقة</th><th>بيان الدفعة</th><th>تاريخ الاستحقاق</th><th>نسبة الدفعة من العقد</th><th>نسبة المتبقي بعد التوزيع %</th><th>قبل الضريبة</th><th>شامل الضريبة</th><th>المحصل سابقًا</th><th>صافي المستحق</th><th>توزيع البنود</th><th>الطباعة</th></tr></thead><tbody>{items('installments').sort((a,b)=>n(a.sequence_no)-n(b.sequence_no)).map(x=><tr key={x.id}><td><b>{x.installment_no||'—'}</b></td>
 <td className="cf-due-review">{dueCell(x)}</td><td><strong>{x.title}</strong><small className="cf-source">{x.description}</small>
 {x.source_document_id&&<details className="cf-source"><summary>مرجع بند العقد</summary><small>{x.source_excerpt}</small><ContractAttachmentActions document={data.documents.find(d=>d.id===x.source_document_id)||{id:x.source_document_id,name:'مرجع بند العقد'}} onError={setError}/></details>}{data.installment_items.filter(i=>i.installment_id===x.id).map(i=><small key={i.id}>• {i.item_code}: {i.description} · {i.quantity} {i.unit} × {money(i.unit_price_ex_vat)} = {money(i.amount_ex_vat)} ر.س</small>)}</td><td>{dateOnly(x.due_date)||'بتحقق المرحلة'}</td><td>{x.payment_percent==null?'—':n(x.payment_percent).toFixed(2)+'%'}{selectedForecast.rows.get(x.id)?.threshold!=null&&<small>تراكمي {Number(selectedForecast.rows.get(x.id).threshold.toFixed(2))}%</small>}</td><td>{progressEditor(x)}</td><td>{money(x.amount_ex_vat)}</td><td>{money(paymentGross(x))}</td><td className={claimEligibility(x).state==='paid'?'cf-payment-covered':''}>{!mandatoryHold&&!allocationSettled&&canAllocateOpening&&n(current.opening_received)>0?<input aria-label={'المحصل سابقًا '+x.installment_no} type="number" min="0" max={paymentGross(x)} step=".01" value={valueOf(x)} onChange={e=>setAllocation(v=>({...v,[x.id]:e.target.value}))} style={{width:120}}/>:money(forecastCredit(x))}{forecastCredit(x)>0&&!allocationReady&&<small>توزيع تقديري</small>}</td><td className={forecastColor(x)}>{dueAmount(x)}<small>{claimEligibility(x).label}</small></td><td>{money(n(x.amount_ex_vat)-sum(data.installment_items.filter(i=>i.installment_id===x.id).map(i=>i.amount_ex_vat)))} ر.س غير موزعة</td><td><button type="button" onClick={()=>printFinanceRegister('installments',x)}>طباعة الدفعة</button>{items('claims').some(cl=>cl.installment_id===x.id)&&<button type="button" onClick={()=>setTab('claims')}>المطالبة والمستخلص</button>}</td></tr>)}</tbody></table></div>
    {canEdit&&eligible&&summary(current).unscheduled>.005&&<div className="cf-ai-import cf-ai-compact" id="finance-ai-contract-upload">
 <div className="cf-ai-compact-heading"><strong>استخراج الدفعات من العقد بالذكاء الاصطناعي</strong><span>حد أقصى 30 دفعة · مراجعة قبل الحفظ</span></div>
 <div className="cf-ai-compact-controls">
  <select aria-label="العقد المرفق" value={aiDocumentId} onChange={e=>{setAiDocumentId(e.target.value);setAiContractFile(null)}}><option value="">اختر عقدًا محفوظًا</option>{sources.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select>
  <label className="cf-ai-file">أو رفع عقد<input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={e=>{setAiContractFile(e.target.files?.[0]||null);setAiDocumentId('')}}/></label>
  <button type="button" className="cf-primary" disabled={aiBusy||busy||(!aiDocumentId&&!aiContractFile)} onClick={extractFromContract}>{aiBusy?'جارٍ الاستخراج…':aiContractFile?'حفظ المرفق وتحليله':aiPreview?'إعادة تحليل المرفق':'استخراج الدفعات AI'}</button>
 </div>
 <p role="status" className={aiStatus.ready===false?'cf-ai-unavailable':'cf-ai-compact-status'}>{aiStatus.ready===false?'الاتصال غير مفعّل: ':''}{aiStatus.message}</p>
 {sources.length>0&&<div className="cf-ai-queue">{sources.map((d,i)=><button type="button" key={d.id} aria-pressed={aiDocumentId===d.id} onClick={()=>{setAiContractFile(null);setAiDocumentId(d.id)}}>{i+1} · {d.name} · {analysisErrors[d.id]?'تعذر التحليل':proposals[d.id]?proposals[d.id].installments.length+' دفعات':'بانتظار التحليل'}</button>)}</div>}
 {analysisErrors[aiDocumentId]&&<div role="alert" className="cf-alert">المرفق محفوظ. {analysisErrors[aiDocumentId]}</div>}
 {aiPreview&&aiPreview.contract_id===selected&&<div className="cf-ai-review cf-ai-review-compact">
  <div className="cf-ai-compact-heading"><strong>مراجعة الدفعات المستخرجة من 1 إلى 30</strong><span>تم استخراج {aiPreview.installments.length} دفعة · {Math.max(0,30-aiPreview.installments.length)} خانات غير مستخدمة</span></div>
  <p>{aiPreview.document_summary}</p>
  {!aiPreview.installments.length&&<p>لم توجد دفعات منصوص عليها بوضوح. راجع المرفق أو استخدم الإدخال اليدوي.</p>}
  {aiPreview.warnings?.length>0&&<div className="cf-alert">{aiPreview.warnings.map((w,i)=><p key={i}>{w}</p>)}</div>}
  <div className="cf-table"><table className="cf-ai-payment-table"><thead><tr><th>رقم البند</th><th>اسم الدفعة</th><th>النسبة %</th><th>قبل الضريبة</th><th>الاستحقاق</th><th>التفاصيل</th></tr></thead><tbody>{Array.from({length:Math.max(10,aiPreview.installments.length)},(_,i)=>{const p=aiPreview.installments[i];return <tr key={i}><td><b>{i+1}</b></td>{p?<><td><input aria-label={'اسم الدفعة '+(i+1)} value={p.title} onChange={e=>updateAISchedule(i,'title',e.target.value)}/></td><td><input aria-label={'نسبة الدفعة '+(i+1)} type="number" min="0" max="100" step=".01" value={p.payment_percent??''} onChange={e=>updateAISchedule(i,'payment_percent',e.target.value)}/></td><td><input aria-label={'قيمة الدفعة '+(i+1)} type="number" min=".01" step=".01" readOnly={p.payment_percent!==''&&p.payment_percent!=null&&(p.source_amount_ex_vat==null||p.source_amount_ex_vat==='')} value={p.amount_ex_vat} onChange={e=>updateAISchedule(i,'amount_ex_vat',e.target.value)}/></td><td>
 <label className="cf-stage"><input type="checkbox" checked={!!p.milestone} onChange={e=>{updateAISchedule(i,'milestone',e.target.checked);if(e.target.checked)updateAISchedule(i,'due_date','')}}/> عند إنجاز مرحلة</label>
 {!p.milestone&&<input aria-label={'استحقاق الدفعة '+(i+1)} type="date" value={p.due_date||''} onChange={e=>updateAISchedule(i,'due_date',e.target.value)}/>}</td>
 <td><textarea rows={2} aria-label={'وصف الاستحقاق '+(i+1)} value={p.description||''} onChange={e=>updateAISchedule(i,'description',e.target.value)} placeholder="شرط الاستحقاق"/>{p.source&&<small className="cf-source">المصدر: {p.source}</small>}{p.source_amount_ex_vat!==''&&p.source_amount_ex_vat!=null&&<small className="cf-source">المبلغ الوارد: {money(p.source_amount_ex_vat)} · المحسوب: {money(Math.round(summary(current).ex*n(p.payment_percent))/100)}</small>}{canPrint&&<button type="button" disabled={n(p.amount_ex_vat)<=0} onClick={()=>previewInstallment(p,i+1,true)}>معاينة المطالبة</button>}
 <details><summary>{p.items.length} بنود</summary>{p.items.map((it,j)=><div className="cf-ai-mini-item" key={j}><input aria-label="رمز البند" value={it.item_code} onChange={e=>updateAIItem(i,j,'item_code',e.target.value)}/><input aria-label="وصف البند" value={it.description} onChange={e=>updateAIItem(i,j,'description',e.target.value)}/><input aria-label="الكمية" type="number" min=".001" step=".001" value={it.quantity} onChange={e=>updateAIItem(i,j,'quantity',e.target.value)}/><input aria-label="الوحدة" value={it.unit} onChange={e=>updateAIItem(i,j,'unit',e.target.value)}/><input aria-label="سعر الوحدة" type="number" min="0" step=".01" value={it.unit_price_ex_vat} onChange={e=>updateAIItem(i,j,'unit_price_ex_vat',e.target.value)}/></div>)}</details></td></>:<td colSpan={5} className="cf-ai-empty-slot">— لم تُستخرج دفعة لهذا الرقم —</td>}</tr>})}</tbody></table></div>
  <div className="cf-ai-save-panel"><span>مجموع النسب <b>{sum(aiPreview.installments.map(p=>p.payment_percent)).toFixed(2)}%</b> · المجموع قبل الضريبة: <b>{money(aiPreview.installments.reduce((total,p)=>total+n(p.amount_ex_vat),0))} ر.س</b></span><button type="button" className="cf-primary" disabled={busy||aiBusy||validateAISchedule(aiPreview.installments,{remaining:summary(current).unscheduled,basis:summary(current).ex}).length>0||items('installments').length+aiPreview.installments.length>30} onClick={approveAISchedule}>تأكيد وحفظ بنود الدفعات المعتمدة</button><button type="button" onClick={()=>setAiPreview(null)}>إغلاق المسودة</button></div>
  {validateAISchedule(aiPreview.installments,{remaining:summary(current).unscheduled,basis:summary(current).ex}).length>0&&<p className="cf-alert">{validateAISchedule(aiPreview.installments,{remaining:summary(current).unscheduled,basis:summary(current).ex}).join(' | ')}</p>}
 </div>}
 {!aiPreview&&<div className="cf-ai-save-panel cf-ai-save-placeholder">يُحلَّل العقد وملحقاته المحفوظة تلقائيًا. راجع النسب وشروطها قبل تأكيد الجدول. تظهر كل نسخة مطابقة مرة واحدة.</div>}
 </div>}
  {canEdit&&summary(current).unscheduled>.005&&items('installments').length<30&&<form className="cf-form" onSubmit={addPay}><h4>إضافة دفعة تعاقدية (الحد الأعلى 30)</h4><label>اسم الدفعة<input required value={installment.title} onChange={e=>setInstallment({...installment,title:e.target.value})}/></label><label>تاريخ الاستحقاق<input required type="date" value={installment.due_date} onChange={e=>setInstallment({...installment,due_date:e.target.value})}/></label><label>نسبة الدفعة من العقد %<input type="number" min=".01" max="100" step=".01" placeholder="25" value={installment.payment_percent} onChange={e=>{const percent=e.target.value;setInstallment({...installment,payment_percent:percent,amount_ex_vat:percent===''?'':String(Math.round(summary(current).ex*Number(percent))/100)})}}/></label>
 <label>المبلغ قبل الضريبة (يُحسب من النسبة)<input required min="0.01" step=".01" type="number" readOnly={installment.payment_percent!==''} value={installment.amount_ex_vat} onChange={e=>setInstallment({...installment,amount_ex_vat:e.target.value})}/></label><label>نسبة إنجاز الدفعة %<input type="number" min="0" max="100" step=".01" value={installment.progress_percent} onChange={e=>setInstallment({...installment,progress_percent:e.target.value})}/></label><label className="cf-full">وصف الاستحقاق<input value={installment.description} onChange={e=>setInstallment({...installment,description:e.target.value})}/></label><button className="cf-primary" disabled={busy}>حفظ الدفعة</button></form>}
  {canEdit&&items('installments').length>0&&<form className="cf-form" onSubmit={addItem}><h4>تفاصيل بنود الدفعة / BOQ</h4>
    <label>الدفعة<select required value={item.installment_id} onChange={e=>setItem({...item,installment_id:e.target.value})}><option value="">اختر الدفعة</option>{items('installments').filter(x=>x.status==='scheduled'&&!x.pm_approved_at&&!items('claims').some(cl=>cl.installment_id===x.id&&cl.status==='issued')).map(x=><option key={x.id} value={x.id}>{x.title} — {money(x.amount_ex_vat)} ر.س</option>)}</select></label>
    <label>رمز البند<input required value={item.item_code} onChange={e=>setItem({...item,item_code:e.target.value})}/></label>
    <label>الكمية<input required type="number" min=".001" step=".001" value={item.quantity} onChange={e=>setItem({...item,quantity:e.target.value})}/></label>
    <label>الوحدة<input required value={item.unit} onChange={e=>setItem({...item,unit:e.target.value})}/></label>
    <label>سعر الوحدة قبل الضريبة<input required type="number" min="0" step=".01" value={item.unit_price_ex_vat} onChange={e=>setItem({...item,unit_price_ex_vat:e.target.value})}/></label>
    <label className="cf-full">وصف الأعمال<input required value={item.description} onChange={e=>setItem({...item,description:e.target.value})}/></label>
    <div className="cf-full cf-preview">إجمالي البند: <b>{money(n(item.quantity)*n(item.unit_price_ex_vat))} ر.س</b> قبل الضريبة</div>
    <button className="cf-primary" disabled={busy}>إضافة بند إلى الدفعة</button>
  </form>}</>}
  {tab==='claims'&&<><section aria-label="دفعات العقد والاستحقاق" className="cf-claims-detail cf-claim-schedule">
   <div className="cf-head"><div><h3>جدول الدفعات والمطالبات</h3><small>{claimPayments.length} دفعة · مجموع نسب جدول العقد {sum(claimPayments.map(i=>i.payment_percent)).toFixed(2)}% · شامل الضريبة</small></div><div className="cf-claim-legend"><span className="paid">محصلة بالكامل</span><span className="partial">تحصيل جزئي</span><span className="due">مستحقة وغير محصلة</span><span className="waiting">توزيع مقترح / بانتظار الشرط</span></div></div>
   <div className="cf-schedule-ratios" aria-label="الإنجاز والتحصيل ونسبة المتبقي"><div>إنجاز المشروع الفعلي <strong>{current.project_progress_percent==null?'—':n(current.project_progress_percent).toFixed(2)+'%'}</strong></div><div>نسبة التحصيل الكلي <strong>{formatCollectionRatio(actualReceived,summary(current).all)}</strong></div><div>نسبة المتبقي من العقد <strong>{formatCollectionRatio(summary(current).remaining,summary(current).all)}</strong></div>{remainingToDistribute>0&&<div>التحصيل الموزع المثبت <strong>{formatCollectionRatio(confirmedDistributed,summary(current).all)}</strong></div>}</div>
   <p className="cf-collection-explanation">نسبة إنجاز المشروع لا تعني تحصيل قيمته. النسب في الصفوف محسوبة من التحصيل الموزع على كل دفعة؛ المتبقي المالي لا يتغير إلا بحسب المبالغ المستلمة. اعتماد الموقع مستقل ويُلغى فقط بواسطة مدير عام المشاريع.</p>
   {mandatoryHold&&<div className="cf-alert">المطالبات متوقفة حتى استكمال المراجعة الإلزامية للعقد.</div>}
   {blockedDue&&!mandatoryHold&&<div className="cf-alert">{excessOpening>0?'رصيد افتتاحي زائد '+money(excessOpening)+' ر.س محفوظ للمراجعة؛ غير مضاف للدفعات.':'يلزم مراجعة الرصيد الافتتاحي أو حجز الضمان أو التحصيلات غير المرتبطة قبل إصدار المطالبة.'} <button type="button" onClick={()=>setTab('installments')}>مراجعة التسوية</button></div>}
   {confirmOpeningHere&&<div className="cf-opening-review"><span>الرصيد الافتتاحي {money(current.opening_received)} ر.س · توزيع {money(allocationTotal)} ر.س</span><button type="button" onClick={proposeAllocation} disabled={busy}>اقتراح التوزيع</button><button type="button" className="cf-primary" disabled={busy||!openingValuesValid} onClick={saveAllocation}>تثبيت توزيع التحصيل السابق</button></div>}
   {!claimPayments.length?<div className="cf-empty">لا يوجد جدول دفعات معتمد. <button type="button" onClick={()=>setTab('installments')}>فتح جدول الدفعات</button></div>:<div className="cf-table cf-claim-payment-table" role="region" aria-label="جدول الدفعات" tabIndex={0}><table><thead><tr><th scope="col" className="cf-approval-check">اعتماد الموقع</th><th>بيان الدفعة</th><th>رقم المطالبة</th><th>قيمة العقد شامل الضريبة</th><th>النسبة</th><th>نسبة المتبقي بعد التوزيع %</th><th>قيمة الدفعة</th><th>المحصل حتى الآن</th><th>متبقي الدفعة</th><th>المستحق الآن</th><th>تاريخ الطباعة / الإرسال</th><th>المطالبة والتحصيل</th></tr></thead><tbody>{claimPayments.map(i=>{
    const e=claimEligibility(i),row=selectedForecast.rows.get(i.id),cl=installmentClaim(i),site=siteFor(i),cash=collectionDisplay(row,site.confirmed?site.due:e.due),fullyPaid=cash.state==='paid';
    return <tr key={i.id} data-payment-state={e.state}>
     <td className="cf-approval-check">{siteApprovalControl(i)}</td>
     <td className="cf-payment-description"><strong>{i.title}</strong><small dir="ltr">{i.installment_no||'—'}</small>{i.description&&i.description!==i.title&&<div>{i.description}</div>}{(i.source_excerpt||i.source_document_id||i.due_date)&&<details><summary>مرجع العقد {i.due_date?'· '+dateOnly(i.due_date):''}</summary>{i.source_excerpt&&<small>{i.source_excerpt}</small>}{i.source_document_id&&<ContractAttachmentActions document={data.documents.find(d=>d.id===i.source_document_id)||{id:i.source_document_id,name:'المرفق الأصلي'}} onError={setError}/>}</details>}</td>
     <td dir="ltr">{cl?.claim_no||'—'}</td><td className="cf-claim-amount" dir="ltr">{money(summary(current).all)}</td><td>{i.payment_percent==null?'مبلغ ثابت':n(i.payment_percent).toFixed(2)+'%'}</td><td>{progressEditor(i)}</td>
     <td className="cf-claim-amount">{money(paymentGross(i))}</td>
     <td className="cf-collection-cell" data-collection-state={cash.state}><div className="cf-collection-stack"><strong dir="ltr">{money(cash.amount)}</strong><b className="cf-cash-ratio" dir="ltr">{formatCollectionRatio(cash.amount,row?.gross)}</b><small>{collectionLabels[cash.state]}</small></div>{confirmOpeningHere&&i.status==='scheduled'?<><input className="cf-opening-input" aria-label={'توزيع التحصيل السابق '+i.installment_no} type="number" min="0" max={paymentGross(i)} step=".01" value={valueOf(i)} onChange={ev=>setAllocation(v=>({...v,[i.id]:ev.target.value}))}/><small>مقترح غير مثبت</small></>:cash.pending>0&&<small>مقترح {money(cash.pending)}</small>}</td>
     <td className="cf-claim-amount" dir="ltr">{money(cash.remaining)}{row&&row.covered>row.confirmedCovered&&<small>بعد المقترح {money(row.remaining)}</small>}</td><td className={forecastColor(i)}>{dueAmount(i)}</td><td>{deliveryDates(cl)}</td>
     <td className="cf-payment-actions">{canEdit&&canPrint&&cl?.status==='issued'&&<button type="button" title="تجهيز الإرسال للعميل — يجب إرفاق PDF وإرسال الرسالة من بريدك" onClick={()=>setClaimPreview(cl)}>إرسال بالبريد</button>}{canPrint&&!cl&&!fullyPaid&&<button type="button" onClick={()=>previewInstallment(i,i.sequence_no)}>معاينة المطالبة</button>}{dueCell(i,true)}{canEdit&&cl?.status==='issued'&&claimBalance(cl,items('receipts'))>0&&!mandatoryHold&&<button type="button" className="cf-receipt-button" disabled={busy} onClick={()=>openClaimReceipt(cl)}>تسجيل التحصيل</button>}</td></tr>
   })}</tbody></table></div>}
  </section>
  <section className="cf-claims-detail cf-claim-register" aria-label="المطالبات والمستخلصات المسجلة">
   <div className="cf-head"><div><h3>سجل المطالبات المالية ({items('claims').length})</h3><small>يتضمن التحصيل السابق المثبت دون إنشاء مطالبة أو سند قبض مكرر.</small></div>{canPrint&&<button type="button" onClick={()=>printFinanceRegister('claims')}>طباعة / حفظ كشف PDF</button>}</div>
   <div className="cf-brief cf-claim-register-totals"><div><small>المحصل السابق المثبت</small><strong>{money(sum(historicalCollections.map(i=>selectedForecast.rows.get(i.id).confirmedOpening)))} ر.س</strong></div><div><small>تحصيل مباشر موزع على الدفعات</small><strong>{money(sum(historicalCollections.map(i=>selectedForecast.rows.get(i.id).directReceipt)))} ر.س</strong></div><div><small>إجمالي المطالبات الصادرة</small><strong>{money(issuedGross)} ر.س</strong></div><div><small>المحصل من المطالبات الصادرة</small><strong>{money(issuedGross-issuedRemaining)} ر.س</strong></div><div><small>المتبقي من المطالبات الصادرة</small><strong className={issuedRemaining>0?'cf-claim-debt':''}>{money(issuedRemaining)} ر.س</strong></div></div>
   {claimReceipt&&canEdit&&<form className="cf-form cf-inline-receipt" onSubmit={saveClaimReceipt}><h4>توثيق استلام مبلغ فعلي · {items('claims').find(cl=>cl.id===claimReceipt.claim_id)?.claim_no}</h4><label>تاريخ الاستلام<input type="date" required max={today()} value={claimReceipt.paid_at} onChange={ev=>setClaimReceipt({...claimReceipt,paid_at:ev.target.value})}/></label><label>المبلغ شامل الضريبة<input type="number" required min=".01" step=".01" max={claimBalance(items('claims').find(cl=>cl.id===claimReceipt.claim_id)||{},items('receipts'))} value={claimReceipt.amount_inc_vat} onChange={ev=>setClaimReceipt({...claimReceipt,amount_inc_vat:ev.target.value})}/></label><label>طريقة الاستلام<select value={claimReceipt.method} onChange={ev=>setClaimReceipt({...claimReceipt,method:ev.target.value})}><option>تحويل بنكي</option><option>نقدًا</option><option>شيك</option></select></label><label>مرجع التحصيل<input required value={claimReceipt.reference} onChange={ev=>setClaimReceipt({...claimReceipt,reference:ev.target.value})}/></label><button type="submit" className="cf-primary" disabled={busy}>تأكيد التحصيل وإصدار سند قبض</button><button type="button" disabled={busy} onClick={()=>setClaimReceipt(null)}>إلغاء</button></form>}
   <div className="cf-table cf-claim-ledger-table" role="region" aria-label="سجل المطالبات" tabIndex={0}><table><thead><tr><th>رقم المطالبة / الدفعة</th><th>تاريخ الإصدار</th><th>قيمة العقد شامل الضريبة</th><th>المبلغ شامل الضريبة</th><th>المحصل حتى الآن</th><th>المتبقي</th><th>الحالة</th><th>تاريخ الطباعة / الإرسال</th><th>البريد الإلكتروني</th><th>الإجراء</th></tr></thead><tbody>
    {!items('claims').length&&!historicalCollections.length&&<tr><td colSpan={10}>لا توجد مطالبات أو توزيعات تحصيل مثبتة.</td></tr>}
    {historicalCollections.map(i=>{const row=selectedForecast.rows.get(i.id),paid=row.confirmedOpening+row.directReceipt,cash=collectionDisplay({gross:row.gross,confirmedCovered:paid,covered:paid}),linked=installmentClaim(i);return <tr key={'opening-'+i.id} data-payment-state={cash.state}><td><strong>{i.title}</strong><small>{i.installment_no} · {row.directReceipt>0?'تحصيل مباشر / سابق':'رصيد افتتاحي'}</small></td><td>{row.directReceipt>0?'حسب سجل التحصيل':dateOnly(current.opening_received_date)||'—'}</td><td dir="ltr">{money(summary(current).all)}</td><td>—</td><td className="cf-collection-cell" data-collection-state={cash.state}><strong dir="ltr">{money(paid)}</strong><small>{collectionLabels[cash.state]}</small></td><td>{linked?'—':money(cash.remaining)}</td><td><span className="cf-claim-pill" data-state={cash.state==='paid'?'paid':'allocation_pending'}>{cash.state==='paid'?(row.directReceipt>0?'تحصيل مباشر مثبت':'تحصيل سابق مثبت'):'تحصيل جزئي مثبت'}</span></td><td>—</td><td>—</td><td>{linked?'المطالبة الصادرة تسجل الصافي فقط':'دون مطالبة جديدة'}</td></tr>})}
    {items('claims').slice().sort((a,b)=>n(a.project_claim_sequence||Number.MAX_SAFE_INTEGER)-n(b.project_claim_sequence||Number.MAX_SAFE_INTEGER)||String(a.created_at||'').localeCompare(String(b.created_at||''))).map(cl=>{const i=claimPayments.find(x=>x.id===cl.installment_id),balance=cl.status==='issued'?claimBalance(cl,items('receipts')):null,paid=cl.status==='issued'?roundClaim(n(cl.amount_inc_vat)-balance):0,state=cl.status==='issued'?(balance===0?'paid':'issued'):cl.status==='ready'?(mandatoryHold?'hold':'ready'):'unavailable',cash=collectionDisplay({gross:cl.amount_inc_vat,confirmedCovered:paid,covered:paid},balance);
     return <tr key={cl.id} data-payment-state={state}><td><strong>{cl.claim_no}</strong><small>{i?.title||'—'} · {i?.installment_no||'—'}</small><details><summary>تفاصيل المطالبة</summary><small>قبل الضريبة {money(cl.amount_ex_vat)} · الضريبة {money(cl.vat_amount)} · الاستحقاق {dateOnly(i?.due_date)||cl.certificate_data?.approved_on||'—'} · اعتماد العميل {dateOnly(cl.client_approved_at)||'—'}{cl.certificate_no?' · مستخلص '+cl.certificate_no:''}</small></details></td><td>{dateOnly(cl.submitted_at||cl.issued_at)||'—'}</td><td dir="ltr">{money(summary(current).all)}</td><td>{money(cl.amount_inc_vat)}</td><td className={cl.status==='issued'?'cf-collection-cell':''} data-collection-state={cl.status==='issued'?cash.state:undefined}>{cl.status==='issued'?<><strong dir="ltr">{money(paid)}</strong><small>{collectionLabels[cash.state]}</small></>:'—'}</td><td className={balance>0?'cf-payment-due':''}>{balance==null?'—':money(balance)}</td><td><span className="cf-claim-pill" data-state={state}>{state==='paid'?'محصلة ومثبتة':state==='issued'?'صادرة — غير محصلة بالكامل':state==='ready'?'جاهزة للإصدار':state==='hold'?'موقوفة':'ملغاة'}</span></td><td>{deliveryDates(cl)}</td><td><small dir="ltr">{cl.last_email_recipient||current.customer_email||'—'}</small>{canEdit&&canPrint&&cl.status==='issued'&&<button type="button" title="تجهيز الإرسال للعميل — يجب إرفاق PDF وإرسال الرسالة من بريدك" onClick={()=>setClaimPreview(cl)}>إرسال بالبريد</button>}</td><td className="cf-payment-actions">{canEdit&&cl.status==='ready'&&<button type="button" className="cf-primary" disabled={busy||mandatoryHold} onClick={()=>issueClaim(cl)}>إصدار المطالبة</button>}{canPrint&&<><button type="button" onClick={()=>printDoc('claim',cl)}>المطالبة PDF</button>{cl.certificate_data&&<button type="button" onClick={()=>printDoc('certificate',cl)}>المستخلص PDF</button>}</>}{canEdit&&cl.status==='issued'&&balance>0&&!mandatoryHold&&<button type="button" className="cf-receipt-button" disabled={busy} onClick={()=>openClaimReceipt(cl)}>تسجيل التحصيل</button>}{canEdit&&cl.status==='issued'&&<button type="button" onClick={()=>setApprovalEdit({claim_id:cl.id,client_approved_at:today(),client_comment:cl.client_comment||''})}>اعتماد العميل</button>}</td></tr>
    })}
   </tbody></table></div>
   {approvalEdit&&canEdit&&<form className="cf-form" onSubmit={recordClientApproval}><h4>توثيق اعتماد العميل للمطالبة</h4><label>تاريخ اعتماد العميل<input required type="date" value={approvalEdit.client_approved_at} onChange={e=>setApprovalEdit({...approvalEdit,client_approved_at:e.target.value})}/></label><label className="cf-full">ملاحظات العميل<input value={approvalEdit.client_comment} onChange={e=>setApprovalEdit({...approvalEdit,client_comment:e.target.value})}/></label><button className="cf-primary" disabled={busy}>حفظ تاريخ اعتماد العميل</button><button type="button" onClick={()=>setApprovalEdit(null)}>إلغاء</button></form>}
  </section></>}
  {tab==='receipts'&&<><p>رصيد افتتاحي: <b>{money(summary(current).opening)}</b> ر.س حتى {dateOnly(current.opening_received_date)||'—'} · دفعات جديدة: <b>{money(summary(current).newPaid)}</b> ر.س · إجمالي التحصيل: <b>{money(summary(current).paid)}</b> ر.س</p>{canPrint&&<button type="button" onClick={()=>printFinanceRegister('receipts')}>طباعة سجل الدفعات المستلمة</button>}<div className="cf-table"><table><thead><tr><th>رقم السند</th><th>تاريخ الاستلام</th><th>المبلغ شامل الضريبة</th><th>طريقة الدفع</th><th>المرجع</th><th>التوزيع</th><th>طباعة</th></tr></thead><tbody>{receiptBatches().map(x=><tr key={x.id}><td>REC-{x.id}</td><td>{x.paid_at}</td><td>{money(x.amount_inc_vat)}</td><td>{x.method}</td><td>{x.reference}</td><td><details><summary>{x.legs.length} بند</summary>{x.legs.map(r=><div key={r.id}>{receiptTargetName(r)} · {money(r.amount_inc_vat)} ر.س</div>)}</details></td><td>{canPrint&&<button type="button" onClick={()=>printFinanceRegister('receipts',x)} title="طباعة سند الدفعة">طباعة سند الاستلام</button>}</td></tr>)}</tbody></table></div>{canEdit&&<form className="cf-form" onSubmit={addReceipt}><h4>تسجيل استلام دفعة</h4><label>تاريخ استلام الدفعة<input type="date" required value={receipt.paid_at} onChange={e=>setReceipt({...receipt,paid_at:e.target.value})}/></label><label>المبلغ شامل الضريبة<input type="number" min=".01" step=".01" required value={receipt.amount_inc_vat} onChange={e=>setReceipt({...receipt,amount_inc_vat:e.target.value})}/></label><label>طريقة الصرف<select value={receipt.method} onChange={e=>setReceipt({...receipt,method:e.target.value})}><option>تحويل بنكي</option><option>نقدًا</option><option>شيك</option></select></label><label>مرجع الدفع<input value={receipt.reference} onChange={e=>setReceipt({...receipt,reference:e.target.value})}/></label><label className="cf-full">المطالبة المرتبطة<select value={receipt.claim_id} onChange={e=>setReceipt({...receipt,claim_id:e.target.value})}><option value="">توزيع تلقائي على المطالبات والدفعات</option>{items('claims').filter(x=>x.status==='issued').map(x=><option key={x.id} value={x.id}>{x.claim_no}</option>)}</select></label><button className="cf-primary" disabled={busy}>تسجيل استلام المبلغ</button></form>}</>}
  {tab==='adjustments'&&<><button type="button" onClick={()=>printFinanceRegister('adjustments')}>طباعة سجل الخصومات والأعمال الإضافية</button><div className="cf-table"><table><thead><tr><th>البند</th><th>البيان</th><th>المبلغ قبل الضريبة</th><th>الاعتماد</th><th>طباعة</th></tr></thead><tbody>{items('adjustments').map(x=><tr key={x.id}><td>{x.kind==='extra'?'أعمال إضافية':'خصم من العقد'}</td><td>{x.description}</td><td>{money(x.amount_ex_vat)}</td><td>{x.approved_at||'غير معتمد'}{!x.approved_at&&canApprove&&<button disabled={busy} onClick={()=>execute({action:'approve_adjustment',contract_id:selected,adjustment_id:x.id},'تم اعتماد ملحق العقد')}>اعتماد الملحق</button>}</td><td><button type="button" onClick={()=>printFinanceRegister('adjustments',x)}>طباعة الملحق</button>{canEdit&&<button type="button" onClick={()=>{setDocumentLink({document_type:x.kind,adjustment_id:x.id,claim_id:'',receipt_id:''});setTab('documents')}}>إرفاق مستند الخصم/الملحق</button>}</td></tr>)}</tbody></table></div>{canEdit&&<form className="cf-form" onSubmit={addAdjust}><h4>إضافة ملحق العقد / خصم</h4><label>نوع الحركة<select value={adjustment.kind} onChange={e=>setAdjustment({...adjustment,kind:e.target.value})}><option value="extra">أعمال إضافية</option><option value="deduction">خصم من العقد</option></select></label><label>المبلغ قبل الضريبة<input required type="number" min=".01" step=".01" value={adjustment.amount_ex_vat} onChange={e=>setAdjustment({...adjustment,amount_ex_vat:e.target.value})}/></label><label>تاريخ اعتماد الملحق<input type="date" value={adjustment.approved_at} onChange={e=>setAdjustment({...adjustment,approved_at:e.target.value})}/></label><label className="cf-full">وصف الأعمال<input required value={adjustment.description} onChange={e=>setAdjustment({...adjustment,description:e.target.value})}/></label><button className="cf-primary" disabled={busy}>حفظ الملحق</button></form>}</>}
  {tab==='documents'&&<>
   <div className="cf-head"><div><h4>مرفقات العقود والخصومات والمطالبات</h4><p>يمكن تحميل العقد الأساسي أو ملحقه وربط مرفقات الخصومات والمطالبات بمستنداتها مباشرة (PDF أو JPG/PNG حتى 25 ميجابايت).</p></div><button type="button" onClick={()=>printFinanceRegister('documents')}>طباعة سجل المرفقات</button></div>
   {canEdit&&<div className="cf-form">
    <label>نوع المرفق<select value={documentLink.document_type} onChange={e=>setDocumentLink({document_type:e.target.value,adjustment_id:'',claim_id:'',receipt_id:''})}>{Object.entries(documentLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
    {['extra','deduction'].includes(documentLink.document_type)&&<label>الملحق أو الخصم المرتبط<select required value={documentLink.adjustment_id} onChange={e=>setDocumentLink({...documentLink,adjustment_id:e.target.value})}><option value="">اختر الملحق</option>{items('adjustments').filter(a=>a.kind===documentLink.document_type).map(a=><option key={a.id} value={a.id}>{a.description} · {money(a.amount_ex_vat)} ر.س</option>)}</select></label>}
    {documentLink.document_type==='claim'&&<label>المطالبة المرتبطة<select required value={documentLink.claim_id} onChange={e=>setDocumentLink({...documentLink,claim_id:e.target.value})}><option value="">اختر المطالبة</option>{items('claims').map(cl=><option key={cl.id} value={cl.id}>{cl.claim_no}</option>)}</select></label>}
    {documentLink.document_type==='receipt'&&<label>الدفعة المستلمة<select required value={documentLink.receipt_id} onChange={e=>setDocumentLink({...documentLink,receipt_id:e.target.value})}><option value="">اختر الدفعة</option>{items('receipts').map(r=><option key={r.id} value={r.id}>{r.paid_at} · {money(r.amount_inc_vat)} ر.س</option>)}</select></label>}
    <label>استبدال مرفق محفوظ (اختياري)<select value={replaceDocumentId} onChange={e=>{const d=items('documents').find(x=>x.id===e.target.value);setReplaceDocumentId(e.target.value);if(d)setDocumentLink({document_type:d.document_type,adjustment_id:d.adjustment_id||'',claim_id:d.claim_id||'',receipt_id:d.receipt_id||''})}}><option value="">حفظ مرفق جديد</option>{items('documents').map(x=><option key={x.id} value={x.id}>{x.name} — {documentLabels[x.document_type]||'مستند'}</option>)}</select></label>
    <label className="cf-full">إرفاق الملف<input type="file" accept=".pdf,.png,.jpg,.jpeg" disabled={busy||(['extra','deduction'].includes(documentLink.document_type)&&!documentLink.adjustment_id)||(documentLink.document_type==='claim'&&!documentLink.claim_id)||(documentLink.document_type==='receipt'&&!documentLink.receipt_id)} onChange={e=>setPendingDocumentFile(e.target.files?.[0]||null)}/></label>
    <button type="button" className="cf-primary" disabled={busy||!pendingDocumentFile} onClick={saveAttachedContract}>حفظ العقد / المرفق بعد الإرفاق</button>
    <small className="cf-full">يمكن اختيار مستند سابق لاستبداله. تُسجل عمليات الحفظ والاستبدال والمسح لأغراض المراجعة.</small>
   </div>}
   <div className="cf-table"><table><thead><tr><th>نوع المرفق</th><th>اسم الملف</th><th>السجل المرتبط</th><th>تاريخ الرفع</th><th>بواسطة</th><th>المرفق</th><th>طباعة</th><th>التعديل والمسح</th></tr></thead><tbody>{items('documents').map(x=><tr key={x.id}><td>{documentLabels[x.document_type]||'العقد الأساسي'}</td><td>{x.name}{canEdit&&['contract','contract_appendix'].includes(x.document_type)&&<button type="button" disabled={aiBusy} onClick={()=>analyzeContractAI(x.id,current.id)}>تحليل بنود العقد AI</button>}</td><td>{x.adjustment_id?items('adjustments').find(a=>a.id===x.adjustment_id)?.description||'ملحق':x.claim_id?items('claims').find(a=>a.id===x.claim_id)?.claim_no||'مطالبة':x.receipt_id?items('receipts').find(a=>a.id===x.receipt_id)?.reference||'دفعة':'العقد'}</td><td>{String(x.created_at).slice(0,10)}</td><td>{x.uploaded_by}</td><td><ContractAttachmentActions document={x} showName={false} onError={setError}/></td><td><button type="button" onClick={()=>printFinanceRegister('documents',x)}>طباعة البيان</button></td><td>{canEdit&&<><button type="button" onClick={()=>{setReplaceDocumentId(x.id);setDocumentLink({document_type:x.document_type,adjustment_id:x.adjustment_id||'',claim_id:x.claim_id||'',receipt_id:x.receipt_id||''})}}>تعديل / استبدال</button><button type="button" disabled={busy} onClick={()=>deleteAttachedContract(x)}>مسح المرفق</button></>}</td></tr>)}</tbody></table></div>
  </>}
 </>:<div className="cf-empty">{tab==='claims'?'اختر مشروعًا لعرض المطالبات واستحقاقاتها.':'اختر عقدًا لعرض الاستحقاقات والدفعات والمرفقات.'}</div>}</div></div>
  </section>}
 {importOpen&&<div className="cf-overlay" role="presentation"><div className="cf-modal" role="dialog" aria-modal="true" aria-label="استيراد عقود العملاء من Excel">
 <div className="cf-head"><h3>استيراد عقود العملاء دفعة واحدة — Load Excel</h3><button onClick={()=>{setImportOpen(false);setImportPreview(null)}}>إغلاق</button></div>
 <p>يمكن استخدام ملف العقود بالأعمدة الأصلية أو تنزيل القالب الشامل المطابق وإكمال الحقول الإلزامية (تصنيف العقد، تاريخ التوقيع، تاريخ الرصيد الافتتاحي عند وجود تحصيل سابق). الأعمدة المحسوبة يعيد النظام حسابها، ولا تُنشئ روابط المرفقات ملفًا محفوظًا. الحد الأقصى <b>500 عقد</b> لكل عملية. سيتم فحص رقم العقد والشركة وجميع البيانات قبل الحفظ. لن تُستبدل العقود الموجودة أو تُحذف.</p>
 <div className="cf-actions" style={{display:'flex',gap:12,flexWrap:'wrap',marginBottom:14}}>
  <button type="button" onClick={downloadTemplate}>تحميل القالب الفارغ</button>
  <label className="cf-upload">اختيار ملف Excel<input type="file" accept=".xlsx" onChange={handleImportFile}/></label>
 </div>
 {importPreview&&<><div className="cf-brief"><div><small>اسم الملف</small><strong>{importPreview.filename}</strong></div><div><small>عدد العقود</small><strong>{importPreview.rows.length}</strong></div><div><small>أخطاء الفحص</small><strong>{importPreview.errors.length}</strong></div></div>
 {importPreview.errors.length>0&&<div className="cf-alert"><b>تعذر الاستيراد؛ يجب تصحيح الأخطاء أولًا:</b><ul>{importPreview.errors.slice(0,30).map((e,i)=><li key={i}>{e}</li>)}</ul>{importPreview.errors.length>30&&<p>يوجد أخطاء إضافية في الملف.</p>}</div>}
 <div className="cf-table"><table><thead><tr><th>السطر</th><th>الشركة</th><th>رقم العقد</th><th>العميل</th><th>المشروع</th><th>الاسم المقترح</th><th>القسم</th><th>مهندس الموقع</th><th>قبل الضريبة</th><th>الرصيد الافتتاحي</th></tr></thead><tbody>{importPreview.rows.slice(0,15).map((r,i)=><tr key={i}><td>{r.line}</td><td>{r.company}</td><td>{r.contract_no}</td><td>{r.customer}</td><td>{r.project_name}</td><td>{r.proposed_project_name}</td><td>{r.department}</td><td>{r.site_engineer}</td><td>{money(r.base_ex_vat)}</td><td>{money(r.opening_received)}</td></tr>)}</tbody></table></div>
 <p>المعاينة تعرض أول 15 عقدًا فقط. الاستيراد يُنفذ كعملية واحدة؛ إذا فشل أي عقد فلن يتم إدخال أي من عقود الملف.</p>
 <button className="cf-primary" type="button" disabled={busy||!importPreview.rows.length||importPreview.errors.length>0} onClick={saveBulk}>اعتماد استيراد {importPreview.rows.length} عقد دفعة واحدة</button>
 </>}
 </div></div>}
 {costEdit&&<div className="cf-overlay" role="presentation"><div className="cf-modal" role="dialog" aria-modal="true" aria-label="تعديل التكلفة الفعلية" style={{maxWidth:520}}>
  <div className="cf-head"><div><h3>التكلفة الفعلية للمشروع</h3><small>{costEdit.contract.project_name} · عقد {costEdit.contract.contract_no}</small></div><button type="button" disabled={busy} onClick={()=>setCostEdit(null)}>إغلاق</button></div>
  {error&&<div role="alert" className="cf-alert">{error}</div>}
  <form className="cf-form" onSubmit={saveProjectCost}>
   <label style={{gridColumn:'1/-1'}}>التكلفة الفعلية (ر.س)<input type="number" required min="0" max="1000000000000" step="0.01" autoFocus value={costEdit.value} disabled={busy} onChange={e=>setCostEdit(p=>({...p,value:e.target.value}))}/></label>
   <div style={{gridColumn:'1/-1'}} className="cf-preview">يتم تحديث تكلفة الوحدة وخصم الصيانة والربح المتوقع حسب بيانات العقد المسجلة، دون تعديل الدفعات أو التحصيلات أو قيمة العقد.</div>
   <button type="submit" className="cf-primary" disabled={busy||costEdit.value===''}>{busy?'جارٍ الحفظ…':'حفظ التكلفة الفعلية'}</button>
   <button type="button" disabled={busy} onClick={()=>setCostEdit(null)}>إلغاء</button>
  </form>
 </div></div>}
 {contractEditOpen&&current&&<div className="cf-overlay" role="presentation"><div className="cf-modal" role="dialog" aria-modal="true" aria-label="مراجعة وتعديل العقد">
  <div className="cf-head"><div><h3>مراجعة وتعديل العقد — {current.contract_no}</h3><small>{current.company} · {current.project_name}</small></div><button type="button" disabled={busy} onClick={()=>setContractEditOpen(false)}>إغلاق</button></div>
  {laterReviewNote(current.notes)&&<div role="note" style={{padding:'8px 10px',margin:'8px 0',border:'1px solid #e2a6a6',background:'#fff1f1',color:'#a61b1b',borderRadius:6,overflowWrap:'anywhere'}}>{laterReviewNote(current.notes)}</div>}
  <div className="cf-preview" style={{margin:'8px 0',display:'flex',flexWrap:'wrap',gap:8,alignItems:'center'}}><b>العقد الأساسي:</b>{reviewDocuments.some(d=>d.document_type==='contract')?reviewDocuments.filter(d=>d.document_type==='contract').map(d=><ContractAttachmentActions key={d.id} document={d} onError={setError} onDelete={canEdit&&current.contract_status!=='archived'?deleteAttachedContract:null} deleteDisabled={busy}/>):<small>لا توجد مرفقات محفوظة</small>}</div>
  {notice&&<div role="status" className="cf-ok">{notice}</div>}
  <p>جميع بيانات العقد قابلة للتعديل. تُوثق التعديلات المالية بسبب إلزامي، وتُحدّث الدفعات غير المعتمدة حسب نسبها دون إنشاء مطالبات جديدة.</p>
  {reviewHistoryProtected&&<div role="note" style={{padding:8,border:'1px solid #e2a6a6',background:'#fff1f1',color:'#a61b1b'}}>توجد حركات معتمدة لهذا العقد؛ القيم التاريخية والهوية المالية لا تُستبدل مباشرة بعد اعتمادها. يلزم ملحق أو تسوية موثقة عند تغييرها.</div>}
  {error&&<div role="alert" style={{padding:8,background:'#fff1f1',color:'#a61b1b',border:'1px solid #e2a6a6',borderRadius:5}}>{error}</div>}
  <form className="cf-form" onSubmit={saveContract}>
   <label>رقم العقد<input required value={editContract.contract_no||''} onChange={e=>setEditContract(p=>({...p,contract_no:e.target.value}))}/></label><label>الشركة المنفذة<select required disabled={busy} value={editContract.company||current.company} onChange={e=>{const next=e.target.value;setEditContract(p=>({...p,company:next,project_record_id:projectOptions(next,p.project_record_id).some(x=>x.id===p.project_record_id)?p.project_record_id:'',project_name:projectOptions(next,p.project_record_id).some(x=>x.id===p.project_record_id)?p.project_name:''}))}}>{[...new Set([current.company,...userCompanies])].map(x=><option key={x} value={x}>{x}</option>)}</select></label>
   {[
     ['customer','اسم العميل','text'],['project_name','اسم المشروع','text'],['project_manager','مدير المشروع','text'],
     ['signed_date','تاريخ توقيع العقد','date'],['start_date','بداية المشروع','date'],['end_date','نهاية المشروع','date'],
     ['base_ex_vat','قيمة العقد قبل الضريبة','number'],['vat_rate','نسبة الضريبة %','number'],
     ['customer_phone','هاتف العميل','tel'],['customer_email','بريد العميل','email'],
     ['customer_vat_no','الرقم الضريبي للعميل','text'],['site_location','موقع المشروع','text'],
     ['contract_subject','وصف نطاق الأعمال','text'],['client_reference','المرجع لدى العميل','text'],
     ['opening_received','الرصيد الافتتاحي المحصل شامل الضريبة','number'],['opening_received_date','تاريخ الرصيد الافتتاحي','date'],['retention_percent','نسبة حجز الضمان %','number'],['notes','ملاحظات العقد','text']
    ].map(([key,label,type])=>key==='project_name'?<label key={key}>{label}<select required value={editContract.project_record_id||''} onChange={e=>{const p=projectOptions(editContract.company||current.company,editContract.project_record_id).find(p=>p.id===e.target.value);setEditContract(prev=>({...prev,project_record_id:p?.id||'',project_name:p?.data.name||''}))}}><option value="">اختر المشروع المركزي</option><ContractProjectOptions projects={projectOptions(editContract.company||current.company,editContract.project_record_id)}/></select></label>:key==='notes'||key==='contract_subject'?<DraftField key={key} label={label} value={editContract[key]||''} onChange={value=>setEditContract(p=>({...p,[key]:value}))}/>:<label key={key}>{label}<input type={type} required={['customer','project_name','project_manager','signed_date','start_date','end_date'].includes(key)} min={type==='number'?0:undefined} max={['retention_percent','vat_rate'].includes(key)?100:undefined} step={type==='number'?'.01':undefined} value={editContract[key]??''} onChange={e=>setEditContract({...editContract,[key]:e.target.value})}/></label>)}
   <label>تصنيف العقد<select value={editContract.contract_type} onChange={e=>setEditContract({...editContract,contract_type:e.target.value})}>{kinds.map(k=><option key={k}>{k}</option>)}</select></label>
   <label>حالة العقد<select value={editContract.contract_status} onChange={e=>setEditContract({...editContract,contract_status:e.target.value})}><option value="active">ساري</option><option value="completed">مكتمل</option><option value="suspended">متوقف</option></select></label>
   <ContractAddendumSection value={editContract.contract_addendum} onChange={value=>setEditContract(p=>({...p,contract_addendum:value}))} documents={reviewDocuments} editable={canEdit&&current.contract_status!=='archived'} disabled={busy} onUpload={uploadReviewAppendices} onDelete={deleteAttachedContract} onError={setError}/><ContractExtraFields value={editContract} onChange={(key,value)=>setEditContract(p=>({...p,[key]:value}))}/><ProjectFields value={editContract} onChange={(key,value)=>setEditContract(p=>({...p,[key]:value}))}/>
   <div className="cf-full cf-preview">مدة تنفيذ المشروع: <b>{durationLabel(editContract.start_date,editContract.end_date)}</b> · تاريخ توقيع العقد: <b>{editContract.signed_date||'—'}</b></div><div className="cf-full cf-preview">الإجمالي المتوقع شامل الضريبة والملاحق المعتمدة: <b>{money((summary(current).ex-n(current.base_ex_vat)+n(editContract.base_ex_vat))*(1+n(editContract.vat_rate)/100))} ر.س</b>{n(editContract.opening_received)>(summary(current).ex-n(current.base_ex_vat)+n(editContract.base_ex_vat))*(1+n(editContract.vat_rate)/100)+.005&&<small style={{color:'#a61b1b',display:'block'}}>الرصيد الافتتاحي يتجاوز الإجمالي — فرق دائن يستلزم المراجعة.</small>}</div>
   <div className="cf-full cf-actions"><button type="submit" className="cf-primary" disabled={busy}>{busy?'جارٍ الحفظ…':'حفظ التعديلات'}</button><button type="button" disabled={busy} onClick={()=>setContractEditOpen(false)}>إلغاء</button></div>
  </form>
 </div></div>}
 {newOpen&&<div className="cf-overlay"><div className="cf-modal"><div className="cf-head"><h3>تسجيل عقد جديد مع العميل</h3><button onClick={()=>setNewOpen(false)}>إغلاق</button></div><form className="cf-form" onSubmit={register}><label>الشركة<select required value={contract.company} onChange={e=>setContract({...contract,company:e.target.value,project_record_id:'',project_name:''})}>{(company?[company]:userCompanies).map(c=><option key={c} value={c}>{c}</option>)}</select></label><label>اسم العميل<input required value={contract.customer} onChange={e=>setContract({...contract,customer:e.target.value})}/></label><label>اسم المشروع<select required value={contract.project_record_id||''} onChange={e=>{const p=projectOptions(contract.company).find(p=>p.id===e.target.value);setContract({...contract,project_record_id:p?.id||'',project_name:p?.data.name||'',project_manager:p?.data.manager_name||contract.project_manager})}}><option value="">اختر المشروع المركزي</option><ContractProjectOptions projects={projectOptions(contract.company,contract.project_record_id)}/></select></label><label>رقم العقد<input required value={contract.contract_no} onChange={e=>setContract({...contract,contract_no:e.target.value})}/></label><label>مدير المشروع<input required list="cf-managers" value={contract.project_manager} onChange={e=>setContract({...contract,project_manager:e.target.value})}/><datalist id="cf-managers">{projectManagers.map((m,i)=><option key={i} value={m}/>)}</datalist></label><label>تصنيف العقد<select value={contract.contract_type} onChange={e=>setContract({...contract,contract_type:e.target.value})}>{kinds.map(x=><option key={x}>{x}</option>)}</select></label><label>تاريخ توقيع العقد<input required type="date" value={contract.signed_date} onChange={e=>setContract({...contract,signed_date:e.target.value})}/></label><label>بداية المشروع<input required type="date" value={contract.start_date} onChange={e=>setContract({...contract,start_date:e.target.value})}/></label><label>نهاية المشروع<input required type="date" value={contract.end_date} onChange={e=>setContract({...contract,end_date:e.target.value})}/></label><div className="cf-full cf-preview">مدة تنفيذ المشروع تلقائيًا: <b>{durationLabel(contract.start_date,contract.end_date)}</b> · تاريخ توقيع العقد: <b>{contract.signed_date||'—'}</b></div><label>قيمة العقد قبل الضريبة (ر.س)<input required min="0" step=".01" type="number" value={contract.base_ex_vat} onChange={e=>setContract({...contract,base_ex_vat:e.target.value})}/></label><label>ضريبة القيمة المضافة %<input required min="0" max="100" step=".01" type="number" value={contract.vat_rate} onChange={e=>setContract({...contract,vat_rate:e.target.value})}/></label><div className="cf-full cf-preview">قيمة الضريبة: <b>{money(n(contract.base_ex_vat)*n(contract.vat_rate)/100)}</b> ر.س | قيمة العقد شامل الضريبة: <b>{money(n(contract.base_ex_vat)*(1+n(contract.vat_rate)/100))}</b> ر.س</div><label>رقم مرجع العميل<input value={contract.client_reference} onChange={e=>setContract({...contract,client_reference:e.target.value})}/></label>
<label>رقم العميل الضريبي<input value={contract.customer_vat_no} onChange={e=>setContract({...contract,customer_vat_no:e.target.value})}/></label>
<label>هاتف العميل<input value={contract.customer_phone} onChange={e=>setContract({...contract,customer_phone:e.target.value})}/></label>
<label>البريد الإلكتروني للعميل<input type="email" value={contract.customer_email} onChange={e=>setContract({...contract,customer_email:e.target.value})}/></label>
<label>موقع المشروع<input value={contract.site_location} onChange={e=>setContract({...contract,site_location:e.target.value})}/></label>
<label>نسبة حجز الضمان %<input type="number" min="0" max="100" step=".01" value={contract.retention_percent} onChange={e=>setContract({...contract,retention_percent:e.target.value})}/></label>
<label className="cf-full">وصف نطاق العقد<input value={contract.contract_subject} onChange={e=>setContract({...contract,contract_subject:e.target.value})}/></label>
<label>الرصيد الافتتاحي المحصل شامل الضريبة<input type="number" min="0" step=".01" value={contract.opening_received} onChange={e=>setContract({...contract,opening_received:e.target.value})}/></label><label>تاريخ الرصيد الافتتاحي<input type="date" required={n(contract.opening_received)>0} max={today()} value={contract.opening_received_date} onChange={e=>setContract({...contract,opening_received_date:e.target.value})}/></label><small className="cf-full">الرصيد الافتتاحي لا يولد سند قبض. سجل الدفعات اللاحقة فقط بتاريخ يلي تاريخ الرصيد.</small><ContractAddendumSection value={contract.contract_addendum} onChange={value=>setContract(p=>({...p,contract_addendum:value}))} disabled={busy}/><ContractExtraFields value={contract} onChange={(key,value)=>setContract(p=>({...p,[key]:value}))}/><ProjectFields value={contract} onChange={(key,value)=>setContract(p=>({...p,[key]:value}))} includeStatus/>
<label className="cf-full">إرفاق العقد الأصلي (PDF أو صورة)<small>بعد الحفظ، يستخرج الذكاء الاصطناعي نسب الدفعات وشروطها ويعرضها في بنود الدفعات للمراجعة.</small><input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={e=>setInitialContractFile(e.target.files?.[0]||null)}/></label><DraftField className="cf-full" label="ملاحظات العقد" value={contract.notes} onChange={value=>setContract(p=>({...p,notes:value}))}/><button className="cf-primary" disabled={busy}>حفظ العقد</button></form></div></div>}
 </section>;
}




