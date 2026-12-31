// @ts-nocheck
'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {financeCompanyColor,financePayrollCompany,financeNoticeSponsorCompany,financeCompanyMatches,financeWorkflowGroups,financeChannelHistoryGroups,financeCompanyChannelArchive,financePaidRegisterGroups,filterFinanceReviewGroups,filterFinanceCompanyReview,filterFinanceEmployeeItems,financeDeductionTotals,financeVoucherEligible,payrollDeductionBreakdown,financeReviewSelectionKey,updateFinanceReviewSelection,selectedFinanceReviewItems} from '../lib/finance-disbursement.mjs';
import {financeProjectPayrollRegister,financeProjectMatches,financeProjectCities,financeSelectedProjectPayroll} from '../lib/finance-project-payroll.mjs';
import {financeFlowNavigation} from '../lib/finance-flow-navigation.mjs';
import {financeChannelProof,hasFinanceChannelEvidence,financePendingChannelAmount,channelAmount} from '../lib/finance-payment-channels.mjs';
import {deductionTypeLabel} from '../lib/deduction-types.mjs';
import {canonicalCompany,companyDisplayName} from '../lib/modules.mjs';
import {executiveWhatsAppPhone,noticeRecipientDraftMatches} from '../lib/finance-handoff-notice.mjs';
import {financeSplitAmounts,financeNoticeConfirmed,financeNoticeAccent} from '../lib/finance-review.mjs';
import {unpaidPayrollRows} from '../lib/dashboard-follow-up.mjs';
import {formatPayrollPayout} from '../lib/payroll-payout-rounding.mjs';
import {financeReviewAmounts} from '../lib/employee-finance-detail.mjs';
const financeMoney=c=>formatPayrollPayout(Number(c)/100,'en-US');
const amount=(row,key)=>Math.round(Number(row.data[key])*100);
const sum=groups=>groups.reduce((n,g)=>n+g.total,0);
const cardStyle={border:'1px solid #d8dfd9',borderRadius:10,padding:12,margin:'14px 0'};
// Keep company rows and their independent local filters lazy.
// Native disclosure preserves keyboard access and does not alter approval state.
function StatementsDisclosure({title,count,total,countLabel='شركة',totalLabel='الإجمالي (ر.س)',render,initiallyExpanded=false}){
 const [expanded,setExpanded]=useState(initiallyExpanded);
 return <details className="finance-statement-list" open={expanded} onToggle={e=>setExpanded(e.currentTarget.open)}>
  <summary className="finance-statements-heading"><span className="finance-heading-text"><strong>{title}</strong><small>{count} {countLabel}</small></span><span className="finance-heading-total"><small>{totalLabel}</small><strong dir="ltr">{financeMoney(total)}</strong></span><span className="finance-expand-mark" aria-hidden="true">{expanded?'−':'+'}</span></summary>
  {expanded&&<div className="finance-statements-body">{render()}</div>}
 </details>;
}
function CompanyDisclosure({company,name,logoUrl='',count,total,bank,cash,totalLabel='الإجمالي',render,initiallyExpanded=false,searchItems,searchIdentity,reviewGroup,reviewSelection}){
 const [expanded,setExpanded]=useState(initiallyExpanded),[companyQuery,setCompanyQuery]=useState(''),[companyKind,setCompanyKind]=useState('');
 const filterActive=Boolean(companyQuery.trim()||(reviewGroup&&companyKind));
 const visibleReviewGroup=useMemo(()=>expanded&&reviewGroup?(filterActive?filterFinanceCompanyReview(reviewGroup,companyQuery,companyKind):reviewGroup):null,[expanded,reviewGroup,companyQuery,companyKind,filterActive]);
 const visibleItems=useMemo(()=>reviewGroup?(visibleReviewGroup?.items||[]):expanded&&searchItems?filterFinanceEmployeeItems(searchItems,companyQuery,searchIdentity):searchItems,[reviewGroup,visibleReviewGroup,expanded,searchItems,companyQuery,searchIdentity]);
 const companyDeductionTotals=useMemo(()=>expanded&&reviewGroup?financeDeductionTotals(visibleItems):null,[expanded,reviewGroup,visibleItems]);
 const metrics=[['الموظفون',count],...(bank===undefined?[]:[['تحويل بنكي',financeMoney(bank)]]),...(cash===undefined?[]:[['كاش',financeMoney(cash)]]),[totalLabel,financeMoney(total)]];
 return <details className="finance-company-statement" open={expanded} style={{'--company-color':financeCompanyColor(company||name)}} onToggle={e=>setExpanded(e.currentTarget.open)}>
  <summary className="finance-company-heading"><strong className="finance-company-title" style={{display:'flex',alignItems:'center',gap:8}}>{logoUrl&&<img src={logoUrl} alt={'شعار '+name} style={{width:48,height:38,objectFit:'contain',background:'#fff',borderRadius:5}}/>}<span>{name}</span></strong><div className="finance-company-metrics">{metrics.map(([label,value])=><div key={label}><small>{label}</small><strong dir="ltr">{value}</strong></div>)}</div><span className="finance-expand-mark finance-company-toggle" aria-hidden="true">{expanded?'−':'+'}</span></summary>
  {expanded&&<div className="finance-company-contents">{reviewGroup?<>
 <div className="finance-deduction-filters"><label>بحث الموظف داخل الشركة<input type="search" placeholder="الاسم أو الرقم الوظيفي" value={companyQuery} onChange={e=>setCompanyQuery(e.target.value)}/></label><label>نوع الخصم في المسير<select value={companyKind} onChange={e=>setCompanyKind(e.target.value)}><option value="">جميع الموظفين</option><option value="with">عليهم سلف أو خصومات</option><option value="advance">خصم سلف هذا الشهر</option><option value="scheduled">خصومات مجدولة</option><option value="additional">خصم إضافي</option><option value="absence">الغياب والإيقاف</option><option value="other">خصومات أخرى (شاملة الإضافي)</option><option value="none">بدون خصومات</option><option value="invalid">خصومات تحتاج مراجعة</option></select></label></div>
 <div className="finance-filter-status"><small role="status">{visibleItems.length} من {reviewGroup.items.length} راتبًا · {visibleItems.filter(i=>i.canApprove).length} جاهزًا للاعتماد · {selectedFinanceReviewItems(visibleItems,reviewSelection||[]).length} محددًا من النتائج · صافي النتائج: {financeMoney(visibleReviewGroup.total)} ر.س</small>{filterActive&&<button type="button" onClick={()=>{setCompanyQuery('');setCompanyKind('')}}>مسح الفلاتر</button>}</div>
 <div className="finance-deduction-totals" aria-label="إجمالي خصومات النتائج داخل الشركة">{deductionFields.map(([key,label])=><div key={key}><small>{label}</small><strong dir="ltr">{loanMoney(companyDeductionTotals[key])}</strong></div>)}</div>
 {companyDeductionTotals.invalid>0&&<p role="alert">{companyDeductionTotals.invalid} راتبًا به خصومات غير صالحة؛ لا تدخل في إجماليات الخصومات أو الاعتماد حتى تصحيحها.</p>}
 {filterActive&&<small className="finance-action-help">التحديد والاعتماد يقتصران على النتائج الظاهرة داخل الشركة. كشوفات الطباعة تعرض الشركة كاملة.</small>}
</>:searchItems&&<div className="finance-company-search"><label>بحث الموظف<input type="search" placeholder={searchItems.some(item=>Object.hasOwn(item,'identityNumber'))?'اسم الموظف أو الرقم الوظيفي أو الإقامة':'اسم الموظف أو الرقم الوظيفي'} value={companyQuery} onChange={e=>setCompanyQuery(e.target.value)}/></label>{filterActive&&<><small role="status">{visibleItems.length} من {searchItems.length} · إجمالي الكشف لا يتغير</small><button type="button" onClick={()=>setCompanyQuery('')}>مسح البحث</button></>}</div>}{(reviewGroup||searchItems)&&filterActive&&!visibleItems.length?<p className="finance-action-help" role="status">{reviewGroup?'لا توجد رواتب مطابقة للفلاتر في هذه الشركة.':'لا يوجد موظف مطابق للبحث في هذه الشركة.'}</p>:render(visibleItems,filterActive)}</div>}
 </details>;
}
const CompactStatementStyles=()=> <style>{`
 .finance-channel-register{display:grid;gap:8px;min-width:0}
 .finance-channel-summary{display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:6px}
 .finance-channel-summary>div{padding:9px 12px;border:1px solid #dce4df;border-radius:7px;background:#fff;display:grid;gap:3px}
 .finance-channel-summary small,.finance-channel-table td small{color:#62736a;display:block;font-size:11px}
 .finance-channel-summary strong,.finance-channel-amount{font-variant-numeric:tabular-nums;font-weight:750;color:#263b32}
 .finance-channel-toolbar{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:5px 0}
 .finance-channel-table th,.finance-channel-table td{padding:5px 7px!important;line-height:1.4}
 .finance-channel-table input[type=checkbox]{width:19px!important;height:19px!important;min-width:19px!important;min-height:19px!important;accent-color:#476c55}
 .finance-channel-note{background:#faf8f1;border:1px solid #e1d8bd;border-radius:5px;padding:6px 9px;margin:0;color:#6b5426}
 .finance-channel-status{display:inline-block;padding:3px 7px;border-radius:5px;font-size:11px;font-weight:650;white-space:nowrap}
 .finance-channel-status.pending{background:#f5f7f6;color:#40564a}
 .finance-channel-status.blocked{background:#fff3df;color:#754912}
 .finance-channel-status.confirmed{background:#edf5ef;color:#2b6842}
 .finance-inline-pay{display:grid;gap:2px;min-width:88px;text-align:start;white-space:normal;font-variant-numeric:tabular-nums}
 .finance-inline-pay small{color:#52685b;overflow-wrap:anywhere;max-width:145px}
 .finance-deduction-cell{font-weight:700;color:#684620}
 .finance-employee-choice{display:flex!important;align-items:center;gap:5px;min-width:0;text-align:start;cursor:pointer}
 .finance-employee-choice>input[type=checkbox]{appearance:auto!important;accent-color:#234639;width:22px!important;height:22px!important;min-width:22px;min-height:22px;flex:0 0 auto;margin:0!important}
 .finance-employee-choice>span{display:grid;gap:1px;min-width:0;overflow-wrap:anywhere}
 .finance-employee-choice>span>small{display:block}
 .finance-selection-controls{display:flex;flex-wrap:wrap;gap:4px;align-items:center}
 .finance-review-breakdown{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;min-width:0}
 .finance-review-breakdown>div{display:grid;gap:2px;background:#f1f5f2;border:1px solid #d5e1d7;border-radius:6px;padding:6px;min-width:0}
 .finance-review-breakdown>div strong{font-variant-numeric:tabular-nums}
 .finance-review-deductions .finance-advance-details{margin-top:8px}
 @media(max-width:760px){.finance-company-contents .finance-responsive td.finance-review-deductions{grid-column:1/-1}}
 .finance-advance-details{display:grid;gap:4px;min-width:0;text-align:start;white-space:normal}
 .finance-advance-details>button{font-size:12px;padding:4px 8px;color:#29483b;background:#edf4ef;border:1px solid #b9cfc0;border-radius:6px;text-align:center;min-width:0;max-width:100%}
 .finance-advance-panel{display:grid;gap:5px;min-width:0;text-align:start}
 .finance-advance-panel>small,.finance-advance-card small{color:#52685b}
 .finance-advance-card{border:1px solid #d1ded3;border-radius:7px;background:#f5f8f6;padding:6px;min-width:0}
 .finance-advance-title{display:flex;gap:5px;justify-content:space-between;flex-wrap:wrap;align-items:center;margin-bottom:4px;overflow-wrap:anywhere}
 .finance-advance-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(110px,100%),1fr));gap:4px}
 .finance-advance-grid>div{background:white;border:1px solid #dce6df;border-radius:5px;padding:4px;display:grid;gap:2px;min-width:0;overflow-wrap:anywhere}
 .finance-advance-grid strong{font-size:12px;text-align:start}
 .finance-advance-cell:has(.finance-advance-panel){min-width:240px}
 @media(max-width:760px){.finance-company-contents .finance-responsive td.finance-advance-cell:has(.finance-advance-panel){grid-column:1/-1;min-width:0!important}}

.finance-statement-list,.finance-company-statement{border:1px solid #cfddd0;border-radius:6px;margin:3px 0;background:#fff;min-width:0;max-width:100%;overflow:hidden}
.finance-statement-list{border-color:#d9c799}
.finance-statement-list summary,.finance-company-statement summary{list-style:none;cursor:pointer;box-sizing:border-box}
.finance-statement-list summary::-webkit-details-marker,.finance-company-statement summary::-webkit-details-marker{display:none}
.finance-statement-list>summary::marker,.finance-company-statement>summary::marker{content:""}
.finance-statements-heading{display:grid;grid-template-columns:minmax(0,1fr) auto 20px;gap:6px;align-items:center;background:#f5f7f6;color:#263b32;border-inline-start:3px solid #b29a5e;padding:3px 8px;min-height:30px;font-size:12px;line-height:1.3}
.finance-heading-text,.finance-heading-total{display:flex;align-items:center;flex-wrap:wrap;gap:4px;min-width:0}
.finance-heading-total{justify-content:flex-end;text-align:left}
.finance-heading-text small,.finance-heading-total small{color:#6f5d3d;font-size:11px}
.finance-heading-total strong,.finance-company-metrics strong{font-variant-numeric:tabular-nums;white-space:nowrap}
.finance-expand-mark{display:grid;place-items:center;border:1px solid currentColor;border-radius:4px;width:18px;height:18px;line-height:1;font-size:14px;font-weight:600}
.finance-statements-body{padding:4px;display:grid;gap:3px}
.finance-statements-body>.finance-company-statement,.finance-deduction-layout>.finance-company-statement{margin:0}
.finance-company-statement>.finance-company-heading{display:grid;grid-template-columns:minmax(170px,1fr) minmax(0,auto) 20px;align-items:center;gap:6px;padding:3px 8px;min-height:30px;box-sizing:border-box;background:#fff;border-inline-start:3px solid #9bbca3;border-inline-start-color:color-mix(in srgb,var(--company-color,#234639) 25%,#9bbca3);color:#29483b;font-size:12px;line-height:1.3}
.finance-company-title{display:block;min-width:0;font-weight:700;line-height:1.3;font-size:12px;overflow-wrap:anywhere;color:inherit}
.finance-company-metrics{display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:4px;min-width:0}
.finance-company-metrics>div{display:flex;align-items:center;justify-content:space-between;gap:5px;background:rgba(255,255,255,.68);border:1px solid #d2e1d5;border-radius:4px;padding:1px 5px;min-width:0;max-width:100%;box-sizing:border-box}
.finance-company-metrics small{font-size:11px;color:#52685b;line-height:1.3}
.finance-company-metrics strong{font-size:12px;line-height:1.3;color:#243c33;text-align:left}
.finance-company-metrics>div:last-child{background:#f5faf6;border-color:#c5d9c8;color:#29483b}
.finance-company-metrics>div:last-child small,.finance-company-metrics>div:last-child strong{color:inherit}
.finance-company-toggle{justify-self:end}
.finance-company-contents{padding:4px;min-width:0;max-width:100%}
.finance-company-contents .table-wrap{overflow-x:auto;max-width:100%;margin-top:3px}
.finance-company-contents table.finance-responsive thead th{background:#f5f7f6!important;color:#263b32!important;border-color:#dce4df!important}
.finance-company-search{display:flex;align-items:end;flex-wrap:wrap;gap:5px;margin:0 0 5px;padding:3px 0}
.finance-company-search label{display:flex;align-items:center;flex-wrap:wrap;gap:5px;font-size:12px;color:#3b5043;min-width:min(100%,270px)}
.finance-company-search input{min-width:0;flex:1;min-height:30px;padding:3px 7px;font-size:12px}
.finance-company-search small{font-size:11px;color:#52685b;align-self:center}
.finance-company-search button{min-height:30px;padding:3px 7px;font-size:12px}
@media(max-width:760px){.finance-company-search label{width:100%}}

.finance-company-contents table.finance-responsive th,.finance-company-contents table.finance-responsive td{height:auto!important;min-height:0!important;padding:3px 5px!important;line-height:1.3!important;vertical-align:middle!important;font-size:12px!important}
.finance-company-contents table.finance-responsive tr{height:auto!important;min-height:0!important}
.finance-company-contents table.finance-responsive td:not(.finance-person):not(.finance-actions){font-variant-numeric:tabular-nums}
.finance-company-contents table.finance-responsive tbody tr:nth-child(even){background:#f6f8f7}
.finance-company-contents table.finance-responsive tbody tr:hover{background:#edf3ef}
.finance-company-contents table.finance-responsive td small{font-size:11px;line-height:1.3}
.finance-company-contents table.finance-responsive button{min-height:28px!important;padding:2px 5px!important;line-height:1.3!important;font-size:12px!important;white-space:normal}
.finance-statement-list summary:focus-visible,.finance-company-statement summary:focus-visible{outline:3px solid #c9ad65;outline-offset:-3px}
.finance-statement-list[open]>.finance-statements-heading{background:#f5f7f6;border-inline-start-color:#b2975e;box-shadow:inset 0 -1px #dce4df;color:#263b32}
.finance-company-statement[open]>.finance-company-heading{background:#edf3ee;box-shadow:inset 0 -1px #c7d6ca;color:#263b32}
.finance-statement-list[open]>.finance-statements-heading .finance-expand-mark{background:#80632e;color:#fff;border-color:#80632e}
.finance-company-statement[open]>.finance-company-heading .finance-expand-mark{background:#e9eeeb;color:#40564a;border-color:#c7d6ca}
.finance-disbursement-workspace .finance-review-pane{border:1px solid #ded4b9;border-radius:8px;padding:6px;margin:5px 0;background:#fff;min-width:0}
.finance-disbursement-workspace .finance-review-heading{font-size:14px;line-height:1.3;margin:0 0 5px;color:#6b5126}
.finance-disbursement-workspace .finance-review-pane>.finance-statement-list{margin:0 0 3px}
.finance-disbursement-workspace .finance-phase-tabs button .payroll-tab-count{background:#e9eeeb;color:#40564a}
.finance-disbursement-workspace .finance-phase-tabs button{padding:6px 9px;line-height:1.4;font-size:13px}
.finance-flow-shell{container-type:inline-size;min-width:0;background:#fff;border:1px solid #e0dcd2;border-radius:11px;padding:12px 14px;margin:8px 0 10px;box-shadow:0 2px 8px #282a2410}
.finance-flow-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px}
.finance-flow-heading h3{font-size:16px!important;margin:0;color:#363329!important;font-weight:800;line-height:1.5}
.finance-flow-start{display:flex;align-items:center;gap:7px;max-width:100%;padding:5px 9px;border-radius:6px;background:#faf5e9;border:1px solid #dbc79a;color:#684d20;font-size:12px;font-weight:750}
.finance-flow-start::before{content:"";width:7px;height:7px;border-radius:50%;background:#987538;flex:none}
.finance-disbursement-workspace .finance-phase-tabs{display:grid!important;grid-template-columns:minmax(0,1fr) 24px minmax(0,1.05fr) 24px minmax(0,1.42fr) 24px minmax(0,1.05fr)!important;align-items:stretch;gap:7px!important;margin:0!important;direction:rtl}
.finance-flow-step{display:flex;flex-direction:column;gap:7px;padding:9px;border:1px solid #e4dfd5;border-radius:9px;background:#fcfbf8;min-width:0}
.finance-flow-step[data-active="true"]{border-color:#b99a5c;box-shadow:inset 0 0 0 1px #b99a5c;background:#fbf7ee}
.finance-flow-step-title{display:flex;align-items:center;gap:7px;font-size:12px;font-weight:750;color:#4d504d;line-height:1.35}
.finance-step-index{display:grid;place-items:center;width:24px;height:24px;flex:none;border-radius:6px;background:#505255;color:#fff;font-size:12px;font-weight:800;font-variant-numeric:tabular-nums}
.finance-flow-step[data-active="true"] .finance-step-index{background:#987538}
.finance-flow-step .finance-flow-button{display:flex!important;justify-content:space-between!important;align-items:center;gap:6px;flex:1 1 auto!important;min-width:0;width:100%;min-height:46px!important;padding:7px 9px!important;border:1px solid #e0d6c2;border-radius:7px;background:#fff;color:#363329;box-shadow:none;text-align:right;white-space:normal;line-height:1.35!important}
.finance-flow-step .finance-flow-button[aria-pressed="true"]{border-color:#c9ae73;background:#e8d6ac;color:#493920;box-shadow:inset 0 -2px #987538}
.finance-flow-button .finance-flow-label{font-weight:750;min-width:0;overflow-wrap:anywhere}
.finance-flow-button .finance-flow-label small{display:block;margin-top:3px;font-size:11px;color:#625c50;font-weight:500;line-height:1.4}
.finance-flow-button .payroll-tab-count{min-width:24px;text-align:center;padding:3px 6px;border-radius:5px;font-size:11px;flex:none;font-weight:750;font-variant-numeric:tabular-nums}
.finance-flow-channels{display:grid;grid-template-columns:minmax(0,1fr);gap:5px;flex:1}
.finance-flow-channels .finance-flow-button{min-height:38px!important}
.finance-flow-arrow{display:grid;place-items:center;min-width:0;color:#8e774d;font-weight:700;font-size:22px;line-height:1}
.finance-flow-bottom{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:10px;padding:9px 10px;border:1px solid #e8e3d8;border-inline-start:3px solid #b2975e;border-radius:6px;background:#faf9f6}
.finance-flow-current{min-width:0;flex:1}
.finance-flow-current strong{display:block;font-size:13px;font-weight:750;color:#363329}
.finance-flow-current p{font-size:12px;color:#635e54;margin:3px 0 0;line-height:1.65}
.finance-flow-followup{flex:none;display:flex!important;align-items:center;justify-content:center;gap:8px;border:1px solid #d9d5cb!important;background:#fff!important;color:#363329!important;padding:7px 10px!important;font-size:12px!important;border-radius:7px;min-height:37px!important}
.finance-flow-followup[aria-pressed="true"]{background:#e8d6ac!important;border-color:#c9ae73!important;color:#493920!important;box-shadow:inset 0 -2px #987538!important}
.finance-flow-followup .payroll-tab-count{padding:2px 6px;border-radius:4px;background:#f0eee8;color:#493920;font-weight:750}
.finance-flow-followup:focus-visible{outline:2px solid #987538!important;outline-offset:2px}
.finance-flow-prepare{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin:9px 0}
.finance-flow-prepare-card{border:1px solid #e0dcd2;border-radius:8px;padding:10px;background:#fff;min-width:0;display:flex;flex-direction:column;gap:8px}
.finance-flow-prepare-card>div:first-child{display:flex;justify-content:space-between;align-items:center;gap:7px;flex-wrap:wrap}
.finance-flow-prepare-card strong{color:#363329;font-size:13px}
.finance-flow-prepare-card small{color:#6b6255;font-size:12px}
.finance-flow-prepare-actions{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.finance-flow-prepare-actions button{flex:1 1 auto;min-height:38px;font-size:12px}
@media(max-width:1140px){.finance-disbursement-workspace .finance-phase-tabs{grid-template-columns:minmax(0,1fr) 18px minmax(0,1fr) 18px minmax(0,1.28fr) 18px minmax(0,1fr)!important;gap:5px!important}.finance-flow-step{padding:6px}.finance-flow-step-title{font-size:11px}.finance-flow-button .finance-flow-label small{font-size:10px}.finance-flow-step .finance-flow-button{padding:6px!important}}
@media(max-width:850px){.finance-disbursement-workspace .finance-phase-tabs{grid-template-columns:1fr!important;gap:5px!important}.finance-flow-step{padding:8px}.finance-flow-arrow{transform:rotate(-90deg);font-size:20px;height:19px}.finance-flow-channels{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}.finance-flow-bottom{align-items:stretch;flex-direction:column;gap:8px}.finance-flow-followup{align-self:flex-start}.finance-flow-prepare{grid-template-columns:1fr}.finance-flow-shell{padding:10px}}
@container (max-width:820px){.finance-disbursement-workspace .finance-phase-tabs{grid-template-columns:1fr!important;gap:5px!important}.finance-flow-arrow{transform:rotate(-90deg);height:19px}.finance-flow-channels{grid-template-columns:repeat(2,minmax(0,1fr))}.finance-flow-bottom{align-items:stretch;flex-direction:column}.finance-flow-followup{align-self:flex-start}}
@container (max-width:410px){.finance-flow-channels{grid-template-columns:1fr}}
@media(max-width:480px){.finance-flow-channels{grid-template-columns:1fr}.finance-flow-heading h3{font-size:15px!important}.finance-flow-start{font-size:11px}.finance-flow-step .finance-flow-button{min-height:41px!important}}
.finance-disbursement-workspace .finance-phase-tabs button:disabled{background:#f1f3f2!important;border-color:#dce4df!important;color:#68796f!important;opacity:1;box-shadow:none!important;cursor:not-allowed}
 .finance-disbursement-workspace .finance-phase-tabs button:disabled .payroll-tab-count{background:#e9eeeb;color:#68796f}
.finance-disbursement-workspace .finance-phase-tabs button:focus-visible{outline:2px solid #50765b;outline-offset:2px}
.finance-disbursement-workspace>.payroll-own-summary{gap:6px;margin:5px 0}
.finance-disbursement-workspace>.payroll-own-summary>div{padding:6px 9px;min-height:0;gap:3px;background:#fff;border-color:#e0dcd2}
.finance-disbursement-workspace>.payroll-own-summary>div:nth-child(3){background:#f8f5ee;border-color:#d7c9a6;border-inline-start:3px solid #b2975e}
.finance-disbursement-workspace>.payroll-own-summary>div small{font-size:12px}
.finance-disbursement-workspace>.payroll-own-summary>div strong{font-size:14px}
.finance-disbursement-workspace .finance-notice-workspace{padding:15px;border-radius:10px}
.finance-disbursement-workspace .finance-notice-title{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.finance-disbursement-workspace .finance-notice-title h3{margin:0;color:#765b2c}
.finance-disbursement-workspace .finance-notice-preview,.finance-disbursement-workspace .finance-notice-contacts{border:1px solid #d9dfd7;border-radius:8px;padding:10px;margin:9px 0;background:#fafbf9}
.finance-disbursement-workspace .finance-notice-preview{border-color:#d9caa5;background:#f9f6ec}
.finance-disbursement-workspace .finance-notice-help{font-size:12px;margin:5px 0;color:#485c4e}
.finance-disbursement-workspace .finance-notice-recipient{border:1px solid #d4dfd6;border-radius:7px;margin:6px 0;padding:6px 9px;background:#edf4ee;min-width:0}
.finance-disbursement-workspace .finance-notice-recipient legend{font-size:12px;font-weight:700;color:#344b3f;padding:0 4px}
.finance-disbursement-workspace .finance-notice-recipient-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,.8fr) auto;align-items:end;gap:7px}
.finance-disbursement-workspace .finance-notice-recipient-grid label{font-size:12px;min-width:0}
.finance-disbursement-workspace .finance-notice-recipient-grid input{width:100%;min-width:0}
.finance-disbursement-workspace .finance-notice-recipient-grid button{min-height:34px;white-space:nowrap}
.finance-disbursement-workspace .finance-notice-actions{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:8px}
.finance-disbursement-workspace .finance-notice-confirm{border-top:1px solid #d9dfd7;padding-top:9px}
@media(max-width:600px){.finance-disbursement-workspace .finance-notice-recipient-grid{grid-template-columns:1fr}.finance-disbursement-workspace .finance-notice-recipient-grid button{justify-self:start}.finance-disbursement-workspace .finance-notice-workspace{padding:10px}}
.finance-disbursement-workspace .finance-notice-toolbar{display:flex;justify-content:flex-end;align-items:center;flex-wrap:wrap;gap:5px;margin:4px 0}
.finance-disbursement-workspace .finance-notice-toolbar button{min-height:33px;padding:4px 10px;line-height:1.3;font-size:12px;white-space:normal}
.finance-disbursement-workspace .finance-notice-toolbar .finance-whatsapp-action{background:#e2eee4;color:#29483b;border-color:#b2cbb7;font-weight:700}
 .finance-disbursement-workspace .finance-notice-toolbar .finance-whatsapp-action[data-notice-state="pending"]{background:#b91c1c;color:#fff;border-color:#991b1b}
 .finance-disbursement-workspace .finance-notice-toolbar .finance-whatsapp-action[data-notice-state="confirmed"]{background:#15803d;color:#fff;border-color:#166534}
 .finance-disbursement-workspace .finance-notice-toolbar .finance-whatsapp-action[data-notice-state="empty"]{background:#e5e7eb;color:#374151;border-color:#d1d5db}
.finance-disbursement-workspace .finance-notice-toolbar .finance-whatsapp-action:disabled{opacity:.55;cursor:not-allowed}
.finance-action-help{color:#52685b;font-size:12px;margin:4px 0 8px}
.finance-company-actions{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));gap:5px;margin:0 0 5px}
.finance-company-actions button{white-space:normal;min-height:29px;padding:3px 6px;font-size:12px}
.finance-responsive td[data-label]{overflow-wrap:anywhere}
.finance-deduction-layout{display:grid;gap:5px;min-width:0}
.finance-deduction-totals{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px}
.finance-deduction-totals>div{background:#f5f6f3;border:1px solid #dce3dc;border-radius:6px;padding:3px 5px;min-width:0;display:grid;gap:1px}
.finance-deduction-totals small{color:#52685b;font-size:12px}
.finance-deduction-totals>div:nth-child(1){background:#eef4f1;border-color:#d7e4db}
.finance-deduction-totals>div:nth-child(2){background:#eef2f7;border-color:#dce2eb}
.finance-deduction-totals>div:nth-child(3){background:#f7f1e9;border-color:#e9dfd0}
.finance-deduction-totals>div:nth-child(4){background:#f3f0f5;border-color:#e5dfeb}
.finance-disbursement-workspace button.finance-approval-action:not(:disabled){background:#80632e;border-color:#80632e;color:#fff;font-weight:700}
.finance-disbursement-workspace button.finance-approval-action:hover:not(:disabled){background:#6d5225;border-color:#6d5225;color:#fff}
.finance-disbursement-workspace button.finance-approval-action[aria-pressed="true"]:not(:disabled){background:#d4e4d6;border-color:#608267;color:#234639}
.finance-deduction-totals strong{font-variant-numeric:tabular-nums;text-align:right;white-space:nowrap;font-size:clamp(12px,3vw,15px)}
.finance-deduction-totals>div:last-child{background:#e8f0eb;border-color:#cbdccf;color:#234639}
.finance-deduction-filters{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:8px;align-items:end}
.finance-deduction-filters label,.finance-deduction-filters input,.finance-deduction-filters select{min-width:0;width:100%;box-sizing:border-box}
.finance-filter-status{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;min-width:0;color:#52685b}
.finance-filter-status button{min-height:30px;font-size:12px}
.finance-deduction-cell{color:#805115;font-weight:700}
@media(max-width:920px){
 .finance-company-statement>.finance-company-heading{grid-template-columns:minmax(0,1fr) 20px;gap:3px;padding:4px 7px}
 .finance-company-title{grid-column:1;grid-row:1}
 .finance-company-toggle{grid-column:2;grid-row:1}
 .finance-company-metrics{grid-column:1/-1;grid-row:2;justify-content:flex-start}
 .finance-company-metrics>div{flex:0 1 auto;gap:6px}
}
@media(max-width:760px){
 .finance-deduction-totals{grid-template-columns:repeat(2,minmax(0,1fr))}
 .finance-deduction-totals>div:last-child{grid-column:1/-1}
 .finance-deduction-filters{grid-template-columns:minmax(0,1fr)}
 .finance-statements-heading{grid-template-columns:minmax(0,1fr) auto 20px;padding:4px 7px}
 .finance-heading-text strong{font-size:12px}
 .finance-heading-total strong{font-size:12px}
 .finance-company-metrics strong{font-size:12px}
 .finance-company-contents .finance-responsive{display:block;width:100%!important;min-width:0!important;border:0}
 .finance-company-contents .finance-responsive thead{position:absolute;width:1px;height:1px;padding:0;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap}
 .finance-company-contents .finance-responsive tbody{display:grid;gap:8px;width:100%;min-width:0}
 .finance-company-contents .finance-responsive tr{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));background:#fff;border:1px solid #cddcd1;border-radius:7px;padding:5px;gap:3px;min-width:0;max-width:100%;box-shadow:none}
 .finance-company-contents .finance-responsive td{display:flex;flex-direction:column;gap:2px;min-width:0!important;max-width:100%;width:auto!important;text-align:right!important;border:0!important;padding:3px 4px!important;white-space:normal!important;position:static!important}
 .finance-company-contents .finance-responsive td[data-label]::before{content:attr(data-label);font-size:11px;line-height:1.25;color:#52685b;font-weight:500}
 .finance-company-contents .finance-responsive td.finance-person,.finance-company-contents .finance-responsive td.finance-actions{grid-column:1/-1}
 .finance-company-contents .finance-responsive td.finance-select{grid-column:1/-1;flex-direction:row;align-items:center;justify-content:space-between;background:#edf4ef;border-radius:6px}
 .finance-company-contents .finance-responsive td.finance-select input{width:20px;height:20px;min-width:20px;margin:0}
 .finance-company-contents .finance-responsive td.finance-actions>div{display:grid!important;grid-template-columns:repeat(auto-fit,minmax(min(100%,120px),1fr));gap:6px}
 .finance-company-contents .finance-responsive td.finance-actions button{width:100%;min-height:36px!important}
 .finance-company-actions button{min-height:36px}
 .finance-disbursement-workspace .finance-notice-toolbar button{min-height:36px}
}
`}</style>;
const deductionMoney=c=>c===null?'يحتاج مراجعة':financeMoney(c);
const deductionFields=[['advance','خصم السلف'],['scheduled','خصومات مجدولة'],['absence','الغياب والإيقاف'],['other','خصومات أخرى'],['total','إجمالي الخصومات']];

// Fetch only when the reviewer asks for a specific salary, without opening the editor.
const loanMoney=c=>Number.isSafeInteger(c)?(c/100).toLocaleString('en-US',{maximumFractionDigits:2})+' ر.س':'—';
// Direct, read-only amounts for the actual month/revision under review; no additional requests.
function FinanceGrossAmounts({row}){
 const m=financeReviewAmounts(row);
 return <div className="finance-inline-pay"><strong dir="ltr">{loanMoney(m.gross)}</strong><small>إضافات: {loanMoney(m.add)}</small><small>قبل الخصم: <b dir="ltr">{loanMoney(m.earned)}</b></small></div>;
}
function FinanceOtherDeductions({row}){
 const m=financeReviewAmounts(row);
 return <div className="finance-inline-pay"><strong dir="ltr">{loanMoney(m.otherOnly)}</strong>{m.otherOnly===null&&<small role="status">يتطلب مطابقة الخصومات</small>}{Number(m.additional)>0&&row.data?.finance_additional_deduction_note&&<small title={String(row.data.finance_additional_deduction_note)}>سبب الإضافي: {String(row.data.finance_additional_deduction_note)}</small>}</div>;
}
const loanStates={applied:'خصم هذا المسير',deferred:'مؤجلة هذا الشهر',future:'لم يحن الاستحقاق',manual:'غير مجدولة',not_applied:'لا خصم هذا الشهر',refund_due:'فرق لصالح الموظف — بانتظار التسوية'};
function FinanceEmployeeCheckbox({name,number,company,checked,disabled,onChange}){
 return <label className="finance-employee-choice"><input type="checkbox" aria-label={'تحديد '+name} checked={checked} disabled={disabled} onChange={onChange}/><span><strong>{name}</strong><small>{number||'—'}{company?' · '+company:''}</small></span></label>;
}
function FinanceLoanTotals({review,loading=false}){
 const totals=review?.totals,valid=Boolean(review?.complete&&totals);
 return <section aria-label="إجمالي السلف المصروفة والمسدد والمتبقي" style={{margin:'8px 0'}}>
 <div className="finance-deduction-totals" style={{gridTemplateColumns:'repeat(3,minmax(0,1fr))'}}>
 {[[ 'إجمالي أصل السلف المصروفة',totals?.original_cents],['إجمالي المسدد فعليًا',totals?.repaid_cents],['الرصيد المتبقي',totals?.balance_cents]].map(([label,value])=><div key={label}><small>{label}</small><strong dir="ltr">{valid?loanMoney(value):'—'}</strong></div>)}
 </div>
 {loading?<small role="status">جارٍ التحقق من إجمالي السلف…</small>:valid?<small>{totals.open_count} سلفة برصيد قائم من أصل {totals.total_count} سلفة مصروفة. قسط المسير لا يعتبر سدادًا قبل الصرف.</small>:<small role="status">تعذر التحقق من إجمالي السلف؛ أعد تحميل البيانات.</small>}
 </section>;
}
function FinanceAdvanceDetails({row,onLoad,saving,enabled=true,showAmount=false,includeScheduled=false,scheduledOnly=false,autoOpen=false}){
 const [open,setOpen]=useState(false),[result,setResult]=useState(null),[scheduledResult,setScheduledResult]=useState(null),[error,setError]=useState(''),[loading,setLoading]=useState(false);
 const busy=useRef(false),autoStarted=useRef(false);
 const detailLabel=scheduledOnly?'الخصومات المجدولة':includeScheduled?'السلف والخصومات':'السلف',wantScheduled=includeScheduled||scheduledOnly;
 const loadDetails=async()=>{
  if(saving||busy.current||!onLoad||!enabled)return;
  busy.current=true;setOpen(true);setLoading(true);setResult(null);setScheduledResult(null);setError('');
  try{
   const response=await onLoad(row,{action:'finance_schedule_options',review_only:true,...(wantScheduled?{include_scheduled:true}:{})});
   if(!response?.advance_review)throw Error(response?.error||'تعذر تحميل تفاصيل السلف. حدّث المسير وحاول مرة أخرى.');
   if(wantScheduled&&!response.scheduled_review)throw Error('تعذر تحميل سجل الخصومات المجدولة. حدّث الصفحة وأعد المحاولة.');
   setResult(response.advance_review);setScheduledResult(response.scheduled_review||null);
  }catch(e){setError(e.message||('تعذر تحميل تفاصيل '+detailLabel));}
  finally{busy.current=false;setLoading(false);}
 };
 const toggle=()=>{if(open){setOpen(false);setResult(null);setScheduledResult(null);setError('');return;}void loadDetails();};
 useEffect(()=>{if(autoOpen&&!saving&&enabled&&!autoStarted.current&&onLoad){autoStarted.current=true;void loadDetails();}},[autoOpen,saving,enabled,onLoad]);
 return <div className="finance-advance-details" dir="rtl">
  {showAmount&&<strong>{loanMoney(payrollDeductionBreakdown(row)[scheduledOnly?'scheduled':'advance'])}</strong>}
  {enabled&&<button type="button" aria-expanded={open} disabled={loading||!open&&saving} onClick={toggle}>{(open?'إخفاء تفاصيل ':'عرض تفاصيل ')+detailLabel}</button>}
  {open&&<div className="finance-advance-panel" aria-live="polite">
   {loading&&<small role="status">جارٍ تحميل سجل {detailLabel}…</small>}
   {error&&<p role="alert">{error}</p>}
   {result&&!scheduledOnly&&<>
    {includeScheduled&&<strong>سجل السلف</strong>}<FinanceLoanTotals review={result}/>
    {!result.complete&&<p role="alert">لم تتطابق تفاصيل السلف المتاحة مع مبلغ خصم المسير. راجع سجل السلف قبل الاعتماد.</p>}
    {result.details.length===0?<small>{result.complete?'لا توجد سلف مصروفة برصيد متبقٍ لهذا الموظف ضمن نطاقك.':'تعذر تحديد السلف المرتبطة بهذا المسير.'}</small>:<>
      {result.details.map((p,i)=><div key={p.id} className="finance-advance-card"><div className="finance-advance-title"><strong>{p.document||'سلفة '+(i+1)}</strong><small>{p.date||''} · {loanStates[p.state]||'للمراجعة'}</small></div>
       <div className="finance-advance-grid">{[['أصل السلفة',p.original_cents],['المسدد فعليًا',p.repaid_cents],['الرصيد الحالي',p.balance_cents],['خصم هذا المسير',p.current_cents],['الرصيد المتوقع بعد الصرف',p.projected_balance_cents]].map(([label,cents])=><div key={label}><small>{label}</small><strong dir="ltr">{loanMoney(cents)}</strong></div>)}</div>
       {p.cost_company&&<small style={{display:'block'}}>شركة تحميل السلفة الحالية: {companyDisplayName(p.cost_company)}{[p.cost_project_code,p.cost_project_name].filter(Boolean).length?' · '+[p.cost_project_code,p.cost_project_name].filter(Boolean).join(' — '):''}</small>}{p.first_month&&<small>بداية الاستقطاع: {p.first_month}</small>}
      </div>)}
      <small>الرصيد المتوقع لا يعد سدادًا فعليًا قبل توثيق صرف الراتب.</small>
    </>}
   </>}
   {scheduledResult&&<><strong>سجل الخصومات المجدولة</strong>{!scheduledResult.complete&&<p role="alert">لم تتطابق تفاصيل الجدولة مع خصم المسير؛ راجع سجل الخصومات.</p>}{scheduledResult.details.length===0?<small>{scheduledResult.complete?'لا توجد خصومات مجدولة معتمدة برصيد متبقٍ.':'تعذر مطابقة الخصومات المجدولة.'}</small>:scheduledResult.details.map((p,i)=><div className="finance-advance-card" key={p.id}><div className="finance-advance-title"><strong>{deductionTypeLabel(p.deduction_type)}{p.document?' · '+p.document:''}</strong><small>{p.date||''} · {loanStates[p.state]||'للمراجعة'}</small></div>{p.notes&&<small>السبب: {p.notes}</small>}<div className="finance-advance-grid">{[['إجمالي الخصم المعتمد',p.original_cents],['المخصوم فعليًا وفق سجل الجدولة',p.repaid_cents],['المتبقي قبل المسير',p.balance_cents],['خصم هذا الشهر',p.current_cents],['المتبقي المتوقع',p.projected_balance_cents],...(p.refund_due_cents>0?[['فرق لصالح الموظف للتسوية',p.refund_due_cents]]:[])].map(([label,cents])=><div key={label}><small>{label}</small><strong dir="ltr">{loanMoney(cents)}</strong></div>)}</div>{p.first_month&&<small>بداية الاستقطاع: {p.first_month}</small>}</div>)}<small>القسط الظاهر في المسير لا يعد سدادًا فعليًا.</small></>}
  </div>}

 </div>;
}

// Project lookup is independent of payment selection and does not change the active workflow.
function FinanceProjectPayrollSearch({rows,paidRows,historyRows,projects,month,company,identity,companyFor}){
 const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[city,setCity]=useState(''),[selected,setSelected]=useState([]);
 const register=useMemo(()=>open?financeProjectPayrollRegister({rows,paidRows,historyRows,projects,month,company,identity,companyFor}):[],[open,rows,paidRows,historyRows,projects,month,company,identity,companyFor]);
 const cities=financeProjectCities(register);
 const options=register.filter(p=>financeProjectMatches(p,query,city));
 const summary=useMemo(()=>financeSelectedProjectPayroll(register,selected),[register,selected]);
 const selection=new Set(selected),allVisible=options.length>0&&options.every(p=>selection.has(p.id));
 const toggleProject=id=>setSelected(previous=>previous.includes(id)?previous.filter(value=>value!==id):[...previous,id]);
 const toggleVisible=()=>setSelected(previous=>{const ids=new Set(previous);for(const p of options){if(allVisible)ids.delete(p.id);else ids.add(p.id);}return [...ids];});
 const money=value=>value===null?'—':new Intl.NumberFormat('en-US',{minimumFractionDigits:0,maximumFractionDigits:2}).format(value/100);
 const status=label=>label==='مصروف'?'confirmed':label==='غير متطابق'?'blocked':'pending';
 return <section className="finance-project-search" aria-label="بحث الرواتب حسب المشروع" style={{margin:'8px 0',background:'#fff',border:'1px solid #dedfdd',borderRadius:7,padding:8}}>
  <button type="button" aria-expanded={open} onClick={()=>setOpen(v=>!v)} style={{fontWeight:800}}>{open?'إغلاق بحث الرواتب حسب المشروع':'بحث الرواتب حسب المشروع · التحويل والكاش'}</button>
  {open&&<div className="finance-project-search-body">
   <div className="finance-project-filters"><label>المدينة / الموقع<select value={city} onChange={e=>setCity(e.target.value)}><option value="">جميع المدن</option>{cities.map(name=><option key={name} value={name}>{name}</option>)}</select></label><label>اسم المشروع أو رمزه<input type="search" value={query} placeholder="ابحث باسم المشروع أو رمز التكلفة" onChange={e=>setQuery(e.target.value)}/></label></div>
   <fieldset className="finance-project-picker"><legend>اختيار المشاريع</legend>
    <div className="finance-project-picker-toolbar"><strong>المحدد: {summary.groups.length} مشروع</strong><span aria-live="polite">{options.length} نتيجة</span><div className="finance-project-picker-actions"><button type="button" disabled={!options.length} onClick={toggleVisible}>{allVisible?'إلغاء تحديد نتائج البحث':'تحديد نتائج البحث'}</button><button type="button" disabled={!selected.length} onClick={()=>setSelected([])}>مسح التحديد</button></div></div>
    <div className="finance-project-options">{options.map(p=><label key={p.id} className="finance-project-option" data-selected={selection.has(p.id)}><input type="checkbox" checked={selection.has(p.id)} onChange={()=>toggleProject(p.id)} aria-label={'اختيار مشروع '+p.name+' '+p.code}/><span><strong>{p.name}</strong><small>{[p.city,p.code,p.company].filter(Boolean).join(' · ')}</small></span></label>)}{!options.length&&<p role="status">لا توجد مشاريع مطابقة للبحث في الشركة والشهر المحددين.</p>}</div>
   </fieldset>
   {summary.groups.length>0&&<div className="finance-project-selected" aria-label="المشاريع المحددة">{summary.groups.map(p=><button type="button" key={p.id} onClick={()=>toggleProject(p.id)} aria-label={'إلغاء اختيار '+p.name+' '+p.code}>{p.name}{p.code?' · '+p.code:''}<span aria-hidden="true">×</span></button>)}</div>}
   <small>الرواتب المحالة للمالية والموثقة لشهر {month} حسب تحميل المشروع المحفوظ في المسير. يبقى اختيارك محفوظًا عند تغيير البحث أو المدينة؛ كل موظف يظهر بنصيبه المحمّل دون تكرار المبالغ.</small>
   {!summary.groups.length?<p role="status">حدد مشروعًا أو أكثر لعرض إجماليات الرواتب وتفاصيلها.</p>:<>
   <strong className="finance-project-selection-title">إجماليات رواتب المشاريع المحددة ({summary.groups.length})</strong>
   <div className="payroll-own-summary"><div><small>إجمالي التحويل البنكي</small><strong>{money(summary.bank)} ر.س</strong><small>موثق: {money(summary.bankPaid)} · متبقٍ: {money(summary.bank-summary.bankPaid)}</small></div><div><small>إجمالي الكاش</small><strong>{money(summary.cash)} ر.س</strong><small>موثق: {money(summary.cashPaid)} · متبقٍ: {money(summary.cash-summary.cashPaid)}</small></div><div><small>إجمالي صافي الرواتب المحملة</small><strong>{money(summary.bank+summary.cash)} ر.س</strong></div><div><small>عدد الرواتب دون تكرار</small><strong>{summary.payrollCount}</strong>{summary.items.length!==summary.payrollCount&&<small>{summary.items.length} حصة تحميل</small>}</div></div>
   {summary.invalid>0&&<p role="status">تنبيه: {summary.invalid} راتب غير متطابق؛ مبالغه لا تدخل في الإجماليات.</p>}
   {summary.groups.length>1&&<div className="table-wrap"><table className="finance-responsive finance-channel-table"><thead><tr><th>المشروع</th><th>المدينة</th><th>عدد الرواتب</th><th>التحويل (ر.س)</th><th>الكاش (ر.س)</th><th>الإجمالي (ر.س)</th></tr></thead><tbody>{summary.groups.map(g=><tr key={g.id}><td data-label="المشروع"><strong>{g.name}</strong><small>{g.code}</small></td><td data-label="المدينة">{g.city}</td><td data-label="عدد الرواتب">{g.items.length}</td><td data-label="التحويل">{money(g.bank)}</td><td data-label="الكاش">{money(g.cash)}</td><td data-label="الإجمالي">{money(g.bank+g.cash)}</td></tr>)}</tbody></table></div>}
   <strong className="finance-project-selection-title">تفاصيل الرواتب حسب المشروع</strong>
   <div className="table-wrap"><table className="finance-responsive finance-channel-table"><thead><tr><th>المشروع / المدينة</th><th>الموظف / الرقم</th><th>الشركة</th><th>نسبة التحميل</th><th>التحويل البنكي (ر.س)</th><th>حالة التحويل</th><th>الكاش (ر.س)</th><th>حالة الكاش</th><th>الإجمالي (ر.س)</th></tr></thead><tbody>{summary.items.map(i=><tr key={i.projectId+'|'+i.id}><td data-label="المشروع"><strong>{i.projectName}</strong><small>{[i.projectCity,i.projectCode].filter(Boolean).join(' · ')}</small></td><td data-label="الموظف">{i.name}<small>{i.number}</small></td><td data-label="الشركة">{companyDisplayName(i.company)}</td><td data-label="نسبة التحميل">{i.percent}%{i.allocationReview&&<small>يحتاج مراجعة التخصيص</small>}</td><td data-label="التحويل">{money(i.bank)}</td><td data-label="حالة التحويل"><span className={'finance-channel-status '+status(i.bankStatus)}>{i.bankStatus}</span></td><td data-label="الكاش">{money(i.cash)}</td><td data-label="حالة الكاش"><span className={'finance-channel-status '+status(i.cashStatus)}>{i.cashStatus}</span></td><td data-label="الإجمالي">{money(i.bank===null||i.cash===null?null:i.bank+i.cash)}</td></tr>)}</tbody></table></div>
   </>}
  </div>}
 </section>;
}

export default function FinanceDisbursementWorkspace({rows,noticeRows=rows,paidRows=[],historyRows=[...rows,...paidRows],projects=[],month='',company='',companyFor=financePayrollCompany,companyLogoFor=()=>'',deductionOnly=false,renderExistingActions,identity,managerFor,employeeFor,approved,eligible,saving,progress,canPrint,onApprove,onApproveGroup,onConfirmNotice,onPrint,onRecord,onRecordChannel,onReturn,onEdit,onSchedule,notice,onDismissNotice,onReceipt,onVoucher,onRegenerateNotice,onDownloadNotice,onFinancialDetails}){
 const [mode,setMode]=useState('review');
 const flowPreviousCounts=useRef({company:null,review:null,approved:0});
 const [edit,setEdit]=useState(null),[recipients,setRecipients]=useState({executive:'',projects:''});
 const [opened,setOpened]=useState({executive:false,projects:false,additional:false});
 const [downloadedNotice,setDownloadedNotice]=useState(false);
 const [noticeContacts,setNoticeContacts]=useState(null),[recipientError,setRecipientError]=useState(''),[recipientRefresh,setRecipientRefresh]=useState(0),[recipientVersion,setRecipientVersion]=useState('');
 const [recipientSettingsOpen,setRecipientSettingsOpen]=useState(false),[recipientDraft,setRecipientDraft]=useState([]),[recipientSaving,setRecipientSaving]=useState(false),[recipientSettingsMessage,setRecipientSettingsMessage]=useState('');
 const recipientRoleLabel=role=>({executive:'المدير التنفيذي',projects_director:'مدير عام المشاريع',additional_recipient:'المستلم الإضافي'}[role]||'المستلم');
 const recipientKey=role=>role==='projects_director'?'projects':role==='additional_recipient'?'additional':'executive';
 const recipientFields=(noticeContacts||[]).map(r=>[recipientKey(r.role),r.name||recipientRoleLabel(r.role)]);
 const phones=recipientFields.map(([key])=>executiveWhatsAppPhone(recipients[key]));
 const recipientDirty=Boolean(noticeContacts)&&!noticeRecipientDraftMatches(noticeContacts,recipientDraft);
 const noticeWorkspaceOpen=recipientSettingsOpen||Boolean(notice);
 const allNoticeOpened=!recipientDirty&&Boolean(recipientVersion&&noticeContacts?.length)&&recipientFields.every(([key])=>opened[key]&&executiveWhatsAppPhone(recipients[key]))&&new Set(phones).size===phones.length;
 const [selection,setSelection]=useState([]),[reviewDraft,setReviewDraft]=useState(null);
 const [schedule,setSchedule]=useState(null),scheduleOperation=useRef(false);
 const [deductionSearch,setDeductionSearch]=useState('');
 const [deductionChannel,setDeductionChannel]=useState('bank');
 const keyFor=financeReviewSelectionKey;
 const needsNotice=noticeRows.filter(row=>!financeNoticeConfirmed(row));
 useEffect(()=>{if(notice)setMode('execution');},[notice]);
 const applyRecipientSettings=result=>{
  setRecipients(Object.fromEntries(result.contacts.map(c=>[recipientKey(c.role),c.phone||''])));
  setNoticeContacts(result.contacts);setRecipientVersion(result.recipient_version||'');
  setRecipientDraft(result.contacts.map(c=>({role:c.role,name:c.name||recipientRoleLabel(c.role),phone:c.phone?'+'+c.phone:''})));
  setOpened({executive:false,projects:false,additional:false});
 };
 useEffect(()=>{
  setOpened({executive:false,projects:false,additional:false});setNoticeContacts(null);setRecipientVersion('');setRecipientError('');
  if(!noticeWorkspaceOpen)return;
  setRecipientSettingsMessage('');
  const controller=new AbortController();let active=true;
  fetch('/api/payroll-cycle',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'finance_notice_recipients',workflow_version:3}),signal:controller.signal,cache:'no-store'}).then(async r=>{
   const result=await r.json();if(!r.ok||result.status!=='finance_notice_recipients'||!Array.isArray(result.contacts)||result.contacts.length<2||!result.recipient_version)throw Error(result.error||'تعذر تحميل مستلمي الإشعار');
   if(active)applyRecipientSettings(result);
  }).catch(e=>{if(active)setRecipientError(e.message||'تعذر تحميل مستلمي الإشعار');});
  return ()=>{active=false;controller.abort();};
 },[noticeWorkspaceOpen,recipientRefresh]);
 useEffect(()=>{setOpened({executive:false,projects:false,additional:false});setDownloadedNotice(false);},[notice]);
 const saveRecipientSettings=async()=>{
  if(recipientSaving||saving||!recipientVersion||!recipientDraft.length||!recipientDirty)return;
  if(!window.confirm('حفظ أسماء وأرقام المستلمين؟ ستستخدم البيانات الجديدة في الإشعارات اللاحقة فقط. لن يتم إرسال رسالة أو تسجيل صرف الآن.'))return;
  setRecipientSaving(true);setRecipientSettingsMessage('');
  try{
   const res=await fetch('/api/payroll-cycle',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'finance_notice_recipients_save',recipient_version:recipientVersion,contacts:recipientDraft,confirm_save:true,workflow_version:3}),cache:'no-store'});
   const result=await res.json();
   if(!res.ok||result.status!=='finance_notice_recipients'||!Array.isArray(result.contacts)||!result.recipient_version)throw Error(result.error||'تعذر حفظ إعدادات المستلمين');
   applyRecipientSettings(result);setRecipientSettingsMessage('تم حفظ الأسماء والأرقام والتحقق منها.');
  }catch(error){setRecipientSettingsMessage(error.message||'تعذر تأكيد الحفظ؛ حدّث القائمة قبل إعادة المحاولة.');}
  finally{setRecipientSaving(false);}
 };
 const workflow=useMemo(()=>financeWorkflowGroups(rows,{identity,employeeFor,approved,eligible,companyFor}),[rows,identity,employeeFor,approved,eligible,companyFor]);
 const within=groups=>company?groups.filter(g=>g.company===company):groups;
 const review=useMemo(()=>within(workflow.review.review),[company,workflow]),execution=useMemo(()=>within(workflow.execution.review),[company,workflow]);
 const reviewBank=within(workflow.review.bank),reviewCash=within(workflow.review.cash);
 const approvedBank=within(workflow.execution.bank),approvedCash=within(workflow.execution.cash);
 const bank=approvedBank,cash=approvedCash;
 const bankHistory=within(financeChannelHistoryGroups(historyRows,'bank',{identity,employeeFor,companyFor}));
 const cashHistory=within(financeChannelHistoryGroups(historyRows,'cash',{identity,employeeFor,companyFor}));
 const [paymentSelection,setPaymentSelection]=useState([]);
 const selectedPaymentKeys=new Set(paymentSelection);
 const readyItems=groups=>groups.flatMap(g=>g.items.filter(i=>i.executable&&executionReady(i.row)));
 const togglePaymentItems=(items,checked)=>setPaymentSelection(previous=>{const next=new Set(previous);for(const i of items){const key=keyFor(i.row);if(checked)next.add(key);else next.delete(key);}return [...next];});
 const clearPaymentSelection=()=>setPaymentSelection([]);
 useEffect(()=>{clearPaymentSelection();},[company,mode]);
 const receivedCompanyCount=new Set([...review,...execution].map(g=>g.company)).size;
 const scopePaid=paidRows.filter(r=>financeCompanyMatches(r,company,companyFor));
 const paidRegister=within(financePaidRegisterGroups(scopePaid,historyRows,{identity,employeeFor,companyFor}));
 const paidCount=paidRegister.reduce((n,g)=>n+g.items.length,0);
 const fullyPaidCount=paidRegister.reduce((n,g)=>n+g.items.filter(i=>i.full).length,0);
 const completedPaid=paidRegister.map(group=>{const items=group.items.filter(i=>i.full);return {...group,items,bank:items.reduce((n,i)=>n+i.bank,0),cash:items.reduce((n,i)=>n+i.cash,0),total:items.reduce((n,i)=>n+i.total,0)};}).filter(g=>g.items.length);
 const companyHistory=financeCompanyChannelArchive(bankHistory,cashHistory);
 const renderChannelTable=(group,method,visibleItems)=><div className="table-wrap"><table className="finance-responsive finance-channel-table"><thead><tr><th>الموظف / الرقم</th><th>رقم الإقامة / الهوية</th><th>المبلغ الموثق (ر.س)</th><th>مرجع الإثبات</th><th>التاريخ</th><th>الحالة</th><th>المستند</th></tr></thead><tbody>{visibleItems.map(i=>{const cashRemaining=method==='bank'&&i.row.status!=='paid'&&!i.row.data.paid_at?financePendingChannelAmount(i.row,'cash'):0;return <tr key={i.row.id}><td data-label="الموظف">{i.name}<small>{i.number}</small>{i.company!==i.payerCompany&&<small>تحميل المسير: {companyDisplayName(i.payerCompany)}</small>}</td><td data-label="رقم الإقامة / الهوية" dir="ltr">{i.identityNumber||'غير مسجل'}</td><td data-label="المبلغ">{financeMoney(i.amount)}</td><td data-label="المرجع">{i.channelProof.reference}</td><td data-label="التاريخ">{i.channelProof.confirmed_at.slice(0,10)}</td><td data-label="الحالة"><span className="finance-channel-status confirmed">تم التوثيق</span>{cashRemaining>0&&<small>كاش متبقٍ: {financeMoney(cashRemaining)} ر.س · في كشف الكاش</small>}</td><td data-label="المستند">{canPrint&&<button type="button" disabled={saving} onClick={()=>onPrint({...group,items:[i],total:i.amount},method,true,{confirmed:true,receipt:true})}>{method==='bank'?'طباعة سند التحويل البنكي':'طباعة سند الاستلام النقدي'}</button>}</td></tr>})}</tbody></table></div>;
 const renderChannelPrint=(group,method)=>canPrint&&<button type="button" disabled={saving} onClick={()=>onPrint(group,method,true,{confirmed:true})}>{method==='bank'?'طباعة كشف التحويل البنكي الموثق':'طباعة كشف الكاش الموثق'}</button>;
 const renderCompanyChannels=(group,visibleItems)=>{
  const ids=new Set(visibleItems.map(i=>i.row.id));
  return <div style={{display:'grid',gap:8}}>{['bank','cash'].map(method=>{const channel=group[method+'Group'],title=method==='bank'?'كشف التحويل البنكي الموثق':'كشف الكاش الموثق',items=channel?.items.filter(i=>ids.has(i.row.id))||[];return <section key={method} aria-label={title} style={{background:'#fff',border:'1px solid #dedfdd',borderRadius:6,padding:8}}>
   <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:8,flexWrap:'wrap'}}><strong style={{color:'#222',fontWeight:800}}>{title} · {channel?.items.length||0} موظف · {financeMoney(channel?.total||0)} ر.س</strong>{channel&&renderChannelPrint(channel,method)}</div>
   {channel?items.length?<details style={{marginTop:6}}><summary style={{cursor:'pointer',fontWeight:700,color:'#222'}}>عرض تفاصيل {method==='bank'?'التحويلات البنكية':'التسليمات النقدية'} ({items.length})</summary>{renderChannelTable(channel,method,items)}</details>:<small>لا يوجد موظف مطابق للبحث في هذا الكشف.</small>:<small>لا يوجد صرف موثق بهذه الطريقة لهذه الشركة.</small>}
  </section>})}</div>;
 };
 const renderChannelArchive=(history,method,expanded)=>history.length>0?<StatementsDisclosure key={(method||'company')+'-history'} initiallyExpanded={expanded} title={method==='bank'?'سجل التحويلات البنكية الموثقة':method==='cash'?'سجل التسليمات النقدية الموثقة':'كشوف الشركات الموثقة'} count={history.length} total={sum(history)} render={()=>history.map(group=><CompanyDisclosure key={group.company} company={group.company} name={group.name} logoUrl={companyLogoFor(group.company)} count={group.items.length} bank={method?undefined:group.bank} cash={method?undefined:group.cash} total={group.total} searchItems={group.items} initiallyExpanded={expanded&&history.length===1} render={visibleItems=>method?<>{renderChannelPrint(group,method)}{renderChannelTable(group,method,visibleItems)}</>:renderCompanyChannels(group,visibleItems)}/>)}/>:null;
 const reviewRegister=useMemo(()=>filterFinanceReviewGroups(review),[review]);
 const pendingRows=(deductionOnly?review:reviewRegister).flatMap(g=>g.items.filter(i=>i.canApprove).map(i=>i.row));
 const reviewCount=review.reduce((n,g)=>n+g.items.length,0);
 const approvedRows=execution.flatMap(g=>g.items.map(i=>i.row));
 useEffect(()=>{
  const previous=flowPreviousCounts.current;
  const next=previous.company!==company||previous.review===null||previous.review>0||!previous.approved;
  flowPreviousCounts.current={company,review:reviewCount,approved:approvedRows.length};
  if(mode==='review'&&!reviewCount&&approvedRows.length&&next)setMode('execution');
 },[mode,company,reviewCount,approvedRows.length]);
 const selectedKeys=new Set(selection);
 const previewKeys=new Set(reviewDraft?.keys||[]);
 const reviewItems=reviewDraft?pendingRows.filter(row=>previewKeys.has(keyFor(row))):[];
 const reviewCurrent=Boolean(reviewDraft&&reviewItems.length===reviewDraft.keys.length);
 const reviewTotal=(key)=>reviewItems.reduce((n,row)=>n+amount(row,key),0);
 const previewGroups=new Map();
 for(const row of reviewItems){const name=companyFor(row);if(!previewGroups.has(name))previewGroups.set(name,[]);previewGroups.get(name).push(row);}
 const openReview=(items,single=false)=>{if(items.length)setReviewDraft({keys:items.map(keyFor),single});};
 const toggleSelected=row=>{if(!pendingRows.some(r=>keyFor(r)===keyFor(row)))return;setSelection(previous=>previous.includes(keyFor(row))?previous.filter(k=>k!==keyFor(row)):[...previous,keyFor(row)]);};
 const setGroupSelection=(items,checked)=>setSelection(previous=>updateFinanceReviewSelection(previous,items,checked));
 const submitReviewed=()=>{if(!reviewCurrent||saving)return;setReviewDraft(null);setSelection(previous=>previous.filter(k=>!reviewDraft.keys.includes(k)));if(reviewDraft.single)onApprove(reviewItems[0],{reviewConfirmed:true});else onApproveGroup(reviewItems,{reviewConfirmed:true});};
 const blockedCount=reviewCount-pendingRows.length;
 
 const executionReady=row=>eligible(row)&&financeVoucherEligible(row);
 const pendingNoticeKeys=new Set(needsNotice.map(keyFor));
 const noticeValid=Boolean(notice?.approvalKeys?.length)&&notice.approvalKeys.length===pendingNoticeKeys.size&&new Set(notice.approvalKeys).size===pendingNoticeKeys.size&&notice.approvalKeys.every(key=>pendingNoticeKeys.has(key))&&needsNotice.every(row=>Boolean(notice.sponsorCompanies?.[row.id])&&notice.sponsorCompanies[row.id]===financeNoticeSponsorCompany(row,employeeFor?.(row)));
 const openNoticeWorkspace=()=>{if(saving||recipientSaving||edit||schedule||reviewDraft)return;setRecipientSettingsMessage('');setRecipientSettingsOpen(true);if(!notice&&needsNotice.length)onRegenerateNotice(needsNotice);};
 const closeNoticeWorkspace=()=>{if(saving||recipientSaving)return;if(recipientDirty&&!window.confirm('إغلاق النافذة دون حفظ تعديلات المستلمين؟'))return;setRecipientSettingsMessage('');setRecipientSettingsOpen(false);onDismissNotice();};
 const regeneratePendingNotice=()=>{if(!saving&&!recipientSaving&&needsNotice.length)onRegenerateNotice(needsNotice);};
 const confirmNotice=async()=>{if(saving||recipientSaving||recipientDirty||!noticeValid||!allNoticeOpened||!downloadedNotice)return;if(!window.confirm('هل تأكدت من إرسال الرسالة وإرفاق الكشف التفصيلي PDF فعليًا لجميع المستلمين المسجلين؟ مجرد فتح واتساب لا يعتبر إرسالًا.'))return;if(await onConfirmNotice({...notice,recipientRoles:noticeContacts.map(c=>c.role),recipientVersion})){setRecipientSettingsOpen(false);onDismissNotice();setMode('execution');}};
 const candidate=edit&&rows.find(r=>r.id===edit.id&&r.revision===edit.revision);
 const scheduleCandidate=schedule&&pendingRows.find(r=>r.id===schedule.id&&r.revision===schedule.revision);
 const additional=schedule?.planId==='additional';
 const plan=schedule?.plans.find(p=>p.id===schedule.planId);
 const loadSchedule=async row=>{
  if(scheduleOperation.current)return;
  scheduleOperation.current=true;
  setSchedule({id:row.id,revision:row.revision,plans:[],advanceReview:null,busy:false,additionalCents:Math.round(Number(row.data.finance_additional_deduction||0)*100),planId:'scheduled-overview',amount:'',note:'',preview:null,loading:true,error:''});
  try{
   const response=await onSchedule(row,{action:'finance_schedule_options'});
   if(!response||response.error||!response.advance_review){setSchedule(x=>x&&x.id===row.id&&x.revision===row.revision?({...x,loading:false,error:response?.error||'تعذر تحميل الجدولة. حاول مرة أخرى.'}):x);return;}
   const plans=response.plans||[],first=plans[0];
   setSchedule(x=>x&&x.id===row.id&&x.revision===row.revision?({...x,loading:false,plans,advanceReview:response.advance_review||null,additionalCents:response.additional_cents||0,planId:first?.id||'additional',amount:first?String(first.monthly/100):String((response.additional_cents||0)/100),error:''}):x);
  }catch(e){setSchedule(x=>x&&x.id===row.id?({...x,loading:false,error:e.message||'تعذر تحميل الجدولة'}):x);}
  finally{scheduleOperation.current=false;}
 };
 const openSchedule=row=>{if(saving||edit||schedule||!onSchedule)return;void loadSchedule(row);};
 const scheduleCents=Math.round(Number(schedule?.amount)*100);
 const scheduleValueValid=Boolean(scheduleCandidate&&schedule?.amount.trim()&&Number.isSafeInteger(scheduleCents)&&Math.abs(Number(schedule.amount)*100-scheduleCents)<0.000001&&(additional?scheduleCents>=0:plan&&scheduleCents>0&&scheduleCents<=plan.balance));
 const scheduleUnchanged=scheduleValueValid&&scheduleCents===(additional?schedule.additionalCents:plan.monthly);
 const scheduleReady=scheduleValueValid&&!scheduleUnchanged;
 const scheduleBusy=Boolean(saving||schedule?.busy);
 const previewMatches=Boolean(schedule?.preview&&schedule.preview.installment_cents===scheduleCents);
 const schedulePayload=()=>additional?({plan_kind:'additional',installment_cents:scheduleCents}):({plan_id:plan.id,plan_kind:plan.kind,plan_revision:plan.revision,installment_cents:scheduleCents});
 const previewSchedule=async()=>{
  if(!scheduleReady||saving||scheduleOperation.current)return;
  scheduleOperation.current=true;
  try{setSchedule(x=>({...x,busy:true,error:'',preview:null}));const r=await onSchedule(scheduleCandidate,{action:'finance_schedule_preview',...schedulePayload()});setSchedule(x=>x&&x.id===schedule.id&&x.revision===schedule.revision?({...x,busy:false,preview:r?.preview||null,error:r?.preview?'':r?.error||'تعذر معاينة الراتب؛ حدّث المسير وحاول مرة أخرى.'}):x);}
  catch(e){setSchedule(x=>x&&x.id===schedule.id?({...x,busy:false,error:e.message||'تعذر المعاينة'}):x);}
  finally{scheduleOperation.current=false;}
 };
 const saveSchedule=async()=>{
  if(saving||scheduleOperation.current||!scheduleValueValid)return;
  if(scheduleUnchanged){setSchedule(null);return;}
  if(!schedule.note.trim()){setSchedule(x=>({...x,error:'أدخل سبب التعديل قبل الحفظ.'}));return;}
  scheduleOperation.current=true;
  const payload=schedulePayload(),note=schedule.note.trim(),current=scheduleCandidate,key=schedule.id,revision=schedule.revision;
  const patch=x=>setSchedule(s=>s&&s.id===key&&s.revision===revision?({...s,...x}):s);
  try{
   patch({busy:true,error:''});
   let p=previewMatches?schedule.preview:null;
   if(!p){
    const r=await onSchedule(current,{action:'finance_schedule_preview',...payload});
    if(!r?.preview)throw Error(r?.error||'تعذر معاينة الراتب؛ أعد المحاولة.');
    p=r.preview;patch({preview:p});
    if(!window.confirm('تأكيد حفظ التعديل؟\nصافي الراتب: '+financeMoney(p.net_cents)+' ر.س\nالتحويل: '+financeMoney(p.bank_cents)+' ر.س · الكاش: '+financeMoney(p.cash_cents)+' ر.س'))return;
   }
   const r=await onSchedule(current,{action:'finance_schedule_save',...payload,confirm_schedule:true,note,confirmed_new_net_cents:p.net_cents,confirmed_bank_cents:p.bank_cents,confirmed_cash_cents:p.cash_cents,confirmed_advance_cents:p.advance_cents,confirmed_scheduled_cents:p.scheduled_cents,confirmed_other_cents:p.other_cents});
   if(r?.status==='finance_schedule_adjusted')setSchedule(null);
   else patch({error:r?.error||'تعذر حفظ التعديل؛ راجع البيانات وأعد المعاينة.'});
  }catch(e){patch({error:e.message||'تعذر حفظ التعديل'});}
  finally{scheduleOperation.current=false;patch({busy:false});}
 };
 const editSplit=row=>setEdit({id:row.id,revision:row.revision,bank:String(channelAmount(row,'bank')/100),note:''});
 let preview=null;if(candidate&&edit.bank.trim()!=='')try{preview=financeSplitAmounts(candidate.data,Math.round(Number(edit.bank)*100));}catch{}
 const saveExecutionSplit=async()=>{
  if(saving||!candidate||!preview)return;
  const bankCents=Math.round(preview.bank_amount*100),cashCents=Math.round(preview.cash_amount*100);
  const note=edit.note.trim()||(bankCents===0?'تحويل كامل الراتب إلى كشف الكاش بطلب المالية':cashCents===0?'تحويل كامل الراتب إلى كشف التحويل البنكي بطلب المالية':'تعديل توزيع التنفيذ بين التحويل والكاش بطلب المالية');
  if(await onEdit(candidate,bankCents,note)){setEdit(null);clearPaymentSelection();setMode(cashCents>0?'cash':'bank');}
 };
 const printButtons=(g,bankGroups,cashGroups,execution,fullReview=false)=>canPrint&&[['bank',bankGroups],['cash',cashGroups]].map(([method,groups])=>{const group=groups.find(x=>x.company===g.company);return group&&(!execution||group.items.every(i=>executionReady(i.row)))&&<button type="button" key={method} disabled={saving||Boolean(edit||schedule)} onClick={()=>onPrint(group,method,execution)}>طباعة كشف {method==='bank'?'التحويل البنكي':'الكاش'} {execution?'المعتمد':fullReview?'الكامل للمراجعة':'للمراجعة'}</button>});
 const companyChannelTotal=(group,groups)=>groups.find(g=>g.company===group.company)?.total||0;
 const scopedUnpaid=unpaidPayrollRows(rows.filter(r=>financeCompanyMatches(r,company,companyFor)));
 const receivedBank=sum(reviewBank)+sum(approvedBank),receivedCash=sum(reviewCash)+sum(approvedCash),receivedTotal=receivedBank+receivedCash;
 const scheduleDialog=(schedule&&<div className="modal-backdrop"><section className="modal" role="dialog" aria-modal="true" aria-label="تعديل جدولة الخصومات أو خصم إضافي" dir="rtl" style={{width:'min(94vw,740px)',maxHeight:'88vh',overflowY:'auto'}}><h3>تعديل جدولة الخصومات أو خصم إضافي</h3>{!scheduleCandidate?<p role="alert">تغيرت بيانات الراتب؛ أغلق النافذة وأعد فتحها.</p>:<><p><strong>{identity(scheduleCandidate).name}</strong> · {identity(scheduleCandidate).number||'—'} · صافي الراتب الحالي {financeMoney(amount(scheduleCandidate,'net'))} ر.س</p>
 <div className="finance-deduction-totals" aria-label="خصومات الراتب الحالية"><div><small>قسط السلفة الحالي</small><strong>{deductionMoney(payrollDeductionBreakdown(scheduleCandidate).advance)} ر.س</strong></div><div><small>الخصم المجدول الحالي</small><strong>{deductionMoney(payrollDeductionBreakdown(scheduleCandidate).scheduled)} ر.س</strong></div><div><small>الخصم الإضافي للشهر</small><strong>{financeMoney(schedule.additionalCents)} ر.س</strong></div></div>
 <FinanceLoanTotals review={schedule.advanceReview} loading={schedule.loading}/>
 {schedule.loading?<p role="status" aria-live="polite">جارٍ تحميل الجدولة الحالية…</p>:schedule.error&&!schedule.plans.length&&schedule.planId==='scheduled-overview'&&schedule.amount===''?<div><p role="alert">{schedule.error}</p><button type="button" disabled={scheduleBusy} onClick={()=>loadSchedule(scheduleCandidate)}>إعادة تحميل الجدولة</button></div>:<>
 <div className="finance-company-actions" aria-label="نوع التعديل" style={{marginTop:12}}>
 <button type="button" className={!additional?'primary':''} aria-pressed={!additional} disabled={scheduleBusy} onClick={()=>{const p=schedule.plans[0];setSchedule(x=>({...x,planId:p?.id||'scheduled-overview',amount:p?String(p.monthly/100):'',preview:null,note:'',error:''}))}}>عرض وتعديل الخصم المجدول ({schedule.plans.length})</button>
 <button type="button" className={additional?'primary':''} aria-pressed={additional} disabled={scheduleBusy} onClick={()=>setSchedule(x=>({...x,planId:'additional',amount:String(x.additionalCents/100),preview:null,note:'',error:''}))}>خصم إضافي — لهذا الشهر فقط</button>
 </div>
 {!additional&&<section style={{margin:'8px 0',padding:10,border:'1px solid #d6ded7',borderRadius:8}} aria-label="الخصومات المجدولة المتاحة للتعديل"><strong>الجدولات المطبقة في مسير هذا الشهر</strong>
 {schedule.plans.length===0?<p role="status" style={{margin:'8px 0',color:'#805115'}}>لا توجد أقساط سلف أو خصومات مجدولة مطبقة ومتاحة للتعديل في هذا المسير. الأقساط المسددة أو المؤجلة أو طلبات الخصم غير المعتمدة لا يمكن تعديلها من هنا.</p>:<div style={{display:'grid',gap:6,marginTop:8}}>{schedule.plans.map(p=><button type="button" key={p.id} disabled={scheduleBusy} aria-pressed={schedule.planId===p.id} className={schedule.planId===p.id?'primary':''} style={{textAlign:'right',display:'flex',flexWrap:'wrap',gap:12,justifyContent:'space-between'}} onClick={()=>setSchedule(x=>({...x,planId:p.id,amount:String(p.monthly/100),preview:null,note:'',error:''}))}><span>{p.kind==='advance'?'جدولة سلفة':'جدولة خصم'} · {p.document||p.id.slice(0,8)}</span><span>القسط {financeMoney(p.monthly)} ر.س · المتبقي {financeMoney(p.balance)} ر.س</span></button>)}</div>}
 </section>}
 {additional?<p>يمكن تعديل الخصم الإضافي لهذا المسير أو إلغاؤه بإدخال صفر. تبقى الأقساط المعتمدة والخصومات الأصلية دون تغيير.</p>:plan&&<div className="finance-deduction-totals"><div><small>أصل المبلغ</small><strong>{financeMoney(plan.amount)} ر.س</strong></div><div><small>الرصيد المتبقي</small><strong>{financeMoney(plan.balance)} ر.س</strong></div><div><small>قسط هذا الشهر</small><strong>{financeMoney(plan.current)} ر.س</strong></div></div>}
 {(additional||plan)&&<><label>{additional?'الخصم الإضافي لهذا الشهر (ريال)':'القسط الشهري الجديد (ريال)'}<input type="number" inputMode="decimal" min={additional?0:0.01} max={additional?undefined:plan?.balance/100} step="0.01" disabled={scheduleBusy} value={schedule.amount} onChange={e=>setSchedule(x=>({...x,amount:e.target.value,preview:null,error:''}))}/></label>
 <button type="button" disabled={scheduleBusy||!scheduleReady} onClick={previewSchedule}>{schedule.busy?'جارٍ معاينة الراتب…':'معاينة الراتب بعد التعديل'}</button></>}
 {schedule.preview&&<><div className="finance-deduction-totals">{!additional&&<><div><small>الأقساط المتبقية</small><strong>{schedule.preview.remaining_installments}</strong></div><div><small>القسط الأخير</small><strong>{financeMoney(schedule.preview.final_installment_cents)} ر.س</strong></div></>}{additional&&<div><small>إجمالي الخصومات الأخرى</small><strong>{financeMoney(schedule.preview.other_cents)} ر.س</strong></div>}<div><small>التحويل البنكي</small><strong>{financeMoney(schedule.preview.bank_cents)} ر.س</strong></div><div><small>الكاش</small><strong>{financeMoney(schedule.preview.cash_cents)} ر.س</strong></div><div><small>صافي الراتب الجديد</small><strong>{financeMoney(schedule.preview.net_cents)} ر.س</strong></div></div>
 </>}
 {(additional||plan)&&<><label>سبب التعديل<textarea maxLength={300} disabled={scheduleBusy} value={schedule.note} onChange={e=>setSchedule(x=>({...x,note:e.target.value}))}/></label>
 <p>{additional?'يحفظ الخصم لهذا الشهر فقط.':plan?.kind==='advance'?'يحفظ القسط الجديد في سجل السلف ومسير هذا الشهر معًا، ويطبق على الأقساط المقبلة دون تغيير السدادات السابقة.':'يحفظ القسط الجديد في سجل الخصومات المجدولة ومسير هذا الشهر معًا.'} ويبقى الراتب في سلة المراجعة حتى اعتماد الصرف.</p>
 <small role="status">{scheduleUnchanged?'المبلغ الحالي محفوظ بالفعل. أدخل قيمة مختلفة إذا أردت تعديل الخصم، أو أغلق دون تعديل.':!scheduleValueValid?'أدخل مبلغًا صالحًا ضمن الرصيد المتبقي.':!schedule.note.trim()?'أدخل سبب التعديل لتأكيد الحفظ.':!previewMatches?'سيعرض زر الحفظ المعاينة للتأكيد قبل تسجيل التعديل.':'راجع المبالغ أعلاه ثم أكد الحفظ.'}</small>
 {schedule.error&&<p role="alert" style={{color:'#9a3730',padding:8,background:'#fff1ef',borderRadius:6}}>{schedule.error}</p>}
 <div className="finance-company-actions" aria-label="حفظ تعديل الجدولة" style={{marginTop:8}}><button type="button" className="primary" disabled={scheduleBusy||!scheduleValueValid||!scheduleUnchanged&&!schedule.note.trim()} onClick={saveSchedule}>{scheduleBusy?'جارٍ التحقق والحفظ…':scheduleUnchanged?'إغلاق دون تعديل':previewMatches?'تأكيد وحفظ التعديل':additional?'حفظ الخصم الإضافي':'حفظ تعديل الجدولة'}</button></div></>}
 </>}
 </>}<button type="button" disabled={scheduleBusy} onClick={()=>setSchedule(null)}>إغلاق</button></section></div>);
 if(deductionOnly){
  const q=deductionSearch.trim().toLowerCase();
  const channels={bank:rows.filter(row=>financePendingChannelAmount(row,'bank')>0),cash:rows.filter(row=>financePendingChannelAmount(row,'cash')>0),other:rows.filter(row=>financePendingChannelAmount(row,'bank')<=0&&financePendingChannelAmount(row,'cash')<=0)};
  const shown=channels[deductionChannel].filter(row=>{const i=identity(row);return !q||[i.name,i.number,row.company].some(v=>String(v||'').toLowerCase().includes(q));});
  return <section dir="rtl" className="finance-disbursement-workspace" aria-label="مراجعة خصومات الرواتب لدى المدير العام"><CompactStatementStyles/>
   <h3>كشوف المالية والصرف</h3><div className="finance-flow-channels" role="group" aria-label="فصل كشوف الصرف"><button type="button" className="finance-flow-button" aria-pressed={deductionChannel==='bank'} onClick={()=>setDeductionChannel('bank')}>كشوف التحويل البنكي <span className="payroll-tab-count">{channels.bank.length}</span></button><button type="button" className="finance-flow-button" aria-pressed={deductionChannel==='cash'} onClick={()=>setDeductionChannel('cash')}>كشوف تسليم الكاش <span className="payroll-tab-count">{channels.cash.length}</span></button>{channels.other.length>0&&<button type="button" className="finance-flow-button" aria-pressed={deductionChannel==='other'} onClick={()=>setDeductionChannel('other')}>لا يوجد مبلغ متبقٍ للقنوات ({channels.other.length})</button>}</div><p>كل كشف يعرض مبلغ قناته فقط. تعديل الخصومات للرواتب غير المعتمدة؛ تفاصيل السلف للمعتمدة متاحة للعرض.</p>
   <label>بحث الموظف<input type="search" value={deductionSearch} onChange={e=>setDeductionSearch(e.target.value)} placeholder="الاسم أو الرقم الوظيفي"/></label>
   <div className="table-wrap"><table><thead><tr><th>الموظف / الرقم</th><th>الشركة</th><th>قسط السلفة</th><th>{deductionChannel==='bank'?'مبلغ التحويل البنكي':deductionChannel==='cash'?'مبلغ الكاش':'صافي الراتب'}</th><th>الإجراء</th></tr></thead><tbody>{shown.map(row=>{const i=identity(row),canEdit=pendingRows.some(r=>r.id===row.id&&r.revision===row.revision);return <tr key={row.id}><td>{i.name}<small style={{display:'block'}}>{i.number}</small></td><td>{row.company}</td><td>{deductionMoney(payrollDeductionBreakdown(row).advance)} ر.س <FinanceAdvanceDetails key={row.id+'@'+row.revision} row={row} onLoad={onSchedule} saving={saving} enabled={eligible(row)} includeScheduled/></td><td>{financeMoney(deductionChannel==='other'?amount(row,'net'):financePendingChannelAmount(row,deductionChannel))} ر.س</td><td>{canEdit&&<button type="button" disabled={saving||Boolean(schedule)} onClick={()=>openSchedule(row)}>تعديل الجدولة / خصم إضافي</button>}{!canEdit&&<small>عرض فقط</small>}{renderExistingActions?.(row)}</td></tr>})}</tbody></table></div>{!shown.length&&<p>لا توجد رواتب مطابقة.</p>}{scheduleDialog}</section>;
 }
  const bankCount=bank.reduce((n,g)=>n+g.items.length,0),cashCount=cash.reduce((n,g)=>n+g.items.length,0);
  const flow=financeFlowNavigation({review:reviewCount,approved:approvedRows.length,bank:bankCount,cash:cashCount,paid:paidCount},mode);
  const navigationLocked=saving||noticeWorkspaceOpen||Boolean(edit||schedule||reviewDraft);
  const flowButton=(key,label,count,subtitle='')=>{
   const channelEmpty=(key==='bank'||key==='cash')&&count===0&&!(key==='bank'?bankHistory:cashHistory).length;
   return <button type="button" className="finance-flow-button" aria-pressed={mode===key} aria-current={mode===key?'step':undefined} disabled={navigationLocked||channelEmpty} title={channelEmpty?'لا توجد رواتب لهذه القناة':undefined} onClick={()=>setMode(key)}><span className="finance-flow-label">{label}{subtitle&&<small>{subtitle}</small>}</span><span className="payroll-tab-count">{count}</span></button>;
  };
  return <div dir="rtl" className="finance-disbursement-workspace"><CompactStatementStyles/>
 <div className="payroll-own-summary" aria-label="إجماليات الرواتب المحالة للمالية وغير المصروفة"><div><small>إجمالي التحويل البنكي</small><strong>{financeMoney(receivedBank)} ر.س</strong></div><div><small>إجمالي الكاش</small><strong>{financeMoney(receivedCash)} ر.س</strong></div><div><small>إجمالي المبالغ غير المصروفة</small><strong>{financeMoney(receivedTotal)} ر.س</strong></div><div><small>الشركات</small><strong>{receivedCompanyCount}</strong></div></div>
 <section className="finance-flow-shell" aria-label="مسار المراجعة والصرف">
  <div className="finance-flow-heading"><h3>مسار اعتماد وصرف الرواتب</h3><span className="finance-flow-start">{flow.startLabel}</span></div>
  <nav className="payroll-workspace-tabs finance-phase-tabs" aria-label="مراحل المراجعة المالية" dir="rtl">
   <div className="finance-flow-step" data-active={mode==='review'}><div className="finance-flow-step-title"><span className="finance-step-index">١</span><span>المراجعة والاعتماد</span></div>{flowButton('review','سلة المراجعة',reviewCount,'مراجعة الراتب والخصومات')}</div>
   <span className="finance-flow-arrow" aria-hidden="true">←</span>
   <div className="finance-flow-step" data-active={mode==='execution'}><div className="finance-flow-step-title"><span className="finance-step-index">٢</span><span>تجهيز الصرف والطباعة</span></div>{flowButton('execution','سلة المعتمد للصرف',approvedRows.length,'طباعة كشوف الشركات')}</div>
   <span className="finance-flow-arrow" aria-hidden="true">←</span>
   <div className="finance-flow-step" data-active={mode==='bank'||mode==='cash'}><div className="finance-flow-step-title"><span className="finance-step-index">٣</span><span>تنفيذ الصرف وتوثيقه</span></div><div className="finance-flow-channels">{flowButton('bank','كشوف التحويل البنكي',bankCount,'تأكيد الحوالات')}{flowButton('cash','كشوف تسليم الكاش',cashCount,'تأكيد الاستلام')}</div></div>
   <span className="finance-flow-arrow" aria-hidden="true">←</span>
   <div className="finance-flow-step" data-active={mode==='paid'}><div className="finance-flow-step-title"><span className="finance-step-index">٤</span><span>نهاية المسار</span></div>{flowButton('paid','سجل الصرف والمستندات',paidCount,'المبالغ الموثقة والسندات')}</div>
  </nav>
  <div className="finance-flow-bottom"><div className="finance-flow-current" aria-live="polite"><strong>{flow.current.title}</strong><p>{flow.current.description}</p></div><button type="button" className="finance-flow-followup" aria-pressed={mode==='unpaid'} disabled={navigationLocked} onClick={()=>setMode('unpaid')}>متابعة من لم يستلموا رواتبهم <span className="payroll-tab-count">{scopedUnpaid.length}</span></button></div>
 </section>

 {!deductionOnly&&<FinanceProjectPayrollSearch key={month+'|'+company} rows={rows} paidRows={paidRows} historyRows={historyRows} projects={projects} month={month} company={company} identity={identity} companyFor={companyFor}/>}
 <div className="finance-notice-toolbar" role="group" aria-label="إشعارات اعتماد الرواتب"><button type="button" className="finance-whatsapp-action" data-notice-state={needsNotice.length?"pending":noticeRows.length?"confirmed":"empty"} aria-haspopup="dialog" aria-expanded={noticeWorkspaceOpen} disabled={saving||recipientSaving||Boolean(edit||schedule||reviewDraft)} onClick={openNoticeWorkspace}>إشعار الرواتب ومستلموه {needsNotice.length?'· لم يرسل ('+needsNotice.length+' راتب)':noticeRows.length?'· تم تأكيد الإرسال':'· لا توجد رواتب معتمدة'}</button></div>
 {noticeWorkspaceOpen&&<div className="modal-backdrop"><section className="modal finance-notice-workspace" role="dialog" aria-modal="true" aria-label="إشعار الرواتب ومستلموه" dir="rtl" style={{width:'min(94vw,850px)',maxHeight:'88vh',overflowY:'auto'}}>
  <div className="finance-notice-title"><h3>إشعار اعتماد الرواتب</h3><button type="button" disabled={saving||recipientSaving} onClick={closeNoticeWorkspace}>إغلاق</button></div>
  <div className="finance-notice-preview">
   <div className="finance-notice-title"><strong>معاينة إشعار واتساب حسب الشركة الكفيلة{notice?' ('+notice.count+' راتب)':''}</strong>{needsNotice.length>0&&(!noticeValid||notice?.approvalKeys?.length!==needsNotice.length)&&<button type="button" disabled={saving||recipientSaving} onClick={regeneratePendingNotice}>تجهيز جميع المنتظرة ({needsNotice.length})</button>}</div>
   {notice?<><p className="finance-notice-help">الإرسال يدوي واختياري، ولا يوقف الصرف أو يسجل دفعًا فعليًا.</p><div role="region" aria-label="نص إشعار اعتماد الرواتب" style={{background:'#fff',border:'1px solid #d6dfd6',borderRadius:9,padding:10,maxHeight:390,overflowY:'auto',fontSize:13,lineHeight:1.65}}>{notice.text.split('\n').map((line,i)=>{const company=Object.values(notice.sponsorCompanies||{}).find(co=>line.startsWith(financeNoticeAccent(co).emoji+' '));return company?<div key={i} style={{background:financeNoticeAccent(company).color,color:'#fff',fontWeight:700,borderRadius:5,padding:'4px 8px',margin:'3px 0'}}>{line.replace(/\*/g,'')}</div>:line?<div key={i} style={{fontWeight:line.startsWith('*')?700:400,overflowWrap:'anywhere'}}>{line.replace(/\*/g,'')}</div>:<div key={i} style={{height:6}}/>})}</div>{!noticeValid&&<p role="alert">تغيرت حالة الرواتب أو الشركة الكفيلة؛ أعد تجهيز الإشعار قبل الإرسال.</p>}<button type="button" disabled={!noticeValid} onClick={()=>navigator.clipboard.writeText(notice.text).catch(()=>{})}>نسخ الرسالة</button><button type="button" className="primary" disabled={!noticeValid||saving||recipientSaving||!onDownloadNotice} onClick={async()=>{if(await onDownloadNotice(notice))setDownloadedNotice(true);}}>تنزيل الكشف التفصيلي PDF</button><p className="finance-notice-help">{downloadedNotice?'تم تجهيز الملف. أرفقه يدويًا بكل محادثة واتساب قبل تأكيد الإرسال.':'نزّل الكشف وأرفقه يدويًا مع الرسالة.'}</p></>:<p className="finance-notice-help">{needsNotice.length?'جهّز إشعار الرواتب المعتمدة بانتظار التأكيد.':'لا توجد رواتب معتمدة بانتظار تأكيد الإشعار في النطاق الحالي.'}</p>}
  </div>
  <section className="finance-notice-contacts" aria-label="مستلمو إشعار اعتماد الرواتب"><div className="finance-notice-title"><strong>مستلمو إشعار اعتماد الرواتب</strong><button type="button" disabled={recipientSaving||saving} onClick={()=>{if(recipientDirty&&!window.confirm('تحديث المستلمين وإلغاء التعديلات غير المحفوظة؟'))return;setRecipientSettingsMessage('');setRecipientRefresh(n=>n+1)}}>تحديث المستلمين</button></div>
  {recipientError?<p role="alert">{recipientError}</p>:!noticeContacts?<p role="status">جارٍ تحميل إعدادات المستلمين…</p>:<>
   {recipientDraft.map((c,i)=>{const key=recipientKey(c.role),phone=executiveWhatsAppPhone(recipients[key]);return <fieldset key={c.role} className="finance-notice-recipient"><legend>{recipientRoleLabel(c.role)}</legend><div className="finance-notice-recipient-grid">
    <label>اسم المستلم<input type="text" value={c.name} maxLength={100} disabled={recipientSaving||saving} onChange={e=>{setRecipientDraft(old=>old.map((r,j)=>j===i?{...r,name:e.target.value}:r));setRecipientSettingsMessage('');}}/></label>
    <label>رقم الجوال<input type="tel" dir="ltr" value={c.phone} maxLength={24} disabled={recipientSaving||saving} placeholder="+9665xxxxxxxx" onChange={e=>{setRecipientDraft(old=>old.map((r,j)=>j===i?{...r,phone:e.target.value}:r));setRecipientSettingsMessage('');}}/></label>
    {notice&&<button type="button" className="finance-whatsapp-action" disabled={saving||recipientSaving||recipientDirty||!noticeValid||!recipientVersion||!phone} onClick={()=>{window.open('https://wa.me/'+phone+'?text='+encodeURIComponent(notice.text),'_blank','noopener,noreferrer');setOpened(old=>({...old,[key]:true}));}}>{opened[key]?'إعادة فتح واتساب':'إرسال واتساب'}</button>}
   </div></fieldset>})}
   <small>الإرسال يدوي واختياري؛ لا يشترط لإتاحة الصرف.</small>
  </>}
  {recipientDirty&&<p role="status" className="finance-notice-help">احفظ تعديلات المستلمين قبل إرسال الإشعار.</p>}
  {recipientSettingsMessage&&<p role="status" aria-live="polite">{recipientSettingsMessage}</p>}
  <div className="finance-notice-actions"><button type="button" className="primary" disabled={recipientSaving||saving||!recipientVersion||!recipientDirty||!recipientDraft.length||recipientDraft.some(c=>!c.name.trim()||!executiveWhatsAppPhone(c.phone))} onClick={saveRecipientSettings}>{recipientSaving?'جارٍ الحفظ…':'حفظ أسماء وأرقام المستلمين'}</button></div>
  </section>
  {notice&&<div className="finance-notice-actions finance-notice-confirm"><button type="button" className="primary" disabled={saving||recipientSaving||recipientDirty||!noticeValid||!allNoticeOpened||!downloadedNotice} onClick={confirmNotice}>توثيق إرسال الرسالة والكشف</button><button type="button" disabled={saving||recipientSaving} onClick={closeNoticeWorkspace}>لاحقًا</button></div>}
 </section></div>}
 {progress&&<p role="status">جارٍ اعتماد الصرف: {progress.done} من {progress.total} · {progress.failed} تعذر</p>}
 {mode==='review'&&<section className="finance-review-pane" aria-label="سلة المراجعة"><h3 className="finance-review-heading">كشوفات الشركات</h3>

 {blockedCount>0&&<p role="alert">{blockedCount} راتبًا يحتاج مراجعة ولن يدخل في الاعتماد. إجماليات الكشوفات تشمل التوزيعات المطابقة، بما فيها المبالغ المعلقة؛ الاعتماد يقتصر على الجاهزة.</p>}
 {review.length>0&&<StatementsDisclosure key="review-statements" title="مسيرات الرواتب والسلف والخصومات" count={review.length} totalLabel="صافي جميع الرواتب (ر.س)" total={sum(review)} initiallyExpanded render={()=><div className="finance-deduction-layout" aria-label="كشف المراجعة الموحد">
 {reviewRegister.length?reviewRegister.map(g=><CompanyDisclosure key={g.company} company={g.company} name={g.name} logoUrl={companyLogoFor(g.company)} count={g.items.length} total={g.total} bank={g.bankTotal} cash={g.cashTotal} totalLabel="صافي الرواتب" reviewGroup={g} reviewSelection={selectedKeys} render={(visibleItems,filterActive)=>{const groupReady=visibleItems.filter(i=>i.canApprove),groupSelected=selectedFinanceReviewItems(visibleItems,selectedKeys),groupAll=groupReady.length>0&&groupSelected.length===groupReady.length,groupBusy=saving||Boolean(edit||schedule||reviewDraft);return <>
 <div className="finance-company-actions"><div className="finance-selection-controls" aria-label="إجراءات مراجعة الشركة"><button type="button" className="primary finance-approval-action" aria-pressed={groupAll} disabled={groupBusy||!groupReady.length} onClick={()=>setGroupSelection(groupReady,!groupAll)}>{groupAll?(filterActive?'إلغاء تحديد نتائج البحث':'إلغاء تحديد موظفي الشركة'):(filterActive?'تحديد نتائج البحث':'تحديد موظفي الشركة')}</button><button type="button" className="primary finance-approval-action" disabled={groupBusy||!groupSelected.length} onClick={()=>openReview(groupSelected.map(i=>i.row))}>{filterActive?'مراجعة واعتماد المحدد من البحث':'مراجعة واعتماد المحدد بالشركة'} ({groupSelected.length})</button><button type="button" className="primary finance-approval-action" disabled={groupBusy||!groupReady.length} onClick={()=>openReview(groupReady.map(i=>i.row))}>{filterActive?'مراجعة واعتماد نتائج البحث':'مراجعة واعتماد الشركة'} ({groupReady.length})</button></div>{printButtons(g,reviewBank,reviewCash,false,filterActive)}</div>
 <div className="table-wrap"><table className="finance-responsive" style={{minWidth:1280}}><thead><tr><th>تحديد الموظف / الرقم</th><th>مدير المشروع</th><th>إجمالي الراتب (ر.س)</th><th>السلف</th><th>خصومات مجدولة (ر.س)</th><th>خصم الغياب والإيقاف</th><th>الخصم الإضافي</th><th>خصومات أخرى (دون الإضافي)</th><th>إجمالي الخصومات</th><th>الصافي (ر.س)</th><th>التحويل (ر.س)</th><th>الكاش (ر.س)</th><th>الحالة</th><th>الإجراء</th></tr></thead><tbody>{visibleItems.map(i=>{const d=i.row.data,m=financeReviewAmounts(i.row);return <tr key={i.row.id}><td className="finance-person" data-label="تحديد الموظف / الرقم"><FinanceEmployeeCheckbox name={i.name} number={i.number} checked={i.canApprove&&selectedKeys.has(keyFor(i.row))} disabled={saving||Boolean(edit||schedule)||!i.canApprove} onChange={()=>toggleSelected(i.row)}/>{i.company!==i.payerCompany&&<small style={{display:'block'}}>تحميل المسير: {companyDisplayName(i.payerCompany)}</small>}{i.row.data.finance_earned_due_authorization&&<small style={{display:'block',color:'#875b19'}}>مستحقات إيقاف · غير نشط</small>}{i.row.data.resignation_last_day&&<small style={{display:'block',color:'#875b19'}}>مستحقات استقالة حتى {i.row.data.resignation_last_day}</small>}</td><td data-label="مدير المشروع">{managerFor?.(i.row)||'—'}</td><td data-label="إجمالي الراتب (ر.س)"><FinanceGrossAmounts row={i.row}/></td><td className="finance-advance-cell" data-label="السلف"><FinanceAdvanceDetails key={keyFor(i.row)} row={i.row} onLoad={onSchedule} saving={saving||Boolean(edit||schedule)} enabled={i.canApprove} showAmount/></td><td className="finance-advance-cell" data-label="خصومات مجدولة (ر.س)"><FinanceAdvanceDetails key={keyFor(i.row)+'-scheduled'} row={i.row} onLoad={onSchedule} saving={saving||Boolean(edit||schedule)} enabled={i.canApprove} scheduledOnly showAmount/></td><td data-label="خصم الغياب والإيقاف">{loanMoney(m.deductions.absence_deduction)}{Number(d.absence_days)>0&&<small style={{display:'block'}}>{d.absence_days} يوم غياب</small>}</td><td data-label="الخصم الإضافي">{loanMoney(m.additional)}</td><td data-label="خصومات أخرى (دون الإضافي)"><FinanceOtherDeductions row={i.row}/></td><td className="finance-deduction-cell" data-label="إجمالي الخصومات">{loanMoney(m.deduct)}</td><td data-label="الصافي (ر.س)">{i.valid?financeMoney(i.net):'غير مطابق'}</td><td data-label="التحويل (ر.س)">{i.valid?financeMoney(amount(i.row,'bank_amount')):'—'}</td><td data-label="الكاش (ر.س)">{i.valid?financeMoney(amount(i.row,'cash_amount')):'—'}</td><td data-label="الحالة">{i.row.payroll_return_hold?'معلق مؤقتًا':!i.valid?'توزيع غير مطابق':!i.deduction.valid?'خصومات تحتاج مراجعة':i.net===0?'صافي صفر':i.canApprove?'جاهز للاعتماد':'يتطلب مراجعة'}{i.canApprove&&d.finance_deduction_review_refreshed_at&&<small style={{display:'block',color:'#875b19'}}>تعديل خصم بعد الاعتماد · يلزم اعتماد الصافي الجديد</small>}{i.canApprove&&d.finance_advance_review_refreshed_at&&<small style={{display:'block',color:'#875b19'}}>تحديث قسط السلفة بعد الإحالة · الصافي السابق {formatPayrollPayout(d.finance_advance_review_previous_net,'en-US')} ر.س</small>}</td><td className="finance-actions" data-label="الإجراءات"><div style={{display:'flex',gap:6,flexWrap:'wrap'}}>{onFinancialDetails&&<button type="button" onClick={()=>onFinancialDetails(i.row)}>التفاصيل المالية</button>}{i.canApprove&&<button type="button" disabled={saving||Boolean(edit||schedule)} onClick={()=>openSchedule(i.row)}>تعديل الجدولة / خصم إضافي</button>}{i.canApprove&&<button type="button" className="primary" disabled={saving||Boolean(edit||schedule)} onClick={()=>openReview([i.row],true)}>مراجعة واعتماد فردي</button>}<button type="button" disabled={saving||Boolean(edit||schedule)} onClick={()=>onReturn(i.row)}>إعادة للمراجعة</button></div></td></tr>})}</tbody></table></div></>}}/>):<p role="status">لا توجد رواتب متاحة للمراجعة.</p>}
 </div>}/>}
 {!review.length&&<p>لا توجد رواتب بانتظار المراجعة ضمن الشركة والشهر.</p>}
 {reviewDraft&&<div className="modal-backdrop"><section className="modal" role="dialog" aria-modal="true" aria-label="معاينة واعتماد الرواتب" dir="rtl" style={{width:'min(94vw,1000px)',maxHeight:'88vh',overflowY:'auto'}}><h3>{reviewDraft.single?'مراجعة واعتماد فردي':'مراجعة واعتماد جماعي'} ({reviewDraft.keys.length})</h3>{!reviewCurrent?<p role="alert">تغيرت بيانات الراتب أو حالته. أغلق المعاينة وأعد فتحها.</p>:<><div className="payroll-own-summary"><div><small>التحويل</small><strong>{financeMoney(reviewTotal('bank_amount'))}</strong></div><div><small>الكاش</small><strong>{financeMoney(reviewTotal('cash_amount'))}</strong></div><div><small>الصافي</small><strong>{financeMoney(reviewTotal('net'))} ر.س</strong></div></div><div className="finance-preview-groups" style={{overflowY:'visible'}}>{[...previewGroups].map(([name,items])=><CompanyDisclosure key={name} company={name} name={companyDisplayName(name)} logoUrl={companyLogoFor(name)} count={items.length} total={items.reduce((n,r)=>n+amount(r,'net'),0)} bank={items.reduce((n,r)=>n+amount(r,'bank_amount'),0)} cash={items.reduce((n,r)=>n+amount(r,'cash_amount'),0)} initiallyExpanded={reviewDraft.single||previewGroups.size===1} render={()=><div className="table-wrap"><table className="finance-responsive" style={{minWidth:620}}><thead><tr><th>الموظف / الرقم</th><th>إجمالي الراتب (ر.س)</th><th>مراجعة السلف والخصومات</th><th>إجمالي الخصومات</th><th>التحويل</th><th>الكاش</th><th>الصافي</th></tr></thead><tbody>{items.map(row=><tr key={row.id}><td className="finance-person" data-label="الموظف / الرقم">{identity(row).name}<small>{identity(row).number||'—'}</small>{onFinancialDetails&&<button type="button" onClick={()=>onFinancialDetails(row)}>التفاصيل المالية</button>}</td><td data-label="إجمالي الراتب (ر.س)"><FinanceGrossAmounts row={row}/></td><td className="finance-review-deductions finance-advance-cell" data-label="مراجعة السلف والخصومات"><div className="finance-review-breakdown">{deductionFields.slice(0,4).map(([key,label])=><div key={key}><small>{label}</small><strong dir="ltr">{loanMoney(payrollDeductionBreakdown(row)[key])}</strong></div>)}</div>{Number(row.data.absence_days)>0&&<small>أيام الغياب: {row.data.absence_days}</small>}<small>الخصم الإضافي ضمن الخصومات الأخرى: {loanMoney(financeReviewAmounts(row).additional)}</small><small>الخصومات الأخرى دون الإضافي: {loanMoney(financeReviewAmounts(row).otherOnly)}</small>{row.data.finance_additional_deduction_note&&<small>سبب الخصم الإضافي: {String(row.data.finance_additional_deduction_note)}</small>}{row.data.notes&&<small>بيان الخصميات: {String(row.data.notes).slice(0,1000)}</small>}<FinanceAdvanceDetails key={keyFor(row)} row={row} onLoad={onSchedule} saving={saving} includeScheduled autoOpen={reviewDraft.single}/></td><td data-label="إجمالي الخصومات">{loanMoney(payrollDeductionBreakdown(row).total)}</td><td data-label="التحويل">{financeMoney(amount(row,'bank_amount'))}</td><td data-label="الكاش">{financeMoney(amount(row,'cash_amount'))}</td><td data-label="الصافي">{financeMoney(amount(row,'net'))}</td></tr>)}</tbody></table></div>}/>)}</div><p>أقر بمراجعة المبالغ المعروضة. لا يُسجل الصرف الفعلي بهذا الاعتماد.</p><button type="button" className="primary" disabled={saving} onClick={submitReviewed}>تأكيد الاعتماد وتجهيز إشعار واتساب ({reviewItems.length})</button></>} <button type="button" disabled={saving} onClick={()=>setReviewDraft(null)}>إلغاء</button></section></div>}
 {scheduleDialog}

 </section>}

 {mode==='execution'&&<><h3>سلة المعتمد للصرف</h3><div className="finance-flow-prepare" aria-label="طباعة كشوف الصرف والانتقال للتوثيق">
 {[[ 'bank','التحويل البنكي',bank],[ 'cash','تسليم الكاش',cash]].map(([channel,label,groups])=><div className="finance-flow-prepare-card" key={channel}><div><strong>{label}</strong><small>{financeMoney(sum(groups))} ر.س</small></div><div className="finance-flow-prepare-actions">{canPrint&&<button type="button" disabled={saving||!groups.length||!groups.every(g=>g.items.every(i=>executionReady(i.row)))} onClick={()=>onPrint(groups,channel,true)}>طباعة كشف {channel==='bank'?'التحويل':'تسليم الكاش'}</button>}<button type="button" className="primary" disabled={saving||!groups.length} onClick={()=>setMode(channel)}>الانتقال إلى {channel==='bank'?'تأكيد التحويل':'تأكيد الاستلام'} ←</button></div></div>)}
 </div>


<p>توثّق كل طريقة صرف من كشفها المستقل. لا يكتمل صرف راتب الموظف المختلط إلا بعد تسجيل التحويل وتسليم الكاش فعليًا.</p>{needsNotice.length>0&&<div role="status" style={{...cardStyle,background:'#eef5ee',color:'#285443',borderColor:'#b8d1c0'}}><strong>الصرف متاح للرواتب المعتمدة</strong><p>إرسال إشعار واتساب اختياري ({needsNotice.length} راتبًا لم يوثق إشعارها).</p></div>}
 {[['bank',bank],['cash',cash]].map(([channel,groups])=>groups.length>0&&<StatementsDisclosure key={'execution-'+channel} title={channel==='bank'?'كشوف التحويل البنكي المعتمدة':'كشوف تسليم الكاش المعتمدة'} count={groups.length} total={sum(groups)} initiallyExpanded render={()=>groups.map(g=><CompanyDisclosure key={g.company} company={g.company} name={g.name} logoUrl={companyLogoFor(g.company)} count={g.items.length} total={g.total} totalLabel={channel==='bank'?'مبلغ التحويل':'مبلغ الكاش'} searchItems={g.items} render={(visibleItems)=><><div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{canPrint&&<button type="button" disabled={saving||!g.items.every(i=>executionReady(i.row))} onClick={()=>onPrint(g,channel,true)}>{channel==='bank'?'طباعة كشف التحويل للشركة':'طباعة كشف تسليم الكاش للشركة'}</button>}<button type="button" className="primary" disabled={saving} onClick={()=>setMode(channel)}>{channel==='bank'?'تأكيد التحويلات':'تأكيد الاستلام'}</button></div>
 {channel==='bank'&&g.items.some(i=>!i.iban)&&<p role="alert">توجد حسابات بنكية غير مكتملة؛ يمكنك توثيق الحوالات المنفذة خارج المنصة.</p>}
 <div className="table-wrap"><table className="finance-responsive" style={{minWidth:710}}><thead><tr><th>الموظف / الرقم</th><th>رقم الإقامة / الهوية</th><th>{channel==='bank'?'مبلغ التحويل (ر.س)':'مبلغ الكاش (ر.س)'}</th><th>الحالة</th><th>الإجراء الفردي</th></tr></thead><tbody>{visibleItems.map(i=><tr key={i.row.id}><td className="finance-person" data-label="الموظف / الرقم">{i.name}<small style={{display:'block'}}>{i.number||'—'}</small>{i.company!==i.payerCompany&&<small style={{display:'block'}}>تحميل المسير: {companyDisplayName(i.payerCompany)}</small>}</td><td data-label="رقم الإقامة / الهوية" dir="ltr">{i.identityNumber||'غير مسجل'}</td><td data-label="المبلغ">{financeMoney(i.amount)}<FinanceAdvanceDetails key={i.row.id+'@'+i.row.revision+'-execution'} row={i.row} onLoad={onSchedule} saving={saving} enabled={eligible(i.row)} includeScheduled/></td><td data-label="الحالة">{executionReady(i.row)?hasFinanceChannelEvidence(i.row)?'صرف جزئي موثق':'معتمد · جاهز للصرف':'يتطلب مراجعة الراتب'}</td><td className="finance-actions" data-label="الإجراء الفردي">{onFinancialDetails&&<button type="button" onClick={()=>onFinancialDetails(i.row)}>التفاصيل المالية</button>}{!hasFinanceChannelEvidence(i.row)&&<button type="button" disabled={saving||!executionReady(i.row)} onClick={()=>editSplit(i.row)}>تعديل توزيع الصرف</button>}<button type="button" disabled={saving||!executionReady(i.row)} onClick={()=>setMode(channel)}>{channel==='bank'?'كشف التحويل':'كشف الكاش'}</button><button type="button" disabled={saving||hasFinanceChannelEvidence(i.row)} onClick={()=>onReturn(i.row)}>إعادة للمراجعة</button></td></tr>)}</tbody></table></div></>}/>)}/> )}
 {!execution.length&&<p>لا توجد رواتب معتمدة بانتظار الصرف الفعلي.</p>}</>}
 {['bank','cash'].includes(mode)&&(()=>{const isBank=mode==='bank',groups=isBank?bank:cash,history=isBank?bankHistory:cashHistory,allReady=readyItems(groups),selected=allReady.filter(i=>selectedPaymentKeys.has(keyFor(i.row)));
 const record=async items=>{if(saving||!items.length||!onRecordChannel)return;await onRecordChannel(items.map(i=>i.row),mode);clearPaymentSelection();};
 const count=groups.reduce((n,g)=>n+g.items.length,0),historyCount=history.reduce((n,g)=>n+g.items.length,0);
 return <section className="finance-channel-register" aria-label={isBank?'كشف التحويل البنكي':'كشف تسليم الكاش'}>
  <div className="payroll-pane-heading"><div><h3>{isBank?'كشف التحويل البنكي':'كشف تسليم الرواتب نقدًا'}</h3><small>{isBank?'وثّق التحويل المنفّذ خارج المنصة، فرديًا أو جماعيًا، حتى إن لم يُسجل الآيبان. يُنشأ مرجع توثيق داخلي تلقائيًا.':'اطبع الكشف للتوقيع عند الاستلام ثم وثّق التسليم الفعلي لكل موظف.'}</small></div></div>
  <div className="finance-channel-summary"><div><small>بانتظار التوثيق</small><strong>{count} موظف</strong></div><div><small>المبلغ المتبقي (ر.س)</small><strong>{financeMoney(sum(groups))}</strong></div><div><small>تم التوثيق</small><strong>{historyCount} موظف</strong></div><div><small>المبلغ الموثق (ر.س)</small><strong>{financeMoney(sum(history))}</strong></div></div>
  <div className="finance-channel-toolbar">
   {canPrint&&groups.length>0&&<button type="button" disabled={saving||!groups.every(g=>g.items.every(i=>executionReady(i.row)))} onClick={()=>onPrint(mode==='bank'?bank:cash,mode,true)}>طباعة {isBank?'كشف التحويل البنكي':'كشف تسليم الكاش'} لجميع الشركات</button>}
   {isBank&&<><button type="button" disabled={saving||!selected.length} onClick={()=>record(selected)}>تأكيد المحدد ({selected.length})</button><button type="button" className="primary" disabled={saving||!allReady.length} onClick={()=>record(allReady)}>تأكيد جميع التحويلات الجاهزة ({allReady.length})</button></>}
  </div>
  {isBank&&count>allReady.length&&<p className="finance-channel-note" role="status">يوجد {count-allReady.length} قيد يحتاج التحقق من الاعتماد أو مبلغ الصرف. يظهر في الكشف ولا يدخل التأكيد الجماعي.</p>}
  {progress&&progress.kind==='channel'&&<p role="status">جارٍ توثيق الصرف: {progress.done} من {progress.total} · {progress.failed} تعذر</p>}
  {groups.length>0&&<StatementsDisclosure initiallyExpanded key={mode+'-statements'} title={isBank?'التحويلات بانتظار التأكيد':'الكاش بانتظار التسليم'} count={groups.length} total={sum(groups)} render={()=>groups.map(group=><CompanyDisclosure key={group.company} company={group.company} name={group.name} logoUrl={companyLogoFor(group.company)} count={group.items.length} total={group.total} searchItems={group.items} render={(visibleItems)=>{const ready=visibleItems.filter(i=>i.executable&&executionReady(i.row)),companySelected=ready.filter(i=>selectedPaymentKeys.has(keyFor(i.row))),checked=ready.length>0&&companySelected.length===ready.length;return <><div className="finance-channel-toolbar">
   {canPrint&&group.items.every(i=>executionReady(i.row))&&<button type="button" disabled={saving} onClick={()=>onPrint(group,mode,true)}>{isBank?'طباعة كشف التحويل للشركة':'طباعة كشف تسليم الكاش للشركة'}</button>}
   {isBank&&<><button type="button" className="primary" disabled={saving||!ready.length||!onRecordChannel} onClick={()=>record(ready)}>تأكيد التحويلات الظاهرة ({ready.length})</button><button type="button" className="primary" disabled={saving||!companySelected.length||!onRecordChannel} onClick={()=>record(companySelected)}>تأكيد المحدد ({companySelected.length})</button></>}
  </div>
  <div className="table-wrap"><table className="finance-responsive finance-channel-table" style={{minWidth:isBank?950:710}}><thead><tr>{isBank&&<th><input type="checkbox" aria-label="تحديد التحويلات الظاهرة" checked={checked} disabled={saving||!ready.length} onChange={e=>togglePaymentItems(ready,e.target.checked)}/></th>}<th>الموظف / الرقم</th><th>رقم الإقامة / الهوية</th>{isBank&&<><th>البنك</th><th>الآيبان</th></>}<th>المبلغ (ر.س)</th><th>الحالة</th><th>الإجراء</th></tr></thead><tbody>{visibleItems.map(i=>{const canRecord=i.executable&&executionReady(i.row);return <tr key={i.row.id}>{isBank&&<td data-label="تحديد"><input type="checkbox" aria-label={'تحديد تحويل '+i.name} checked={selectedPaymentKeys.has(keyFor(i.row))} disabled={saving||!canRecord} onChange={e=>togglePaymentItems([i],e.target.checked)}/></td>}<td className="finance-person" data-label="الموظف / الرقم">{i.name}<small>{i.number||'—'}</small>{i.company!==i.payerCompany&&<small>تحميل المسير: {companyDisplayName(i.payerCompany)}</small>}</td><td data-label="رقم الإقامة / الهوية" dir="ltr">{i.identityNumber||'غير مسجل'}</td>{isBank&&<><td data-label="البنك">{i.bankName||'—'}</td><td data-label="الآيبان" dir="ltr">{i.iban||'غير مسجل'}</td></>}<td data-label="المبلغ" className="finance-channel-amount">{financeMoney(i.amount)}</td><td data-label="الحالة"><span className={'finance-channel-status '+(canRecord?'pending':'blocked')}>{!canRecord?'يتطلب التحقق':isBank?'بانتظار التأكيد':'بانتظار التسليم'}</span></td><td className="finance-actions" data-label="الإجراء">{!hasFinanceChannelEvidence(i.row)&&<button type="button" disabled={saving||!canRecord} onClick={()=>editSplit(i.row)}>تعديل توزيع الصرف</button>}<button className="primary" type="button" disabled={saving||!canRecord||!onRecordChannel} onClick={()=>record([i])}>{isBank?'تأكيد التحويل':'تأكيد الاستلام'}</button>{!isBank&&canPrint&&<button type="button" disabled={saving||!executionReady(i.row)} onClick={()=>onPrint({...group,items:[i]},'cash',true)}>طباعة سند نقدي</button>}</td></tr>})}</tbody></table></div></>;}}/>)}/>}
  {!groups.length&&<p>لا توجد مبالغ متبقية بانتظار التوثيق بهذه الطريقة.</p>}
  {renderChannelArchive(history,mode,false)}
 </section>})()}
 {mode==='unpaid'&&<UnpaidPayrollRegister rows={scopedUnpaid} companyLogoFor={companyLogoFor} companyFor={companyFor} identity={identity} managerFor={managerFor} onFinancialDetails={onFinancialDetails}/>}
 {mode==='paid'&&<section className="finance-channel-register">
 <div className="payroll-own-summary"><div><small>إجمالي المصروف الموثق</small><strong>{financeMoney(sum(paidRegister))} ر.س</strong></div><div><small>موظفون لديهم صرف موثق</small><strong>{paidCount}</strong></div><div><small>مكتمل الصرف</small><strong>{fullyPaidCount}</strong></div><div><small>صرف جزئي</small><strong>{paidCount-fullyPaidCount}</strong></div></div>
 <h3>سجل الصرف والمستندات حسب الشركة</h3><p>سند مستقل لكل طريقة صرف موثقة. يبقى الكاش غير المصروف في كشف تسليم الكاش حتى توثيق استلامه، ولا يتكرر إجمالي الراتب.</p>
 {renderChannelArchive(companyHistory,null,true)}
 {!companyHistory.length&&<p>لا توجد دفعات موثقة بتحويل بنكي أو كاش ضمن هذا النطاق.</p>}
 {completedPaid.length>0&&<StatementsDisclosure title="مستندات الراتب النهائي (اختيارية، لا تمثل دفعات إضافية)" count={completedPaid.length} total={sum(completedPaid)} render={()=>completedPaid.map(group=><CompanyDisclosure key={group.company} company={group.company} name={group.name} logoUrl={companyLogoFor(group.company)} count={group.items.length} bank={group.bank} cash={group.cash} total={group.total} searchItems={group.items} render={visibleItems=><>{canPrint&&onVoucher&&group.items.some(i=>financeVoucherEligible(i.row,{paid:true}))&&<button type="button" disabled={saving} onClick={()=>onVoucher(group.items.filter(i=>financeVoucherEligible(i.row,{paid:true})).map(i=>i.row),{paid:true})}>طباعة سندات الرواتب النهائية للشركة</button>}<div className="table-wrap"><table className="finance-responsive finance-channel-table"><thead><tr><th>الموظف / الرقم</th><th>رقم الإقامة / الهوية</th><th>إجمالي المصروف</th><th>مستندات الراتب النهائي</th></tr></thead><tbody>{visibleItems.map(i=><tr key={i.row.id}><td data-label="الموظف">{i.name}<small>{i.number}</small></td><td data-label="رقم الإقامة / الهوية" dir="ltr">{i.identityNumber||'غير مسجل'}</td><td data-label="المصروف">{financeMoney(i.total)}</td><td data-label="المستندات">{i.full&&canPrint&&onVoucher&&<button type="button" disabled={saving||!financeVoucherEligible(i.row,{paid:true})} onClick={()=>onVoucher([i.row],{paid:true})}>طباعة سند الصرف</button>}{i.full&&canPrint&&onReceipt&&<button type="button" disabled={saving} onClick={()=>onReceipt(i.row)}>طباعة سند الاستلام النهائي</button>}</td></tr>)}</tbody></table></div></>}/>)}/>}

 </section>}
 {edit&&<div className="modal-backdrop"><section className="modal" role="dialog" aria-modal="true" dir="rtl"><h3>تعديل توزيع التنفيذ فقط</h3>{candidate?<><p>{identity(candidate).name} · صافي الراتب {financeMoney(Math.round(Number(candidate.data.net)*100))} ر.س</p><label>مبلغ التحويل البنكي (ريال)<input type="number" min={0} max={candidate.data.net} step={Number.isInteger(Number(candidate.data.net))?1:0.01} value={edit.bank} disabled={saving} onChange={e=>setEdit(x=>({...x,bank:e.target.value}))}/></label><p>الكاش المتبقي: {preview?financeMoney(Math.round(preview.cash_amount*100)):'مبلغ غير صالح'}</p><p>لا يتغير صافي الراتب أو توزيع المسير المعتمد؛ ينتقل الموظف بين كشفي التحويل والكاش حسب المبلغ.</p><button type="button" disabled={saving} onClick={()=>setEdit(x=>({...x,bank:'0'}))}>تحويل كامل الراتب إلى الكاش</button><label>سبب التعديل (اختياري)<textarea value={edit.note} maxLength={300} disabled={saving} placeholder="يُسجل سبب تلقائي في سجل العمليات عند تركه فارغًا" onChange={e=>setEdit(x=>({...x,note:e.target.value}))}/></label><button type="button" className="primary" disabled={saving||!preview} onClick={saveExecutionSplit}>{saving?'جارٍ حفظ التعديل…':'اعتماد التعديل وتحديث كشف الصرف'}</button></>:<p>تغيرت نسخة الراتب؛ أعد فتح التعديل.</p>}<button type="button" disabled={saving} onClick={()=>setEdit(null)}>إلغاء</button></section></div>}
 </div>;
}

// Same read-only unpaid register for Projects and the authorized Finance scope.
export function UnpaidPayrollRegister({rows,identity,managerFor,companyFor=financePayrollCompany,companyLogoFor=()=>'',approvedOnly=false,onFinancialDetails}){
 const [query,setQuery]=useState(''),[stage,setStage]=useState('');
 const status=r=>hasFinanceChannelEvidence(r)?'صرف جزئي · بانتظار المتبقي':approvedOnly?'معتمد من المالية · بانتظار الصرف':r.data.individual_finance_approved_at&&Number(r.data.individual_finance_approved_revision)===Number(r.revision)?'معتمد للصرف · لم يصرف':r.data.individual_finance_sent_at?'محال للمالية · لم يصرف':r.data.projects_basket_approved_at?'معتمد إداريًا · في السلة':'قيد المراجعة والإرسال';
 const q=query.trim().toLocaleLowerCase('ar');
 const items=unpaidPayrollRows(rows).filter(r=>(!stage||status(r)===stage)&&(!q||[identity(r).name,identity(r).number,companyDisplayName(companyFor(r)),managerFor?.(r)].some(v=>String(v||'').toLocaleLowerCase('ar').includes(q))));
 const groups=new Map();for(const r of items){const k=companyFor(r);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);}
 const remain=(r,k)=>k==='net'?financePendingChannelAmount(r,'cash')+financePendingChannelAmount(r,'bank'):financePendingChannelAmount(r,k==='bank_amount'?'bank':'cash');
 const total=(rs,k)=>rs.reduce((n,r)=>n+remain(r,k),0);
 return <section dir="rtl"><CompactStatementStyles/><h3>{approvedOnly?'المعتمد من المالية قبل الصرف':'الموظفون الذين لم يستلموا رواتبهم'}</h3>{approvedOnly&&<p>رواتب معتمدة ماليًا ولم يُوثق صرفها بعد.</p>}<div className="payroll-own-summary"><div><small>عدد الموظفين</small><strong>{new Set(items.map(r=>r.data.employee_id||r.id)).size}</strong></div><div><small>صافي المستحقات غير المصروفة</small><strong>{financeMoney(total(items,'net'))} ر.س</strong></div><div><small>الكاش</small><strong>{financeMoney(total(items,'cash_amount'))} ر.س</strong></div><div><small>التحويل البنكي</small><strong>{financeMoney(total(items,'bank_amount'))} ر.س</strong></div></div>
 <div style={{display:'flex',gap:8,flexWrap:'wrap',margin:'12px 0'}}><label>بحث<input type="search" placeholder="اسم الموظف أو الشركة أو المدير" value={query} onChange={e=>setQuery(e.target.value)}/></label>{!approvedOnly&&<label>مرحلة الراتب<select value={stage} onChange={e=>setStage(e.target.value)}><option value="">جميع المراحل</option>{[...new Set(rows.map(status))].map(s=><option key={s}>{s}</option>)}</select></label>}</div>
 {groups.size>0&&<StatementsDisclosure title={approvedOnly?"كشوف الشركات المعتمدة قبل الصرف":"كشوف الشركات غير المصروفة"} count={groups.size} total={total(items,'net')} render={()=>[...groups].sort(([a],[b])=>companyDisplayName(a).localeCompare(companyDisplayName(b),'ar')).map(([company,rs])=><CompanyDisclosure key={company} company={company} name={companyDisplayName(company)} logoUrl={companyLogoFor(company)} count={rs.length} total={total(rs,'net')} bank={total(rs,'bank_amount')} cash={total(rs,'cash_amount')} searchItems={[...rs].sort((a,b)=>String(identity(a).name||'').localeCompare(String(identity(b).name||''),'ar'))} searchIdentity={identity} render={(visibleItems)=><><div className="table-wrap"><table className="finance-responsive" style={{minWidth:720}}><thead><tr><th>الموظف / الرقم</th><th>المدير المباشر</th><th>الكاش المتبقي</th><th>التحويل المتبقي</th><th>المتبقي</th><th>الحالة</th></tr></thead><tbody>{visibleItems.map(r=><tr key={r.id}><td className="finance-person" data-label="الموظف / الرقم"><strong>{identity(r).name}</strong><small style={{display:'block'}}>{identity(r).number||'—'}</small>{companyFor(r)!==financePayrollCompany(r)&&<small style={{display:'block'}}>تحميل المسير: {companyDisplayName(financePayrollCompany(r))}</small>}{onFinancialDetails&&<button type="button" onClick={()=>onFinancialDetails(r)}>التفاصيل المالية</button>}</td><td data-label="المدير المباشر">{managerFor?.(r)||'—'}</td><td data-label="الكاش">{financeMoney(remain(r,'cash_amount'))}</td><td data-label="التحويل">{financeMoney(remain(r,'bank_amount'))}</td><td data-label="الصافي">{financeMoney(remain(r,'net'))}</td><td data-label="الحالة">{status(r)}</td></tr>)}</tbody></table></div></>}/>)}/>}{!items.length&&<p>{approvedOnly?'لا توجد رواتب معتمدة من المالية بانتظار الصرف في النطاق المحدد.':'لا توجد رواتب مستحقة غير مصروفة في النطاق المحدد.'}</p>}</section>;
}
