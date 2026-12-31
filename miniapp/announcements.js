'use strict';
const announcements = (() => {
  const events = [
    ['Roblox · Релиз игры','Китай-город','Скоро',null],
  ];
  const utc = ms => new Date(ms).toISOString().replace(/[-:]/g,'').slice(0,15)+'Z';
  function countdown(i) {
    const start = Date.parse(events[i][3]);
    if(!Number.isFinite(start)) return events[i][2];
    const n = Math.ceil((start-Date.now())/1000);
    if(n<=0) return 'Время релиза наступило';
    const pad = x => String(Math.floor(x)).padStart(2,'0');
    return Math.floor(n/86400)+' д '+pad(n/3600%24)+':'+pad(n/60%60)+':'+pad(n%60);
  }
  function calendar(i) {
    const [tag,title,,time] = events[i], start = Date.parse(time);
    if(!Number.isFinite(start)) return null;
    const from = utc(start), to = utc(start+30*60000);
    const url = new URL('https://calendar.google.com/calendar/render');
    url.search = new URLSearchParams({action:'TEMPLATE',text:title,dates:from+'/'+to,details:tag});
    const ics = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Malfoid//Events//RU','BEGIN:VEVENT',
      'UID:malfoid-'+Date.UTC(2026,11,30,19)+'@local','SEQUENCE:1','DTSTAMP:'+utc(Date.now()),'DTSTART:'+from,'DTEND:'+to,
      'SUMMARY:'+title,'END:VEVENT','END:VCALENDAR',''].join('\r\n');
    return {link:url.href,ics};
  }
  function show(i, modal, openExternal) {
    const [tag,title,date] = events[i], entry = calendar(i);
    if(!entry) return modal(title,`<div class="poster34" role="img" aria-label="${title}"></div><small>${tag}</small><h3>${date}</h3><p>Релиз игры «Китай-город» в Roblox. Дату релиза объявим позже.</p>`);
    const {link,ics} = entry;
    const box = modal(title,`<div class="poster34" role="img" aria-label="${title}"></div>
      <small>${tag}</small><h3>${date}</h3><div id="remain34">${countdown(i)}</div>
      <p>Релиз игры «Китай-город» в Roblox. Зимняя Москва ждёт вас ${date.replace(' · ',' в ')}.</p>
      <div class="line34"><button type="button" class="mint34" aria-expanded="false" data-calendar>В календарь</button></div>
      <div class="options38" hidden>
      <a href="${link}" target="_blank" rel="noopener noreferrer">Google Календарь ↗</a>
      ${openExternal?'':'<button type="button" data-ics>Скачать .ics</button>'}
      <button type="button" data-copy>Копировать событие</button></div>
      <div role="status"></div><textarea hidden readonly aria-label="Данные для копирования"></textarea>`);
    const get = s => box.querySelector(s);
    const start=Date.parse(events[i][3]);
    const timer = Date.now()<start ? setInterval(()=>{
      get('#remain34').textContent=countdown(i);
      if(Date.now()>=start)clearInterval(timer);
    },1000) : undefined;
    box.addEventListener('close',()=>clearInterval(timer),{once:true});
    get('[data-calendar]').onclick = e => {
      const o=get('.options38');
      o.hidden=!o.hidden;
      e.currentTarget.setAttribute('aria-expanded',String(!o.hidden));
      if(!o.hidden)o.scrollIntoView({block:'nearest'});
    };
    function manual(value){
      get('[role=status]').textContent='Выделите и скопируйте вручную';
      const text=get('textarea');
      text.hidden=false;
      text.value=value;
      text.focus();
      text.select();
    }
    get('[data-copy]').onclick=async()=>{
      const text=title+' · '+date;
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
        const a=document.createElement('a');a.download='Kitay-gorod.ics';
        a.href=URL.createObjectURL(new Blob([ics],{type:'text/calendar'}));
        box.append(a);a.click();a.remove();
        setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      };
    }
  }
  return {events,countdown,calendar,show};
})();
