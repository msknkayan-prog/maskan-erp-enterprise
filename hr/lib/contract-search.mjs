// Search only the already-authorized contract rows; normalization never changes stored data.
export function normalizeContractSearch(value){
 return String(value??'').normalize('NFKC').toLowerCase()
  .replace(/[\u0660-\u0669]/g,d=>String(d.charCodeAt(0)-0x660))
  .replace(/[\u06f0-\u06f9]/g,d=>String(d.charCodeAt(0)-0x6f0))
  .replace(/[\p{M}\u0640\u200b-\u200f\u202a-\u202e\u2066-\u2069]/gu,'')
  .replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه')
  .replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/\s+/g,' ');
}
export function contractSearchTerms(query){
 const raw=String(query??'').trim();
 const normalized=normalizeContractSearch(raw);
 return {terms:normalized?normalized.split(' '):[],active:!!raw};
}
export function contractSearchMatch(search,values){
 if(!search.active)return true;
 if(!search.terms.length)return false;
 const fields=values.map(normalizeContractSearch).filter(Boolean);
 const blob=fields.join(' ');
 // Permit matching codes copied with or without a hyphen/spacing, while retaining word search.
 return search.terms.every(term=>blob.includes(term)||(/[a-z]/.test(term)&&/\d/.test(term)&&fields.some(field=>field.replace(/ /g,'').includes(term))));
}
const importedValues=row=>[row.project_name,row.company,row.customer,row.source_contract_no,
 ...Object.values(row.source_values||{}),...Object.values(row.review_data||{}),...(row.import_documents||[]).map(d=>d.name)];
// Test every entry independently (including its own aliases); never select unrelated sibling contracts.
export function filterImportedContractGroups(groups,{query='',matchState=()=>true,managerFilter='',managerOf=()=>'',reasonFilter=''}={}){
 const search=contractSearchTerms(query);
 return groups.map(group=>{
  const shared=[group.name,group.project_name,group.company,...(group.codes||[])];
  const entries=group.entries.filter(row=>{
   if(!matchState(row)||managerFilter&&managerOf(row)!==managerFilter)return false;
   const related=[row,...(row.aliases||[]),...(row._sources||[]).flatMap(source=>[source,...(source.aliases||[])])];
   if(reasonFilter&&!related.some(r=>(r.review_reasons||[]).some(reason=>String(reason).includes(reasonFilter))))return false;
   return contractSearchMatch(search,[...shared,...related.flatMap(importedValues)]);
  });
  return {...group,entries};
 }).filter(group=>group.entries.length);
}
export function ledgerContractMatches(search,contract,project){
 return contractSearchMatch(search,[contract.customer,contract.project_name,contract.contract_no,
  contract.company,contract.project_manager,contract.site_location,contract.unit_type,contract.contract_type,
  contract.proposed_project_name,contract.department,contract.proposed_department,contract.site_engineer,
  contract.client_reference,project?.data?.name,project?.code,project?.data?.code]);
}
