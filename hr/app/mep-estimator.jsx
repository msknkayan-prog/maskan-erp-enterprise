// @ts-nocheck
'use client';
import {pricingPermission} from '../lib/mep-pricing-permissions.mjs';
import {validWastePercent,wasteInput} from '../lib/mep-waste.mjs';
import {Fragment,useState,useEffect,useMemo,useRef,useId} from 'react';
import {makeProject,makeScenario,makeServiceProject,makeServiceScenario,templates,totals,rowCost,money,summaryRows,exportRows,rescale,workspaceOK,id,costMap,coveredBy,phaseOf,phases,trades,sortItems,reconcileCatalog,referenceNumber,quoteSnapshot,validQuoteSnapshot,deriveRiahMepDraft,quoteIssueError,blankQuoteSnapshot,isBasketQuote,enableBlankBasket,quotePricingScenario,estimatePricingScenario,estimateBaseTrades,estimateTradeOptions,addEstimateBasketRows,openServiceStudy,takeoffMode,switchTakeoffMode,isFixedTakeoffRow,takeoffTotalQuantity,allocateTakeoffQuantity,takeoffDisplayRows,finishingPotentialCandidates,withFinishingPotentialRows,commitPotentialStudyRow,profitPricing,draftReference,studyProjectName,studyDistrict,studyLocation,filterStudies,newStudyMetadata,pricingCustomerOptions,pricingRecipientCompanies,filterPricingCustomers,pricingProjectOptions,filterPricingProjects,pricingProjectSelection,pricingProjectManual,pricingStudyRegister,filterIssuedPricingQuotes,restoreFoundationCatalog,riyadhQuoteDate,quoteDateOrToday,newPricingMetadata,createManualStudyRow,editableQuoteCopy,executionRows,isExecutionRow,editablePricingRows,projectExpenseRows,projectExpenseCost,projectExpenseExportRows} from '../lib/mep-estimator.mjs';
import {foundationGroups,foundationSections,isFoundationRow,foundationShares,foundationParts,foundationQuantity,foundationBreakdown,foundationSectionText,assignFoundation,moveFoundationQuantity,foundationRollup,foundationReport,foundationFilterShare,foundationFilterQuantity,foundationNeedsAllocation,FOUNDATION_UNALLOCATED,isSharedFoundationSection,foundationTableLayout,foundationCandidateLists,setFoundationSectionQuantity} from '../lib/mep-foundation-sections.mjs';
import {serviceGroups,findMepService,serviceScopeOptions,serviceAllowsRow,serviceAllowsBasket} from '../lib/mep-service-navigation.mjs';
import {multiSheetWorkbookBytes} from '../lib/sheets.mjs';
import {companyPrintIdentity} from '../lib/company-brand.mjs';
import {prepareBrandedPrintWindow,createPrintLogoCache} from '../lib/single-page-print.mjs';
import {buildMepQuotePrintHtml,buildMepEstimatePrintHtml} from '../lib/mep-quote-print.mjs';
import './mep-estimator.css';
import PricingUnitPicker from './pricing-unit-picker.jsx';
import {companies,companyDisplayName} from '../lib/modules.mjs';
import PriceBasket,{SelectedQuoteLines} from './price-basket.jsx';
import PriceReferenceLink from './price-reference-link.jsx';
import {catalogWithBasket,reconcileBasket,linkBasketRow,unlinkBasketRow,sourceBasketCatalog,setStudyMaterialRate,studyReferenceRate,restoreStudyMaterialRate,applyStudyPricingEdits,pricingUnitKey,studyUnitRate,studyUnitPriceReference,catalogUnitEdit} from '../lib/mep-price-basket.mjs';
import {addBasketRows,addHvacBasketRows} from '../lib/price-basket.mjs';

import StructuralContractTemplate from './structural-contract-template.jsx';
import FinishingContractTemplate from './finishing-contract-template.jsx';
import HvacContractTemplate from './hvac-contract-template.jsx';
import RiahMepForm from './riah-mep-form.jsx';
import {RIAH_MEP_KIND,RIAH_MEP_TITLE,riahMepDraftOK,newRiahMepQuote,riahMepQuoteError,riahMepTotals} from '../lib/riah-mep-quote.mjs';
import RiahStructureForm from './riah-structure-form.jsx';
import {RIAH_QUOTE_KIND,RIAH_QUOTE_TITLE,isRiahCompany,newRiahQuote,riahDraftOK,riahQuoteError,riahTotals} from '../lib/riah-structure-quote.mjs';
import ConcealedHvacForm from './concealed-hvac-form.jsx';
import {HVAC_QUOTE_KIND,newHvacQuote,hvacDraftOK,hvacQuoteError,hvacTotals,hvacLineTotal,hvacGroups} from '../lib/concealed-hvac-quote.mjs';
const copy=x=>JSON.parse(JSON.stringify(x));
const stableQuote=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const newBasketProject=p=>({...p,scenarios:p.scenarios.map(enableBlankBasket)});
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const num=e=>e.target.value===''?'':Math.max(0,Number(e.target.value));
const costLabels={plumbing:'السباكة',electric:'الكهرباء',hvac:'التكييف',material:'المواد',labor:'الفنيون والمساعدون',engineer:'الإشراف الهندسي',pre:'قبل الضريبة',vat:'ضريبة المواد',post:'المبلغ المحسوب شامل الضريبة',perMeter:'التكلفة / م² قبل الضريبة'};
const fmt=v=>typeof v==='number'?money(v):v;
function download(bytes,name){const url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);}
// Search and choose the shared customer name, or keep a manually entered new client.
function PricingCustomerPicker({value='',onChange,options,disabled=false,required=false}){
 const uid=useId(),inputId=uid+'-customer',listId=uid+'-customer-list',root=useRef(null),input=useRef(null);
 const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[cursor,setCursor]=useState(-1);
 const matches=useMemo(()=>filterPricingCustomers(options,query),[options,query]);
 const active=cursor>=0&&cursor<matches.length?cursor:-1;
 const close=()=>{setOpen(false);setCursor(-1);};
 const choose=name=>{onChange(name);close();};
 useEffect(()=>{if(disabled){setOpen(false);setCursor(-1);}},[disabled]);
 useEffect(()=>{if(active>=0&&open)root.current?.querySelector('[data-customer-index="'+active+'"]')?.scrollIntoView({block:'nearest'});},[active,open]);
 function keys(e){
  if(e.key==='Escape'&&open){e.preventDefault();e.stopPropagation();close();return;}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   e.preventDefault();if(!open){setQuery('');setOpen(true);setCursor(e.key==='ArrowDown'?0:-1);return;}
   if(matches.length)setCursor(index=>e.key==='ArrowDown'?(index+1)%matches.length:(index<=0?matches.length-1:index-1));return;
  }
  if(e.key==='Enter'&&open&&active>=0){e.preventDefault();choose(matches[active]);}
 }
 return <div className="mep-customer-picker" ref={root} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))close();}}>
  <label htmlFor={inputId}>اسم العميل</label>
  <div className="mep-customer-input">
   <input ref={input} id={inputId} aria-label="اسم العميل" role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={listId} aria-activedescendant={open&&active>=0?listId+'-'+active:undefined} autoComplete="off" required={required} maxLength={300} value={value??''} disabled={disabled} placeholder="ابحث باسم العميل أو اكتبه يدويًا" onFocus={()=>{setQuery(value||'');setOpen(true);setCursor(-1);}} onChange={e=>{onChange(e.target.value);setQuery(e.target.value);setOpen(true);setCursor(-1);}} onKeyDown={keys}/>
   <button type="button" aria-label="عرض قائمة عملاء المشاريع والتكاليف" aria-expanded={open} aria-controls={listId} disabled={disabled} onPointerDown={e=>e.preventDefault()} onClick={()=>{if(open){close();}else{input.current?.focus();setQuery('');setCursor(-1);setOpen(true);}}}><span aria-hidden="true">{open?'▴':'▾'}</span></button>
  </div>
  {open&&!disabled&&<div className="mep-customer-dropdown" id={listId} role="listbox" aria-label="عملاء المشاريع والتكاليف">
   <div className="mep-customer-options">{matches.map((name,i)=><button type="button" key={name} id={listId+'-'+i} data-customer-index={i} role="option" aria-selected={name===value} tabIndex={-1} className={i===active?'mep-customer-active':''} onPointerDown={e=>e.preventDefault()} onMouseEnter={()=>setCursor(i)} onClick={()=>choose(name)}>{name}</button>)}</div>
   {!matches.length&&<p role="status">لا توجد نتائج مطابقة؛ يمكنك إدخال اسم عميل جديد.</p>}
   {matches.length>0&&<small role="status">{matches.length} عميل متاح</small>}
  </div>}
 </div>;
}
// Choosing a recipient company writes the same customer field used by all quote templates.
function PricingRecipientCompany({value,options,disabled,onChange}){
 return <label>الشركة الموجّه إليها العرض<select aria-label="الشركة الموجّه إليها العرض" value={options.includes(value)?value:''} disabled={disabled} onChange={e=>{if(e.target.value)onChange(e.target.value);}} title="اختيار اسم الجهة المستلمة؛ لا يغير الشركة المصدرة للعرض"><option value="" disabled>اختر شركة مستلمة</option>{options.map(name=><option value={name} key={name}>{name}</option>)}</select></label>;
}
// Project picker: search by the registered name or code, keep a manual new project,
 // and persist the actual project ID rather than linking by a potentially duplicate name.
function PricingProjectPicker({value='',projectId='',options,onChange,onSelect,disabled=false,required=false}){
 const uid=useId(),inputId=uid+'-project',listId=uid+'-project-list',root=useRef(null),input=useRef(null);
 const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[cursor,setCursor]=useState(-1);
 const matches=useMemo(()=>filterPricingProjects(options,query),[options,query]);
 const active=cursor>=0&&cursor<matches.length?cursor:-1;
 const close=()=>{setOpen(false);setCursor(-1);};
 const choose=option=>{onSelect(option.id);close();};
 useEffect(()=>{if(disabled){setOpen(false);setCursor(-1);}},[disabled]);
 useEffect(()=>{if(active>=0&&open)root.current?.querySelector('[data-project-index="'+active+'"]')?.scrollIntoView({block:'nearest'});},[active,open]);
 function keys(e){
  if(e.key==='Escape'&&open){e.preventDefault();e.stopPropagation();close();return;}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   e.preventDefault();if(!open){setQuery('');setOpen(true);setCursor(e.key==='ArrowDown'?0:-1);return;}
   if(matches.length)setCursor(index=>e.key==='ArrowDown'?(index+1)%matches.length:(index<=0?matches.length-1:index-1));return;
  }
  if(e.key==='Enter'&&open&&active>=0){e.preventDefault();choose(matches[active]);}
 }
 return <div className="mep-customer-picker mep-project-picker" ref={root} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))close();}}>
  <label htmlFor={inputId}>اسم المشروع</label>
  <div className="mep-customer-input">
   <input ref={input} id={inputId} aria-label="اسم المشروع" role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={listId} aria-activedescendant={open&&active>=0?listId+'-'+active:undefined} autoComplete="off" required={required} maxLength={300} value={value??''} disabled={disabled} placeholder="ابحث باسم المشروع أو رمزه" onFocus={()=>{setQuery(value||'');setOpen(true);setCursor(-1);}} onChange={e=>{onChange(e.target.value);setQuery(e.target.value);setOpen(true);setCursor(-1);}} onKeyDown={keys}/>
   <button type="button" aria-label="عرض قائمة المشاريع والتكاليف" aria-expanded={open} aria-controls={listId} disabled={disabled} onPointerDown={e=>e.preventDefault()} onClick={()=>{if(open){close();}else{input.current?.focus();setQuery('');setCursor(-1);setOpen(true);}}}><span aria-hidden="true">{open?'▴':'▾'}</span></button>
  </div>
  {open&&!disabled&&<div className="mep-customer-dropdown" id={listId} role="listbox" aria-label="المشاريع والتكاليف">
   <div className="mep-customer-options">{matches.map((option,i)=><button type="button" key={option.id} id={listId+'-'+i} data-project-index={i} role="option" aria-selected={option.id===String(projectId)} tabIndex={-1} className={i===active?'mep-customer-active':''} onPointerDown={e=>e.preventDefault()} onMouseEnter={()=>setCursor(i)} onClick={()=>choose(option)}>{option.name}{option.code&&<small dir="ltr">{option.code}</small>}</button>)}</div>
   {!matches.length&&<p role="status">لا توجد نتائج مطابقة؛ يمكنك كتابة اسم مشروع جديد للدراسة المستقلة.</p>}
   {matches.length>0&&<small role="status">{matches.length} مشروع متاح</small>}
  </div>}
 </div>;
}
function FoundationDistribution({row,disabled,onChange}){
 const groups=foundationGroups(row.trade),sections=foundationSections(row.trade),parts=foundationParts(row),shares=foundationShares(row),keys=Object.keys(shares);
 const [source,setSource]=useState(''),[target,setTarget]=useState(''),[amount,setAmount]=useState('');
 const from=keys.includes(source)?source:keys.find(isSharedFoundationSection)||keys[0],compatible=groups.find(g=>g.sections.some(x=>x.id===from)),to=sections.some(x=>x.id===target)&&target!==from?target:compatible?.sections.find(x=>x.id!==from&&!isSharedFoundationSection(x.id))?.id||sections.find(x=>x.id!==from)?.id;
 const q=Number(amount),canMove=Number.isFinite(q)&&q>0&&q<=(parts[from]||0)+1e-9;
 function options(except){return groups.map(g=><optgroup key={g.id} label={g.label}>{g.sections.filter(x=>x.id!==except).map(x=><option key={x.id} value={x.id}>{x.label}</option>)}</optgroup>);}
 return <details className="mep-foundation-distribution"><summary className={keys.some(isSharedFoundationSection)?'mep-foundation-unassigned':''}>{keys.some(isSharedFoundationSection)?'توزيع الحصر المشترك':'تغيير التوزيع'}</summary><div className="mep-foundation-allocation"><label>تخصيص كامل الصنف<select aria-label={'تخصيص قسم '+row.code} value={keys.length===1?keys[0]:''} disabled={disabled} onChange={e=>{if(e.target.value)onChange(assignFoundation(row,e.target.value));}}><option value="" disabled>موزع بين عدة أقسام</option>{options()}</select></label>{foundationQuantity(row)>0&&<><div className="mep-foundation-split"><label>من<select value={from} disabled={disabled} onChange={e=>{setSource(e.target.value);setTarget('');setAmount('');}}>{keys.map(k=><option key={k} value={k}>{sections.find(x=>x.id===k)?.label} ({parts[k]})</option>)}</select></label><label>إلى<select value={to} disabled={disabled} onChange={e=>setTarget(e.target.value)}>{options(from)}</select></label><label>كمية النقل<input type="number" min="0" max={parts[from]||0} step="any" value={amount} disabled={disabled} onChange={e=>setAmount(e.target.value)}/></label><button type="button" disabled={disabled||!(parts[from]>0)} onClick={()=>setAmount(String(parts[from]))}>كل الكمية المتبقية</button><button type="button" disabled={disabled||!canMove} onClick={()=>{onChange(moveFoundationQuantity(row,from,to,amount));setAmount('');}}>توزيع الكمية</button></div><small>إجمالي الحصر وسعر الوحدة لا يتغيران.</small></>}</div></details>;
}
// Quantity is local while editing, so a split line cannot disappear mid-keystroke.
function FoundationQuantityInput({row,section,disabled,onCommit}){
 const current=takeoffTotalQuantity(row.qty)===''&&Object.keys(foundationShares(row)).length===1?'':foundationParts(row)[section]||0;
 const [draft,setDraft]=useState(String(current)),[focused,setFocused]=useState(false);
 useEffect(()=>{if(!focused)setDraft(String(current));},[current,focused]);
 return <input aria-label={'كمية القسم '+row.code+' '+section} title="كمية هذا القسم فقط" disabled={disabled} type="number" min="0" max="100000000" step="any" value={draft} placeholder="الكمية" onFocus={()=>setFocused(true)} onChange={e=>setDraft(e.target.value)} onBlur={()=>{setFocused(false);if(draft!==String(current))onCommit(draft);}} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur();}if(e.key==='Escape'){setDraft(String(current));}}}/>;
}
function PricingReferenceCell({row,catalogMap,basket,laborOnly=false,disabled=true,onChange}){
 const ref=studyUnitPriceReference(row,catalogMap,basket,laborOnly);
 const title=ref.kind==='manual'?'مرجع معدل لهذه الدراسة فقط — لا يغير تكلفة الصنف أو دليل الأسعار':ref.kind==='full'?'سعر الوحدة المرجعي قبل الضريبة (المواد والأجور من الدليل)':ref.kind==='material'?'سعر المادة فقط من السلة — لا تتوفر أجور مرجعية للمقارنة':ref.kind==='different-unit'?'الوحدة المعدلة تختلف عن الوحدة المرجعية؛ أدخل مرجعًا مناسبًا':'أدخل السعر المرجعي الخاص بالدراسة';
 return <td className="mep-num mep-reference-price" title={title}><div className="mep-reference-edit"><input type="number" min="0" max="100000000" step="any" aria-label={'سعر الوحدة المرجعي '+row.code} value={ref.value??''} placeholder="—" disabled={disabled} onChange={e=>onChange?.(num(e))}/>{ref.kind==='manual'&&<button type="button" className="mep-reference-reset" disabled={disabled} title="استعادة المرجع الأصلي من الدليل" aria-label={'استعادة المرجع الأصلي '+row.code} onClick={()=>onChange?.(undefined)}>↺</button>}</div>{ref.kind==='material'&&<small>مواد فقط</small>}</td>;
}
function WastePercentInput({value,disabled,onChange,label,affectedCost,enter}){
 return <div className="mep-waste-field"><input type="number" min="0" max="100" step="0.01" aria-label={label} title="نسبة هدر المواد فقط؛ لا تؤثر في كمية التنفيذ أو أجور العمالة" value={value??0} disabled={disabled} onChange={e=>onChange(wasteInput(e.target.value))} onKeyDown={enter?e=>{if(e.key==='Enter'){e.preventDefault();void enter();}}:undefined}/>{affectedCost>0&&<small title="تكلفة الهدر ضمن إجمالي المواد">+ {money(affectedCost)}</small>}</div>;
}
function ManualPricingRow({entry,scenario,unitChoices,laborOnly=false,busy,onCommit,onCancel}){
 const [fields,setFields]=useState({name:'',description:'',unit:'عدد',qty:'',material:laborOnly?0:'',wastePercent:0,labor:'',referenceUnitPriceOverride:'',note:'',stage:entry.stage});
 const [submitting,setSubmitting]=useState(false),[feedback,setFeedback]=useState('');
 const row=createManualStudyRow(scenario,{...entry,...fields});
 const rate=studyUnitRate(fields,laborOnly),total=rate===undefined||fields.qty===''?undefined:rate*fields.qty;
 const change=(key,value)=>{setFields(old=>({...old,[key]:value}));setFeedback('');};
 const submit=async()=>{if(!row||submitting||busy)return;setSubmitting(true);setFeedback('');try{if(!await onCommit(row,entry))setFeedback('تعذر الحفظ؛ أعد المحاولة');}finally{setSubmitting(false);}};
 const field=(key,label,max)=> <input aria-label={label+' للبند الجديد'} autoFocus={key==='name'} placeholder={label} maxLength={max} value={fields[key]} disabled={busy||submitting} onChange={e=>change(key,e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();void submit();}}}/>;
 const rateField=(key,label)=> <input type="number" min="0" max="100000000" step="any" aria-label={label+' للبند الجديد'} placeholder={label} value={fields[key]} disabled={busy||submitting||key==='material'&&laborOnly} onChange={e=>change(key,num(e))} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();void submit();}}}/>;
 const stages=['تأسيس','تشطيب','تركيب','اختبار'].filter(stage=>createManualStudyRow(scenario,{...entry,...fields,stage,name:'صنف',unit:'عدد',qty:'',material:0,labor:0}));
 return <tr className="mep-new-pricing-line">
 <td><b>بند جديد</b>{!entry.section&&<select aria-label="مرحلة البند الجديد" value={fields.stage} disabled={busy||submitting} onChange={e=>change('stage',e.target.value)}>{stages.map(stage=><option key={stage}>{stage}</option>)}</select>}</td>
 <td>{field('name','اسم الصنف',500)}</td><td>{field('description','الوصف',500)}</td>
 <td><PricingUnitPicker label="وحدة البند الجديد" options={unitChoices} value={fields.unit} disabled={busy||submitting} onChange={v=>change('unit',v)}/></td>
 <td>{rateField('qty','الكمية')}</td><td>{rateField('material','المواد')}</td><td><WastePercentInput value={fields.wastePercent} disabled={busy||submitting||laborOnly} label="نسبة الهدر للبند الجديد" onChange={v=>change('wastePercent',v)} enter={submit}/></td><td>{rateField('labor','الأجور')}</td>
 <td className="mep-num mep-reference-price">{rateField('referenceUnitPriceOverride','سعر الوحدة المرجعي')}</td><td className="mep-num">{rate===undefined?'—':money(rate)}</td><td className="mep-num">{total===undefined?'—':money(total)}</td>
 <td><div className="mep-row-save"><button type="button" className="mep-save-inputs" disabled={!row||busy||submitting} onClick={submit}>{submitting?'جارٍ الحفظ…':'حفظ البند'}</button><button type="button" disabled={busy||submitting} onClick={onCancel}>إلغاء</button>{feedback&&<small role="status">{feedback}</small>}</div></td><td>{field('note','ملاحظة',500)}</td>
 </tr>;
}
function FoundationPotentialRow({candidate,section,canEdit,canCreate,laborOnly=false,onApply,catalogMap,basket,unitChoices}){
 const {row:r,existing,blocked}=candidate,parts=existing&&section.id!=='finishing'?foundationParts(r):{},sharedQty=Object.entries(parts).filter(([k])=>isSharedFoundationSection(k)).reduce((n,[,v])=>n+v,0);
 const [quantity,setQuantity]=useState(''),[edits,setEdits]=useState({}),[submitting,setSubmitting]=useState(false),[saveFeedback,setSaveFeedback]=useState('');
 const shown={...r,...edits},q=quantity===''?null:Number(quantity);
 const allowedRate=v=>v===''||v==null||Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=1e8;
 const enabled=canEdit&&(existing||canCreate),valid=Boolean(String(shown.name||'').trim()&&String(shown.unit||'').trim())&&(q===null||Number.isFinite(q)&&q>=0&&q<=1e8)&&allowedRate(shown.material)&&allowedRate(shown.labor)&&allowedRate(shown.referenceUnitPriceOverride)&&validWastePercent(shown.wastePercent)&&(quantity!==''||Object.keys(edits).length>0);
 const change=(key,value)=>{setSaveFeedback('');setEdits(old=>{const next={...old};if((key==='referenceUnitPriceOverride'?r[key]:(r[key]??''))===value)delete next[key];else next[key]=value;return next;});};
 const commit=async()=>{if(!enabled||!valid||submitting)return;setSubmitting(true);setSaveFeedback('');try{const accepted=await onApply(candidate,section.id,quantity,edits);if(accepted===true){setEdits({});setQuantity('');setSaveFeedback('تم الحفظ');}else setSaveFeedback('لم يتم الحفظ — حاول مجددًا');}catch{setSaveFeedback('لم يتم الحفظ — حاول مجددًا');}finally{setSubmitting(false);}};
 const priced=shown.material!==''&&shown.material!=null&&shown.labor!==''&&shown.labor!=null&&allowedRate(shown.material)&&allowedRate(shown.labor),rate=priced?studyUnitRate(shown,laborOnly):0;
 const input=(key,label,max)=> <input type="text" className={'mep-candidate-'+key} maxLength={max} title={shown[key]||label} aria-label={label+' '+r.code+' '+section.id} value={shown[key]??''} disabled={!enabled} onChange={e=>change(key,e.target.value)} placeholder={label}/>;
 const rateInput=(key,label)=> <input type="number" min="0" max="100000000" step="any" aria-label={label+' '+r.code+' '+section.id} value={shown[key]??''} disabled={!enabled||key==='material'&&laborOnly} onChange={e=>change(key,num(e))} placeholder="—"/>;
 return <tr className="mep-foundation-potential-row mep-editable-pricing-row">
  <td className="mep-item-code"><b dir="ltr">{r.code}</b></td>
  <td className="mep-item-description">{input('name','الصنف',500)}</td>
  <td className="mep-spec-cell">{input('description','الوصف / المواصفات',500)}</td><td className="mep-item-unit"><PricingUnitPicker label={'الوحدة '+r.code+' '+section.id} options={unitChoices} value={shown.unit} disabled={!enabled||submitting} onChange={v=>change('unit',v)}/></td>
  <td><input type="number" min="0" max="100000000" step="any" value={quantity} disabled={!enabled} aria-label={'كمية '+r.code+' '+section.id} placeholder={blocked&&existing&&parts[section.id]!==undefined?String(parts[section.id]):'الكمية'} onChange={e=>{setQuantity(e.target.value);setSaveFeedback('');}} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();commit();}}}/></td>
  <td className="mep-num">{rateInput('material','سعر المواد')}</td><td><WastePercentInput value={shown.wastePercent} disabled={!enabled||submitting||laborOnly} label={'نسبة الهدر '+r.code+' '+section.id} onChange={v=>change('wastePercent',v)} enter={commit}/></td><td className="mep-num">{rateInput('labor','سعر الأجور')}</td>
  <PricingReferenceCell row={shown} catalogMap={catalogMap} basket={basket} laborOnly={laborOnly} disabled={!enabled||submitting} onChange={value=>change('referenceUnitPriceOverride',value)}/><td className="mep-num">{priced?money(rate):'—'}</td>
  <td className="mep-num" title={blocked?'يتحقق النظام من ارتباط البند المجمع قبل احتساب أي تكلفة':'إجمالي تقديري قبل حفظ البند'}>{blocked?'—':priced&&q!==null&&q>=0?money(rate*q):'—'}</td>
  <td><div className="mep-row-save">{blocked&&<span className="mep-tag gray" title="يُحفظ في الدراسة مع مراعاة ارتباطه بالبند المجمع منعًا لتكرار التكلفة">مرتبط ببند مجمع</span>}<button type="button" className="mep-foundation-potential-action mep-save-inputs" aria-label={'حفظ مدخلات '+r.code} title={!enabled?'تحتاج صلاحية تعديل التسعير وإضافة الأصناف الجديدة':!valid?'أدخل الكمية أو عدّل بيانات الصنف أولًا':'حفظ المدخلات في مسودة الدراسة دون اعتماد العرض'} disabled={!enabled||!valid||submitting} onClick={commit}>{submitting?'جارٍ الحفظ…':'حفظ المدخلات'}</button>{saveFeedback&&<small role="status">{saveFeedback}</small>}</div></td>
  <td><div className="mep-candidate-note">{input('note','ملاحظة',500)}<small className="mep-foundation-potential-note" title={existing?'التعديلات على بيانات الصنف تطبق على الصنف نفسه داخل الدراسة':undefined}>{blocked?'مرتبط ببند مجمع':existing?(sharedQty>0?'مشترك: '+sharedQty:'موجود بالحصر'):'غير مدرج'}</small></div></td>
 </tr>;
}
export default function MepEstimator({user,company,projects=[],profiles=[],workspacePane,onWorkspacePaneChange}){
const customerChoices=useMemo(()=>pricingCustomerOptions(projects),[projects]);
const recipientCompanyChoices=useMemo(()=>pricingRecipientCompanies(customerChoices,companies,profiles).map(companyDisplayName),[customerChoices,profiles]);
const projectChoices=useMemo(()=>pricingProjectOptions(projects),[projects]);
const mayEdit=pricingPermission(user,'edit'),mayCreate=pricingPermission(user,'create'),mayDelete=pricingPermission(user,'delete'),mayApprove=pricingPermission(user,'approve'),mayPrint=pricingPermission(user,'print'),mayExport=pricingPermission(user,'export');
const [catalog,setCatalog]=useState([]),[basket,setBasket]=useState([]),[overrides,setOverrides]=useState([]),[catalogBusy,setCatalogBusy]=useState(false);const [doc,setDoc]=useState(()=>({projects:[makeProject(0,true)]})),[selected,setSelected]=useState(''),[scenario,setScenario]=useState(''),[mode,setMode]=useState('all'),[stage,setStage]=useState('all'),[review,setReview]=useState('all'),[search,setSearch]=useState(''),[newType,setNewType]=useState(0),[revision,setRevision]=useState(0),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[dirty,setDirty]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[ready,setReady]=useState(false),[compare,setCompare]=useState(false), [localWorkspacePane,setLocalWorkspacePane]=useState('estimate');
const saveRequestRef=useRef(null),[savingLine,setSavingLine]=useState('');
const [priceOpenPhases,setPriceOpenPhases]=useState({});
const [finishingPotentialOpen,setFinishingPotentialOpen]=useState(false),[finishingPotentialLimit,setFinishingPotentialLimit]=useState(18);
const [foundationFilter,setFoundationFilter]=useState('all'),[foundationOpenSections,setFoundationOpenSections]=useState({}),[foundationOpenGroups,setFoundationOpenGroups]=useState({}),[foundationCandidateLimits,setFoundationCandidateLimits]=useState({});
const [newTakeoffMode,setNewTakeoffMode]=useState('template');
const [newDraft,setNewDraft]=useState(null),[clientFilter,setClientFilter]=useState(''),[cityFilter,setCityFilter]=useState('');
const [unitFilter,setUnitFilter]=useState(''),[manualEntry,setManualEntry]=useState(null);
const filtersActive=Boolean(clientFilter||cityFilter);
const clearStudyFilters=()=>{setClientFilter('');setCityFilter('');};
const [serviceKey,setServiceKey]=useState(''),[showStudies,setShowStudies]=useState(false),[basketTarget,setBasketTarget]=useState('quote');
const [foldedServiceGroups,setFoldedServiceGroups]=useState({}),[openedServiceScopes,setOpenedServiceScopes]=useState({});
const studyPanelRef=useRef(null),[serviceOpenRequest,setServiceOpenRequest]=useState(0);
useEffect(()=>{if(serviceOpenRequest)studyPanelRef.current?.scrollIntoView({block:'start',behavior:'smooth'});},[serviceOpenRequest]);

const toggleServiceGroup=key=>setFoldedServiceGroups(prev=>({...prev,[key]:!prev[key]}));
const pane=workspacePane??localWorkspacePane,basketOpen=pane==='basket',projectsOpen=pane==='projects',quotesOpen=pane==='quotes',estimateOpen=!basketOpen&&!projectsOpen&&!quotesOpen;
const setPane=next=>{if(onWorkspacePaneChange)onWorkspacePaneChange(next);else setLocalWorkspacePane(next);};
const setBasketOpen=open=>{if(!open&&basketOpen)setShowStudies(true);setPane(open?'basket':'estimate');};
const [registerProjectFilter,setRegisterProjectFilter]=useState(''),[registerClientFilter,setRegisterClientFilter]=useState(''),[registerDistrictFilter,setRegisterDistrictFilter]=useState(''),[registerCityFilter,setRegisterCityFilter]=useState(''),[quoteSearch,setQuoteSearch]=useState('');
const [projectRegisterExpanded,setProjectRegisterExpanded]=useState(true),[expandedProjects,setExpandedProjects]=useState({});
const registerFiltered=Boolean(registerProjectFilter||registerClientFilter||registerDistrictFilter||registerCityFilter);
const registerGroups=useMemo(()=>pricingStudyRegister(revision>0?doc.projects:[],{project:registerProjectFilter,client:registerClientFilter,district:registerDistrictFilter,city:registerCityFilter}),[doc.projects,revision,registerProjectFilter,registerClientFilter,registerDistrictFilter,registerCityFilter]);

const [limit,setLimit]=useState(80),[quoteList,setQuoteList]=useState([]),[quoteMore,setQuoteMore]=useState(false),[quoteBusy,setQuoteBusy]=useState(false),[quoteError,setQuoteError]=useState(''),[lastQuote,setLastQuote]=useState(null),[printAll,setPrintAll]=useState(true),[pendingIssue,setPendingIssue]=useState(false),[reviewedSnapshot,setReviewedSnapshot]=useState('');const pendingRequest=useRef(null);const logoCache=useRef(null);
const key=company||'الكل';const catalogEndpointRef=useRef('');const endpoint='/api/mep-estimates?company='+encodeURIComponent(key),quoteEndpoint='/api/mep-quotes?company='+encodeURIComponent(key);catalogEndpointRef.current=endpoint;
useEffect(()=>{let alive=true;setLoading(true);setReady(false);fetch(endpoint,{cache:'no-store'}).then(async r=>{const b=await r.json();if(!r.ok)throw Error(b.error||'تعذر تحميل التسعير');if(!alive)return;if(!Array.isArray(b.catalog)||!b.catalog.length)throw Error('دليل بنود التسعير غير متاح');if(!Array.isArray(b.basket)||!b.basket.length)throw Error('سلة الأسعار المحمية غير متاحة');setBasket(b.basket);setOverrides(b.overrides||[]);const pricedCatalog=catalogWithBasket(b.catalog,b.basket);setCatalog(pricedCatalog);if(b.payload!==null){if(!workspaceOK(b.payload))throw Error('سجل التسعير المحفوظ غير متوافق؛ لم يتم استبداله');const merged=mayEdit&&mayCreate?reconcileCatalog(b.payload,pricedCatalog):{doc:b.payload,changed:false};const synced=mayEdit?reconcileBasket(merged.doc,b.basket,pricedCatalog,b.catalog):{doc:merged.doc,changed:false};setDoc(synced.doc);setDirty(merged.changed||synced.changed);}else{setDoc({projects:[newBasketProject(makeProject(0,true,pricedCatalog))]});setDirty(false);}setRevision(b.revision||0);setReady(true);setError('');}).catch(e=>{if(alive)setError(e.message)}).finally(()=>{if(alive)setLoading(false)});return()=>{alive=false};},[endpoint]);
useEffect(()=>{if(!dirty&&!newDraft)return;const warn=e=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[dirty,newDraft]);
useEffect(()=>{setLimit(80);},[mode,stage,review,search,selected,scenario]);
useEffect(()=>{logoCache.current=createPrintLogoCache({origin:window.location.origin,sourceDocument:document});return()=>logoCache.current?.clear();},[]);
const activeService=findMepService(serviceKey),serviceProjects=activeService?doc.projects.filter(x=>x.scenarios.some(v=>v.serviceKey===serviceKey)):doc.projects;
const studyProjects=serviceProjects.length?serviceProjects:doc.projects;
const filteredStudies=filterStudies(activeService?serviceProjects:doc.projects,{client:clientFilter,city:cityFilter});
const studyChoices=filteredStudies.flatMap(x=>x.scenarios.filter(v=>!activeService||v.serviceKey===serviceKey).map(v=>({project:x,variant:v,key:x.id+'|'+v.id})));
const p=studyProjects.find(x=>x.id===selected)||studyProjects[0],studyScenarios=activeService&&serviceProjects.length?p.scenarios.filter(v=>v.serviceKey===serviceKey):p.scenarios,s=studyScenarios.find(x=>x.id===scenario)||studyScenarios[0],draftService=findMepService(s.serviceKey),scopedBasket=serviceAllowsBasket(s.serviceKey),estimateScenario=useMemo(()=>estimatePricingScenario({...s,items:executionRows(s)}),[s]),estimateProject=useMemo(()=>({...p,scenarios:p.scenarios.map(estimatePricingScenario)}),[p]),estimateTabs=estimateTradeOptions(s),estimateMode=estimateTabs.includes(mode)?mode:estimateTabs[0],t=useMemo(()=>totals(estimateScenario),[estimateScenario]);const itemMap=useMemo(()=>costMap(estimateScenario.items),[estimateScenario]);const displayRows=useMemo(()=>editablePricingRows(estimateScenario.items),[estimateScenario]);
const concealed=s.quoteKind===HVAC_QUOTE_KIND, hvacDraft=hvacDraftOK(s.concealedDraft)?s.concealedDraft:newHvacQuote();
const riah=s.quoteKind===RIAH_QUOTE_KIND,riahDraft=riahDraftOK(s.riahDraft)?s.riahDraft:newRiahQuote(),riahMep=s.quoteKind===RIAH_MEP_KIND,riahMepDraft=deriveRiahMepDraft(s),commercial=concealed||riah||riahMep;
const selectionCatalog=useMemo(()=>sourceBasketCatalog(basket,catalog,overrides),[basket,catalog,overrides]);
const scopedSelectionCatalog=useMemo(()=>findMepService(s.serviceKey)?.workScope?selectionCatalog.filter(r=>serviceAllowsRow(s.serviceKey,r)):selectionCatalog,[selectionCatalog,s.serviceKey]);
const catalogMutationRef=useRef(false);
async function mutateCatalog(input){
 if(catalogMutationRef.current||user?.role!=='admin'||catalogBusy||saving||quoteBusy||pendingIssue)throw Error('تعديل سلة الأسعار متاح للمدير العام فقط عند انتهاء العمليات الجارية');
 catalogMutationRef.current=true;setCatalogBusy(true);
 try{
  const r=await fetch(endpoint,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)});
  const b=await r.json();if(!r.ok)throw Error(b.error||'تعذر حفظ الصنف');
  if(catalogEndpointRef.current!==endpoint)return;
  const next=catalogWithBasket(b.catalog,b.basket);
  setBasket(b.basket);setCatalog(next);setOverrides(b.overrides);
  const synced=reconcileBasket(doc,b.basket,next,b.catalog);
  if(synced.changed){setDoc(synced.doc);setDirty(true);setReviewedSnapshot('');}
  setReviewedSnapshot('');
  setMessage(input.action==='unit'?'تم تحديث وحدة الصنف في سلة الأسعار دون تغيير السعر أو الكميات.':input.action==='delete'?'تم حذف الصنف من سلة الأسعار؛ لم تتغير العروض الصادرة.':input.action==='create'?'تمت إضافة البند الجديد إلى دليل الأسعار.':'تم حفظ بيانات الصنف وأسعاره في دليل الأسعار.');
  return {doc:synced.doc,basket:b.basket,catalog:next,rawCatalog:b.catalog};
 }finally{catalogMutationRef.current=false;setCatalogBusy(false);}
}
const basketMode=isBasketQuote(s),basketCost=basketMode?totals(quotePricingScenario(s)):null,basketChosen=concealed?hvacDraft.rows:riah?[]:s.quoteItems||[],estimateDestination=basketTarget==='estimate'&&!concealed&&!riah&&scopedBasket;
const activeQuoteScenario=()=>riahMep?{...s,riahMepDraft}:riah?{...s,riahDraft}:concealed?{...s,concealedDraft:hvacDraft}:s;
const currentQuote=quoteSnapshot(p,activeQuoteScenario()),quoteFingerprint=JSON.stringify(currentQuote);
const reviewReady=!dirty&&revision>0&&reviewedSnapshot===quoteFingerprint&&!quoteIssueError(currentQuote);
useEffect(()=>{setNewDraft(null);clearStudyFilters();setReviewedSnapshot('');setLastQuote(null);setQuoteList([]);setQuoteMore(false);if(workspacePane===undefined)setLocalWorkspacePane('estimate');setPendingIssue(false);pendingRequest.current=null;},[key]);
function reviewQuote(){
 if(!mayApprove)return setQuoteError('لا توجد صلاحية اعتماد عروض الأسعار لهذا الحساب.');
 if(!hasIssuer)return setQuoteError('اختر شركة محددة لمراجعة العرض الرسمي.');
 if(quoteBusy||saving||pendingIssue||catalogBusy)return;
 if(dirty||!revision)return setQuoteError('احفظ الدراسة والتسعير أولًا، ثم راجع العرض.');
 const fail=quoteIssueError(currentQuote);if(fail)return setQuoteError(fail);
 const a=currentQuote.amounts;const price=money(a.post??a.pre);
 if(!confirm('مراجعة عرض '+studyProjectName(p)+' للعميل '+p.client+' — الإجمالي '+price+' ريال. هل تمت مراجعة البنود والأسعار والكميات والشروط؟'))return;
 setReviewedSnapshot(quoteFingerprint);setQuoteError('');setMessage('تمت مراجعة العرض. يمكنك اعتماده وإصداره الآن.');
}

function editProject(fn){if(!mayEdit)return;setDoc(d=>({...d,projects:d.projects.map(x=>x.id===p.id?fn(x):x)}));setDirty(true);setMessage('');}
const updateProject=(key,value)=>editProject(x=>({...x,[key]:value}));
function editScenario(fn){editProject(x=>({...x,scenarios:x.scenarios.map(v=>v.id===s.id?fn(v):v)}));}
const updateScenario=(key,value)=>editScenario(x=>({...x,[key]:value}));
function browseEstimate(){setBasketTarget('estimate');setBasketOpen(true);}
function browseQuote(){setBasketTarget('quote');setBasketOpen(true);}
function addToEstimateBasket(candidates){
 if(!mayEdit||!mayCreate){setQuoteError('لا توجد صلاحية إضافة بنود للمقايسة.');return false;}
 if(!canAddDraftItems){setQuoteError('انتظر انتهاء العمليات وتأكد من نطاق المقايسة وصلاحية إضافة البنود.');return false;}
 const result=addEstimateBasketRows(s,candidates);
 if(!result.added.length){setQuoteError('لم تُضف بنود جديدة؛ تحقق من التكرار ونطاق المقايسة.');return false;}
 const located=!selectedFoundationSection?result.rows:result.rows.map(r=>result.added.includes(r.code)&&r.trade===estimateMode&&isFoundationRow(r)?assignFoundation(r,activeFoundation):r);
 editScenario(x=>({...x,items:located,quoteSource:'estimate'}));
 const first=located.find(r=>r.code===result.added[0]);setMode(first?.trade||'all');if(!(selectedFoundationSection&&first?.trade===estimateMode&&isFoundationRow(first))){setStage('all');setFoundationFilter('all');}setReview('all');setSearch('');
 setQuoteError('');setMessage('تمت إضافة '+result.added.length+' بند للمقايسة. راجع الكميات والأسعار قبل الاعتماد.'+(result.skipped.length?' لم تضف '+result.skipped.length+' بند مكرر أو غير متوافق.':''));
 return true;
}
function addFromPriceBasket(candidates){
 if(!mayEdit||!mayCreate){setQuoteError('لا توجد صلاحية إضافة بنود للعرض.');return false;}
 if(estimateDestination)return addToEstimateBasket(candidates);
 if(!canCreate){setQuoteError('تأكد من انتهاء الحفظ وصلاحية إضافة البنود إلى مسودة العرض.');return false;}
 if(riah||!scopedBasket){setQuoteError('اختر نموذج عرض مناسبًا لبنود السباكة والكهرباء والتكييف.');return false;}
 if(!concealed&&!basketMode&&!confirm('سيصبح مصدر هذا العرض هو البنود المختارة من سلة الأسعار، دون حذف الحصر الأصلي. هل تريد المتابعة؟'))return false;
 const allowed=candidates.filter(r=>serviceAllowsRow(s.serviceKey,r));if(!allowed.length){setQuoteError('اختر أصنافًا من تخصص العرض الحالي.');return false;}
 const result=concealed?addHvacBasketRows(hvacDraft.rows,allowed):addBasketRows(s.quoteItems||[],allowed,s.quoteKind);
 if(result.added.length){
  if(concealed)updateScenario('concealedDraft',{...hvacDraft,rows:result.rows});
  else editScenario(x=>({...x,quoteSource:'basket',quoteItems:result.rows}));
 }
 const explanations={duplicate:'مكرر',overlap:'بند مجمع أو قطعة مضافة',unsupported:'غير متوافق مع النموذج',limit:'تجاوز الحد'};
 const skipped=result.skipped.map(x=>x.code+' ('+explanations[x.reason]+')');
 const msg=(result.added.length?'تمت إضافة '+result.added.length+' بند إلى العرض. أدخل الكميات وراجع الأسعار.':'لم تضف بنود جديدة.')+(skipped.length?' لم تُضف: '+skipped.slice(0,6).join('، ')+(skipped.length>6?'…':''):'');
 setQuoteError('');setMessage(msg);return true;
}
function focusQuoteEditor(){setBasketOpen(false);requestAnimationFrame(()=>document.querySelector('#mep-editable-quote-lines, .mep-special-quote')?.scrollIntoView({block:'start',behavior:'smooth'}));}
function editQuoteItems(){
 if(!canEdit)return;
 if(concealed||riah||basketMode){focusQuoteEditor();return;}
 if(!canCreate)return setQuoteError('لا توجد صلاحية إنشاء نسخة مستقلة من بنود العرض.');
 try{const next=editableQuoteCopy(s);if(s.quoteItems?.some(r=>!next.quoteItems.some(v=>v.code===r.code))&&!canDelete)return setQuoteError('لا توجد صلاحية استبدال البنود المحفوظة السابقة.');
 if(s.quoteItems?.length&&!confirm('نسخ الحصر الحالي إلى العرض واستبدال بنود العرض المعدّلة سابقًا؟ الحصر الأصلي لن يتغير.'))return;
 editScenario(()=>next);setReviewedSnapshot('');setMessage('أصبحت بنود العرض قابلة للتعديل دون تغيير الحصر الأصلي.');focusQuoteEditor();
 }catch(e){setQuoteError(e.message);}
}
async function reviseIssuedQuote(q){
 if(!canCreate)return;
 if(dirty||newDraft)return setQuoteError('احفظ تعديلات الدراسة الحالية أو ألغِ المسودة أولًا قبل تعديل عرض سابق.');
 const owner=doc.projects.find(p=>p.scenarios.some(v=>v.id===q.scenario_id)),variant=owner?.scenarios.find(v=>v.id===q.scenario_id);
 if(!owner||!variant)return setQuoteError('الدراسة الأصلية لهذا العرض غير متاحة في حسابك.');
 if(!confirm('إنشاء تعديل مستقل على بنود العرض '+referenceNumber(q)+'؟ ستبقى النسخة المعتمدة السابقة كما هي.'))return;
 setQuoteBusy(true);setQuoteError('');
 try{const r=await fetch(quoteEndpoint+'&number='+encodeURIComponent(q.quote_number),{cache:'no-store'}),b=await r.json();if(!r.ok)throw Error(b.error||'تعذر تحميل العرض السابق');
 const issued=b.quote;if(!issued?.snapshot?.approval?.approved||issued.snapshot.project.id!==owner.id||issued.snapshot.scenario.id!==variant.id)throw Error('نسخة العرض غير مطابقة للدراسة الحالية.');
 const next={...editableQuoteCopy(issued.snapshot.scenario,variant),quoteRevisionOf:referenceNumber(issued)};
 if(variant.quoteItems?.some(r=>!next.quoteItems?.some(v=>v.code===r.code))&&!canDelete)throw Error('لا توجد صلاحية استبدال بنود العرض الحالية.');
 const updated={...doc,projects:doc.projects.map(p=>p.id!==owner.id?p:{...p,scenarios:p.scenarios.map(v=>v.id===variant.id?next:v)})};
 if(!workspaceOK(updated))throw Error('تعذر إعداد نسخة العرض للتعديل؛ راجع توافق بنوده مع الدراسة الأصلية.');
 setDoc(updated);setDirty(true);openRegisteredStudy(owner,next);setMessage('تم فتح نسخة للتعديل من '+referenceNumber(issued)+'؛ احفظها وراجعها ثم أصدرها من جديد.');focusQuoteEditor();
 }catch(e){setQuoteError(e.message);}finally{setQuoteBusy(false);}
}
function useOriginalEstimate(){
 if(confirm('استخدام الحصر الأصلي للتسعير؟ ستبقى البنود المختارة محفوظة منفصلة ويمكن الرجوع إليها.'))updateScenario('quoteSource','estimate');
}
function useBasketSelection(){
 editScenario(x=>({...x,quoteSource:'basket',quoteItems:x.quoteItems||[]}));
}

const editRow=(code,fn)=>editScenario(x=>{
 const original=x.items.find(r=>r.code===code);
 if(original)return {...x,items:x.items.map(r=>r.code===code?fn(r):r)};
 const optional=mayCreate?executionRows(x).find(r=>r.code===code&&isExecutionRow(r)):null;
 return optional?{...x,items:[...x.items,fn(optional)]}:x;
});
function updateExpense(expenseId,field,value){
 if(!mayEdit)return;editScenario(x=>({...x,projectExpenses:projectExpenseRows(x).map(r=>r.id===expenseId?{...r,[field]:value}:r)}));
}
function addExpense(){if(!mayEdit||!mayCreate||projectExpenseRows(s).length>=50)return;editScenario(x=>({...x,projectExpenses:[...projectExpenseRows(x),{id:id(),name:'',unit:'مقطوعية',qty:1,rate:'',taxable:false}]}));}
function removeExpense(expenseId){if(!mayEdit||!mayDelete||!confirm('حذف مصروف الخدمة من هذه الدراسة؟'))return;editScenario(x=>({...x,projectExpenses:projectExpenseRows(x).filter(r=>r.id!==expenseId)}));}
function updateRow(code,k,v){editRow(code,r=>{
 if(['code','trade','stage'].includes(k))return r;
 if(['name','unit','description','note','material','labor','wastePercent','referenceUnitPriceOverride'].includes(k))return applyStudyPricingEdits(r,{[k]:v},Boolean(draftService?.laborOnly));
 return {...r,[k]:v,reviewed:k==='reviewed'?v:false};
});}
// Keep issued snapshots and other study units unchanged. Only the director may
// update the exact corresponding master row, through the existing protected API.
async function syncUnitToBasket(row,unit){
 if(user?.role!=='admin')return {ok:true};
 const patch=catalogUnitEdit(row,unit,selectionCatalog);
 if(!patch)return {ok:true};
 if(!confirm('تعديل وحدة الصنف '+patch.code+' في سلة الأسعار العامة إلى «'+unit+'»؟ سيبقى السعر الرقمي والكميات دون تحويل؛ راجع ملاءمة السعر للوحدة الجديدة.'))return {ok:false};
 try{const synced=await mutateCatalog(patch);return synced?{ok:true,...synced}:{ok:false};}
 catch(e){setError(e.message||'تعذر تحديث وحدة الصنف في سلة الأسعار');return {ok:false};}
}
async function changeStudyUnit(row,unit){
 if(!canEdit||pricingUnitKey(unit)===pricingUnitKey(row.unit))return;
 const synced=await syncUnitToBasket(row,unit);if(!synced.ok)return;
 updateRow(row.code,'unit',unit);setReviewedSnapshot('');setUnitFilter('');
 if(synced.basket)setMessage('تم تحديث الوحدة في سلة الأسعار. احفظ تعديل الدراسة بعد مراجعة السعر والكمية.');
 else if(user?.role!=='admin')setMessage('تم تغيير الوحدة في مسودة الدراسة؛ تعديل سلة الأسعار العامة من صلاحية المدير العام.');
}
function addFromBasket(item){const ref=selectionCatalog.find(r=>r.code==='SRC-'+String(item.id).padStart(3,'0'));if(!ref)return setQuoteError('الصنف غير متاح في السلة.');if(addToEstimateBasket([ref]))setBasketOpen(false);}
function linkFromBasket(item,code,units,all){if(!mayEdit)return setError('لا توجد صلاحية تعديل الأسعار.');const target=estimateScenario.items.find(r=>r.code===code);if(!target)return;if(all&&!confirm('تحديث سعر المادة للبند '+code+' في كل نماذج ودراسات هذه الشركة؟ لن تتغير الكميات أو الأجور أو العروض الصادرة.'))return;const updateScenarioRows=x=>({...x,items:x.items.map(r=>r.code===code&&r.trade===item.trade&&r.unit===target.unit&&r.name===target.name?linkBasketRow(r,item,units):r)});if(all){setDoc(d=>({...d,projects:d.projects.map(project=>({...project,scenarios:project.scenarios.map(updateScenarioRows)}))}));setDirty(true);setMessage('تم ربط سعر المادة في النماذج المطابقة.');}else editScenario(updateScenarioRows);setMode('all');setStage('all');setReview('all');setSearch(code);setBasketOpen(false);}

function qtyChange(code,value){editRow(code,r=>({...r,qty:allocateTakeoffQuantity(r.qty,value),reviewed:false}));}
const foundationNavigation=draftService?.workScope==='supply-install'?[]:foundationGroups(estimateMode),selectedFoundationSection=stage==='مواد التأسيس'&&foundationSections(estimateMode).some(x=>x.id===foundationFilter),activeFoundation=stage==='مواد التأسيس'&&(selectedFoundationSection||foundationFilter===FOUNDATION_UNALLOCATED)?foundationFilter:'all';
useEffect(()=>{setFoundationFilter('all');setFoundationOpenSections({});setFoundationOpenGroups({});setFoundationCandidateLimits({});setPriceOpenPhases({});setFinishingPotentialOpen(false);setFinishingPotentialLimit(18);},[estimateMode,selected,scenario]);
const tradeRows=useMemo(()=>displayRows.filter(r=>r.trade===estimateMode),[displayRows,estimateMode]);
const masterPriceMap=useMemo(()=>new Map(selectionCatalog.map(r=>[r.code,r])),[selectionCatalog]);
const unitChoices=useMemo(()=>[...new Set([...tradeRows,...scopedSelectionCatalog.filter(r=>r.trade===estimateMode)].map(r=>pricingUnitKey(r.unit)).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar')),[tradeRows,scopedSelectionCatalog,estimateMode]);
const unitMatches=r=>!unitFilter||pricingUnitKey(r.unit)===unitFilter;
useEffect(()=>{setUnitFilter('');setManualEntry(null);},[estimateMode,selected,scenario]);

const foundationMetrics=useMemo(()=>foundationRollup(tradeRows,r=>rowCost(r,itemMap)),[tradeRows,itemMap]);
function selectFoundation(key){setStage('مواد التأسيس');setFoundationFilter(key);setLimit(80);setSearch('');setReview('all');if(key===FOUNDATION_UNALLOCATED){setFoundationOpenGroups({});setFoundationOpenSections(Object.fromEntries(foundationSections(estimateMode).filter(x=>isSharedFoundationSection(x.id)).map(x=>[x.id,true])));}else if(key!=='all'){setFoundationOpenSections(v=>({...v,[key]:true}));const parent=foundationNavigation.find(g=>g.sections.some(x=>x.id===key));if(parent)setFoundationOpenGroups(v=>({...v,[parent.id]:true}));}}
function foldFoundation(open){setFoundationOpenGroups(Object.fromEntries(foundationNavigation.map(g=>[g.id,true])));setFoundationOpenSections(Object.fromEntries(foundationSections(estimateMode).map(x=>[x.id,open])));}
function showOriginalPricingItems(){setStage('all');setReview('all');setSearch('');setFoundationFilter('all');setUnitFilter('');setLimit(650);foldFoundation(true);setPriceOpenPhases({});}
function recoverFoundationItems(){if(!canCreate)return;const restored=restoreFoundationCatalog(s,catalog);if(restored===s){setMessage('جميع بنود التأسيس الأصلية متاحة في هذه المقايسة.');showOriginalPricingItems();return;}editScenario(()=>restored);setMessage('أعيدت بنود التأسيس الناقصة بكميات فارغة؛ احفظ الدراسة بعد المراجعة.');showOriginalPricingItems();}
async function persistPotential(candidate,target,quantity,edits={}){
 if(!canEdit||candidate.row.trade!==estimateMode)return false;
 if(!candidate.existing&&!canAddDraftItems){setError('تأكد من صلاحية إضافة الأصناف ونطاق المقايسة.');return false;}
 const result=commitPotentialStudyRow(s,candidate,target,quantity,edits,Boolean(draftService?.laborOnly));
 if(!result.changed){setError('تعذر حفظ الصنف؛ تحقق من الكمية أو التكرار أو تعارض البند المجمع.');return false;}
 const next={...doc,projects:doc.projects.map(project=>project.id!==p.id?project:{...project,scenarios:project.scenarios.map(v=>v.id!==s.id?v:{...v,items:result.rows,quoteSource:'estimate'})})};
 if(!workspaceOK(next)){setError('تحقق من بيانات الصنف قبل الحفظ.');return false;}
 // Persist the exact candidate document before clearing input drafts or changing the row layout.
 const synced=Object.hasOwn(edits,'unit')&&pricingUnitKey(edits.unit)!==pricingUnitKey(candidate.row.unit)?await syncUnitToBasket(candidate.row,edits.unit):{ok:true};
 if(!synced.ok)return false;
 const prepared=synced.basket?reconcileBasket(next,synced.basket,synced.catalog,synced.rawCatalog).doc:next;
 const saved=await saveStudy(prepared,{commitDocument:true,successMessage:'تم حفظ مدخلات الصنف '+candidate.row.code+' في مسودة الدراسة'+(synced.basket?' وتحديث وحدته في سلة الأسعار':'')+(candidate.blocked?' دون احتساب تكلفة مكررة':'')});
 if(!saved){if(synced.basket)setMessage('تم تحديث الوحدة في السلة؛ تعذر حفظ المسودة. أعد محاولة حفظ المدخلات.');return false;}
 setReviewedSnapshot('');
 return true;
}
async function applyFoundationPotential(candidate,target,quantity,edits){
 const parent=foundationNavigation.find(g=>g.sections.some(x=>x.id===target));if(!parent)return false;
 const applied=await persistPotential(candidate,target,quantity,edits);
 if(applied){setFoundationOpenSections(v=>({...v,[target]:true}));setFoundationOpenGroups(v=>({...v,[parent.id]:true}));}
 return applied;
}
async function applyFinishingPotential(candidate,target,quantity,edits){
 const applied=await persistPotential(candidate,target,quantity,edits);
 if(applied)setPriceOpenPhases(v=>({...v,[estimateMode+'|'+phases[1]]:true}));
 return applied;
}
function exportFoundation(){if(!mayExport)return setError('لا توجد صلاحية التصدير.');const data=foundationReport(tradeRows,r=>rowCost(r,itemMap),estimateMode),header=[['رقم العرض',draftReference(s)],['تاريخ العرض',quoteDateOrToday(s.quoteDate)],['عدد الوحدات',s.unitCount??''],['المشروع',studyProjectName(p)],['الحي',studyDistrict(p)],['الشركة',company||'الكل'],['السيناريو',s.title],['التخصص',estimateMode],['المبالغ قبل الضريبة','تشمل المواد والأجور دون تكرار توزيعات الصنف']];download(multiSheetWorkbookBytes([{name:'ملخص أقسام التأسيس',rows:[...header,...data.summary]},{name:'تفصيل التوزيع',rows:[...header,...data.details]}]),'توزيع-تأسيس-'+estimateMode+'-'+p.name+'.xlsx');}
const tradeReviewCounts=useMemo(()=>tradeRows.reduce((a,r)=>{const status=rowCost(r,itemMap).status;if(status==='غير مكتمل')a.incomplete++;if(status==='يحتاج مراجعة')a.review++;return a;},{incomplete:0,review:0}),[tradeRows,itemMap]);
const filtered=useMemo(()=>sortItems(tradeRows.filter(r=>{const c=rowCost(r,itemMap);return unitMatches(r)&&(stage==='all'||phaseOf(r)===stage)&&(activeFoundation==='all'||(activeFoundation===FOUNDATION_UNALLOCATED?foundationNeedsAllocation(r,c):foundationFilterShare(r,activeFoundation)>0))&&(review==='all'||review==='active'&&(c.qty>0||c.status==='غير مكتمل')||review===c.status)&&(!search||[r.name,r.description,r.code,r.stage,r.basis,r.note,r.componentOf,foundationSectionText(r)].join(' ').toLowerCase().includes(search.toLowerCase()));})),[tradeRows,itemMap,stage,review,search,activeFoundation,unitFilter]);
const groupedFoundation=foundationNavigation.length>0&&(stage==='all'||stage==='مواد التأسيس');
// Grouped foundation rows are not globally truncated before section grouping.
const visible=groupedFoundation?[...filtered.filter(isFoundationRow),...filtered.filter(r=>!isFoundationRow(r)).slice(0,limit)]:filtered.slice(0,limit);
const sectionTotals=useMemo(()=>foundationBreakdown(filtered,r=>rowCost(r,itemMap)),[filtered,itemMap]);
const potentialBySection=useMemo(()=>groupedFoundation&&review==='all'&&activeFoundation!==FOUNDATION_UNALLOCATED?foundationCandidateLists(tradeRows.filter(unitMatches),scopedSelectionCatalog.filter(unitMatches),s.items,estimateMode,search,unitMatches):{},[groupedFoundation,review,activeFoundation,tradeRows,scopedSelectionCatalog,s.items,estimateMode,search,unitFilter]);
const finishingCandidates=useMemo(()=>scopedBasket&&(stage==='all'||stage===phases[1])&&review==='all'&&activeFoundation==='all'?finishingPotentialCandidates(s,scopedSelectionCatalog.filter(unitMatches),estimateMode,search):[],[scopedBasket,stage,review,activeFoundation,s,scopedSelectionCatalog,estimateMode,search,unitFilter]);
const basePricingTableRows=groupedFoundation?foundationTableLayout(visible,estimateMode,activeFoundation,{groups:foundationOpenGroups,sections:foundationOpenSections,candidates:potentialBySection,limits:foundationCandidateLimits,autoOpen:Boolean(search||unitFilter||review!=='all'||activeFoundation===FOUNDATION_UNALLOCATED)}):visible.map(row=>({kind:'item',row,section:null}));
const pricingTableRows=withFinishingPotentialRows(basePricingTableRows,finishingCandidates);


function addProject(){if(!mayEdit||!mayCreate)return setError('لا توجد صلاحية إضافة دراسة.');if(doc.projects.length>=30)return setError('الحد الحالي 30 دراسة لكل شركة.');
 const type=activeService?.types.includes(newType)?newType:activeService?.types[0]??newType;
 setNewDraft({name:activeService?.title||templates[type].title,projectName:'',projectId:'',client:'',district:'',location:'',unitCount:1,quoteDate:riyadhQuoteDate(),type,mode:newTakeoffMode});setShowStudies(true);setError('');setMessage('');setServiceOpenRequest(v=>v+1);}
function draftField(field,value){setNewDraft(d=>({...d,[field]:value}));}
function linkStudyProject(value,isDraft=false){
 if(isDraft)setNewDraft(d=>pricingProjectSelection(d,projectChoices,value));else editProject(x=>pricingProjectSelection(x,projectChoices,value));
}
function typeStudyProject(name,isDraft=false){
 if(isDraft)setNewDraft(d=>pricingProjectManual(d,name));else editProject(x=>pricingProjectManual(x,name));
}
async function saveNewDraft(e){e?.preventDefault();if(!newDraft||!mayEdit||!mayCreate||!canBrowse)return;
 const meta=newStudyMetadata(newDraft);if(!meta)return setError('أدخل اسم المشروع واسم العميل قبل حفظ المسودة.');
 const pricingMeta=newPricingMetadata(newDraft);if(!pricingMeta)return setError('أدخل عدد الوحدات وتاريخ العرض بصورة صحيحة.');
 if(doc.projects.length>=30)return setError('الحد الحالي 30 دراسة لكل شركة.');
 const n=activeService?makeServiceProject(serviceKey,newDraft.type,catalog,company,newDraft.mode):makeProject(newDraft.type,false,catalog,newDraft.mode);
 const project={...n,...meta,scenarios:n.scenarios.map(v=>({...v,...pricingMeta,...(v.quoteKind===RIAH_MEP_KIND?{riahMepDraft:{...v.riahMepDraft,count:pricingMeta.unitCount}}:{}),requestQuoteNumber:true}))},next={...doc,projects:[...(revision===0&&!dirty?[]:doc.projects),project]};
 if(await saveStudy(next,{commitDocument:true})){setSelected(project.id);setScenario(project.scenarios[0].id);setNewType(project.scenarios[0].type);setNewTakeoffMode(takeoffMode(project.scenarios[0]));setNewDraft(null);clearStudyFilters();setMode('all');setStage('all');setReview('all');setSearch('');setMessage('تم حفظ المسودة. يمكنك الآن البدء بالتسعير.');setServiceOpenRequest(v=>v+1);}
}
async function changeTakeoffMode(mode){
 if(!canEdit||(!revision&&!mayCreate)||!['template','manual'].includes(mode)||takeoffMode(s)===mode)return;
 if(mode==='template'&&!s.items.length&&!canCreate)return setError('تحتاج صلاحية إضافة البنود لتجهيز الحصر التلقائي الفارغ.');
 if(!confirm('تغيير نوع الحصر إلى '+(mode==='manual'?'يدوي':'تلقائي')+'؟ ستبقى جميع البنود والكميات والأسعار الحالية ورقم العرض محفوظة.'))return;
 const converted=switchTakeoffMode(s,mode,catalog,company);
 if(converted===s)return setError('تعذر تجهيز نوع الحصر المطلوب.');
 const next={...doc,projects:doc.projects.map(project=>project.id!==p.id?project:{...project,scenarios:project.scenarios.map(v=>v.id!==s.id?v:{...converted,...(draftReference(converted)?{}:{requestQuoteNumber:true})})})};
 if(await saveStudy(next,{commitDocument:true,successMessage:'تم تغيير نوع الحصر إلى '+(mode==='manual'?'يدوي':'تلقائي')+' دون تغيير الأسعار الحالية'})){
  setReviewedSnapshot('');setNewTakeoffMode(mode);setReview('all');setStage('all');setSearch('');setUnitFilter('');setFoundationFilter('all');
 }
}
function deleteTakeoffRow(row){if(!canDelete||isFixedTakeoffRow(s,row))return;if(s.items.some(r=>r.componentOf===row.code)){setError('لا يمكن حذف بند مرتبط بقطع تفصيلية.');return;}if(confirm('حذف البند المضاف من هذا الحصر فقط؟'))editScenario(x=>({...x,items:x.items.filter(v=>v.code!==row.code)}));}
function addRow(sectionId){
 const direct=typeof sectionId==='string'&&foundationSections(estimateMode).some(x=>x.id===sectionId),target=direct?sectionId:selectedFoundationSection?activeFoundation:'';
 if(!canCreate||!estimateBaseTrades(s).includes(estimateMode))return setError('لا توجد صلاحية إضافة بند.');
 if(s.items.length>=650)return setError('الحد 650 بندًا لكل مقايسة.');
 if(manualEntry&&!confirm('إغلاق البند الجديد غير المحفوظ؟'))return;
 const itemStage=draftService?.workScope==='foundation'||target||stage===phases[0]?'تأسيس':stage===phases[2]?'تركيب':stage===phases[3]?'اختبار':'تشطيب';
 setManualEntry({code:'CUSTOM-'+id().slice(0,12),projectId:p.id,scenarioId:s.id,trade:estimateMode,stage:itemStage,section:target});
 setReview('all');setSearch('');setUnitFilter('');
 if(target){const parent=foundationNavigation.find(g=>g.sections.some(v=>v.id===target));if(parent)setFoundationOpenGroups(v=>({...v,[parent.id]:true}));setFoundationOpenSections(v=>({...v,[target]:true}));}
 else setStage('all');
}
async function saveManualPricingRow(row,entry){
 if(!canCreate||entry.projectId!==p.id||entry.scenarioId!==s.id||s.items.length>=650||s.items.some(r=>r.code===row.code))return false;
 const next={...doc,projects:doc.projects.map(project=>project.id!==p.id?project:{...project,scenarios:project.scenarios.map(v=>v.id!==s.id?v:{...v,items:sortItems([...v.items,row]),...(draftReference(v)?{}:{requestQuoteNumber:true})})})};
 const accepted=await saveStudy(next,{commitDocument:true,successMessage:'تم حفظ البند الجديد في المقايسة فقط'});
 if(accepted){setManualEntry(null);setLimit(650);setReview('all');setUnitFilter('');setSearch('');if(entry.section){setFoundationOpenSections(v=>({...v,[entry.section]:true}));}else setPriceOpenPhases(v=>({...v,[row.trade+'|'+phaseOf(row)]:true}));}
 return accepted;
}
async function saveStudy(nextDoc,{commitDocument=false,successMessage='تم حفظ تعديلات الدراسة في المنصة'}={}){
 if(!mayEdit||(!revision&&!mayCreate)){setError('لا توجد صلاحية حفظ أو إنشاء الدراسة.');return false;}
 if(!ready||saving||loading||catalogBusy||saveRequestRef.current)return false;
 if(!workspaceOK(nextDoc)){setError('تأكد من بنية الدراسات قبل الحفظ');return false;}
 const request={endpoint};saveRequestRef.current=request;setSaving(true);setError('');
 try{
  const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({payload:nextDoc,revision})});
  const b=await r.json();if(!r.ok)throw Error(b.error||'تعذر الحفظ');
  if(catalogEndpointRef.current!==endpoint)return false;
  // Commit candidate changes only after the server has accepted this revision.
  if(!workspaceOK(b.payload))throw Error('استجابة الحفظ غير مكتملة؛ حدّث الصفحة قبل إعادة الحفظ');
  setDoc(b.payload);
  setRevision(b.revision);setDirty(false);setMessage(successMessage);return true;
 }catch(e){if(catalogEndpointRef.current===endpoint)setError(e.message);return false;}
 finally{if(saveRequestRef.current===request){saveRequestRef.current=null;setSaving(false);}}
}
function save(){const next=draftReference(s)?doc:{...doc,projects:doc.projects.map(x=>x.id!==p.id?x:{...x,scenarios:x.scenarios.map(v=>v.id!==s.id?v:{...v,requestQuoteNumber:true})})};return saveStudy(next);}
async function saveLine(code,section){
 if(!canEdit||(!revision&&!mayCreate)||saveRequestRef.current)return;
 const lineKey=code+'|'+(section||'base');setSavingLine(lineKey);
 try{await saveStudy(doc,{successMessage:'تم حفظ مدخلات الصنف '+code+' وتعديلات المسودة الحالية'});}finally{setSavingLine('');}
}
function excel(){if(!mayExport)return setError('لا توجد صلاحية التصدير.');if(basketMode&&!riahMep){const v=currentQuote.scenario,pp={...p,scenarios:[v]};download(multiSheetWorkbookBytes([{name:'ملخص العرض',rows:summaryRows(pp)},{name:'البنود المختارة',rows:exportRows(v,false)}]),'عرض-البنود-المختارة-'+p.name+'.xlsx');return;}if(riahMep){const q=riahMepDraft,t=riahMepTotals(q);download(multiSheetWorkbookBytes([{name:'سباكة وكهرباء شامل المواد',rows:[['رقم العرض',draftReference(s)],['المشروع',studyProjectName(p)],['الحي',studyDistrict(p)],['العميل',p.client],['الشركة',company],['نوع الوحدة',q.unit],['عدد الوحدات',q.count],['السباكة شامل المواد / الوحدة',q.plumbingPrice],['الكهرباء شامل المواد / الوحدة',q.electricPrice],['إجمالي الوحدة',t.unitTotal],['الإجمالي قبل الضريبة',t.pre],['صلاحية العرض','15 يومًا'],['غير شامل ضريبة القيمة المضافة','']]},...(basketMode?[{name:'بنود الوحدة المختارة',rows:exportRows(currentQuote.scenario,false)}]:[])]),'عرض-سباكة-وكهرباء-'+p.name+'.xlsx');return;}if(riah){const q=riahDraft,t=riahTotals(q);download(multiSheetWorkbookBytes([{name:'عرض مصنعية العظم',rows:[['رقم العرض',draftReference(s)],['المشروع',studyProjectName(p)],['الحي',studyDistrict(p)],['العميل',p.client],['الشركة',company],['سعر المتر قبل الضريبة',t.rate],['ضريبة القيمة المضافة %',t.vatRate],['سعر المتر شامل الضريبة',t.rateWithVat],...t.hasQuantity?[['البند','الوحدة','الكمية الفعلية','كمية التسعير','المبلغ'],...t.rows.filter(r=>r.qty>0).map(r=>[r.label,r.unit,r.qty,r.billable,r.total]),['الإجمالي قبل الضريبة',t.pre],['ضريبة القيمة المضافة',t.vat],['شامل الضريبة',t.post]]:[],['ملاحظات',q.notes]]}]),'عرض-مصنعية-العظم-'+p.name+'.xlsx');return;}if(concealed){const q=hvacDraft,t=hvacTotals(q);download(multiSheetWorkbookBytes([{name:'عرض التكييف المخفي',rows:[['رقم العرض',draftReference(s)],['المشروع',studyProjectName(p)],['الحي',studyDistrict(p)],['العميل',p.client],['الماركة',q.brand],['المجموعة','البند','الوحدة','الكمية','سعر الوحدة','الإجمالي'],...q.rows.filter(r=>r.quantity>0).map(r=>[hvacGroups[r.group],r.description,r.unit,r.quantity,r.unitPrice,hvacLineTotal(r)]),['الإجمالي قبل الضريبة',t.pre],['ضريبة القيمة المضافة',t.vat],['شامل الضريبة',t.post]]}]),'عرض-التكييف-المخفي-'+p.name+'.xlsx');return;}const rows=[summaryRows(estimateProject,true)[0],['رقم العرض',draftReference(s)],['المشروع',studyProjectName(p)],['الحي',studyDistrict(p)],['الشركة',company||'جميع الشركات'],['مرجع المشروع',p.projectId],...summaryRows(estimateProject,true).slice(1)];download(multiSheetWorkbookBytes([{name:'ملخص ومقارنة',rows},...estimateProject.scenarios.flatMap((v,i)=>[...estimateTradeOptions(v).map(trade=>({name:'س'+(i+1)+' - '+trade,rows:exportRows({...v,items:v.items.filter(r=>r.trade===trade)})})),...(v.projectExpenses!==undefined?[{name:'س'+(i+1)+' - خدمات المشروع',rows:projectExpenseExportRows(v)}]:[])])]),'تسعير-'+p.name+'.xlsx');}
async function loadQuotes(append=false){if(!company)return;setQuoteBusy(true);setQuoteError('');try{const before=append&&quoteList.length?'&before='+encodeURIComponent(quoteList.at(-1).quote_number):'';const r=await fetch(quoteEndpoint+before,{cache:'no-store'}),b=await r.json();if(!r.ok)throw Error(b.error||'تعذر تحميل السجل');setQuoteList(old=>append?[...old,...b.quotes]:b.quotes);setQuoteMore(Boolean(b.more));}catch(e){setQuoteError(e.message)}finally{setQuoteBusy(false)}}
function showQuotes(){setQuoteSearch('');setPane('quotes');}
useEffect(()=>{if(quotesOpen&&company&&company!=='الكل')void loadQuotes();},[quotesOpen,quoteEndpoint]);
async function issueQuote(){
 if(!mayApprove)return setQuoteError('لا توجد صلاحية اعتماد وإصدار العرض.');
 if(!hasIssuer)return setQuoteError('اختر شركة محددة لمراجعة أو إصدار عرض السعر الرسمي.');
 if(quoteBusy||saving)return;
 if((riah||riahMep)&&!isRiahCompany(company))return setQuoteError('اختر شركة رياح الإعمار لإصدار النموذج.');
 if(!pendingRequest.current){
  const fail=quoteIssueError(currentQuote);
  if(fail||!reviewReady)return setQuoteError(fail||'احفظ الدراسة ثم راجع العرض قبل الاعتماد.');
  if(!confirm('اعتماد عرض السعر وإصدار نسخة ثابتة للعميل؟ لن تتأثر النسخة الصادرة بالتعديلات اللاحقة.'))return;
  pendingRequest.current={requestKey:id(),snapshot:copy(currentQuote),revision,reviewed:true};
 }
setPendingIssue(true);setQuoteBusy(true);setQuoteError('');try{const r=await fetch(quoteEndpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(pendingRequest.current)});const b=await r.json();if(!r.ok)throw Error(b.error||'تعذر إصدار العرض');setLastQuote(b.quote);setQuoteList(old=>[b.quote,...old.filter(q=>q.quote_number!==b.quote.quote_number)]);pendingRequest.current=null;setPendingIssue(false);setReviewedSnapshot('');setMessage('تم اعتماد وإصدار عرض السعر: '+referenceNumber(b.quote));await loadQuotes();}catch(e){setQuoteError(e.message+' — أعد تأكيد الإصدار السابق دون إنشاء رقم جديد.')}finally{setQuoteBusy(false)}}
function writePrint(w,snapshot,issued=null){const issuer=companyPrintIdentity(company,profiles);const printedAt=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());w.document.open();w.document.write(buildMepQuotePrintHtml(snapshot,{issued,issuer,company,printedAt,includeAll:printAll}));w.document.close();
 if(!issued){w.document.querySelectorAll('button').forEach(b=>b.remove());const st=w.document.createElement('style');st.textContent='@media print{body>*{display:none!important}}';w.document.head.append(st);const msg=w.document.createElement('p');msg.textContent='معاينة للمراجعة فقط — الطباعة متاحة بعد الاعتماد والإصدار';msg.style.cssText='text-align:center;color:#8b1717;font-weight:bold';w.document.body.prepend(msg);}
 w.focus();void prepareBrandedPrintWindow(w,{logoCache:logoCache.current,paperLayout:issuer.paperLayout});}
function previewQuote(blank=false){if(!mayPrint)return setQuoteError('لا توجد صلاحية معاينة وطباعة العروض.');if((riah||riahMep)&&!isRiahCompany(company))return setQuoteError('اختر شركة رياح الإعمار لمعاينة النموذج.');if(!hasIssuer){setQuoteError('اختر شركة محددة ليظهر شعارها وهويتها الصحيحة.');return;}const w=window.open('','_blank');if(!w)return setQuoteError('اسمح بالنوافذ المنبثقة لمعاينة العرض');writePrint(w,blank===true?blankQuoteSnapshot(p,s.serviceKey?makeServiceScenario(s.serviceKey,s.type,catalog,company):{...makeScenario(s.type,'',catalog),quoteKind:s.quoteKind}):currentQuote);}

function selectedInternalPricing(){return basketMode?{...quotePricingScenario(s),quantityScope:'total'}:estimateScenario;}
function exportCurrentInternalPricing(){
 if(!mayExport)return setError('لا توجد صلاحية التصدير.');
 const v=selectedInternalPricing(),pp={...p,scenarios:[v]};
 download(multiSheetWorkbookBytes([{name:'ملخص التسعير الداخلي',rows:summaryRows(pp,true)},{name:'الحصر والأسعار',rows:exportRows(v)},...(v.projectExpenses!==undefined?[{name:'مصروفات المشروع',rows:projectExpenseExportRows(v)}]:[])]),'تسعير-داخلي-'+p.name+'.xlsx');
}
function printEstimate(){
 if(!mayPrint)return setQuoteError('لا توجد صلاحية طباعة التسعيرة.');
 if(!canBrowse)return setQuoteError('انتظر انتهاء العملية الحالية قبل طباعة التسعيرة.');
 const w=window.open('','_blank');if(!w)return setQuoteError('اسمح بالنوافذ المنبثقة لطباعة التسعيرة.');
 const issuer=hasIssuer?companyPrintIdentity(company,profiles):{officialName:'تسعيرة داخلية — غير مرتبطة بشركة'},printedAt=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 w.document.open();w.document.write(buildMepEstimatePrintHtml({...currentQuote.project,studyName:p.name},{...selectedInternalPricing(),quoteDate:quoteDateOrToday(s.quoteDate)},{issuer,company,printedAt,dirty}));w.document.close();w.focus();
 void prepareBrandedPrintWindow(w,{logoCache:logoCache.current,paperLayout:issuer.paperLayout});
}
async function printCurrentQuote(){
 if(!mayPrint)return setQuoteError('لا توجد صلاحية طباعة العرض.');
 if(!company||company==='الكل')return setQuoteError('اختر شركة محددة لطباعة العرض.');
 const w=window.open('','_blank');if(!w)return setQuoteError('اسمح بالنوافذ المنبثقة لطباعة عرض السعر.');
 w.document.body.textContent='جار تحميل آخر عرض سعر معتمد لهذه الدراسة…';
 setQuoteBusy(true);setQuoteError('');
 try{
  const r=await fetch(quoteEndpoint+'&latestScenario='+encodeURIComponent(s.id),{cache:'no-store'}),b=await r.json();if(!r.ok)throw Error(b.error||'تعذر تحميل العرض المعتمد');
  const issued=b.quote;if(!issued?.snapshot?.approval?.approved||issued.snapshot.project?.id!==p.id||issued.snapshot.scenario?.id!==s.id)throw Error('لا يوجد عرض معتمد لهذه الدراسة؛ احفظ التسعير وراجع العرض ثم اعتمده.');
  const {approval,...issuedContent}=issued.snapshot;
  if((dirty||stableQuote(issuedContent)!==stableQuote(currentQuote))&&!confirm('آخر نسخة معتمدة لا تتضمن التعديلات الحالية. هل تريد طباعتها كما صدرت سابقًا؟')){w.close();return;}
  writePrint(w,issued.snapshot,issued);
 }catch(e){w.close();setQuoteError(e.message);}finally{setQuoteBusy(false);}
}
async function openQuote(q){if(!mayPrint)return setQuoteError('لا توجد صلاحية الطباعة.');const w=window.open('','_blank');if(!w)return setQuoteError('اسمح بالنوافذ المنبثقة لمعاينة العرض');w.document.body.textContent='جار تحميل عرض السعر المحفوظ…';try{let issued=q;if(!q.snapshot){const r=await fetch(quoteEndpoint+'&number='+encodeURIComponent(q.quote_number),{cache:'no-store'}),b=await r.json();if(!r.ok)throw Error(b.error||'تعذر تحميل العرض');issued=b.quote;}writePrint(w,issued.snapshot,issued);}catch(e){w.document.body.textContent=e.message;setQuoteError(e.message);}}
async function shareApproved(q){
 if(!mayPrint)return setQuoteError('لا توجد صلاحية طباعة ومشاركة العرض.');
 if(!q?.quote_number)return;
 if(!confirm('احفظ العرض المعتمد PDF من زر عرض وطباعة، ثم اختر الملف نفسه لمشاركته مع العميل.'))return;
 const input=document.createElement('input');input.type='file';input.accept='application/pdf,.pdf';
 input.onchange=async()=>{const file=input.files?.[0];if(!file)return;if(file.type!=='application/pdf'&&!file.name.toLowerCase().endsWith('.pdf'))return setQuoteError('اختر ملف PDF للعرض المعتمد.');
 const share={files:[file],title:'عرض سعر '+referenceNumber(q),text:'عرض السعر المعتمد لمشروع '+q.study_name};
 if(navigator.canShare?.(share)&&navigator.share){try{await navigator.share(share);}catch(e){if(e.name!=='AbortError')setQuoteError('تعذرت مشاركة الملف؛ أرسله يدويًا.');}}
 else{setQuoteError('المشاركة المباشرة غير متاحة في هذا المتصفح. أرفق ملف PDF في البريد أو واتساب يدويًا.');}
 };
 input.click();
}

function pickProject(v){const choice=studyChoices.find(x=>x.key===v);if(!choice)return;setSelected(choice.project.id);setScenario(choice.variant.id);setCompare(false);setMode('all');setReviewedSnapshot('');setLastQuote(null);}
 function openService(service){
  if(!canBrowse)return;if(newDraft&&!confirm('إلغاء بيانات المسودة غير المحفوظة؟'))return;setNewDraft(null);clearStudyFilters();
  const result=openServiceStudy(doc,service.key,service.types[0],catalog,company,selected,scenario,canCreate);
  setServiceKey(service.key);setShowStudies(true);setMode('all');setStage('all');setReview('all');setSearch('');setCompare(false);setQuoteError('');setReviewedSnapshot('');setLastQuote(null);setBasketOpen(false);setError(result.error||'');
  if(result.error){setSelected('');setScenario('');setNewType(service.types[0]);setNewTakeoffMode('template');setServiceOpenRequest(v=>v+1);return;}
  setSelected(result.project.id);setScenario(result.scenario.id);setNewType(result.scenario.type);setNewTakeoffMode(takeoffMode(result.scenario));
  if(result.created){setNewDraft({name:result.scenario.title,projectName:'',projectId:'',client:'',district:'',location:'',unitCount:1,quoteDate:riyadhQuoteDate(),type:result.scenario.type,mode:takeoffMode(result.scenario)});setMessage('');}
  setServiceOpenRequest(v=>v+1);
 }

 function openStudies(){setProjectRegisterExpanded(true);setPane('projects');}
function openRegisteredStudy(project,variant){
 if(!canBrowse)return;
 if(newDraft&&!confirm('إلغاء بيانات المسودة غير المحفوظة لفتح هذه المقايسة؟'))return;
 setNewDraft(null);clearStudyFilters();setServiceKey(findMepService(variant.serviceKey)?variant.serviceKey:'');setShowStudies(true);
 setSelected(project.id);setScenario(variant.id);setNewType(variant.type);setNewTakeoffMode(takeoffMode(variant));
 setMode('all');setStage('all');setReview('all');setSearch('');setCompare(false);setReviewedSnapshot('');setLastQuote(null);setQuoteError('');
 setPane('estimate');setServiceOpenRequest(v=>v+1);
}
const canBrowse=ready&&!loading&&!saving&&!quoteBusy&&!pendingIssue&&!catalogBusy,canEdit=canBrowse&&mayEdit,canCreate=canEdit&&mayCreate,canDelete=canEdit&&mayDelete,canAddDraftItems=canCreate&&scopedBasket;const hasIssuer=Boolean(company)&&company!=='الكل';if(!ready)return <section className="panel" dir="rtl" role="status"><h2>تسعير السباكة والكهرباء والتكييف</h2><p>{loading?'جار تحميل الدليل المحمي…':error||'تعذر تحميل دليل البنود'}</p>{!loading&&<button type="button" onClick={()=>window.location.reload()}>إعادة المحاولة</button>}</section>;
return <section className="mep" dir="rtl" aria-label="حصر التكاليف وعروض الأسعار">
<div className="mep-tabs mep-workspace-tabs" role="group" aria-label="نوافذ التسعير"><button type="button" className={estimateOpen?'selected':''} aria-pressed={estimateOpen} onClick={()=>setBasketOpen(false)}>إعداد المقايسة</button><button type="button" className={basketOpen?'selected':''} aria-pressed={basketOpen} disabled={Boolean(newDraft)} onClick={()=>{if(activeService&&!serviceProjects.length){setServiceKey('');setShowStudies(true);}setBasketTarget(!basketMode&&!concealed&&!riah&&scopedBasket?'estimate':'quote');setBasketOpen(true)}}>سلة الأسعار ({basket.filter(b=>!b.superseded_by&&!b.catalogOverride?.deleted).length} صنف مصدر)</button><button type="button" className={projectsOpen?'selected':''} aria-pressed={projectsOpen} onClick={openStudies}>المشاريع تحت التسعير</button><button type="button" className={quotesOpen?'selected':''} aria-pressed={quotesOpen} onClick={showQuotes}>العروض السابقة</button></div>
{projectsOpen?<section className="mep-block mep-register-panel" aria-label="المشاريع تحت التسعير">
 <div className="mep-register-heading"><button type="button" className="mep-register-fold" aria-expanded={projectRegisterExpanded} aria-controls="mep-project-register-body" onClick={()=>setProjectRegisterExpanded(v=>!v)}><span className="mep-foundation-fold-sign">{projectRegisterExpanded?'−':'+'}</span><b>المشاريع تحت التسعير</b><small>{registerGroups.length} مشروع</small></button><button type="button" onClick={()=>setPane('estimate')}>إعداد المقايسة</button></div>
 <div id="mep-project-register-body" hidden={!projectRegisterExpanded}>
 <div className="mep-study-filters" role="group" aria-label="فلاتر سجل المشاريع">
 <label>المشروع<input type="search" value={registerProjectFilter} onChange={e=>setRegisterProjectFilter(e.target.value)} placeholder="اسم المشروع"/></label>
 <label>العميل<input type="search" value={registerClientFilter} onChange={e=>setRegisterClientFilter(e.target.value)} placeholder="اسم العميل"/></label>
 <label>الحي<input type="search" value={registerDistrictFilter} onChange={e=>setRegisterDistrictFilter(e.target.value)} placeholder="اسم الحي"/></label>
 <label>المدينة<input type="search" value={registerCityFilter} onChange={e=>setRegisterCityFilter(e.target.value)} placeholder="اسم المدينة"/></label>
 <button type="button" disabled={!registerFiltered} onClick={()=>{setRegisterProjectFilter('');setRegisterClientFilter('');setRegisterDistrictFilter('');setRegisterCityFilter('');}}>مسح الفلاتر</button></div>
 {dirty&&<p className="mep-status">توجد تعديلات غير محفوظة؛ احفظ الدراسة من نافذة المقايسة.</p>}
 <div className="mep-table-scroll mep-project-register"><table><thead><tr>{['المشروع / الدراسة','رقم العرض','تاريخ العرض','عدد الوحدات','العميل','الحي','المدينة','نوع الأعمال','الإجراء'].map(v=><th key={v}>{v}</th>)}</tr></thead><tbody>
 {registerGroups.map(group=>{const expanded=expandedProjects[group.key]??(registerFiltered||registerGroups.length===1);return <Fragment key={group.key}><tr className="mep-register-project-group"><td colSpan={9}><button type="button" className="mep-register-fold" aria-expanded={expanded} onClick={()=>setExpandedProjects(v=>({...v,[group.key]:!expanded}))}><span className="mep-foundation-fold-sign">{expanded?'−':'+'}</span><b>{group.name}</b><small>{group.studies.length} مقايسة</small></button></td></tr>
 {expanded&&group.studies.map(({project,variant})=><tr key={project.id+'|'+variant.id}><td>{project.name||variant.title}</td><td dir="ltr">{draftReference(variant)||'—'}</td><td>{variant.quoteDate|| (draftReference(variant)?quoteDateOrToday(variant.quoteDate):'—')}</td><td>{(variant.riahMepDraft?variant.riahMepDraft.count:variant.unitCount)||'—'}</td><td>{project.client||'—'}</td><td>{studyDistrict(project)||'—'}</td><td>{project.location||'—'}</td><td>{findMepService(variant.serviceKey)?.title||variant.title}</td><td><button type="button" className="primary" disabled={!canBrowse} onClick={()=>openRegisteredStudy(project,variant)}>فتح المقايسة</button></td></tr>)}</Fragment>;})}
 {!registerGroups.length&&<tr><td colSpan={9}>{registerFiltered?'لا توجد مشاريع مطابقة.':'لا توجد مقايسات محفوظة في نطاق الشركة الحالية.'}</td></tr>}</tbody></table></div></div>
 </section>:quotesOpen?<section className="mep-block mep-register-panel" aria-label="العروض السابقة">
 <div className="mep-register-heading"><h3>العروض السابقة</h3><div className="mep-actions"><button type="button" disabled={!company||company==='الكل'||quoteBusy} onClick={()=>loadQuotes()}>تحديث السجل</button></div></div>
 {!company||company==='الكل'?<p role="status">اختر شركة محددة من أعلى المنصة لعرض عروضها المعتمدة.</p>:<>
 <div className="mep-study-filters"><label>بحث في العروض المحملة<input type="search" value={quoteSearch} onChange={e=>setQuoteSearch(e.target.value)} placeholder="رقم العرض، المشروع، العميل"/></label><small>{quoteList.length} عرض محمّل{quoteMore?' — توجد عروض أخرى':''}</small></div>
 {quoteError&&<p className="mep-error" role="alert">{quoteError}</p>}
 <div className="mep-table-scroll mep-quote-register"><table><thead><tr>{['مرجع العرض','تاريخ الإصدار','المشروع','العميل','نوع الأعمال','الإجراء'].map(v=><th key={v}>{v}</th>)}</tr></thead><tbody>
 {filterIssuedPricingQuotes(quoteList,quoteSearch).map(q=><tr key={q.quote_number}><td dir="ltr"><b>{referenceNumber(q)}</b></td><td>{q.issued_on}</td><td>{q.study_name}</td><td>{q.client_name||'—'}</td><td>{q.scenario_name}</td><td><div className="mep-register-actions"><button type="button" disabled={!mayPrint} onClick={()=>openQuote(q)}>عرض وطباعة</button><button type="button" className="primary" disabled={!canCreate||quoteBusy} onClick={()=>reviseIssuedQuote(q)}>تعديل وإعادة إصدار</button><button type="button" disabled={!mayPrint} onClick={()=>shareApproved(q)}>إرسال PDF للعميل</button></div></td></tr>)}
 {!filterIssuedPricingQuotes(quoteList,quoteSearch).length&&<tr><td colSpan={6}>{quoteBusy?'جار تحميل السجل…':quoteError?'تعذر تحميل سجل العروض.':quoteSearch?'لا توجد نتائج مطابقة في العروض المحملة.':'لم تصدر عروض أسعار بعد.'}</td></tr>}</tbody></table></div>
 {quoteMore&&<button type="button" disabled={quoteBusy} onClick={()=>loadQuotes(true)}>عرض المزيد</button>}</>}
 </section>:<>
{!basketOpen&&<section className="mep-block mep-service-navigator" aria-label="حصر التكاليف وعروض الأسعار حسب نوع المشروع">
  <div className="mep-heading"><h3>حصر التكاليف وعروض الأسعار</h3><div className="mep-actions"><button type="button" onClick={openStudies} disabled={!canBrowse}>جميع الدراسات والعروض السابقة</button></div></div>
 <div className="mep-service-grid">{serviceGroups.map(group=>{const expanded=!foldedServiceGroups[group.key],panelId='mep-services-'+group.key;return <section className="mep-service-group" key={group.key} aria-label={group.label}><h4><button type="button" className="mep-service-toggle" aria-expanded={expanded} aria-controls={panelId} onClick={()=>toggleServiceGroup(group.key)}><span className="mep-service-title">{group.label}</span><span className="mep-service-caret" aria-hidden="true">{expanded?'−':'+'}</span></button></h4><div id={panelId} className="mep-service-options" hidden={!expanded}>{group.services.map(service=>{
  const choices=serviceScopeOptions(service.key);
  if(!choices.length)return <button key={service.key} type="button" aria-pressed={serviceKey===service.key} className={serviceKey===service.key?'selected':''} disabled={!canBrowse} onClick={()=>openService(service)}>{service.label}<span aria-hidden="true">‹</span></button>;
  const selectedScope=choices.some(choice=>choice.key===serviceKey),scopeExpanded=openedServiceScopes[service.key]??(selectedScope||serviceKey===service.key),scopePanel='mep-scope-'+service.key;
  const previousComplete=choices.find(choice=>choice.workScope==='complete'),fullChoice=previousComplete&&(serviceKey===previousComplete.key||!doc.projects.some(x=>x.scenarios.some(v=>v.serviceKey===service.key))&&doc.projects.some(x=>x.scenarios.some(v=>v.serviceKey===previousComplete.key)))?previousComplete:service;
  return <div key={service.key} className={'mep-scope-service'+(scopeExpanded?' expanded':'')}>
   <button type="button" className={selectedScope||serviceKey===service.key?'selected':''} aria-expanded={scopeExpanded} aria-controls={scopePanel} onClick={()=>setOpenedServiceScopes(old=>({...old,[service.key]:!scopeExpanded}))}>{service.label}<span aria-hidden="true">{scopeExpanded?'−':'+'}</span></button>
   <div id={scopePanel} className="mep-scope-options" hidden={!scopeExpanded} role="group" aria-label={'نطاق '+service.label}>
    {choices.filter(choice=>choice.workScope==='foundation').map(choice=><button key={choice.key} type="button" className={serviceKey===choice.key?'selected':''} aria-pressed={serviceKey===choice.key} disabled={!canBrowse} onClick={()=>openService(choice)}>{choice.label}</button>)}
    <button type="button" className="mep-scope-full" aria-pressed={serviceKey===fullChoice.key} disabled={!canBrowse} onClick={()=>openService(fullChoice)}>تأسيس وتوريد وتركيب</button>
   </div>
  </div>;
 })}</div></section>})}</div>
</section>}
 {!basketOpen&&newDraft?<section ref={studyPanelRef} className="mep-block mep-study-panel mep-new-draft" aria-label="بيانات المسودة الجديدة">
 <div className="mep-top mep-compact-toolbar"><h2>{activeService?.title||'مقايسة جديدة'}</h2><button type="button" disabled={saving} onClick={()=>{if(confirm('إلغاء بيانات المسودة غير المحفوظة؟'))setNewDraft(null);}}>إلغاء</button></div>
 <form onSubmit={saveNewDraft}>
 <div className="mep-project mep-project-compact mep-draft-fields"><label>رقم العرض<input className="mep-quote-reference" readOnly value="يولد تلقائيًا عند الحفظ" aria-label="رقم العرض (تلقائي)"/></label>
 <label>تاريخ العرض<input type="date" aria-label="تاريخ العرض" value={quoteDateOrToday(newDraft.quoteDate)} required min="1900-01-01" max="9999-12-31" disabled={!canCreate} onChange={e=>draftField('quoteDate',quoteDateOrToday(e.target.value))}/></label>
 <label>عدد الوحدات<input type="number" aria-label="عدد الوحدات" value={newDraft.unitCount} required min="1" max="100000" step="1" disabled={!canCreate} onChange={e=>draftField('unitCount',e.target.value===''?'':Number(e.target.value))}/></label>
 <PricingProjectPicker key="new-draft-project" value={newDraft.projectName} projectId={newDraft.projectId} options={projectChoices} required disabled={!canCreate} onChange={name=>typeStudyProject(name,true)} onSelect={value=>linkStudyProject(value,true)}/>
 <PricingRecipientCompany value={newDraft.client} options={recipientCompanyChoices} disabled={!canCreate} onChange={name=>draftField('client',name)}/>
 <PricingCustomerPicker key="new-draft-client" value={newDraft.client} options={customerChoices} required disabled={!canCreate} onChange={name=>draftField('client',name)}/>
 <label>الحي<input maxLength={150} value={newDraft.district} disabled={!canCreate} onChange={e=>draftField('district',e.target.value)} placeholder="اسم الحي"/></label>
 <label>المدينة<input maxLength={150} value={newDraft.location} disabled={!canCreate} onChange={e=>draftField('location',e.target.value)} placeholder="المدينة"/></label>
 <label>ربط بالمشروع المسجل<select value={newDraft.projectId} disabled={!canCreate} onChange={e=>linkStudyProject(e.target.value,true)}><option value="">دراسة مستقلة</option>{projectChoices.map(x=><option value={x.id} key={x.id}>{x.name}{x.code?' · '+x.code:''}</option>)}</select></label>
 <label>اسم الدراسة<input maxLength={300} value={newDraft.name} disabled={!canCreate} onChange={e=>draftField('name',e.target.value)}/></label>
 <label>نوع الوحدة<select value={newDraft.type} disabled={!canCreate} onChange={e=>draftField('type',Number(e.target.value))}>{(activeService?.types||templates.map((_,i)=>i)).map(i=><option key={i} value={i}>{templates[i].title}</option>)}</select></label>
 <label>نوع الحصر<select aria-label="نوع الحصر للدراسة الجديدة" value={newDraft.mode} disabled={!canCreate} onChange={e=>draftField('mode',e.target.value)}><option value="template">حصر افتراضي — بنود مثبتة</option><option value="manual">حصر يدوي — دون بنود مسبقة</option></select></label>
 </div><div className="mep-draft-save"><small role="status">{error||'احفظ بيانات المسودة أولًا لفتح جدول التسعير.'}</small><button className="primary" type="submit" disabled={!canCreate||!newStudyMetadata(newDraft)||!newPricingMetadata(newDraft)}>{saving?'جارٍ حفظ المسودة…':'حفظ كمسودة وبدء التسعير'}</button></div>
 </form></section>:!basketOpen&&activeService&&!serviceProjects.length?<section ref={studyPanelRef} className="mep-block mep-study-panel"><div className="mep-top mep-compact-toolbar"><h2>{activeService.title}</h2><button type="button" className="primary" disabled={!canCreate} onClick={addProject}>+ دراسة جديدة</button></div><p role="status">{error||'لا توجد دراسات محفوظة لهذا القسم.'}</p></section>:!basketOpen&&!showStudies?dirty&&<div className="mep-actions"><button type="button" className="primary" disabled={!canEdit} onClick={save}>حفظ الدراسات</button></div>:<>
<section ref={studyPanelRef} className="mep-block mep-study-panel" aria-label="بيانات الدراسة والعرض الحالي">
<div className="mep-top mep-compact-toolbar"><h2>{basketOpen?'بيانات الدراسة والعرض':draftService?.title||'الدراسة وعرض السعر'}</h2><div className="mep-actions">{!basketOpen&&<button type="button" className="primary" disabled={!canCreate} onClick={addProject}>+ دراسة جديدة</button>}<button className="primary" type="button" onClick={save} disabled={!mayEdit||(!revision&&!mayCreate)||!ready||saving||loading||(!dirty&&Boolean(draftReference(s)))}>{saving?'جارٍ الحفظ…':'حفظ الدراسة'}</button><button type="button" onClick={excel} disabled={loading||!mayExport}>تصدير Excel</button><button type="button" onClick={previewQuote} disabled={!hasIssuer||loading||!mayPrint}>معاينة العرض</button><button type="button" className="mep-print-quote" onClick={printCurrentQuote} disabled={!company||company==='الكل'||!mayPrint||!canBrowse} title="طباعة آخر نسخة معتمدة من نموذج عرض السعر">طباعة عرض السعر</button><button type="button" onClick={reviewQuote} disabled={!mayApprove||!hasIssuer||quoteBusy||saving||catalogBusy||pendingIssue||dirty||revision===0}>مراجعة الأسعار</button><button type="button" className="primary" disabled={!mayApprove||!hasIssuer||quoteBusy||saving||catalogBusy||(!reviewReady&&!pendingIssue)} onClick={issueQuote}>{pendingIssue?"تأكيد الإصدار السابق":"اعتماد وإصدار العرض"}</button>{!basketOpen&&<button type="button" onClick={showQuotes} disabled={quoteBusy}>سجل العروض</button>}{!basketOpen&&lastQuote&&<><button type="button" disabled={!mayPrint} onClick={()=>shareApproved(lastQuote)}>إرسال PDF للعميل</button></>}</div></div>
 <div className="mep-study-filters" role="group" aria-label="فلاتر الدراسات">
 <label>اسم العميل<input type="search" aria-label="فلتر اسم العميل" value={clientFilter} onChange={e=>setClientFilter(e.target.value)} placeholder="ابحث باسم العميل"/></label>
 <label>المدينة<input type="search" aria-label="فلتر اسم المدينة" value={cityFilter} onChange={e=>setCityFilter(e.target.value)} placeholder="ابحث باسم المدينة"/></label>
 <button type="button" onClick={clearStudyFilters} disabled={!filtersActive}>مسح الفلاتر</button><small role="status">{filteredStudies.length} دراسة مطابقة{filtersActive&&!filteredStudies.some(x=>x.id===p.id)?' — اختر من النتائج لفتح دراسة أخرى':''}</small></div>
 <div className={'mep-block mep-project mep-project-compact'}><label>رقم العرض<input className="mep-quote-reference" readOnly dir="ltr" value={draftReference(s)||'يولد تلقائيًا عند الحفظ'} aria-label="رقم العرض (تلقائي)"/></label>
 <label>تاريخ العرض<input type="date" aria-label="تاريخ العرض" value={quoteDateOrToday(s.quoteDate)} min="1900-01-01" max="9999-12-31" disabled={!canEdit} onChange={e=>updateScenario('quoteDate',quoteDateOrToday(e.target.value))}/></label>
 <label>عدد الوحدات<input type="number" aria-label="عدد الوحدات" value={riahMep?riahMepDraft.count:s.unitCount??''} min="1" max="100000" step="1" disabled={!canEdit} onChange={e=>{const count=e.target.value===''?'':Number(e.target.value);if(riahMep)editScenario(v=>({...v,unitCount:count,riahMepDraft:{...riahMepDraft,count}}));else updateScenario('unitCount',count);}}/></label>
 <label>الدراسة المفتوحة<select value={studyChoices.some(x=>x.key===p.id+'|'+s.id)?p.id+'|'+s.id:''} disabled={!canBrowse} onChange={e=>pickProject(e.target.value)}><option value="" disabled>{studyChoices.length?'اختر دراسة من النتائج':'لا توجد نتائج مطابقة'}</option>{studyChoices.map(x=><option key={x.key} value={x.key}>{draftReference(x.variant)?draftReference(x.variant)+' · ':''}{studyProjectName(x.project)} · {x.project.name||'دراسة دون اسم'}{x.project.scenarios.length>1?' · '+x.variant.title:''}</option>)}</select></label>
 <PricingProjectPicker key={p.id+'-saved-project'} value={p.projectName??p.name} projectId={p.projectId||''} options={projectChoices} disabled={!canEdit} onChange={name=>typeStudyProject(name)} onSelect={value=>linkStudyProject(value)}/>
 <label>اسم الدراسة<input maxLength={300} value={p.name} disabled={!canEdit} onChange={e=>updateProject('name',e.target.value)}/></label>
 <label>ربط بالمشروع المسجل<select value={p.projectId||''} disabled={!canEdit} onChange={e=>linkStudyProject(e.target.value)}><option value="">دراسة مستقلة</option>{p.projectId&&!projectChoices.some(x=>x.id===String(p.projectId))&&<option value={p.projectId}>المرجع المحفوظ (غير ظاهر في النطاق الحالي)</option>}{projectChoices.map(x=><option value={x.id} key={x.id}>{x.name}{x.code?' · '+x.code:''}</option>)}</select></label>
 <PricingRecipientCompany value={p.client} options={recipientCompanyChoices} disabled={!canEdit} onChange={name=>updateProject('client',name)}/>
 <PricingCustomerPicker key={p.id+'-saved-client'} value={p.client||''} options={customerChoices} disabled={!canEdit} onChange={name=>updateProject('client',name)}/>
 <label>الحي<input maxLength={150} value={p.district??studyDistrict(p)} disabled={!canEdit} placeholder="اسم الحي" onChange={e=>updateProject('district',e.target.value)}/></label>
 <label>المدينة / الموقع<input maxLength={150} value={p.location||''} disabled={!canEdit} placeholder="المدينة" onChange={e=>updateProject('location',e.target.value)}/></label>
 </div>
 {!basketOpen&&<div className="mep-study-controls"><button type="button" className="primary mep-edit-quote-btn" disabled={!canEdit||(!commercial&&!basketMode&&!canCreate)||(riahMep&&!basketMode&&!canCreate)} onClick={editQuoteItems}>تعديل بنود عرض السعر</button>{s.quoteRevisionOf&&<small>تعديل على العرض: <b dir="ltr">{s.quoteRevisionOf}</b></small>}{(((!commercial||riahMep)&&scopedBasket&&!basketMode)||concealed)&&<button type="button" disabled={!canCreate} onClick={browseQuote}>+ إضافة بنود لعرض السعر</button>}</div>}
{basketOpen&&<div className="mep-basket-context"><div className="mep-fields mep-context-fields"><label>نوع العرض<input readOnly value={riah?RIAH_QUOTE_TITLE:riahMep?RIAH_MEP_TITLE:concealed?'عرض التكييف المخفي':draftService?.title||'عرض الأعمال الصحية والكهربائية'}/></label></div><div className="mep-context-note">{!concealed&&!riah&&scopedBasket&&<div className="mep-actions mep-basket-destination" role="group" aria-label="وجهة إضافة البنود"><button type="button" className={estimateDestination?'primary':''} aria-pressed={estimateDestination} disabled={!canEdit} onClick={()=>setBasketTarget('estimate')}>إضافة إلى المقايسة</button><button type="button" className={!estimateDestination?'primary':''} aria-pressed={!estimateDestination} disabled={!canEdit} onClick={()=>setBasketTarget('quote')}>إضافة إلى العرض</button></div>}<small>وجهة الإضافة: {estimateDestination?'المقايسة':'عرض السعر'} — {p.name} — {s.title}.</small>{!company||company==='الكل'?<p className="mep-error">اختر شركة محددة لإضافة البنود إلى عرض سعر.</p>:null}{quoteError&&<p className="mep-error" role="alert">{quoteError}</p>}</div></div>}

{(loading||error||message||dirty)&&<div className="mep-status" role="status">{loading?'جار تحميل المسودات…':error?<span className="mep-error">{error}</span>:message||'تعديلات غير محفوظة — احفظ قبل الانتقال إلى نافذة أخرى'}</div>}
{!basketOpen&&quoteError&&<p className="mep-error" role="alert">{quoteError}</p>}
</section>
{basketOpen?<><PriceBasket catalog={scopedSelectionCatalog} allowedTrades={estimateDestination?(!estimateBaseTrades(s).some(t=>t==='سباكة'||t==='كهرباء')?(estimateBaseTrades(s).includes('عظم')?['عظم','أخرى']:estimateBaseTrades(s)):undefined):draftService?.trades} kind={estimateDestination?undefined:s.quoteKind} purpose={estimateDestination?'estimate':'quote'} chosen={estimateDestination?estimateScenario.items:basketChosen} project={p.id} scenario={s.id} disabled={!canCreate||!company||company==='الكل'||!scopedBasket} manage={user?.role==='admin'} manageDisabled={!canEdit} workScope={draftService?.workScope} onManage={mutateCatalog} onAdd={addFromPriceBasket} onBack={()=>setBasketOpen(false)}/><PriceReferenceLink basket={basket.filter(b=>!b.catalogOverride?.deleted&&!b.superseded_by)} scenario={estimateScenario} disabled={!canEdit||!scopedBasket} onAdd={addFromBasket} onLink={linkFromBasket}/></>:<>

{concealed&&<section className="mep-block mep-special-quote" aria-label="تفاصيل عرض التكييف المخفي"><ConcealedHvacForm value={hvacDraft} disabled={!canEdit||pendingIssue} onChange={v=>updateScenario('concealedDraft',v)}/></section>}{riah&&<section className="mep-block mep-special-quote" aria-label="تفاصيل عرض العظم"><RiahStructureForm value={riahDraft} disabled={!canEdit||pendingIssue} onChange={v=>updateScenario('riahDraft',v)}/></section>}{riahMep&&<section className="mep-block mep-special-quote" aria-label="تفاصيل عرض السباكة والكهرباء"><RiahMepForm value={riahMepDraft} disabled={!canEdit||pendingIssue} onChange={v=>updateScenario('riahMepDraft',v)}/></section>}
{basketMode&&<SelectedQuoteLines scenario={s} basket={basket} disabled={!canEdit} canDelete={canDelete} canCreate={canCreate} onChange={rows=>updateScenario('quoteItems',rows)} onScenarioChange={updateScenario} onBrowse={browseQuote} onUseEstimate={useOriginalEstimate} onSave={save} saveDisabled={!dirty||saving||(!revision&&!mayCreate)} workScope={draftService?.workScope}/>}
{mayPrint&&(!draftService||draftService.trades.includes("تكييف")||draftService.laborOnly)&&<details className="mep-fold mep-contract-templates"><summary>نماذج العقود</summary><div className="mep-fold-body">{mayPrint&&(!draftService||draftService.trades.includes("تكييف"))&&<HvacContractTemplate key={key+":"+p.id} company={company} project={p} issuer={companyPrintIdentity(company,profiles)}/>}{mayPrint&&!draftService&&<FinishingContractTemplate key={"finish:"+key+":"+p.id} company={company} project={p} issuer={companyPrintIdentity(company,profiles)} disabled={!canEdit}/>} {mayPrint&&(!draftService||draftService.laborOnly)&&<StructuralContractTemplate key={'structural:'+key+':'+p.id} company={company} project={p} issuer={companyPrintIdentity(company,profiles)}/>}
</div></details>}
{(!commercial||riahMep)&&!basketMode&&<><div className="mep-block mep-takeoff-panel"><div className="mep-heading mep-takeoff-title"><h3>الحصر التفصيلي والأسعار</h3></div>{!canEdit?<div className="mep-pricing-access-note" role="status">{!mayEdit?'البنود للعرض فقط — لا توجد صلاحية تعديل التسعير لهذا الحساب.':pendingIssue?'هناك إصدار قيد التأكيد — أعد تأكيده قبل التعديل.':'انتظر انتهاء الحفظ أو التحميل لفتح حقول التعديل.'}</div>:!hasIssuer?<div className="mep-pricing-access-note" role="status">مسودة عامة قابلة للتعديل والحفظ. يلزم اختيار شركة محددة فقط للعرض الرسمي للعميل.</div>:null}<div className="mep-takeoff-inline-controls" role="group" aria-label="التخصص وحالة المراجعة"><div className="mep-takeoff-mode-control" role="group" aria-label="طريقة الحصر"><label className="mep-mode-select-label">نوع الحصر <select className="mep-mode-select" aria-label="تغيير نوع الحصر" value={takeoffMode(s)} disabled={!canEdit||(!revision&&!mayCreate)} onChange={e=>{void changeTakeoffMode(e.target.value);}}><option value="template">تلقائي</option><option value="manual">يدوي</option></select></label></div><div className="mep-tabs mep-estimate-trade-tabs" role="group" aria-label="أقسام المقايسة">{estimateTabs.map(trade=><button type="button" key={trade} className={estimateMode===trade?'selected':''} aria-pressed={estimateMode===trade} onClick={()=>{setMode(trade);setStage('all');setReview('all');setSearch('');}}>{estimateBaseTrades(s).includes(trade)?trade:'إضافات — '+trade} <small>{displayRows.filter(r=>r.trade===trade).length}</small></button>)}</div><div className="mep-reviews"><button type="button" aria-pressed={review==='غير مكتمل'} onClick={()=>setReview('غير مكتمل')}>غير مكتمل: <b>{tradeReviewCounts.incomplete}</b></button><button type="button" aria-pressed={review==='يحتاج مراجعة'} onClick={()=>setReview('يحتاج مراجعة')}>يحتاج مراجعة: <b>{tradeReviewCounts.review}</b></button><button type="button" aria-pressed={review==='all'} onClick={()=>setReview('all')}>كل الأصناف</button></div></div>{riahMep&&estimateTabs.some(t=>!['سباكة','كهرباء'].includes(t))&&<p className="mep-basket-note">البنود الإضافية خارج السباكة والكهرباء تُحتسب في المقايسة الداخلية ولا تدخل في نموذج عرض رياح الثابت.</p>}
<div className="mep-filters"><label>المرحلة<select value={stage} onChange={e=>{setStage(e.target.value);setFoundationFilter('all');}}><option value="all">كل المراحل</option>{phases.filter(x=>draftService?.workScope==='foundation'?x===phases[0]:draftService?.workScope==='supply-install'?x!==phases[0]:true).map(x=><option key={x}>{x}</option>)}</select></label><label>الحالة<select value={review} onChange={e=>setReview(e.target.value)}><option value="active">البنود ذات الكمية أو الناقصة</option><option value="all">كل البنود (بما فيها غير المنطبق)</option>{['غير مكتمل','يحتاج مراجعة','تمت المراجعة','غير منطبق'].map(x=><option key={x}>{x}</option>)}</select></label><label>الوحدة<select aria-label="فلتر وحدة الصنف" value={unitFilter} onChange={e=>{setUnitFilter(e.target.value);setLimit(80);}}><option value="">جميع الوحدات</option>{unitChoices.map(unit=><option key={unit} value={unit}>{unit}</option>)}</select></label><label>البحث<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="اسم الصنف أو الوصف أو الكود"/></label></div>
<div className="mep-table-scroll mep-takeoff-scroll"><table className="mep-items mep-compact-items mep-hierarchical-pricing"><colgroup><col className="mep-col-code"/><col className="mep-col-item"/><col className="mep-col-description"/><col className="mep-col-unit"/><col className="mep-col-qty"/><col className="mep-col-material"/><col className="mep-col-waste"/><col className="mep-col-labor"/><col className="mep-col-reference"/><col className="mep-col-rate"/><col className="mep-col-total"/><col className="mep-col-review"/><col className="mep-col-note"/></colgroup><thead><tr>{['الكود','الصنف','الوصف / المواصفات','الوحدة','الكمية','مواد / وحدة','نسبة الهدر %','أجور / وحدة','سعر الوحدة المرجعي','سعر الوحدة (الدراسة)','الإجمالي','المراجعة','ملاحظة'].map((v,i)=><th key={i}>{i===3?<select className="mep-unit-column-filter" aria-label="فلتر الوحدة في الجدول" title={unitFilter?'الوحدة: '+unitFilter:'الوحدة — تصفية حسب وحدة القياس'} value={unitFilter} onChange={e=>{setUnitFilter(e.target.value);setLimit(80);}}><option value="">كل الوحدات</option>{unitChoices.map(unit=><option key={unit} value={unit}>{unit}</option>)}</select>:v}</th>)}</tr></thead><tbody>{manualEntry&&!manualEntry.section&&manualEntry.projectId===p.id&&manualEntry.scenarioId===s.id&&<ManualPricingRow key={manualEntry.code} entry={manualEntry} scenario={s} unitChoices={unitChoices} laborOnly={Boolean(draftService?.laborOnly)} busy={!canCreate} onCommit={saveManualPricingRow} onCancel={()=>setManualEntry(null)}/>}{groupedFoundation&&<tr className="mep-group mep-foundation-table-overview"><td colSpan={10}><div className="mep-foundation-table-controls"><button type="button" onClick={()=>selectFoundation('all')}>كل أقسام التأسيس</button><button type="button" onClick={()=>foldFoundation(true)}>فتح الأقسام</button><button type="button" onClick={()=>foldFoundation(false)}>طي الأقسام</button><button type="button" aria-pressed={activeFoundation===FOUNDATION_UNALLOCATED} onClick={()=>selectFoundation(activeFoundation===FOUNDATION_UNALLOCATED?'all':FOUNDATION_UNALLOCATED)}>تحتاج توزيعًا: {foundationMetrics.unallocated} بند</button><button type="button" disabled={!canBrowse||!mayExport} onClick={exportFoundation}>تصدير توزيع التأسيس Excel</button><small>{foundationMetrics.active-foundationMetrics.unallocated} من {foundationMetrics.active} صنف موزّع · {foundationMetrics.pending} يحتاج تسعيرًا أو مراجعة</small></div></td><td className="mep-num">{money(foundationMetrics.total)}</td><td colSpan={2}>إجمالي التأسيس قبل الضريبة</td></tr>}{pricingTableRows.map((entry,i)=>{
 if(entry.kind==='group'){const g=entry.group,groupTotal=entry.included.reduce((n,x)=>n+(sectionTotals[x.id]?.total||0),0);return <tr key={'group-'+g.id} className="mep-group mep-foundation-table-group"><td colSpan={10}><button type="button" className="mep-foundation-group-label" aria-expanded={entry.open} onClick={()=>setFoundationOpenGroups(v=>({...v,[g.id]:!entry.open}))}><span className="mep-foundation-fold-sign">{entry.open?'−':'+'}</span><b>{g.label}</b></button>{activeFoundation!=='all'&&<button type="button" className="mep-foundation-reset" onClick={()=>selectFoundation('all')}>عرض جميع الأقسام</button>}</td><td className="mep-num">{money(groupTotal)}</td><td colSpan={2}>{activeFoundation==='all'&&review==='all'&&!search&&!unitFilter?'إجمالي البند الرئيسي':'إجمالي الأقسام المعروضة'}</td></tr>;}
 if(entry.kind==='section'){const x=entry.section,t=sectionTotals[x.id]||{count:0,total:0};return <Fragment key={'section-'+x.id}><tr className="mep-group mep-foundation-table-section"><td colSpan={10}><div className="mep-foundation-section-line"><button type="button" className="mep-foundation-section-label" aria-expanded={entry.open} onClick={()=>setFoundationOpenSections(v=>({...v,[x.id]:!entry.open}))}><span className="mep-foundation-fold-sign">{entry.open?'−':'+'}</span><b>{x.label}</b><small>{entry.actualCount} مدرج · {entry.potentialCount} مقترح</small></button><div className="mep-foundation-section-actions">{entry.open&&<button type="button" aria-pressed={activeFoundation===x.id} onClick={()=>selectFoundation(activeFoundation===x.id?'all':x.id)}>{activeFoundation===x.id?'عرض الكل':'عرض هذا القسم فقط'}</button>}<button type="button" disabled={!canCreate||!estimateBaseTrades(s).includes(estimateMode)} onClick={()=>addRow(x.id)}>+ إضافة بند جديد</button></div></div></td><td className="mep-num">{money(t.total)}</td><td colSpan={2}>{unitFilter?'إجمالي المعروض':'إجمالي البند الفرعي'}</td></tr>{entry.open&&manualEntry?.section===x.id&&manualEntry.projectId===p.id&&manualEntry.scenarioId===s.id&&<ManualPricingRow key={manualEntry.code} entry={manualEntry} scenario={s} unitChoices={unitChoices} laborOnly={Boolean(draftService?.laborOnly)} busy={!canCreate} onCommit={saveManualPricingRow} onCancel={()=>setManualEntry(null)}/>}</Fragment>;}
 if(entry.kind==='potential')return <FoundationPotentialRow key={'potential-'+entry.section.id+'-'+entry.candidate.row.code} candidate={entry.candidate} section={entry.section} canEdit={canEdit} canCreate={canAddDraftItems} laborOnly={Boolean(draftService?.laborOnly)} onApply={applyFoundationPotential} unitChoices={unitChoices} catalogMap={masterPriceMap} basket={basket}/>;
 if(entry.kind==='potential-more')return <tr key={'potential-more-'+entry.section.id} className="mep-foundation-potential-more"><td colSpan={13}><button type="button" onClick={()=>setFoundationCandidateLimits(v=>({...v,[entry.section.id]:(v[entry.section.id]||18)+18}))}>عرض المزيد من الأصناف ({entry.remaining})</button></td></tr>;
 if(entry.kind==='section-empty')return <tr key={'section-empty-'+entry.section.id} className="mep-foundation-section-empty"><td colSpan={13}>لا توجد أصناف مدرجة أو مقترحة مطابقة؛ يمكن إضافة بند يدوي أو الاختيار من سلة الأسعار.</td></tr>;
 if(entry.kind==='finishing-candidates'){
  const phaseKey=estimateMode+'|'+phases[1],phaseOpen=priceOpenPhases[phaseKey]??true,finishingSection={id:'finishing',label:phases[1]};
  return <Fragment key={'finishing-candidates-'+estimateMode}>
   {entry.showHeader&&<tr className="mep-group mep-pricing-phase"><td colSpan={10}><button type="button" className="mep-foundation-group-label" aria-expanded={phaseOpen} onClick={()=>setPriceOpenPhases(v=>({...v,[phaseKey]:!phaseOpen}))}><span className="mep-foundation-fold-sign">{phaseOpen?'−':'+'}</span><b>{estimateMode} — {phases[1]}</b></button></td><td className="mep-num">{money(filtered.filter(x=>phaseOf(x)===phases[1]).reduce((n,x)=>n+rowCost(x,itemMap).total,0))}</td><td colSpan={2}>إجمالي البند</td></tr>}
   {phaseOpen&&<tr className="mep-foundation-potential-more mep-finishing-potential-toggle"><td colSpan={13}><button type="button" aria-expanded={finishingPotentialOpen} onClick={()=>setFinishingPotentialOpen(v=>!v)}>{finishingPotentialOpen?'إخفاء الأصناف المحتملة':'عرض أصناف محتملة إضافية'} ({finishingCandidates.length})</button>{finishingPotentialOpen&&<small>تضاف الأصناف إلى التسعير بعد اعتماد الكمية فقط.</small>}</td></tr>}
   {phaseOpen&&finishingPotentialOpen&&finishingCandidates.slice(0,finishingPotentialLimit).map(candidate=><FoundationPotentialRow key={'finishing-'+candidate.row.code} candidate={candidate} section={finishingSection} canEdit={canEdit} canCreate={canAddDraftItems} laborOnly={Boolean(draftService?.laborOnly)} onApply={applyFinishingPotential} unitChoices={unitChoices} catalogMap={masterPriceMap} basket={basket}/>)}
   {phaseOpen&&finishingPotentialOpen&&finishingCandidates.length>finishingPotentialLimit&&<tr className="mep-foundation-potential-more"><td colSpan={13}><button type="button" onClick={()=>setFinishingPotentialLimit(v=>v+18)}>عرض المزيد من الأصناف ({finishingCandidates.length-finishingPotentialLimit})</button></td></tr>}
  </Fragment>;
 }
 const r=entry.row,section=entry.section,allocated=section?foundationShares(r)[section]:1,split=section&&Object.keys(foundationShares(r)).length>1,previous=pricingTableRows[i-1]?.row,c=rowCost(r,itemMap),execution=isExecutionRow(r),rowEditable=canEdit&&(!execution||mayCreate||s.items.some(v=>v.code===r.code)),fixed=isFixedTakeoffRow(s,r)||execution,linked=r.basketId!==undefined,reference=linked?studyReferenceRate(r,basket):undefined,groupChanged=!section&&(!previous||previous.trade!==r.trade||phaseOf(previous)!==phaseOf(r)),phaseKey=r.trade+'|'+phaseOf(r),phaseOpen=priceOpenPhases[phaseKey]??true;return <Fragment key={r.code+'-'+(section||'base')}>{groupChanged&&<tr className="mep-group mep-pricing-phase"><td colSpan={10}><button type="button" className="mep-foundation-group-label" aria-expanded={phaseOpen} onClick={()=>setPriceOpenPhases(v=>({...v,[phaseKey]:!phaseOpen}))}><span className="mep-foundation-fold-sign">{phaseOpen?'−':'+'}</span><b>{r.trade} — {phaseOf(r)}</b></button></td><td className="mep-num">{money(filtered.filter(x=>x.trade===r.trade&&phaseOf(x)===phaseOf(r)).reduce((n,x)=>n+rowCost(x,itemMap).total,0))}</td><td colSpan={2}>إجمالي البند</td></tr>}{(section||phaseOpen)&&<tr className={(section?'mep-foundation-item-row ':'')+(c.status==='غير مكتمل'?'mep-missing':'')}><td className="mep-item-code"><div className="mep-cell-inline"><b dir="ltr">{r.code}</b>{execution&&<small className="mep-execution-hint">مقطوعية بديلة للأجور</small>}{!fixed&&<button type="button" className="mep-mini-delete mep-danger" disabled={!canDelete} onClick={()=>deleteTakeoffRow(r)}>حذف</button>}</div></td><td className="mep-item-description"><div className="mep-item-inline"><input className="mep-item-name-edit" type="text" maxLength={500} aria-label={'الصنف '+r.code} disabled={!rowEditable||execution} title={r.name} value={r.name} onChange={e=>updateRow(r.code,'name',e.target.value)}/> {isFoundationRow(r)&&<FoundationDistribution row={r} disabled={!rowEditable} onChange={next=>editRow(r.code,()=>next)}/>}</div></td><td className="mep-spec-cell"><textarea className="mep-item-spec" aria-label={'وصف الصنف '+r.code} rows={1} maxLength={500} placeholder="النوع، الماركة، المقاس..." title={r.description||''} disabled={!rowEditable} value={r.description||''} onChange={e=>updateRow(r.code,'description',e.target.value)}/></td><td className="mep-item-unit"><PricingUnitPicker label={'وحدة '+r.code} options={unitChoices} disabled={!rowEditable||execution} value={r.unit} onChange={v=>void changeStudyUnit(r,v)}/></td><td>{section?<FoundationQuantityInput row={r} section={section} disabled={!rowEditable} onCommit={value=>editRow(r.code,v=>setFoundationSectionQuantity(v,section,value,allocateTakeoffQuantity))}/>:<input aria-label={'الكمية الإجمالية '+r.code} title="الكمية" disabled={!rowEditable} type="number" min="0" step="any" value={takeoffTotalQuantity(r.qty)} onChange={e=>qtyChange(r.code,num(e))}/>}</td><td className="mep-material-cell"><div className="mep-cell-inline mep-material-inline"><input type="number" min="0" max="100000000" step="any" aria-label={'سعر المواد '+r.code} disabled={!rowEditable||draftService?.laborOnly||execution} title={r.basis||''} value={r.material} onChange={e=>updateRow(r.code,'material',num(e))}/>{linked?<div className="mep-price-source" title="لن يتغير سعر الصنف في سلة الأسعار العامة"><span>{r.basketRateOverride?'سعر الدراسة · السلة: ': 'السلة: '}{reference===undefined?'—':money(reference)}</span>{r.basketRateOverride&&<button type="button" className="mep-manual-rate" disabled={!rowEditable||draftService?.laborOnly||reference===undefined} aria-label={'استعادة سعر السلة '+r.code} onClick={()=>editRow(r.code,v=>restoreStudyMaterialRate(v,basket))}>استعادة سعر السلة</button>}</div>:r.basketManual&&<span className="mep-price-source mep-manual-source" title="السعر خاص بالدراسة">سعر الدراسة</span>}</div></td><td className="mep-waste-cell"><WastePercentInput value={r.wastePercent} affectedCost={(c.waste||0)*allocated} disabled={!rowEditable||draftService?.laborOnly||execution} label={'نسبة الهدر '+r.code+(section?' '+section:'')} onChange={v=>updateRow(r.code,'wastePercent',v)}/></td><td><input type="number" min="0" step="any" aria-label={'سعر الأجور '+r.code} disabled={!rowEditable} value={r.labor} onChange={e=>updateRow(r.code,'labor',num(e))}/></td><PricingReferenceCell row={r} catalogMap={masterPriceMap} basket={basket} laborOnly={Boolean(draftService?.laborOnly)} disabled={!rowEditable} onChange={value=>updateRow(r.code,'referenceUnitPriceOverride',value)}/><td className="mep-num mep-study-unit-price" title="سعر الوحدة الحالي (مواد شاملة الهدر وأجور) داخل الدراسة">{studyUnitRate(r,Boolean(draftService?.laborOnly))===undefined?'—':money(studyUnitRate(r,Boolean(draftService?.laborOnly)))}</td><td className="mep-num mep-line-total"><div className="mep-cell-inline"><b>{money(c.total*allocated)}</b>{split&&<small className="mep-foundation-part">حصة القسم فقط</small>}</div></td><td className="mep-review-cell"><div className="mep-review-inline"><span className={'mep-tag '+(c.status==='غير مكتمل'?'red':c.status==='تمت المراجعة'?'green':c.status==='يحتاج مراجعة'?'gold':'gray')}>{c.status}</span><div className="mep-row-checks">{c.qty>0&&c.status!=='غير مكتمل'&&<label className="mep-check"><input type="checkbox" checked={r.reviewed} disabled={!rowEditable} onChange={e=>updateRow(r.code,'reviewed',e.target.checked)}/> مراجعة</label>}<label className="mep-check"><input type="checkbox" checked={Boolean(r.excluded)} disabled={!rowEditable} onChange={e=>editRow(r.code,v=>({...v,excluded:e.target.checked,reviewed:false}))}/> غير منطبق</label></div><button type="button" className="mep-save-inputs" aria-label={'حفظ مدخلات '+r.code} title="حفظ مدخلات الصنف وتعديلات المسودة الحالية دون اعتماد العرض" disabled={!rowEditable||(!revision&&!mayCreate)} onClick={()=>saveLine(r.code,section)}>{savingLine===r.code+'|'+(section||'base')?'جارٍ الحفظ…':'حفظ المدخلات'}</button></div></td><td><textarea className="mep-inline-note" aria-label={'ملاحظة '+r.code} rows={1} placeholder="اختياري" title={r.note||''} disabled={!rowEditable} value={r.note} onChange={e=>updateRow(r.code,'note',e.target.value)}/></td></tr>}</Fragment>})}{!filtered.length&&!groupedFoundation&&!finishingCandidates.length&&<tr><td colSpan={13}>{takeoffMode(s)==='manual'&&!s.items.length?'الحصر اليدوي فارغ — أضف صنفًا من سلة الأسعار أو أنشئ صنفًا يدويًا.':'لا توجد أصناف مطابقة للبحث أو التصفية.'}</td></tr>}</tbody></table></div>{visible.length<filtered.length&&<button type="button" className="mep-more" onClick={()=>setLimit(v=>v+80)}>عرض 80 بندًا إضافيًا ({filtered.length-visible.length} متبقي)</button>}<div className="mep-actions mep-takeoff-footer-actions" role="group" aria-label="إجراءات الحصر"><button type="button" onClick={showOriginalPricingItems}>عرض جميع البنود</button>{estimateBaseTrades(s).some(t=>t==='سباكة'||t==='كهرباء')&&<button type="button" disabled={!canCreate} onClick={recoverFoundationItems}>استعادة بنود التأسيس</button>}<button type="button" className="primary mep-save-pricing" disabled={!canEdit||(!revision&&!mayCreate)||!dirty} onClick={save}>{saving?'جارٍ الحفظ…':'حفظ التعديلات'}</button>{scopedBasket&&<button type="button" className="primary" onClick={browseEstimate} disabled={!canAddDraftItems}>+ إضافة من سلة البنود والأسعار</button>}<button type="button" onClick={addRow} disabled={!canCreate||!estimateBaseTrades(s).includes(estimateMode)}>+ إضافة بند جديد</button></div></div>
{estimateScenario.items.some(isExecutionRow)&&<details className="mep-fold mep-project-services mep-execution-extras"><summary>مقطوعية تنفيذ السباكة والكهرباء (اختياري)</summary><div className="mep-fold-body"><div className="mep-table-scroll mep-expense-table"><table><thead><tr>{['بند التنفيذ','الوحدة','الكمية','الأجور / وحدة','الإجمالي','الإجراء'].map(v=><th key={v}>{v}</th>)}</tr></thead><tbody>{estimateScenario.items.filter(isExecutionRow).map(r=>{const editable=canEdit&&(mayCreate||s.items.some(v=>v.code===r.code)),c=rowCost(r,itemMap);return <tr key={r.code}><td>{r.name}</td><td>{r.unit}</td><td><input type="number" min="0" step="any" aria-label={'كمية '+r.name} value={takeoffTotalQuantity(r.qty)} disabled={!editable} onChange={e=>qtyChange(r.code,num(e))}/></td><td><input type="number" min="0" step="any" aria-label={'أجور '+r.name} value={r.labor} disabled={!editable} onChange={e=>updateRow(r.code,'labor',num(e))}/></td><td>{money(c.total)}</td><td><div className="mep-register-actions"><label className="mep-check"><input type="checkbox" checked={Boolean(r.excluded)} disabled={!editable} onChange={e=>editRow(r.code,v=>({...v,excluded:e.target.checked,reviewed:false}))}/> استبعاد</label>{c.qty>0&&c.status!=='غير مكتمل'&&c.status!=='غير منطبق'&&<label className="mep-check"><input type="checkbox" checked={Boolean(r.reviewed)} disabled={!editable} onChange={e=>updateRow(r.code,'reviewed',e.target.checked)}/> مراجعة</label>}<button type="button" className="mep-save-inputs" disabled={!editable||(!revision&&!mayCreate)||!dirty} onClick={()=>saveLine(r.code)}>حفظ المدخلات</button></div></td></tr>;})}</tbody></table></div><small>استبعاد المقطوعية يعيد احتساب أجور الفنيين والمساعدين الأصلية دون تغيير الكميات والأسعار المسجلة.</small></div></details>}
<details className="mep-fold mep-project-services"><summary>مصروفات خدمات المشروع <b>{money(t.projectServices||0)} ر.س</b></summary><div className="mep-fold-body">
 <div className="mep-service-expense-header"><small>تكاليف الموقع المشتركة؛ أدخل الكمية والسعر فقط للمصروف المنطبق، وحدد الخاضع للضريبة.{riahMep?' تُحتسب في التكلفة الداخلية وهامش الربح، ولا تغير سعر نموذج رياح الثابت تلقائيًا.':''}</small><div className="mep-actions"><button type="button" disabled={!canCreate||projectExpenseRows(s).length>=50} onClick={addExpense}>+ إضافة مصروف</button><button type="button" className="primary" disabled={!canEdit||(!revision&&!mayCreate)||!dirty} onClick={save}>حفظ المدخلات</button></div></div>
 <div className="mep-table-scroll mep-expense-table"><table><thead><tr>{['بند الخدمة','الوحدة','الكمية','السعر / وحدة','خاضع للضريبة','الإجمالي','الإجراء'].map(v=><th key={v}>{v}</th>)}</tr></thead><tbody>{projectExpenseRows(s).map(r=><tr key={r.id}><td><input aria-label="اسم مصروف الخدمة" placeholder="اسم المصروف" maxLength={300} value={r.name} disabled={!canEdit} onChange={e=>updateExpense(r.id,'name',e.target.value)}/></td><td><input aria-label="وحدة مصروف الخدمة" maxLength={100} value={r.unit} disabled={!canEdit} onChange={e=>updateExpense(r.id,'unit',e.target.value)}/></td><td><input type="number" min="0" max="100000000" step="any" aria-label="كمية مصروف الخدمة" value={r.qty} disabled={!canEdit} onChange={e=>updateExpense(r.id,'qty',num(e))}/></td><td><input type="number" min="0" max="100000000" step="any" aria-label="سعر مصروف الخدمة" value={r.rate} disabled={!canEdit} onChange={e=>updateExpense(r.id,'rate',num(e))}/></td><td><input type="checkbox" aria-label="مصروف خاضع للضريبة" checked={r.taxable} disabled={!canEdit} onChange={e=>updateExpense(r.id,'taxable',e.target.checked)}/></td><td className="mep-num"><b>{money(projectExpenseCost(r))}</b></td><td><button type="button" className="mep-mini-delete mep-danger" disabled={!canDelete} onClick={()=>removeExpense(r.id)}>حذف</button></td></tr>)}</tbody></table></div>
 </div></details>
 <p className="mep-foot">بند تنفيذ السباكة أو الكهرباء المقطوعي: أدخل الكمية والسعر في عمود الأجور ليحل محل أجور الفني والمساعد اليومية لنفس التخصص. لا تحذف كميات أو أسعار العمالة الأصلية؛ أزل المقطوعية للعودة إلى الحسبة اليومية. المبالغ تقديرية حتى استكمال الكميات ومراجعة الأسعار. الأصناف المقترحة غير محتسبة حتى اعتماد الكمية؛ القطع المشمولة في سعر مجمع لا تحتسب منفردة منعًا للتكرار. عند توزيع صنف مشترك يخصم المتاح منه أولًا.</p>
{(!commercial||riahMep)&&!basketMode&&<section className="mep-cost-summary" aria-label="ملخص التكاليف"><div className="mep-kpis">{[['المبلغ المحسوب قبل الضريبة',t.pre],['ضريبة المواد والخدمات الخاضعة',t.vat],['الإجمالي شامل الضريبة',t.post],['التكلفة / م²',t.perMeter]].map(([label,value],i)=><div className={'mep-kpi '+(i===2?'mep-highlight':'')} key={label}><span>{label}</span><strong>{money(value)}</strong><small>ريال سعودي</small></div>)}</div>
<details className="mep-fold mep-breakdown-fold"><summary>تفصيل التكاليف حسب الأعمال والمواد والأجور</summary><div className="mep-fold-body"><div className="mep-breakdown">{[['إجمالي المواد شامل الهدر',t.material],['تكلفة الهدر (ضمن المواد)',t.waste||0],['أجور التنفيذ والعمالة',t.labor],['الإشراف الهندسي',t.engineer],['مصروفات خدمات المشروع',t.projectServices||0],...([['إجمالي السباكة',t.plumbing,'سباكة'],['إجمالي الكهرباء',t.electric,'كهرباء'],['إجمالي التكييف',t.hvac,'تكييف'],['إجمالي العظم',t.structure,'عظم'],['مواد وأدوات عامة',t.other,'أخرى']].filter(([,v,trade])=>v!==undefined&&estimateTabs.includes(trade)))].map(([l,v])=><div key={l}><span>{l}</span><b>{money(v)}</b></div>)}</div>
</div></details></section>}
<section className="mep-block mep-post-pricing-profit" aria-label="هامش الربح بعد التسعير">
 <div className="mep-profit-header"><h3>الإجماليات النهائية وهامش الربح</h3><small>{(basketCost||t).incomplete||(basketCost||t).review?'القيم تقديرية حتى اكتمال الحصر والمراجعة':'حسب التكلفة المحتسبة قبل الضريبة'}</small></div>
 <div className="mep-profit-grid"><label>هامش الربح من سعر البيع (%)<input type="number" min="0" max="99.99" step="0.01" value={s.profitMarginPercent??0} disabled={!canEdit} onChange={e=>updateScenario('profitMarginPercent',e.target.value===''?'':Math.min(99.99,Math.max(0,num(e))))}/></label>
 <div><span>تكلفة الهدر (ضمن المواد)</span><strong>{money((basketCost||t).waste||0)} ر.س</strong></div>
 <div><span>التكلفة شاملة الهدر قبل الضريبة</span><strong>{money(basketCost?profitPricing(s,basketCost.pre).cost:profitPricing(s,t.pre).cost)} ر.س</strong></div>
 <div><span>قيمة الربح المقترح</span><strong>{money(basketCost?profitPricing(s,basketCost.pre).profit:profitPricing(s,t.pre).profit)} ر.س</strong></div>
 <div className="mep-profit-selling"><span>سعر البيع المقترح قبل الضريبة</span><strong>{money(basketCost?profitPricing(s,basketCost.pre).selling:profitPricing(s,t.pre).selling)} ر.س</strong></div></div>
 <small>الهدر يضاف إلى تكلفة المواد فقط، وهامش الربح نسبة من سعر البيع المقترح قبل الضريبة. الحساب داخلي ولا يعيد اعتماد أو تغيير عروض الأسعار الصادرة.</small>
</section>
{(!commercial||riahMep)&&!basketMode&&<><details className="mep-fold mep-estimate-settings"><summary><span>بيانات المساحة ونطاق الأعمال</span><small>{templates[s.type].title}</small></summary><div className="mep-fold-body"><div className="mep-fields"><label>المساحة المبنية دون القبو (م²)<input type="number" min="0" step="1" disabled={!canEdit} value={s.area} onChange={e=>updateScenario('area',num(e))}/></label>{s.type===2&&<label>مساحة القبو (م²)<input type="number" min="0" step="1" disabled={!canEdit} value={s.basement} onChange={e=>updateScenario('basement',num(e))}/></label>}<label>عدد الحمامات<input type="number" min="0" step="1" disabled={!canEdit} value={s.baths} onChange={e=>updateScenario('baths',num(e))}/></label><label>عدد الغرف<input type="number" min="0" step="1" disabled={!canEdit} value={s.rooms} onChange={e=>updateScenario('rooms',num(e))}/></label><label>ضريبة المواد (%)<input type="number" min="0" max="100" step=".01" disabled={!canEdit} value={s.vat} onChange={e=>updateScenario('vat',e.target.value===''?'':Math.min(100,num(e)))}/></label><div className="mep-actions">{takeoffMode(s)==='template'&&!templates[s.type].manualQuantities&&<button type="button" disabled={!canEdit} onClick={()=>{if(confirm('إعادة تقدير كميات البنود الأصلية بنسبة المساحة والحمامات؟ ستستبدل الكميات اليدوية للبنود الأصلية، ولن تتغير الأسعار أو البنود المضافة.'))editScenario(x=>({...x,items:rescale(x,catalog)}));}}>إعادة تقدير الكميات</button>}</div></div><small>{templates[s.type].description}{takeoffMode(s)==='template'&&!templates[s.type].manualQuantities&&' التقدير النسبي بعد تعديل المساحة ليس حصرًا هندسيًا؛ يمكن تعديل أي كمية يدويًا.'}</small><div className="mep-scope"><label>نطاق الأعمال<textarea rows={2} value={s.scope} disabled={!canEdit} onChange={e=>updateScenario('scope',e.target.value)}/></label><label>الملاحظات والافتراضات<textarea rows={2} value={s.notes} disabled={!canEdit} onChange={e=>updateScenario('notes',e.target.value)}/></label></div>
</div></details></>}
<div className="mep-pricing-savebar" role="group" aria-label="حفظ تعديلات التسعير"><small role="status" className={error?'mep-error':''}>{error|| (saving?'جارٍ حفظ التعديلات…':dirty?'توجد تعديلات غير محفوظة':'التعديلات محفوظة')}</small>{(!commercial||riahMep||basketMode)&&<button type="button" className="mep-print-estimate" onClick={printEstimate} disabled={!mayPrint||!canBrowse} title="طباعة تسعيرة جميع التخصصات والإجماليات كمستند داخلي">طباعة التسعيرة الإجمالية</button>}{(!commercial||riahMep||basketMode)&&<button type="button" disabled={!mayExport} onClick={exportCurrentInternalPricing}>تصدير التسعير الداخلي</button>}<button type="button" className="primary mep-save-pricing" disabled={!canEdit||(!revision&&!mayCreate)||!dirty} onClick={save}>{saving?'جارٍ الحفظ…':'حفظ التعديلات'}</button></div></>}</>}</>}</>}</section>
}








