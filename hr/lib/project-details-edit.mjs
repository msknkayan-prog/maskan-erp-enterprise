// Descriptive project metadata only. Neither identity nor approval routing may be changed by this form.
export const projectDetailsFields=[
 ['name','اسم المشروع',true],
 ['main_customer','اسم العميل الرئيسي'],
 ['work_scope','نوع الأعمال'],
 ['contract_no','رقم / مرجع العقد المستقل'],
 ['executing_company','الشركة المنفذة'],
 ['department','قسم المشروع'],
 ['project_status','حالة المشروع'],
 ['project_manager_name','مدير المشروع (بيانات المشروع)'],
 ['site_engineer','مهندس الموقع'],
 ['city','المدينة'],
 ['address','عنوان / موقع المشروع']
].map(([key,label,required=false])=>({key,label,required}));
export function projectDetailsDraft(project){
 return Object.fromEntries(projectDetailsFields.map(({key})=>[key,String(project?.data?.[key]??'')]));
}
export function projectDetailsChanges(project,draft){
 const previous=projectDetailsDraft(project);
 const result={};
 for(const {key} of projectDetailsFields){
  const value=String(draft?.[key]??previous[key]).trim();
  if(value!==previous[key].trim())result[key]=value;
 }
 return result;
}
export function projectDetailsSavePayload(project,draft){
 if(!project?.id||project.module!=='projects'||project.status!=='draft'||project.data?._deleted||project.data?._archived)throw Error('المشروع غير متاح للتعديل');
 const changed=projectDetailsChanges(project,draft);
 if(!String(changed.name??project.data?.name??'').trim())throw Error('أكمل اسم المشروع');
 if(Object.values(changed).some(v=>v.length>4000))throw Error('البيانات المدخلة طويلة');
 return {action:'save',id:project.id,module:'projects',company:project.company,revision:project.revision,data:{...project.data,...changed}};
}
