"use strict";
(() => {
  const tabs={tasks:"Задания",summon:"Призыв",workshop:"Мастерская",bank:"Банк"};
  const symbols={tasks:"✓",summon:"✦",workshop:"◇",bank:"▥"};
  const el=(name,cls="",...children)=>{
    const node=document.createElement(name);
    if(cls) node.className=cls;
    node.append(...children);
    return node;
  };
  const box=(...items)=>el("div","m46box",...items);
  const stack=(...items)=>el("div","m46stack",...items);
  const row=(...items)=>el("div","m46row",...items);
  const grid=(...items)=>el("div","m46grid",...items);
  const h=t=>el("h3","",t);
  const sub=t=>el("small","",t);
  const fmt=n=>n.toLocaleString("ru-RU",{maximumFractionDigits:4});
  const coin=n=>fmt(n)+" мон.";
  const spark=n=>"✦ "+fmt(n);
  const date=n=>new Date(n*1000).toLocaleString("ru-RU",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
  function btn(label,onClick,disabled=false,cls=""){
    const b=el("button",cls,label);
    b.type="button"; b.disabled=disabled;
    b.addEventListener("click",onClick);
    return b;
  }
  function bar(n,max){
    const p=el("progress");
    p.max=max;p.value=n;p.setAttribute("aria-label",fmt(n)+" из "+fmt(max));return p;
  }
  function field(label, min, max, step=1){
    const i=el("input");
    i.placeholder=label; i.setAttribute("aria-label",label);
    if(min!=null)Object.assign(i,{type:"number",min,max,step,inputMode:"numeric"});
    else i.maxLength=40;
    i.required=true;
    return i;
  }
  window.mountEdition46=(lobby,api,playerName,onNavigate)=>{
    if(!lobby.querySelector(".arc-feature")||lobby.querySelector(".m46bar"))return;
    const modal=el("dialog","m46"),header=el("header"),section=el("section","m46body");
    const info=el("div","m46alert"), balance=el("div","m46balance");
    info.setAttribute("role","status");
    modal.setAttribute("aria-label","Разделы Malfoid");
    const close=()=>{if(!busy&&!forced)modal.close()};
    header.append(balance,btn("×",close,false,"m46close"));
    header.lastChild.setAttribute("aria-label","Закрыть");
    const nav=el("nav","m46bar"), menu=el("nav","m46bar");
    for(const [key,name] of Object.entries(tabs)){
      for(const group of [nav,menu]){
        const b=btn(name,()=>open(key));
        b.prepend(el("i","",symbols[key]));
        b.dataset.section=key;
        group.append(b);
      }
    }
    lobby.querySelector(".arc-feature").after(nav);
    document.querySelector("#cases-title")?.after(btn("Мастерская дубликатов",()=>open("workshop"),false,"m46workshop"));
    const taskBadge=el("small","m46badge");
    const rail=btn("Задания",()=>{onNavigate?.();open("tasks")},false,"m46rail");
    rail.title="Задания";rail.prepend(el("span","","✓"));rail.append(taskBadge);
    document.querySelector('#game-switch [data-game="lobby"]')?.after(rail);
    modal.append(header,menu,info,section);
    document.body.append(modal);
    let active="",banner="character",busy=false,forced=false,last,previous=null,mode="daily",bankPage="overview";
    let folio="",folioLine=0;
    let cardIndex=0,skip=false,timer;
    modal.addEventListener("cancel",e=>{if(busy||forced)e.preventDefault()});
    modal.addEventListener("close",()=>{stopReveal();forced=false});
    function open(key){
      if(busy||forced)return;
      if(!modal.open)modal.showModal();
      active=key;study="";folio="";modal.dataset.folio="";menu.hidden=false;
      for(const b of menu.children)b.setAttribute("aria-pressed",String(key===b.dataset.section));
      section.replaceChildren(sub("Загружаем…"));
      send("state");
    }
    function fail(t){info.textContent=t}
    function confirmAction(t,action){
      info.replaceChildren(row(t,btn("Отмена",()=>fail("")),btn("Подтвердить",action,false,"major")));
      modal.scrollTop=0;
      info.querySelector("button")?.focus();
    }
    async function send(action,fields={},retry=null){
      if(busy)return;
      const body=retry||{section:active,action,...(active==="summon"?{banner}:{}),...fields};
      if(previous && !retry){
        if(previous.section!==active||action!=="state")return showRetry();
      }
      if(!retry&&action!=="state")body.request_id=crypto.randomUUID();
      busy=true; info.replaceChildren(); section.inert=true;
      modal.setAttribute("aria-busy","true");
      try{
        last=await api("api/edition46",body);
        if(retry) previous=null;
        if(last.discoveries?.length)info.textContent=last.discoveries.map(d=>"Первая находка · "+d.name+"  +"+coin(d.coins)+"  +"+fmt(d.xp)+" XP").join("  /  ");
        if(body.banner)banner=body.banner;
        if(body.action==="work"&&last.earned)info.textContent+=" За работу получено "+coin(last.earned);
        if(body.action==="daily"&&last.earned)info.textContent+=" Бонус дня · +"+coin(last.earned);
        if(last.notices?.length){
          for(const text of last.notices)info.append(el("div","m46notice",text));
          balance.classList.remove("rewarded");void balance.offsetWidth;balance.classList.add("rewarded");
        }
        if(active==="tasks"&&last.list){
          const n=last.list.filter(x=>!x.weekly&&!x.done).length;
          taskBadge.textContent=n||"✓";taskBadge.title=n?"Осталось заданий на сегодня":"Все задания дня выполнены";
        }
        balance.replaceChildren(el("b","",coin(last.coins)),el("b","",spark(last.sparks)));
        if(last.draws?.length)beginBatch();
        else render();
        if(previous)showRetry();
        if(body.action!=="state"||last.notices?.length||last.discoveries?.length)void lobby.library?.player?.sync?.();
      }catch(error){
        if(body.action!=="state"&&(!error.status||error.status>=500)){
          previous=body; showRetry();
        }else{
          if(retry)previous=null;
          fail(error.message);
          if(action==="state"||retry)section.replaceChildren(btn("Обновить",()=>open(active)));
        }
      }finally{
        busy=false; section.inert=false;
        modal.removeAttribute("aria-busy");
      }
    }
    function showRetry(){
      info.replaceChildren(row("Операция в разделе «"+tabs[previous.section]+"» ещё не подтверждена.",
        btn("Проверить операцию",()=>{
          active=previous.section;
          for(const b of menu.children)b.setAttribute("aria-pressed",String(active===b.dataset.section));
          send(previous.action,{},previous);
        })));
    }
    function render(){
      const fn={tasks,bank,summon,workshop}[active];
      const inFolio=active==="summon"&&!!folio;
      modal.dataset.folio=inFolio?folio:"";
      menu.hidden=inFolio;
      section.replaceChildren(inFolio?folioContent(last):fn(last));modal.scrollTop=0;
    }
    function switching(entries,key,set){
      return row(...Object.entries(entries).map(([v,n])=>btn(n,()=>{fail("");set(v);render()},false,key===v?"chosen":"")));
    }
    let study="",pick="";
    function taskRoute(r){
      if(r.route==="words" || r.route==="poker"){
        const target=document.querySelector('#game-switch [data-game="'+r.route+'"]');
        if(target){close();target.click()}
        return;
      }
      if(r.route==="bonus"&&!last.bonus)return send("daily");
      mode="daily";
      study=["look","period","species"].includes(r.route)?r.route:"";
      pick="";render();
    }
    function lesson(s){
      const kind=study,seen=s.seen[kind]||[],goal=s.list.find(r=>!r.weekly&&r.route===kind);
      if(!goal){study="";return tasks(s)}
      const choices=kind==="species"?s.catalog.map(p=>[p.key,p.name,p]):
        kind==="period"?s.periods.map(p=>[String(p.days),p.days+" дней",p]):
        [["night","Полярная ночь"],["library","Читальный зал"],["campus","Академия"]];
      const select=item=>{pick=item;if(seen.includes(item)||goal.done)render();else send("view",{period:goal.period,kind,item})};
      const current=choices.find(([id])=>id===pick);
      const part=stack(row(btn("‹  К заданиям",()=>{study="";render()}),goal.done?"✓ Искры начислены":goal.n+" / "+goal.target),h(goal.title),bar(goal.n,goal.target));
      const preview=box(sub("Выбери "+({look:"баннер для примерки",species:"питомца, чтобы узнать его доход",period:"период для сравнения"})[kind]));
      if(current){
        const [id,name,obj]=current;
        if(kind==="period")preview.replaceChildren(h("За "+name),row("Поступления",coin(obj.plus)),row("Расходы",coin(obj.minus)),sub("По записям разделов обновления в игровых монетах."));
        else if(kind==="species"){
          const pet=el("img","m46pet");pet.src="static/pets/"+id+".webp";pet.alt=name;
          preview.replaceChildren(row(stack(h(name),sub("Уровень 1"),coin(obj.income)+" в час"),pet));
        }else{
          preview.className="m46hero library";
          preview.style.setProperty("--art",'url("static/'+(id==="night"?"stills":id+"46")+'.webp")');
          preview.style.setProperty("--slice",id==="campus"?"0%":"33.333%");
          preview.replaceChildren(h(playerName||"Мой профиль"),sub("Примерка · "+name));
        }
      }
      part.append(preview,el("div","m46options",...choices.map(([id,n])=>btn((seen.includes(id)?"✓ ":"")+n,()=>select(id),false,pick===id?"chosen":""))));
      return part;
    }
    function tasks(s){
      if(study)return lesson(s);
      const weekly=mode==="week",special=mode==="special";
      const items=s.list.filter(r=>r.weekly===weekly);
      const left=Math.max(0,s.limit-items.filter(r=>r.swapped).length);
      const count=items.filter(r=>r.done).length;
      const ready=s.work<=Date.now()/1000;
      const a=s.special;
      const head=special?(a.done?"Поручение выполнено":a.active?"Поручение Малфоид":"Следующее поручение"):weekly?"Задания недели":"Задания дня";
      const n=special?a.n:count,max=special?a.target:items.length;
      const dial=el("div","m46dial",el("b","",n+" / "+max));
      dial.style.setProperty("--fill",100*Math.min(n/max,1)+"%");
      const part=stack(
        switching({daily:"Сегодня",week:"Неделя",special:"Поручение"},mode,v=>mode=v),
        el("div","m46hero tasks",dial,stack(sub(special&&!a.active?date(a.next):"До "+date(special?a.until:items[0].until)),h(head),special?coin(a.coins)+" и "+fmt(a.xp)+" XP":spark(count*items[0].reward)+" из "+fmt(max*items[0].reward)+" Искр получено"))
      );
      if(special){
        if(a.active)part.append(box(sub("МАЛФОИД"),h(a.title),bar(a.n,a.target),row(sub("Награда начисляется автоматически"),a.done?"✓ Получено":btn("Перейти",()=>taskRoute({route:"today"}),false,"major"))));
        part.append(box(h("Поверенный Малфоид"),sub("Выполни четыре поручения, чтобы открыть титул. Новое поручение появляется раз в две недели."),bar(a.total,4),fmt(a.total)+" выполнено"));
        return part;
      }
      part.append(row(sub("Награды начисляются автоматически"),sub("Замен осталось · "+left)));
      for(const r of items){
        const params={slot:r.slot,period:r.period,task:r.task};
        const more=r.next;
        const actions=row();
        if(!r.done){
          if(!r.swapped&&left>0)actions.append(btn("Заменить",()=>confirmAction("Новое задание · "+more.title+" ("+more.n+" / "+more.target+"). Награда сохранится.",()=>send("swap",params))));
          if(r.route==="words"&&!weekly)actions.append(btn("К покеру",()=>taskRoute({route:"poker"})));
          actions.append(btn(({words:"К слову",bonus:s.bonus?"К заданиям":"Забрать бонус"})[r.route]||"Перейти",()=>taskRoute(r),false,"major"));
        }
        const item=box(row(sub((weekly?["Регулярность","Игра","Разнообразие"]:["Основное","Практика","Исследование"])[r.slot]),el("b","m46gain",(r.done?"✓  +":"")+spark(r.reward))),
                       h(r.title),bar(r.n,r.target),row(sub(r.n+" / "+r.target),r.done?"Начислено":actions));
        item.classList.add("m46quest"); if(r.done)item.classList.add("complete");part.append(item);
      }
      if(!weekly)part.append(grid(
        box(h("Бонус дня"),sub("Общий с командой /daily"),btn(s.bonus?"✓ Получено":"Забрать бонус",()=>send("daily"),s.bonus)),
        box(h("Подработка"),sub(ready?"Общий таймер с /work":"Доступно · "+date(s.work)),btn(ready?"Забрать /work":"Обновить",()=>send(ready?"work":"state"),false,"major"))));
      const milestones=el("details","m46box",el("summary","","Полных дней · "+fmt(s.full)));
      milestones.append(sub("Выполни три задания за день. Пропуски не сбрасывают счётчик."));
      for(const [days,amount,style] of s.milestones)milestones.append(row((s.full>=days?"✓ ":"")+days+" дн.",coin(amount)+(style?"  ·  "+style:"")));
      part.append(milestones);
      return part;
    }
    function workshop(s){
      return stack(box(row(h("Шкала разбора"),spark(s.used)+" из 60 за неделю"),bar(s.meter,100),
        sub(s.meter+"% · За каждые 100% начисляется одна Искра. Остаток сохраняется.")),
        ...(!s.list.length?[box("На складе нет доступных копий.",sub("Доступны только неактивные дубликаты без ограничений на передачу."))]:s.list.map(p=>{
          const amount=Math.floor((s.meter+p.gain)/100);
          const desc="+"+p.gain+"% · "+spark(amount);
          return box(row(stack(h(p.title),sub("Уровень "+p.level+" · "+desc)),btn("Разобрать",()=>confirmAction("Разобрать копию «"+p.title+"» уровня "+p.level+"? "+desc,()=>send("recycle",{id:p.id,level:p.level,key:p.key})),s.used+amount>60)));
        })));
    }
    const percent=n=>fmt(n/100)+"%";
    function schedule(rows){
      return el("div","m46plan",...rows.map((r,i)=>row(stack(sub("Платёж "+(i+1)),el("b","",date(r.due))),
        stack(el("b","",coin(r.n)),sub(fmt(r.base)+" долг + "+fmt(r.int)+" проценты")))));
    }
    function credit(s){
      const c=s.credit, l=c.loan, q=s.quote;
      const body=stack();
      const metric=(t,v,n)=>box(sub(t),h(v),sub(n));
      if(l){
        body.append(grid(metric(l.title,coin(l.payoff),"К закрытию сегодня · "+percent(l.rate)+" за 30 дней"),
          metric(l.late?"Платёж просрочен":"Следующий платёж",coin(l.plan[0].n),date(l.plan[0].due))),
          box(h("График платежей"),schedule(l.plan),
            row(sub(l.auto?"Включён автоплатёж из кошелька":"Погашение вручную"),
              btn(l.auto?"Отключить автоплатёж":"Подключить автоплатёж",()=>{
                const enabled=!l.auto;
                confirmAction(enabled?"В каждую дату платежа банк спишет из кошелька сумму по графику. При нехватке спишутся доступные монеты. Остаток нужно внести вручную. Включить?":"Отключить автоплатёж по этому кредиту?",()=>send("auto",{id:l.id,enabled}));
              }))));
        const amount=field("Сколько внести",1,Math.min(l.payoff,s.coins));
        const method=el("select");method.setAttribute("aria-label","Досрочное погашение");
        method.add(new Option("Сократить срок","short"));method.add(new Option("Уменьшить платежи","lower"));
        const pay=amount=>confirmAction("Списать "+coin(amount)+" из кошелька для погашения кредита?",()=>send("pay",{amount,id:l.id,lower:method.value==="lower",base:l.rest,remaining:l.payoff}));
        body.append(box(h("Внести платёж"),sub("Сначала погашаются начисленные проценты и просроченные платежи. За досрочное погашение комиссии нет."),
          row(amount,method),row(btn("Погасить полностью",()=>pay(l.payoff),s.coins<l.payoff),
            btn("Внести",()=>{if(amount.reportValidity())pay(amount.valueAsNumber)},s.coins<1,"major"))));
        if(l.can_extend)body.append(box(h("Изменить график"),sub("Перенос доступен один раз. Ставка сохранится. Накопленные проценты войдут в первый платёж и не увеличат основной долг."),
          row(...(l.custom?[7,14,28]:[28]).map(days=>btn(days+" дн.",()=>confirmAction("Распределить долг на "+days+" дн. с еженедельной оплатой?",()=>send("extend",{id:l.id,days})))))));
      }else if(q){
        body.append(box(row(h(q.title),coin(q.n)),sub("Целевой кредит на "+q.days+" дн. · фиксированная ставка "+percent(q.rate)+" за 30 дней"),
          schedule(q.plan),row(sub("Проценты за срок"),coin(q.total-q.n)),row(h("Всего к возврату"),h(coin(q.total))),
          sub("Расчёт действует до "+date(q.until)+". Срок отсчитывается с момента покупки. Банк оплатит её напрямую, автоплатёж выключен."),
          row(btn("Изменить",()=>send("state")),btn("Купить в кредит",()=>confirmAction(q.title+" · вернуть "+coin(q.total)+" за "+q.days+" дн. Оформить кредит?",()=>send("borrow",{token:q.token,product:q.product,days:q.days})),false,"major"))));
      }else{
        body.append(grid(metric("Лимит на 28 дней",coin(c.limits[28]),c.rate?percent(c.rate)+" за 30 дней":"Займы временно недоступны"),
          metric("Максимальный платёж",coin(c.max_payment),"25% от среднего дохода за неделю")));
        if(c.reasons.length)body.append(box(h("Условия для выдачи"),...c.reasons.map(sub)));
        else {
          const term=el("select"),item=el("select");
          term.setAttribute("aria-label","Срок кредита");item.setAttribute("aria-label","Покупка");
          for(const d of [28,14,7])term.add(new Option(d+" дн. · до "+coin(c.limits[d]),String(d)));
          const quote=btn("Посмотреть график",()=>send("quote",{days:Number(term.value),product:item.value}),true,"major");
          const update=()=>{
            item.replaceChildren();
            for(const p of c.products||[])if(p.n<=c.limits[term.value])item.add(new Option(p.title+" · "+coin(p.n),p.product));
            quote.disabled=!item.value;
            if(quote.disabled)item.add(new Option("Нет покупок в пределах лимита",""));
          };
          term.onchange=update;update();
          body.append(box(h("Целевая покупка"),sub("Банк оплачивает товар напрямую. До погашения покупку нельзя продать, передать или разобрать."),row(term,item),quote));
        }
      }
      const history=el("details","m46box",el("summary","","Платежи по кредитам"));
      if(!c.payments.length)history.append(row(sub("Платежей ещё нет.")));
      for(const p of c.payments)history.append(row(stack(el("b","",p.title),sub(p.status+" · "+date(p.at)+" · срок "+date(p.due)),sub("Рейтинг "+(p.score>0?"+":"")+p.score)),
        stack(coin(p.base+p.int),sub("Из них проценты "+coin(p.int)),sub("Остаток долга "+coin(p.rest)))));
      body.append(history);
      return body;
    }
    function creditRating(s){
      const c=s.credit;
      const events=box(h("Изменения рейтинга"));
      for(const e of c.events)events.append(row(stack(e.reason,sub(date(e.at))),el("b","",(e.n>0?"+":"")+e.n+"  →  "+e.total)));
      if(!c.events.length)events.append(sub("Ты начинаешь с 600 баллов. Здесь будут видны все изменения."));
      return stack(grid(box(sub("Кредитный рейтинг"),h(c.rating+" / 900"),bar(c.rating-300,600),sub("Лимит по рейтингу · "+coin(c.max))),
        box(sub("За последние 14 дней"),h(c.income_days+" дн. с доходом"),sub("В среднем за неделю · "+coin(c.weekly_income)),sub("Учитываются работа и сборы питомцев."))),
        box(h("Как это работает"),sub("Платёж в срок даёт 5 баллов, закрытие без просрочек ещё 10. За кредиты можно получить до 30 баллов за 30 дней. Неделя с доходом без просрочек даёт ещё 2."),
          sub("За задержку свыше суток снимается 15 баллов. Через 7 дней штраф вырастет до 40, через 30 дней до 80. Штрафы за один платёж не складываются.")),events);
    }
    function bank(s){
      const overview=s.extra&&window.BankExtra46;
      if(!overview&&bankPage==="overview")bankPage="goals";
      const choices=switching({...(overview?overview.pages:{}),goals:"Цели",savings:"Вклады и облигации",credit:"Кредит",score:"Кредитный рейтинг",policy:"ЦБ",fund:"Общий сбор"},bankPage,v=>bankPage=v);
      const body=stack(el("div","m46hero bank",sub("MALFOID   /   БАНК"),h(coin(s.coins)),sub("Ключевая ставка · "+fmt(s.rate/100)+"%")),choices);
      choices.classList.add("bank46tabs");
      if(overview?.pages[bankPage])body.append(overview.render(s,(action,args)=>send(action,args),bankPage));
      else if(bankPage==="credit")body.append(credit(s));
      else if(bankPage==="score")body.append(creditRating(s));
      else if(bankPage==="policy"){
        body.append(grid(box(sub("Ключевая ставка на 30 дней"),h(percent(s.rate)),sub("Следующий пересмотр · "+date(s.policy.next))),
          box(sub("Остаток фонда"),h(coin(s.free)),sub("Для новых кредитов · "+coin(s.credit.available)))));
        const history=box(h("Решения Центрального банка"),sub("Договоры сохраняют ставку, действовавшую в момент оформления."));
        for(const e of s.policy.history)history.append(row(stack(sub(date(e.at)),el("b","",percent(e.rate)+(e.change?"   "+(e.change>0?"+":"")+fmt(e.change/100)+" п. п.":"")),sub(e.why))));
        body.append(history);
      }
      else if(bankPage==="fund"){
        const paid=s.raised>=100000;
        body.append(box(h("Закрытая библиотека"),sub(paid?"Сбор завершён. Библиотека открыта.":"До "+date(s.until)+" · При недоборе монеты вернутся участникам."),
          bar(s.raised,100000),row(coin(s.raised)+" / 100 000",paid?"":btn("Внести 5 000",()=>confirmAction("Внести 5 000 монет в сбор сервера?",()=>send("donate")),s.coins<5000,"major")),
          sub("Награда участнику после открытия · «Меценат академии», 500 опыта, 1 000 монет и 15 Искр."),
          s.can_claim?btn("Забрать награду",()=>send("patron"),false,"major"):""));
        if(paid)body.append(el("div","m46hero library",sub("Открыто для сервера"),h("Читальный зал"),btn("Открыть архив обновлений",()=>{close();lobby.querySelector(".yearPoster46")?.click()})));
      }else if(bankPage==="goals"){
        const name=field("Название цели"), amount=field("Сколько накопить",1,1000000000);
        body.append(box(h("Новая цель · "+s.goals.length+"/"+s.cap),row(name,amount,btn("Создать",()=>{
          if(name.reportValidity()&&amount.reportValidity())send("goal",{name:name.value,amount:amount.valueAsNumber});
        },s.goals.length>=s.cap,"major"))));
        for(const g of s.goals){
          const input=field("Сумма пополнения",1,g.target-g.saved);
          body.append(box(row(h(g.name),coin(g.saved)+" / "+coin(g.target)),bar(g.saved,g.target),
            row(g.target>g.saved?input:"Цель достигнута",g.target>g.saved?btn("Отложить",()=>{if(input.reportValidity())send("save",{id:g.id,amount:input.valueAsNumber})}):"",
              btn("Вернуть в кошелёк",()=>confirmAction("Закрыть цель и вернуть "+coin(g.saved)+"?",()=>send("withdraw",{id:g.id}))))));
        }
      }else{
        const amount=field("От 10 000 монет",10000,5000000);
        const choice=el("select");choice.setAttribute("aria-label","Тип и срок");
        for(const [k,n] of [["7","Вклад · 7 дней"],["14","Вклад · 14 дней"],["30","Вклад · 30 дней"],["bond","Облигации · 30 дней"]])choice.add(new Option(n,k));
        const yieldLabel=sub(""),buy=btn("Открыть",()=>{
          if(!amount.reportValidity())return;
          const fields={days:Number(choice.value)||30,amount:amount.valueAsNumber,rate:s.rate};
          const kind=choice.value==="bond"?"bond":"deposit";
          confirmAction(choice.selectedOptions[0].text+" · "+coin(fields.amount)+". "+yieldLabel.textContent,()=>send(kind,fields));
        },true,"major");
        const quote=()=>{
          const bond=choice.value==="bond", n=amount.valueAsNumber;
          amount.max=bond?500000:5000000;amount.step=bond?10000:1;
          const interest=Math.floor(n*({7:10,14:25,30:60,bond:80}[choice.value])*s.rate/1000000);
          buy.disabled=!amount.validity.valid||n>s.coins||interest>s.reserve;
          yieldLabel.textContent=!amount.validity.valid?(bond?"Номинал · 10 000 монет":"Укажи сумму вклада"):interest>s.reserve?"В казне пока недостаточно средств для процентов.":"Доход за срок · "+coin(interest);
        };
        amount.oninput=choice.onchange=quote;quote();
        body.append(box(row(choice,amount,buy),yieldLabel,sub("Досрочное закрытие вклада возвращает основную сумму без процентов. Облигации погашаются в конце срока.")));
        for(const a of s.accounts)body.append(box(row(h(a.bond?"Облигация":"Вклад"),coin(a.n)),sub("Погашение · "+date(a.due)+" · доход "+coin(a.interest)),a.bond?"":btn("Закрыть досрочно",()=>confirmAction("Проценты за срок будут потеряны. Вернуть "+coin(a.n)+"?",()=>send("close",{id:a.id})))));
      }
      return body;
    }
    // The illustrations and light paths use the same 1774 × 887 coordinate space.
    const artLights46=[
     {paths:['M750 607C720 501 902 526 956 465C1018 395 859 416 909 320Q933 277 995 295','M1379 288C1451 367 1515 355 1565 321S1647 375 1586 409S1482 398 1458 381','M658 688Q799 739 875 618C910 568 850 503 977 421Q1022 350 1093 385'],
      stars:[[972,286,.42],[1151,226,.24],[1179,490,.36],[1533,349,.32],[1224,558,.2]]},
     {paths:['M476 771C289 765 347 569 574 568C804 567 955 740 1084 544C1200 368 881 284 836 425C780 601 1181 571 1322 363C1425 211 1166 224 1347 137C1453 86 1561 71 1618 113'],stars:[[1618,113,.75],[519,635,.35],[1016,392,.25]]}
    ]
    function artOverlay46(weapon,portrait=false){
     const light=artLights46[+weapon],key=portrait?'folioHalo46':'bannerHalo46'
     const strand=(d,j)=>'<g fill="none" stroke="#fff4cc" stroke-linecap="round"><path class="thornTrail46" style="animation-delay:-'+j*1.7+'s" d="'+d+'" stroke-width="3" stroke-dasharray="1 17 2 34"/><path class="rayWalk46" style="animation-delay:-'+j*2.35+'s" d="'+d+'" pathLength="300" stroke-width="2" stroke-dasharray="33 267"/></g>'
     const glint=([x,y,s],j)=>'<g transform="translate('+x+' '+y+') scale('+s+')"><g class="facet46" style="animation-delay:-'+j*1.3+'s"><circle r="105" fill="url(#'+key+')"/><path fill="#fffbe7" d="M-78 0Q-4 -1 0 -81Q2 -2 80 0Q3 1 0 81Q-2 2 -78 0"/></g></g>'
     return '<svg class="artGlow46" aria-hidden="true" viewBox="0 0 1774 887" preserveAspectRatio="'+(weapon?'none':'xMidYMin slice')+'"><defs><radialGradient id="'+key+'"><stop stop-color="#fff"/><stop offset=".18" stop-color="#ffebba" stop-opacity=".85"/><stop offset="1" stop-color="#d5efdc" stop-opacity="0"/></radialGradient></defs>'+light.paths.map(strand).join('')+light.stars.map(glint).join('')+'</svg>'
    }
    function thornStage46(){
     const wand="static/thorn46.png"
     const edge='M400 717L420 685L433 681Q439 651 447 658Q444 630 486 600Q500 523 626 560L641 558Q665 518 717 532Q730 514 752 515Q754 474 812 488L969 418Q982 393 1019 391L1618 113L1046 427Q1037 458 995 458L881 517Q867 548 843 540Q831 562 788 568Q775 604 743 602Q723 630 681 624Q664 650 635 651Q609 702 542 704L545 708L535 706Q507 732 470 712L465 717L457 709L446 712L441 718L435 714Z'
     const glint=(x,y,n)=>'<g transform="translate('+x+' '+y+') scale('+n+')"><g class="facet46"><circle r="92" fill="url(#thornRay46)"/><path d="M-78 0Q-4 -1 0 -81Q2 -2 80 0Q3 1 0 81Q-2 2 -78 0" fill="#ffffef"/></g></g>'
     const ribbon=artLights46[1].paths[0]
     const ticks=Array.from({length:72},(_,i)=>'<path transform="rotate('+i*5+' 550 560)" d="M550 119v'+(i%6?6:23)+'"/>').join('')
     return ('<svg viewBox="0 0 1100 1120" role="img" aria-label="Серебряный терновник, палочка Малфоид" xmlns="http://www.w3.org/2000/svg">'+
      '<defs><clipPath id="thornCut46"><path d="'+edge+'"/></clipPath><radialGradient id="thornRay46"><stop stop-color="#fff"/><stop offset=".18" stop-color="#ffebba" stop-opacity=".85"/><stop offset="1" stop-color="#d5efdc" stop-opacity="0"/></radialGradient></defs>'+
      '<g fill="none" stroke="#f5dea2" stroke-width="1.5" opacity=".29"><circle cx="550" cy="560" r="446"/><circle cx="550" cy="560" r="409" stroke-dasharray="2 12"/>'+ticks+
      '<ellipse cx="550" cy="560" rx="412" ry="185" transform="rotate(-42 550 560)"/><ellipse cx="550" cy="560" rx="411" ry="184" transform="rotate(48 550 560)"/></g>'+
      '<g transform="translate(550 560) rotate(-17) translate(-1009 -415)">'+
      '<path d="'+ribbon+'" fill="none" stroke="#d7fada" stroke-width="1.85" opacity=".52"/>'+
      '<path class="thornTrail46" d="'+ribbon+'" stroke-dasharray="1 17 2 34" stroke-width="3" stroke-linecap="round" fill="none" stroke="#ffe0a5"/>'+
      '<g class="thornSteel46"><image href="'+wand+'" width="1774" height="887" clip-path="url(#thornCut46)"/><path d="'+edge+'" fill="none" stroke="#fbeac5" stroke-width="1.5" opacity=".76"/></g>'+
      artLights46[1].stars.map(s=>glint(...s)).join('')+'</g></svg>')
    }
    const marks46=[['Первый свет','Зов стаи','Мастерство','Алхимия','Долгая ночь','Владычица академии'],['Сердцевина','Искра','Память','Гравировка','Переплетение','Истинная связь']];
    const gifts46=[['Открывает Малфоид и её доход в монетах и Искрах.','+5% к монетам питомцев.','+10% к опыту профиля.','Скидка 5% на улучшение питомцев.','+2 часа накопления монет питомцев и +5% к ежедневному бонусу.','Ещё +5% к монетам питомцев и комплект «Владычица академии».'],['+10% к доходу Малфоид в монетах.','Ещё 1 Искра в сутки.','+5% к опыту профиля.','Скидка 3% на улучшение питомцев.','Ещё час накопления для питомцев и +10% к доходу Малфоид.','+20% к монетам Малфоид и 1 Искра в сутки. Совместная анимация при обеих VI.']];
    const nodes46=[[192,76],[332,128],[329,233],[149,282],[119,398],[261,417]];
    function illustrated(k,mode){
      const art=el("div","m46picture "+mode);
      art.setAttribute("aria-hidden","true");
      // All SVG geometry is fixed artwork. Player data is rendered via text nodes.
      if(mode==="wand") art.innerHTML=thornStage46();
      else {
        const light=el("div","m46sparkles");
        light.innerHTML=artOverlay46(k,mode==="portrait");
        art.append(light);
      }
      return art;
    }
    function chartOfStars(n,chosen,select){
      const map=el("div","m46serpent");
      const lines=nodes46.slice(1).map(([x,y],j)=>'<path d="M'+nodes46[j].join(" ")+'L'+x+' '+y+'" stroke="'+(j+1<n?"#fff0ac":"#a4edd9")+'" stroke-dasharray="'+(j+1<n?"none":"5 7")+'"/>').join("");
      map.innerHTML='<svg viewBox="0 0 440 510" aria-hidden="true" fill="none" stroke="#88efce77" stroke-width="2.2" stroke-linecap="round"><path d="M128 95Q161 44 227 57L267 23 265 70Q414 96 367 217C333 301 113 257 98 352C79 454 290 478 334 380Q342 341 297 328Q390 323 374 399C342 512 46 502 45 355C44 231 277 253 309 182Q337 104 220 124L193 145 127 119 95 120Z M176 74 208 81 184 90Z M107 122Q77 148 58 125M79 136 56 151 M258 71 224 123M280 77 259 122 M297 84 288 125M314 92 306 137 M324 101 317 146 M92 393Q89 452 194 476"/>'+lines+'</svg>';
      nodes46.forEach(([x,y],j)=>{
        const node=btn("✦",()=>select(j),false,j<n?"lit":"");
        node.style.left=x/4.4+"%";node.style.top=y/5.1+"%";
        node.setAttribute("aria-label",marks46[0][j]);
        node.setAttribute("aria-pressed",String(chosen===j));map.append(node);
      });
      return map;
    }
    const selected=[null,null];
    function folioPage(page){
      if(busy||forced||previous)return;
      fail("");folio=page;
      if(!page){
        banner=last.lines[folioLine].banner;
        open("summon");
      }else render();
    }
    function growth(s,k){
      const v=s.lines[k],price=v.cost;
      const panel=stack(row(el("b","","Уровень "+v.level+" / 10"),sub("Копии "+v.copies+" / 6")),bar(v.level,10));
      if(k)panel.append(sub("Бонус уровней к монетам Малфоид  +"+Math.max(0,v.level-1)+"%"));
      if(s.lines[0].copies)panel.append(row(sub("Доход в час"),el("b","",coin(s.rates[0]))),row(sub("Искры в сутки"),el("b","",spark(s.rates[1]))));
      else if(k)panel.append(sub("Палочка начнёт приносить пользу, когда появится Малфоид."));
      if(price)panel.append(btn(price>s.coins?"Не хватает "+coin(price-s.coins):"Улучшить · "+coin(price),
        ()=>confirmAction("Поднять уровень до "+(v.level+1)+" за "+coin(price)+"?",()=>send("level",{banner:v.banner,price})),price>s.coins,"major"));
      else panel.append(sub(v.copies?"Максимальный уровень":"Нужна первая копия."));
      if(!k&&v.copies)panel.append(sub("Монеты копятся до 24 часов, Искры до 7 суток."),
        btn("Забрать "+coin(s.due[0])+" · "+spark(s.due[1]),()=>send("collect"),!s.due.some(Boolean)));
      return panel;
    }
    function replay(ids){
      if(busy||forced||previous)return;
      fail("");modal.scrollTop=0;forced=true;header.lastChild.disabled=true;
      const back=()=>{
        stopReveal();forced=false;header.lastChild.disabled=false;render();
      };
      function show(i){
        stopReveal();
        const id=ids[i],scene=reward({id,stars:5},true);
        scene.classList.add("solo");
        const next=btn(i+1<ids.length?"Дальше":"Вернуться",()=>i+1<ids.length?show(i+1):back(),false,"major");
        section.replaceChildren(stack(scene,row(sub("Повтор · без списания Искр"),next)));
        cue(id?"summonWand":"summonGold");
        for(let j=0;j<5;j++)cue("summonStar",j*165+220);
        next.focus({preventScroll:true});
      }
      show(0);
    }
    function folioContent(s){
      const k=folio==="wand"?1:0,v=s.lines[k],n=v.copies,idx=selected[k]??Math.max(0,n-1);
      const choose=i=>{selected[k]=i;const top=modal.scrollTop;render();modal.scrollTop=top};
      if(folio!=="keys")folioLine=k;
      const rail=el("nav","m46leaves");
      rail.setAttribute("aria-label","Коллекция Малфоид");
      for(const [page,label] of [["portrait","Персонаж"],["map","Созвездие"],["wand","Палочка"],["story","История"],["keys","Ключи · "+s.keys],["","К призыву"]]){
        const link=btn(label,()=>folioPage(page));
        link.setAttribute("aria-pressed",String(page===folio));rail.append(link);
      }
      const view=el("div","m46folio "+folio,rail);
      const plate=el("div","m46plate"),stage=el("div","m46focus");
      view.append(stage,plate);
      if(folio==="map")stage.append(chartOfStars(n,idx,choose));
      else if(folio==="wand")stage.append(illustrated(1,"wand"));
      else stage.append(illustrated(0,"portrait"));
      if(folio==="story"){
        const more=el("a","","The Malfoid Affair · Ryder23 · Глава 1 ↗");
        more.href="https://www.webnovel.com/book/37226099808982105/99942361982892858";
        more.target="_blank";more.rel="noopener noreferrer";
        plate.append(sub("Личное дело   /   01"),h("Письмо, которое велели сжечь"),
          el("p","","Невилл хотел знать, как двое, которые когда-то едва терпели друг друга, в конце концов поженились. Гарри описал их первую встречу в письме Рону. Попросил только об одном. Прочти и сожги."),
          el("p","","Перед дверями Большого зала Дракония попросила показать ей шрам. Оказалось, по рассказам она представляла его куда внушительнее. Гарри ещё не знал, что она тоже прекрасно понимает, каково это, когда твоя фамилия входит в комнату раньше тебя."),more,
          sub("Характер   /   В Академии"),h("Привычки хранительницы"),
          el("p","","Задержись в библиотеке после отбоя, и Малфоид непременно напомнит о правилах. Утром на твоём столе окажется книга с закладкой на странице, которую ты вчера так и не нашёл."));
      }else if(folio==="keys"){
        plate.append(sub("Ключи архива · "+s.keys),h("Обмен ключей"),sub("С седьмого экземпляра Малфоид или палочки ты получаешь ключ и 30 Искр. Один ключ можно обменять на одну награду."));
        for(const [reward,t,i] of [["sparks","450 Искр"],["copy","Копия · "+s.names[0],0],["copy","Копия · "+s.names[1],1],["stellochka",s.names[2]],["onyx",s.names[3]]]){
          const line=s.lines[i??folioLine];
          const cannot=reward==="copy"&&(!line.copies||line.copies>=6);
          plate.append(btn(t,()=>confirmAction("Обменять ключ на «"+t+"»?",()=>send("key",{reward,banner:line.banner})),!s.keys||cannot));
        }
        plate.append(sub("Для обмена на копию нужно от одного до пяти экземпляров этой награды."));
      }else{
        const map=folio==="map";
        plate.append(sub(map?"Созвездие  /  "+n+" из 6":k?"Палочка Малфоид":"Хозяйка запретной секции"),h(map?"Змей архива":s.names[k]));
        if(!map)plate.append(el("div","m46gilt","★ ★ ★ ★ ★"),growth(s,k));
        if(map||k){
          const links=el("div",map?"m46runes":"m46links");
          marks46[k].forEach((label,i)=>{
            const r=btn(map?(i<n?"✦  ":"◇  ")+label:["I","II","III","IV","V","VI"][i],()=>choose(i),false,i<n?"lit":"");
            r.setAttribute("aria-label",label);r.setAttribute("aria-pressed",String(i===idx));links.append(r);
          });
          plate.append(links,row(el("b","",marks46[k][idx]),sub(idx<n?"Получено":"Копия "+(idx+1))),sub(gifts46[k][idx]));
        }else plate.append(btn("Открыть созвездие",()=>folioPage("map")));
      }
      if(folio==="portrait"||k){
        plate.append(btn("Повтор призыва",()=>replay([k])));
        if(s.lines.every(l=>l.copies===6))plate.append(btn("Парный призыв",()=>replay([0,1])));
      }
      return view;
    }
    function summon(s){
      const k=banner==="wand"?1:0, v=s.lines[k], name=s.names[k];
      const promo=el("div","m46hero "+banner,sub(s.active?"До "+date(s.end):"Событие закрыто"),h(name),sub("★ ★ ★ ★ ★"),
        row(...[1,10].map(n=>btn("Призвать ×"+n+"  ·  "+spark(15*n),()=>send("draw",{count:n}),!s.active||s.sparks<n*15,"major"))));
      promo.prepend(illustrated(k,"banner"));
      const odds=el("details","m46box",el("summary","","Шансы следующего призыва"));
      for(const r of v.odds)odds.append(row("★".repeat(r.stars)+"  "+s.names[r.id],fmt(r.percent)+"%"));
      const log=el("details","m46box",el("summary","","История призывов"));
      for(const r of s.history.items)log.append(row(s.names[r.id]+"  "+"★".repeat(r.stars),sub(date(r.at))));
      if(!s.history.items.length)log.append(sub("Здесь появятся твои призывы."));
      if(s.history.more){
        const tail=s.history.items.at(-1);
        log.append(btn("Более ранние",()=>send("state",{before:tail.batch,pos:tail.pos})));
      }
      const parts=stack(row(...s.lines.map((l,i)=>btn(s.names[i],()=>{
        banner=l.banner;open("summon");
      },false,k===i?"chosen":""))),promo,box(row(h("До 5★ · "+(90-v.five)),sub("До 4★ или выше · "+(10-v.four))),bar(v.five,90),
        sub(v.guaranteed?"Следующая награда 5★ — "+name:"При выпадении 5★ шанс на главную награду 50%. Если выпадет секретный питомец, следующая 5★ будет главной.")),
        row(btn(k?"Палочка и уровни":"Открыть персонажа",()=>folioPage(k?"wand":"portrait"),false,"major"),
            btn("Ключи архива · "+s.keys,()=>{folioLine=k;folioPage("keys")})),
        sub("Копии "+v.copies+" / 6 · Уровень "+v.level+" / 10 · "+coin(s.rates[0])+"/ч  ·  "+spark(s.rates[1])+"/сутки"),
        btn("Как получить Искры · Задания",()=>open("tasks")),odds,log);
      for(const q of s.queue)parts.append(box(row(s.names[q.id]+" ×"+q.count,btn("Забрать на склад",()=>send("claim",{token:q.token})))));
      return parts;
    }
    let sounds=[],cues=[];
    function stopReveal(){
      clearTimeout(timer);
      for(const id of cues)clearTimeout(id);
      for(const stop of sounds)stop?.(90);
      sounds=[];cues=[];
    }
    function cue(name,delay=0){
      cues.push(setTimeout(()=>sounds.push(window.GameAudio?.playCaseSound(name)),delay));
    }
    function beginBatch(){
      stopReveal();cardIndex=0;skip=false;modal.scrollTop=0;forced=true;menu.hidden=true;header.lastChild.disabled=true;
      if(matchMedia("(prefers-reduced-motion: reduce)").matches)return reveal();
      const rank=Math.max(...last.draws.map(d=>d.stars));
      const book=el("div","m46book",el("i"),el("i"),el("i"),el("i"),el("i"),el("i"));
      const scene=el("div","m46intro r"+rank,el("div","m46orbit"),book,el("b","","✦"));
      const jump=btn("Пропустить",()=>{skip=true;reveal()});
      section.replaceChildren(stack(scene,row(sub("Призыв ×"+last.draws.length),jump)));
      cue("summonBook");
      timer=setTimeout(reveal,1450);
    }
    function reward(d,solo=false){
      const files=["malfoid46.png","thorn46.png","","pets/onyx.webp","pets/lyudmila.webp","night46.webp","library46.webp","pets/vasily.webp","","","smirk46.webp","","stills.webp","library46.webp","",""];
      const star=el("div","m46stars");
      for(let j=0;j<d.stars;j++){
        const point=el("i","","★");point.style.animationDelay=(j*165+220)+"ms";star.append(point);
      }
      const card=el("div","m46reward r"+d.stars);
      const art=el("div","m46art");
      const slice=({5:2,6:1,12:0,13:3})[d.id];
      if(solo&&d.id<2){
        art.append(illustrated(d.id,d.id?"wand":"portrait"));
      }else if(slice!==undefined){
        const scene=el("span","m46scenery");
        scene.style.setProperty("--slice",slice*100/3+"%");
        scene.style.setProperty("--art",'url("static/'+files[d.id]+'")');
        art.append(scene);
      }else if([8,11,14].includes(d.id)){
        const frame=el("span","m46rim rim"+d.id,el("i","","✧"));
        for(let i=0;i<8;i++){
          const gem=el("b","","✦");gem.style.setProperty("--angle",45*i+"deg");frame.append(gem);
        }
        art.append(frame);
      }else if(files[d.id]||d.id===2&&last.sprite){
        const img=el("img");img.alt="";
        img.src=d.id===2?"data:image/webp;base64,"+last.sprite:"static/"+files[d.id];
        if([0,1,5,6,12,13].includes(d.id))img.className="landscape";
        if(d.id===10)img.className="portrait";
        art.append(img);
      }else art.append(el("strong","",["","","✹","","","","","","✵","✧","","◇","","","◈","☾"][d.id]));
      card.append(art,star,h(last.names[d.id]),sub([d.refund?spark(d.refund):"",d.key?"Ключ архива":"",d.queued?"Ожидает места":""].filter(Boolean).join(" · ")));
      return card;
    }
    function reveal(){
      stopReveal();
      const draws=last.draws;
      if(skip)while(cardIndex<draws.length&&draws[cardIndex].stars!==5)cardIndex++;
      const d=draws[cardIndex];
      forced=!!d;menu.hidden=forced;header.lastChild.disabled=forced;
      modal.scrollTop=0;
      if(!d){
        const cards=el("div","m46results",...[...draws].sort((a,b)=>b.stars-a.stars).map(d=>reward(d)));
        section.replaceChildren(stack(h("Получено"),cards,btn("К баннеру",render,false,"major")));
        return;
      }
      let consumed=false;
      const proceed=()=>{if(!next.disabled&&!consumed){consumed=true;cardIndex++;reveal()}};
      const next=btn(cardIndex+1===draws.length?"К результатам":"Дальше",proceed,d.stars===5,"major");
      const scene=reward(d,true);scene.classList.add("solo");
      scene.onclick=proceed;
      const controls=row(sub((cardIndex+1)+" / "+draws.length),d.stars<5&&!skip?btn("Пропустить",()=>{skip=true;reveal()}):"",next);
      section.replaceChildren(stack(scene,controls));
      cue(d.id===0?"summonGold":d.id===1?"summonWand":d.id<4?"summonPet":d.stars===4?"summonPurple":"summonBlue");
      if(d.stars>=4)for(let i=0;i<d.stars;i++)cue("summonStar",i*165+220);
      if(next.disabled)timer=setTimeout(()=>{next.disabled=false;next.focus({preventScroll:true})},1350);
      else next.focus({preventScroll:true});
    }
  };
})();
