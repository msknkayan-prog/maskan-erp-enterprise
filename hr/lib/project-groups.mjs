// A verified group is a presentation and naming identity, never a financial ID.
// Ungrouped projects (including homonyms with different customers) remain distinct.
export function groupedProjectOptions(projects){
 const groups=new Map();
 for(const p of projects){
  const group=String(p.data?._project_group_id||'').trim();
  const key=group?'group:'+group:'record:'+p.id;
  const name=String(p.data?.name||'مشروع بدون اسم').trim();
  const item=groups.get(key)||{key,name,projects:[]};
  item.projects.push(p);groups.set(key,item);
 }
 return [...groups.values()].sort((a,b)=>a.name.localeCompare(b.name,'ar')||a.key.localeCompare(b.key));
}
