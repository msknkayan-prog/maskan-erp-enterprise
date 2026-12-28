// @ts-nocheck
'use client';
import {useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {installSinglePagePrint} from '../lib/single-page-print.mjs';
import {companyOfficialName,companyLogoPath} from '../lib/company-brand.mjs';

const num=v=>Number.isFinite(Number(v))?Number(v):0;
const money=v=>num(v).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const pct=v=>num(v).toLocaleString('en-US',{maximumFractionDigits:4})+'%';
const dateOnly=v=>{const iso=String(v||'').slice(0,10);return /^\d{4}-\d{2}-\d{2}$/.test(iso)?iso.split('-').reverse().join('/'):'—'};
const css=`
.pc-shell{position:fixed;inset:0;z-index:12000;background:#18211fa8;display:flex;align-items:center;justify-content:center;padding:12px;overflow:auto}
.pc-window{max-height:96vh;width:min(850px,97vw);overflow:auto;background:#f2f3f0;border-radius:9px;padding:12px}
.pc-controls{position:sticky;top:0;z-index:2;background:#f2f3f0;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 0;border-bottom:1px solid #ddd}
.pc-controls button{padding:9px 12px;border:1px solid #b39c65;border-radius:5px;color:#342a15;background:#fff;cursor:pointer;font-weight:700}
.pc-controls button.primary{background:#90743c;color:white}.pc-controls button:disabled{opacity:.5;cursor:not-allowed}
.pc-paper{width:100%;max-width:190mm;min-height:263mm;margin:10px auto 0;background:#fff;color:#262626;padding:6mm;font-family:Arial,Tahoma,sans-serif;font-size:12px;line-height:1.55;box-sizing:border-box;direction:rtl}
.pc-letterhead{display:grid;grid-template-columns:1.35fr .7fr 1.05fr;align-items:center;gap:13px;margin-bottom:12px}
.pc-brand,.pc-reg{text-align:center;border-bottom:1px solid #a89b85;padding:10px 2px}
.pc-brand b{font-size:16px;display:block}.pc-brand small{font-size:10px;color:#484848;font-weight:700;display:block}.pc-logo{display:flex;align-items:center;justify-content:center;min-height:64px}
.pc-logo :is(img,canvas){width:82px;height:76px;object-fit:contain}.pc-logo strong{font-size:14px;color:#9a8154}
.pc-party{font-weight:700;margin:12px 0;display:flex;justify-content:space-between}
.pc-paper table{border-collapse:collapse;width:100%;table-layout:fixed;margin:0 0 9px;break-inside:avoid}
.pc-paper th,.pc-paper td{border:1px solid #8f8d89;text-align:center;vertical-align:middle;padding:8px 5px;overflow-wrap:anywhere}
.pc-paper th{background:#f2f1ef;color:#333;font-weight:700}.pc-paper td{background:#fff}.pc-paper small.en{display:block;font:700 10px Arial,sans-serif;color:#726c63;line-height:1.4}
.pc-paper .pc-title{background:#fff;font-size:20px;color:#32302a;line-height:1.35}.pc-title small.en{font-size:14px;color:#9b8460;margin-top:5px}
.pc-paper .pc-amount{direction:ltr;font-weight:700;font-size:14px;white-space:nowrap}
.pc-paper .pc-total th,.pc-paper .pc-total td{background:#f3eee4;color:#594a31;font-weight:800}
.pc-vat{text-align:center;margin:4px auto 18px;width:max-content;border:1px solid #b9a784;border-radius:20px;padding:4px 12px;color:#85704a;font-weight:700}
.pc-approval{margin-top:10px!important}.pc-approval th{background:#efeeeb;color:#514e47}.pc-approval td{height:30px}
.pc-approval .pc-sign{height:47px}.pc-approval .pc-seal{height:83px}.pc-seal :is(img,canvas){max-width:100%;height:78px;object-fit:contain;display:block;margin:auto}
.pc-approval .pc-msg{padding:10px;font-weight:700}.pc-note{border:1px solid #c2b28e;border-top:2px solid #a88d57;padding:11px;text-align:center;color:#38352e}
.pc-iban{font-weight:800;color:#92764b;font-size:14px;overflow-wrap:anywhere}.pc-warning{color:#a61b1b;font-weight:700;border:1px solid #e2a6a6;background:#fff3f0;padding:6px 8px;margin:7px 0}
.pc-draft{color:#9b2525;font-weight:800;border:2px solid #d2a5a0;text-align:center;padding:5px;margin-bottom:9px}
@media(max-width:570px){.pc-paper{padding:8px;font-size:10px}.pc-paper td,.pc-paper th{padding:5px 2px}.pc-letterhead{gap:4px}.pc-brand b{font-size:12px}.pc-paper .pc-amount{font-size:11px}.pc-paper .pc-title{font-size:15px}.pc-logo :is(img,canvas){width:52px;height:58px}}
@media print{.pc-paper{width:100%;max-width:none;margin:0;padding:0;print-color-adjust:exact;-webkit-print-color-adjust:exact}.pc-paper th,.pc-paper td{padding:8px 5px}.pc-paper .pc-title{font-size:20px}.pc-controls,.pc-warning.no-print{display:none!important}.pc-approval .pc-seal{height:80px}.pc-paper table{break-inside:avoid}}
`;
export default function PaymentClaim({claim,contract,installment,profiles,claims,onClose,onIssue,onSend,busy=false}){
 const paper=useRef(null);
 const d=typeof claim.certificate_data==='string'?JSON.parse(claim.certificate_data):claim.certificate_data||{};
 const company=d.company||contract.company;
 const profile=profiles.find(r=>r.module==='company_profiles'&&r.company===company)?.data||{};
 const corporate=d.issued_company_identity||profile;
 const brand=corporate.name||companyOfficialName(company,profiles);
 const logo=companyLogoPath(company,profiles);
 const issued=claim.status==='issued',preview=claim.status==='preview';
 const hasSeal=issued&&Boolean(d.stamp_file_id);
 const [logoState,setLogoState]=useState(logo?'loading':'missing');
 const [sealState,setSealState]=useState(hasSeal?'loading':'missing');
 useLayoutEffect(()=>installSinglePagePrint(window,{record:paper.current}),[]);
 const previous=claims.filter(x=>x.contract_id===claim.contract_id&&x.id!==claim.id&&x.status==='issued'&&(!issued||String(x.issued_at||x.created_at)<String(claim.issued_at||claim.created_at))).length;
 const base=num(d.contract_value??contract.base_ex_vat),vatRate=num(d.vat_rate??contract.vat_rate);
 const contractGross=(Math.round(base*100)+Math.round(Math.round(base*100)*vatRate))/100;
 const ex=num(claim.amount_ex_vat),vat=num(claim.vat_amount),gross=num(claim.amount_inc_vat);
 const basis=num(d.percentage_basis??base);
 const claimedPct=basis>0?ex/basis*100:0;
 const contractualPct=d.payment_percent??installment?.payment_percent;
 const previousCredit=num(d.opening_credit_inc_vat);
 const statement=d.title||installment?.title||'دفعة تعاقدية';
 const condition=d.condition||installment?.description||'';
 const itemCode=d.sequence_no||installment?.sequence_no||d.installment_no||installment?.installment_no||'—';
 const ready=logoState!=='loading'&&sealState!=='loading';
 return createPortal(<div className="pc-shell" dir="rtl" role="presentation"><style>{css}</style><section className="pc-window" role="dialog" aria-modal="true" aria-label="معاينة المطالبة المالية">
 <div className="pc-controls"><div><strong>معاينة المطالبة المالية</strong><small style={{display:'block'}}>{issued?'صادرة رسميًا':preview?'معاينة الدفعة التعاقدية — لا تثبت الاستحقاق':'مسودة قبل الإصدار'}</small></div><div style={{display:'flex',gap:6,flexWrap:'wrap'}}>{onIssue&&claim.status==='ready'&&<button className="primary" type="button" disabled={!ready||busy} onClick={onIssue}>تأكيد الإصدار الرسمي</button>}{onSend&&issued&&<button type="button" disabled={!ready||busy} onClick={onSend}>تجهيز الإرسال بالبريد</button>}<button className="primary" type="button" disabled={!ready} onClick={()=>window.print()}>{ready?(issued?'طباعة / حفظ PDF':'طباعة مسودة / حفظ PDF'):'جارٍ تحميل الهوية…'}</button><button type="button" onClick={onClose}>إغلاق</button></div></div>
 {issued&&sealState==='missing'&&<div className="pc-warning no-print">لا يوجد ختم محفوظ للمطالبة من هوية هذه الشركة وقت الإصدار، أو تعذر تحميله. لن يُستخدم ختم شركة أخرى.</div>}
 <article ref={paper} className="pc-paper">
 {!issued&&<div className="pc-draft">{preview?'مسودة تعاقدية — لا تثبت الاستحقاق ولا تصلح للإرسال':'مسودة للمراجعة — غير صادرة وغير مختومة'}</div>}
 <header className="pc-letterhead"><div className="pc-brand"><b>{brand}</b><small>{corporate.english_name||(company==='مسكن الكيان'?'MASKAN ALKAYAN CONTRACTING CO.':'')}</small></div><div className="pc-logo">{logo&&logoState!=='missing'?<img src={logo} alt="شعار الشركة" data-print-brand="logo" onLoad={()=>setLogoState('ready')} onError={()=>setLogoState('missing')}/>:<strong>{company}</strong>}</div><div className="pc-reg">سجل تجاري: <b dir="ltr">{corporate.commercial_registration||'—'}</b></div></header>
 <div className="pc-party"><span>السادة : {d.customer||contract.customer}</span><span>المحترمين</span></div>
 <table><colgroup><col style={{width:'11%'}}/><col style={{width:'17%'}}/><col style={{width:'15%'}}/><col style={{width:'25%'}}/><col style={{width:'18%'}}/><col style={{width:'14%'}}/></colgroup><tbody>
 <tr><th>الرقم <small className="en">#</small></th><th>التاريخ<small className="en">Date</small></th><th>النوع<small className="en">Type</small></th><th className="pc-title" rowSpan={2}>مطالبة مالية<small className="en">Payment Claim</small></th><th>قيمة العقد شامل الضريبة</th><th>عدد المطالبات السابقة</th></tr>
 <tr><td dir="ltr" style={{fontSize:10}}>{claim.claim_no||'—'}</td><td dir="ltr">{dateOnly(claim.issued_at||claim.submitted_at||claim.raised_at)}</td><td>{issued?'مطالبة مالية':'مسودة'}</td><td className="pc-amount">{money(contractGross)}</td><td><b>{previous}</b></td></tr>
 </tbody></table>
 <table><colgroup><col style={{width:'23%'}}/><col style={{width:'47%'}}/><col style={{width:'30%'}}/></colgroup><tbody><tr><th>رقم المشروع / العقد<small className="en">Project / Contract No.</small></th><th>اسم المشروع<small className="en">Project Name</small></th><th>اسم العميل / الجهة<small className="en">Customer Name</small></th></tr><tr><td dir="ltr"><b>{d.contract_no||contract.contract_no}</b></td><td><b>{d.project_name||contract.project_name}</b></td><td><b>{d.customer||contract.customer}</b></td></tr></tbody></table>
 <table><colgroup><col style={{width:'6%'}}/><col style={{width:'15%'}}/><col style={{width:'35%'}}/><col style={{width:'17%'}}/><col style={{width:'27%'}}/></colgroup><thead><tr><th>#</th><th>رقم البند<small className="en">Item Code</small></th><th>وصف المطالبة / البند<small className="en">Claim / Item Description</small></th><th>نسبة المطالبة<small className="en">Claim %</small></th><th>قيمة المطالبة قبل الضريبة</th></tr></thead><tbody><tr><td>1</td><td dir="ltr">{itemCode}</td><td><b>{statement}</b>{condition&&condition!==statement&&<small style={{display:'block'}}>{condition}</small>}{d.source&&<small style={{display:'block',color:'#74674d'}}>المصدر: {d.source}</small>}{contractualPct!=null&&contractualPct!==''&&Math.abs(num(contractualPct)-claimedPct)>.005&&<small style={{display:'block'}}>نسبة صافي المبلغ: {pct(claimedPct)}</small>}</td><td><b dir="ltr">{contractualPct==null||contractualPct===''?'مبلغ ثابت':pct(contractualPct)}</b></td><td className="pc-amount">{money(ex)} ر.س</td></tr></tbody></table>
 {preview&&<p className="pc-warning">{d.preview_note||'القيمة التعاقدية لهذه الدفعة قبل خصم المحصل سابقًا؛ لا تمثل استحقاقًا معتمدًا.'}</p>}{previousCredit>0&&<p style={{fontSize:11}}>قيمة الدفعة شاملة الضريبة: {money(d.contractual_gross)} ر.س · محصل سابقًا: {money(previousCredit)} ر.س · المطالبة بالقيمة المتبقية فقط.</p>}
 <table><tbody><tr><th>قيمة المطالبة قبل الضريبة <small className="en">Sub Total</small></th><td className="pc-amount">{money(ex)} ر.س</td></tr><tr><th>قيمة الضريبة المضافة {pct(vatRate*100)}</th><td className="pc-amount">{money(vat)} ر.س</td></tr><tr className="pc-total"><th>قيمة المطالبة شامل الضريبة <small className="en">Total</small></th><td className="pc-amount">{money(gross)} ر.س</td></tr></tbody></table>
 <div className="pc-vat">VAT {pct(vatRate*100)} — قيمة الضريبة المضافة</div>
 <table className="pc-approval"><colgroup><col style={{width:'9%'}}/><col style={{width:'25%'}}/><col style={{width:'32%'}}/><col style={{width:'9%'}}/><col style={{width:'25%'}}/></colgroup><tbody>
 <tr><th colSpan={5}>الاعتماد والتوقيع / APPROVAL &amp; SIGNATURE</th></tr>
 <tr><th>المالك</th><td>{d.customer||contract.customer}</td><td rowSpan={3} className="pc-msg">{preview?'يُراجع جدول الدفعات وشرط الاستحقاق قبل اعتماد المطالبة.':'عميلنا العزيز الرجاء التكرم باعتماد المطالبة والسداد في أقرب وقت.'}<br/><small>اعتماد مدير المشروع: {d.manager_name||'—'}<br/>{d.approved_on||''}</small></td><th>المقاول</th><td>{brand}</td></tr>
 <tr><th>التوقيع</th><td className="pc-sign"></td><th>التوقيع</th><td className="pc-sign">{issued?<small>صادرة إلكترونيًا<br/>{dateOnly(claim.issued_at||claim.submitted_at)}</small>:''}</td></tr>
 <tr><th>الختم</th><td className="pc-seal"></td><th>الختم</th><td className="pc-seal">{hasSeal&&sealState!=='missing'?<img src={'/api/client-finance?claim_stamp='+encodeURIComponent(claim.id)} alt="ختم الشركة المعتمد" data-print-brand="stamp" onLoad={()=>setSealState('ready')} onError={()=>setSealState('missing')}/>:<small>{issued?'الختم غير متاح':'مسودة — دون ختم'}</small>}</td></tr>
 </tbody></table>
 <footer className="pc-note">نرجو التكرم بصرف الدفعة المذكورة باسم: <b>{brand}</b> بإصدار شيك أو تحويل للحساب الرسمي.<br/>{corporate.bank_name||'البنك غير مسجل'} · <b className="pc-iban" dir="ltr">{corporate.iban||'الآيبان غير مسجل'}</b>{corporate.bank_account&&<> · رقم الحساب: {corporate.bank_account}</>}<div>ولكم فائق الشكر والتقدير،</div><small style={{display:'block',color:'#666'}}>مطالبة مالية وليست فاتورة ضريبية</small></footer>
 </article></section></div>,document.body);
}
