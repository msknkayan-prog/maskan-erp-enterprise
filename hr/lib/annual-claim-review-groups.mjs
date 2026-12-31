// Group the visible annual-review rows only; never create or mutate financial records.
export function groupAnnualClaimReviews(rows=[],search='',companyName=e=>e.company){
 const query=String(search||'').trim().toLowerCase(),groups=new Map();
 for(const row of rows){
  const employee=row?.employee;if(!employee?.id)continue;
  const label=companyName(employee),code=employee.data?.code||employee.code||'';
  if(query&&![employee.data?.name,code,employee.code,row.from,row.year,label].join(' ').toLowerCase().includes(query))continue;
  const key=JSON.stringify([employee.company,employee.id]);let group=groups.get(key);
  if(!group){group={key,employee,companyName:label,code,years:[],remaining:0,taken:0,tickets:0,inFinance:0};groups.set(key,group);}
  group.years.push(row);
  group.remaining=Math.round((group.remaining+(Number(row.remaining)||0))*100)/100;
  group.taken+=Number(row.taken)||0;
  group.tickets+=Number(Boolean(row.ticketAvailable));
  group.inFinance+=(row.inFinance||[]).length;
 }
 return [...groups.values()];
}
