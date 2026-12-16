// This file is appended only to the local HTML. Do not impersonate Discord peers.
(()=>{
  const style=document.createElement('style');
  style.textContent=`
    .casino-dock[inert]{opacity:.56}
    .preview-note{color:#b9daca;font-size:14px;line-height:1.45;border-left:3px solid #8cc9aa;padding:10px 12px;background:#1a2622}
    :is(#weather-title,#ai-title,#forecasts h1,#exchange h1)::after{content:"Демо";display:inline-block;font:600 12px system-ui;letter-spacing:normal;color:#c5ead3;background:#21342b;border-radius:10px;padding:4px 8px;vertical-align:middle;margin-left:8px}
  `;
  document.head.append(style);
  for(const [id,index] of [['poker',0],['blackjack',1],['durak',0]]){
    const root=document.getElementById(id);
    const note=document.createElement('p');
    note.className='preview-note';
    note.textContent='Предпросмотр сетевого стола. Чтобы играть с другими участниками, откройте Mini App в Discord.';
    const update=()=>{
      const modes=root.querySelector('.casino-modes');
      if(!modes)return;
      if(!note.isConnected)root.querySelector('.casino-header').after(note);
      const online=modes.children[index]?.getAttribute('aria-pressed')==='true';
      note.hidden=!online;
      for(const dock of root.querySelectorAll('.casino-dock,.durak-mode-panel:first-of-type'))dock.inert=online;
    };
    new MutationObserver(update).observe(root,{childList:true,attributes:true,subtree:true,attributeFilter:['aria-pressed']});
    update();
  }
})();
