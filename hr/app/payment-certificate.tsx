'use client';
import {useLayoutEffect,useRef,type CSSProperties} from 'react';
import {createPortal} from 'react-dom';
import {RecordPrintControls,CompanyLetterhead} from './operations';
import {installSinglePagePrint} from '../lib/single-page-print.mjs';
import {companyOfficialName,companyLogoPath} from '../lib/company-brand.mjs';
import {claimCompanyStyle} from '../lib/company-claim-theme.mjs';

const amount=(value:number)=>value.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const percent=(value:number)=>amount(value)+'%';

export default function PaymentCertificate({claim,profiles,onClose}){
 const paper=useRef<HTMLElement>(null);
 useLayoutEffect(()=>{
  const options={record:paper.current,landscape:false};
  return installSinglePagePrint(window,options);
 },[]);
 const d=claim.certificate_data;
 const profile=profiles.find(r=>r.module==='company_profiles'&&r.company===d.company);
 const brand=companyOfficialName(d.company,profiles);
 const ex=Number(claim.amount_ex_vat),tax=Number(claim.vat_amount),gross=Number(claim.amount_inc_vat);
 const prev=Number(d.previous_amount),prevTax=Number(d.previous_vat);
 const fraction=Number(d.payment_percent??(100*ex/Number(d.percentage_basis)));
 const rows=[
  ['نسبة الدفعة من العقد',Number(d.previous_percent),fraction,percent],
  ['القيمة قبل الضريبة',prev,ex,amount],
  ['ضريبة القيمة المضافة ('+percent(Number(d.vat_rate)*100)+')',prevTax,tax,amount],
  ['الإجمالي شامل الضريبة',prev+prevTax,gross,amount],
 ] as const;
 return createPortal(<div className="modal-backdrop cf-certificate-backdrop" dir="rtl">
  <section role="dialog" aria-modal="true" aria-label="مستخلص الدفعة المعتمدة" className="modal record-print-preview cf-certificate-window">
   <RecordPrintControls onClose={onClose}/>
   <article className="record-paper maskan-standard-paper cf-certificate" dir="rtl" ref={paper} style={claimCompanyStyle(d.company) as CSSProperties}>
    <CompanyLetterhead company={d.company} brand={brand} profile={profile} companyLogo={companyLogoPath(d.company,profiles)}/>
    <div className="paper-party-line"><span>السادة / <b>{d.customer}</b> المحترمون</span></div>
    <table className="paper-metadata"><tbody>
     <tr className="paper-key-row"><th>رقم المستخلص<br/><small>Document No.</small></th><th>التاريخ<br/><small>Date</small></th><th>النوع<br/><small>Type</small></th>
      <th rowSpan={2} className="paper-main-heading"><strong>مستخلص أعمال</strong><span>Payment Certificate</span></th><th>الحالة<br/><small>Status</small></th></tr>
     <tr><td dir="ltr">{claim.certificate_no}</td><td dir="ltr">{d.approved_on}</td><td>دفعة تعاقدية</td><td>معتمد من مدير المشروع</td></tr>
     <tr><th>المشروع</th><td colSpan={2}>{d.project_name}</td><th>رقم العقد</th><td>{d.contract_no}</td></tr>
     <tr><th>رقم الدفعة</th><td colSpan={2}>{d.installment_no}</td><th>تاريخ الاستحقاق</th><td>{d.due_date||'بتحقق المرحلة'}</td></tr>
     <tr><th>بيان الدفعة</th><td colSpan={4}><b>{d.title}</b>{d.condition&&d.condition!==d.title?' • '+d.condition:''}</td></tr>
    </tbody></table>
    <div className="cf-basis"><span>قيمة العقد المعدلة قبل الضريبة</span><b dir="ltr">{amount(Number(d.contract_value))} SAR</b></div>
    {Number(d.percentage_basis)!==Number(d.contract_value)&&<small>أساس النسبة وقت الجدولة {amount(Number(d.percentage_basis))} ر.س</small>}
    <table className="paper-data-table"><thead><tr><th>البيان / ر.س</th><th>السابق</th><th>الحالي</th><th>التراكمي</th></tr></thead>
     <tbody>{rows.map(([label,previous,current,format],index)=><tr key={label} className={index===3?'paper-total':''}>
      <th>{label}</th><td dir="ltr">{format(previous)}</td><td dir="ltr"><b>{format(current)}</b></td><td dir="ltr">{format(previous+current)}</td>
     </tr>)}</tbody>
    </table>
    {d.opening_credit_inc_vat>0&&<div className="cf-basis"><span>قيمة الدفعة التعاقدية: {amount(Number(d.contractual_gross))} ر.س · محصل سابقًا: {amount(Number(d.opening_credit_inc_vat))} ر.س</span></div>}
    <div className="cf-basis"><strong>صافي قيمة الدفعة الحالية شاملة الضريبة</strong><strong>{amount(gross)} ر.س</strong></div>
    <div className="paper-approval-heading">الاعتماد والتوقيع / APPROVAL &amp; SIGNATURE</div>
    <div className="paper-signatures">{['مدير المشروع','الإدارة المالية','اعتماد العميل'].map((label,i)=>
     <div className="paper-signature-column" key={label}><b>{label}</b>
      <div className="paper-approval-line">{i===0?d.manager_name:'الاسم'}</div>
      <div className="paper-approval-line paper-signature-line">التوقيع</div>
      <div className="paper-approval-line">{i===0?d.approved_on:'التاريخ'}</div>
     </div>)}</div>
    <div className="paper-stamp-box">ختم الشركة للاعتماد</div>
    <div className="paper-footer">{brand} · مرجع المطالبة <b dir="ltr">{claim.claim_no}</b> · ١ / ١</div>
   </article>
  </section>
 </div>,document.body);
}
