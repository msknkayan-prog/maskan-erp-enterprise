import {validWastePercent} from './mep-waste.mjs';
// Quotes copy pricing references without altering the protected master price catalogue.
import {HVAC_QUOTE_KIND} from './concealed-hvac-quote.mjs';
import {RIAH_QUOTE_KIND} from './riah-structure-quote.mjs';
import {RIAH_MEP_KIND} from './riah-mep-quote.mjs';
export const MAX_QUOTE_LINES=650;
export const basketKindAccepts=(kind,r)=>kind===RIAH_QUOTE_KIND?false:kind===HVAC_QUOTE_KIND?r.trade==='تكييف':kind===RIAH_MEP_KIND?['سباكة','كهرباء'].includes(r.trade):['سباكة','كهرباء','تكييف','عظم','أخرى'].includes(r.trade);
const rate=v=>v===''||v==null||!Number.isFinite(Number(v))||Number(v)<0||Number(v)>1e8?'':Math.round(Number(v)*100)/100;
export function catalogueUnitPrice(r){
 const material=rate(r.material),labor=rate(r.labor);
 return {material,labor,price:material===''||labor===''?'':Math.round((material+labor)*100)/100};
}
export function catalogueQuoteRow(r){
 const {material:rounded,labor}=catalogueUnitPrice(r);const material=r.basketId!==undefined?r.material:rounded;
 return {code:r.code,sourceCode:r.code,sourceParent:r.componentOf||'',trade:r.trade,stage:r.stage,name:r.name,unit:r.unit,basis:r.basis||'',qty:['',0,0],material,labor,...(r.wastePercent!==undefined&&validWastePercent(r.wastePercent)?{wastePercent:r.wastePercent}:{}),...(r.basketId!==undefined?{basketId:r.basketId,basketUnits:r.basketUnits,basketTaxBasis:r.basketTaxBasis}:{}),...(r.basketManual?{basketManual:true}:{}),excluded:false,reviewed:false,note:''};
}
const key=r=>r.sourceCode||r.code;
const parent=r=>r.sourceParent||r.componentOf||'';
export function basketConflict(existing,r){
 const c=key(r),p=parent(r);
 return existing.some(v=>key(v)===c||r.basketId!==undefined&&v.basketId===r.basketId)?'duplicate':existing.some(v=>parent(v)===c||p&&key(v)===p)?'overlap':'';
}
// A selected component is an independent line. Never charge a lump-sum parent and its components together.
export function addBasketRows(rows,candidates,kind){
 const next=[...rows],added=[],skipped=[];
 for(const r of candidates){
  const reason=!basketKindAccepts(kind,r)?'unsupported':basketConflict(next,r)|| (next.length>=MAX_QUOTE_LINES?'limit':'');
  if(reason){skipped.push({code:r.code,reason});continue;}
  const copy=catalogueQuoteRow(r);next.push(copy);added.push(r.code);
 }
 return {rows:next,added,skipped};
}
export function hvacBasketGroup(r){
 const d=String(r.name||'')+' '+String(r.stage||'');
 if(/كاسيت|كاسيت/i.test(d))return 2;
 if(/جداري|هاي.?وول|high.?wall/i.test(d))return 3;
 if(/دكت|مجاري الهواء|قنوات الهواء|دكتات|جريل|جريلات|قرل/i.test(d))return 1;
 if(/مكيف|مكيّف|وحدة داخلية|وحدة خارجية|أجهزة التكييف/.test(d)&&/مخفي|كونسيلد|concealed/i.test(d))return 0;
 return 4;
}
export function addHvacBasketRows(rows,candidates){
 const next=[...rows],added=[],skipped=[];
 for(const r of candidates){
  const reason=!basketKindAccepts(HVAC_QUOTE_KIND,r)?'unsupported':basketConflict(next,r)||(next.length>=80?'limit':'');
  if(reason){skipped.push({code:r.code,reason});continue;}
  const {price}=catalogueUnitPrice(r);
  next.push({group:hvacBasketGroup(r),sourceCode:r.code,sourceParent:r.componentOf||'',description:r.name,unit:r.unit,quantity:'',unitPrice:price});
  added.push(r.code);
 }
 return {rows:next,added,skipped};
}
export function basketSelectionOK(rows){
 if(!Array.isArray(rows)||rows.length>MAX_QUOTE_LINES)return false;
 const codes=new Set();
 for(const r of rows){
  if(!r||typeof r.code!=='string'||!r.code||r.code.length>160||codes.has(r.code)||!basketKindAccepts(undefined,r)||typeof r.sourceCode!=='string'||r.sourceCode!==r.code||typeof r.sourceParent!=='string'||r.sourceParent===r.code||typeof r.name!=='string'||(r.description!==undefined&&(typeof r.description!=='string'||r.description.length>500))||(r.basketRateOverride!==undefined&&typeof r.basketRateOverride!=='boolean')||typeof r.unit!=='string'||!Array.isArray(r.qty)||r.qty.length!==3||r.componentOf||r.detailMode||!validWastePercent(r.wastePercent)||![...r.qty,r.material,r.labor].every(v=>v===''||typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1e8))return false;
  codes.add(r.code);
 }
 return rows.every(r=>!r.sourceParent||!codes.has(r.sourceParent));
}

