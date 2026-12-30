// Vector stamps. One silhouette per achievement, shared by medals and role marks.
const stamps={
 5:['#da9958','M24 28h52v46H24zM32 43v22h36V43ZM38 19h6v17h-6zM56 19h6v17h-6zM37 53l5-4 5 5 12-10 5 5-17 14z'],
 9:['#29b888','M31 25H69V30H79V37Q79 52 63 55Q59 61 54 62V68L65 71V76H35V71L46 68V62Q41 61 37 55Q21 52 21 37V30H31ZM31 36H27Q27 46 34 48ZM69 36H73Q73 46 66 48ZM50 31L53 38L61 39L55 45L56 52L50 48L44 52L45 45L39 39L47 38Z'],
 1:['#308afa','M20 42L33 27H67L80 42L50 75ZM29 40H38L35 33ZM40 32L43 39L48 32ZM46 40H54L50 35ZM52 32L57 39L60 32ZM65 33L62 40H71ZM29 45L44 62L38 45ZM43 45L50 65L57 45ZM62 45L56 62L71 45Z'],
 0:['#159768','M23 37L38 46L50 27L62 46L77 37L70 61H30ZM50 42L44 51L50 57L56 51ZM30 65H70V71H30ZM46 24a4 4 0 1 0 8 0a4 4 0 1 0-8 0M18 33a4 4 0 1 0 8 0a4 4 0 1 0-8 0M74 33a4 4 0 1 0 8 0a4 4 0 1 0-8 0'],
 10:['#9254d0','M22 37L50 22L78 37V41H22ZM46 33L50 29L54 33L50 37ZM28 45H36V64H28ZM46 45H54V64H46ZM64 45H72V64H64ZM24 67H76V71H24ZM20 74H80V78H20Z'],
 3:['#ae47cc','M50 20C45 30 25 38 25 51C25 65 40 68 47 59Q46 69 37 74H63Q54 69 53 59C60 68 75 65 75 51C75 38 55 30 50 20ZM50 35L53 44L61 48L53 51L50 60L47 51L39 48L47 44Z'],
 11:['#ec4354','M37 24L24 28Q21 29 22 33L31 71Q32 75 36 74L53 70H40Q36 70 36 66V30ZM44 23H72Q76 23 76 27V64Q76 68 72 68H44Q40 68 40 64V27Q40 23 44 23ZM58 31L48 45L58 59L68 45ZM45 28V34H49V28ZM67 57V63H71V57Z'],
 2:['#6549f0','M34 53Q45 26 76 24Q74 55 47 66ZM51 42A7 7 0 1 0 65 42A7 7 0 1 0 51 42ZM39 35L29 37L19 51L30 50ZM65 61L63 71L49 81L50 70ZM32 57Q24 62 22 78Q38 76 43 68L36 68L30 70L32 64Z'],
 12:['#ef7138','M59 37L64 42L61 47A20 20 0 1 1 49 37L53 32ZM31 57H37Q37 49 45 49V43Q31 44 31 57ZM58 32Q57 21 67 21L66 26Q62 26 63 34ZM74 19L76 26L84 29L76 32L74 40L71 32L64 29L71 26Z'],
 4:['#15b6a4','M28 64Q28 59 36 54Q40 51 43 46Q50 39 57 46Q60 51 64 54Q72 59 72 64Q72 76 60 73Q50 69 40 73Q28 76 28 64ZM35 31a6 9 0 1 0 12 0a6 9 0 1 0-12 0M53 31a6 9 0 1 0 12 0a6 9 0 1 0-12 0M22 43a5.8 8 0 1 0 11.6 0a5.8 8 0 1 0-11.6 0M66.4 43a5.8 8 0 1 0 11.6 0a5.8 8 0 1 0-11.6 0'],
 6:['#2377cc','M24 28Q38 27 48 34V68Q38 61 24 62ZM52 34Q62 27 76 28V62Q62 61 52 68ZM29 36V40L43 43V39ZM29 45V49L43 52V48ZM57 39V43L71 40V36ZM57 48V52L71 49V45ZM20 66Q37 65 50 73Q63 65 80 66V71Q65 70 50 79Q35 70 20 71Z'],
 7:['#12a878','M21 51L40 32L51 42L64 29L58 23H79V44L73 38L51 58L40 48L28 59ZM27 64L37 55V73H27ZM45 60L50 65L55 60V73H45ZM63 53L73 44V73H63Z'],
 13:['#268ed8','M54 21L60 38L78 36L64 48L71 65L55 56L41 68L44 50L28 42L47 39ZM54 35L51 43L43 44L50 48L49 55L55 50L62 54L59 46L65 42L57 43ZM36 51L20 65L37 57ZM37 61L24 78L36 70ZM33 19L35 26L42 28L35 30L33 37L31 30L24 28L31 26Z'],
 14:['#c57824','M30 22H70V28H30ZM30 72H70V78H30ZM34 31H66Q66 43 55 50Q66 57 66 69H34Q34 57 45 50Q34 43 34 31ZM40 35H60L58 40H42ZM50 54Q42 59 40 65L50 60L60 65Q58 59 50 54Z'],
 8:['#13b975','M50 76C45 70 22 55 22 41C22 23 42 21 50 34C58 21 78 23 78 41C78 55 55 70 50 76ZM50 38L53 48L63 51L53 54L50 64L47 54L37 51L47 48Z'],
 15:['#6080d5','M39 25H61V32L56 37L61 55H39L44 37L39 32ZM34 58H66V65H34ZM29 68H71V75H29ZM47 14H53V19H58V23H42V19H47Z'],
 116:['#229b8a','M25 25H75V75H25ZM31 31V69H69V31ZM50 36L54 45L64 46L56 53L59 63L50 57L41 63L44 53L36 46L46 45Z'],
 117:['#7678d7','M50 20L58 39L79 41L63 55L68 76L50 65L32 76L37 55L21 41L42 39Z'],
 118:['#2690cb','M26 27H74V73H26ZM31 32V68H69V32ZM36 37H50V50H36ZM50 50H64V63H50Z'],
 119:['#ea8946','M27 29H73Q76 29 76 32V71Q76 74 73 74H27Q24 74 24 71V32Q24 29 27 29ZM30 43V68H70V43ZM37 56L42 51L48 57L59 46L64 51L48 65ZM34 20H41V27H34ZM59 20H66V27H59Z'],
 120:['#b97232','M22 28L50 43L78 28V41L50 56L22 41ZM25 49L50 62L75 49V61L50 76L25 61Z']
,
 16:['#6bd9a7', 'M22 35H78V68Q78 75 71 75H29Q22 75 22 68ZM34 35V25H66V35H59V31H41V35ZM27 41V49H44V46H56V49H73V41ZM47 51V60H53V51Z'],
 17:['#728cef', 'M19 34L50 20L81 34L50 48ZM19 40L46 53V79L19 65ZM54 53L81 40V65L54 79Z'],
 18:['#d79741', 'M21 74V44L40 33V45L55 33V46L63 43V22H75L79 74ZM29 55V65H38V55ZM45 55V65H54V55ZM61 55V65H70V55Z'],
 19:['#e49632', 'M50 16L60 37L82 39L65 55L70 78L50 65L30 78L35 55L18 39L40 37ZM50 32L43 50L50 57L57 50Z'],
 20:['#50bd56', 'M49 16Q64 31 62 47L73 33Q94 69 55 80Q68 63 48 53Q33 74 47 80Q9 72 26 38L36 54Q31 32 49 16Z'],
 21:['#a4ed6c', 'M21 31H79V68H21ZM28 38V61H72V38ZM49 50A9 9 0 1 1 31 50A9 9 0 1 1 49 50ZM54 43H68V47H54ZM54 52H66V56H54ZM30 69H61V75H30Z'],
 22:['#6cabb5', 'M18 27Q35 20 48 32V76Q34 65 18 72ZM52 32Q65 20 82 27V72Q66 65 52 76ZM24 35V39L42 42V38ZM76 35L58 38V42L76 39Z'],
 23:['#b78dda', 'M22 64Q23 54 37 47Q47 27 60 47Q80 57 73 70Q66 80 51 72Q24 82 22 64ZM34 31A8 11 0 1 0 50 31A8 11 0 1 0 34 31ZM55 31A8 11 0 1 0 71 31A8 11 0 1 0 55 31ZM13 44A7 9 0 1 0 27 44A7 9 0 1 0 13 44ZM74 44A7 9 0 1 0 88 44A7 9 0 1 0 74 44Z'],
 24:['#5ab5ce', 'M53 16Q54 46 79 50Q54 54 53 84Q48 54 24 50Q48 46 53 16ZM26 16L29 26L39 29L29 32L26 42L23 32L14 29L23 26Z'],
 25:['#63ba94', 'M30 38L45 18H58L70 38L77 34L73 54L54 47L61 43L50 28L38 44ZM75 55L82 68L76 78H52V86L38 72L52 58V66H70L66 59ZM33 74H19L13 63L25 44L18 40L37 35L42 54L35 50L26 65H33Z'],
 26:['#ae7ee0', 'M18 40L33 23H67L82 40L50 78ZM30 40H45L37 30ZM55 40H70L63 30ZM39 46L50 65L61 46Z'],
 27:['#d39b55', 'M22 22H78V62L50 82L22 62ZM30 31V58L50 72L70 58V31ZM50 34L55 44L66 46L58 54L60 64L50 59L40 64L42 54L34 46L45 44Z']
}

// Transparent SVG artwork, 100 × 100 local coordinates. Shared light from upper left.
const insigniaDefs=`<svg width="0" height="0" style="position:absolute;pointer-events:none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><defs>
 <linearGradient id="frameAlloy" x1="0" y1="0" x2=".72" y2="1">
 <stop stop-color="#b66a23"/><stop offset=".18" stop-color="#fff5c3"/><stop offset=".35" stop-color="#f8c46b"/><stop offset=".55" stop-color="#915122"/><stop offset=".73" stop-color="#ffdc84"/><stop offset=".88" stop-color="#cd8436"/><stop offset="1" stop-color="#ffefbb"/></linearGradient>
 <linearGradient id="relief" x1=".42" y1="0" x2=".58" y2="1">
 <stop stop-color="#fffde1"/><stop offset=".38" stop-color="#ffe9a7"/><stop offset=".4" stop-color="#ffd47a"/><stop offset=".82" stop-color="#efab40"/><stop offset="1" stop-color="#ffdf91"/></linearGradient>
 <radialGradient id="jewelFire" cx=".35" cy=".1" r=".92">
 <stop stop-color="white" stop-opacity=".33"/><stop offset=".32" stop-color="#081124" stop-opacity=".22"/><stop offset=".73" stop-color="#03081a" stop-opacity=".72"/><stop offset="1" stop-color="#070916" stop-opacity=".28"/></radialGradient>
 <path id="oct" d="M50 2L83 15L97 46L86 78L50 98L14 78L3 46L17 15Z"/>
 <path id="laurel" d="M44 86Q19 81 12 53Q22 77 44 86M21 71Q14 71 11 61Q18 63 21 71M27 78Q17 79 15 72Q23 72 27 78M38 84Q29 88 23 80Q31 79 38 84M22 70Q17 64 20 57Q25 63 22 70M29 78Q23 74 25 66Q31 71 29 78M38 83Q31 81 31 73Q38 77 38 83"/>
 <g id="facetMount" stroke-linejoin="round">
 <use href="#oct" fill="#6b3919" transform="translate(0 1.4)" stroke="#482211" stroke-width="1.7"/>
 <use href="#oct" fill="url(#frameAlloy)" stroke="#ffe59e" stroke-width="1"/>
 <path d="M50 2V9L78 20L83 15ZM97 46H90L80 74L86 78ZM50 98V91L20 74L14 78ZM3 46H10L22 20L17 15Z" fill="#582709" opacity=".42"/>
 <use href="#oct" transform="translate(4 4) scale(.92)" fill="#361d12" stroke="#57361c" stroke-width="1"/>
 <use href="#oct" transform="translate(6 6) scale(.88)" fill="currentColor" stroke="url(#frameAlloy)" stroke-width="1.6"/>
 <use href="#oct" transform="translate(6 6) scale(.88)" fill="url(#jewelFire)"/>
 <path d="M10 46L21 20L50 8L78 20L49 16ZM11 47L30 26L21 58L23 72ZM90 47L75 64L79 33L78 20Z" fill="#fff" opacity=".105"/>
 <path d="M23 74L49 69L78 74L50 91Z" fill="currentColor" opacity=".42"/>
 <g fill="url(#frameAlloy)" stroke="#4d2915" stroke-width=".45"><use href="#laurel"/><use href="#laurel" transform="translate(100 0) scale(-1 1)"/></g>
 <path fill="#fff2b0" d="M50 6L53.5 11L50 16L46.5 11ZM19 18L20 21L24 22L20 23L19 27L18 23L14 22L18 21ZM81 18L82 21L86 22L82 23L81 27L80 23L76 22L80 21Z"/>
 <path d="M50 80L57 86L50 93L43 86Z" fill="url(#frameAlloy)" stroke="#603218" stroke-width=".7"/><path d="M50 82L54 86L50 90L46 86Z" fill="currentColor"/><path d="M50 82L50 86L46 86Z" fill="white" opacity=".7"/>
 </g>
 ${Object.entries(stamps).map(([id,[hue,d]])=>`<path id="mark-${id}" fill-rule="evenodd" d="${d}"/>
 <g id="badge-${id}" color="${hue}" stroke-linejoin="round">
 <use href="#facetMount"/><g transform="translate(5.5 4) scale(.89)">
 <use href="#mark-${id}" fill="#190c11" stroke="#1b0c12" stroke-width="3" transform="translate(0 2.4)"/>
 <use href="#mark-${id}" fill="#9a5921" stroke="#a86422" stroke-width="1.1" transform="translate(0 1.7)"/>
 <use href="#mark-${id}" fill="url(#relief)" stroke="#fff1bc" stroke-width=".7"/></g>
 </g>`).join('')}
 </defs></svg>`
document.body.insertAdjacentHTML('afterbegin',insigniaDefs)
const medal=id=>'<svg aria-hidden="true" class="medal" viewBox="0 0 100 100"><use href="#badge-'+id+'"/></svg>'
const roleMark=id=>'<svg aria-hidden="true" width="17" height="17" fill="currentColor" viewBox="15 15 70 70"><use href="#mark-'+id+'"/></svg>'


Object.assign(paths,{bag:'M4 7h16l1 14H3L4 7zM8 10V6a4 4 0 0 1 8 0v4',spark:'M10 3Q11 12 19 13Q11 14 10 22Q9 14 1 13Q9 12 10 3ZM19 2v6m-3-3h6',eye:'M2 12Q12 -3 22 12Q12 27 2 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',frame:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M18 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0',photo:'M3 4H21V20H3ZM3 17l6-6 3 3 3-3 6 6M16 8h.1',save:'M6 3h12v18l-6-4-6 4z'})
const items={
 0:['Классика',0,'#a6e6c6'],1:['Лунный сад',18000,'#8de6bd'],2:['Звёздная пыль',24000,'#c7a6ff'],3:['Солнечная корона',45000,'#ffd680'],4:['Ледяное сердце',16000,'#88cfff'],5:['Цветение',22000,'#ffb3cb'],6:['Затмение',32000,'#ff947b'],7:['Созвездие',0,'#dbbdff',-1],
 10:['Без баннера',0,'#91d5b9'],11:['Лавандовый перевал',30000,'#ccb4ff'],12:['Полярная ночь',35000,'#7be9db'],13:['Золотой час',27000,'#ffbf95'],14:['Звёздная бухта',0,'#cdbeff',-1],
 20:['Без эффекта',0,'#aabdb2'],21:['Светлячки',9000,'#cbf4a1'],22:['Снегопад',8500,'#c7e9ff'],23:['Лепестки',12000,'#ffa5c3'],24:['Метеоры',0,'#c2abff',-1],
 30:['За достижения',0,'#ffdd9c'],31:['Хранитель ключей',12000,'#8deaca'],32:['Лунный странник',15000,'#cdbaff'],33:['Первая скрипка',18000,'#ffcb8a'],34:['Звезда вечера',0,'#f2b1ff',-1],
 40:['Фантом',8500,'#bbadff',7],41:['Алхимик',25000,'#80eac3',30],42:['Грандмастер',110000,'#ffbf73'],43:['Виртуоз',14000,'#ffa8b9',14],44:['Астроном',10000,'#a8c2ff',7],
 8:['Академия',0,'#ffecac'],15:['Тайное крыло',0,'#98ffe9'],25:['Северное сияние',0,'#a4ffe1'],
 50:['Malfoid Premium',49990,'#cfb4ff',30]
}
const catalog=Object.entries(items).map(([id,[name,price,hue,days=0]])=>({id:+id,cat:Math.floor(+id/10),name,base:price,get price(){return state44?.weeks?.[0]?.prices?.[id]??price},hue,days}))
const product=id=>catalog.find(a=>a.id===id)
function importStyles46(rows=[]){
 for(const [id,name,hue] of rows){
   if(!product(id))catalog.push({id,cat:Math.floor(id/100)-1,name:safe(name),hue,days:0,base:0,price:0})
 }
}
const mirror=x=>x+'<g transform="translate(120 0) scale(-1 1)">'+x+'</g>'
const starAt=(x,y,n)=>'<path transform="translate('+x+' '+y+') scale('+n+')" d="M0 -9Q1 -1 7 0Q1 1 0 9Q-1 1 -7 0Q-1 -1 0 -9" fill="#ffffec"/>'
function ringArt(id){
 const color=product(id).hue
 const gold='url(#frameAlloy)'
 const ring=(r,w,c,extra='')=>'<circle cx="60" cy="60" r="'+r+'" stroke="'+c+'" stroke-width="'+w+'" fill="none" '+extra+'/>'
 const jewel=(x,y,n=1)=>'<g transform="translate('+x+' '+y+') scale('+n+')"><path d="M0 -10L7 0L0 10L-7 0Z" fill="'+color+'" stroke="'+gold+'" stroke-width="2"/><path d="M0 -8V7L-5 0Z" fill="#0b112a" opacity=".55"/></g>'
 const circle=(r,cb,n=8)=>Array.from({length:n},(_,i)=>'<g transform="rotate('+360*i/n+' 60 60)">'+cb(r,i)+'</g>').join('')
 const leaves=Array.from({length:6},(_,i)=>'<g transform="rotate('+(i*14-3)+' 60 60)"><path d="M10 67Q0 64 1 51Q11 56 10 67" stroke="#ffe8b5" stroke-width=".7" fill="'+color+'"/><path d="M10 66L2 52L7 64" fill="#06443c"/></g>').join('')
 const facets=mirror('<path d="M54 109Q8 102 10 54" fill="none" stroke="'+gold+'" stroke-width="2"/>'+leaves)
 let trim=''
 if(id===1)trim=facets+jewel(60,109)+mirror('<path d="M38 14Q46 1 60 5Q48 9 48 20Q44 19 38 14" fill="'+gold+'"/>')+starAt(60,10,1.1)
 if(id===2)trim=ring(54,1.4,color,'stroke-dasharray="2 5"')+circle(0,(_,i)=>i%2?jewel(60,9,.72):starAt(60,9,1.2))+mirror('<path d="M46 107Q16 108 7 70Q23 100 46 107" fill="'+color+'"/>')
 if(id===3)trim=mirror('<path d="M52 110C29 109 4 97 4 65L13 79L2 52L14 64L9 37L21 50L17 78L30 95Z" fill="'+gold+'"/><path d="M7 72L31 99L14 87" fill="#99571e"/>')+'<path d="M39 7L52 15L60 1L68 15L81 7L76 23Q60 17 44 23Z" fill="'+gold+'"/>'+jewel(60,108)+starAt(60,12,.7)
 if(id===4)trim=circle(0,(_,i)=>'<path d="M51 12L60 0L69 12L60 17Z" fill="#d2faff"/><path d="M51 12L60 0V17Z" fill="#4894d7"/><path d="M60 17L69 12H51Z" fill="#1361a6"/>',12)
 if(id===5)trim=mirror([0,24,46,74,95].map((r,i)=>'<g transform="rotate('+r+' 60 60) translate(10 60) scale('+(i%2?.65:1)+')">'+[0,72,144,216,288].map(a=>'<ellipse rx="3.5" ry="5.6" cy="-4" fill="#ffb5d1" stroke="#bd507a" stroke-width=".8" transform="rotate('+a+')"/>').join('')+'<circle r="2.6" fill="#fff0a5"/></g>').join(''))+starAt(60,10,1)
 if(id===6)trim=mirror('<path d="M52 111Q2 104 8 50Q11 69 21 78L7 34L24 45L17 24Q7 31 1 73L10 68L12 89Z" fill="#ee6043" stroke="#ffd28c" stroke-width="1"/>')+jewel(60,10)+jewel(60,109)
 if(id===7)trim='<g class="orbit44">'+ring(56,1.6,'#fffada','stroke-linecap="round" stroke-dasharray="22 6 3 145"')+starAt(60,4,1)+starAt(60,116,1)+'</g>'+ring(53,.9,gold)+circle(0,(_,i)=>i%2?starAt(60,6,.83):jewel(60,8,.82),12)+mirror('<path d="M52 106Q24 96 14 64L1 64L23 99Z" fill="#bb98ff" stroke="'+gold+'"/>')+starAt(60,109,1.1)
 if(id>=100){
  const count=4+(id%5)*2
  trim=ring(54,1.3,color,'stroke-dasharray="'+(id%2?'3 3':'16 2')+'"')+circle(52,(_,j)=>j%2?jewel(60,8,.64):starAt(60,7,1),count)
  if(id===101)trim='<g class="orbit44"><ellipse cx="60" cy="60" rx="59" ry="46" stroke="#90cfff" fill="none"/>'+jewel(1,60,.55)+'</g>'+starAt(60,7,1)
  if(id===102)trim=circle(0,()=>'<path fill="#ffc48e" d="M56 11Q60 2 64 11Q64 14 60 13Q56 14 56 11M55 5a1.5 2 0 1 0 .1 0M59 3a1.5 2 0 1 0 .1 0M63 4a1.5 2 0 1 0 .1 0"/>',10)
  if(id===103)trim=circle(0,()=>jewel(60,7,.68),16)
  if(id===104)trim=circle(0,(_,i)=>'<path class="candle46" style="animation-delay:-'+i*.27+'s" stroke="'+(i%3?'#7ee7b6':'#ff8585')+'" d="M60 0V15M58 4H62V11H58Z"/>',24)
  if(id===105)trim=ring(54,5,gold,'stroke-dasharray="1 4.65"')+'<g class="orbit44"><path stroke="#ffdc96" stroke-width="2" d="M60 61V7"/></g><g class="orbit44" style="animation-duration:120s"><path stroke="#fff1bc" stroke-width="3" d="M60 62H25"/></g>'
  if(id===106)trim=circle(0,(_,i)=>'<path fill="'+(i%2?'#0c0d13':'#9ff477')+'" stroke="#63ba73" d="M54 12Q53 5 64 0L60 6L68 3L65 12Z"/>',22)
  if(id===114||id===115)trim+= '<path d="M37 9L50 15L60 1L70 15L83 9L77 21Q60 15 43 21Z" fill="'+gold+'"/>'+jewel(60,10,.78)
 }
 if(id===8)trim=ring(54,1,gold)+mirror('<path d="M56 7 Q29 6 14 38 Q34 11 56 13 M12 79 Q20 106 54 113 L30 97" fill="url(#frameAlloy)"/>')+'<g class="orbit44">'+ring(55,1.8,'#e1fff6','stroke-dasharray="4 21 5 142.8"')+starAt(60,5,1.3)+starAt(60,115,1.3)+'</g>'+jewel(60,10,1.25)+jewel(60,110,1.1)
 return '<svg class="rim'+(id===8?' relic':id===7?' starRim':'')+'" viewBox="0 0 120 120" aria-hidden="true" style="color:'+color+'">'+ring(47,id===0?2:5,id===3?gold:color)+(id?ring(44,1,'#fff6db')+ring(50,1.6,id===4?'white':gold)+trim+'<g class="twinkle42">'+starAt(26,26,.8)+starAt(97,90,.66)+'</g>':'')+'</svg>'
}
const framed=id=>'<span class="framed" style="--shine:'+product(id).hue+'"><span class="portrait"></span>'+ringArt(id)+'</span>'
function art44(id){
 if(id>=200){
  const sheet=({200:['night46',0],202:['town46',2],203:['town46',3],204:['night46',3],206:['campus46',3],207:['night46',2],208:['library46',1],209:['stills',0],210:['library46',3],211:['library46',2],213:['campus46',1],214:['night46',2],215:['night46',1]})[id]
  if(sheet)return '<span class="art44" aria-hidden="true"><span style="--atlas44:url('+sheet[0]+'.webp);--row:'+(sheet[1]*100/3)+'%"></span></span>'
  const cover=id===201?'pet-cases':null
  return '<span class="styleHero46 cover'+id+'" style="--art46:'+(cover?'url('+cover+'.webp)':'none')+';--tone46:'+product(id).hue+'"></span>'
 }
 if(id===15)return '<span class=academy44></span>'
 if(id===10)return ''
 const lights=id===14?[[31,23],[43,34],[54,14],[69,32],[86,19],[91,28]].map(([x,y],i)=>'<i style="left:'+x+'%;top:'+y+'%;animation-delay:-'+i*.77+'s"></i>').join('')+'<u></u><b></b>':''
 return '<span class="art44" aria-hidden="true"><span style="--row:'+((id-11)*100/3)+'%">'+lights+'</span></span>'
}
// Each meteor crosses once per cycle. The return happens while invisible.
function shower44(){
 // entry x, start (s), descent angle, relative trail length, intensity
 const paths=[[89,-.18,36,1,.98],[61,.18,38,.51,.63],[103,1.08,33,.88,.92],
 [77,1.91,36,.67,.87],[98,2.1,35,.44,.6],[69,3.37,39,.94,.96],
 [92,4.27,34,1.07,1],[52,4.49,37,.58,.64],[82,5.63,36,.75,.9]]
 return '<span class="fx fx24" aria-hidden="true">'+paths.map(([x,start,angle,length,intensity])=>{
 const distance=(129/Math.sin(angle*Math.PI/180)).toFixed(2)
 return '<i style="left:'+x+'%;--angle:-'+angle+'deg;--travel:-'+distance+'cqh;--len:'+length+';--peak:'+intensity+';animation-delay:'+(start-6.4)+'s"><b></b></i>'
 }).join('')+'</span>'
}
function fx(id){
 if(id>=300){
   const shape=['✦','╱','·','❧','✧','∿','✧','★'][id-300]
   return '<span class="fx extraFX46 motion'+id+'" style="color:'+product(id).hue+'">'+Array.from({length:18},(_,i)=>'<i style="left:'+(i*29%97)+'%;top:'+(i*17%94)+'%;animation-delay:-'+i*.67+'s">'+shape+'</i>').join('')+'</span>'
 }
 if(id===24)return shower44()
 if(!id||id===20)return ''
 let html=''
 const n=id===22?26:15
 let seed=341*id
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 for(let i=0;i<n;i++){
 const period=[0,5,4.6,5.1,0,4.1][id-20]+i*13%9*.37
 html+='<i style="left:'+(100*(i+rand())/n)+'%;top:'+(id===21?rand()*100:0)+'%;--size:'+(0.5+(i*7%11)*.064)+';--wind:'+((i%2?1:-1)*(12+i%7*4))+'px;animation-delay:-'+period*rand()+'s;animation-duration:'+period+'s"></i>'
 }
 return '<span class="fx fx'+id+'" aria-hidden="true">'+html+'</span>'
}

document.body.style.setProperty("--initial",JSON.stringify(bridge.who.slice(0,1)))
let state44, category44=0, mine44=0, marketTab=0, busy44=false, taps44=0, lastTap44=0;
rares.splice(8,1,'Секретный','Обычное','Легендарное','Эпическое','Редкое','Легендарное','Секретное','Легендарное')
colors.push('#a6e6c6','#ffe2a4','#ffa3bb','#ffd788','#a6e6c6','#b193ff','#ffdf84')
rares.push("Редкое","Эпическое","Легендарное","Редкое","Легендарное","Секретное","Легендарное","Легендарное","Редкое","Эпическое","Легендарное","Легендарное")
colors.push(...Array.from({length:12},(_,i)=>stamps[i+16][0]))
const perksList46=i=>[...(s.extras[i]||[]),...(i===4?["+5 мест на складе"]:[])]
const extras44=i=>perksList46(i).length?field("Дополнительно",perksList46(i).map(safe).join(" · ")):""
const perks46=i=>perksList46(i).length?'<p class="perks46">'+perksList46(i).map(safe).join(" · ")+'</p>':""
const available44=id=>state44.closet.owned.includes(id)||state44.closet.until[[7,14,24,34].includes(id)?50:id]>Date.now()+state44.offset
const active44=()=>state44.closet.style.map((n,j)=>available44(n)?n:10*j)
const title44=(id,role)=>id===30?s.titles[role]||'Выбрать титул':product(id)?.name
const date44=t=>new Date(t).toLocaleDateString('ru-RU',{timeZone:'Europe/Moscow'})
const name44=(tag,role,color)=>color?'custom46':tag===34||tag===404?'aurora':tag===30?({8:'aurora emerald46',10:'aurora gold44',21:'acid46'}[role]||''):''
const pinLimit46=()=>available44(50)?6:3
let expiryTimer46
function watchPremium46(){
 clearTimeout(expiryTimer46)
 if(!state44.profile)return
 const remaining=state44.profile.until-Date.now()-state44.offset
 expiryTimer46=setTimeout(()=>{
   if(available44(50))return watchPremium46()
   state44.profile=null
   s.pins=s.pins.slice(0,3)
   modal.close()
   render()
 },Math.max(1,Math.min(remaining+10,2147483647)))
}
const marks46=v=>(v.profile?'<span class="active46" title="Активная подписка">◆ Premium</span>':'')+(v.months||v.souvenir?'<span class="memory46" title="Памятный значок «Премиум»">✦</span>':'')
function details46(v,self=false){
 const p=v.profile
 if(!p)return ''
 return (p.bio?'<p class="bio46">'+safe(p.bio)+'</p>':'')+(p.pet?field('Любимый питомец',safe(p.pet)):'')+
 (self?field('Premium до',date44(p.until))+field('Просмотры за время подписки',fmt(v.visits))+btn('personal46','Изменить профиль','soft wide'):'')
}
function personal46(){
 const p=state44.profile
 if(!p)return toast('Нужен Premium')
 popup('Мой профиль','<div class="personal46"><label>О себе<textarea id="bio46" maxlength="160" rows="3">'+safe(p.bio||'')+'</textarea></label><label>Любимый питомец<select id="pet46"><option value="0">Не показывать</option>'+state44.inventory.map(([id,key,lvl,name])=>'<option value="'+id+'" '+(state44.closet.favorite===id?'selected':'')+'>'+safe(name||key)+' · ур. '+lvl+'</option>').join('')+'</select></label><label><input id="custom46" type="checkbox" '+(p.color?'checked':'')+'> Свой цвет ника <input type="color" id="color46" value="'+(p.color||'#cfaaff')+'"></label>'+btn('savePersonal46','Сохранить','primary wide')+'</div>')
}
const tint44=(tag,role)=>tag===30?colors[role]||'#fff':product(tag)?.hue
function refreshNav44(){
 $('#rail44').innerHTML='<b>Malfoid</b>'+btn('tab:0',icon('people')+'Мой профиль','here')+bridge.nav().map(([k,name,n,svg])=>btn('go44:'+k,svg+safe(name)+(n?'<small>● '+n+'</small>':''),'')).join('')
}
function dress44(){
 watchPremium46()
 const [frame,banner,effect,tag]=active44(), hero=$('.hero')
 document.body.classList.toggle('smirk46',state44.closet.portrait===500)
 hero.className='hero landscape sc'+banner
 hero.querySelector('.back44')?.remove()
 hero.insertAdjacentHTML('afterbegin','<div class="back44">'+art44(banner)+fx(effect)+'</div>')
 $('.avatar').innerHTML=framed(frame)
 $('#role').textContent=title44(tag,s.role)
 const h=$('h1')
 const color=state44.profile?.color
 h.innerHTML=safe(bridge.who)+marks46(state44)
 h.className=name44(tag,s.role,color)
 h.style.setProperty('--tone',color||tint44(tag,s.role))
 h.classList.toggle('glow44',!!color||tag!==30||s.role!=null)
 $('#wallet44').textContent=fmt(state44.cash)
}
$('.hero').insertAdjacentHTML('beforeend','<b id="wallet44"></b>')
$('.avatar').onkeydown=e=>{if(['Enter',' '].includes(e.key))$('.avatar').click()}
$('.avatar').onclick=async()=>{
 if(Date.now()-lastTap44>2000)taps44=0
 lastTap44=Date.now()
 if(++taps44===4)toast('Ещё три удара в дверь…')
 if(taps44===7&&await update({discover:true})){taps44=0;badge(8)}
}
async function request44(studio,params={}){
 const data=await bridge.read({studio,...params})
 if(data.error)throw new Error(data.error)
 importStyles46(data.cosmetics?.items||data.visible)
 data.offset=data.now-Date.now()
 return data
}
async function action44(action,params={}){
 if(busy44)return
 busy44=true
 try{
 state44=await request44(action,{rev:state44.closet.rev,...params})
 s.money=state44.cash
 modal.close()
 if(['buy','take','spark_buy','showcase'].includes(action)){if(!await update())return false}
 else render()
 toast(({wear:'Стиль применён',save:'Стиль сохранён',list:'Лот выставлен',gift:'Подарок предложен',take:'Питомец на складе',buy:params.id>=31?'Покупка сохранена. Бот синхронизирует роль Discord.':'Покупка сохранена'})[action]||'Обновлено')
 return true
 }catch(e){modal.close();toast(e.message);await update();return false}
 finally{busy44=false}
}
function shop44(){
 const owned=state44.closet, style=active44()
 const tiles=arr=>'<div class="tiles44">'+arr.join('')+'</div>'
 const card=a=>{
 const {id,hue,name,price,days,cat}=a,own=available44(id)
 const art=cat===0?framed(id):cat===1?art44(id):cat===2?fx(id)+icon('spark'):icon('crown')+safe(id===30?title44(30,s.role):name)
 const tag=style.includes(id)?'Выбрано':own?'В коллекции':days<0?'Premium':price?coin+' '+fmt(price)+(days?' · '+days+' дн.':''):'Любимчик Малфоид'
 return btn('look44:'+id,'<span class="artBox44 sc'+id+'" style="--shine:'+hue+'">'+art+'</span><b>'+name+'</b><small>'+tag+'</small>','tile44'+(style.includes(id)?' equipped':''))
 }
 const group=cat=>catalog.filter(a=>a.cat===cat&&(a.id<100||available44(a.id))&&(!mine44||available44(a.id)))
 let body=tiles(group(category44).map(card))
 if(category44===5)body='<h3>Баланс · ✦ '+fmt(state44.sparks)+'</h3>'+tiles(state44.cosmetics.shop.map(v=>btn('spark46:'+v.id,'<span class="artBox44">'+icon(v.id===27?'cup':'spark')+'</span><b>'+safe(v.name)+'</b><small>'+(v.owned?'В коллекции':'✦ '+fmt(v.price))+'</small>','tile44'+(v.owned?' equipped':''))))
 if(category44===6)body=tiles([btn("portrait46:0","Аватар Discord","tile44"),...(available44(500)?[btn('portrait46:500','<img width="80" height="80" style="border-radius:50%" src="smirk46.webp" alt="">Полуулыбка','tile44')]:[])])
 if(category44===3){
 const titles=s.titles.map((v,i)=>!v||mine44&&!has(i)?'':btn((has(i)?'role:':'badge:')+i,'<span class="artBox44">'+medal(i)+'</span><b style="color:'+colors[i]+'">'+v+'</b><small>'+names[i]+' · '+(has(i)?style[3]===30&&s.role===i?'Выбрано':'Применить':status(i))+'</small>','tile44'+(style[3]===30&&s.role===i?' equipped':''))).filter(Boolean)
 body='<p>Бот создаёт и выдаёт роль в Discord при покупке или получении награды. В профиле показывается один титул.</p><h3>За достижения</h3>'+tiles(titles)+tiles(group(3).filter(a=>a.id>=400).map(card))+'<h3>Покупные</h3>'+tiles([...group(3),...group(4)].filter(a=>a.base).map(card))+'<h3>Premium</h3>'+tiles(group(3).filter(a=>a.id===34).map(card))
 }
 if(category44===4)body=details46(state44,true)+'<h2>Malfoid Premium</h2><p>30 дней без автопродления. Анимированные рамка, баннер и метеоры, переливающийся титул и пять слотов стилей. До 500 операций и 6 наград на витрине. Описание, любимый питомец, цвет ника и счётчик просмотров. Шансы в играх не меняются.</p>'+tiles([7,14,24,34].map(id=>card(product(id))))+(available44(50)?'<p>Активен до '+date44(owned.until[50])+'</p>':'')+btn('look44:50',(available44(50)?'Продлить':'Подключить')+' · '+fmt(product(50).price)+' '+coin,'primary')+'<h3>Навсегда · оплачено месяцев — '+state44.months+'</h3>'+[[1,'Памятный значок «Премиум»'],[3,'Аметистовая корона'],[6,'Лунный дворец'],[9,'Космическая пыль'],[12,'Легенда Malfoid и комплект']].map(([n,label])=>field(n+' мес.',(state44.months>=n?'✓ ':'')+label)).join('')
 return '<section>'+title('Магазин',btn('styles44','Мои стили')+btn('category44:4','◆ Premium','soft'))+chips(['Рамки','Баннеры','Эффекты','Титулы','Premium','За Искры','Аватары'],category44,'category44')+(category44>=4?'':chips(['Каталог','Мои'],mine44,'mine44'))+body+'</section>'
}
function preview44(id){
 const a=product(id),style=active44(),own=available44(id)
 if(id===50)style.splice(0,4,7,14,24,34)
 else style[Math.min(a.cat,3)]=id
 const [f,b,e,t]=style
 const color=state44.profile?.color
 const note=a.days>0?' · '+a.days+' дн.':''
 const action=id!==50&&own?btn('apply44:'+id,'Применить','primary'):a.days<0?btn('category44:4','Входит в Premium','primary'):a.price?btn('buy44:'+id,'Купить за '+fmt(a.price)+note,'primary'):btn('badge:8','Секретная награда','soft')
 popup(a.name,'<div class="peek44 sc'+b+'">'+art44(b)+fx(e)+framed(f)+'<b class="'+name44(t,s.role,color)+' glow44" style="--tone:'+(color||tint44(t,s.role))+'">'+safe(bridge.who)+'<small>'+title44(t,s.role)+'</small></b></div><p>'+(own&&a.days>0?'До '+date44(state44.closet.until[id])+' · ':'')+'Баланс '+fmt(state44.cash)+'</p>'+action)
}

function people44(){
 return '<section>'+title('Игроки сервера',btn('refresh44','Обновить'))+'<input id="find44" placeholder="Поиск по имени" maxlength="60"><div class="peers44">'+state44.people.map(([u,n])=>btn('visit44:'+u,icon('people')+safe(n)+icon('right'),'soft')).join('')+'</div></section>'
}
document.addEventListener('input',e=>{
 if(e.target.id==='find44')for(const el of document.querySelectorAll('.peers44 button'))el.hidden=!el.textContent.toLowerCase().includes(e.target.value.toLowerCase())
 if(e.target.id==='price44')$('#net44').textContent=fmt(+e.target.value-Math.round(.03*e.target.value))
})
async function visit44(target){
 const v=await request44('visit',{target})
 const [f,b,e,t]=v.look||[0,10,20,30],role=v.awards.includes(v.role)?v.role:null
 const pins=(v.pins||v.awards).filter(i=>v.awards.includes(i)).slice(0,v.profile?6:3)
 popup('Профиль игрока','<div class="peek44 sc'+b+'">'+art44(b)+fx(e)+framed(f).replace('class="portrait"','class="portrait guest44'+(v.portrait===500?' smirkGuest46':'')+'"').replace('></span>', '>'+(v.portrait===500?'':safe(v.name.slice(0,1)))+'</span>')+'<b class="'+name44(t,role,v.profile?.color)+' glow44" style="--tone:'+(v.profile?.color||tint44(t,role))+'">'+safe(v.name)+marks46(v)+'<small>'+(role==null&&t===30?'Без титула':title44(t,role))+'</small></b></div>'+details46(v)+field('Уровень',v.level)+field('Достижения',v.awards.length+' / '+names.length)+'<div class="shelf">'+pins.map(i=>'<div class="pin">'+medal(i)+names[i]+'</div>').join('')+'</div><h3>Победы и партии</h3>'+v.games.map(([g,n,w])=>field(safe(({rocket:'Ракетка',poker:'Покер',blackjack:'Блэкджек',durak:'Дурак',slots:'Слоты',words:'Слово дня',coinflip:'Орёл или решка',mines:'Минное поле',roulette:'Рулетка'})[g]||g),w+' / '+n)).join(''))
}
function review44(){
 const [a,b]=state44.weeks,[turn,fees,vat]=state44.totals
 const trend=(x,y,rise,fall)=>!y?'Пока мало данных':x===y?'Без изменений':(x>y?rise:fall)+' на '+(Math.abs(x-y)*100/y).toLocaleString('ru-RU',{maximumFractionDigits:1})+'%'
 return '<div class="grid"><section>'+title('Ситуация на рынке')+'<p>Две последние полные недели по Москве. Спрос считаем по покупкам оформления, цены питомцев — по медианам продаж пяти видов первого уровня.</p>'+field('Оформление',trend(a.demand,b.demand,'Рост спроса','Спад спроса'))+field('Цены питомцев',a.basket?trend(a.basket,b.basket,'Рост цен','Снижение цен'):'Пока мало данных')+field('Оборот за неделю',fmt(a.turn))+'<p>Для сравнения нужны пять независимых продаж каждого вида за каждую неделю. После четырёх полных недель с данными цены популярных украшений могут меняться на 2% в неделю, в пределах 15% от базовых.</p></section><section>'+title('Сборы с запуска рынка')+field('Оборот',fmt(turn))+field('Пошлина с продаж · 3%',fmt(fees))+field('НДС в цене оформления · 5%',fmt(vat))+field('Сделок за 7 дней',state44.recent.length)+'</section><section>'+title('За прошлую неделю')+field('Активные кошельки',fmt(a.users))+field('Медиана поступлений',fmt(a.income))+field('Зачислено без продаж на рынке',fmt(a.mint))+field('Списано без покупок на рынке',fmt(a.spent))+field('Сборы',fmt(a.tax))+'</section><section>'+title('История цен')+state44.weeks.map(w=>field('До '+date44(w.end*1000),w.basket?fmt(w.basket)+' за корзину':'Нет выборки')).join('')+'</section></div>'
}
function market44(){
 let list=state44.lots.filter(l=>marketTab===3?l.sold:!l.sold&&(marketTab===0?!l.gift:marketTab===1?l.mine:l.gift))
 const controls=title('Рынок',btn('refresh44','Обновить'))+chips(['Продажи','Мои лоты','Подарки','Сделки','Экономика'],marketTab,'marketTab')
 if(marketTab===4)return '<section>'+controls+'</section>'+review44()
 return '<section>'+controls+'<div class="between">'+btn('offer44','Продать или подарить','primary')+btn('trade44','Трейды →')+'</div><p>Пошлина с продавца 3%. Для подарков и трейдов обоим нужен уровень 10 или 50 000 заработанных монет. До трёх подарков в сутки.</p><div class="tiles44">'+list.map(l=>'<article class="lot44"><img width="68" height="68" alt="" src="'+(l.key==='stellochka'?'secret-pet-silhouette.webp':'pets/'+encodeURIComponent(l.key)+'.webp')+'"><small>'+safe(l.rarity)+' · Ур. '+l.level+'</small><h3>'+safe(l.name)+'</h3><b>'+(l.gift?'Подарок':coin+' '+fmt(l.price))+'</b><small>'+safe(l.seller)+(l.buyer?' → '+safe(l.buyer):'')+'</small>'+(l.sold?date44(l.time*1000):(l.mine?'':btn('deal44:'+l.id,l.gift?'Принять':'Купить','primary'))+(l.mine||l.gift?btn('cancel44:'+l.id,l.mine?'Снять':'Отклонить','soft'):''))+'</article>').join('')+'</div>'+(!list.length?'<p>Здесь пока нет сделок.</p>':'')+'</section>'
}
function offer44(){
 const pets=state44.inventory.filter(p=>!state44.lots.some(x=>x.mine&&!x.sold&&x.pet===String(p[0])))
 popup('Новое предложение',!pets.length?'<p>На складе нет свободных питомцев.</p>':'<label>Питомец<select id="pet44">'+pets.map(([id,key,l,n])=>'<option value="'+id+'">'+safe(n||key)+' · Ур. '+l+' · №'+id+'</option>').join('')+'</select></label><label>Цена в монетах<input id="price44" type="number" min="1" max="999999999" step="1" placeholder="Введите цену"></label><p>На руки после пошлины <b id="net44">0</b></p>'+btn('list44','Выставить на рынок','primary wide')+'<h3>Или отправить бесплатно</h3><select id="target44"><option value="">Выбери получателя</option>'+state44.people.map(([u,n])=>'<option value="'+u+'">'+safe(n)+'</option>').join('')+'</select>'+btn('gift44','Предложить подарок','soft wide'))
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-a]')
 if(!b||loading||busy44||!state44)return
 const [a,p]=b.dataset.a.split(':'),id=Number(p)
 try{
 switch(a){
 case 'go44':bridge.go(p);return
 case 'trade44':bridge.trades();return
 case 'refresh44':await update();return
 case 'visit44':await visit44(p);return
 case 'category44':category44=id;mine44=0;modal.close();break
 case 'mine44':mine44=id;break
 case 'personal46':personal46();return
 case 'savePersonal46':await action44('profile',{bio:$('#bio46').value,favorite:Number($('#pet46').value),color:$('#custom46').checked?$('#color46').value:''});return
 case 'portrait46':await action44('portrait',{id});return
 case 'spark46':{
  const v=state44.cosmetics.shop.find(p=>p.id===id)
  if(v.owned)return toast('Уже в коллекции')
  popup('Покупка за Искры','<h3>'+safe(v.name)+'</h3>'+(id===27?'<p>Комплект включает «Полевые записи», «Янтарь», «Оранжерею», «Светлячки» и титул. Цена фиксирована, даже если часть предметов у тебя уже есть.</p>':'')+field('Баланс',fmt(state44.sparks))+btn('sparkPay46:'+id,'Купить · ✦ '+fmt(v.price),'primary wide'));return}
 case 'sparkPay46':await action44('spark_buy',{id,price:state44.cosmetics.shop.find(p=>p.id===id).price});return
 case 'look44':preview44(id);return
 case 'apply44':{const style=active44();style[Math.min(product(id).cat,3)]=id;await action44('wear',{style});return}
 case 'buy44':await action44('buy',{id,price:product(id).price});return
 case 'styles44':popup('Мои стили',btn('save44','Сохранить текущий','primary wide')+state44.closet.presets.slice(0,available44(50)?5:1).map((a,i)=>field(btn('load44:'+i,a.map(n=>product(n).name).join(' · ')),btn('remove44:'+i,'Удалить'))).join('')+'<h3>Покупки</h3>'+state44.receipts.map(x=>field(product(x.id).name+' · '+date44(x.time),fmt(x.price))).join(''));return
 case 'load44':await action44('wear',{style:state44.closet.presets[id]});return
 case 'save44':case 'remove44':await action44(a.slice(0,-2),{id:id||0});return
 case 'marketTab':marketTab=id;break
 case 'offer44':offer44();return
 case 'list44':case 'gift44':{
 const target=$('#target44').value,price=a==='gift44'?0:Number($('#price44').value)
 if(a==='gift44'?!target:!Number.isInteger(price)||price<1)return (a==='gift44'?$('#target44'):$('#price44')).focus()
 const petId=Number($('#pet44').value)
 if(a==='gift44'){
 const recipient=state44.people.find(([u])=>u===target)
 popup('Подтвердить подарок',field('Игрок',safe(recipient[1]))+field('Без оплаты',safe($('#pet44').selectedOptions[0].textContent))+btn('send44:'+petId,'Отправить подарок','primary wide'))
 $('#modal [data-a^=send44]').dataset.target=target
 }else await action44('list',{id:petId,price})
 return}
 case 'send44':await action44('gift',{id,target:b.dataset.target,price:0});return
 case 'cancel44':await action44('cancel',{id});return
 case 'deal44':{const l=state44.lots.find(x=>x.id===id);popup(safe(l.name),field('Продавец',safe(l.seller))+field('Уровень',l.level)+btn('take44:'+id,l.gift?'Принять подарок':'Купить за '+fmt(l.price),'primary wide'));return}
 case 'take44':await action44('take',{id,price:state44.lots.find(x=>x.id===id).price});return
 default:return
 }
 render()
 }catch(err){toast(err.message)}
})
