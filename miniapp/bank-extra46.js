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
  const names=["Графит","Океан","Лес","Аметист · Premium","Олигарх","Любимчик Малфоид"];
  const colors=["#39435b","#196595","#116455","#6547a3","#966421","#9e426a"];
  const labels={wealth:"Состояние",investors:"Инвесторы",pets:"Питомцы",traders:"Трейдеры",tax:"Налогоплательщики",
    total:"Сборы",burn:"Выведено",tournament:"Турниры",events:"События",help:"Новички",bank:"Направлено в банк",
    free:"Свободный резерв",lendable:"Доступно для кредитов",pending:"Остаток округления",
    income:"Налог на доход",shop:"НДС",market:"Пошлины",exchange:"Биржа",poker:"Покер"};
  function basketChart(weeks){
    const data=weeks.filter(w=>Number.isFinite(w.basket)&&w.basket>0).slice().reverse();
    if(data.length<2)return line("График появится после двух недель с данными о ценах.");
    const low=Math.min(...data.map(x=>x.basket)),high=Math.max(...data.map(x=>x.basket));
    const graph=el("div","bank46chart");
    const note=line("");
    const svg=(tag,attrs)=>{
      const node=document.createElementNS("http://www.w3.org/2000/svg",tag);
      for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));
      return node;
    };
    const plot=svg("svg",{viewBox:"0 0 640 154",role:"img","aria-label":"Стоимость корзины по неделям"});
    const points=data.map((w,i)=>[10+620*i/(data.length-1),high===low?77:141-128*(w.basket-low)/(high-low)]);
    const read=i=>note.textContent=date(data[i].end)+"  ·  "+fmt(data[i].basket)+" мон.   "+(i?"  /  "+fmt((data[i].basket/data[0].basket-1)*100)+"% с начала периода":"");
    for(const y of [13,45,77,109,141])plot.append(svg("path",{d:"M10 "+y+"H630",stroke:"#395445","stroke-dasharray":"4 7"}));
    plot.append(svg("polygon",{points:"10,150 "+points.join(" ")+" 630,150",fill:"#90ecc51c"}),svg("polyline",{points:points.join(" "),stroke:"#94e7c2","stroke-width":2.5,fill:"none"}));
    points.forEach(([cx,cy],i)=>{
      const dot=svg("circle",{cx,cy,r:i===points.length-1?6:4,stroke:"#0b1711",fill:"#a0edc9",tabindex:0,"aria-label":date(data[i].end)+" · "+fmt(data[i].basket)});
      dot.onfocus=dot.onpointerenter=dot.onclick=()=>read(i);plot.append(dot);
    });
    read(data.length-1);graph.append(note,plot,row(line(date(data[0].end)),line(date(data.at(-1).end))));
    return graph;
  }
  const pages={overview:"Обзор",economy:"Экономика",treasury:"Казна",taxes:"Налоги",ranks:"Участники",archive:"Архив"};
  function render(s,send,key){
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
        let reverse=false;
        const card=button("",()=>{reverse=!reverse;fillCard()});
        function fillCard(){
          card.replaceChildren(row(el("b","","MALFOID"),el("span","",names[x.skin])),
            el("span","bank46chip",""),el("strong","",fmt(reverse?x.net:s.coins)+" мон."),
            row(el("span","",reverse?"Чистое состояние":"В кошельке"),el("span","","••••  0046")));
          card.setAttribute("aria-pressed",String(reverse));
        }
        fillCard();
        card.className="bank46card";
        card.style.setProperty("--skin",colors[x.skin]);
        card.setAttribute("aria-label","Показать баланс или чистое состояние");
        card.onpointermove=e=>{
          if(e.pointerType==="touch"&&!e.buttons)return;
          const rect=card.getBoundingClientRect();
          const x=Math.min(1,Math.max(0,(e.clientX-rect.left)/rect.width)),y=Math.min(1,Math.max(0,(e.clientY-rect.top)/rect.height));
          card.style.transform="perspective(850px) rotateY("+((x-.5)*18)+"deg) rotateX("+((.5-y)*14)+"deg)";
          card.style.setProperty("--shine",x*100+"%");
        };
        card.onpointerleave=card.onpointercancel=card.onpointerup=()=>card.style.transform="";
        add(card,row(...x.skins.map(id=>button(names[id],()=>send("card",{id})))));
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
        metric("База за 24 часа",x.earned);
        const input=el("input",""),output=line("");
        Object.assign(input,{type:"number",min:0,max:1000000000,value:100000,required:true});
        input.setAttribute("aria-label","Облагаемый доход");
        input.oninput=()=>{
          if(!input.checkValidity()){output.textContent="Проверь сумму";return}
          const c=calculate(x,input.valueAsNumber);
          output.textContent="Богатство "+c.w+"% · "+fmt(c.wealth)+" мон. / Доход от "+c.current+"% · "+fmt(c.income)+" мон. / Чистыми "+fmt(c.net)+(c.next===null?"":" · До порога "+fmt(c.next));
        };
        input.oninput();add(input,output);
        for(const r of x.receipts)add(el("details","",el("summary","",date(r.at)+" · "+r.reason+" +"+fmt(r.net)),
          line("Начислено после комиссии "+fmt(r.gross)+" · Комиссия "+fmt(r.commission)+" · База "+fmt(r.base)+" · Богатство −"+fmt(r.wealth)+" · Доход −"+fmt(r.income)+" · В цели "+fmt(r.saved))));
      }else if(page==="Казна"){
        for(const [k,n] of Object.entries(x.treasury))metric(labels[k]||k,n);
        title("Поступления");
        for(const [k,n] of x.fees)metric(k==="wealth"?"Налог на богатство":labels[k]||k,n);
        title("Расходы");
        for(const [at,k,why,n] of x.expenses)metric(date(at)+" · "+(labels[k]||k)+" · "+why,-n);
        if(!x.expenses.length)add(line("Нет записей"));
      }else if(page==="Экономика"){
        metric("Монеты в кошельках и банке",x.mass);
        title("Стоимость корзины");add(basketChart(x.weeks));
        x.weeks.forEach((w,i)=>{
          const prev=x.weeks[i+1]?.basket;
          title("Неделя до "+date(w.end));
          add(line(prev&&w.basket?"Изменение корзины "+fmt((w.basket/prev-1)*100)+"%":"Недостаточно сделок для сравнения"));
          add(line("Активные игроки "+fmt(w.users)+" · Медиана "+fmt(w.income)+" · Выпуск "+fmt(w.mint)+" · Вывод "+fmt(w.spent)),
            line("Оборот "+fmt(w.turn)+" · Покупки оформления "+fmt(w.demand)+" · Прогноз цен оформления "+fmt(w.rate)+"%"));
        });
      }else if(page==="Участники"){
        for(const [k,list] of Object.entries(x.ranks)){
          title(labels[k]);if(!list.length)add(line("Нет данных"));
          for(const [name,n] of list)metric(name||"Игрок",n);
        }
      }else{
        if(!x.archive.length)add(line("Закрытых договоров пока нет."));
        for(const [at,n,paid,bond] of x.archive)add(line(date(at)+(bond?" · Облигации ":" · Вклад ")+fmt(n)+" · Выплачено процентов "+fmt(paid)));
      }
    }
    draw(pages[key]);
    return root;
  }
  globalThis.BankExtra46={render,calculate,pages};
})();
