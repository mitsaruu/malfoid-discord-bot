import * as module from './scene.js';
import {blackjack,poker} from './demo.mjs';
import '../../miniapp/dealer.js';
import '../../miniapp/table_blackjack.js';
import '../../miniapp/poker.js';

const model=Uint8Array.from(atob(document.getElementById('glb').textContent.trim()),c=>c.charCodeAt(0)).buffer;
window.dealerPreview={module,model};
const games={}, engines={blackjack:blackjack(),poker:poker()};
let active;
function show(name){
  if(name===active)return;
  if(active){games[active].hide();document.getElementById(active).hidden=true}
  active=name;
  for(const button of document.querySelectorAll('nav button'))button.setAttribute('aria-pressed',String(name===button.dataset.mode));
  const root=document.getElementById(name);
  root.hidden=false;
  if(!games[name]){
    const request=async (action,fields)=>engines[name](action,fields);
    games[name]=window.CasinoGames[name]({root,request});
    const tabs=root.querySelectorAll('.casino-modes button');
    tabs[name==='poker'?1:0].click();
    tabs[0].hidden=tabs[1].hidden=true;
    const balance=root.querySelector('.casino-balance');
    new MutationObserver(()=>{
      if(root.hidden)return;
      document.querySelector('#bank').textContent=name==='poker'?'Блайнды  5 / 10':balance.textContent.replace('Баланс ','').replace('монет','фишек');
    }).observe(balance,{childList:true});
    if(name==='blackjack')root.querySelector('input').value='100';
    root.querySelectorAll('label').forEach(l=>{if(l.firstChild?.nodeType===3)l.firstChild.nodeValue=l.firstChild.nodeValue.replace('монетах','фишках')});
  }
  document.querySelector('#bank').textContent=name==='poker'?'Блайнды  5 / 10':'';
  games[name].show();
}
for(const button of document.querySelectorAll('nav button'))button.onclick=()=>show(button.dataset.mode);
show(location.hash==='#poker'?'poker':'blackjack');
