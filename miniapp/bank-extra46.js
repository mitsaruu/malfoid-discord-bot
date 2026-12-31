"use strict";
(() => {
  const fmt=n=>n.toLocaleString("ru-RU",{maximumFractionDigits:2});
  const date=t=>new Date(t*1000).toLocaleDateString("ru-RU");
  const el=(tag,cls,...items)=>{
    const node=document.createElement(tag);
    node.className=cls;
    node.append(...items);
    return node;
  };
  const row=(...a)=>el("div","m46row",...a);
  const line=t=>el("div","",t);
  const button=(t,fn)=>{
    const b=el("button","",t);
    b.type="button"; b.onclick=fn;
    return b;
  };
  function calculate({assets,earned,rates},amount){
    let w=0,i=0,current=0,next=null;
    for(const [limit,a,b] of rates){
      if(assets>=limit)w+=a;
      if(earned>=limit)current+=b;
      else if(b && next===null)next=limit-earned;
      i+=b*Math.min(amount,Math.max(0,earned+amount-limit));
    }
    const wealth=Math.floor(amount*w/100),income=Math.floor(i/100);
    return {wealth,income,net:amount-wealth-income,w,current,next};
  }

  // Card hardware, 3D turn gesture and color-picker rows taken from the supplied v45–46 demo.
  const bankIcons46={"nfc":"<svg aria-hidden=\"true\" class=\"lucide lucide-nfc\" xmlns=\"http://www.w3.org/2000/svg\" width=\"1em\" height=\"1em\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M6 8.32a7.43 7.43 0 0 1 0 7.36\" /> <path d=\"M9.46 6.21a11.76 11.76 0 0 1 0 11.58\" /> <path d=\"M12.91 4.1a15.91 15.91 0 0 1 .01 15.8\" /> <path d=\"M16.37 2a20.16 20.16 0 0 1 0 20\" /> </svg>","shield-check":"<svg aria-hidden=\"true\" class=\"lucide lucide-shield-check\" xmlns=\"http://www.w3.org/2000/svg\" width=\"1em\" height=\"1em\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\" /> <path d=\"m9 12 2 2 4-4\" /> </svg>","palette":"<svg aria-hidden=\"true\" class=\"lucide lucide-palette\" xmlns=\"http://www.w3.org/2000/svg\" width=\"1em\" height=\"1em\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z\" /> <circle cx=\"13.5\" cy=\"6.5\" r=\".5\" fill=\"currentColor\" /> <circle cx=\"17.5\" cy=\"10.5\" r=\".5\" fill=\"currentColor\" /> <circle cx=\"6.5\" cy=\"12.5\" r=\".5\" fill=\"currentColor\" /> <circle cx=\"8.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\" /> </svg>","gem":"<svg aria-hidden=\"true\" class=\"lucide lucide-gem\" xmlns=\"http://www.w3.org/2000/svg\" width=\"1em\" height=\"1em\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M10.5 3 8 9l4 13 4-13-2.5-6\" /> <path d=\"M17 3a2 2 0 0 1 1.6.8l3 4a2 2 0 0 1 .013 2.382l-7.99 10.986a2 2 0 0 1-3.247 0l-7.99-10.986A2 2 0 0 1 2.4 7.8l2.998-3.997A2 2 0 0 1 7 3z\" /> <path d=\"M2 9h20\" /> </svg>","trophy":"<svg aria-hidden=\"true\" class=\"lucide lucide-trophy\" xmlns=\"http://www.w3.org/2000/svg\" width=\"1em\" height=\"1em\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2\" /> <path d=\"M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2\" /> <path d=\"M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3\" /> <path d=\"M4 22h16\" /> <path d=\"M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z\" /> <path d=\"M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3\" /> </svg>","check":"<svg aria-hidden=\"true\" class=\"lucide lucide-check\" xmlns=\"http://www.w3.org/2000/svg\" width=\"1em\" height=\"1em\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M20 6 9 17l-5-5\" /> </svg>","lock":"<svg aria-hidden=\"true\" class=\"lucide lucide-lock\" xmlns=\"http://www.w3.org/2000/svg\" width=\"1em\" height=\"1em\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\" ry=\"2\" /> <path d=\"M7 11V7a5 5 0 0 1 10 0v4\" /> </svg>","x":"<svg aria-hidden=\"true\" class=\"lucide lucide-x\" xmlns=\"http://www.w3.org/2000/svg\" width=\"1em\" height=\"1em\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M18 6 6 18\" /> <path d=\"m6 6 12 12\" /> </svg>","search":"<svg aria-hidden=\"true\" class=\"lucide lucide-search\" xmlns=\"http://www.w3.org/2000/svg\" width=\"1em\" height=\"1em\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"m21 21-4.34-4.34\" /> <circle cx=\"11\" cy=\"11\" r=\"8\" /> </svg>"};
  const art=name=>{const span=el("span","bankIcon46");span.innerHTML=bankIcons46[name];span.setAttribute("aria-hidden","true");return span};
  const names=["Графит","Океан","Малахит","Аметист","Олигарх","Любимчик Малфоид"];
  function engraving(){
    const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
    svg.setAttribute("viewBox","0 0 410 240");svg.setAttribute("class","lineEngraving");svg.setAttribute("aria-hidden","true");
    const draw=(name,attrs)=>{const node=document.createElementNS(svg.namespaceURI,name);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));svg.append(node)};
    for(let k=0;k<35;k++)draw("ellipse",{cx:332+k*1.1,cy:93+k*.5,rx:42+k*4,ry:51+k*2.7,transform:`rotate(${k*2.3-35} 321 90)`,stroke:"currentColor","stroke-width":.75,opacity:.53,fill:"none"});
    draw("path",{d:"M315 97l22-24 22 24-22 28Z",stroke:"currentColor","stroke-width":1.6,fill:"none"});
    draw("path",{d:"M337 81q-1 16-14 16 13 1 14 20 1-19 14-20-13 0-14-16",fill:"currentColor"});
    return svg;
  }
  function cardScene46(s,send,playerName){
    const x=s.extra,skin=x.skins.includes(x.skin)?x.skin:0;
    const card=button("",()=>{});card.className="bank46card plastic46 bankSkin"+skin;
    card.setAttribute("aria-label","Повернуть игровую карту");card.setAttribute("aria-pressed","false");
    const lineRow=(...items)=>el("span","bankBetween46",...items);
    const front=el("span","bankFace",el("span","bankContents",engraving(),lineRow(el("b","cardBrand46","Malfoid"),art("nfc")),
      el("span","cardBal",el("small","","Доступно"),lineRow(el("b","",fmt(s.coins)),el("i","bankCoin46"))),
      lineRow(el("span","cardDigits","••••   ••••   ••••   0046"),el("span","contactChip")),lineRow(el("b","cardOwner46",(playerName||"Игрок").toLocaleUpperCase("ru-RU")),el("small","",names[skin]))));
    const back=el("span","bankFace reverse46",el("span","bankContents",el("span","stripe46"),lineRow(el("b","","Malfoid Bank"),art("shield-check")),
      lineRow(el("small","","Тип карты"),el("b","","Игровая")),lineRow(el("small","","В банке"),el("b","",fmt(Math.max(0,x.assets-s.coins-x.portfolio)))),lineRow(el("small","","Чистое состояние"),el("b","",fmt(x.net)))));
    card.replaceChildren(el("span","revolve46",front,back));
    let down=null,angle=0,skip=false;
    const rotate=(a,t=0)=>{card.style.setProperty("--yaw",a+"deg");card.style.setProperty("--tilt",t+"deg")};
    function turn(a){angle=a;card.classList.remove("dragCard");rotate(angle);card.setAttribute("aria-pressed",String(Math.abs(angle%360)===180))}
    card.onpointerdown=e=>{if(!e.isPrimary||e.button!==0)return;skip=false;down=[e.clientX,e.clientY];card.setPointerCapture(e.pointerId)};
    card.onpointermove=e=>{if(!down)return;const d=e.clientX-down[0];if(Math.abs(d)<4&&!skip)return;skip=true;card.classList.add("dragCard");rotate(angle+d/card.clientWidth*230,Math.max(-24,Math.min(24,(down[1]-e.clientY)*.18)))};
    card.onpointerup=e=>{if(!down)return;const d=e.clientX-down[0];down=null;turn(Math.abs(d)>card.clientWidth*.16?angle+Math.sign(d)*180:angle)};
    card.onpointercancel=card.onlostpointercapture=()=>{if(down){down=null;turn(angle)}};
    card.onclick=e=>{if(!skip||!e.detail)turn(angle+180);skip=false};
    card.onkeydown=e=>{if(["ArrowLeft","ArrowRight"].includes(e.key)){e.preventDefault();turn(angle+(e.key==="ArrowLeft"?-180:180))}};
    const dialog=el("dialog","bank46skinDialog");dialog.setAttribute("aria-label","Дизайн карты");
    const close=button("",()=>dialog.close());close.append(art("x"));close.setAttribute("aria-label","Закрыть");
    const choices=el("div","bank46skins");
    for(const id of [2,0,1,3,4,5]){
      const available=x.skins.includes(id),selected=id===skin;
      const choice=button("",()=>{dialog.close();if(available&&!selected)send("card",{id})});choice.className="chooseSkin";
      choice.setAttribute("aria-pressed",String(selected));choice.disabled=!available;
      choice.append(el("span","skinChip bankSkin"+id),el("b","",names[id]));
      if(id===3)choice.append(el("span","amethyst46",art("gem"),"Premium"));
      else if(!available)choice.append(el("small","",id===4?"Достижение":"Секретный"));
      if(!available||selected)choice.append(art(available?"check":"lock"));
      choices.append(choice);
    }
    dialog.append(row(el("h3","","Дизайн карты"),close),choices);
    const toggle=button("",()=>{if(!dialog.open){dialog.showModal();dialog.scrollTop=0;toggle.setAttribute("aria-expanded","true")}});
    toggle.append(art("palette"),"Сменить вид");toggle.className="bank46change";toggle.setAttribute("aria-haspopup","dialog");toggle.setAttribute("aria-expanded","false");
    dialog.onclose=()=>toggle.setAttribute("aria-expanded","false");
    return [card,el("div","bank46controls",row(el("small","","Нажми или потяни за край"),toggle),dialog)];
  }
  const rankLabels46={wealth:"Состояние",investors:"Инвесторы",traders:"Трейдеры",pets:"Питомцы",tax:"Налоги"};
  const rankMetrics46={wealth:"Чистое состояние",investors:"Вложено",traders:"Чистая прибыль",pets:"Доход в час",tax:"Уплачено налогов",count:"Количество питомцев",income:"Доход в час",xp:"Уровень в чате",balance:"Монеты"};
  function rankingScene46(s,options){
    const x=s.extra,panel=el("div","rankPanel"),tabs=el("nav","rankTabs46");tabs.setAttribute("aria-label","Категория рейтинга");
    const title=el("div","rankTitle"),score=el("div","scoreRank",art("trophy")),record=el("div","rankOwn46"),search=el("input","rankSearch46");
    search.type="search";search.placeholder="Найти участника";search.setAttribute("aria-label","Найти участника");
    title.append(score,record,el("label","rankSearchBox46",art("search"),search));
    const list=el("div","rankList"),petTabs=el("nav","rankTabs46 rankPetTabs46");petTabs.setAttribute("aria-label","Сортировка питомцев и игроков");
    const counter=el("small","rankCount46");let category="wealth",metric="income",players=null,loading=false,error="";const avatars=new Map();
    const makeTabs=(dict,selected,change)=>Object.entries(dict).map(([id,label])=>{const b=button(label,()=>change(id));b.className="bt";b.setAttribute("aria-pressed",String(id===selected));return b});
    function data(){
      if(category!=="pets"||metric==="count"){
        const raw=x.ranks?.[category]||[];
        return raw.map(([name,value,id,me,pos,level,premium,color,glow,total],i)=>({name:name||"Игрок",value,id,me:me===true,pos:Number.isInteger(pos)?pos:i+1,chat_level:level,premium:premium===true,display_color:color,glow:glow===true,total}));
      }
      if(!players)return [];
      const participants=players.map(p=>{const val=metric==="xp"?p.xp:p[metric];let value;try{value=BigInt(val??0)}catch{value=0n}return {...p,value}});
      participants.sort((a,b)=>a.value===b.value?a.name.localeCompare(b.name,"ru-RU"):a.value>b.value?-1:1);
      return participants.map((p,i)=>({...p,pos:i+1,total:participants.length}));
    }
    function member(v){
      const hue=/^#[\da-f]{6}$/i.test(v.display_color||"")?v.display_color:v.premium?"#bfb0ff":"#e2efe9";
      const name=el("b","rankMemberName46"+(v.glow===true?" rankPrism46":""),v.name);
      name.style.setProperty("--shine",hue);name.style.color=hue;
      const line=el("span","rankMemberLine46",name);
      if(v.premium===true)line.append(el("span","rankMemberPro46",art("gem"),"Premium"));
      return line
    }
    function avatar(v){
      const initial=el("span","disc46",Array.from(v.name.trim())[0]?.toLocaleUpperCase("ru-RU")||"?");
      if(v.id&&options.avatarFor){
        if(!avatars.has(v.id))avatars.set(v.id,Promise.resolve(options.avatarFor(v.id)).catch(()=>null));
        avatars.get(v.id).then(blob=>{if(!(blob instanceof Blob)||!initial.isConnected)return;const url=URL.createObjectURL(blob),img=el("img","rankAvatar46");img.alt="";img.onload=()=>URL.revokeObjectURL(url);img.onerror=()=>{URL.revokeObjectURL(url);img.remove()};img.src=url;initial.append(img)});
      }
      return initial
    }
    function amount(v,key){
      const number=el("strong","rankNumber46");
      if(key!=="count"&&key!=="xp")number.append(el("i","bankCoin46"));
      number.append(fmt(key==="xp"?(v.chat_level??v.value):v.value));return number
    }
    function detail(v,key,caption){
      if(v.me===true&&options.openSelf){options.openSelf();return}
      const dialog=el("dialog","bankRankDialog46");dialog.setAttribute("aria-label","Участник рейтинга");
      const close=button("Закрыть",()=>dialog.close());close.className="bt";
      dialog.append(row(avatar(v),member(v)),el("small","",v.chat_level!=null?"Уровень "+fmt(v.chat_level):"Участник"),row(el("small","",caption),amount(v,key)),row("Место",el("b","","№ "+v.pos)));
      if(v.id&&options.openPeer){const profile=button("Витрина игрока",()=>{dialog.close();options.openPeer(v.id)});profile.className="bt";dialog.append(profile)}dialog.append(close);
      dialog.onclose=()=>dialog.remove();dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close()});panel.append(dialog);dialog.showModal()
    }
    function draw(){
      const values=data(),key=category==="pets"?metric:category,caption=rankMetrics46[key],me=values.find(v=>v.me===true);
      counter.textContent=(values[0]?.total??values.length)+" участников";
      score.replaceChildren(art("trophy"),el("b","",me?"№ "+me.pos:"—"));
      record.replaceChildren(el("b","","Твоё место"),el("small","",!me?"Нет подтверждённого места в списке":caption+" · "+fmt(key==="xp"?(me.chat_level??me.value):me.value)));
      const heading=row(el("small","","Игрок"),el("small","",caption));heading.className="rankHeading46";
      list.replaceChildren(heading);
      if(category==="pets"&&metric!=="count"&&loading){list.append(el("p","","Загружаем рейтинг…"));return}
      if(category==="pets"&&metric!=="count"&&error){list.append(row(el("small","",error),button("Повторить",load)));return}
      const q=search.value.trim().toLocaleLowerCase("ru-RU"),max=Math.max(1,Number(values[0]?.value??1));let found=0;
      values.forEach(v=>{
        if(!v.name.toLocaleLowerCase("ru-RU").includes(q))return;found++;
        const bar=el("div", "rankMark",el("div",""));bar.firstChild.style.width=Math.max(1,Math.min(100,Number(v.value)/max*100))+"%";
        const info=el("div","contactText",member(v),el("small","",(v.me===true?"Ты · ":"")+(v.chat_level!=null?"Уровень "+fmt(v.chat_level):"Участник")));
        const entry=button("",()=>detail(v,key,caption));entry.className="rankPerson bt"+(v.me===true?" myself":"");
        const arrow=el("span","rankChevron46");arrow.innerHTML='<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>';arrow.setAttribute("aria-hidden","true");
        entry.append(el("span","rankNo",String(v.pos)),avatar(v),info,bar,amount(v,key),arrow);
        if(Array.isArray(v.pets)&&v.pets.length)entry.title="Лучшие питомцы: "+v.pets.map(p=>p.name+" · ур. "+p.level).join(", ");
        list.append(entry);
      });
      if(!found)list.append(el("p","noRank",values.length?"Игрок не найден":"Нет данных"));
    }
    async function load(){
      if(!options.loadPlayers||loading)return;
      loading=true;error="";draw();
      try{const response=await options.loadPlayers();if(!Array.isArray(response?.players))throw new Error();players=response.players.filter(p=>p&&typeof p.name==='string');}
      catch{error="Не удалось загрузить рейтинг игроков."}
      finally{loading=false;draw()}
    }
    function switchTab(id){category=id;redrawTabs();draw();if(id==="pets"&&metric!=="count"&&!players)void load()}
    function switchMetric(id){metric=id;redrawTabs();draw();if(id!=="count"&&!players)void load()}
    function redrawTabs(){tabs.replaceChildren(...makeTabs(rankLabels46,category,switchTab));petTabs.hidden=category!=="pets";petTabs.replaceChildren(...makeTabs({income:"Доход",count:"Количество",xp:"Уровень в чате",balance:"Монеты"},metric,switchMetric))}
    search.oninput=draw;redrawTabs();draw();panel.append(row(el("h3","","Рейтинг участников"),counter),tabs,petTabs,title,list,el("small","","Рейтинг по данным сервера. Кредитная история видна только владельцу."));
    return panel;
  }

  const colors=["#39435b","#196595","#116455","#6547a3","#966421","#9e426a"];
  const labels={wealth:"Состояние",investors:"Инвесторы",pets:"Питомцы",traders:"Трейдеры",tax:"Налогоплательщики",
    total:"Сборы",burn:"Выведено",tournament:"Турниры",events:"События",help:"Новички",bank:"Направлено в банк",
    free:"Свободный резерв",lendable:"Доступно для кредитов",pending:"Остаток округления",
    income:"Налог на доход",shop:"НДС",market:"Пошлины",exchange:"Биржа",poker:"Покер"};
  // Economy uses the same Lucide symbols and hierarchy as the reference, with actual ledger values.
  const ecoGlyphs46={
    activity:'<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/>',
    users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M16 3.128a4 4 0 0 1 0 7.744M22 21v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4"/>',
    wallet:'<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    'shopping-bag':'<path d="M16 10a4 4 0 0 1-8 0M3.103 6.034h17.794M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z"/>',
    coins:'<path d="M13.744 17.736a6 6 0 1 1-7.48-7.48M15 6h1v4m-9.866 4.768.866-.5 2 3.464"/><circle cx="16" cy="8" r="6"/>',
    'shopping-basket':'<path d="m15 11-1 9m5-9-4-7M2 11h20m-18.5 0 1.6 7.4a2 2 0 0 0 2 1.6h9.8a2 2 0 0 0 2-1.6l1.7-7.4M4.5 15.5h15M5 11l4-7m0 7 1 9"/>',
    'arrow-right-left':'<path d="m16 3 4 4-4 4M20 7H4m4 14-4-4 4-4M4 17h16"/>',
    landmark:'<path d="M10 18v-7M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949zM14 18v-7M18 18v-7M3 22h18M6 18v-7"/>',
    store:'<path d="M15 21v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5M17.774 10.31a1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.451 0 1.12 1.12 0 0 0-1.548 0 2.5 2.5 0 0 1-3.452 0 1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.77-3.248l2.889-4.184A2 2 0 0 1 7 2h10a2 2 0 0 1 1.653.873l2.895 4.192a2.5 2.5 0 0 1-3.774 3.244zM4 10.95V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.05"/>',
    calculator:'<rect width="16" height="20" x="4" y="2" rx="2"/><path d="M8 6h8m0 8v4M16 10h.01m-4 0h.01m-4 0h.01M12 14h.01M8 14h.01M12 18h.01M8 18h.01"/>',
    receipt:'<path d="M12 17V7M16 8h-6a2 2 0 0 0 0 4h4a2 2 0 0 1 0 4H8M4 3a1 1 0 0 1 1-1l3 2 4-2 4 2 3-2a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1l-3-2-4 2-4-2-3 2a1 1 0 0 1-1-1z"/>',
    'calendar-days':'<path d="M8 2v3M16 2v3M3 9h18M8 13h.01M12 13h.01M16 13h.01M8 17h.01M12 17h.01M16 17h.01"/><rect x="3" y="3" width="18" height="18" rx="2"/>',
    history:'<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5M12 7v5l4 2"/>',
    'arrow-up-right':'<path d="M7 7h10v10M7 17 17 7"/>','arrow-down-left':'<path d="M17 7 7 17M17 17H7V7"/>','chevron-right':'<path d="m9 18 6-6-6-6"/>',inbox:'<path d="M22 12h-6l-2 3h-4l-2-3H2M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>'};
  const ecoIcon=(name,cls="",tone="")=>{const span=el("span",cls);span.setAttribute("aria-hidden","true");if(tone)span.style.setProperty("--ecoTint",tone);span.innerHTML='<svg class="lucide lucide-'+name+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">'+ecoGlyphs46[name]+'</svg>';return span;};
  const ecoValid=n=>typeof n==="number"&&Number.isFinite(n),ecoFmt=n=>ecoValid(n)?fmt(n):"—",ecoSign=n=>ecoValid(n)?(n>0?"+":"")+fmt(n):"—",ecoPct=n=>ecoValid(n)?ecoSign(n)+"%":"—",ecoWeek=t=>ecoValid(t)?new Date((t-1)*1000).toLocaleDateString("ru-RU",{day:"numeric",month:"short",timeZone:"Europe/Moscow"}):"—",ecoDay=t=>ecoValid(t)?new Date(t*1000).toLocaleDateString("ru-RU",{day:"numeric",month:"short",year:"numeric",timeZone:"Europe/Moscow"}):"—";
  const ecoTiny=t=>el("small","",t),ecoMoney=n=>el("b","ecoCoinText46",el("i","bankCoin46"),ecoFmt(n)),ecoNumber=(v,cls="")=>el("strong","finNumber46 "+cls,v),ecoLine=(label,value,divider=true)=>el("div","ecoLine46"+(divider?" ecoDivider46":""),typeof label==="string"?el("span","",label):label,typeof value==="string"?el("b","",value):value),ecoHead=(icon,title,extra=null)=>el("div","ecoHead46",el("div","ecoHeadText46",ecoIcon(icon),el("h2","",title)),...(extra?[extra]:[])),ecoBoard=(icon,title,parts,extra=null,cls="")=>el("div","finBoard46 "+cls,ecoHead(icon,title,extra),...parts),ecoAction=(label,fn,icon="arrow-up-right",cls="")=>{const b=button(label,fn);b.className="ecoAction46 "+cls;if(icon)b.append(ecoIcon(icon));return b;};
  const ecoTones46=["#9de4c4","#b5a9f6","#f2c17d","#80c9f7"],ecoKinds46=["Вывод из игры","Турниры","События и банк","Помощь новичкам"],ecoShares46=[50,25,15,10];
  function treasuryAllocation46(x){
    const t=x.treasury||{},total=ecoValid(t.total)&&t.total>=0?t.total:null;
    const parts=total===null?[null,null,null,null]:[Math.floor(total/2),Math.floor(total/4),Math.floor(total/10)+Math.floor(total/20),Math.floor(total/10)],pending=total===null?null:total-parts.reduce((a,b)=>a+b,0);
    const bar=el("div","ecoTreasuryBar46");bar.setAttribute("role","img");bar.setAttribute("aria-label",total?"Начислено по долям распределения":"Пока нет начисленных сборов");
    parts.forEach((n,i)=>{const part=el("span","");part.style.background=ecoTones46[i];part.style.width=total?(n/total*100)+"%":"0%";bar.append(part)});
    if(pending>0){const remainder=el("span","ecoRemainder46");remainder.style.width=pending/total*100+"%";bar.append(remainder)}
    const lines=ecoKinds46.map((name,i)=>{const dot=el("i","ecoDot46");dot.style.background=ecoTones46[i];return ecoLine(el("span","ecoAllocationLabel46",dot,name+" · "+ecoShares46[i]+"%"),ecoFmt(parts[i]),false)});
    const note=total===null?"Данные о распределении пока недоступны.":total===0?"Пока сборов нет. Указаны установленные доли.":"Начислено со всех сборов до вычета расходов.";
    const balances=total!==null&&[t.tournament,t.events,t.help].every(ecoValid)&&(t.tournament!==parts[1]||t.events!==Math.floor(total/10)||t.help!==parts[3])?ecoTiny("Остатки после выплат: турниры "+fmt(t.tournament)+", события "+fmt(t.events)+", помощь "+fmt(t.help)+". В банк направлено "+ecoFmt(t.bank)+"."):null;
    return ecoBoard("landmark","Распределение сборов",[bar,...lines,...(pending>0?[ecoLine("Остаток округления",fmt(pending),false)]:[]),ecoTiny(note),...(balances?[balances]:[])],ecoMoney(total),"ecoAllocation46");
  }
  function economyFeeLedger46(x){
    const entries=Array.isArray(x.fee_entries)?x.fee_entries.filter(r=>Array.isArray(r)&&ecoValid(r[0])&&typeof r[1]==="string"&&ecoValid(r[2])&&r[2]>0):null,expenses=Array.isArray(x.expenses)?x.expenses.filter(r=>Array.isArray(r)&&ecoValid(r[0])&&ecoValid(r[3])&&r[3]>0):[];
    const empty=msg=>el("div","finEmpty46",ecoIcon("inbox","ecoInbox46"),el("b","","Здесь пока пусто"),ecoTiny(msg));
    const rowEntry=(name,detail,n,negative=false)=>el("div","finEntry46",ecoIcon(negative?"arrow-up-right":"arrow-down-left","ecoMetricIcon46",negative?"#f2c17d":"#9de4c4"),el("div","ecoEntryText46",el("b","",name),ecoTiny(detail)),el("b","finDelta46 "+(negative?"ecoNegative46":"ecoPositive46"),ecoSign(n)));
    const fees=entries?.length?[...entries.map(([at,k,n])=>rowEntry(labels[k]||k,ecoDay(at)+" · За день (МСК)",n))]:entries? [empty("Новые поступления появятся в этом списке.")]:Array.isArray(x.fees)&&x.fees.length?[ecoTiny("История по датам недоступна. Суммы сборов по видам:"),...x.fees.map(([k,n])=>ecoLine(labels[k]||k,ecoFmt(n)))]:[empty("История поступлений по датам не получена.")];
    return ecoBoard("history","Распределённые сборы",[...fees,...(expenses.length?[el("h3","ecoExpenseHeading46","Расходы резервов"),...expenses.map(([at,fund,why,n])=>rowEntry(why||labels[fund]||fund,ecoDay(at)+" · "+(labels[fund]||fund),-n,true))]:[])],null,"ecoFeeLedger46");
  }
  const ecoWeeks=x=>Array.isArray(x.weeks)?x.weeks.filter(w=>ecoValid(w?.end)).slice().sort((a,b)=>b.end-a.end):[];
  const ecoBasketDelta=(last,prev)=>ecoValid(last?.basket)&&last.basket>0&&ecoValid(prev?.basket)&&prev.basket>0?100*(last.basket/prev.basket-1):null;
  let ecoPeriod46=1;
  function economyBasket46(x){
    const board=ecoBoard("shopping-basket","Стоимость корзины",[],ecoTiny("В монетах"),"ecoBasket46"),weeks=ecoWeeks(x),history=new Map();
    for(const w of [...weeks,...(Array.isArray(x.basket_history)?x.basket_history:[])])if(ecoValid(w?.end)&&!history.has(w.end))history.set(w.end,w);
    const all=[...history.values()].sort((a,b)=>a.end-b.end),latest=weeks[0]||all.at(-1),content=el("div","ecoBasketContent46");board.append(content);
    function range(i){ecoPeriod46=i;const count=[2,5,14,53][i],window=latest?all.filter(w=>w.end>=latest.end-(count-1)*604800&&w.end<=latest.end):[],valid=window.filter(w=>ecoValid(w.basket)&&w.basket>0),first=valid[0],last=valid.at(-1),trend=first&&last?last.basket-first.basket:null,tint=trend<0?"#ffa299":"#9ce4bf";
      const value=ecoNumber(last?fmt(last.basket):"—","ecoBasketValue46"),diff=el("span","ecoBasketDiff46",first&&last&&valid.length>1?ecoPct(100*(last.basket/first.basket-1)):"—"),when=ecoTiny(last?ecoWeek(last.end):"—");diff.style.color=tint;const head=el("div","ecoBasketHead46",el("div","ecoBasketNumbers46",value,diff),when);const graph=el("div","finGraph46"),dates=el("div","ecoBasketDates46");
      if(valid.length){
        const lo=Math.min(...valid.map(w=>w.basket)),hi=Math.max(...valid.map(w=>w.basket)),start=window[0].end,end=window.at(-1).end,duration=Math.max(1,end-start),points=valid.map(w=>({x:12+616*(end===start?.5:(w.end-start)/duration),y:hi===lo?89:151-123*(w.basket-lo)/(hi-lo),w}));
        const svg=(tag,attrs)=>{const n=document.createElementNS("http://www.w3.org/2000/svg",tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n};
        const plot=svg("svg",{viewBox:"0 0 640 182",preserveAspectRatio:"none","aria-hidden":"true"}),defs=svg("defs",{}),shade=svg("linearGradient",{id:"ecoBasketTint46",x1:"0",x2:"0",y1:"0",y2:"1"});shade.append(svg("stop",{"stop-color":tint,"stop-opacity":.29}),svg("stop",{offset:1,"stop-color":tint,"stop-opacity":.01}));defs.append(shade);plot.append(defs);for(const y of [28,69,110,151])plot.append(svg("path",{d:`M12 ${y}H628`,fill:"none",stroke:"#38453f","stroke-dasharray":"4 6"}));
        const segments=[];for(const p of points){const segment=segments.at(-1);if(!segment||p.w.end-segment.at(-1).w.end>604800)segments.push([p]);else segment.push(p)}
        for(const segment of segments.filter(a=>a.length>1)){const curve="M"+segment.map(p=>`${p.x} ${p.y}`).join(" L");plot.append(svg("path",{d:curve+` V182 H${segment[0].x} Z`,fill:"url(#ecoBasketTint46)"}),svg("path",{d:curve,stroke:tint,"stroke-width":2.6,fill:"none","stroke-linecap":"round","stroke-linejoin":"round","vector-effect":"non-scaling-stroke"}))}
        graph.append(plot);graph.style.setProperty("--graphTint",tint);const pins=points.map((point,j)=>{const pin=button("",()=>inspect(j));pin.className="finPin46"+(j===points.length-1?" hot":"");pin.style.left=point.x/6.4+"%";pin.style.top=point.y/1.82+"%";pin.setAttribute("aria-label",ecoWeek(point.w.end)+" · "+fmt(point.w.basket)+" монет");pin.onfocus=()=>inspect(j);graph.append(pin);return pin});
        function inspect(i){const p=points[i];if(!p)return;value.textContent=fmt(p.w.basket);when.textContent=ecoWeek(p.w.end);diff.textContent=valid.length>1?ecoPct(100*(p.w.basket/first.basket-1)):"—";pins.forEach((pin,j)=>pin.classList.toggle("hot",i===j))}
        graph.onpointermove=e=>{const rect=graph.getBoundingClientRect(),x=(e.clientX-rect.left)*640/rect.width;let j=0;for(let i=1;i<points.length;i++)if(Math.abs(points[i].x-x)<Math.abs(points[j].x-x))j=i;inspect(j)};graph.onpointerleave=()=>inspect(points.length-1);
        const labels=window.length<=5?window:[window[0],window[Math.floor(window.length/2)],window.at(-1)];for(const w of labels){const label=ecoTiny(ecoWeek(w.end));label.style.left=(12+616*(end===start?.5:(w.end-start)/duration))/6.4+"%";dates.append(label)}
      }else graph.append(el("div","ecoGraphEmpty46",ecoIcon("shopping-basket","ecoInbox46"),el("b","","Пока мало сопоставимых продаж"),ecoTiny("График появится после оценки корзины.")));
      const tabs=el("div","basketRange46",...["Неделя","Месяц","3 месяца","Год"].map((label,j)=>{const b=button(label,()=>range(j));b.setAttribute("aria-pressed",String(j===i));return b}));content.replaceChildren(head,graph,dates,tabs,ecoTiny(!valid.length?"Нет оценок за выбранный период.":window.length<count?"Итоги по неделям. Показан весь доступный период.":valid.length<window.length?"Недели без сопоставимых продаж не соединяются на графике.":"Итоги по неделям. Изменение с начала периода."));}
    range(ecoPeriod46);return board;
  }
  function economyForecast46(x,go,detail=false){const [latest,prior]=ecoWeeks(x),delta=ecoValid(latest?.demand)&&ecoValid(prior?.demand)?latest.demand-prior.demand:null,basket=ecoBasketDelta(latest,prior),rate=ecoValid(latest?.rate)?latest.rate:null;
    const headline=delta===null?"Недостаточно данных":delta>0?"Спрос вырос":delta<0?"Спрос снизился":"Спрос без изменений",parts=[ecoNumber(headline),ecoTiny(latest?"За последнюю полную неделю купили "+ecoFmt(latest.demand)+" предметов оформления."+(prior?" За предыдущую купили "+ecoFmt(prior.demand)+".":""):"Пока нет завершённых недель."),ecoLine("Недельное изменение корзины",basket===null?"Мало данных":ecoPct(basket)),ecoLine("Сигнал пересмотра",ecoPct(rate))];
    if(detail)parts.push(ecoTiny("Пересмотр по понедельникам. Корзина — медианы пяти видов питомцев 1-го уровня; нужно не менее пяти сопоставимых чистых продаж каждого вида. Сигнал изменения цены не означает общий процент от базы. Пересмотр отдельных товаров ограничен ±2% за неделю и ±15% от базовой цены."),ecoAction("Открыть магазин",()=>document.querySelector('[data-route46="shop"]')?.click(),null,"ecoPrimary46"));else parts.push(ecoAction("Прогноз цен",()=>go("forecast")));
    return ecoBoard("store","Цены на оформление",parts,el("span","ecoChip46","Сигнал "+ecoPct(rate)),"ecoForecast46");
  }
  function economyFlow46(x,go){const [latest]=ecoWeeks(x),flow=ecoValid(latest?.mint)&&ecoValid(latest?.spent)?latest.mint-latest.spent:null;const max=Math.max(1,ecoValid(latest?.mint)?latest.mint:0,ecoValid(latest?.spent)?latest.spent:0),amount=(label,n,cls)=>{const p=el("progress",cls);p.max=max;p.value=ecoValid(n)?Math.max(0,n):0;return el("div","ecoFlowStep46",ecoLine(ecoTiny(label),ecoFmt(n),false),p)};return ecoBoard("arrow-right-left","Движение монет",[ecoNumber(ecoSign(flow),flow<0?"ecoNegative46":"ecoPositive46"),ecoTiny(latest?"За неделю по "+ecoWeek(latest.end):"Нет завершённых недель"),amount("Выпущено",latest?.mint,"ecoMint46"),amount("Выведено",latest?.spent,"ecoSpent46"),ecoLine("Всего в экономике",ecoFmt(x.mass)),ecoLine("Личные сборы",ecoMoney(x.personal_fees)),ecoAction("Перейти в казну",()=>go("treasury"))],null,"ecoFlow46")}
  function economySummary46(x,go){const [latest,prior]=ecoWeeks(x),delta=ecoBasketDelta(latest,prior),signal=delta===null?"Мало сопоставимых продаж":delta>0?"Цены растут":delta<0?"Цены снижаются":"Цены стабильны",cell=(label,n,icon,i)=>el("div","finCell46",el("div","ecoCellHead46",ecoTiny(label),ecoIcon(icon,"ecoMetricIcon46",ecoTones46[i])),ecoNumber(ecoFmt(n)));const heading=el("div","ecoHeading46",el("div","ecoHeadingMain46",ecoIcon("activity"),el("b","",signal),el("span","ecoChip46",delta===null?"Сравнение недоступно":ecoPct(delta))),ecoTiny(latest?"Неделя по "+ecoWeek(latest.end):"Нет завершённых недель"));return [heading,el("div","finMetrics46",cell("Активные игроки",latest?.users,"users",0),cell("Медианный доход",latest?.income,"wallet",1),cell("Оборот рынка",latest?.turn,"shopping-bag",2),cell("Монет на игрока",latest?.users>0&&ecoValid(x.mass)?Math.round(x.mass/latest.users):null,"coins",3)),el("div","finWide46",economyBasket46(x),economyFlow46(x,go),treasuryAllocation46(x),economyForecast46(x,go))]}
  function economyTaxes46(x,go){if(!ecoValid(x.assets)||!ecoValid(x.earned)||!Array.isArray(x.rates)||!x.rates.length||!x.rates.every(r=>Array.isArray(r)&&r.length===3&&r.every(n=>ecoValid(n)&&n>=0)))return [ecoBoard("calculator","Калькулятор налогов",[ecoTiny("Актуальные данные для расчёта не получены. Обнови страницу.")])];const fields=[['Состояние',x.assets],['Заработок за 24 часа',x.earned],['Новый доход',100000]].map(([label,value])=>{const input=el("input","");Object.assign(input,{type:"number",min:0,max:1e12,step:1,value:ecoValid(value)?value:"",required:true});input.setAttribute("aria-label",label);return {input,label:el("label","ecoInput46",ecoTiny(label),input)}}),withheld=el("b","","—"),net=ecoNumber("—","ecoTaxOut46"),output=el("div","ecoNet46",ecoTiny("На руки"),net);net.setAttribute("aria-live","polite");const calc=()=>{if(fields.some(f=>!f.input.checkValidity()||!Number.isSafeInteger(f.input.valueAsNumber))){withheld.textContent="—";net.textContent="Проверь сумму";return}const [assets,earned,amount]=fields.map(f=>f.input.valueAsNumber),c=calculate({...x,assets,earned},amount);withheld.textContent=fmt(c.wealth+c.income);net.textContent=fmt(c.net)};fields.forEach(f=>f.input.oninput=calc);calc();const current=calculate(x,0),max=x.rates.reduce((n,r)=>n+r[1]+r[2],0);return [ecoBoard("calculator","Калькулятор налогов",[...fields.map(f=>f.label),el("div","ecoTaxWithheld46 ecoLine46 ecoDivider46",el("span","","Удержат"),withheld),output],null,"ecoTaxCalc46"),el("div","m46stack",ecoBoard("receipt","Личные ставки",[ecoLine("На состояние",current.w+"%"),ecoLine("На доход сейчас",current.current+"%"),ecoLine("Предельная ставка",max+"%"),ecoTiny("Состояние учитывает кошелёк, банк и портфель. Налог на доход применяется по частям. НДС входит в цену оформления. Пошлина продавца составляет 3%.")]),ecoAction("Сборы в казне",()=>go("treasury"),"chevron-right"))]}
  function economyWeekly46(x){const weeks=ecoWeeks(x);return ecoBoard("calendar-days","Итоги недель",weeks.length?weeks.map(w=>ecoLine(el("div","ecoEntryText46",el("b","",ecoWeek(w.end)),ecoTiny("Покупок оформления · "+ecoFmt(w.demand))),ecoMoney(ecoValid(w.basket)&&w.basket>0?w.basket:null))):[ecoTiny("Пока нет завершённых недель.")])}
  const pages={overview:"Обзор",economy:"Экономика",treasury:"Казна",taxes:"Налоги",ranks:"Участники",archive:"Архив",forecast:"Прогноз цен"};
  function render(s,send,key,go,options={}){
    const x=s.extra,root=el("div","m46stack");
    if(!x)return root;
    const body=el("div","m46box");
    root.append(body);
    function draw(page){
      body.replaceChildren();
      const add=(...items)=>body.append(...items);
      const title=t=>add(el("h3","",t));
      const metric=(t,v)=>add(row(t,el("b","",fmt(v))));
      if(page==="Обзор"){
        add(...cardScene46(s,send,options.playerName));
        metric("Активы",x.assets);metric("Портфель по последним сделкам",x.portfolio);
        title("Автопополнение после налогов");
        if(!s.goals.length)add(line("Создай цель для автоматических отчислений."));
        for(const g of s.goals){
          const p=el("input",""),color=el("select","");
          Object.assign(p,{type:"number",min:0,max:100,required:true,value:g.pct});
          p.setAttribute("aria-label",g.name+" · процент");
          color.setAttribute("aria-label","Цвет цели");
          colors.forEach((v,i)=>color.add(new Option(["Графит","Океан","Лес","Сирень","Золото","Роза"][i],i)));
          color.value=g.color;color.hidden=!s.premium;
          const name=line(g.name);name.style.borderLeft="6px solid "+colors[g.color];name.style.paddingLeft="8px";
          add(name,row(p,"%",color,button("Сохранить",()=>p.reportValidity()&&send("allocate",{id:g.id,pct:p.valueAsNumber,color:s.premium?Number(color.value):0}))),
            row(...[0,5,10,15,25,50].map(n=>button(n?n+"%":"Выкл.",()=>p.value=n))));
        }
        for(const a of s.accounts.filter(a=>!a.bond))add(row(fmt(a.n)+" · "+date(a.due),
          button(a.renew?"Отключить продление":"Продлевать по новой ставке",()=>send("renew",{id:a.id,enabled:!a.renew}))));
      }else if(page==="Налоги"){
        body.className="finWide46 ecoEqual46 ecoReference46";add(...economyTaxes46(x,go));
      }else if(page==="Казна"){
        body.className="finWide46 ecoEqual46 ecoReference46";add(treasuryAllocation46(x),economyFeeLedger46(x));
      }else if(page==="Прогноз цен"){
        body.className="finWide46 ecoEqual46 ecoReference46";add(economyBasket46(x),el("div","m46stack",economyForecast46(x,go,true),economyWeekly46(x)));
      }else if(page==="Экономика"){
        body.className="m46stack ecoReference46";add(...economySummary46(x,go));
      }else if(page==="Участники"){
        body.className="m46stack";
        add(rankingScene46(s,options));
      }else{
        body.className="finBoard46";
        title("Архив договоров");
        if(!Array.isArray(x.archive)){add(line("Данные архива не получены."));return}
        if(!x.archive.length)add(el("div","finEmpty46",art("lock"),el("b","","Закрытых договоров пока нет."),el("small","","Здесь появятся вклады и облигации после закрытия.")));
        for(const [at,n,paid,bond] of x.archive)add(el("div","finEntry46",art("check"),el("div","rankOwn46",el("b","",bond?"Облигации":"Вклад"),el("small","",date(at)+" · Выплачено процентов "+fmt(paid))),el("b","finDelta46",fmt(n)+" мон.")));
      }
    }
    draw(pages[key]);
    return root;
  }
  globalThis.BankExtra46={render,calculate,pages};
})();
