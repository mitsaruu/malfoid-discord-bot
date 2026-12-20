// Run node tools/preview-v39.cjs <output.html>. Local fixtures, no session or requests.
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'../miniapp',f),'utf8').replaceAll('\r','');
const html=read('index.html'),app=read('app.js');
function slice(text,from,to){
  const i=text.indexOf(from),j=text.indexOf(to,i);
  if(i<0||j<0)throw Error(from);
  return text.slice(i,j);
}
// Use the same alphabet, separators and normalisation as words::parse_words.
function dictionary(file,alphabet){
  const words=read('../config/'+file+'_words.txt').split('\n')
    .filter(line=>!line.trimStart().startsWith('#')).join(' ').toLowerCase()
    .replaceAll('ё','е').split(/[\s,;]+/).filter(word=>alphabet.test(word));
  return [...new Set(words)];
}
const lists={
  ru:dictionary('russian',/^[а-я]{5}$/),
  de:dictionary('german',/^[a-zäöü]{5}$/),
  en:dictionary('english',/^[a-z]{5}$/)
};
const preview=`<!DOCTYPE html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Malfoid · v39</title><style>
${['style.css','casino.css','word-rating.css','library.css','durak_online.css'].map(read).join('\n')}
body{overflow:auto!important;padding:14px 12px 30px}
#demo{max-width:1120px;margin:auto}
#demo [hidden]{display:none!important}
#demo .activity-content{padding:0;display:grid;grid-template-columns:minmax(0,510px) minmax(0,400px);justify-content:center;align-items:start;gap:14px;overflow:visible}
#demo #app,#demo #word-rating{grid-column:auto;grid-row:auto;margin:0 auto}
#demo nav{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin:0 auto 18px;max-width:924px}
#demo nav b{color:var(--mint);margin-right:auto}
#demo nav button,#resetDemo{font-weight:600;background:var(--surface-hover);padding:11px 14px;border:1px solid var(--line);border-radius:11px}
#demo nav button[aria-pressed=true]{color:var(--accent-ink);background:var(--mint)}
#demo .v37space{height:clamp(340px,69dvh,670px)}
#demo .hint{text-align:center;color:var(--muted);font-size:14px;margin:14px auto}
#demo .demo-playback{position:absolute;top:10px;left:12px}
#demo .demo-playback button{background:#121815cc;border:1px solid #fff3;border-radius:10px;padding:8px}
@media(max-width:820px){#demo .activity-content{display:block}#demo #word-rating{margin:12px auto}#demo nav b{width:100%}#demo nav button{flex:1;padding:10px 4px;font-size:13px}}
</style><body data-game="words"><div id="demo">
<nav><b>Malfoid · v39 / Демо</b><button data-show="words">Слово дня</button><button data-show="poker">Покер</button><button data-show="durak">Дурак</button></nav>
<section id="words"><div class="activity-content">
${slice(html,'<main id="app"','</aside>').replace('id="app" hidden','id="app"').replace('<button class="mode help-button"','<button hidden class="mode help-button"')}
</aside></div>
<p class="hint">Демо проверяет слова по встроенным словарям. Ошибка не расходует попытку.</p><center><button id="resetDemo">Начать заново</button></center></section>
<div hidden><i id="help-what"></i><i id="rewards-text"></i></div>
<section id="poker" class="casino" hidden><div id="anchor"></div><p class="hint">Приближайте карты кнопками, колёсиком или двумя пальцами. Двойное нажатие возвращает исходный вид.</p></section>
<section id="durak" class="casino v37live" hidden><div class="v37space"><canvas></canvas><div class="dboard"></div></div><p class="hint">Проведите по столу, чтобы осмотреться. Двойное нажатие вернёт камеру к картам.</p></section>
<p id="error" role="alert"></p></div>
<script id="glb" type="application/octet-stream">${Buffer.from(fs.readFileSync(path.join(__dirname,'../miniapp/malfoid-dealer.glb'))).toString('base64')}</script>
<script>
const $=id=>document.getElementById(id);
window.onerror=message=>$('error').textContent=message;
window.onunhandledrejection=e=>$('error').textContent=String(e.reason);
window.dealerPreview={module:import(URL.createObjectURL(new Blob([${JSON.stringify(read('dealer-scene.js')).replaceAll('</script','<\\/script')}],{type:'text/javascript'}))),model:Uint8Array.from(atob($('glb').textContent),c=>c.charCodeAt(0)).buffer};
${read('dealer.js')}
${read('word-rating.js')}
${slice(app,'const LENGTH','let aiChat')}
${slice(app,'function setStatus','// ---------- Игроки слева')}
${slice(app,'async function press(key)','async function newGame')}
const demoGames=new Map();
const dictionaries=Object.fromEntries(Object.entries(${JSON.stringify(lists)}).map(([key,words])=>[key,new Set(words)]));
const helpEl={hidden:true},day="2026-12-19", answers={ru:'весна',de:'apfel',en:'ocean'};
const wordRating=createWordRating($('word-rating'), async (language,month)=>{
 const m=month||day.slice(0,7), days=[],distribution=[0,0,0,0,0,0];
 for(const d of wordMonth(m,[])){
   if(d.day>=day||d.number%8===0)continue;
   const tries=[2,4,3,5,4,1,null,3,6,3,4][(d.number+({ru:0,en:1,de:2}[language]))%11];
   days.push({day:d.day,tries});
 }
 const saved=demoGames.get(language);
 if(day.startsWith(m)&&saved?.finished) days.push({day,tries:saved.won?saved.rows.length:null});
 for(const d of days)if(d.tries)distribution[d.tries-1]++;
 const wins=distribution.reduce((a,b)=>a+b,0);
 const me={name:'Вы',id:'1',rank:2,played:days.length,wins,distribution,average:wins?distribution.reduce((a,b,i)=>a+(1+i)*b,0)/wins:null};
 return {today:day,month:m,days,streak:2,best:7,me,top:days.length?[{name:'Лиза',rank:1,wins:wins+1,average:3.1},me,{name:'Даниил',rank:3,wins:Math.max(0,wins-2),average:4.2}]:[]}
});
function refreshPlayers(){
 wordRating.players({day,lang,players:[{me:true,marks:state.rows,won:state.won,finished:state.finished},{id:'2',name:'Лиза',won:true,finished:true,marks:Array(3)},{id:'3',name:'Даниил',won:true,finished:true,marks:Array(5)}]})
}
function guess(word){
 const letters=Array.from(answers[lang]),marks=Array(5).fill('absent');
 for(let i=0;i<5;i++)if(word[i]===letters[i]){marks[i]='correct';letters[i]=null}
 for(let i=0;i<5;i++){
  const j=letters.indexOf(word[i]);
  if(marks[i]!=='correct'&&j>=0){marks[i]='present';letters[j]=null}
  const rank=[undefined,'absent','present','correct'];
  if(rank.indexOf(state.letters[word[i]])<rank.indexOf(marks[i]))state.letters[word[i]]=marks[i];
 }
 state.rows.push({word,marks});
 state.won=word===answers[lang];state.finished=state.won||state.rows.length===6;state.answer=state.won?word:null;
}
async function api(_,fields){
 const word=fields.word;
 if(!dictionaries[lang].has(word))return {state,error:'«'+word.toUpperCase()+'» нет в словаре '+lang.toUpperCase()+'. Попытка сохранена.'};
 if(state.rows.some(row=>row.word===word))return {state,error:'«'+word.toUpperCase()+'» уже было. Попробуйте другое слово.'};
 guess(word);
 return {state};
}
function setup(language,initial){
 if(busy)return;
 setLanguage(language);typed='';
 const resume=initial&&demoGames.has(lang);
 if(resume)state=demoGames.get(lang);
 else{
   state={lang,day,letters:{},rows:[],balance:1250,max_guesses:6,rewards:[500,350,250,150,100,50]};
   if(initial)guess({ru:'сосна',de:'blume',en:'crane'}[lang]);
   demoGames.set(lang,state);
 }
 render(initial&&!resume?0:-1);showGameStatus();wordRating.show(lang);refreshPlayers();
}
document.querySelectorAll('.lang').forEach(b=>b.onclick=()=>setup(b.dataset.lang,true));
$('resetDemo').onclick=()=>setup(lang,false);
const el=()=>document.createElement('div');
const pokerView=malfoidDealer({game:'poker',root:$('poker'),table:$('anchor'),status:Object.assign(el(),{textContent:'Ривер · Ваш ход'}),controls:el(),modes:el(),clock:el()});
let scene,generation=0;
async function show(name){
 const id=++generation;
 scene?.();scene=null;
 if(activeGame==='poker')pokerView.hide();
 activeGame=name;document.body.dataset.game=name;document.body.dataset.activityPlatform=innerWidth<600?'mobile':'desktop';
 for(const b of document.querySelectorAll('[data-show]')){
   $(b.dataset.show).hidden=b.dataset.show!==name;
   b.setAttribute('aria-pressed',String(b.dataset.show===name));
 }
 if(name==='poker')pokerView.update({small_blind:5,big_blind:10,table:{id:123,status:'playing',actor:0,you:0,dealer:0,pot:20,seats:[{cards:['Q♥','K♥'],stack:190},{bot:true,cards:null,stack:190}],board:['4♣','9♣','A♠','6♠','8♦']}},true,false);
 if(name==='durak'){
   const engine=await dealerPreview.module;if(id!==generation)return;
   const old=$('durak').querySelector('canvas'),canvas=document.createElement('canvas');old.replaceWith(canvas);
   const board=$('durak').querySelector('.dboard');board.replaceChildren();
   ['Мира','Лиза','Даниил'].forEach((value,i)=>{const span=document.createElement('span');span.textContent=value+' · 6';span.className='mTag';span.dataset.pos=i+1;board.append(span)});
   scene=engine.darkRoom(canvas,()=>$('error').textContent='Ошибка WebGL',dealerPreview.model,4);
   scene.sync({hands:[6,6,6,6].map(length=>({length})),turn:0,table:[{a:'7♠',d:'J♠'},{a:'7♣'}],pack:['8♥',null,null,null],out:{length:2}},'card',false);
 }
}
for(const b of document.querySelectorAll('[data-show]'))b.onclick=()=>show(b.dataset.show);
buildBoard();show('words');setup('ru',true);
</script></body></html>`;
fs.writeFileSync(process.argv[2],preview);
