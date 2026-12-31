"use strict";
// Exact original SVG contours and motion layers from the owner's Malfoid HTML demo.
// Hidden species always render a silhouette and never request an unlocked texture.
(function(root){
 const sizes={stellochka:18,onyx:21,huang:22};
 const shadows={stellochka:'secret-pet-silhouette.webp',onyx:'shadow21.png',huang:'shadow22.png'};
 const isRare=key=>Object.hasOwn(sizes,key);
 const repeat46=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
 const tag=(cls,html,style)=>'<span class="'+cls+'" style="'+style+'" aria-hidden="true">'+html+'</span>';
 const escAttr=x=>String(x).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 let uid46=0;
 const assetRoot=typeof document!=="undefined"&&document.currentScript?.src?new URL(".",document.currentScript.src).href:"static/";
 function asset(name){
   if(typeof petImages!=="undefined"&&name.startsWith('pets/')&&petImages[name.slice(5)])return petImages[name.slice(5)];
   if(typeof previewClips!=="undefined"&&previewClips[name])return previewClips[name];
   return assetRoot+name;
 }
 function uploadedTexture(source,key){
   if(typeof source!=="string")return null;
   if(key==="stellochka"&&/^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(source))return source;
   if(key==="onyx"&&source==="static/summon-onyx46.png")return asset("summon-onyx46.png");
   if(key!=="stellochka"&&source===('static/'+'pets/'+key+'.webp'))return asset('pets/'+key+'.webp');
   return null;
 }
 const petContours46={"jacket": "M160 175L169 156Q205 158 233 137L247 154 265 176Q295 192 306 194Q323 199 333 239L342 275L330 330 308 356 308 400H100L105 346 88 340 87 275 99 213Q101 201 118 194L145 184Z", "head": "M172 149Q149 140 157 105L152 99 150 88 145 92 147 74 156 56 176 37 194 33 213 36 230 45 248 69 254 98 250 112 245 124 237 128 238 154 231 179Q205 196 175 184L171 173Z", "gpu": "M13 212 56 189Q64 186 70 194L95 244 100 243 121 288 121 294 103 303 103 331 97 353 83 371Q55 366 48 341L47 322 51 310 38 291 38 278 32 272 32 261 26 252 34 245 12 216Z", "card": "M228 253 231 243 388 243 387 267 356 268 339 286 346 300 351 315 Q365 361 322 399L306 379 287 320 284 297 277 286 267 272 228 269Z", "skull": "M166 25Q166 15 199 15Q233 15 234 24L233 58 234 66 230 70 230 106 229 114Q229 123 241 129Q285 152 280 202L278 250Q286 266 276 275L275 348Q276 377 249 382Q197 390 149 382Q122 380 122 346L122 277Q116 270 121 255L121 236Q108 153 156 130Q170 124 170 113L170 70 166 62Z"};
const rareThemes={18:['flare','#ffaf55','#ff4b11'],21:['umbra','#d7a4ff','#9250ff'],22:['core','#ceff73','#68ffb5']}
function relicPortrait(i,sz=152,framed=false,url){
 const [kind,accent]=rareThemes[i],k='rpet'+ ++uid46
 const layer=(key,path)=>'<clipPath id="'+k+key+'"><path d="'+path+'"/></clipPath><use href="#'+k+'src" clip-path="url(#'+k+key+')"/>'
 const rotor='<g transform="translate(55.8 221.6) rotate(-35) scale(.785 1)"><circle r="30.6" fill="#060911" stroke="#997e9b" stroke-width="1.25"/><circle r="28.4" fill="none" stroke="#7cfbbc" stroke-width=".92" opacity=".8"/><g class="rotor46">'+repeat46(9,n=>'<path transform="rotate('+40*n+')" d="M-1 -5Q-16 -18 -9 -26Q-1 -29 7 -26Q-1 -18 4 -5Z" fill="url(#'+k+'blade)" stroke="#c3ccc4" stroke-width=".42"/>')+'</g><circle r="7" fill="#1d252c" stroke="#d3ccdb" stroke-width="1.2"/><circle r="3" fill="#b5fca9"/></g>'
 let defs='<image id="'+k+'src" width="400" height="400" href="'+url+'" preserveAspectRatio="xMidYMid meet"/><linearGradient id="'+k+'blade" x2="1" y2=".3"><stop stop-color="#293033"/><stop offset=".44" stop-color="#a79ca7"/><stop offset=".53" stop-color="#62636b"/><stop offset="1" stop-color="#242b33"/></linearGradient>'
 let fg=''
 if(i===22){
  // Independent pivots at the neck and forearms keep the electronics in the hands.
  const jacket=petContours46.jacket
  const head=petContours46.head
  const gpu=petContours46.gpu
  const card=petContours46.card
  fg='<g class="coreBreath"><path fill="#161519" d="M123 229 111 314 65 332 100 363 122 345 289 348 311 388 329 364 329 286 311 240Z"/>'+layer('jacket',jacket)+
   '<g class="coreHead">'+layer('head',head)+'<path class="visorFlash" d="M160 87Q193 79 219 84L212 92Q179 89 162 95Z" fill="#d0ffeb"/><path d="M147 82Q160 20 213 37" fill="none" stroke="#e4ffa3" stroke-width="1" opacity=".6"/></g>'+
   '<g class="gpuLift">'+layer('gpu',gpu)+rotor+'<path d="M20 212 58 191Q64 188 68 195L88 233M81 306 115 292" fill="none" stroke="#d6ff94" stroke-width="1.4" class="railGlow"/></g>'+
   '<g class="deckLift">'+layer('deck',card)+'<g transform="translate(232 246) rotate(-.4)"><path d="M0 0H152" stroke="#68ecaf" stroke-width="1.7"/><path d="M0 0H152" stroke="#eeffc4" stroke-width="2.9" class="ledRun"/>'+repeat46(6,j=>'<rect x="'+(4+j*5)+'" y="7" width="3" height="2" fill="#a5ff74" class="ledBit" style="animation-delay:-'+j*.16+'s"/>')+'</g></g></g>'
 }else if(i===21){
  const skull=petContours46.skull
  defs+='<radialGradient id="'+k+'eye"><stop stop-color="#fff5ff"/><stop offset=".2" stop-color="#f8a5ff"/><stop offset=".52" stop-color="#a733fa" stop-opacity=".85"/><stop offset="1" stop-color="#4f008e" stop-opacity="0"/></radialGradient>'
  fg='<g class="skullFloat">'+layer('skull',skull)+'<g class="eyeGlow">'+[174,247].map((x,n)=>'<ellipse cx="'+x+'" cy="242" rx="'+(n?21:28)+'" ry="15" fill="url(#'+k+'eye)"/><path d="M'+(x-18)+' 242h36" stroke="#e699ff"/>').join('')+'</g><path d="M124 213Q117 157 160 134M276 220Q290 143 232 129M139 373Q154 386 223 382" stroke="#d6b3ff" stroke-width="2.4" stroke-linecap="round" fill="none" class="shardSheen"/></g>'
 }else{
  fg='<g class="starLift"><use href="#'+k+'src"/><path d="M84 312 126 302 151 308 203 295 243 304 294 304 M96 59Q57 97 75 119 M295 94Q327 108 342 140" stroke="#fff3a7" stroke-width="2.5" fill="none" class="shardSheen"/></g>'
 }
 // The small version keeps the same motifs without running a canvas per inventory slot.
 if(!framed&&i===21){
  fg='<g class="umbraStones">'+repeat46(9,n=>'<g transform="rotate('+40*n+' 200 200) translate(200 30) rotate(23)"><path d="M0 -25 10 0 0 20 -10 -4Z" fill="#9852d5" stroke="#f4dcff" stroke-width="2.1"/><path d="M0 -25 0 20 -10 -4Z" fill="#d6b3ff"/></g>')+'</g>'+fg
 }
 const stage='<svg class="liveArt" viewBox="0 0 400 400" aria-hidden="true"><defs>'+defs+'</defs>'+fg+'</svg>'
 return tag('relicArt '+kind+(framed?' bigRelic':' miniRelic'),'<span class="relicAura"></span>'+stage,'width:'+sz+'px;--relic:'+accent)
}



 function markup(key,{source,hidden=false,size=98,framed=false}={}){
   if(!isRare(key))return '';
   const n=Math.max(16,Math.min(800,Number(size)||98));
   const safe=uploadedTexture(source,key);
   if(hidden||key==='stellochka'&&!safe){
     return tag('petContour46 relicSealed46','<img alt="" decoding="async" src="'+escAttr(asset(shadows[key]))+'">','width:'+n+'px');
   }
   return relicPortrait(sizes[key],n,framed,escAttr(safe||asset('pets/'+key+'.webp')));
 }
 function art(key,options){
   const html=markup(key,options);if(!html)return null;
   const t=document.createElement('template');t.innerHTML=html;
   const node=t.content.firstElementChild;node.dataset.relicKey=key;return node;
 }
// Malfoid-v45-46-demo.html, paintRare and filmRelic. Only the two summon species
// have a five-star film. The caller selects the key after checking discovery.
const relicDelay=i=>i===21?2.7:2.2
const sat46=v=>Math.max(0,Math.min(1,v))
function fade46(a,b,x){const u=sat46((x-a)/(b-a));return u*u*(3-2*u)}
const fixed46=n=>{let v=Math.sin(n*831.221+85.33)*17512.3543;return v-Math.floor(v)}
const dust46=Array.from({length:156},(_,i)=>[fixed46(i),fixed46(191+i),fixed46(426+i),fixed46(638+i)])
function paintRare(c,i,w,h,cy,unit,t){
 const [,pale,deep]=rareThemes[i],fire=i===18
 const T=relicDelay(i),d=t-T,charge=fade46(0,T-.1,t),hit=fade46(-.19,.06,d)*(1-fade46(.06,.68,d)),arrive=fade46(-.3,.52,d)
 const tau=2*Math.PI,cos=Math.cos,sin=Math.sin
 const W=w/unit,H=h/unit,V=cy/unit,span=W/2
 c.save();c.translate(w/2,cy);c.scale(unit,unit)
 const grad=(x,y,n,col,p)=>{if(p<.002)return;const g=c.createRadialGradient(x,y,0,x,y,n);g.addColorStop(0,col);g.addColorStop(1,col+'00');c.globalAlpha=Math.min(1,p);c.fillStyle=g;c.fillRect(x-n,y-n,2*n,2*n)}
 const line=(x,y,X,Y,col,a,l=1)=>{c.globalAlpha=a;c.strokeStyle=col;c.lineWidth=l;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()}
 const arc=(r,ang,len,col,a,l=1,y=0)=>{c.globalAlpha=a;c.lineWidth=l;c.strokeStyle=col;c.beginPath();c.arc(0,y,r,ang,ang+len);c.stroke()}
 const star=(x,y,r,col,a)=>{c.globalAlpha=a;c.fillStyle=col;c.beginPath();c.moveTo(x,y-r);c.lineTo(x+r*.16,y-r*.16);c.lineTo(x+.72*r,y);c.lineTo(x+.16*r,y+.13*r);c.lineTo(x,y+r);c.lineTo(x-.16*r,y+.15*r);c.lineTo(x-.72*r,y);c.lineTo(x-.16*r,y-.16*r);c.fill()}
 c.globalCompositeOperation='source-over';c.globalAlpha=1;c.fillStyle=fire?'#150810':'#09071b';c.fillRect(-span,-V,W,H)
 c.globalCompositeOperation='lighter'
 grad(0,0,500,deep,.14+arrive*.1)
 grad(0,-95,165,pale,.12+.14*charge)
 const load=fade46(.3,1.45,t)
 if(fire){
  // A pair of layered wings appears from the centre. Orange light travels along each feather.
  const spread=fade46(.75,2.64,t)
  for(let side of [-1,1]){
   c.save();c.scale(side,1)
   for(let n=0;n<12;n++){
    let m=n/11,q=spread*.83+.17,u=q*(350-156*m)+9*sin(t*2.7+n*.2),v=-215+350*m+12*cos(t*1.7+n*.21)
    c.beginPath();c.moveTo(15,35);c.quadraticCurveTo(.7*u,v-22,u,v);c.quadraticCurveTo(u*.69,v+66,15,80);c.closePath()
    let g=c.createLinearGradient(36,0,u,v);g.addColorStop(0,'#ffb13b');g.addColorStop(.63,'#e52706');g.addColorStop(1,'#ff781100')
    c.fillStyle=g;c.globalAlpha=spread*(.17+.08*sin(n+t));c.fill()
    c.globalAlpha=spread*(.46-.02*n);c.strokeStyle=g;c.lineWidth=1.7;c.stroke()
   }
   c.restore()
  }
  grad(0,40,204,deep,charge*.54)
  for(let j=0;j<3;j++){
   let r=135+j*19+charge*14+hit*19
   arc(r,0,tau,pale,.24*load,1.2)
   for(let k=0;k<5;k++)arc(r,k*tau/5+(j%2?-1:1)*(.35*t+charge*.9)+j,1.05-.19*j,j===1?'#ff6027':pale,load*.86,2)
  }
  for(let j=0;j<44;j++){
   let a=j*tau/44+t*.13,rr=183+6*sin(3*a+t)
   line(rr*cos(a),rr*sin(a),(rr+8)*cos(a),(rr+8)*sin(a),pale,.48*load)
   if(j%4===0)star(rr*cos(a),rr*sin(a),10,pale,.9*load)
  }
 }else{
  // Violet eclipse, a singularity surrounded by orbiting obsidian shards.
  const radius=128+10*sin(t*1.4)+hit*28
  grad(0,-6,264,deep,.46+.32*charge)
  c.globalCompositeOperation='source-over';c.globalAlpha=load*.94;c.fillStyle='#090513'
  c.beginPath();c.arc(0,-6,radius,0,tau);c.fill()
  c.globalCompositeOperation='lighter'
  for(let n=0;n<5;n++)arc(radius,n*1.26+t*.38,1.35,pale,load*[.38,.68,.86,.62,.22][n],2,-6)
  arc(radius+9,t*.32,Math.PI*1.8,pale,load*.55,1,-6)
  let a=t*1.06,xx=radius*cos(a),yy=radius*sin(a)-6;grad(xx,yy,39,pale,load*.75);star(xx,yy,32,'#fff3ff',load)
  // Two shifting strands of mist on each side.
  for(let side of [-1,1]){
   let fog=c.createLinearGradient(0,-295,0,180)
   fog.addColorStop(0,pale+'00');fog.addColorStop(.26,pale);fog.addColorStop(.78,pale);fog.addColorStop(1,pale+'00')
   for(let n=0;n<17;n++){
    let f=n/16
    c.beginPath();c.moveTo(side*30,184+f*25)
    c.bezierCurveTo(side*(410+60*sin(t+f)),55+f*48,side*(49+44*cos(t+f)), -41+f*110,side*(206+75*sin(t*.71+f)), -254-f*40)
    c.globalAlpha=load*(.09+.04*sin(n+t));c.strokeStyle=fog;c.lineWidth=n%4?1:5;c.stroke()
   }
  }
  for(let j=0;j<26;j++){
   const [q,o,v]=dust46[j]
   let a=t*(j%2?1:-1)*.12+tau*q,r=144+o*120+hit*56
   c.save();c.translate(r*cos(a),r*sin(a)*.78-12);c.rotate(a+t*.51);c.scale(.37+v,.37+v)
   c.beginPath();c.moveTo(0,-18);c.lineTo(-7,1);c.lineTo(1,21);c.lineTo(7,1);c.closePath()
   c.globalAlpha=load*.58;c.fillStyle='#653aa5';c.fill();c.strokeStyle=pale;c.lineWidth=1;c.stroke()
   line(0,-18,1,21,pale,load*.75);c.restore()
  }
 }
 for(let j=0;j<(W<660?84:148);j++){
  const [a,q,b,v]=dust46[j],f=(q+t*(.048+v*.12))%1
  let x=(a-.5)*W+24*sin(f*6+4*b),y=H*(1-f)-V,alpha=sin(f*Math.PI)*(.38+.45*b)
  if(j%3===0)star(x,y,1.4+3.1*b,pale,alpha)
  else line(x,y,x+b*3,y+v*v*10+1,j%2?deep:pale,alpha,1+b)
  if(d>-.18&&d<1.5&&j<80){
   const u=fade46(-.18,1.65,d),th=a*tau,r=38+Math.pow(u,.57)*(135+360*q)
   line(cos(th)*r,sin(th)*r,cos(th)*(r+4+21*b),sin(th)*(r+4+21*b),pale,(1-u)*.84,1+b)
  }
 }
 if(hit>0){grad(0,0,520,pale,hit*.9);grad(0,0,226,'#fffde5',hit);line(-span,0,span,0,pale,hit,2.3)}
 c.restore()
}


function filmRelic(ctx,key,vw,vh,t,mid){
 if(!['stellochka','onyx'].includes(key)||t<=mid+.02||!vw||!vh)return
 const i=sizes[key]
 ctx.save()
 ctx.globalAlpha=fade46(mid+.02,mid+.53,t)
 // Full opacity only after the gold reveal. Reuse an offscreen layer during that transition.
 let alpha=ctx.globalAlpha
 const unit=Math.min(vw*.64,vh*.39,540)/326
 if(alpha<1){
  const lay=filmRelic.layer??=document.createElement('canvas')
  if(lay.width!==Math.round(vw)||lay.height!==Math.round(vh)){lay.width=Math.round(vw);lay.height=Math.round(vh)}
  paintRare(lay.getContext('2d'),i,vw,vh,vh*.38,unit,t-mid+relicDelay(i)+.33)
  ctx.drawImage(lay,0,0,vw,vh)
 }else paintRare(ctx,i,vw,vh,vh*.38,unit,t-mid+relicDelay(i)+.33)
 const shade=ctx.createLinearGradient(0,vh*.47,0,vh)
 shade.addColorStop(0,'#00000000');shade.addColorStop(.58,'#06080ea8');shade.addColorStop(1,'#06080eea')
 ctx.fillStyle=shade;ctx.fillRect(0,0,vw,vh)
 ctx.restore()
}
 // Case theatre uses the same local renderer and exact demo coordinates.
 function caseField(ctx,key,w,h,t){
   if(!isRare(key)||!w||!h||!ctx)return;
   paintRare(ctx,sizes[key],w,h,h*.407,Math.min(w/440,h/674),t);
 }
 const api={markup,art,isRare,filmRelic,caseField};
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
 else root.MalfoidRelic46=api;
})(typeof window!=="undefined"?window:globalThis);
