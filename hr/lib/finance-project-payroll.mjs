import {financeCompanyMatches,financePayrollCompany} from './finance-disbursement.mjs';
import {channelAmount,financeChannelProof} from './finance-payment-channels.mjs';
import {projectAllocationParts,validProjectAllocation,apportionCost} from './project-cost-register.mjs';
import {companyDisplayName} from './modules.mjs';

const UNASSIGNED='__finance_unassigned_project__';
const numeric=x=>x!==null&&x!==undefined&&x!==''&&Number.isFinite(Number(x));
const projectName=p=>String(p?.data?.name||p?.data?.reference||p?.code||'').trim();
// Existing project register stores city/region in address; prefer a dedicated city when supplied.
const projectCity=p=>[p?.data?.city,p?.data?.project_city,p?.data?.address].map(v=>String(v||'').trim()).find(Boolean)||'غير محددة';
const searchText=x=>String(x||'').normalize('NFKD').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').toLocaleLowerCase('ar').trim();
export function financeProjectMatches(project,query,city=''){
 const source=searchText([project.name,project.code,project.company,project.city].join(' '));
 return (!city||searchText(project.city)===searchText(city))&&searchText(query).split(/\s+/).filter(Boolean).every(term=>source.includes(term));
}
export function financeProjectCities(register){
 const cities=new Map();
 for(const group of register){const city=group.city||'غير محددة',key=searchText(city);if(!cities.has(key))cities.set(key,city);}
 return [...cities.values()].sort((a,b)=>a==='غير محددة'?b==='غير محددة'?0:1:b==='غير محددة'?-1:a.localeCompare(b,'ar'));
}
// The same payroll may have shares in several selected projects. Sum only those
// shares once, preserving the original cents and independently documented channels.
export function financeSelectedProjectPayroll(register,selectedIds){
 const selected=new Set(selectedIds),seenProjects=new Set(),payrollIds=new Set(),groups=[],items=[];
 let bank=0,cash=0,bankPaid=0,cashPaid=0;
 const invalidIds=new Set();
 for(const group of register){
  if(!selected.has(group.id)||seenProjects.has(group.id))continue;
  seenProjects.add(group.id);groups.push(group);
  bank+=group.bank;cash+=group.cash;bankPaid+=group.bankPaid;cashPaid+=group.cashPaid;
  for(const item of group.items){
   payrollIds.add(item.id);
   if(item.bank===null||item.cash===null)invalidIds.add(item.id);
   items.push({...item,projectId:group.id,projectName:group.name,projectCode:group.code,projectCity:group.city});
  }
 }
 return {groups,items,bank,cash,bankPaid,cashPaid,payrollCount:payrollIds.size,invalid:invalidIds.size};
}

// Read-only report: only rows already visible in the Finance workspace.
// Use the saved month allocation, not the employee's current project.
// For multiple centers allocate EACH payment channel independently to cents.
export function financeProjectPayrollRegister({rows=[],paidRows=[],historyRows=[],projects=[],month,company='',identity,companyFor=financePayrollCompany}){
 const byId=new Map(),groups=new Map(),directory=new Map(projects.filter(p=>p?.module==='projects'&&p.id&&!p.data?._deleted&&!p.data?._archived).map(p=>[p.id,p]));
 for(const row of [...rows,...paidRows,...historyRows]){
  const d=row?.data||{};
  if(!row?.id||d.excluded||d._deleted||d._archived||d.month!==month||!financeCompanyMatches(row,company,companyFor))continue;
  const existing=byId.get(row.id);if(!existing||Number(row.revision||0)>=Number(existing.revision||0))byId.set(row.id,row);
 }
 for(const row of byId.values()){
  const d=row.data,parts=projectAllocationParts(d),validAllocation=validProjectAllocation(parts);
  const split=validAllocation?parts:[{project_id:d.cost_project_id||d.project_id||UNASSIGNED,percent:100}];
  const bank=channelAmount(row,'bank'),cash=channelAmount(row,'cash');
  const valid=Number.isSafeInteger(bank)&&Number.isSafeInteger(cash)&&numeric(d.net)&&bank+cash===Math.round(Number(d.net)*100);
  const bankParts=valid?apportionCost(bank/100,split).map(v=>Math.round(v*100)):[],cashParts=valid?apportionCost(cash/100,split).map(v=>Math.round(v*100)):[];
  const full=row.status==='paid'||Boolean(d.paid_at);
  const bankPaid=Boolean(financeChannelProof(row,'bank'))||full,cashPaid=Boolean(financeChannelProof(row,'cash'))||full;
  const person=identity(row);
  split.forEach((part,index)=>{
   const id=part.project_id||UNASSIGNED,p=directory.get(id);
   if(!groups.has(id)){
    const name=projectName(p)||(id===UNASSIGNED?'غير محدد في المسير':((id===(d.cost_project_id||d.project_id)&&d.cost_project_name)||'مشروع غير مرتبط بالسجل — '+id));
    groups.set(id,{id,name,code:String(p?.data?.code||p?.code||''),company:p?companyDisplayName(p.company):'',city:projectCity(p),items:[],bank:0,cash:0,bankPaid:0,cashPaid:0,invalid:0});
   }
   const g=groups.get(id),b=valid?bankParts[index]:null,c=valid?cashParts[index]:null;
   const item={id:row.id,name:person.name,number:person.number,company:companyFor(row),percent:Number(part.percent),bank:b,cash:c,bankPaid:valid&&bankPaid?b:0,cashPaid:valid&&cashPaid?c:0,bankStatus:!valid?'غير متطابق':b===0?'لا يوجد':bankPaid?'مصروف':'غير مصروف',cashStatus:!valid?'غير متطابق':c===0?'لا يوجد':cashPaid?'مصروف':'غير مصروف',allocationReview:!validAllocation};
   g.items.push(item);if(valid){g.bank+=b;g.cash+=c;g.bankPaid+=item.bankPaid;g.cashPaid+=item.cashPaid;}else g.invalid++;
  });
 }
 return [...groups.values()].map(g=>({...g,items:g.items.sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'ar'))})).sort((a,b)=>a.name.localeCompare(b.name,'ar'));
}
