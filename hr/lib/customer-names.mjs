// Approved customer aliases. Exact names only; do not merge unrelated clients by similarity.
const clean=value=>String(value??'').normalize('NFKC').replace(/\s+/gu,' ').trim();
export const customerNameKey=value=>clean(value).replace(/[\u064b-\u065f\u0670\u0640]/gu,'').replace(/[أإآٱ]/gu,'ا').toLocaleLowerCase('ar');
const groups=[
 ['شركة مسكن ألين العقارية','شركة مسكن الين','شركة مسكن الين العقارية','مسكن الين العقارية','شركة مسكن سيل العقارية','مسكن سيل العقارية','شركة مسكن سيل'],
 ['شركة بيت الكيان للمقاولات','شركة بيت الكيان'],
 ['شركة رصافة للتطوير العقاري','شركة رصافة العقارية'],
 ['شركة إزدان للتطوير العقاري والاستثمار','شركة ازدان العقارية','شركة ازدان للتطوير العقاري والاستثمار'],
 ['شركة سنام للتطوير العقاري','شركة سنام العقارية','شركة سنام الربيع العقارية','سنام الربيع العقارية'],
 ['شركة أرجان العقارية المعمارية','شركة ارجان بلوم العقارية','أرجان بلوم العقارية'],
 ['السيد عبدالله العقيل','عبدالله العقيل'],
 ['السيد سعود ساري مطلق السهلي','سعود ساري مطلق السهلي'],
 ['السيد خالد السويلم','خالد السويلم'],
 ['السيد فيلا الدكتور ناصر الرشيد','فيلا الدكتور ناصر الرشيد'],
 ['السيده حنان الخضر','حنان الخضر','السيدة حنان الخضر'],
 ['السيد سلطان بن عبد العزيز سعيد القحطاني','سلطان بن عبد العزيز سعيد القحطاني'],
 ['السيد انس الرشيد','انس الرشيد'],
 ['السيد هيثم الفائز','هيثم الفائز'],
 ['السيد خالد احمد البريكان','خالد احمد البريكان'],
 ['السيدة هاجر عبدالعزيز العوجان','هاجر عبدالعزيز العوجان'],
];
const byKey=new Map(groups.flatMap(([canonical,...aliases])=>[canonical,...aliases].map(name=>[customerNameKey(name),canonical])));
export const canonicalCustomerName=value=>byKey.get(customerNameKey(value))||clean(value);
const identity=value=>customerNameKey(canonicalCustomerName(value));
export const sameCustomer=(a,b)=>Boolean(identity(a)&&identity(a)===identity(b));
export const referenceCustomerNames=[
 'شركة مسكن ألين العقارية','شركة اسس الرمز ( ذات الاعمار)','شركة سنام للتطوير العقاري','شركة عبر المقاولات','شركة رواحة للتطوير والاستثمار العقاري','السيد عبدالله العقيل','السيد سعود ساري مطلق السهلي','السيد خالد السويلم','شركة أبناء سليمان عبدالله القاسم للاستثمار التجاري والعقاري والزراعي','السيد فيلا الدكتور ناصر الرشيد','مؤسسة التوريدات المتكاملة','السيده حنان الخضر','السيد سلطان بن عبد العزيز سعيد القحطاني','السيد انس الرشيد','مؤسسة المتميز الحديثة للمقاولات','شركة شموخ السماء','مؤسسة السعودية الخضراء للمقاولات','هارون الرشيد','1047-نورا عبدالله صالح الطاسان','السيد هيثم الفائز','السيد خالد احمد البريكان','السيدة هاجر عبدالعزيز العوجان','شركة أرجان العقارية المعمارية','شركة رصافة للتطوير العقاري','شركة منزل المسكن العقارية','شركة عوائد العقارية'
];
// Only records already scoped by the caller are included; reference-only clients stay available.
export function customerOptions(values=[]){
 const result=new Map();
 for(const value of [...referenceCustomerNames,...values]){
  const name=canonicalCustomerName(value),key=identity(name);
  if(key&&!result.has(key))result.set(key,name);
 }
 return [...result.values()].sort((a,b)=>a.localeCompare(b,'ar'));
}
export function customerMatchesQuery(name,query){
 const needle=customerNameKey(query);if(!needle)return true;
 const canonical=canonicalCustomerName(name);
 const aliases=groups.find(g=>sameCustomer(g[0],canonical))||[canonical];
 return aliases.some(value=>customerNameKey(value).includes(needle));
}
// Normalize only the intended customer field in project and employee saves.
export function canonicalCustomerRecordSave(body){
 if(body?.action!=='save'||!body.data)return body;
 const key=body.module==='projects'?'main_customer':body.module==='employees'?'project_customer':'';
 if(!key||typeof body.data[key]!=='string')return body;
 const value=canonicalCustomerName(body.data[key]);
 return value===body.data[key]?body:{...body,data:{...body.data,[key]:value}};
}
export function canonicalFinancialCustomerSave(body){
 const normalize=row=>row&&typeof row.customer==='string'?{...row,customer:canonicalCustomerName(row.customer)}:row;
 if(['create_contract','update_contract'].includes(body?.action))return normalize(body);
 if(body?.action==='bulk_import_contracts'&&Array.isArray(body.contracts))return {...body,contracts:body.contracts.map(normalize)};
 if(body?.action==='save_import_review'&&body.draft)return {...body,draft:normalize(body.draft)};
 return body;
}
