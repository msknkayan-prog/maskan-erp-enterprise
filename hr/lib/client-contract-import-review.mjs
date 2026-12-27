// Records from the source workbook are not active contracts or collectible balances.
export function scopeContains(scope,value) {
 if(scope==='*')return true;
 try {const xs=Array.isArray(scope)?scope:JSON.parse(scope||'[]');return Array.isArray(xs)&&xs.map(String).includes(String(value));} catch{return false;}
}
export function scopeImportedContract(user,row,managerPermitted=null) {
 if(!user||!row||user.is_active===false||!scopeContains(user.companies,row.company))return null;
 const ids=Array.isArray(row.project_record_ids)?row.project_record_ids.map(String):[];
 const visible=ids.filter(id=>scopeContains(user.projects,id)&&(user.role!=='project_manager'||(typeof managerPermitted==='function'&&managerPermitted({company:row.company,project_record_id:id,project_name:row.project_name}))));
 return visible.length?{...row,project_record_ids:visible}:null;
}
export function sourceRowKey(row) {return [row.source_file_id,row.source_version,row.source_row].join(':');}
export function groupImportedContracts(rows) {
 const groups=new Map(), aliases=new Map();
 for(const row of rows) {
  if(row.alias_of_row!=null){const key=sourceRowKey({...row,source_row:row.alias_of_row});const list=aliases.get(key)||[];list.push(row);aliases.set(key,list);continue;}
  const key=JSON.stringify([row.company,[...row.project_record_ids].sort()]);
  const group=groups.get(key)||{key,company:row.company,project_name:row.project_name,project_record_ids:row.project_record_ids,entries:[]};
  group.entries.push(row);groups.set(key,group);
 }
 return [...groups.values()].map(group=>({...group,entries:group.entries.map(row=>({...row,aliases:aliases.get(sourceRowKey(row))||[]}))}));
}
export const contractImportColumns=["اسم العميل","اسم المشروع المقترح للاستبدال","المشروع حسب المنصة","رقم العقد","الشركة المنفذة","القسم","حالة المشروع","مكان المشروع","مدير المشروع","مهندس الموقع","قيمة المشروع غير شامل الضريبة","اجمالي العقد شامل الضريبة 15%","المبلغ الواصل","المبلغ الإجمالي المتبقي للمشروع","نسبة الإنجاز","مبلغ نسبة الإنجاز المستحق","المتبقي علي العميل حسب نسبة الإنجاز","تاريخ الاغلاق","تاريخ بداية المشروع","تاريخ نهاية المشروع","عدد الوحدات","نوع الوحدة /فلا -شقة -أدوار-مكتب-مسطح","تكلفة الفلا الواحدة =التكلفة الفعلية للمشروع/عدد الوحدات","تكلفة المشروع الفعلية","خصم قيمة اعمال الصيانة 0.005% من تكلفة المشروع","صافي الأرباح","نسبة الأرباح =صافي الربح/اجمالي التكلفة","ملحق العقد","ارفاق العقد","القسم المقترح","نوع العقد","تاريخ توقيع العقد","نسبة ضريبة القيمة المضافة %","هاتف العميل","بريد العميل","الرقم الضريبي للعميل","وصف أعمال العقد","رقم مرجع العميل","نسبة حجز الضمان %","ملاحظات","قيمة ضريبة العقد","نسبة خصم الصيانة %","عدد مرفقات العقد","الرصيد الافتتاحي المحصل شامل الضريبة","تاريخ الرصيد الافتتاحي","الدفعات الجديدة المستلمة"];
