'use strict';
const announcements = (() => {
  const events = [
    ['Roblox · Релиз игры','Китай-город','26 декабря · 21:00 МСК','2026-12-26T21:00:00+03:00'],
    ['SpaceX · Окно запуска','Starship · Полёт 16','21 декабря · 00:00 МСК','2026-12-21T00:00:00+03:00']
  ];
  const source = 'https://www.spacex.com/launches/starship-flight-16/';
  const utc = ms => new Date(ms).toISOString().replace(/[-:]/g,'').slice(0,15)+'Z';
  function countdown(i) {
    const n = Math.ceil((Date.parse(events[i][3])-Date.now())/1000);
    if(n<=0) return i?'Проверить окно запуска':'Время релиза наступило';
    const pad = x => String(Math.floor(x)).padStart(2,'0');
    return Math.floor(n/86400)+' д '+pad(n/3600%24)+':'+pad(n/60%60)+':'+pad(n%60);
  }
  function calendar(i) {
    const [tag,title,,time] = events[i], start = Date.parse(time);
    const from = utc(start), to = utc(start+(i?75:30)*60000);
    const url = new URL('https://calendar.google.com/calendar/render');
    url.search = new URLSearchParams({action:'TEMPLATE',text:title,dates:from+'/'+to,details:i?tag+' · '+source:tag});
    const ics = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Malfoid//Events//RU','BEGIN:VEVENT',
      'UID:malfoid-'+start+'@local','DTSTAMP:'+utc(Date.now()),'DTSTART:'+from,'DTEND:'+to,
      'SUMMARY:'+title,...(i?['STATUS:TENTATIVE','URL:'+source]:[]),'END:VEVENT','END:VCALENDAR',''].join('\r\n');
    return {link:url.href,ics};
  }
  function show(i, modal, openExternal) {
    const [tag,title,date] = events[i], {link,ics} = calendar(i);
    const box = modal(title,`<div class="poster34 ${i?'star34':''}" role="img" aria-label="${title}"></div>
      <small>${tag}</small><h3>${date}</h3><div id="remain34">${countdown(i)}</div>
      <p>${i?'Плановое окно запуска длится 75 минут. SpaceX может изменить дату или время.':'Релиз игры «Китай-город» в Roblox. Зимняя Москва ждёт вас 26 декабря.'}</p>
      ${i?'<a class="source38" href="'+source+'" target="_blank" rel="noopener noreferrer">Страница полёта SpaceX ↗</a>':''}
      <div class="line34"><button type="button" class="mint34" aria-expanded="false" data-calendar>В календарь</button>
      <button type="button" class="link34" data-next>${i?'Китай-город':'Starship'} →</button></div>
      <div class="options38" hidden>
      <a href="${link}" target="_blank" rel="noopener noreferrer">Google Календарь ↗</a>
      ${openExternal?'':'<button type="button" data-ics>Скачать .ics</button>'}
      <button type="button" data-copy>Копировать событие</button></div>
      <div role="status"></div><textarea hidden readonly aria-label="Данные для копирования"></textarea>`);
    const get = s => box.querySelector(s);
    const timer = setInterval(()=>{get('#remain34').textContent=countdown(i)},1000);
    box.addEventListener('close',()=>clearInterval(timer),{once:true});
    get('[data-calendar]').onclick = e => {
      const o=get('.options38');
      o.hidden=!o.hidden;
      e.currentTarget.setAttribute('aria-expanded',String(!o.hidden));
      if(!o.hidden)o.scrollIntoView({block:'nearest'});
    };
    get('[data-next]').onclick = ()=>show(1-i,modal,openExternal);
    function manual(value){
      get('[role=status]').textContent='Выделите и скопируйте вручную';
      const text=get('textarea');
      text.hidden=false;
      text.value=value;
      text.focus();
      text.select();
    }
    get('[data-copy]').onclick=async()=>{
      const text=title+' · '+date+(i?' · '+source:'');
      try{
        await navigator.clipboard.writeText(text);
        get('textarea').hidden=true;
        get('[role=status]').textContent='Событие скопировано';
      }catch{manual(text)}
    };
    if(openExternal) {
      for(const a of box.querySelectorAll('a')) a.onclick=async e=>{
        e.preventDefault();
        get('[role=status]').textContent='Открываю ссылку через Discord…';
        try{
          const reply=await openExternal(a.href);
          if(reply?.opened===false)manual(a.href);
          else get('[role=status]').textContent='';
        }catch{manual(a.href)}
      };
    }else{
      get('[data-ics]').onclick=()=>{
        const a=document.createElement('a');
        a.download=(i?'Starship-16':'Kitay-gorod')+'.ics';
        a.href=URL.createObjectURL(new Blob([ics],{type:'text/calendar'}));
        box.append(a);a.click();a.remove();
        setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      };
    }
  }
  return {events,countdown,calendar,show};
})();
