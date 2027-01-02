// Study-specific material waste: a percentage of the net takeoff, not of wages.
export const validWastePercent=v=>v===undefined||v===''||typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100;
export const wastePercent=v=>validWastePercent(v)?Number(v||0):0;
export const wasteInput=v=>v===''?'':Math.min(100,Math.max(0,Number(v)||0));
export const materialRateWithWaste=(rate,waste)=>Number(rate||0)+Number(rate||0)*wastePercent(waste)/100;
