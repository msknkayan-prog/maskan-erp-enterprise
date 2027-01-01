import {entitlementRounding} from './financial-entitlement-rounding.mjs';

// Preview only: the server recalculates the same amounts from authoritative data
// on review and referral. A preview never pays or changes a stored claim.
export function annualSettlementPreview(remaining,salary,fare){
 if([remaining,salary,fare].some(v=>v===null||v===undefined||typeof v==='boolean'||String(v).trim()===''))return null;
 const balance=Number(remaining),basis=Number(salary),travel=Number(fare);
 if(!Number.isFinite(balance)||balance<0||!Number.isFinite(basis)||basis<=0||basis>1e9||!Number.isFinite(travel)||travel<0||travel>1e9)return null;
 const days=Math.round(balance*100)/100;
 const wages=Math.round(days*basis/30*100)/100;
 if(!Number.isFinite(wages)||wages+travel>1e9)return null;
 return {days,salary:basis,wages,fare:travel,...entitlementRounding(wages+travel)};
}
