import {canonicalCompany} from './modules.mjs';

export async function validatedProjectAllocation(db,raw,primary,company,projectMap=null){
 const items=raw==null?[{project_id:primary,percent:100}]:raw;
 if(!Array.isArray(items)||items.length<1||items.length>100)throw Error('حدد توزيع تكلفة الراتب على مشروع أو أكثر');
 let total=0;const seen=new Set(),result=[];
 for(const item of items){
  const id=String(item?.project_id||'').trim(),percent=Number(item?.percent);
  const bp=Math.round(percent*100);
  if(!id||seen.has(id)||!Number.isFinite(percent)||bp<=0||bp>10000||Math.abs(percent*100-bp)>1e-6)throw Error('يجب اختيار مشاريع مختلفة ونسب موجبة بدقة منزلتين عشريتين');
  seen.add(id);total+=bp;
  const project=projectMap?projectMap.get(id):await db.prepare("SELECT company,data FROM records WHERE id=? AND module='projects'").bind(id).first();
  if(!project)throw Error('أحد مشاريع توزيع التكلفة غير موجود');
  const d=JSON.parse(project.data||'{}');
  if(d._deleted||d._archived||!(canonicalCompany(project.company)===company||Array.isArray(d._shared_companies)&&d._shared_companies.some(c=>canonicalCompany(c)===company)))throw Error('جميع مشاريع توزيع التكلفة يجب أن تتبع شركة العمل');
  result.push({project_id:id,percent:bp/100});
 }
 if(total!==10000)throw Error('يجب أن يساوي مجموع نسب توزيع التكلفة 100%');
 return result;
}
