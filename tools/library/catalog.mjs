// Read only the public economy fields used by the local preview. Never ship settings.ini.
export function readCatalogue(settings, rust) {
  const section=settings.split(/^\[pets\]\s*$/m)[1]?.split(/^\[/m)[0]||'';
  const prices=new Map([...section.matchAll(/^(\w+)_case_price\s*=\s*(\d+)/gm)].map(([,id,cost])=>[id,cost]));
  const names=JSON.parse(rust.match(/pub\(crate\) fn title\(self\)[^{]+\{\s*(\[[^\]]+\])/)[1]);
  const rarities=[...rust.matchAll(/Rarity\s*\{\s*key:\s*"(\w+)",\s*name:\s*"([^"]+)",\s*chances:\s*(\[[^\]]+\])/g)]
    .map(([,key,name,chances])=>({key,name,chances:JSON.parse(chances)}));
  const pets=[...rust.matchAll(/species\("(\w+)",\s*"([^"]+)",\s*"([^"]+)",\s*"(\w+)",\s*(\d+)\)/g)]
    .map(([,key,emoji,name,rarity,income])=>({key,emoji,name,rarity,income:+income,rarity_name:rarities.find(r=>r.key===rarity).name}));
  const number=key=>Number(rust.match(new RegExp('const '+key+': i64 = ([0-9_]+);'))[1].replaceAll('_',''));
  const cases=['cheap','medium','expensive','secret'].map((id,i)=>{
    const cost=prices.get(id);
    const pool=rarities.filter(r=>r.chances[i]>0).reverse().map(r=>({rarity:r.key,chance:r.chances[i]}));
    const contents=pool.flatMap(r=>pets.filter(p=>p.rarity===r.rarity));
    if(!names[i]||!(+cost>0)||pool.some(r=>!contents.some(p=>p.rarity===r.rarity))||
       Math.abs(pool.reduce((n,r)=>n+r.chance,0)-100)>.0001)throw Error('Invalid case catalogue: '+id);
    return {id,name:names[i],cost,price:Number(cost).toLocaleString('ru-RU'),pets:contents,species_count:contents.length,pool};
  });
  const capacity=Number(section.match(/^max_pets\s*=\s*(\d+)/m)?.[1]);
  if(!capacity)throw Error('Missing max_pets');
  return {pets,cases,capacity,activeLimit:number('ACTIVE_PET_LIMIT'),valueRate:number('PET_VALUE_PER_HOUR'),olegCost:number('OLEG_FEED_COST')};
}
