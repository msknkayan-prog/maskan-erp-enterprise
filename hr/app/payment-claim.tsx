// @ts-nocheck
'use client';
import {useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {installSinglePagePrint} from '../lib/single-page-print.mjs';
import {companyOfficialName,companyLogoPath} from '../lib/company-brand.mjs';
import {claimCompanyStyle} from '../lib/company-claim-theme.mjs';

const num=v=>Number.isFinite(Number(v))?Number(v):0;
const money=v=>num(v).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const pct=v=>num(v).toLocaleString('en-US',{maximumFractionDigits:4})+'%';
const dateOnly=v=>{const iso=String(v||'').slice(0,10);return /^\d{4}-\d{2}-\d{2}$/.test(iso)?iso.split('-').reverse().join('/'):'—'};
const css=`
.pc-shell{position:fixed;inset:0;z-index:12000;background:#18211fa8;display:flex;align-items:center;justify-content:center;padding:12px;overflow:auto}
.pc-window{max-height:96vh;width:min(900px,97vw);overflow:auto;background:#f0f3ef;border-radius:12px;padding:12px}
.pc-controls{position:sticky;top:0;z-index:2;background:#586744;color:#fffef5;border:1px solid #34432a;border-radius:9px;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 12px}
.pc-controls button{padding:8px 12px;border:1px solid #a6b3a5;border-radius:7px;color:#203e32;background:#fff;cursor:pointer;font-weight:700}
.pc-controls button.primary{background:#203e32;color:white;border-color:#789183}.pc-controls button:disabled{opacity:.5;cursor:not-allowed}
.pc-delivery{display:grid;gap:7px;margin:8px 0;padding:9px 11px;border:1px solid #a5b19c;border-radius:8px;background:#fff;color:#314634;font-size:12px}
.pc-print-confirm,.pc-email-delivery{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.pc-email-delivery label{display:flex;align-items:center;gap:6px;flex:1;min-width:220px;font-weight:700}
.pc-email-delivery input{direction:ltr;min-width:140px;font-size:13px;padding:6px 9px;min-height:34px}
.pc-email-delivery small{flex-basis:100%;color:#536653}
.pc-delivery button,.pc-email-link{display:inline-flex;align-items:center;justify-content:center;padding:7px 10px;border:1px solid #7c9075;background:#f1f5ee;border-radius:7px;color:#234738;text-decoration:none;font-weight:700;cursor:pointer}
.pc-email-link{background:#244738;color:#fff}.pc-delivery button:disabled{opacity:.5;cursor:not-allowed}
/* A4 claim stationery: centered paper, dark green title bands and softly rounded edges. */
.pc-paper{--pc-green:#244738;--pc-edge:#1b3529;--pc-line:#9baa9d;--pc-soft:#eaf1e9;--pc-ink:#24332c;--pc-gold:#bc9b61;width:100%;max-width:210mm;min-height:297mm;margin:14px auto 0;background:#fff;color:var(--pc-ink);padding:12mm;font-family:Arial,Tahoma,sans-serif;font-size:10.5pt;line-height:1.48;box-sizing:border-box;direction:rtl;box-shadow:0 2px 9px #263b2e26}
.pc-paper :is(p,span,small,b,strong,td,th){font-size:inherit!important;line-height:inherit}
.pc-paper p{margin:0 0 2.5mm}
.pc-paper .pc-letterhead{display:grid!important;grid-template-columns:minmax(0,1.6fr) 46mm minmax(0,1fr);align-items:center;gap:3mm;height:auto;min-height:34mm;padding:0 0 2.5mm;margin:0 0 3mm;background:#fff;border:0;border-bottom:1.5px solid var(--pc-gold);break-inside:avoid}
.pc-letterhead>*{min-width:0;overflow-wrap:anywhere}
.pc-brand{text-align:right}.pc-reg{text-align:left;color:#405749;font-size:9.5pt}
.pc-paper .pc-brand b{font-size:15pt!important;color:var(--pc-green);display:block;line-height:1.35}
.pc-paper .pc-brand small{font-size:9pt!important;color:#4a6052;font-weight:700;display:block;line-height:1.4;margin-top:1mm}
.pc-logo{display:flex;align-items:center;justify-content:center;min-height:34mm}
.pc-logo :is(img,canvas){width:46mm;height:34mm;object-fit:contain;display:block}
.pc-paper .pc-logo strong{font-size:12pt!important;color:var(--pc-green);text-align:center}
.pc-paper .pc-title{padding:2mm 4mm;text-align:center;background:var(--pc-green);color:#fff;font-size:17pt!important;font-weight:800;line-height:1.25;border:1px solid var(--pc-edge);border-radius:6mm;margin:0 auto 2.5mm;break-inside:avoid}
.pc-paper .pc-title small.en{font-size:9pt!important;color:#eef4ed;margin-top:.5mm}
.pc-paper .pc-section-title{padding:1.7mm 3mm;text-align:center;background:var(--pc-green);color:white;border:1px solid var(--pc-edge);border-radius:4mm;font-size:10.5pt!important;font-weight:750;margin:5mm 0 1.6mm;break-after:avoid;break-inside:avoid}
.pc-paper .pc-party{font-weight:700;margin:0 0 2mm;padding:1.3mm 0;display:flex;justify-content:space-between;gap:4mm;align-items:baseline}
.pc-paper table{border-collapse:separate!important;border-spacing:0;width:100%;table-layout:fixed;margin:0 0 2.5mm;white-space:normal;break-inside:avoid;border:1px solid var(--pc-line);border-radius:2.5mm;overflow:hidden}
.pc-paper th,.pc-paper td{border:0!important;border-inline-end:1px solid var(--pc-line)!important;border-block-end:1px solid var(--pc-line)!important;text-align:center;vertical-align:middle;padding:1.8mm 1.6mm;overflow-wrap:anywhere;line-height:1.45;font-size:10pt!important}
.pc-paper tr>:last-child{border-inline-end:0!important}
.pc-paper tbody:last-child tr:last-child>:is(th,td):not([rowspan]){border-block-end:0!important}
.pc-paper th{background:var(--pc-soft);color:var(--pc-green);font-weight:750}.pc-paper td{background:#fff;color:var(--pc-ink)}
.pc-paper small.en{display:block;font:700 8pt Arial,sans-serif!important;color:#506b58;line-height:1.3!important;margin-top:.5mm}
.pc-paper .pc-draft-ref{font-size:9pt!important;overflow-wrap:anywhere;line-height:1.2}
.pc-paper .pc-amount{direction:ltr;font-weight:700;font-size:10.5pt!important;white-space:normal;font-variant-numeric:tabular-nums}
.pc-paper .pc-description{text-align:right;padding:2mm 2.1mm}
.pc-paper .pc-description small{display:block;font-size:9pt!important;line-height:1.45;margin-top:.7mm}
.pc-paper .pc-total th,.pc-paper .pc-total td{background:#dce9db;color:var(--pc-green);font-weight:800;font-size:11.5pt!important;border-top:1.5px solid var(--pc-green)!important}
.pc-paper[style] .pc-total th,.pc-paper[style] .pc-total td{background:var(--pc-soft)}
.pc-paper[style] .pc-note,.pc-paper[style] .pc-vat{background:var(--pc-soft);color:var(--pc-green)}.pc-paper[style] small.en,.pc-paper[style] .pc-reg{color:var(--pc-green)}
.pc-vat{text-align:center;margin:0 auto 2.5mm;width:max-content;max-width:100%;border:1px solid var(--pc-line);background:#f5f8f3;border-radius:15px;padding:.8mm 3mm;color:var(--pc-green);font-weight:700;font-size:9pt}
.pc-paper .pc-approval{margin-top:0}
.pc-paper .pc-approval th{background:var(--pc-soft);color:var(--pc-green)}
.pc-approval .pc-sign{height:10mm}.pc-approval .pc-seal{height:18mm}.pc-seal :is(img,canvas){max-width:100%;height:16mm;object-fit:contain;display:block;margin:auto}
.pc-paper .pc-approval .pc-msg{padding:2mm;font-weight:700;line-height:1.55;border-block-end:0!important}.pc-paper .pc-approval small{font-size:9pt!important}
.pc-paper .pc-note{display:block!important;height:auto;margin:0;padding:2mm 3mm;border:1px solid var(--pc-line);border-radius:3mm;background:#f6f9f5;text-align:center;color:#344d3d;font-size:10pt;line-height:1.55;break-inside:avoid}
.pc-paper .pc-note small{display:block;font-size:8.5pt!important;color:#52685a;margin-top:.7mm}
.pc-paper .pc-iban{font-weight:800;color:var(--pc-green);font-size:10pt!important;overflow-wrap:anywhere}
.pc-warning{color:#a61b1b;font-weight:700;border:1px solid #dcb1a8;border-radius:2mm;background:#fff5f3;padding:1.3mm 2mm;margin:0 0 2.5mm;font-size:9pt;line-height:1.45}
.pc-paper .pc-draft{color:#9b2525;font-weight:800;border:1px solid #cc8e87;border-radius:2mm;background:#fff6f5;text-align:center;padding:1.3mm 2mm;margin:0 0 2.5mm;font-size:10pt;line-height:1.4}
.pc-paper .pc-credit{font-size:9pt!important;margin:0 0 2.5mm;line-height:1.45}
@media screen and (max-width:570px){.pc-window{padding:7px}.pc-controls{flex-wrap:wrap}.pc-paper{padding:10px;min-height:0;font-size:9pt}.pc-paper td,.pc-paper th{padding:5px 3px;font-size:8pt!important}.pc-paper .pc-letterhead{grid-template-columns:minmax(0,1fr) 69px minmax(0,1fr);gap:6px;min-height:0}.pc-paper .pc-brand b{font-size:10pt!important}.pc-paper .pc-amount{font-size:8pt!important}.pc-paper .pc-title{font-size:14pt!important}.pc-logo :is(img,canvas){width:69px;height:65px}.pc-paper .pc-note{font-size:9pt}.pc-paper small.en{font-size:7pt!important}}
@media print{
 .pc-paper{width:100%;max-width:none;min-height:0;margin:0 auto;padding:0;box-shadow:none;print-color-adjust:exact;-webkit-print-color-adjust:exact}
 /* Global print CSS hides all header/footer elements. Explicitly keep both in the cloned form. */
 .single-print-content .pc-paper .pc-letterhead{display:grid!important}
 .single-print-content .pc-paper .pc-note{display:block!important}
 .pc-controls,.pc-delivery,.pc-warning.no-print{display:none!important}
 .pc-paper table,.pc-paper tr{break-inside:avoid}
}

`;
export default function PaymentClaim({claim,contract,installment,profiles,claims,projectClaims=claims,onClose,onIssue,onSend,onConfirmPrint,onConfirmEmail,busy=false}){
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
 useLayoutEffect(()=>installSinglePagePrint(window,{record:paper.current,marginMm:12,centerHorizontally:true,suppressBrowserHeaders:true}),[]);
 const previous=projectClaims.filter(x=>x.id!==claim.id&&x.status==='issued'&&(!issued||String(x.issued_at||x.created_at)<String(claim.issued_at||claim.created_at))).length;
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
 const [printAttempted,setPrintAttempted]=useState(false);
 const [printConfirmed,setPrintConfirmed]=useState(false);
 const [emailAddress,setEmailAddress]=useState(claim.last_email_prepared_recipient||contract.customer_email||'');
 const [emailLink,setEmailLink]=useState('');
 const [emailOpened,setEmailOpened]=useState(false);
 const [emailConfirmed,setEmailConfirmed]=useState(false);
 const [deliveryBusy,setDeliveryBusy]=useState(false);
 const [deliveryNote,setDeliveryNote]=useState('');
 const validEmail=/^[^@\s,;]+@[^@\s,;]+\.[^@\s,;]+$/.test(emailAddress.trim());
 const pendingPrepared=claim.last_email_prepared_recipient===emailAddress.trim()&&Boolean(claim.last_email_prepared_at)&&(!claim.last_email_sent_at||claim.last_email_prepared_at>claim.last_email_sent_at);
 const printClaim=()=>{window.print();setPrintAttempted(true);setPrintConfirmed(false);};
 const confirmPrint=async()=>{if(!onConfirmPrint||!window.confirm('هل أكملت فعليًا طباعة المطالبة أو حفظ ملف PDF؟'))return;setDeliveryBusy(true);try{if(await onConfirmPrint()){setPrintConfirmed(true);setPrintAttempted(false);setDeliveryNote('تم توثيق الطباعة / حفظ PDF في السجل.');}else setDeliveryNote('تعذر توثيق العملية، حاول مجددًا.');}finally{setDeliveryBusy(false)}};
 const prepareEmail=async()=>{if(!onSend||!validEmail)return;setDeliveryBusy(true);setDeliveryNote('');setEmailLink('');setEmailOpened(false);setEmailConfirmed(false);try{const link=await onSend(emailAddress.trim());if(link){setEmailLink(link);setDeliveryNote('تم تجهيز الرسالة. افتح البريد وأرفق ملف PDF المحفوظ ثم أرسلها.');}else setDeliveryNote('تعذر تجهيز البريد. تحقق من العنوان والصلاحية.');}finally{setDeliveryBusy(false)}};
 const confirmEmail=async()=>{if(!onConfirmEmail||!validEmail||(!emailOpened&&!pendingPrepared)||!window.confirm('أؤكد أنني أرسلت المطالبة فعليًا إلى '+emailAddress.trim()+' مع إرفاق PDF.'))return;setDeliveryBusy(true);try{if(await onConfirmEmail(emailAddress.trim())){setEmailConfirmed(true);setEmailOpened(false);setDeliveryNote('تم توثيق الإرسال بعد تأكيدك؛ لا يعني ذلك تأكيد استلام العميل.');}else setDeliveryNote('تعذر توثيق الإرسال، حاول مجددًا.');}finally{setDeliveryBusy(false)}};

 return createPortal(<div className="pc-shell" dir="rtl" role="presentation"><style>{css}</style><section className="pc-window" role="dialog" aria-modal="true" aria-label="معاينة المطالبة المالية">
 <div className="pc-controls"><div><strong>معاينة المطالبة المالية</strong><small style={{display:'block'}}>{issued?'صادرة رسميًا':preview?'معاينة الدفعة التعاقدية — لا تثبت الاستحقاق':'مسودة قبل الإصدار'}</small></div><div style={{display:'flex',gap:6,flexWrap:'wrap'}}>{onIssue&&claim.status==='ready'&&<button className="primary" type="button" disabled={!ready||busy} onClick={onIssue}>تأكيد الإصدار الرسمي</button>}<button className="primary" type="button" disabled={!ready} onClick={printClaim}>{ready?(issued?'طباعة / حفظ PDF':'طباعة مسودة / حفظ PDF'):'جارٍ تحميل الهوية…'}</button><button type="button" onClick={onClose}>إغلاق</button></div></div>
 <div className="pc-delivery no-print">
 {onConfirmPrint&&<div className="pc-print-confirm"><span>{printConfirmed?'تم توثيق الطباعة':printAttempted?'أكد إتمام الطباعة أو حفظ PDF بعد إغلاق مربع الطباعة.':'بعد الطباعة أو حفظ PDF، سجّل التاريخ بالتأكيد.'}</span>{printAttempted&&<button type="button" disabled={deliveryBusy||busy} onClick={confirmPrint}>تأكيد الطباعة / حفظ PDF</button>}</div>}
 {onSend&&issued&&<div className="pc-email-delivery"><label>بريد العميل<input type="email" autoComplete="email" value={emailAddress} onChange={e=>{setEmailAddress(e.target.value);setEmailLink('');setEmailOpened(false);setEmailConfirmed(false);setDeliveryNote('')}} placeholder="name@example.com"/></label><button type="button" disabled={!validEmail||!ready||busy||deliveryBusy} onClick={prepareEmail}>تجهيز رسالة الإيميل</button>{emailLink&&<a className="pc-email-link" href={emailLink} onClick={()=>setEmailOpened(true)}>فتح البريد وإرفاق PDF</a>}{onConfirmEmail&&!emailConfirmed&&(emailOpened||pendingPrepared)&&<button type="button" disabled={deliveryBusy||busy||!validEmail} onClick={confirmEmail}>تأكيد تم الإرسال</button>}<small>يُرسل الملف من برنامج البريد الخاص بك. لا يُحتسب الإرسال بمجرد تجهيز الرسالة.</small></div>}
 {deliveryNote&&<small role="status" aria-live="polite">{deliveryNote}</small>}
 </div>
 {issued&&sealState==='missing'&&<div className="pc-warning no-print">لا يوجد ختم محفوظ للمطالبة من هوية هذه الشركة وقت الإصدار، أو تعذر تحميله. لن يُستخدم ختم شركة أخرى.</div>}
 <article ref={paper} className="pc-paper" style={claimCompanyStyle(company)}>
 <header className="pc-letterhead"><div className="pc-brand"><b>{brand}</b><small>{corporate.english_name||(company==='مسكن الكيان'?'MASKAN ALKAYAN CONTRACTING CO.':'')}</small></div><div className="pc-logo">{logo&&logoState!=='missing'?<img src={logo} alt="شعار الشركة" data-print-brand="logo" onLoad={()=>setLogoState('ready')} onError={()=>setLogoState('missing')}/>:<strong>{company}</strong>}</div><div className="pc-reg">سجل تجاري: <b dir="ltr">{corporate.commercial_registration||'—'}</b></div></header>
 <div className="pc-title">مطالبة مالية<small className="en">Payment Claim</small></div>
 {!issued&&<div className="pc-draft">{preview?'مسودة تعاقدية — لا تثبت الاستحقاق ولا تصلح للإرسال':'مسودة للمراجعة — غير صادرة وغير مختومة'}</div>}
 <div className="pc-party"><span>السادة : {d.customer||contract.customer}</span><span>المحترمين</span></div>
 <table><colgroup><col style={{width:'18%'}}/><col style={{width:'18%'}}/><col style={{width:'18%'}}/><col style={{width:'28%'}}/><col style={{width:'18%'}}/></colgroup><tbody>
 <tr><th>الرقم <small className="en">#</small></th><th>التاريخ<small className="en">Date</small></th><th>النوع<small className="en">Type</small></th><th>قيمة العقد شامل الضريبة</th><th>عدد المطالبات السابقة</th></tr>
 <tr><td dir="ltr">{preview?<><b className="pc-draft-ref">{claim.preview_reference||('PV-'+(installment?.installment_no||contract.contract_no))}</b><small className="en">مرجع مسودة غير رسمي</small></>:<b>{claim.claim_no||'—'}</b>}</td><td dir="ltr">{dateOnly(claim.issued_at||claim.submitted_at||claim.raised_at)}</td><td>{issued?'مطالبة مالية':'مسودة'}</td><td className="pc-amount">{money(contractGross)}</td><td><b>{previous}</b></td></tr>
 </tbody></table>
 <table><colgroup><col style={{width:'23%'}}/><col style={{width:'47%'}}/><col style={{width:'30%'}}/></colgroup><tbody><tr><th>رقم المشروع / العقد<small className="en">Project / Contract No.</small></th><th>اسم المشروع<small className="en">Project Name</small></th><th>اسم العميل / الجهة<small className="en">Customer Name</small></th></tr><tr><td dir="ltr"><b>{d.contract_no||contract.contract_no}</b></td><td><b>{d.project_name||contract.project_name}</b></td><td><b>{d.customer||contract.customer}</b></td></tr></tbody></table>
 <table><colgroup><col style={{width:'6%'}}/><col style={{width:'15%'}}/><col style={{width:'35%'}}/><col style={{width:'17%'}}/><col style={{width:'27%'}}/></colgroup><thead><tr><th>#</th><th>رقم البند<small className="en">Item Code</small></th><th>وصف المطالبة / البند<small className="en">Claim / Item Description</small></th><th>نسبة المطالبة<small className="en">Claim %</small></th><th>قيمة المطالبة قبل الضريبة</th></tr></thead><tbody><tr><td>1</td><td dir="ltr">{itemCode}</td><td className="pc-description"><b>{statement}</b>{condition&&condition!==statement&&<small style={{display:'block'}}>{condition}</small>}{d.source&&<small style={{display:'block',color:'#74674d'}}>المصدر: {d.source}</small>}{contractualPct!=null&&contractualPct!==''&&Math.abs(num(contractualPct)-claimedPct)>.005&&<small style={{display:'block'}}>نسبة صافي المبلغ: {pct(claimedPct)}</small>}</td><td><b dir="ltr">{contractualPct==null||contractualPct===''?'مبلغ ثابت':pct(contractualPct)}</b></td><td className="pc-amount">{money(ex)} ر.س</td></tr></tbody></table>
 {preview&&<p className="pc-warning">{d.preview_note||'القيمة التعاقدية لهذه الدفعة قبل خصم المحصل سابقًا؛ لا تمثل استحقاقًا معتمدًا.'}</p>}{previousCredit>0&&<p className="pc-credit">قيمة الدفعة شاملة الضريبة: {money(d.contractual_gross)} ر.س · محصل سابقًا: {money(previousCredit)} ر.س · المطالبة بالقيمة المتبقية فقط.</p>}
 <table><tbody><tr><th>قيمة المطالبة قبل الضريبة <small className="en">Sub Total</small></th><td className="pc-amount">{money(ex)} ر.س</td></tr><tr><th>قيمة الضريبة المضافة {pct(vatRate*100)}</th><td className="pc-amount">{money(vat)} ر.س</td></tr><tr className="pc-total"><th>قيمة المطالبة شامل الضريبة <small className="en">Total</small></th><td className="pc-amount">{money(gross)} ر.س</td></tr></tbody></table>
 <div className="pc-vat">VAT {pct(vatRate*100)} — قيمة الضريبة المضافة</div>
 <div className="pc-section-title">الاعتماد والتوقيع / APPROVAL &amp; SIGNATURE</div>
 <table className="pc-approval"><colgroup><col style={{width:'9%'}}/><col style={{width:'25%'}}/><col style={{width:'32%'}}/><col style={{width:'9%'}}/><col style={{width:'25%'}}/></colgroup><tbody>
 <tr><th>المالك</th><td>{d.customer||contract.customer}</td><td rowSpan={3} className="pc-msg">{preview?'يُراجع جدول الدفعات وشرط الاستحقاق قبل اعتماد المطالبة.':'عميلنا العزيز الرجاء التكرم باعتماد المطالبة والسداد في أقرب وقت.'}<br/><small>اعتماد مدير المشروع: {d.manager_name||'—'}<br/>{d.approved_on||''}</small></td><th>المقاول</th><td>{brand}</td></tr>
 <tr><th>التوقيع</th><td className="pc-sign"></td><th>التوقيع</th><td className="pc-sign">{issued?<small>صادرة إلكترونيًا<br/>{dateOnly(claim.issued_at||claim.submitted_at)}</small>:''}</td></tr>
 <tr><th>الختم</th><td className="pc-seal"></td><th>الختم</th><td className="pc-seal">{hasSeal&&sealState!=='missing'?<img src={'/api/client-finance?claim_stamp='+encodeURIComponent(claim.id)} alt="ختم الشركة المعتمد" data-print-brand="stamp" onLoad={()=>setSealState('ready')} onError={()=>setSealState('missing')}/>:<small>{issued?'الختم غير متاح':'مسودة — دون ختم'}</small>}</td></tr>
 </tbody></table>
 <footer className="pc-note">{issued?<>نرجو التكرم بصرف الدفعة المذكورة باسم: <b>{brand}</b> بإصدار شيك أو تحويل للحساب الرسمي.</>:<>بيانات الشركة والحساب للمراجعة فقط: <b>{brand}</b></>}<br/>{corporate.bank_name||'البنك غير مسجل'} · <b className="pc-iban" dir="ltr">{corporate.iban||'الآيبان غير مسجل'}</b>{corporate.bank_account&&<> · رقم الحساب: {corporate.bank_account}</>}<div>ولكم فائق الشكر والتقدير،</div><small style={{display:'block',color:'#666'}}>مطالبة مالية وليست فاتورة ضريبية</small></footer>
 </article></section></div>,document.body);
}
