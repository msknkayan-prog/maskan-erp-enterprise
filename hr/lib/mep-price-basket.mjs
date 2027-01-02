import {validWastePercent,materialRateWithWaste} from './mep-waste.mjs';
import {applySourceOverrides,applyCatalogOverrides,fetchCatalogOverrides,sourceCodeFor} from './mep-catalog-admin.mjs';
import {isFoundationRow,foundationShares} from './mep-foundation-sections.mjs';
// Prices are read from the protected database, never embedded in the public repository.
const validUnits=n=>typeof n==='number'&&Number.isFinite(n)&&n>=.0001&&n<=1000000;
const priceOf=r=>Number(r.price);
export function basketRate(item,units=1){
 if(!item||!validUnits(units)||!Number.isFinite(priceOf(item))||priceOf(item)<0)throw Error('سعر أو وحدة شراء غير صالحة');
 const raw=priceOf(item)/(item.tax_basis==='شامل الضريبة'?1.15:1)/units;
 return Math.round((raw+Number.EPSILON)*10000)/10000;
}
export const basketBasis=(item,units)=>'سلة الأسعار #'+item.id+' — '+item.name+' | '+units+' وحدة حصر/سعر مصدر | الضريبة: '+item.tax_basis+(item.unit_check?' | '+item.unit_hint:'')+(item.suggest_code&&!item.auto_code?' | ربط مقترح: '+item.suggest_code:'')+(item.conflict?' | سعر متكرر يحتاج مراجعة':'')+(item.catalogOverride?.edited?' | تعديل الدليل: '+item.catalogOverride.unit+(item.catalogOverride.basis?' | '+item.catalogOverride.basis:''):'');
export function linkBasketRow(row,item,units=1){
 if(row.trade!==item.trade)throw Error('الصنف لا ينتمي لنفس التخصص');
 const {basketRateOverride,...rest}=row;
 return {...rest,basketId:item.id,basketUnits:units,basketTaxBasis:item.tax_basis,material:basketRate(item,units),basis:basketBasis(item,units),reviewed:false};
}
export function unlinkBasketRow(row){
 const {basketId,basketUnits,basketTaxBasis,basketRateOverride,...rest}=row;
 return {...rest,basketManual:true,basis:'سعر يدوي — تم فصله عن السلة',reviewed:false};
}
// A negotiated material rate belongs to this study/quote only; keep the master reference intact.
const validStudyRate=v=>v===''||typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1e8;
export const validStudyReferenceOverride=v=>v===undefined||validStudyRate(v);
export function setStudyMaterialRate(row,value){
 if(!validStudyRate(value))return row;
 return {...row,material:value,...(row.basketId!==undefined?{basketRateOverride:true}:{basketManual:true}),reviewed:false};
}
// Edit study-specific descriptions and rates without editing the protected master basket.
export function applyStudyPricingEdits(row,edits={},laborOnly=false){
 let next={...row};
 for(const [key,max] of [['name',500],['description',500],['unit',100],['note',500]]){
  if(typeof edits[key]==='string')next[key]=edits[key].slice(0,max);
 }
 // Renaming a piece must not reclassify its saved installation section.
 if(next.name!==row.name&&isFoundationRow(row))next.foundationShares=foundationShares(row);
 if(validStudyRate(edits.labor))next.labor=edits.labor;
 if(!laborOnly&&Object.hasOwn(edits,'wastePercent')&&validWastePercent(edits.wastePercent))next.wastePercent=edits.wastePercent;
 // A comparison price is a local study override, independent of cost and the protected catalogue.
 if(Object.hasOwn(edits,'referenceUnitPriceOverride')&&validStudyReferenceOverride(edits.referenceUnitPriceOverride)){
  if(edits.referenceUnitPriceOverride===undefined)delete next.referenceUnitPriceOverride;
  else next.referenceUnitPriceOverride=edits.referenceUnitPriceOverride;
 }
 // A unit change requires a newly reviewed study rate and must not cause automatic price conversion.
 if(!laborOnly&&validStudyRate(edits.material)&&edits.material!==row.material)next=setStudyMaterialRate(next,edits.material);
 else if(!laborOnly&&next.unit!==row.unit&&next.basketId!==undefined&&validStudyRate(next.material))next=setStudyMaterialRate(next,next.material);
 if(laborOnly){next.material=0;if(next.wastePercent!==undefined)next.wastePercent=0;}
 if(Object.keys(edits).length)next.reviewed=false;
 return next;
}
export function studyReferenceRate(row,basket){
 const b=basket.find(v=>v.id===row.basketId);
 return b&&validUnits(row.basketUnits)&&b.trade===row.trade?basketRate(b,row.basketUnits):undefined;
}
// Compare study rates with the independent, current catalogue rather than the edited row.
export const pricingUnitKey=value=>String(value??'').normalize('NFKC').trim().replace(/\s+/g,' ');
export const standardPricingUnits=['عدد','قطعة','م.ط','متر طولي','م²','م³','ماسورة 6 م','ماسورة 3 م','لفة','رول','كرتون','علبة','طقم','مجموعة','كجم','طن','لتر','نقطة','يوم-فرد','مقطوعية','وحدة شراء (تحقق)'];
export function pricingUnitOptions(values=[]){
 return [...new Set([...standardPricingUnits,...values].map(pricingUnitKey).filter(x=>x&&x.length<=100))].sort((a,b)=>a.localeCompare(b,'ar'));
}
// Match only the exact reference item shown in the basket. A purchasing-unit link
// may point to a different unit (e.g. 6m purchase vs metre takeoff): never relabel it.
export function catalogUnitEdit(row,unit,catalog){
 const next=pricingUnitKey(unit),master=catalog.find(v=>v.code===(row.sourceCode||row.code)&&v.trade===row.trade);
 return next&&next.length<=100&&master&&pricingUnitKey(master.unit)!==next?{action:'unit',code:master.code,revision:master.catalogRevision||0,unit:next}:null;
}
const referenceAmount=value=>value===undefined||value===null||String(value).trim()===''||!Number.isFinite(Number(value))||Number(value)<0?undefined:Number(value);
export function studyUnitRate(row,laborOnly=false){
 const material=laborOnly?0:referenceAmount(row?.material),labor=referenceAmount(row?.labor);
 return material===undefined||labor===undefined?undefined:materialRateWithWaste(material,laborOnly?0:row?.wastePercent)+labor;
}
export function studyUnitPriceReference(row,catalog,basket=[],laborOnly=false){
 if(row.referenceUnitPriceOverride!==undefined&&validStudyReferenceOverride(row.referenceUnitPriceOverride))return {kind:'manual',value:referenceAmount(row.referenceUnitPriceOverride)};
 const master=catalog instanceof Map?(catalog.get(row.sourceCode||row.code)||catalog.get(row.code)):catalog.find(v=>v.code===(row.sourceCode||row.code))||catalog.find(v=>v.code===row.code);
 // Do not imply comparability after a unit change.
 if(master&&pricingUnitKey(master.unit)!==pricingUnitKey(row.unit))return {kind:'different-unit'};
 const material=laborOnly?0:row.basketId!==undefined?studyReferenceRate(row,basket):referenceAmount(master?.material);
 const labor=referenceAmount(master?.labor);
 if(material!==undefined&&labor!==undefined)return {kind:'full',value:material+labor};
 if(!laborOnly&&material!==undefined)return {kind:'material',value:material};
 if(laborOnly&&labor!==undefined)return {kind:'full',value:labor};
 return {kind:'none'};
}
export function restoreStudyMaterialRate(row,basket){
 const b=basket.find(v=>v.id===row.basketId);
 return b&&validUnits(row.basketUnits)&&b.trade===row.trade?linkBasketRow(row,b,row.basketUnits):row;
}
export function catalogWithBasket(catalog,basket){
 const map=new Map(basket.filter(b=>!b.catalogOverride?.deleted&&!b.superseded_by&&b.auto_code&&!b.conflict&&!b.unit_check).map(b=>[b.auto_code,b]));
 return catalog.map(row=>{const b=map.get(row.code);const units=Number(b?.auto_units??1);return b&&((row.unit==='عدد'&&units===1)||(row.unit==='م.ط'&&units>1))?linkBasketRow(row,b,units):row;});
}
export function sourceBasketCatalog(basket,catalog,overrides=[]){
 const byCode=new Map(catalog.map(r=>[r.code,r]));
 const source=basket.filter(b=>!b.catalogOverride?.deleted&&!b.superseded_by).map(b=>{const match=byCode.get(b.auto_code||b.suggest_code);return linkBasketRow({code:sourceCodeFor(b.id),trade:b.trade,stage:b.stage,name:b.name,unit:b.catalogOverride?.unit|| (Number(b.auto_units)>1?'ماسورة '+b.auto_units+' م':b.unit_check?'وحدة شراء (تحقق)':'عدد'),material:'',labor:b.catalogOverride?.edited?(b.catalogOverride.labor??''):0,...(match?.componentOf?{componentOf:match.componentOf}:{}),...(match?.name?{foundationMatchName:match.name}:{}),qty:[['','',''],['',0,0],['','',0]]},b,1);});
 return applyCatalogOverrides([...source,...catalog],overrides);
}
export function reconcileBasket(doc,basket,catalog,rawCatalog=[]){
 const byId=new Map(basket.map(b=>[b.id,b])),defaults=new Map(catalog.filter(r=>r.basketId).map(r=>[r.code,r])),prior=new Map(rawCatalog.map(r=>[r.code,r]));let changed=false;
 const syncRow=r=>{
  if(r.basketId!==undefined){const b=byId.get(r.basketId);if(!b||!validUnits(r.basketUnits)||r.trade!==b.trade)return r;
   const ref=linkBasketRow(r,b,r.basketUnits);
   const linked=r.basketRateOverride===true?{...ref,material:r.material,basketRateOverride:true}:ref;
   if(r.material===linked.material&&r.basis===linked.basis&&r.basketTaxBasis===linked.basketTaxBasis)return r;
   changed=true;return linked;
  }
  const base=defaults.get(r.code);
  if(base&&!r.basketManual&&(r.material===''||r.material==null||prior.has(r.code)&&r.material===prior.get(r.code).material)&&r.unit===base.unit&&r.name===base.name){changed=true;return linkBasketRow(r,byId.get(base.basketId),base.basketUnits);}
  return r;
 };
 const projects=doc.projects.map(p=>({...p,scenarios:p.scenarios.map(s=>({...s,items:s.items.map(syncRow),...(Array.isArray(s.quoteItems)?{quoteItems:s.quoteItems.map(syncRow)}:{})}))}));
 return {doc:changed?{...doc,projects}:doc,changed};
}
export function validBasketLinks(doc,basket){
 const byId=new Map(basket.map(b=>[b.id,b]));
 return doc.projects.every(p=>p.scenarios.every(s=>[...s.items,...(s.quoteItems||[])].every(r=>{
  if(r.basketId===undefined)return r.basketUnits===undefined&&r.basketTaxBasis===undefined&&r.basketRateOverride!==true;
  const b=byId.get(r.basketId);
  if(!b||!validUnits(r.basketUnits)||r.trade!==b.trade)return false;
  return (r.basketRateOverride===undefined||typeof r.basketRateOverride==='boolean')&&(r.basketRateOverride===true?validStudyRate(r.material):r.material===basketRate(b,r.basketUnits))&&r.basketTaxBasis===b.tax_basis&&r.basis===basketBasis(b,r.basketUnits);
 })));
}
export async function fetchPriceBasket(headers,overrides){
 const url=new URL(process.env.SUPABASE_URL+'/rest/v1/maskan_mep_price_basket');
 url.searchParams.set('select','id,name,price,trade,stage,unit_hint,unit_check,conflict,auto_code,suggest_code,tax_basis,auto_units,superseded_by');
 url.searchParams.set('order','id.asc');url.searchParams.set('limit','1000');
 const r=await fetch(url,{headers,cache:'no-store'});if(!r.ok)throw Error('تعذر تحميل سلة الأسعار المحمية');
 const b=await r.json();if(!Array.isArray(b)||!b.length)throw Error('سلة الأسعار غير متاحة');
 return applySourceOverrides(b,overrides??await fetchCatalogOverrides(headers));
}


