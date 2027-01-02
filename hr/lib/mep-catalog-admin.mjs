// Central overrides preserve the protected imported source and issued quote snapshots.
export const sourceCodeFor=id=>'SRC-'+String(id).padStart(3,'0');
export const catalogOverrideFields='code,revision,edited,deleted,name,unit,basis,material,labor,catalog_trade,catalog_stage';
export const manualCatalogCode=code=>typeof code==='string'&&/^CAT-[A-F0-9]{12}$/.test(code);
export const catalogTrades=['سباكة','كهرباء','تكييف','عظم','أخرى'];
export const catalogStages=['تأسيس','تشطيب','توريد','تركيب','عمالة','اختبار','إشراف هندسي'];
export const newCatalogCode=()=> 'CAT-'+globalThis.crypto.randomUUID().replaceAll('-','').slice(0,12).toUpperCase();
export function validateCatalogEdit(input){
 if(!input||typeof input.code!=='string'||!input.code.trim()||input.code.length>160||!Number.isInteger(input.revision)||input.revision<0||!['create','edit','delete','unit'].includes(input.action))return null;
 if(input.action==='delete')return {deleted:true};
 // Unit-only edits deliberately leave the original price, tax basis and name untouched.
 if(input.action==='unit')return typeof input.unit==='string'&&input.unit.trim()&&input.unit.trim().length<=100?{unit:input.unit.trim()}:null;
 if(input.action==='create'&&(!manualCatalogCode(input.code)||input.revision!==0))return null;
 const custom=manualCatalogCode(input.code);
 if(custom&&(!catalogTrades.includes(input.trade)||!catalogStages.includes(input.stage)))return null;
 const {name,unit,basis,material,labor}=input;
 if(typeof name!=='string'||!name.trim()||name.trim().length>500||typeof unit!=='string'||!unit.trim()||unit.trim().length>100||typeof basis!=='string'||basis.length>2000)return null;
 const rate=v=>v===''||typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1e8;
 if(!rate(material)||!rate(labor)||input.code.startsWith('SRC-')&&material==='')return null;
 return {edited:true,deleted:false,name:name.trim(),unit:unit.trim(),basis:basis.trim(),material:material===''?null:material,labor:labor===''?null:labor,...(custom?{catalog_trade:input.trade,catalog_stage:input.stage}:{})};
}
export function applySourceOverrides(basket,overrides=[]){
 const map=new Map(overrides.map(x=>[x.code,x]));
 return basket.map(b=>{const o=map.get(sourceCodeFor(b.id));if(!o)return b;
  const original=Number(b.auto_units)>1?'ماسورة '+b.auto_units+' م':b.unit_check?'وحدة شراء (تحقق)':'عدد';
  return {...b,catalogOverride:o,...(o.edited?{name:o.name,price:Number(o.material),tax_basis:'قبل الضريبة'}:{}),...(o.unit?{unit_hint:o.unit,unit_check:b.unit_check||o.unit!==original}:{})};
 });
}
export function applyCatalogOverrides(rows,overrides=[]){
 const map=new Map(overrides.map(x=>[x.code,x]));
 const existing=new Set(rows.map(r=>r.code));
 const effective=rows.flatMap(row=>{
  const o=map.get(row.code);if(o?.deleted)return [];
  if(!o?.edited)return [{...row,...(o?.unit?{unit:o.unit,reviewed:false}:{}),catalogRevision:o?.revision||0}];
  // Source links in newly selected items use the effective source price; base catalogue manual edits are independent.
  if(row.code.startsWith('SRC-'))return [{...row,catalogRevision:o.revision,catalogSpec:o.basis,name:o.name,unit:o.unit,labor:o.labor??''}];
  const {basketId,basketUnits,basketTaxBasis,...unlinked}=row;
  return [{...unlinked,catalogRevision:o.revision,catalogSpec:o.basis,basketManual:true,name:o.name,unit:o.unit,basis:o.basis,material:o.material??'',labor:o.labor??''}];
 });
 // Director-created master items stay separate from the protected imported template and are explicitly selected into studies.
 const custom=overrides.filter(o=>manualCatalogCode(o.code)&&o.edited&&!o.deleted&&!existing.has(o.code)&&catalogTrades.includes(o.catalog_trade)&&catalogStages.includes(o.catalog_stage))
  .map(o=>({code:o.code,trade:o.catalog_trade,stage:o.catalog_stage,name:o.name,unit:o.unit,basis:o.basis||'',catalogSpec:o.basis||'',material:o.material==null?'':Number(o.material),labor:o.labor==null?'':Number(o.labor),basketManual:true,catalogRevision:o.revision,qty:[['','',''],['',0,0],['','',0]]}));
 return [...effective,...custom];
}
export async function fetchCatalogOverrides(headers){
 const url=new URL(process.env.SUPABASE_URL+'/rest/v1/maskan_mep_catalog_overrides');url.searchParams.set('select',catalogOverrideFields);url.searchParams.set('limit','1000');
 const r=await fetch(url,{headers,cache:'no-store'});if(!r.ok)throw Error('تعذر تحميل تعديلات دليل الأسعار');const data=await r.json();if(!Array.isArray(data))throw Error('تعديلات الدليل غير صالحة');return data;
}
