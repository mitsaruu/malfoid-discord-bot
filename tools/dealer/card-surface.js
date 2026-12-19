import {paint} from './room.js'
export function cardTexture(label){
  return paint(288,400,(g,w,h)=>{
    g.beginPath();g.roundRect(2,2,w-4,h-4,17);
    g.fillStyle=label?'#fff9e9':'#18313c';g.fill();
    g.strokeStyle='#e3c18d';g.lineWidth=4;g.stroke();g.clip();
    g.textAlign='center';g.textBaseline='middle';
    if(!label){
      g.strokeStyle='#baab7470';g.lineWidth=2;
      for(let x=-h;x<w+h;x+=30){
        g.beginPath();g.moveTo(x,0);g.lineTo(x+h,h);g.moveTo(x,h);g.lineTo(x+h,0);g.stroke();
      }
      g.strokeStyle='#ffe0a2';g.lineWidth=5;g.strokeRect(16,16,w-32,h-32);
      g.translate(w/2,h/2);g.rotate(Math.PI/4);g.fillStyle='#153341';g.fillRect(-65,-65,130,130);
      g.strokeRect(-65,-65,130,130);g.rotate(-Math.PI/4);
      g.fillStyle='#ffdfa3';g.font='90px Georgia';g.fillText('♠',0,0);
      return;
    }
    const suit=label.slice(-1),rank=label.slice(0,-1);
    g.fillStyle='♥♦'.includes(suit)?'#b52743':'#162330';
    for(let i=0;i<2;i++){
      g.font='bold 92px Georgia, serif';g.fillText(rank,54,60,92);
      g.font='64px Georgia';g.fillText(suit,52,133);
      g.translate(w,h);g.rotate(Math.PI);
    }
    g.font='148px Georgia';g.fillText(suit,144,204);
  });
}
