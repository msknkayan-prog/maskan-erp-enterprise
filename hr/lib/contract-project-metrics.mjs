// Project-level management indicators, separate from posted invoices and cash transactions.
const numeric=v=>v===null||v===undefined||v===''?null:Number.isFinite(Number(v))?Number(v):null;
const round=v=>Math.round((v+Number.EPSILON)*100)/100;
export function projectMetrics(c,b){
 const progress=numeric(c.project_progress_percent),cost=numeric(c.actual_project_cost),units=numeric(c.unit_count),rate=numeric(c.maintenance_percent);
 const validProgress=progress!==null&&progress>=0&&progress<=100;
 const earned=validProgress?round(b.all*progress/100):null;
 const earnedExVat=validProgress?round(b.ex*progress/100):null;
 const maintenance=cost!==null&&rate!==null?round(cost*rate/100):null;
 const profit=cost!==null&&maintenance!==null?round(b.ex-cost-maintenance):null;
 return {progress:validProgress?progress:null,earned,earnedExVat,due:earned===null?null:round(earned-b.paid),unitCost:cost!==null&&units>0?round(cost/units):null,maintenance,profit,profitPercent:profit!==null&&cost>0?round(profit/cost*100):null,earnedProfit:earnedExVat!==null&&cost!==null&&maintenance!==null?round(earnedExVat-cost-maintenance):null};
}
