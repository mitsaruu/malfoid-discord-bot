// Local UI fixtures. No Discord credentials, live market orders or external model calls.
const offline='Откройте Mini App в Discord для работы с сервером.';
const account={chats:[],memory:'',quota:{basic_cost:2,pro_cost:20,energy:100,capacity:100,remaining:5,limit:5,reset_at:Math.floor(Date.now()/1000)+86400}};
const conversations=new Map();
function chat(path,body){
  if(path==='api/ai')return account;
  if(path.endsWith('/memory')){account.memory=body.memory;return account}
  if(path.endsWith('/send')){
    const id=body.chat_id||next();
    if(!conversations.has(id)){
      const chat={id,title:body.prompt.slice(0,40)||'Новый чат'};
      account.chats.unshift(chat);conversations.set(id,{chat,turns:[],quota:account.quota});
    }
    const c=conversations.get(id);
    c.turns.push({id:next(),prompt:body.prompt,answer:'Локальный просмотр Malfoid AI. Запрос остался на устройстве. Для ответа модели откройте Mini App в Discord.',image:false});
    return c;
  }
  return conversations.get(path.split('/').at(-1));
}
function weather(path){
  if(path.includes('/search?')){
    const name=new URLSearchParams(path.split('?')[1]).get('name')||'';
    const places=[['Москва',55.76,37.62],['Санкт-Петербург',59.94,30.31],['Казань',55.79,49.12]];
    return {results:places.filter(([n])=>n.toLowerCase().includes(name.toLowerCase())).map(([name,latitude,longitude])=>({name,latitude,longitude,country:'Россия'}))};
  }
  const hours=Array.from({length:48},(_,i)=>new Date(Date.parse(day)+i*3600000).toISOString().slice(0,16));
  const dates=Array.from({length:7},(_,i)=>new Date(Date.parse(day)+i*86400000).toISOString().slice(0,10));
  return {timezone:'Europe/Moscow',current:{time:hours[12],temperature_2m:-3,apparent_temperature:-6,is_day:1,weather_code:71,
    wind_speed_10m:14,wind_direction_10m:45,relative_humidity_2m:78},
    hourly:{time:hours,temperature_2m:hours.map((_,i)=>Math.round(-6-3*Math.cos(i*Math.PI/12))),
      weather_code:hours.map((_,i)=>i%6<3?71:3),precipitation_probability:hours.map((_,i)=>i%6<3?70:25),is_day:hours.map((_,i)=>+(i%24>=9&&i%24<17))},
    daily:{time:dates,temperature_2m_min:[-9,-8,-7,-5,-5,-8,-10],temperature_2m_max:[-3,-2,-1,0,1,-1,-4],
      sunrise:dates.map(d=>d+'T08:54'),sunset:dates.map(d=>d+'T16:02'),weather_code:[71,3,2,71,73,3,1]}};
}
const questions=['Победит ли команда «Кометы» в финале?','Выйдет ли новый альбом группы «Север» в этом месяце?','Состоится ли турнир по шахматам в субботу?'].map((question,i)=>({
  id:'sample-'+i,question,labels:['Да','Нет'],category:['Спорт','Культура','Спорт'][i],price:[630000,480000,710000][i],
  volume:25000-i*5000,end:Math.floor(Date.now()/1000)+86400*(7+i),slug:''}));
function market(k,a,b){
  if(a==='top'||a==='history')return [];
  if(k==='exchange'){
    const price=4761870;
    if(a==='state')return {balance,sats:0,cost:0,net:0,price,live:false,time:Date.now(),position:null};
    if(a==='chart'){
      const step=b.interval*60,now=Math.floor(Date.now()/1000/step)*step;
      const at=i=>price+Math.round(9600*Math.sin(i/9)+4900*Math.sin(i/4)+2800*Math.sin(2*i));
      return Array.from({length:320},(_,j)=>{
        const i=j-319,o=at(i-1),c=at(i);
        return [now+i*step,o,Math.max(o,c)+1200,Math.min(o,c)-900,c];
      });
    }
  }else{
    if(a==='catalog')return questions;
    if(a==='state')return {balance,positions:[],notices:[]};
    const p=questions.find(q=>q.id===b.market)?.price||500000;
    if(a==='quote')return {ask:[p,1000000-p],bid:[p-10000,990000-p],time:Math.floor(Date.now()/1000),open:false};
    if(a==='chart')return Array.from({length:48},(_,i)=>[Math.floor(Date.now()/1000)-(47-i)*3600,p+Math.round(Math.sin((47-i)/6)*43000)]);
  }
  reject(offline);
}
function serverTable(game,action){
  if(action==='online_state')return {rooms:[],you:'preview',balance,room:null};
  if(action!=='state')reject(offline);
  return {user_id:'preview',balance,actions:['join'],table:null,small_blind:5,big_blind:10,
    min_buy_in:100,max_buy_in:10000,min_bet:10,max_bet:10000,max_seats:6};
}
