// Company-wide default for one selected round-trip annual ticket.
// The recorded amount, including an explicitly documented zero, remains authoritative.
export const DEFAULT_TRAVEL_TICKET_FARE=1800;
export function defaultTravelTicketAmount(count){
 const n=Number(count);
 return Number.isSafeInteger(n)&&n>0&&n<=Math.floor(1e9/DEFAULT_TRAVEL_TICKET_FARE)?n*DEFAULT_TRAVEL_TICKET_FARE:0;
}
export function travelTicketAmountOrDefault(count,amount){
 return amount===undefined||amount===null||String(amount).trim()===''?defaultTravelTicketAmount(count):amount;
}
// A deliberate change of quantity resets the amount to the new default per ticket.
export function travelTicketSelectionFields(count){
 return {ticket_count:count,travel_amount:String(defaultTravelTicketAmount(count))};
}
export function requestedTravelTicketCount(leave,balance){
 if(leave?.data?.ticket!=='yes'||!(Number(balance?.available_for_request??balance?.available)>0))return 0;
 const dates=balance?.available_years||[];
 return !leave.data.ticket_due_date||dates.includes(leave.data.ticket_due_date)?1:0;
}
export function selectedTravelTicketYears(count,balance,preferred=[]){
 const available=balance?.available_years||[];
 return [...new Set([...preferred,...available])].filter(y=>available.includes(y)).slice(0,Math.max(0,Number(count)||0));
}
