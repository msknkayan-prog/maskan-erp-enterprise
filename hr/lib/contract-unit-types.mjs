// Canonical unit types shared by the contract register and import review.
export const contractUnitTypes = ["فيلا","شقق","دور","مكتب","دوبلكس","تاون هاوس","برج","استراحة","عيادة","مقهى","محل تجاري","مسطح","متعدد الأنواع","أخرى"];
const clean = value => String(value ?? '').normalize('NFKC').replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const match = (text, pattern) => new RegExp('(?:^| )'+pattern+'(?= |$|[0-9٠-٩])','u').test(text);
export function inferContractUnitType(...texts) {
  for (const raw of texts) {
    const t=clean(raw); if(!t) continue;
    const villa=match(t,'(?:ال)?(?:فيلا|فلا|فله|فلة|فلل|فيلات|فيلل)');
    const floor=match(t,'(?:و)?(?:ال)?(?:ادوار|دور)');
    const apartment=match(t,'(?:ال)?(?:شقة|شقه|شقق)');
    const building=match(t,'(?:ال)?(?:عمارة|عماره|عمائر|عمارات)');
    const office=match(t,'(?:ال)?(?:مكتب|مكاتب)');
    if(match(t,'(?:ال)?تاون هاوس')) return 'تاون هاوس';
    if(match(t,'(?:ال)?(?:دوبلكس|دبلكس|دوبليكس)')) return 'دوبلكس';
    if(villa&&floor&&match(t,'(?:ال)?(?:فلل|فيلات|فيلا) و(?:ال)?(?:ادوار|دور)')) return 'متعدد الأنواع';
    if(villa && !apartment && !building && !office) return 'فيلا';
    if(apartment && !office && !villa) return 'شقق';
    if(office && !building && !villa && !apartment) return 'مكتب';
    if(building && !office && !villa && !apartment) return 'شقق';
    if(floor && !villa && !building && !apartment && !office) return 'دور';
    if([villa,floor,apartment,building,office].some(Boolean)) continue;
    if(match(t,'(?:ال)?(?:برج|ابراج)')) return 'برج';
    if(match(t,'(?:ال)?(?:استراحة|استراحه|استراحات)')) return 'استراحة';
    if(match(t,'(?:ال)?(?:عيادة|عياده|عيادات)')) return 'عيادة';
    if(match(t,'(?:ال)?(?:مقهي|كافي|كافيه|كوفي)')) return 'مقهى';
    if(match(t,'(?:ال)?(?:محل تجاري|محلات تجارية)')) return 'محل تجاري';
    if(match(t,'(?:ال)?(?:مسطح|مسطحات)')) return 'مسطح';
  }
  return null;
}
export function normalizeContractUnitType(value) {
  const s=String(value ?? '').trim();
  if(contractUnitTypes.includes(s)) return s;
  const aliases={'فلا':'فيلا','فله':'فيلا','فلة':'فيلا','فلل':'فيلا','فيلات':'فيلا','ادوار':'دور','شقة':'شقق','شقه':'شقق','عمارة':'شقق','عماره':'شقق','عمائر':'شقق','عمارات':'شقق','مكاتب':'مكتب','دبلكس':'دوبلكس','دوبليكس':'دوبلكس','عيادات':'عيادة','استراحات':'استراحة','مقهي':'مقهى','ابراج':'برج','محلات تجارية':'محل تجاري','مسطحات':'مسطح'};
  return aliases[clean(s)] ?? contractUnitTypes.find(t=>clean(t)===clean(s)) ?? null;
}
