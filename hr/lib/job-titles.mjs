// One canonical title per spelling/word-form variant; distinct specialties,
// seniority, work shifts and managerial responsibilities remain separate.
export const standardJobTitles=['حارس','مهندس','مشرف','فني','عامل','محاسب','إداري','مدير مشروع','مدير','سائق','مندوب','أمين مستودع','سكرتير','مساح','كهربائي','سباك','نجار','حداد'];
export const jobTitleKey=value=>String(value||'').normalize('NFKC').trim().replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/\s*[-–—]\s*/g,' - ').replace(/\s+/g,' ').toLowerCase();
const groups=[
 ['حارس','حارس أمن','guard'],
 ['مهندس','engineer'],['عامل يومية','عمال يوميات','عامل يوميات'],['رسام ميكانيكي','رسام ميكانيك','رسام ميكانيكا'],['مدير السلامة','مدير سفتي','مدير سيفتي'],['مشرف','مراقب','supervisor'],['عامل','عامل نظافة','عامل النظافة','worker'],
 ['فني','technician'],['سائق','driver'],['محاسب','accountant'],
 ['حارس - بديل','حارس -بديل','حارس بديل'],
 ['حارس ليلي','حارس ليل'],['حارس نهاري','حارس نهار'],
 ['مشرف كهرباء','مشرف كهربائي','مشرف كهرباي'],
 ['مهندس كهربائي','مهندس كهرباء','مهندس كهرباي','مهندس كهربائى'],
 ['مهندس ميكانيكي','مهندس ميكانيكا','مهندس ميكانيك'],
 ['مهندس إنشائي','مهندس انشائي','مهنديس انشائي','مهنديس إنشائي'],
 ['أخصائي استشارات مالية'],['أخصائي تسويق'],['أخصائي مشتريات'],
 ['مسؤول مشتريات','مسئوول مشتريات','مسئول مشتريات','مسوول مشتريات'],
 ['مدير إدارة المشاريع'],['عامل تحميل وتنزيل - مشرف','عامل تحميل وتنزيل -مشرف'],
];
const aliases=new Map([...standardJobTitles.map(t=>[jobTitleKey(t),t]),...groups.flatMap(([canonical,...variants])=>[canonical,...variants].map(t=>[jobTitleKey(t),canonical]))]);
export function normalizedJobTitle(value){
 return aliases.get(jobTitleKey(value))||String(value||'').normalize('NFKC').trim().replace(/\s+/g,' ');
}
export function jobTitleChoices(records=[]){
 return [...new Set([...standardJobTitles,...records.filter(r=>r.module==='employees'&&!r.data?._deleted&&!r.data?._archived).map(r=>normalizedJobTitle(r.data?.job||r.data?.job_title)).filter(Boolean)])].sort((a,b)=>a.localeCompare(b,'ar'));
}
