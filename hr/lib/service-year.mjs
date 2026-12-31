// Gregorian service years are half-open [hire anniversary, next anniversary).
export const isServiceDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
export function serviceAnniversary(hire,years){
 if(!isServiceDate(hire)||!Number.isSafeInteger(years)||years<0)return '';
 const [y,m,d]=hire.split('-').map(Number),yy=y+years;
 return new Date(Date.UTC(yy,m-1,Math.min(d,new Date(Date.UTC(yy,m,0)).getUTCDate()))).toISOString().slice(0,10);
}
export function serviceYearWindow(hire,at){
 if(!isServiceDate(hire)||!isServiceDate(at)||at<hire)return null;
 let completedYears=Number(at.slice(0,4))-Number(hire.slice(0,4));
 if(serviceAnniversary(hire,completedYears)>at)completedYears--;
 const from=serviceAnniversary(hire,completedYears),date=serviceAnniversary(hire,completedYears+1);
 return {year:completedYears+1,completedYears,from,date,through:new Date(Date.parse(date)-86400000).toISOString().slice(0,10)};
}
