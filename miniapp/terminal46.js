(() => {
"use strict";
const labels=["Без индикатора","SMA 20","EMA 20","RSI 14","MACD 12/26/9","Боллинджер 20","VWAP · UTC","Stoch RSI 14","Ишимоку 9/26/52","ATR 14"];
const pens=["Курсор","Линия","Прямоугольник","Канал","Фибоначчи","Заметка","Линейка","Карандаш"];
const fmt=n=>n.toLocaleString("ru-RU",{maximumFractionDigits:2});
const mean=a=>a.reduce((s,n)=>s+n,0)/a.length;
const bucket=(seconds,tf)=>{
  if(tf===43200){
    const d=new Date(seconds*1000);
    return Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)/1000;
  }
  const shift=tf===10080?259200:0, period=tf*60;
  return Math.floor((seconds+shift)/period)*period-shift;
};
function aggregate(rows,tf){
  const result=[];
  for(const [stamp,open,high,low,close,volume,vwap] of rows){
    if(![stamp,open,high,low,close].every(Number.isFinite)||open<=0||low<=0||high<low||close<=0)continue;
    const time=bucket(stamp,tf),last=result.at(-1),v=Number.isFinite(volume)&&volume>=0?volume:null;
    const value={time,open:open/100,high:high/100,low:low/100,close:close/100,volume:v,
      traded:v===0?0:v!==null&&Number.isFinite(vwap)?v*vwap/100:null};
    if(!last||last.time<time)result.push(value);
    else if(last.time===time){
      last.close=value.close;last.high=Math.max(last.high,value.high);last.low=Math.min(last.low,value.low);
      for(const field of ["volume","traded"])last[field]=last[field]==null||value[field]==null?null:last[field]+value[field];
    }
  }
  return result;
}
function indicators(data,index){
  const c=data.map(b=>b.close);
  const windowed=(xs,n,fn)=>xs.map((_,j)=>{
    if(j+1<n)return null;
    const part=xs.slice(j+1-n,j+1);
    return part.every(Number.isFinite)?fn(part):null;
  });
  const ema=(xs,n,k=2/(n+1))=>{
    let last=null,seed=[];
    return xs.map(x=>{
      if(x==null)return null;
      if(last===null){
        seed.push(x);if(seed.length<n)return null;last=mean(seed);
      }else last+=k*(x-last);
      return last;
    });
  };
  if(index===1)return [windowed(c,20,mean)];
  if(index===2)return [ema(c,20)];
  if(index===3||index===7){
    const delta=c.map((x,j)=>j?x-c[j-1]:null);
    const side=sign=>ema(delta.map(x=>x===null?null:Math.max(0,sign*x)),14,1/14);
    const up=side(1),down=side(-1);
    const r=up.map((v,j)=>v===null?null:v+down[j]===0?50:100*v/(v+down[j]));
    return [index===3?r:windowed(r,14,a=>{
      const lo=Math.min(...a),hi=Math.max(...a);
      return hi===lo?50:100*(a.at(-1)-lo)/(hi-lo);
    })];
  }
  if(index===4){
    const slow=ema(c,26),fast=ema(c,12).map((x,j)=>slow[j]===null?null:x-slow[j]);
    return [fast,ema(fast,9)];
  }
  if(index===5){
    const mid=windowed(c,20,mean);
    const sigma=windowed(c,20,a=>{const m=mean(a);return Math.sqrt(mean(a.map(x=>(x-m)**2)))});
    return [mid,...[-2,2].map(d=>mid.map((x,j)=>x===null?null:x+d*sigma[j]))];
  }
  if(index===6){
    let day,total,vol,missing;
    return [data.map(b=>{
      const key=bucket(b.time,1440);
      if(day!==key){day=key;total=vol=0;missing=false}
      if(b.volume==null||b.traded==null)missing=true;
      if(missing)return null;
      total+=b.traded;vol+=b.volume;
      return vol?total/vol:null;
    })];
  }
  if(index===8){
    const [a,b,d]=[9,26,52].map(n=>c.map((_,j)=>{
      if(j+1<n)return null;
      const r=data.slice(j+1-n,j+1);
      return (Math.max(...r.map(x=>x.high))+Math.min(...r.map(x=>x.low)))/2;
    }));
    return [a,b,c.map((_,j)=>b[j-26]!=null?(a[j-26]+b[j-26])/2:null),c.map((_,j)=>d[j-26]??null),c.map((_,j)=>c[j+26]??null)];
  }
  if(index===9)return [ema(data.map((b,j)=>Math.max(b.high-b.low,Math.abs(b.high-c[Math.max(0,j-1)]),Math.abs(b.low-c[Math.max(0,j-1)]))),14,1/14)];
  return [];
}
function validMark(m){
  const pair=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
  return Array.isArray(m)&&Number.isInteger(m[0])&&m[0]>=1&&m[0]<=7&&
    (m[0]===7?Array.isArray(m[1])&&m[1].length<=600&&m[1].every(pair):
    (pair(m.slice(1,3))&&pair(m.slice(3,5))&&(m[5]==null||typeof m[5]==="string"&&m[5].length<=40)));
}
function sourceInterval(tf){return tf>=10080?1440:tf===30?15:tf}
function comparisons(tf,count,preferred=0){
  const intervals=[5,60,1440,15].filter(n=>n!==tf);
  if(intervals.includes(preferred))intervals.unshift(...intervals.splice(intervals.indexOf(preferred),1));
  return intervals.slice(0,Math.min(3,Math.max(0,count-1)));
}
if(typeof module!=="undefined"&&module.exports){
  module.exports={aggregate,indicators,bucket,sourceInterval,validMark,comparisons};return;
}
const join=(xs,f)=>xs.map(f).join("");
const sig=n=>(n>0?"+":"")+fmt(n);
const esc=t=>String(t).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
function mount(root,request){
 const $=id=>root.querySelector("#ex-"+id),L=window.LightweightCharts;
 const el=$("tv"),svg=$("marks"),panel=$("terminal"),canvas=$("plot"),container=el.parentElement;
 let tv,series,bars,extras=[],levels=[],lines="",data=[],state,tf=5,scope="";
 let rangeBars=120,candle=false,osc=0,pro=false,expanded=false,showPens=false,tool=0,volume=true,cleanup=[];
 const S={marks:Object.create(null)};
 const noteDialog=$("note-dialog46"),noteInput=$("note");
 let noteDraft=null;
 function closeNote(focus=true){
   noteDraft=null;
   const wasOpen=noteDialog.open;
   if(wasOpen)noteDialog.close();
   if(wasOpen&&focus&&pro&&showPens&&tool===5)$("pens").querySelector('[data-pen="5"]')?.focus({preventScroll:true});
 }
 function openNote(anchor,key,remember){
   if(!pro||!showPens||tool!==5||noteDialog.open||scope!==key)return;
   noteDraft={anchor:anchor.slice(),key,remember};
   noteInput.value="";noteDialog.showModal();noteInput.focus({preventScroll:true});
 }
 $("note-close46").onclick=()=>closeNote();
 noteDialog.addEventListener("cancel",e=>{e.preventDefault();closeNote()});
 noteDialog.addEventListener("close",()=>{if(!noteDialog.open)noteDraft=null});
 noteDialog.onclick=e=>{if(e.target===noteDialog)closeNote()};
 $("note-form46").onsubmit=e=>{
   e.preventDefault();const draft=noteDraft,text=noteInput.value.trim().slice(0,40);
   if(!text){noteInput.focus();return}
   if(draft&&pro&&showPens&&tool===5&&scope===draft.key){
     const point=draft.anchor;draft.remember([5,...point,...point,text]);
   }
   closeNote();
 };
 const notice=t=>{$("hint").textContent=t};
 const save=()=>{
   try{localStorage.setItem(scope,JSON.stringify(S.marks[scope]))}
   catch{notice("Браузер не смог сохранить разметку. Она останется до закрытия страницы.")}
 };
 function setPen(n){
   if(n!==5&&noteDialog.open)closeNote(false);tool=n;
   for(const b of $("pens").querySelectorAll("[data-pen]"))b.setAttribute("aria-pressed",String(+b.dataset.pen===n));
   notice(penHelp[n]);svg.resetPen?.();
 }
 function draw(enabled){
   showPens=!!enabled&&pro;
   $("draw").setAttribute("aria-expanded",String(showPens));$("drawing").hidden=!showPens;
   setPen(showPens?7:0);
 }
 function toolbar(){
   $("terminal-btn").setAttribute("aria-pressed",String(expanded));
   $("terminal-btn").hidden=!pro;
   panel.hidden=!expanded;
   $("tv-group").hidden=!L;canvas.hidden=!!L;container.hidden=!L;
   $("style").setAttribute("aria-label",candle?"Свечи":"Линия");$("style").title=candle?"Переключить на линию":"Переключить на свечи";
   $("volume").setAttribute("aria-pressed",String(volume));
 }
 let panes=[];
 function clearPanes(){
   for(const pane of panes)pane.chart.remove();
   panes=[];$("panels").replaceChildren();$("panels").hidden=true;
 }
 async function updatePane(pane){
   const revision=++pane.revision;
   try{
     const rows=await request("chart",{interval:pane.interval});
     if(!panes.includes(pane)||pane.revision!==revision)return;
     const points=aggregate(rows,pane.interval).map(({time,close})=>({time,value:close}));
     if(!points.length)throw Error();
     pane.series.setData(points);
     if(!pane.ready)pane.chart.timeScale().fitContent();
     pane.ready=true;pane.label.textContent=pane.title+" · "+fmt(points.at(-1).value)+" USD";
   }catch{
     if(panes.includes(pane)&&pane.revision===revision){
       pane.series.setData([]);pane.label.textContent=pane.title+" · Нет данных";
     }
   }
 }
 function layout(){
   clearPanes();
   if(!expanded||!pro||!tv||!request)return;
   for(const interval of comparisons(tf,+$("layout").value,+$("compare46").value)){
     const title="BTC/USD · "+({5:"5 мин",15:"15 мин",60:"1 ч",1440:"1 д"})[interval];
     const box=document.createElement("div"),label=document.createElement("small"),plot=document.createElement("div");
     label.textContent=title;plot.style.height="165px";box.append(label,plot);
     $("panels").hidden=false;$("panels").append(box);
     const chart=L.createChart(plot,{autoSize:true,layout:{background:{color:"#101815"},textColor:"#b9cbc2",fontSize:10},
       timeScale:{timeVisible:interval<1440,secondsVisible:false},localization:{locale:"ru-RU"}});
     const series=chart.addSeries(L.LineSeries,{color:"#79dfa9",lineWidth:2,lastValueVisible:false,priceLineVisible:false});
     const pane={interval,chart,series,title,label,revision:0};
     panes.push(pane);updatePane(pane);
   }
 }
 $("layout").onchange=()=>{if(+$("layout").value===1)$("compare46").value="0";layout()};
  $("compare46").onchange=()=>{if(+$("compare46").value&&+$("layout").value===1)$("layout").value="2";layout()};
 function dispose(){
   closeNote(false);clearPanes();
   for(const f of cleanup)f();
   cleanup=[];svg.innerHTML="";svg.resetPen=svg.undoMark=null;
   tv?.remove();tv=series=bars=null;extras=[];levels=[];lines="";
 }
 function ohlc(b){
   if(!b)return;
   $("ohlc").textContent=new Date(b.time*1000).toLocaleString("ru-RU",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",timeZone:"UTC"})+
     " UTC   О "+fmt(b.open)+"   В "+fmt(b.high)+"   Н "+fmt(b.low)+"   З "+fmt(b.close)+(b.volume==null?"":"   Объём "+fmt(b.volume)+" BTC");
 }
 function showData(){
   if(!tv)return;
   series.setData(data.map(b=>candle?{time:b.time,open:b.open,high:b.high,low:b.low,close:b.close}:{time:b.time,value:b.close}));
   bars.setData(data.map(b=>b.volume==null?{time:b.time}:{time:b.time,value:b.volume,color:b.close>=b.open?"#39745e":"#874648"}));
   if(expanded&&osc){
     const groups=indicators(data,osc);
     for(const [j,g] of groups.entries()){
       if(!extras[j]){
         const opts={color:["#f6c575","#b69afa","#66c9ef","#56c998","#ff8383"][j],lineWidth:2,lastValueVisible:false,priceLineVisible:false};
         if([3,4,7,9].includes(osc))opts.priceScaleId="osc";
         const line=tv.addSeries(L.LineSeries,opts);
         if(opts.priceScaleId)line.priceScale().applyOptions({scaleMargins:{top:.71,bottom:.07}});
         extras[j]=line;
       }
       extras[j].setData(g.map((value,i)=>value===null?{time:data[i].time}:{time:data[i].time,value}));
     }
     $("legend").textContent=groups.map(g=>Number.isFinite(g.at(-1))?fmt(g.at(-1)):"—").join("  /  ");
   }else $("legend").textContent="";
   ohlc(data.at(-1));svg.redraw?.();
 }
 function marker(){
   const a=state?.position;
   const key=a?[a.id,a.entry,a.liq,a.sl,a.tp].join(":"):"";
   if(lines===key||!series)return;
   lines=key;for(const m of levels)series.removePriceLine(m);levels=[];
   if(a)for(const [title,price,color] of [["Вход",a.entry,"#aac6f2"],["Ликв.",a.liq,"#ffb96a"],["SL",a.sl,"#fa808b"],["TP",a.tp,"#68d9a1"]]){
     if(price>0)levels.push(series.createPriceLine({price:price/100,title,color,lineWidth:1,lineStyle:2,axisLabelVisible:true}));
   }
 }
 function rebuild(keep=true){
   const range=keep&&tv?.timeScale().getVisibleLogicalRange();
   dispose();toolbar();
   if(!L||!data.length)return;
   tv=L.createChart(el,{autoSize:true,layout:{background:{color:"#101815"},textColor:"#b9cbc2",fontSize:11,attributionLogo:true},
    grid:{vertLines:{color:"#1e2926"},horzLines:{color:"#1e2926"}},
    timeScale:{timeVisible:tf<1440,secondsVisible:false,rightOffset:1},localization:{locale:"ru-RU"},
    rightPriceScale:{borderColor:"#314139",scaleMargins:{top:.08,bottom:expanded&&[3,4,7,9].includes(osc)?.35:.18}}});
   const spec={upColor:"#72dbaa",downColor:"#fa818b",wickUpColor:"#72dbaa",wickDownColor:"#fa818b",borderVisible:false,
    lineColor:"#8fe2ba",topColor:"#69d8ac49",bottomColor:"#69d8ac00",priceFormat:{type:"price",precision:2,minMove:.01}};
   series=tv.addSeries(candle?L.CandlestickSeries:L.AreaSeries,spec);
   bars=tv.addSeries(L.HistogramSeries,{priceScaleId:"vol",priceLineVisible:false,lastValueVisible:false,visible:volume});
   bars.priceScale().applyOptions({scaleMargins:{top:expanded&&[3,4,7,9].includes(osc)?.66:.86,bottom:expanded&&[3,4,7,9].includes(osc)?.25:0}});
   showData();marker();layout();
   tv.timeScale().setVisibleLogicalRange(range||{from:Math.max(-1,data.length-(rangeBars|| (el.clientWidth<520?36:78))-1),to:data.length+1});
   tv.subscribeCrosshairMove(p=>ohlc(data.find(b=>b.time===p.time)??data.at(-1)));
   // Drawing is an independent Premium tool on the standard chart as well.
    if(pro)drawingSurface(el,scope,tv,series,data);
 }
 function reload(rows){
   const next=aggregate(rows,tf);
   if(!next.length)return;
   data.splice(0,data.length,...next);
   if(!tv)rebuild(false);else {showData();panes.forEach(updatePane)}
 }
 function setScope(){
   scope="malfoid:btc:"+(state?.chartScope||"")+":"+tf;
   if(!S.marks[scope]){
     try{S.marks[scope]=JSON.parse(localStorage.getItem(scope)).filter(validMark).slice(0,100)}
     catch{S.marks[scope]=[]}
   }
 }
 function tick(s){
   if(!L)return;
   const entitled=!!(s?.premium&&s.chartScope),changed=pro!==entitled||state?.chartScope!==s.chartScope;
   state=s;
   if(changed){
     pro=entitled;expanded=false;draw(false);setScope();rebuild();
   }
   if(!tv)return;
   marker();
   if(!s.live||!s.price||!s.time)return;
   const last=data.at(-1),time=bucket(s.time/1000,tf),p=s.price/100;
   if(last.time>time||last.time===time&&last.close===p)return;
   if(last.time===time){last.close=p;last.high=Math.max(p,last.high);last.low=Math.min(p,last.low)}
   else data.push({time,open:p,high:p,low:p,close:p,volume:null,traded:null});
   showData();
 }
const penHelp=['Двигай и масштабируй график. Выбери инструмент для разметки.','Отметь начало и конец линии или протяни её.','Отметь два противоположных угла.','Укажи начало и конец канала.','Отметь два уровня цены.','Коснись графика, чтобы добавить заметку.','Выбери две точки, чтобы измерить изменение цены.','Веди пальцем или мышью по графику. Для прокрутки выбери «Курсор».']
function drawingSurface(el,i,tv,series,data){
 const key=i,scale=tv.timeScale()
 const undo=$("undo")
 let start,ghost,points=[],pointer=null,raf=0,disposed=false
 const path=d=>'<path d="'+d+'" stroke="#ffce78" fill="none" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"/>'
 const labelAt=(x,y,n)=>'<text x="'+Math.max(4,x)+'" y="'+Math.max(15,y)+'" fill="#ffe3a3" stroke="#142016" stroke-width="3" paint-order="stroke">'+esc(n)+'</text>'
 // Interpolate between actual candle times, including unequal calendar months.
 const logical=t=>{
   let a=0,b=data.length-1;
   while(a<b){const m=(a+b+1)>>1;if(data[m].time<=t)a=m;else b=m-1}
   return a+(t-data[a].time)/((data[a+1]?.time-data[a].time)||tf*60)
 }
 const xy=([t,y])=>[scale.logicalToCoordinate(logical(t)),series.priceToCoordinate(y)]
 function mark(p){
  let [mode,t,y,u,z,word]=p
  if(mode===7){
   const curve=t.map(xy).filter(q=>q.every(v=>Number.isFinite(v)))
   return curve.length>1?path('M'+curve.map(r=>r.join(' ')).join('L')):''
  }
  const [x,a]=xy([t,y]),[b,d]=xy([u,z])
  if(![x,a,b,d].every(v=>Number.isFinite(v)))return ''
  const seg=(j,k)=>path('M'+x+' '+j+'L'+b+' '+k)
  if(mode===2)return '<rect x="'+Math.min(x,b)+'" y="'+Math.min(a,d)+'" width="'+Math.abs(x-b)+'" height="'+Math.abs(a-d)+'" stroke="#ffd99b" stroke-width="2" fill="#ffcc8822"/>'
  if(mode===4)return join([0,.236,.382,.5,.618,.786,1],q=>seg(a+(d-a)*q,a+(d-a)*q)+labelAt(x,a+(d-a)*q-4,q))
  return seg(a,d)+(mode===3?seg(a+28,d+28):'')+(mode>4?labelAt(x,a-8,word||sig(+((z/y-1)*100).toFixed(2))+'%'):'')
 }
 function paint(){
  if(disposed||!el.isConnected)return
  svg.style.width=scale.width()+'px';svg.style.height=Math.max(0,el.clientHeight-scale.height())+'px'
  const lines=S.marks[key]||[]
  let markup=join(lines,mark)
  if(points.length>1)markup+=mark([7,points])
  if(start){
   const [x,y]=xy(start)
   if(ghost)markup+=mark([tool,...start,...ghost])
   markup+='<circle cx="'+x+'" cy="'+y+'" r="5" stroke="#403319" fill="#ffca78"/>'
  }
  svg.innerHTML=markup
  undo.disabled=!lines.length&&!start&&!points.length
 }
 function schedule(){if(!raf&&!disposed)raf=requestAnimationFrame(()=>{raf=0;paint()})}
 function clear(){
  start=ghost=null;points=[];pointer=null
  const hint=$("hint");if(hint)hint.textContent=penHelp[tool]
  svg.classList.toggle('drawing',!!tool&&showPens)
  paint()
 }
 function remember(mark){
  if(!pro||!showPens||!validMark(mark))return clear()
  const marks=S.marks[key]??=[]
  if(marks.length>=100){notice('На графике уже 100 рисунков. Удали последнюю отметку.');clear();return}
  marks.push(mark);save();clear()
 }
 svg.redraw=schedule;svg.resetPen=clear
 svg.undoMark=()=>{if(!start&&!points.length){S.marks[key]?.pop();save()}clear()}
 const value=e=>{
  const r=svg.getBoundingClientRect(),l=scale.coordinateToLogical(Math.max(0,Math.min(scale.width()-1,e.clientX-r.left))),p=series.coordinateToPrice(e.clientY-r.top)
  if(l==null||p==null)return null
  const j=Math.max(0,Math.min(data.length-1,Math.floor(l)))
  return [data[j].time+(l-j)*((data[j+1]?.time-data[j].time)||tf*60),+p.toPrecision(10)]
 }
 svg.onpointerdown=e=>{
  if(!pro||!showPens||!tool||!e.isPrimary||e.button!==0||pointer!=null||!scale.width())return
  e.preventDefault();pointer=e.pointerId;svg.setPointerCapture(pointer)
  if(!value(e)){clear();return}
  if(tool===7)points=[value(e)]
  else if(!start)start=value(e)
  schedule()
 }
 svg.onpointermove=e=>{
  if(!tool||!e.isPrimary||!value(e))return
  if(tool===7&&pointer===e.pointerId){
   const [x,y]=xy(points.at(-1)),r=svg.getBoundingClientRect()
   if(points.length<600&&Math.hypot(e.clientX-r.left-x,e.clientY-r.top-y)>2)points.push(value(e))
  }else if(start&&tool!==5)ghost=value(e)
  else return
  schedule()
 }
 svg.onpointercancel=clear
 svg.onpointerup=e=>{
  if(pointer!==e.pointerId)return
  const end=value(e);pointer=null;if(!end){clear();return}
  if(tool===7){
   if(points.length>1)remember([7,points])
   else clear()
  }else if(tool===5){
   clear();openNote(end,key,remember)
  }else{
   const [x,y]=xy(start),r=svg.getBoundingClientRect()
   if(Math.hypot(x+r.left-e.clientX,y+r.top-e.clientY)<4){
    $("hint").textContent='Начало отмечено. Нажми вторую точку или «Отменить».'
    paint()
   }else remember([tool,...start,...end])
  }
 }
 scale.subscribeVisibleLogicalRangeChange(schedule)
 const obs=new ResizeObserver(schedule);obs.observe(el)
 el.addEventListener('pointermove',schedule)
 el.addEventListener('pointerup',schedule)
 cleanup.push(()=>{disposed=true;svg.redraw=null;obs.disconnect();cancelAnimationFrame(raf);scale.unsubscribeVisibleLogicalRangeChange(schedule)})
 clear();schedule()
}

 for(const [i,t] of labels.entries())$("indicator").add(new Option(t,i));
 for(const [i,t] of pens.entries()){
   const b=document.createElement("button");
   b.type="button";b.dataset.pen=i;b.textContent=t;b.onclick=()=>setPen(i);$("pens").append(b);
 }
 $("terminal-btn").onclick=()=>{
   if(!pro)return;
   expanded=!expanded;rebuild();
 };
 $("draw").onclick=()=>draw(!showPens);
 $("undo").onclick=()=>svg.undoMark?.();
 $("indicator").onchange=e=>{if(expanded&&pro){osc=+e.target.value;rebuild()}};
 $("style").onclick=()=>{candle=!candle;rebuild()};
 $("volume").onclick=()=>{volume=!volume;bars?.applyOptions({visible:volume});toolbar()};
 const shell=root.querySelector(".ex-chart");
 function full(value){
   shell.classList.toggle("ex-expanded",value);
   $("full").setAttribute("aria-label",value?"Свернуть":"На весь экран");
   $("full").setAttribute("aria-pressed",String(value));
 }
 $("full").onclick=()=>full(!shell.classList.contains("ex-expanded"));
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!noteDialog.open&&shell.classList.contains("ex-expanded"))full(false)});
 $("csv").onclick=()=>{
   if(!expanded||!pro||!data.length)return;
   const content=["UTC,Open,High,Low,Close,VolumeBTC",...data.map(b=>[new Date(b.time*1000).toISOString(),b.open,b.high,b.low,b.close,b.volume].join(","))].join("\r\n");
   const url=URL.createObjectURL(new Blob([content],{type:"text/csv;charset=utf-8"}));
   const a=document.createElement("a");a.href=url;a.download="BTC-USD-"+tf+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
 };
 toolbar();
 return {tick,load:reload,sourceInterval,toggleDrawing(){if(pro)draw(!showPens)},
    reset(n,count){tf=n;for(const o of $("compare46").options)o.disabled=+o.value===tf;if(+$("compare46").value===tf)$("compare46").value="0";rangeBars=count||null;data=[];draw(false);setScope();dispose();$("legend").textContent="";$("ohlc").textContent="Загружаем свечи…";$("indicator").options[6].disabled=tf>=1440;if(tf>=1440&&osc===6){osc=0;$("indicator").value="0"}},
    hide(){full(false);draw(false);expanded=false;dispose();toolbar()},
    latest(){tv?.timeScale().scrollToRealTime()},
    zoom(dir){const scale=tv?.timeScale(),v=scale?.getVisibleLogicalRange();if(v)scale.setVisibleLogicalRange({from:v.to-Math.min(600,Math.max(10,(v.to-v.from)*(dir>0?.76:1.32))),to:v.to})}
 };
}
window.marketChart46=mount;
})();
