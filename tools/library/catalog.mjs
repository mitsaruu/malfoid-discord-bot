// Read only the public economy fields used by the local preview. Never ship settings.ini.
export function readCatalogue(settings, rust) {
  // Match Settings::parse for the pets section (case, whitespace and duplicate keys).
  const values=new Map();let section='';
  for(const raw of settings.split(/\r?\n/)){
    const line=raw.trim().replace(/^\uFEFF/,'');
    if(!line||line.startsWith('#')||line.startsWith(';'))continue;
    if(line.startsWith('[')&&line.endsWith(']')){section=line.slice(1,-1).trim().toLowerCase();continue;}
    const equal=line.indexOf('=');
    if(section==='pets'&&equal>=0)values.set(line.slice(0,equal).trim().toLowerCase(),line.slice(equal+1).trim());
  }
  const integer=(key,fallback)=>{
    const raw=values.get(key);if(!raw||!/^[-+]?\d+$/.test(raw))return fallback;
    const n=BigInt(raw);return n<-(1n<<63n)||n>(1n<<63n)-1n?fallback:n;
  };
  const names=JSON.parse(rust.match(/pub\(crate\) fn title\(self\)[^{]+\{\s*(\[[^\]]+\])/)[1]);
  const rarities=[...rust.matchAll(/Rarity\s*\{\s*key:\s*"(\w+)",\s*name:\s*"([^"]+)",\s*chances:\s*(\[[^\]]+\])/g)]
    .map(([,key,name,chances])=>({key,name,chances:JSON.parse(chances)}));
  const pets=[...rust.matchAll(/species\("(\w+)",\s*"([^"]+)",\s*"([^"]+)",\s*"(\w+)",\s*(\d+)\)/g)]
    .map(([,key,emoji,name,rarity,income])=>({key,emoji,name,rarity,income:+income,rarity_name:rarities.find(r=>r.key===rarity).name}));
  const number=key=>Number(rust.match(new RegExp('const '+key+': i64 = ([0-9_]+);'))[1].replaceAll('_',''));
  const priceList=match=>match[1].split(',').map(s=>BigInt(s.trim().replaceAll('_','')));
  const defaults=priceList(rust.match(/const CASE_PRICES: \[i64; \d+\] = \[([^\]]+)\]/));
  const legacy=priceList(rust.match(/if price == \[([^\]]+)\]\[i\] \{ CASE_PRICES\[i\] \}/));
  const cases=['cheap','medium','expensive','secret','archive'].map((id,i)=>{
    const configured=integer(id+'_case_price',defaults[i]);
    const effective=configured===legacy[i]?defaults[i]:(configured<1n?1n:configured);
    const cost=String(effective);
    const pool=rarities.filter(r=>r.chances[i]>0).reverse().map(r=>({rarity:r.key,chance:r.chances[i]}));
    const contents=pool.flatMap(r=>pets.filter(p=>p.rarity===r.rarity));
    if(!names[i]||!(+cost>0)||pool.some(r=>!contents.some(p=>p.rarity===r.rarity))||
       Math.abs(pool.reduce((n,r)=>n+r.chance,0)-100)>.0001)throw Error('Invalid case catalogue: '+id);
    return {id,name:names[i],cost,price:effective.toLocaleString('ru-RU'),pets:contents,species_count:contents.length,pool};
  });
  const capacity=Number(values.get('max_pets'));
  if(!capacity)throw Error('Missing max_pets');
  return {pets,cases,capacity,activeLimit:number('ACTIVE_PET_LIMIT'),valueRate:number('PET_VALUE_PER_HOUR'),olegCost:number('OLEG_FEED_COST')};
}
