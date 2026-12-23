// Whole-riyal disbursement rule. Calculate the underlying entitlement to halalas
// first, then round the final payment once; never round debt or source components.
export function entitlementRounding(rawNet){
 const value=Number(rawNet);
 const rawCents=Math.round(value*100);
 if(rawNet===null||rawNet===undefined||typeof rawNet==='boolean'||String(rawNet).trim()===''||!Number.isFinite(value)||rawCents<0||!Number.isSafeInteger(rawCents))throw Error('صافي المستحقات غير صالح');
 const net=Math.round(rawCents/100),adjustment=(net*100-rawCents)/100;
 return {net,entitlement_rounding:adjustment===0?null:{policy:'nearest_riyal',net_before:rawCents/100,adjustment}};
}
export function wholeRiyalPayout(data,split=false){
 const keys=split?['net','bank_amount','cash_amount']:['net'];
 if(!keys.every(k=>data?.[k]!==null&&data?.[k]!==undefined&&typeof data?.[k]!=='boolean'&&String(data?.[k]).trim()!==''&&Number.isSafeInteger(Number(data[k]))&&Number(data[k])>=0))return false;
 return !split||Number(data.bank_amount)+Number(data.cash_amount)===Number(data.net);
}
export function validateEntitlementRounding(data){
 if(!wholeRiyalPayout(data))return false;
 const p=data.entitlement_rounding;
 if(!p)return true;
 try{
  const expected=entitlementRounding(p.net_before);
  return p.policy==='nearest_riyal'&&expected.net===Number(data.net)&&expected.entitlement_rounding!==null&&expected.entitlement_rounding.adjustment===p.adjustment;
 }catch{return false;}
}
