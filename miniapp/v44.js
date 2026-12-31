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
   if(!product(id)){const base=({119:5800,120:9200,121:15000,219:13500,220:20000,221:32000,310:8900})[id]||0;catalog.push({id,cat:Math.floor(id/100)-1,name:safe(name),hue,days:0,base,get price(){return state44?.weeks?.[0]?.prices?.[id]??base}})}
 }
}
const mirror=x=>x+'<g transform="translate(120 0) scale(-1 1)">'+x+'</g>'
const starAt=(x,y,n)=>'<path transform="translate('+x+' '+y+') scale('+n+')" d="M0 -9Q1 -1 7 0Q1 1 0 9Q-1 1 -7 0Q-1 -1 0 -9" fill="#ffffec"/>'
// Original agreed HTML artwork: isolated helpers; all entitlements remain server-side.
const referenceArts46=(()=>{
 const frameNames46=['Филигрань','Лунный камень','Гранат','Бриллиант','Орбита','Следы','Свечи','Куранты','Академия','Двойное пламя','Бестиарий','Корона заката','Аметистовая корона','Вечность','Наследница','Лунная галерея','Терновник','Старое серебро','Оникс','Янтарь','Рассвет','Спектр','Венец','Малахит','Полевые записи'];
 const each=(n,f)=>Array.from({length:n},(_,i)=>f(i)),repeat46=(n,f)=>each(n,f).join('');
 const shade=t=>catalog.find(a=>a.name===t)?.hue||'#a4edd0';
 const tag=(c,h)=>'<span class="'+c+'">'+h+'</span>';
 const picture46=(w,h,body,c='',aspect='xMidYMid slice')=>'<svg class="'+c+'" viewBox="0 0 '+w+' '+h+'" preserveAspectRatio="'+aspect+'" aria-hidden="true">'+body+'</svg>';
 const archiveArt=()=>'<span class="archiveBox"></span>';
 let uid46=0;
function ringArt(t,n){
 const styleIndex=frameNames46.indexOf(t)
 const c=['#97ebd5','#b0d7ff','#fa6c7d','#ffcb71','#9eaaff','#8cdacb','#90e0ad','#efc278','#6bf2ca','#ff9061','#c4e882','#ffd394','#d9a5ff','#b3dcff','#7fffd0','#abb8ff','#95dbbf','#e2f2ff','#ba98ed','#ffba50','#ff8c70','#bba0ff','#ffe589','#60e1ad'][styleIndex]||shade(t)
 const rotate=(q,frag,start=0)=>each(q,i=>'<g transform="rotate('+(start+360*i/q)+')">'+frag+'</g>').join('')
 const gem='<path d="M0 -59 L5 -52 0 -45 -5 -52Z" fill="#171c2d" stroke="currentColor"/><path d="M0 -57 L3 -52 0 -48 -3 -52Z" fill="currentColor"/><path d="M0 -57 L0 -52 -3 -52Z" fill="white"/>'
 const star='<path d="M0 -59Q1 -53 6 -52Q1 -51 0 -45Q-1 -51 -6 -52Q-1 -53 0 -59Z" fill="#fff5c3"/>'
 const leaves='<path d="M0 -49 Q4 -61 14 -56 Q11 -50 0 -49 M0 -49 Q-4 -61 -14 -56 Q-11 -50 0 -49" fill="#142627" stroke="currentColor" stroke-width="1.3"/>'
 const crown='<path d="M-19 -47L-21 -56 -10 -51 0 -62 10 -51 21 -56 19 -47 Q0 -53 -19 -47" stroke="currentColor" stroke-width="1.6" fill="#18162d"/>'+gem
 const moon='<path d="M2 -60 A8 8 0 1 0 7 -48 Q-4 -48 2 -60Z" fill="#fffadf" stroke="currentColor"/>'
 const paw='<g fill="currentColor"><circle cy="-51" r="3.1"/><circle cx="-4.2" cy="-55" r="1.5"/><circle cy="-57" r="1.6"/><circle cx="4.2" cy="-55" r="1.5"/></g>'
 const thorn='<path d="M-13 -50 Q-3 -50 0 -60 Q3 -50 13 -50 L0 -46Z" stroke="currentColor" fill="#101d22"/>'
 const facet='<path d="M-13 -50 L0 -55 13 -50" stroke="currentColor" stroke-width="2.4" fill="none"/>'
 let shape=[rotate(4,leaves+gem,45),moon+rotate(3,star,60),rotate(6,gem)+rotate(6,facet,30),rotate(4,facet+gem)+rotate(4,star,45),
 '<g class="spin"><ellipse rx="59" ry="48" stroke="currentColor" fill="none"/><circle cx="59" r="4" fill="white"/></g>',rotate(5,paw),rotate(12,'<rect x="-1" y="-56" width="2" height="7" fill="currentColor"/>')+rotate(4,gem),rotate(60,'<path d="M0 -56V-53" stroke="currentColor"/>')+rotate(4,facet),
 rotate(4,leaves,45)+crown+rotate(2,thorn+gem,90),rotate(8,thorn,22.5)+rotate(4,star),rotate(6,leaves,30)+rotate(2,paw),rotate(8,facet)+crown+rotate(2,gem,90),
 rotate(6,thorn)+rotate(6,gem,30)+crown,rotate(8,star)+rotate(8,facet,22.5),rotate(4,leaves)+rotate(4,gem,45)+crown,rotate(2,moon)+rotate(4,star,45),
 rotate(12,thorn)+rotate(2,gem,90),rotate(4,facet,45)+rotate(2,gem),rotate(4,thorn+gem,45),rotate(6,leaves)+rotate(3,gem),rotate(12,star),rotate(6,facet)+rotate(6,star,30),crown+rotate(3,gem,60),rotate(4,leaves)+rotate(4,gem)][styleIndex]||gem
 const motion=[3,4,7,8,11,12,13,14,15,21,22].includes(styleIndex)?'<g class="spin gleam">'+rotate(3,star,25)+'</g>':''
 return '<svg class="rim" aria-hidden="true" viewBox="-64 -64 128 128" width="'+n+'" height="'+n+'" style="color:'+c+'"><circle r="49" fill="none" stroke="#10151a" stroke-width="4"/><circle r="49" fill="none" stroke="currentColor" stroke-width="2.2"/><circle r="53" fill="none" stroke="currentColor" stroke-opacity=".6"/>'+shape+motion+'</svg>'
}
const covers46=['Сверхчастота','Заповедник','Зверушник','Запретный архив']
function gallery46(t){
 const j=covers46.indexOf(t),p=['#1b223d','#425d55','#343650','#482f33'][j],q=['#ae7583','#f3c796','#eca96c','#cd975e'][j],dark=['#12182c','#142f31','#201f36','#241d24'][j]
 const id='land'+(++uid46)
 let art='<defs><linearGradient id="'+id+'" x2="0" y2="1"><stop stop-color="'+p+'"/><stop offset="1" stop-color="'+q+'"/></linearGradient></defs><rect width="1000" height="250" fill="url(#'+id+')"/><circle fill="#ffdfa2" cx="'+(j===0?594:796)+'" cy="112" r="52"/>'
 if(j===0)art+=repeat46(28,i=>'<path fill="#352e48" d="M'+i*39+' 238v-'+(54+i*39%94)+'h37V238"/>')+repeat46(20,i=>'<path fill="#151a32" d="M'+i*53+' 252v-'+(54+i*13%94)+'h48V253"/>')+'<g stroke="#19162b" stroke-width="5" fill="none"><path d="M666 233 720 57 774 233M695 123H745M708 91H732M684 174H756L700 124 734 93M743 123L687 177 763 213H680L755 174M720 85V41"/></g><circle cx="720" cy="41" r="5" fill="#ff9378"/>'+repeat46(4,i=>'<path d="M'+(698-i*11)+' '+(21-i*5)+'q-'+(14+i*4)+' '+(20+i*5)+' 0 '+(40+i*10)+' M'+(742+i*11)+' '+(21-i*5)+'q'+(14+i*4)+' '+(20+i*5)+' 0 '+(40+i*10)+'" stroke="#ffe2c4" fill="none" opacity="'+(.9-i*.17)+'" stroke-width="2"/>')
 if(j===1)art+='<path d="M0 130 170 64 434 132 620 69 780 151 981 80 1000 184H0" fill="#617264"/><path d="M0 90Q380 206 578 150L690 174H0M1000 75 764 170H1000" fill="#294b42"/><path d="M0 183Q470 146 681 212L1000 178V252H0" fill="#142e2c"/>'+repeat46(15,i=>'<path transform="translate('+(i<8?420+i*32:605+i*25)+' '+(183+i%3*7)+') scale('+(i%5*.19+.52)+')" d="M0 -90 -21 -34 -13 -38 -28 -4H-3V8H3V-4H28L13 -38 21 -34Z" fill="#193835"/>')+'<g fill="#132926" transform="translate(744 143)"><path d="M-46 6Q-28 -3 1 4L21 -28 40 -27 45 -19 29 -15 15 23 9 28 9 66 4 66 0 29 -24 27 -33 42 -35 65 -40 65 -39 29 -44 20 -53 3Z"/><path d="M25 -25Q-4 -38 6 -64M14 -33 20 -53M28 -24Q55 -39 51 -60M42 -38 37 -55" stroke="#132926" stroke-width="4" fill="none"/></g>'
 if(j===2)art+='<path d="M0 192 188 85 270 140 390 71 620 170 780 175 1000 82V252H0" fill="#574052"/>'+repeat46(9,i=>'<path d="M'+(i*132-36)+' 212v-55l74 -39 74 39v55Z" fill="#352a40"/>')+'<path d="M0 210 660 189 1000 208V250H0Z" fill="#1e1e32"/><g fill="#1e1e32" transform="translate(673 180)"><path d="M-48 18Q-63 -16 -34 -42L-46 -59 -44 -87 -25 -74Q-9 -78 3 -74L19 -88 18 -59Q20 -43 4 -39Q19 -14 12 20Z"/><path d="M-40 12Q-133 19 -103 -36Q-90 -49 -86 -35" stroke="#1e1e32" stroke-width="13" fill="none"/><path d="M42 20Q25 -11 49 -46L28 -70 30 -101 58 -81 82 -82 107 -102 110 -68 88 -46Q113 -13 103 20Z"/><path d="M89 18Q168 22 161 -44Q145 -27 128 -29Q102 -24 89 18"/></g>'+repeat46(13,i=>'<circle cx="'+(496+i*33)+'" cy="'+(22+i*33%73)+'" r="'+(i%3+1)+'" fill="#ffdc8a"/>')
 if(j===3)art='<rect width="1000" height="250" fill="#211e27"/>'+repeat46(10,i=>'<g transform="translate('+i*108+' 0)">'+repeat46(4,k=>'<rect y="'+k*65+'" width="105" height="5" fill="#754f35"/>'+repeat46(7,l=>'<rect x="'+(4+l*14)+'" y="'+(k*65+15+l*7%14)+'" width="11" height="'+(50-l*7%14)+'" fill="'+['#603e37','#30413d','#513740','#775138'][(l+k+i)%4]+'"/>'))+'</g>')+'<path d="M595 250V114a113 105 0 0 1 226 0V250" stroke="#261d24" stroke-width="28" fill="#733d30"/><path d="M614 250V118a94 91 0 0 1 188 0V250" stroke="#c38d51" stroke-width="5" fill="#392129"/><path d="M632 250V115a76 72 0 0 1 152 0V250" fill="#eba45b"/><path d="M708 38V250M629 118H789M650 67 766 165M650 165 766 67" stroke="#71432e" stroke-width="8"/><path d="M545 227H865L830 250H572Z" fill="#170f1d"/>'
 return tag('artScene art'+j,picture46(1000,250,art,'land46 land'+j,'none')+(j===3?archiveArt():''))
}
const motionKinds=['Звездопад','Золотой дождь','Спутники','Золотая пыль','Космическая пыль','Звёздная вуаль','Серебряные змеи','Живые чернила','Лунная пыль','Кометы','Свет страниц']
function newMotion(t){
 const j=motionKinds.indexOf(t.replace('Звёздопад','Звездопад'))
 const n=[9,16,3,28,21,5,3,8,11,4,9][j]||9
 const bands=j===6||j===7
 if(bands)return tag('motion46 mot'+j,picture46(500,150,repeat46(n,i=>'<path fill="none" stroke="'+(j===6?'#d7f0f3':'#bb9dfc')+'" stroke-linecap="round" stroke-width="'+(j===6?2.3:1+i%4)+'" d="'+(j===6?'M-50 '+(30+i*46)+'q50 -36 100 0t100 0t100 0t100 0t100 0t100 0':'M'+(40+i*67)+' -10q-42 38 -6 61t-14 120')+'" style="animation-delay:-'+i*1.63+'s"/>'),'','none'))
 return tag('motion46 mot'+j,repeat46(n,i=>'<i style="--j:'+i+';--xx:'+((i*37+7)%100)+'%;--yy:'+((i*29+12)%92)+'%;--time:'+(i%5*.67+3.1)+'s;animation-delay:-'+((i+1)*1.32)+'s"></i>'))
}
 return {frameNames46,ringArt,gallery46,covers46,newMotion,motionKinds};
})();

function ringArt(id){
 const t=product(id).name,alias=({7:"Корона заката",115:"Вечность"})[id]||t;
 if(referenceArts46.frameNames46.includes(alias))return referenceArts46.ringArt(alias,96);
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
 if([201,205,206,212].includes(id))return referenceArts46.gallery46(product(id).name);
 if(id>=200){
  const sheet=({200:['night46',0],202:['town46',2],203:['town46',3],204:['night46',3],206:['campus46',3],207:['night46',2],208:['library46',1],209:['stills',0],210:['library46',3],211:['library46',2],213:['campus46',1],214:['night46',2],215:['campus46',2],216:['night46',1],217:['campus46',3],218:['library46',0],219:['campus46',0],220:['town46',0],221:['town46',1]})[id]
  if(sheet)return '<span class="art44" aria-hidden="true"><span style="--atlas44:url(/static/'+sheet[0]+'.webp);--row:'+(sheet[1]*100/3)+'%"></span></span>'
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
   const alias=id===307?'Звёздная вуаль':id===310?'Звездопад':product(id).name;
   if(referenceArts46.motionKinds.includes(alias))return referenceArts46.newMotion(alias);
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

document.body.style.setProperty("--initial",JSON.stringify(bridge.who.slice(0,1).toUpperCase()))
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
 if(!Number.isFinite(state44.profile?.until)||!available44(50))return
 const remaining=state44.profile.until-Date.now()-state44.offset
 expiryTimer46=setTimeout(()=>{
   if(available44(50))return watchPremium46()
   state44.profile=null
   s.pins=s.pins.slice(0,3)
   modal.close()
   render()
 },Math.max(1,Math.min(remaining+10,2147483647)))
}
const marks46=v=>v.profile?'<span class="active46" title="Активная подписка">'+premiumIcon46('gem',12)+' Premium</span>':'';
const premiumSouvenir46=v=>v.months||v.souvenir?'<p class="premiumSouvenir46">'+premiumIcon46('gem',13)+' Памятный значок Premium</p>':'';
const premiumNameClass46=(tag,role,color,pro)=>pro?'premiumName46 glow44':name44(tag,role,color)+' glow44';
const profileTone46=(tag,role,color,pro)=>color||(pro?'#bfb0ff':(tag!==30||Number.isInteger(role)&&role>=0)?tint44(tag,role):'#e2efe9');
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
function dress44(){
 watchPremium46()
 const [frame,banner,effect,tag]=active44(), hero=$('.hero')
 document.body.classList.toggle('smirk46',state44.closet.portrait===500);document.body.classList.toggle('lunar46',state44.closet.portrait===501)
 hero.className='hero landscape sc'+banner;hero.dataset.frame46=String(frame)
 hero.querySelector('.back44')?.remove()
 hero.insertAdjacentHTML('afterbegin','<div class="back44">'+art44(banner)+fx(effect)+'</div>')
 $('.avatar').innerHTML=framed(frame)
 $('#role').textContent=title44(tag,s.role);const roleButton=$('#role').closest('button');if(roleButton)roleButton.hidden=tag===30&&!(Number.isInteger(s.role)&&s.role>=0)
 const h=$('.hero h1')
 const color=state44.profile?.color
 h.textContent=bridge.who
 const pro=available44(50);h.className=premiumNameClass46(tag,s.role,color,pro)
 h.style.setProperty('--tone',profileTone46(tag,s.role,color,pro)||'#e2efe9')
 h.classList.toggle('glow44',pro||!!color||tag!==30||Number.isInteger(s.role)&&s.role>=0)
 const mark=$('#profilePremiumMark46');mark.innerHTML=pro?marks46({profile:true}):'';mark.hidden=!pro;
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
 importStyles46(data.cosmetics?.catalog||knownRewardStyles46);importStyles46(data.cosmetics?.items||data.visible)
 data.offset=data.now-Date.now()
 return data
}
async function action44(action,params={},shopInline=false){
 if(busy44)return
 busy44=true
 const premiumBuy=action==='buy'&&params.id===50,previousUntil=Number(state44.closet.until?.[50])||0;
 const inline=shopInline&&tab===3&&!!$('#page')?.querySelector('.shopPage46');
 if(premiumBuy){try{window.parent.GameAudio?.preparePremiumPurchase?.()}catch{};const confirm=modal.querySelector('[data-a="buy44:50"]');if(confirm){confirm.disabled=true;confirm.textContent='Подключение…'}}
 try{
 state44=await request44(action,{rev:state44.closet.rev,...params})
 s.money=state44.cash
 if(premiumBuy){const until=Number(state44.closet.until?.[50]);if(!Number.isFinite(until)||until<=previousUntil||!available44(50))throw new Error('Сервер не подтвердил продление Premium. Проверь статус подписки.');
  s.pins=(s.style?.pins??s.claimed).filter(i=>has(i)&&names[i]).slice(0,pinLimit46());render();showPremiumSuccess46(until,previousUntil>Date.now());try{window.parent.GameAudio?.premiumPurchased?.(until)}catch{};return true;
 }
 if(inline){
   // Preserve the checkout opener and avoid replacing/animating the whole page
   // during native dialog close, which can leave an iframe hit test stale.
   if(['buy','spark_buy','showcase'].includes(action)){
    if(!await update({},refreshShopAfterAction46))refreshShopAfterAction46();
   }else refreshShopAfterAction46();
   if(modal.open)modal.close();
   if(action==='buy'||action==='spark_buy'){scrollShopPreview46(false);$('.shopFitAction46 button')?.focus({preventScroll:true})}
  }else{
   modal.close()
   if(['buy','take','spark_buy','showcase'].includes(action)){if(!await update())return false;if(action==='take')void refreshRareMarket46(true)}
   else render()
  }
 toast(({wear:'Стиль применён',save:'Стиль сохранён',list:'Лот выставлен',gift:'Подарок предложен',take:'Питомец на складе',buy:params.id>=31?'Покупка сохранена. Бот синхронизирует роль Discord.':'Покупка сохранена'})[action]||'Обновлено')
 return true
 }catch(e){if(premiumBuy||bridge.premiumOnly){premiumFlowOpen46=true;modal.classList.add('premiumFlow46');popup('Не удалось подключить Premium','<p role="status">'+safe(e.message||'Сервер не подтвердил операцию.')+'</p>'+btn('premium46','Назад к преимуществам','soft wide'))}else if(inline){await update({},refreshShopAfterAction46);if(modal.open)modal.close();scrollShopPreview46(false);$('.shopFitAction46 button')?.focus({preventScroll:true});toast(e.message)}else{modal.close();toast(e.message);await update()}return false}
 finally{busy44=false}
}
// Studio/posters.js and collection.js. Subscription state and checkout stay server-backed.
function premiumArt46(celebrate=false){
 // A symmetric brilliant-cut silhouette and independent facet gradients. Keep all orbit extrema inside the canvas.
 const prefix=celebrate?'premiumWinGem46':'premiumGem46',diamond='M-72 -24 -42 -56H42L72 -24 0 66Z';
 const gradient=(name,a,b,x1='0%',y1='0%',x2='100%',y2='100%')=>'<linearGradient id="'+prefix+name+'" x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'"><stop stop-color="'+a+'"/><stop offset="1" stop-color="'+b+'"/></linearGradient>';
 const facet=(d,fill)=>'<path class="premiumFacet46" d="'+d+'" fill="url(#'+prefix+fill+')"/>';
 const defs='<defs>'+gradient('base','#f8e6ff','#5f3ba8')+gradient('crownL','#fffaff','#dab6ff')+gradient('crownR','#d6beff','#956bdd')+gradient('table','#fffaff','#e6d6ff','50%','0%','50%','100%')+gradient('tableL','#fff','#d5b7ff')+gradient('tableR','#efdbff','#bca3f5')+gradient('rimL','#ffefff','#b58bea')+gradient('rimR','#d1baff','#7047b9')+gradient('pavilionL','#c79bfa','#7754cc')+gradient('pavilionR','#a67bef','#5034aa')+gradient('centerL','#f9ecff','#a58af2','12%','0%','80%','100%')+gradient('centerR','#d8c6ff','#7652d7','90%','0%','20%','100%')+gradient('edge','#fff8ff','#9b79df')+(celebrate?'<clipPath id="premiumSuccessGemClip46"><path d="'+diamond+'"/></clipPath><linearGradient id="premiumSuccessShine46"><stop stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".86"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>':'')+'</defs>';
 const shimmer=celebrate?'<g clip-path="url(#premiumSuccessGemClip46)"><rect class="premiumRevealSweep46" x="-130" y="-85" width="44" height="170" fill="url(#premiumSuccessShine46)" transform="skewX(-18)"/></g>':'';
 const sparks=celebrate?'<g class="premiumSuccessSparkles46">'+Array.from({length:10},(_,i)=>{const a=(i*36+12)*Math.PI/180,x=176+Math.cos(a)*88,y=100+Math.sin(a)*62,r=2+i%3;return '<path class="premiumSuccessSpark46" fill="'+(i%3===0?'#ffeab3':'#e6d8ff')+'" style="--dx:'+(Math.cos(a)*20)+'px;--dy:'+(Math.sin(a)*15)+'px;--sparkDelay:'+(130+i%5*55)+'ms" d="M'+x+' '+(y-r*2)+' Q'+(x+r*.28)+' '+(y-r*.28)+' '+(x+r*1.35)+' '+y+' Q'+(x+r*.28)+' '+(y+r*.28)+' '+x+' '+(y+r*2)+' Q'+(x-r*.28)+' '+(y+r*.28)+' '+(x-r*1.35)+' '+y+' Q'+(x-r*.28)+' '+(y-r*.28)+' '+x+' '+(y-r*2)+'Z"/>'}).join('')+'</g>':'';
 const cut='<path d="'+diamond+'" fill="url(#'+prefix+'base)"/>'+facet('M-72 -24 -42 -56 -26 -49 -43 -24Z','crownL')+facet('M72 -24 42 -56 26 -49 43 -24Z','crownR')+facet('M-42 -56H42L26 -49H-26Z','rimL')+facet('M-26 -49H26L0 -24Z','table')+facet('M-26 -49 0 -24H-43Z','tableL')+facet('M26 -49 43 -24H0Z','tableR')+facet('M-72 -24H-43L0 66Z','pavilionL')+facet('M72 -24H43L0 66Z','pavilionR')+facet('M-43 -24H0V66Z','centerL')+facet('M43 -24H0V66Z','centerR')+'<path d="M-72 -24H72M-42 -56 -26 -49 0 -24 26 -49 42 -56M-26 -49H26M-43 -24 0 66 43 -24M0 -24V66" fill="none" stroke="#fff2ff" stroke-opacity=".39" stroke-width=".64" stroke-linecap="round" stroke-linejoin="round"/><path d="'+diamond+'" fill="none" stroke="url(#'+prefix+'edge)" stroke-width=".85" stroke-linejoin="round"/><path d="M-60 -25 -40 -54H24" stroke="#fff" stroke-opacity=".85" stroke-width="1.2" stroke-linecap="round" fill="none"/>';
 return '<svg viewBox="0 0 340 200" class="premiumArt" aria-hidden="true">'+defs+Array.from({length:14},(_,i)=>'<ellipse cx="170" cy="100" rx="'+(72+i*6)+'" ry="'+(29+i*2.5)+'" transform="rotate('+(-12-i*.8)+' 170 100)" fill="none" stroke="#c6a9ff" stroke-opacity="'+(.38-i*.012)+'" stroke-width=".85"'+(celebrate?' pathLength="100" style="--orbitDelay:'+(i*7)+'ms"':'')+'/>').join("")+'<g class="gemFlight46"><g transform="translate(170 96) rotate(-10)" class="prismCut">'+cut+shimmer+'</g><path fill="#fff6d6" d="M235 24Q236 38 247 40Q236 42 235 55Q234 42 223 40Q234 38 235 24Z"/><path fill="#f7edff" opacity=".85" d="M219 13Q220 20 225 21Q220 22 219 29Q218 22 213 21Q218 20 219 13Z"/></g>'+sparks+'</svg>'
}


const premiumGlyphs46={"gem":"<svg aria-hidden=\"true\" class=\"lucide lucide-gem\" xmlns=\"http://www.w3.org/2000/svg\" width=\"SIZE46\" height=\"SIZE46\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M10.5 3 8 9l4 13 4-13-2.5-6\" /> <path d=\"M17 3a2 2 0 0 1 1.6.8l3 4a2 2 0 0 1 .013 2.382l-7.99 10.986a2 2 0 0 1-3.247 0l-7.99-10.986A2 2 0 0 1 2.4 7.8l2.998-3.997A2 2 0 0 1 7 3z\" /> <path d=\"M2 9h20\" /> </svg>","arrow-right":"<svg aria-hidden=\"true\" class=\"lucide lucide-arrow-right\" xmlns=\"http://www.w3.org/2000/svg\" width=\"SIZE46\" height=\"SIZE46\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M5 12h14\" /> <path d=\"m12 5 7 7-7 7\" /> </svg>","x":"<svg aria-hidden=\"true\" class=\"lucide lucide-x\" xmlns=\"http://www.w3.org/2000/svg\" width=\"SIZE46\" height=\"SIZE46\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M18 6 6 18\" /> <path d=\"m6 6 12 12\" /> </svg>","plus":"<svg aria-hidden=\"true\" class=\"lucide lucide-plus\" xmlns=\"http://www.w3.org/2000/svg\" width=\"SIZE46\" height=\"SIZE46\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M5 12h14\" /> <path d=\"M12 5v14\" /> </svg>","zap":"<svg aria-hidden=\"true\" class=\"lucide lucide-zap\" xmlns=\"http://www.w3.org/2000/svg\" width=\"SIZE46\" height=\"SIZE46\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z\" /> </svg>","chart-candlestick":"<svg aria-hidden=\"true\" class=\"lucide lucide-chart-candlestick\" xmlns=\"http://www.w3.org/2000/svg\" width=\"SIZE46\" height=\"SIZE46\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M9 5v4\" /> <rect width=\"4\" height=\"6\" x=\"7\" y=\"9\" rx=\"1\" /> <path d=\"M9 15v2\" /> <path d=\"M17 3v2\" /> <rect width=\"4\" height=\"8\" x=\"15\" y=\"5\" rx=\"1\" /> <path d=\"M17 13v3\" /> <path d=\"M3 3v16a2 2 0 0 0 2 2h16\" /> </svg>","package-open":"<svg aria-hidden=\"true\" class=\"lucide lucide-package-open\" xmlns=\"http://www.w3.org/2000/svg\" width=\"SIZE46\" height=\"SIZE46\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M12 22v-9\" /> <path d=\"M15.17 2.21a1.67 1.67 0 0 1 1.63 0L21 4.57a1.93 1.93 0 0 1 0 3.36L8.82 14.79a1.66 1.66 0 0 1-1.64 0L3 12.43a1.93 1.93 0 0 1 0-3.36z\" /> <path d=\"M20 13v3.87a2.06 2.06 0 0 1-1.11 1.83l-6 3.08a1.93 1.93 0 0 1-1.78 0l-6-3.08A2.06 2.06 0 0 1 4 16.87V13\" /> <path d=\"M21 12.43a1.93 1.93 0 0 0 0-3.36L8.83 2.2a1.64 1.64 0 0 0-1.63 0L3 4.57a1.93 1.93 0 0 0 0 3.36l12.18 6.86a1.64 1.64 0 0 0 1.63 0z\" /> </svg>","palette":"<svg aria-hidden=\"true\" class=\"lucide lucide-palette\" xmlns=\"http://www.w3.org/2000/svg\" width=\"SIZE46\" height=\"SIZE46\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z\" /> <circle cx=\"13.5\" cy=\"6.5\" r=\".5\" fill=\"currentColor\" /> <circle cx=\"17.5\" cy=\"10.5\" r=\".5\" fill=\"currentColor\" /> <circle cx=\"6.5\" cy=\"12.5\" r=\".5\" fill=\"currentColor\" /> <circle cx=\"8.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\" /> </svg>","check":"<svg aria-hidden=\"true\" class=\"lucide lucide-check\" xmlns=\"http://www.w3.org/2000/svg\" width=\"SIZE46\" height=\"SIZE46\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M20 6 9 17l-5-5\" /> </svg>","lock":"<svg aria-hidden=\"true\" class=\"lucide lucide-lock\" xmlns=\"http://www.w3.org/2000/svg\" width=\"SIZE46\" height=\"SIZE46\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\" ry=\"2\" /> <path d=\"M7 11V7a5 5 0 0 1 10 0v4\" /> </svg>"};
const premiumIcon46=(key,size=19)=>premiumGlyphs46[key].replaceAll("SIZE46",String(size));
function premiumFold46(id,label,body){
 return '<div class="proFold"><button type="button" class="bt foldSwitch" data-a="premiumFold46:'+id+'" aria-expanded="false" aria-controls="premiumFold46-'+id+'"><b>'+label+'</b>'+premiumIcon46('plus',17)+'</button><div class="foldReveal" id="premiumFold46-'+id+'" inert><div><div class="foldBody">'+body+'</div></div></div></div>';
}
function premiumLine46(title,value){return '<div class="proLine46 between"><span>'+title+'</span><b>'+value+'</b></div>'}
function premiumPage46(){

 const perks=[
 ['zap','Вдвое больше энергии','80 энергии Malfoid AI в день и до пяти источников в одном чате.'],
 ['chart-candlestick','TradingView','Индикаторы, разметка графиков и экспорт для разбора сделок.'],
 ['package-open','До 10 кейсов за раз','Быстрое открытие, 60 мест на складе и сбор дохода за 48 часов.'],
 ['palette','Свой стиль','Анимированная рамка, «Лунный берег», метеоры и пять сохранённых образов.']]
 const extras=[
  ['Malfoid AI','Энергия в сутки|40 → 80','Источники в одном запросе|1 → 5','Контекст чата|10 → 30 сообщений','Период для анализа|7 → 90 дней','Разбор игр, питомцев и сделок, настройка имени, характера, объёма ответов, темы и экспорт чата.'],
  ['Кейсы и задания','Кейсов за раз|1 → 10','Склад|40 → 60 мест','Накопление дохода|24 → 48 ч','Замены за период|1 → 2','Быстрое открытие и пропуск прокрутки, статистика открытий и затрат, доход питомца на пятом уровне. Шансы видны всем.'],
  ['Профиль','Сохранённые образы|1 → 5','Медали на витрине|3 → 6','Градиент имени и выбор цвета, отметка Premium, описание, любимый питомец и счётчик посещений. Рамка «Корона заката», баннер «Лунный берег», эффект «Метеоры» и титул «Звезда вечера».'],
  ['Банк и рынок','Цели накопления|3 → 10','Операции кошелька|100 → 500','Лоты|5 → 15','Избранное|5 → 50','Цены за период|7 → 90 дней','Карта «Аметист», сохранённый фильтр, статистика продаж и уведомления о снижении цены.'],
  ['Биржа','Графики на экране|1 → 4','Разметка, индикаторы, сравнение активов и оповещения о цене. Аналитика сделок, календарь прибыли и выгрузка CSV.'],
  ['Карточные игры','Сохранённые раздачи|20 → 500','Повторы раздач, фильтры сцены, рубашки карт и отключение реакций дилера.']
 ]

 const comparisons='<div class="proList46">'+extras.map(([name,...rows])=>'<div class="proGroup46"><b>'+name+'</b>'+rows.map(v=>v.includes('|')?premiumLine46(...v.split('|')):'<small>'+v+'</small>').join('')+'</div>').join('')+'</div>'
 const rewards=[[1,'Памятный значок «Премиум»'],[3,'Рамка «Аметистовая корона»'],[6,'Баннер «Лунный дворец»'],[9,'Эффект «Космическая пыль»'],[12,'Титул «Легенда Malfoid» и комплект']].map(([n,label])=>'<div class="proRewardLine46 between"><div class="stack"><b>'+label+'</b><small>'+n+' мес.</small></div>'+premiumIcon46(state44.months>=n?'check':'lock',16)+'</div>').join('')+'<small>Стаж сохраняется даже после перерыва.</small>'
 const active=available44(50),months=state44.months||0;
 return '<div class="modalSurface proAd" aria-label="Malfoid Premium"><div class="proSplash">'+premiumArt46()+'<div class="stack"><b class="label">'+premiumIcon46('gem',17)+' MALFOID</b><div class="proTitle" id="heading">Premium</div><b>'+(active?'Активен до '+date44(state44.closet.until[50]):'Вдвое больше энергии для AI')+'</b></div><button type="button" class="bt modalClose" aria-label="Закрыть" data-a="close">'+premiumIcon46('x',19)+'</button></div>'+
 '<div class="proBenefits"><div class="perks">'+perks.map(([i,t,d])=>'<div class="row"><div class="perkIcon">'+premiumIcon46(i,21)+'</div><div class="stack"><b>'+t+'</b><small>'+d+'</small></div></div>').join('')+'</div>'+
 premiumFold46('compare','Сравнить с обычным аккаунтом',comparisons)+premiumFold46('rewards','Награды за стаж · '+months+' мес.',rewards)+'<small>Premium не меняет шансы и выплаты в играх.</small></div>'+
 '<div class="buyStrip"><div class="stack"><div class="row">'+coin+'<b>'+fmt(product(50).price)+'</b><small>за 30 дней</small></div><small>Игровые монеты · без автопродления</small></div>'+
 btn('premiumCheckout46',(active?'Продлить':'Подключить')+' Premium '+premiumIcon46('arrow-right',17),'bt buyPro')+'</div></div>'
}
let premiumFlowOpen46=false,premiumReturnFocus46=null;
let premiumOnlyBooting46=false;
async function bootPremiumOnly46(){
 premiumOnlyBooting46=true;
 try{if(await update())openPremiumModal46();else{premiumFlowOpen46=true;modal.classList.add("premiumFlow46");popup("Не удалось открыть Premium",'<p role="status">Проверь соединение с сервером и попробуй снова.</p>'+btn("premiumOnlyRetry46","Повторить","primary wide"))}}
 finally{premiumOnlyBooting46=false;bridge.ready?.()}
}

function parentPremium46(open){if(bridge.premiumOnly||bridge.publicTarget)return;try{if(window.parent!==window)window.parent.document.body.classList.toggle('premiumDialogOpen46',open)}catch{}}
function positionPremium46(){
 if(!premiumFlowOpen46||!modal.open)return;
 let dx=0;
 try{const frame=window.frameElement?.getBoundingClientRect();if(frame&&window.parent!==window){const max=Math.max(0,(document.documentElement.clientWidth-modal.offsetWidth)/2-4);dx=Math.max(-max,Math.min(max,window.parent.innerWidth/2-(frame.left+frame.right)/2))}}catch{}
 modal.style.setProperty('--premium-shell-shift46',dx+'px');
}
function openPremiumModal46(){
 if(!premiumFlowOpen46){premiumReturnFocus46=modal.contains(document.activeElement)?($('.shopPremium46')||$('[data-a=premium46]')):document.activeElement;premiumFlowOpen46=true}
 modal.classList.add('premiumFlow46');modal.innerHTML=premiumPage46();
 if(!modal.open)modal.showModal();parentPremium46(true);modal.scrollTop=0;positionPremium46();
 modal.querySelector('.modalClose')?.focus({preventScroll:true});
}
function openPremiumCheckout46(){
 const a=product(50),active=available44(50),price=a.price,afford=state44.cash>=price;
 popup(active?'Продлить Premium':'Подключить Premium',field('Срок','30 дней')+field('Баланс',coin+fmt(state44.cash))+field('Стоимость',coin+fmt(price))+'<p>Оплата игровыми монетами. Без автопродления. Шансы на выигрыш не меняются.</p>'+btn('premium46','Назад к преимуществам','soft wide')+(afford?btn('buy44:50','Подтвердить','primary wide'):'<button type="button" class="primary wide" disabled>Не хватает '+fmt(price-state44.cash)+' монет</button>'));
 modal.scrollTop=0;positionPremium46();
}
let premiumSuccessOpened46=0;
modal.addEventListener('click',e=>{if(modal.querySelector('.premiumSuccess46')&&e.detail>1&&performance.now()-premiumSuccessOpened46<360){e.preventDefault();e.stopImmediatePropagation()}},true);
function showPremiumSuccess46(until,renewal){
 premiumSuccessOpened46=performance.now();
 premiumFlowOpen46=true;modal.classList.add('premiumFlow46');
 let celebrate=!matchMedia('(prefers-reduced-motion: reduce)').matches&&!window.gameReduced;try{celebrate=celebrate&&!window.parent.gameReduced}catch{}
 modal.innerHTML='<div class="premiumSuccess46'+(celebrate?' celebrating46':'')+'"><button type="button" class="modalClose" data-a="close" aria-label="Закрыть">'+icon('close')+'</button><div class="premiumCelebration46" aria-hidden="true">'+premiumArt46(celebrate)+'</div><div role="status"><small>'+premiumIcon46('gem',14)+' MALFOID PREMIUM</small><h2>'+(renewal?'Premium продлён':'Premium подключён')+'</h2><p>Активен до '+safe(date44(until))+'</p></div><div class="premiumSuccessBenefits46">'+icon('check')+' Все преимущества доступны</div>'+btn('close','Продолжить','buyPro primary wide')+'</div>';
 if(!modal.open)modal.showModal();parentPremium46(true);modal.scrollTop=0;positionPremium46();modal.querySelector('.buyPro')?.focus({preventScroll:true});
}
function closePremiumFlow46(){
 if(!premiumFlowOpen46)return;
 premiumFlowOpen46=false;parentPremium46(false);modal.classList.remove('premiumFlow46');modal.style.removeProperty('--premium-shell-shift46');
 const focus=premiumReturnFocus46;premiumReturnFocus46=null;if(focus?.isConnected)focus.focus({preventScroll:true});
}
modal.addEventListener('close',()=>{if(modal.open)return;clearPublicAvatar46();parentPremium46(false);closePremiumFlow46();if(bridge.premiumOnly&&!premiumOnlyBooting46||bridge.publicTarget&&!publicBooting46)bridge.back?.(false)});
modal.addEventListener('click',e=>{if(premiumFlowOpen46&&e.target===modal)modal.close()});
window.addEventListener('resize',positionPremium46);
window.addEventListener('pagehide',()=>parentPremium46(false));
function togglePremiumFold46(button){
 const open=button.getAttribute('aria-expanded')!=='true';button.setAttribute('aria-expanded',String(open));button.nextElementSibling.inert=!open;
 if(open){const benefit=button.closest('.proBenefits');benefit?.scrollBy({top:button.getBoundingClientRect().top-benefit.getBoundingClientRect().top-10,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}
}

let shopPreviewStyle46=null,shopFitId46=null,shopFitRole46=null,shopFitPortrait46=null;
function resetShopFit46(){shopPreviewStyle46=null;shopFitId46=null;shopFitRole46=null;shopFitPortrait46=null}
const shopRewardId46=name=>(s.extras||[]).findIndex(extras=>Array.isArray(extras)&&extras.includes(name));
const knownRewardStyles46=[[100,"Рассвет","#ffae79"],[101,"Орбита","#91bafa"],[102,"Следы","#ffba84"],[103,"Бриллиант","#9ee8ff"],[104,"Свечи","#7ee7b6"],[105,"Куранты","#ffc769"],[106,"Двойное пламя","#9ff477"],[107,"Бестиарий","#f9d793"],[108,"Терновник","#ccb3f6"],[109,"Старое серебро","#d5e0eb"],[110,"Оникс","#9e97b5"],[111,"Наследница","#f5da99"],[112,"Полевые записи","#8cdaa7"],[113,"Янтарь","#ffb456"],[122,"Лунная галерея","#abb8ff"],[200,"Планета","#8bcdff"],[201,"Зверушник","#ffac73"],[202,"Пентхаус","#f8cf95"],[203,"Финансовый центр","#b9e8fc"],[204,"Забытое время","#ffc285"],[205,"Сверхчастота","#a8fa73"],[206,"Заповедник","#a0d4b8"],[207,"Лунная галерея","#9ec4ff"],[208,"Читальный зал","#e8af72"],[209,"Сумерки","#d79fcc"],[210,"Мастерская","#ebc583"],[211,"Закрытая библиотека","#a5e3db"],[212,"Запретный архив","#daa9fb"],[213,"Оранжерея","#8cdaa7"],[300,"Спутники","#9fcdf8"],[301,"Золотой дождь","#ffc355"],[302,"Золотая пыль","#ffe7a4"],[303,"Живые чернила","#aa83df"],[304,"Лунная пыль","#c4deff"],[305,"Серебряные змеи","#cddfdc"],[400,"Безупречный","#f6d375"],[401,"Поверенный Малфоид","#a8dbb5"],[402,"Владычица академии","#dcbbff"],[403,"Меценат академии","#b8b2f6"],[114,"Аметистовая корона","#cf9aff"],[214,"Лунный дворец","#bbcfff"],[306,"Космическая пыль","#dbbdff"],[404,"Легенда Malfoid","#ffe4a8"],[115,"Звёздная диадема","#ffe4a8"],[215,"Небесный свод","#9281ef"],[307,"Звёздная вуаль","#cca6ff"],[310,"Звездопад","#cca6ff"],[500,"Полуулыбка","#94d7a4"],[116,"Спектр","#bba0ff"],[117,"Венец","#ffe589"],[118,"Малахит","#60e1ad"],[119,"Филигрань","#97ebd5"],[120,"Лунный камень","#b0d7ff"],[121,"Гранат","#fa6c7d"],[216,"Туманность","#b3dcff"],[217,"Северный порт","#95dbbf"],[218,"Тишина архива","#d9a5ff"],[219,"Академия ночью","#8cdacb"],[220,"Дальний маяк","#efc278"],[221,"Сумерки над городом","#faadca"],[308,"Кометы","#c4deff"],[309,"Свет страниц","#ffe7a4"],[405,"Архивариус","#ffe4a8"],[501,"Лунный портрет","#b3dcff"]];
// Four agreed kit previews are read-only: no preset, checkout, grant or wear action.
const outfitKits46=[
 {name:"Олигарх",style:[103,202,301],title:"Олигарх",color:"#ffd170",role:10,tag:30},
 {name:"Любимчик Малфоид",style:[8,15,25],title:"Любимчик Малфоид",color:"#6ffbc1",role:8,tag:30},
 {name:"Premium",style:[7,14,24],title:"Звезда вечера",color:"#dab4ff",role:null,tag:34},
 {name:"Малфоид VI",style:[111,211,305],title:"Владычица академии",color:"#dcbbff",role:null,tag:402}
];
function showOutfits46(){
 importStyles46(state44.cosmetics?.catalog||knownRewardStyles46);
 popup("Проверить оформление",'<div class="bundlePreview46"><p>Предпросмотр комплектов. Награды за достижения не начисляются.</p><div class="bundleOptions46">'+outfitKits46.map((kit,i)=>btn("bundleTry46:"+i,safe(kit.name),"soft wide")).join("")+'</div></div>');
}
function showOutfit46(id){
 const kit=outfitKits46[id];if(!kit)return;
 const [f,b,e]=kit.style;
 const preview='<div class="shopHero46 sc'+b+'"><div class="back44">'+art44(b)+fx(e)+'</div><div class="person">'+framed(f)+'<div><h2 class="'+name44(kit.tag,kit.role,null)+'" style="color:'+kit.color+'">'+safe(bridge.who)+'</h2><small>Уровень '+fmt(s.level[0])+' · Профиль игрока</small><span class="mint" style="color:'+kit.color+'">'+safe(kit.title)+'</span></div></div></div>';
 popup(safe(kit.name),'<div class="bundlePreview46">'+preview+'<p>'+kit.style.map(n=>safe(product(n).name)).concat(safe(kit.title)).join(" · ")+'</p>'+btn("bundle46","Все комплекты","soft wide")+'</div>');
}
function presetData46(){return Array.isArray(state44.closet.presets)?state44.closet.presets:null}
function usablePreset46(raw){
 if(!Array.isArray(raw)||raw.length!==4)return null;
 return raw.map((id,slot)=>Number.isInteger(id)&&product(id)&&Math.min(product(id).cat,3)===slot&&available44(id)?id:slot*10);
}
function presetLimit46(){return Number.isInteger(state44.preset_limit)&&[1,2,5,6].includes(state44.preset_limit)?state44.preset_limit:(available44(50)?5:1)}
function showStyles46(){
 const presets=presetData46(),limit=presetLimit46();
 if(!presets){popup("Мои стили","<p>Данные стилей не получены. Обнови профиль.</p>"+btn("stylesReload46","Обновить","primary wide"));return}
 const rows=presets.map((raw,i)=>'<div class="stylePreset46">'+btn("load44:"+i,"Стиль "+(i+1),"soft styleLoad46")+btn("remove44:"+i,"Удалить","soft")+'</div>').join("");
 popup("Мои стили",'<div class="bundlePreview46">'+rows+'<button class="primary wide" data-a="save44" '+(presets.length>=limit?'disabled':'')+'>Сохранить текущий · '+presets.length+' / '+limit+'</button></div>');
}

function shopPreview46(portrait=shopFitPortrait46??state44.closet.portrait??0,role=shopFitRole46??s.role,titleOverride=category44===5&&shopFitId46===27?sparkOffer46(27)?.name:null){
 const [f,b,e,t]=shopPreviewStyle46||active44();
 return '<div class="shopHero46 sc'+b+'" data-frame46="'+f+'" data-effect46="'+e+'" data-title46="'+t+'" data-role46="'+(role??'')+'" data-portrait46="'+portrait+'"><div class="back44">'+art44(b)+fx(e)+'</div><div class="person">'+framed(f)+'<div><h2 class="'+premiumNameClass46(t,role,state44.profile?.color,available44(50))+'" style="--tone:'+profileTone46(t,role,state44.profile?.color,available44(50))+'">'+safe(bridge.who)+'</h2>'+marks46(state44)+'<small>Уровень '+fmt(s.level[0])+' · Профиль игрока</small><span class="mint">'+safe(titleOverride||(t===30&&!s.titles[role]?'':title44(t,role)||''))+'</span></div></div></div>';
}
const canClearShop46=()=>!!shopPreviewStyle46||[0,1,2,3].includes(category44)&&active44()[category44]!==category44*10||category44===6&&!!state44.closet.portrait;
// Exact purchasable bundles from the server's styles46::buy catalogue.
const sparkKits46={27:[112,213,21],405:[118,218,309,405]};
function sparkKitStyle46(id){
 const kit=sparkKits46[id];if(!kit)return null;
 const style=active44();kit.forEach((item,slot)=>style[slot]=item);return style;
}
function shopFitAction46(){
 if(shopFitRole46!==null)return has(shopFitRole46)?btn('shopRoleApply46:'+shopFitRole46,'Применить','primary'):btn('badge:'+shopFitRole46,'За достижение','soft');
 const id=shopFitId46,a=product(id),offer=sparkOffer46(id),kit=category44===5?sparkKits46[id]:null;
 if(kit&&offer){
  if(!offer.owned)return btn('spark46:'+id,'Купить · ✦ '+fmt(offer.price),'primary');
  return kit.every(available44)?btn('sparkKitApply46:'+id,'Применить оформление','primary'):'<small>В коллекции</small>';
 }
 if(!a)return '';
 if(available44(a.id))return btn((a.id>=500?'portrait46:':'apply44:')+a.id,'Применить','primary');
 if(a.days<0)return btn('category44:4','Входит в Premium','primary');
 if(category44===5&&offer&&!offer.owned)return btn('spark46:'+a.id,'Купить · ✦ '+fmt(offer.price),'primary');
 if(a.price)return btn('shopBuy46:'+a.id,'Купить · '+fmt(a.price)+' мон.','primary');
 if(offer)return btn('spark46:'+a.id,'Купить · ✦ '+fmt(offer.price),'primary');
 return '<small>'+safe(shopSource46(a))+'</small>';
}
function shopFitLabel46(){
 if(shopFitRole46!==null)return '<b>'+safe(s.titles[shopFitRole46])+'</b><small>Примерка · За достижения</small>';
 const id=shopFitId46,a=product(id),offer=sparkOffer46(id),kit=category44===5?sparkKits46[id]:null;
 if(kit&&offer)return '<b>'+safe(offer.name)+'</b><small>Примерка · Комплект за Искры'+(id===27?' · «Полевые записи» / «Янтарь» · титул показан только в примерке':'')+'</small>';
 return a?'<b>'+safe(shopReferenceName46(a))+'</b><small>Примерка · '+safe(category44===5&&offer?'Оформление за Искры':shopSource46(a))+'</small>':'<b>Мой стиль</b><small>Выбери украшение для примерки</small>';
}
function updateShopFitButton46(host){
 const html=shopFitAction46(),previous=host.firstElementChild;
 if(previous?.tagName==='BUTTON'&&html.startsWith('<button ')){
  const template=document.createElement('template');template.innerHTML=html;
  const next=template.content.firstElementChild;
  for(const name of previous.getAttributeNames())if(!next.hasAttribute(name))previous.removeAttribute(name);
  for(const name of next.getAttributeNames())previous.setAttribute(name,next.getAttribute(name));
  if(previous.innerHTML!==next.innerHTML)previous.innerHTML=next.innerHTML;
 }else if(host.innerHTML!==html)host.innerHTML=html;
}
function paintShopPreview46(){const box=$('#shopPreview46');if(box)box.innerHTML=shopPreview46();const clear=$('[data-a=previewClear46]');if(clear)clear.disabled=!canClearShop46();const label=$('.shopFitLabel46'),action=$('.shopFitAction46');if(label)label.innerHTML=shopFitLabel46();if(action){updateShopFitButton46(action);action.hidden=shopFitId46===null&&shopFitRole46===null}document.querySelectorAll('.shopCatalog46 [data-shop-id46],.shopCatalog46 [data-shop-role46]').forEach(card=>{const fit=card.hasAttribute('data-shop-role46')?Number(card.dataset.shopRole46)===shopFitRole46:Number(card.dataset.shopId46)===shopFitId46;card.classList.toggle('shopFitting46',fit);card.setAttribute('aria-pressed',String(fit))})}
function scrollShopPreview46(animate=true){const preview=$('#shopPreview46');if(preview){let reduced=matchMedia('(prefers-reduced-motion: reduce)').matches||window.gameReduced;try{reduced=reduced||window.parent.gameReduced}catch{}preview.scrollIntoView({block:'start',behavior:reduced||!animate?'instant':'smooth'})}}
function fitCosmetic46(id){
 const a=product(id),kit=category44===5&&sparkOffer46(id)?sparkKits46[id]:null;
 if((!a&&!kit)||id===50)return;
 resetShopFit46();const style=kit?sparkKitStyle46(id):active44();
 if(!kit){if(id>=500)shopFitPortrait46=id;else style[Math.min(a.cat,3)]=id}
 shopPreviewStyle46=style;shopFitId46=id;paintShopPreview46();scrollShopPreview46();
}
function fitRole46(id){if(!s.titles[id])return;resetShopFit46();const style=active44();style[3]=30;shopPreviewStyle46=style;shopFitRole46=id;paintShopPreview46();scrollShopPreview46()}
const shopSources46={"100":"Задания","101":"За достижения","102":"За достижения","103":"За достижения","104":"За достижения","105":"За достижения","106":"За достижения","107":"За достижения","108":"Призыв","122":"Призыв","109":"Призыв","110":"Призыв","111":"Малфоид VI","114":"Стаж","115":"Год Premium","118":"Комплект","200":"За достижения","201":"За достижения","202":"За достижения","203":"За достижения","204":"За достижения","205":"За достижения","206":"За достижения","207":"Призыв","208":"Призыв","209":"Призыв","210":"Призыв","211":"Малфоид VI","212":"Альбом","214":"Стаж","215":"Год Premium","218":"Комплект","300":"За достижения","301":"За достижения","302":"За достижения","303":"Призыв","304":"Призыв","305":"Малфоид VI","306":"Стаж","307":"Год Premium","309":"Комплект","400":"Задания","401":"Задания","402":"Малфоид VI","403":"За достижения","404":"Стаж","500":"Призыв","8":"За достижения","15":"За достижения","25":"За достижения"};
const sparkOffer46=id=>(state44.cosmetics?.shop||[]).find(v=>v.id===id);
function shopSource46(a){return a.sparkOffer?'Оформление за Искры':a.base>0?'За монеты':a.id===25?'Любимчик Малфоид':a.days<0?'Premium':sparkOffer46(a.id)?'Оформление за Искры':shopSources46[a.id]||'Базовое'}
function avatarArt46(id){return '<img class="shopAvatar46" src="/static/'+(id===501?'lunar46.webp':'smirk46.webp')+'" width="65" height="65" alt="">'}
const shopReferenceName46=a=>({7:'Корона заката',14:'Лунный берег',115:'Вечность',215:'Обсерватория',307:'Звёздная вуаль',310:'Звездопад'})[a.id]||a.name;
const shopShade46=(name,fallback)=>({"Филигрань":"#a4edd0","Лунный камень":"#a2c6ff","Гранат":"#ff8292","Академия ночью":"#cca6ff","Дальний маяк":"#ffadca","Сумерки над городом":"#ffe59f","Светлячки":"#cbf4a1","Снегопад":"#c7e9ff","Лепестки":"#ffa5c3","Звездопад":"#cca6ff","Хранитель ключей":"#ffadca","Лунный странник":"#ffe59f","Первая скрипка":"#a4edd0","Фантом":"#a2c6ff","Алхимик":"#f4be90","Грандмастер":"#cca6ff","Первые шаги":"#ffadca","Постоянный гость":"#ffe59f","Завсегдатай":"#a4edd0","Миллионер":"#a2c6ff","Магнат":"#ffd78a","Олигарх":"#ffd170","Покерфейс":"#ffadca","Картёжник":"#ffe59f","Космонавт":"#a4edd0","Сапёр":"#a2c6ff","Коллекционер":"#f4be90","Полиглот":"#cca6ff","Трейдер":"#ffadca","Избранный":"#ffe59f","Ветеран":"#a4edd0","Любимчик Малфоид":"#6ffbc1","Начинающий заводчик":"#f4be90","Заводчик":"#cca6ff","Промышленное производство":"#ffadca","Первая легенда":"#ffe59f","Двойной яд":"#a4edd0","Властелин видеокарт":"#cbff67","Абсолютный коллекционер":"#f4be90","Империя питомцев":"#cca6ff","Первые Искры":"#ffadca","Переработчик":"#ffe59f","Ювелир":"#a4edd0","Хранитель бестиария":"#a2c6ff","Меценат академии":"#f4be90","Бриллиант":"#ffd98a","Пентхаус":"#ffadca","Золотой дождь":"#ffe59f","Орбита":"#a4edd0","Планета":"#a2c6ff","Спутники":"#f4be90","Следы":"#cca6ff","Зверушник":"#ffadca","Свечи":"#ffe59f","Финансовый центр":"#a4edd0","Куранты":"#a2c6ff","Забытое время":"#f4be90","Золотая пыль":"#cca6ff","Академия":"#62e3bc","Тайное крыло":"#ffe59f","Северное сияние":"#a4ffe1","Двойное пламя":"#a2c6ff","Сверхчастота":"#f4be90","Бестиарий":"#cca6ff","Заповедник":"#ffadca","Корона заката":"#ffe59f","Лунный берег":"#a4edd0","Метеоры":"#c2abff","Звезда вечера":"#dab4ff","Аметистовая корона":"#cca6ff","Лунный дворец":"#ffadca","Космическая пыль":"#ffe59f","Легенда Malfoid":"#a4edd0","Вечность":"#a2c6ff","Обсерватория":"#f4be90","Звёздная вуаль":"#cca6ff","Наследница":"#ffadca","Закрытая библиотека":"#ffe59f","Серебряные змеи":"#a4edd0","Владычица академии":"#a2c6ff","Лунная галерея":"#f4be90","Читальный зал":"#cca6ff","Терновник":"#ffadca","Живые чернила":"#ffe59f","Полуулыбка":"#a4edd0","Старое серебро":"#a2c6ff","Сумерки":"#f4be90","Мастерская":"#cca6ff","Оникс":"#ffadca","Лунная пыль":"#ffe59f","Янтарь":"#ffb456","Оранжерея":"#a2c6ff","Запретный архив":"#f4be90","Рассвет":"#cca6ff","Полярная ночь":"#ffadca","Безупречный":"#ffe59f","Поверенный Малфоид":"#a4edd0","Лунный портрет":"#a2c6ff","Спектр":"#f4be90","Туманность":"#cca6ff","Венец":"#ffadca","Кометы":"#ffe59f","Северный порт":"#a4edd0","Архивариус":"#a2c6ff","Малахит":"#f4be90","Тишина архива":"#cca6ff","Свет страниц":"#ffadca","Полевые записи":"#ffe59f"})[name]||fallback;
const shopReferenceSource46=a=>({114:'3 мес.',214:'6 мес.',404:'12 мес.',12:'Задания'})[a.id]||({ 'За достижения':'Достижения','Оформление за Искры':'Искры' })[shopSource46(a)]||shopSource46(a);
const shopCrown46='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294zM5 21h14"/></svg>';
const shopSparkles46='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594zM20 2v4m-2-2h4"/><circle cx="4" cy="20" r="2"/></svg>';
function shopCard46(a){
 const {id,hue,name,days,cat}=a,display=shopReferenceName46(a),own=a.sparkOffer?a.owned:available44(id),offer=a.sparkOffer?a:sparkOffer46(id),active=active44(),kit=a.sparkOffer?sparkKits46[id]:null,selected=kit?kit.every((item,slot)=>active[slot]===item):active.includes(id)||id>=500&&state44.closet.portrait===id;
 const kind=id===27&&a.sparkOffer?3:cat,facet=category44===2,tone=shopShade46(display,hue||'#a6e2c2');
 const art=id>=500?avatarArt46(id):kind===0?(id===0?'<span class="wardrobeNoFrame46">⊘</span>':framed(id)):kind===1?art44(id):kind===2?fx(id)+shopSparkles46:'<span class="titleSwatch46" style="color:'+tone+'">'+shopCrown46+'<strong>'+safe(display)+'</strong></span>';
 const sparkPrice=offer&&(kit?'Комплект · ':'')+fmt(offer?.price)+' Искр';
 const tag=selected?'Выбрано':own?'В коллекции':offer&&(!a.base||a.sparkOffer)?facet?'<span class="shopPrice46"><i class="sparkRef46" aria-label="Искры"></i> '+fmt(offer.price)+'</span>':sparkPrice:a.id===12?'Задания':a.price?facet?'<span class="shopPrice46">'+coin+' '+fmt(a.price)+'</span>':fmt(a.price)+' монет'+(days?' · '+days+' д.':''):safe(shopReferenceSource46(a));
 const action='look44:'+id;
 return btn(action,'<span class="artBox44 sc'+id+'" style="--shine:'+tone+'">'+art+'</span><b>'+safe(id===0?'Без рамки':display)+'</b><small>'+tag+'</small>','tile44 shopKind'+kind+(selected?' equipped':'')+(shopFitId46===id?' shopFitting46':'')).replace('<button ','<button aria-pressed="'+(shopFitId46===id)+'" data-shop-id46="'+id+'" '+(display!==name?'title="'+safe(name)+'" ':'') );
}

let wardrobeDraft46=null,wardrobeCat46=0,wardrobeAll46=false,wardrobeAvatar46=0,wardrobeRole46=null;
const wardrobeOrders46={0:[119,120,121,103,101,102,104,105,8,106,107,7,114,115,111,122,108,109,110,113,116,117,112,100,118],1:[219,220,221,202,200,201,203,204,15,205,206,14,214,215,211,208,209,210,213,216,217,212,12,218],2:[21,22,23,24,25,310,301,300,302,306,307,305,303,304,308,309],3:[31,32,33,40,41,42,34,404,402,400,401,405,403,43,44],4:[500,501]};
const wardrobeUnlocked46=()=>wardrobeDraft46.every((id,i)=>available44(id)||id===10*i)&&(wardrobeAvatar46===0||available44(wardrobeAvatar46))&&(wardrobeDraft46[3]!==30||wardrobeRole46==null||has(wardrobeRole46));
function resetWardrobeDraft46(){wardrobeDraft46=active44().slice();wardrobeAvatar46=state44.closet.portrait||0;wardrobeRole46=Number.isInteger(s.role)&&s.role>=0?s.role:null;}
function wardrobeMineOnly46(){wardrobeAll46=false;const original=active44();wardrobeDraft46=wardrobeDraft46.map((id,i)=>available44(id)||id===10*i?id:original[i]);if(wardrobeAvatar46&&!available44(wardrobeAvatar46))wardrobeAvatar46=state44.closet.portrait||0;if(wardrobeRole46!=null&&!has(wardrobeRole46))wardrobeRole46=Number.isInteger(s.role)&&s.role>=0?s.role:null;wardrobe46()}
function wardrobe46(reset=false,keep=false){
 const scroll=keep?$('.wardrobeList46')?.scrollTop||0:0,focus=keep?document.activeElement?.dataset?.a:null;
 if(reset||!wardrobeDraft46){resetWardrobeDraft46();wardrobeCat46=0;wardrobeAll46=!catalog.some(a=>a.cat===0&&a.id!==0&&available44(a.id));}
 const previous=shopPreviewStyle46;shopPreviewStyle46=wardrobeDraft46;const preview=shopPreview46(wardrobeAvatar46,wardrobeRole46,null);shopPreviewStyle46=previous;
 const tabs=[[0,'Рамки'],[1,'Баннеры'],[2,'Эффекты'],[3,'Титулы'],[6,'Аватары']].map(([i,n])=>'<button type="button" class="'+(i===wardrobeCat46?'active':'')+'" aria-pressed="'+(i===wardrobeCat46)+'" data-a="wardrobeTab46:'+i+'">'+n+'</button>').join('');
 const cat=wardrobeCat46===6?4:wardrobeCat46,base=cat===4?0:10*cat,order=wardrobeOrders46[cat];
 const items=catalog.filter(a=>a.cat===cat&&a.id!==base&&(cat!==4||a.id>=500)&&(wardrobeAll46||available44(a.id))).sort((a,b)=>Number(available44(b.id))-Number(available44(a.id))||(order.includes(a.id)?order.indexOf(a.id):100+a.id)-(order.includes(b.id)?order.indexOf(b.id):100+b.id));
 const selected=cat===4?wardrobeAvatar46===0:wardrobeDraft46[cat]===base&&(cat!==3||wardrobeRole46==null),emptyLabel=['Без рамки','Без баннера','Без эффекта','Без титула','Из Discord'][cat];
 const tile=(action,name,art,owned,on,source='')=>'<button type="button" data-a="'+action+'" aria-pressed="'+on+'" class="tile44 '+(on?'equipped':'')+'"><span class="artBox44">'+(on?'<i class="wardrobeState46 selected">'+icon('check')+'</i>':!owned?'<i class="wardrobeState46">'+icon('lock')+'</i>':'')+art+'</span><b>'+safe(name)+'</b>'+(!owned&&source?'<small>'+safe(source)+'</small>':'')+'</button>';
 const discordAvatar='<span class="framed wardrobeDiscord46"><span class="portrait"></span></span>';
 const empty=tile('wardrobeChoose46:'+base,emptyLabel,cat===4?discordAvatar:'<span class="wardrobeNoFrame46">'+'<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="10"/><path d="m5 19 14-14"/></svg>'+'</span>',true,selected);
 const cards=items.map(a=>{const own=available44(a.id),on=cat===4?wardrobeAvatar46===a.id:wardrobeDraft46[cat]===a.id,display=shopReferenceName46(a),tone=shopShade46(display,a.hue||'#a6e2c2');const art=cat===4?avatarArt46(a.id):cat===0?framed(a.id):cat===1?art44(a.id):cat===2?fx(a.id)+shopSparkles46:'<span class="titleSwatch46" style="color:'+tone+'">'+shopCrown46+'<strong>'+safe(display)+'</strong></span>';return tile('wardrobeChoose46:'+a.id,display,art,own,on,a.base>0?'Монеты':shopSource46(a)).replace('class="artBox44"','class="artBox44 sc'+a.id+'" style="--shine:'+tone+'"')}).join('');
 const earned=cat===3?(s.titles||[]).map((name,i)=>!name||!wardrobeAll46&&!has(i)?'':tile('wardrobeRole46:'+i,name,'<span class="titleSwatch46" style="color:'+shopShade46(name,colors[i]||'#a6e2c6')+'">'+shopCrown46+'<strong>'+safe(name)+'</strong></span>',has(i),wardrobeDraft46[3]===30&&wardrobeRole46===i,'Достижения')).join(''):'';
 const presets=(presetData46()||[]).map((_,i)=>btn('wardrobePreset46:'+i,'Стиль '+(i+1),'soft')).join('');
 const valid=wardrobeUnlocked46();popup('Оформление профиля','<div class="wardrobeModal46">'+preview+'<div class="wardrobeTabs46">'+tabs+'</div><div class="between wardrobeControls46"><div class="chips"><button type="button" data-a="wardrobeMine46" aria-pressed="'+!wardrobeAll46+'" class="'+(!wardrobeAll46?'primary':'soft')+'">Мои</button><button type="button" data-a="wardrobeShowAll46" aria-pressed="'+wardrobeAll46+'" class="'+(wardrobeAll46?'primary':'soft')+'">Примерить все</button></div>'+btn('wardrobeReset46','Сбросить','soft')+'</div><div class="wardrobeList46"><div class="tiles44 wardrobeGrid46">'+empty+cards+earned+'</div>'+(!items.length&&!earned?'<p>В этой категории пока нет предметов. Выбери «Примерить все», чтобы посмотреть коллекцию.</p>':'')+(presets?'<div class="wardrobePresets46">'+presets+'</div>':'')+'</div><div class="wardrobeFooter46"><small>'+(valid?'Сохрани образ, чтобы применить его в профиле.':'Только примерка · Некоторые предметы ещё не открыты.')+'</small><div class="wardrobeSaveActions46">'+btn('close','Отмена','soft')+(valid?btn('wardrobeApply46','Сохранить','primary'):'<button class="primary" disabled>Сохранить</button>')+'</div></div></div>');
 const list=$('.wardrobeList46');if(list)list.scrollTop=scroll;if(focus)Array.from(modal.querySelectorAll('[data-a]')).find(b=>b.dataset.a===focus)?.focus({preventScroll:true});
}
function supplyCard46(v){
 const pet=v.pets?.find(p=>p.name.toLowerCase()===({2:'волк',3:'дракон',4:'собака сергей'})[v.id])||v.pets?.[0],label=v.id<2?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16a2 2 0 0 1 2 2v2a3 3 0 0 0 0 6v2a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-2a3 3 0 0 0 0-6V7a2 2 0 0 1 2-2zM13 5v2m0 4v2m0 4v2"/></svg>':pet?'<img src="/static/pets/'+safe(pet.key)+'.webp" alt="">':icon('paw');
 const tag=v.id>=2&&!v.pets?.length?'Сначала открой вид':v.full?'Склад заполнен':v.left?'Осталось '+v.left+(v.monthly?' в месяц':' в неделю'):'Лимит исчерпан';
 return '<article class="shopSupplyCard46"><div class="supplyPicture46">'+label+(v.price<v.base?'<span class="supplyDiscount46">−15%</span>':'')+'</div><b>'+safe(v.name)+'</b><small>'+tag+'</small>'+btn('supply46:'+v.id,(v.price<v.base?'<s>'+fmt(v.base)+'</s> ':'')+'<i class="sparkRef46"></i> '+fmt(v.price),'soft wide')+'</article>';
}
function shopSupplies46(){return category44===5&&!mine44&&Array.isArray(state44.supplies)?'<div class="between"><h3>Купоны и питомцы</h3><b><i class="sparkRef46"></i> '+fmt(state44.sparks)+'</b></div><p>Скидка недели 15% с округлением цены. Купить можно только открытый вид. Копии привязаны к аккаунту.</p><div class="shopSupplyGrid46">'+state44.supplies.map(supplyCard46).join('')+'</div>':'';}
function showSupply46(id){
 const v=(state44.supplies||[]).find(x=>x.id===id);if(!v)return;
 const pets=v.id>=2?'<label>Вид питомца<select id="supplySpecies46">'+(v.pets||[]).map(p=>'<option value="'+safe(p.key)+'">'+safe(p.name)+'</option>').join('')+'</select></label><p>Доступны открытые виды. Купленная копия привязана к владельцу и не может быть продана или передана.</p>':'<p>Купон уменьшает стоимость кормления питомца.</p>';
 const allowed=v.left>0&&!v.full&&state44.sparks>=v.price&&(v.id<2||v.pets?.length);
 popup('Покупка за Искры','<h3>'+safe(v.name)+'</h3>'+pets+field('Баланс',fmt(state44.sparks))+field('Осталось',v.left)+(allowed?btn('supplyPay46:'+id,'Купить · ✦ '+fmt(v.price),'primary wide'):'<p>Покупка сейчас недоступна.</p>'));
}
function shop44(){
 importStyles46(state44.cosmetics?.catalog||knownRewardStyles46);
 const style=active44(),tiles=arr=>'<div class="tiles44">'+arr.join('')+'</div>';
 const group=cat=>catalog.filter(a=>a.cat===cat&&(!mine44||available44(a.id)));
 const showGroup=(name,arr)=>arr.length?'<h3>'+name+'</h3>'+tiles(arr.map(shopCard46)):'';
 const byIds=(list,ids)=>ids.map(id=>list.find(a=>a.id===id)).filter(Boolean);
 const orderedGroups=(list,groups)=>{const seen=new Set();let html='';for(const [label,ids] of groups){const items=byIds(list,ids);items.forEach(a=>seen.add(a.id));html+=showGroup(label,items)}const other=list.filter(a=>!seen.has(a.id)&&![0,10,20,30].includes(a.id));return html+showGroup('Классические оформления',other)};
 let body='';
 if(category44===2){const all=group(2),main=byIds(all,[21,22,23,24,25]),other=byIds(all,[310,301,300,302,306,307,305,303,304,308,309]);const seen=new Set([...main,...other].map(a=>a.id));body=(main.length?tiles(main.map(shopCard46)):'')+showGroup('Другие эффекты',[...other,...all.filter(a=>!seen.has(a.id)&&a.id!==20)]);}
 else if(category44===5){const list=(state44.cosmetics?.shop||[]).filter(v=>!mine44||v.owned).map(v=>({...product(v.id),...v,sparkOffer:true}));body=orderedGroups(list,[['Оформление за Искры',[113,213,501,116,216,117,308,217,405,112,21,27]]]);}
 else if(category44===3){
  const order=[9,5,7,1,0,10,3,11,2,12,4,6,13,14,15,8,...s.titles.keys()];
  const titles=[...new Set(order)].map(i=>{const v=s.titles[i];return !v||mine44&&!has(i)?'':btn('shopRoleFit46:'+i,'<span class="artBox44" style="--shine:'+shopShade46(v,colors[i])+'"><span class="titleSwatch46" style="color:'+shopShade46(v,colors[i])+'">'+shopCrown46+'<strong>'+safe(v)+'</strong></span></span><b>'+safe(v)+'</b><small>'+(has(i)?style[3]===30&&s.role===i?'Выбрано':'В коллекции':'Достижения')+'</small>','tile44 shopKind3'+(style[3]===30&&s.role===i?' equipped':'')+(shopFitRole46===i?' shopFitting46':'')).replace('<button ','<button data-shop-role46="'+i+'" aria-pressed="'+(shopFitRole46===i)+'" ')}).filter(Boolean);
  const list=[...group(3),...group(4).filter(a=>a.id<50)].filter(a=>a.id!==30);
  const monet=byIds(list,[31,32,33,40,41,42]);
  body=showGroup('За монеты',monet)+(titles.length||byIds(list,[403]).length?'<h3>За достижения</h3>'+tiles([...titles,...byIds(list,[403]).map(shopCard46)]):'')+orderedGroups(list.filter(a=>![31,32,33,40,41,42,403].includes(a.id)),[['Premium',[34]],['Стаж',[404]],['Малфоид VI',[402]],['Задания',[400,401]],['Оформление за Искры',[405]],['Другие титулы',[43,44]]]);
 }else if(category44===0){body=orderedGroups(group(0),[['За монеты',[119,120,121]],['За достижения',[103,101,102,104,105,8,106,107]],['Premium',[7]],['Стаж',[114]],['Год Premium',[115]],['Малфоид VI',[111]],['Призыв',[122,108,109,110]],['Оформление за Искры',[113,116,117,112]],['Задания',[100]],['Комплект',[118]]]);}
 else if(category44===1){body=orderedGroups(group(1),[['За монеты',[219,220,221]],['За достижения',[202,200,201,203,204,15,205,206]],['Premium',[14]],['Стаж',[214]],['Год Premium',[215]],['Малфоид VI',[211]],['Призыв',[208,209,210]],['Оформление за Искры',[213,216,217]],['Альбом',[212]],['Задания',[12]],['Комплект',[218]]]);}
 else if(category44===6){body=orderedGroups(group(4).filter(a=>a.id>=500),[['Призыв',[500]],['Оформление за Искры',[501]]]);}

 return '<div class="shopPage46" data-category46="'+category44+'"><div class="shopNav46"><div class="shopTabs46">'+[[0,'Рамки'],[1,'Баннеры'],[2,'Эффекты'],[3,'Титулы'],[6,'Аватары'],[5,'За Искры']].map(([i,label])=>'<button type="button" data-a="category44:'+i+'" aria-pressed="'+(category44===i)+'">'+label+'</button>').join('')+'</div>'+btn('category44:4',premiumIcon46('gem',18)+' Premium','shopPremium46')+'</div><div id="shopSupplies46">'+shopSupplies46()+'</div><div id="shopPreview46">'+shopPreview46()+'</div><div class="shopStyle46"><div class="shopFitLabel46">'+shopFitLabel46()+'</div><div class="shopFitAction46" '+(shopFitId46!==null||shopFitRole46!==null?'':'hidden')+'>'+shopFitAction46()+'</div><button class="soft" data-a="previewClear46" '+(canClearShop46()?'':'disabled')+'>Снять</button>'+btn('bundle46','Комплекты','soft')+btn('styles44','Мои стили','soft')+btn('purchases46','Покупки','soft')+'</div><div class="shopFilters46">'+chips(['Каталог','Мои'],mine44,'mine44')+'<b><i class="sparkRef46" aria-label="Искры"></i> '+fmt(state44.sparks)+'</b></div><div class="shopCatalog46">'+(body||'<p class="shopEmpty46">Нет оформлений в этой категории.</p>')+'</div></div>';
}
// Studio/motion46.js: move the selected pill; only the following content fades laterally.
// This keeps the shop preview, top bar, scroll container and focus in the same DOM nodes.
function shopSelection46(next,past){
 if(!next||!past||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const r=next.getBoundingClientRect();if(!r.width||!r.height)return;
 next.style.setProperty('--from46','translate('+Math.round(past.x-r.x)+'px,'+Math.round(past.y-r.y)+'px) scale('+(past.width/r.width)+','+(past.height/r.height)+')');
 next.classList.remove('slidingMark46');void next.offsetWidth;next.classList.add('slidingMark46');
 next.addEventListener('animationend',e=>{if(e.animationName==='shopSlideMark46')next.classList.remove('slidingMark46')},{once:true});
}
function refreshShopCatalog46(direction,pill,past){
 const host=$('.shopCatalog46'),filters=$('.shopFilters46');
 if(tab!==3||!host||!filters){render();return}
 const fresh=document.createElement('template');fresh.innerHTML=shop44();
 const content=fresh.content.querySelector('.shopCatalog46'),newFilters=fresh.content.querySelector('.shopFilters46');
 host.getAnimations?.().forEach(a=>a.cancel());host.replaceChildren(...content.childNodes);if(shopFitId46!==null||shopFitRole46!==null)paintShopPreview46();$('#shopSupplies46').replaceChildren(...fresh.content.querySelector('#shopSupplies46').childNodes);$('.shopPage46').dataset.category46=String(category44);
 filters.querySelector('b').innerHTML=newFilters.querySelector('b').innerHTML;
 filters.querySelectorAll('[data-a^="mine44:"]').forEach((b,i)=>{b.classList.toggle('primary',i===mine44);b.classList.toggle('link',i!==mine44);b.setAttribute('aria-pressed',String(i===mine44))});
 shopSelection46(pill,past);
 if(direction&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  // Animate a pointer-transparent veil, never the interactive catalogue layer.
  // A native modal can be closed immediately before a category change; a
  // compositor animation on the iframe's button ancestor can lose hit-testing.
  host.classList.remove('shopCatalogReveal46');void host.offsetWidth;host.classList.add('shopCatalogReveal46');
  host.addEventListener('animationend',e=>{if(e.animationName==='shopCatalogReveal46')host.classList.remove('shopCatalogReveal46')},{once:true});
 }
}
function refreshShopAfterAction46(){
 // Canonical state is already assigned by the authenticated refresh.
 // Refresh data-bearing regions while keeping the shop shell and opener.
 dress44();refreshShopCatalog46(0,null,null);paintShopPreview46();
}
function selectShopCategory46(id){
 if(id===4){openPremiumModal46();return}
 if(![0,1,2,3,5,6].includes(id)||id===category44)return;
 const order=[0,1,2,3,6,5],direction=Math.sign(order.indexOf(id)-order.indexOf(category44)),nav=$('.shopTabs46');
 const prior=nav?.querySelector('[aria-pressed=true]')?.getBoundingClientRect();
 nav?.querySelectorAll('button').forEach(b=>{b.classList.remove('slidingMark46');b.setAttribute('aria-pressed',String(b.dataset.a==='category44:'+id))});
 category44=id;mine44=0;
 resetShopFit46();paintShopPreview46();
 if(modal.open)modal.close();
 refreshShopCatalog46(direction,nav?.querySelector('[aria-pressed=true]'),prior);
}
function selectShopMine46(id){
 if(id===mine44)return;
 const prior=$('.shopFilters46 .chips .primary')?.getBoundingClientRect(),direction=Math.sign(id-mine44);
 mine44=id;refreshShopCatalog46(direction,$('.shopFilters46 [data-a="mine44:'+id+'"]'),prior);
}
function preview44(id){
 if(id===50){openPremiumModal46();return}
 const a=product(id),style=active44(),own=available44(id)
 if(tab===3){fitCosmetic46(id);return;}if(!a)return;resetShopFit46();
 style[Math.min(a.cat,3)]=id
 shopPreviewStyle46=style;paintShopPreview46();
 const [f,b,e,t]=style
 const color=state44.profile?.color
 const note=a.days>0?' · '+a.days+' дн.':''
 const action=id!==50&&own?btn('apply44:'+id,'Применить','primary'):a.days<0?btn('category44:4','Входит в Premium','primary'):a.price?btn('buy44:'+id,'Купить за '+fmt(a.price)+note,'primary'):sparkOffer46(id)?btn('spark46:'+id,'Купить за Искры','primary'):shopRewardId46(a.name)>=0?btn('badge:'+shopRewardId46(a.name),'За достижение','soft'):'<p>'+safe(shopSource46(a))+'</p>'
 popup(shopReferenceName46(a),'<div class="peek44 sc'+b+'">'+art44(b)+fx(e)+framed(f)+'<b class="'+name44(t,s.role,color)+' glow44" style="--tone:'+(color||tint44(t,s.role))+'">'+safe(bridge.who)+'<small>'+title44(t,s.role)+'</small></b></div><p>'+(own&&a.days>0?'До '+date44(state44.closet.until[id])+' · ':'')+'Баланс '+fmt(state44.cash)+'</p>'+action)
}

function people44(){
 return '<section>'+title('Игроки сервера',btn('refresh44','Обновить'))+'<input id="find44" placeholder="Поиск по имени" maxlength="60"><div class="peers44">'+state44.people.map(row=>btn('visit44:'+row[0],peerMark46(row)+icon('right'),'soft')).join('')+'</div></section>'
}
document.addEventListener('input',e=>{
 if(e.target.id==='find44')for(const el of document.querySelectorAll('.peers44 button'))el.hidden=!el.textContent.toLowerCase().includes(e.target.value.toLowerCase())
 if(e.target.id==='price44')$('#net44').textContent=fmt(+e.target.value-Math.round(.03*e.target.value))
})
// Public user showcase is independent of the viewer's own wallet, profile and inventory.
let publicVisitSerial46=0,publicBooting46=false,publicAvatarURL46=null;
function clearPublicAvatar46(){if(publicAvatarURL46){URL.revokeObjectURL(publicAvatarURL46);publicAvatarURL46=null}}
function publicPet46(p,single=false){
 const key=String(p?.key||'');if(!/^[a-z][a-z0-9_]*$/.test(key))return '';
 const name=safe(p.name||'Питомец'),relic=window.MalfoidRelic46;
 const art=relic?.isRare(key)?relic.markup(key,{hidden:true,size:70}):'<img src="pets/'+encodeURIComponent(key)+'.webp" alt="'+name+'">';
 const label=single?'<small class="publicPetLabel46">Питомец · '+name+'</small>':'';
 return '<div class="publicPet46" title="'+name+'">'+art+label+'</div>';
}
function publicProfile46(v,target){
 const [f,b,e,t]=Array.isArray(v.look)?v.look:[0,10,20,30],frame=product(f)?f:0,banner=product(b)?b:10,effect=product(e)?e:20,tag=product(t)?t:30;
 const role=Number.isInteger(v.role)?v.role:null,pro=!!v.profile,color=/^#[0-9a-f]{6}$/i.test(v.profile?.color||'')?v.profile.color:null,tone=profileTone46(tag,role,color,pro),title=tag===30?v.title||'':product(tag)?.name||'';
 const portrait=[500,501].includes(v.portrait)?v.portrait:0,avatar='<span class="framed" style="--shine:'+(product(frame)?.hue||'#a6e2c6')+'"><span class="portrait guest44 publicAvatar46'+(portrait===500?' smirkGuest46':portrait===501?' lunarGuest46':'')+'">'+(portrait?'':safe(String(v.name||'?').slice(0,1).toUpperCase()))+'</span>'+(frame?ringArt(frame):'')+'</span>';
 const pets=Array.isArray(v.publicPets)?v.publicPets.filter(p=>/^[a-z][a-z0-9_]*$/.test(String(p?.key||''))):[];
 const single=pets.length===1,petStrip=pets.length?'<div class="publicPets46'+(single?' publicPetSingle46':'')+'" aria-label="Питомцы">'+pets.map(p=>publicPet46(p,single)).join('')+'</div>':'';
 return '<div class="publicProfilePane46"><div class="publicHero46 shopHero46 sc'+banner+'" data-frame46="'+frame+'" data-portrait46="'+portrait+'"><div class="back44">'+art44(banner)+fx(effect)+'</div><div class="person">'+avatar+'<div class="publicIdentity46"><h2 class="'+premiumNameClass46(tag,role,color,pro)+'" style="--tone:'+tone+'">'+safe(v.name||'Участник')+'</h2>'+'<div class="publicMarks46" style="--public-tone:'+tone+'">'+(title?'<span class="publicTitle46">'+icon('crown')+safe(title)+'</span>':'')+marks46(v)+'</div><small>Публичный профиль</small></div></div></div>'+field('Уровень',fmt(v.level))+(v.profile?.bio?'<p class="publicBio46">'+safe(v.profile.bio)+'</p>':'')+petStrip+(v.canTrade!==false&&typeof bridge.tradeWith==='function'?btn('publicTrade46:'+target,'Предложить обмен','soft wide'):'')+'</div>';
}
async function visit44(target){
 if(!/^\d+$/.test(String(target)))return;const serial=++publicVisitSerial46;clearPublicAvatar46();
 try{const v=await request44('visit',{target:String(target)});if(serial!==publicVisitSerial46)return;popup('Витрина игрока',publicProfile46(v,String(target)));const node=$('.publicAvatar46');if(node&&![500,501].includes(v.portrait)&&bridge.avatarFor){Promise.resolve(bridge.avatarFor(String(target))).then(blob=>{if(!blob||typeof blob.size!=='number'||!node.isConnected||serial!==publicVisitSerial46)return;clearPublicAvatar46();const url=URL.createObjectURL(blob);publicAvatarURL46=url;const img=document.createElement('img');img.src=url;img.alt='';node.append(img);img.addEventListener('load',()=>node.classList.add('hasGuestPhoto46'),{once:true})}).catch(()=>{})}}
 catch(err){if(serial===publicVisitSerial46)popup('Витрина игрока','<div class="publicProfilePane46"><p role="status">'+safe(err.message||'Профиль недоступен')+'</p>'+btn('publicRetry46:'+target,'Повторить','primary wide')+'</div>')}
}
async function bootPublicOnly46(){publicBooting46=true;try{await visit44(String(bridge.publicTarget))}finally{publicBooting46=false;bridge.ready?.()}}
function review44(){
 const [a,b]=state44.weeks,[turn,fees,vat]=state44.totals
 const trend=(x,y,rise,fall)=>!y?'Пока мало данных':x===y?'Без изменений':(x>y?rise:fall)+' на '+(Math.abs(x-y)*100/y).toLocaleString('ru-RU',{maximumFractionDigits:1})+'%'
 return '<div class="grid"><section>'+title('Ситуация на рынке')+'<p>Две последние полные недели по Москве. Спрос считаем по покупкам оформления, цены питомцев — по медианам продаж пяти видов первого уровня.</p>'+field('Оформление',trend(a.demand,b.demand,'Рост спроса','Спад спроса'))+field('Цены питомцев',a.basket?trend(a.basket,b.basket,'Рост цен','Снижение цен'):'Пока мало данных')+field('Оборот за неделю',fmt(a.turn))+'<p>Для сравнения нужны пять независимых продаж каждого вида за каждую неделю. После четырёх полных недель с данными цены популярных украшений могут меняться на 2% в неделю, в пределах 15% от базовых.</p></section><section>'+title('Сборы с запуска рынка')+field('Оборот',fmt(turn))+field('Пошлина с продаж · 3%',fmt(fees))+field('НДС в цене оформления · 5%',fmt(vat))+field('Сделок за 7 дней',state44.recent.length)+'</section><section>'+title('За прошлую неделю')+field('Активные кошельки',fmt(a.users))+field('Медиана поступлений',fmt(a.income))+field('Зачислено без продаж на рынке',fmt(a.mint))+field('Списано без покупок на рынке',fmt(a.spent))+field('Сборы',fmt(a.tax))+'</section><section>'+title('История цен')+state44.weeks.map(w=>field('До '+date44(w.end*1000),w.basket?fmt(w.basket)+' за корзину':'Нет выборки')).join('')+'</section></div>'
}
function marketHero46(){
 const canopy=Array.from({length:9},(_,i)=>'<path fill="'+(i%2?'#f8e0ad':'#3e9278')+'" d="M'+(34+i*40)+' 12h40l'+((i+1)*6-27)+' 39v9a23 13 0 0 1-46 0v-9Z"/>').join('')
 const lamps=[64,362].map(x=>'<g transform="translate('+x+' 73)"><path d="M0 -12V14" stroke="#ba8c57" stroke-width="3"/><rect x="-7" y="7" width="14" height="25" rx="5" fill="#ffdd86" stroke="#a57643" stroke-width="3"/></g>').join('')
 const booth='<svg viewBox="0 0 430 220"><rect x="34" y="46" width="362" height="148" rx="8" fill="#533327"/><rect x="49" y="49" width="332" height="141" rx="3" fill="#392721"/>'+canopy+lamps+'<rect x="20" y="188" width="390" height="17" rx="4" fill="#955a41"/><rect x="20" y="185" width="390" height="6" rx="3" fill="#f3ba83"/></svg>'
 return '<div class="marketHero46"><div><small>Торговый квартал</small><strong>Рынок питомцев</strong><p>Покупай у игроков и выставляй свои лоты.</p><div class="row">'+btn('offer44',premiumIcon46('plus',17)+' Выставить лот','primary')+btn('trade44',marketIcon46('trade',16)+' Трейды','soft')+'</div></div><div class="stall46" aria-hidden="true">'+booth+'<img src="pets/arkady.webp" alt=""><img src="pets/valera.webp" alt=""></div></div>'
}
const marketIcon46=(key,size=16)=>'<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="'+({star:'M11.48 2.3a.58.58 0 0 1 1.04 0l2.26 5.42 5.86.47a.58.58 0 0 1 .32 1.03l-4.46 3.82 1.36 5.73a.58.58 0 0 1-.84.61L12 16.33 6.98 19.4a.58.58 0 0 1-.84-.61l1.36-5.73-4.46-3.82a.58.58 0 0 1 .32-1.03l5.86-.47z',trade:'M3 7h18m-4-4 4 4-4 4M21 17H3m4-4-4 4 4 4',right:'m9 18 6-6-6-6'})[key]+'"/></svg>';
let marketQuery46='',marketRarity46='',marketSort46='new',marketSavedFilter46=null;
const marketRarities46=['Обычный','Редкий','Эпический','Легендарный','Мифический','Секретный','Запредельный'];
const marketSorts46=['new','priceAsc','priceDesc','name'];
const validMarketFilter46=v=>Array.isArray(v)&&v.length===3&&typeof v[0]==='string'&&v[0].length<=200&&['',...marketRarities46].includes(v[1])&&marketSorts46.includes(v[2]);
try{const stored=bridge.marketKey&&JSON.parse(localStorage.getItem(bridge.marketKey+':filter'));if(validMarketFilter46(stored))marketSavedFilter46=stored}catch{}
function saveMarketFilter46(){if(!available44(50))return openPremiumModal46();marketSavedFilter46=[marketQuery46.slice(0,200),marketRarity46,marketSort46];if(!validMarketFilter46(marketSavedFilter46))return;try{if(bridge.marketKey)localStorage.setItem(bridge.marketKey+':filter',JSON.stringify(marketSavedFilter46))}catch{}const button=$('[data-a=marketLoadFilter46]');if(button)button.hidden=false;toast('Фильтр сохранён')}
function loadMarketFilter46(){if(!available44(50))return openPremiumModal46();if(!validMarketFilter46(marketSavedFilter46))return;[marketQuery46,marketRarity46,marketSort46]=marketSavedFilter46;$('#marketSearch46').value=marketQuery46;$('#marketRarity46').value=marketRarity46;$('#marketSort46').value=marketSort46;redrawMarket46();}
function showMarketWatchList46(){if(!available44(50))return openPremiumModal46();const watched=state44.lots.filter(l=>!l.sold&&!l.gift&&!l.mine&&(!l.status||l.status==='open')&&Number.isFinite(l.watchedPrice)&&l.watchedPrice>0);const lowered=watched.filter(l=>l.price<l.watchedPrice);const rows=list=>list.map(l=>'<div class="marketWatchRow46">'+marketArt46(l)+'<div><b>'+safe(marketPetName46(l))+'</b><small>'+coin+' '+fmt(l.price)+(l.price<l.watchedPrice?' · было '+fmt(l.watchedPrice):'')+'</small></div>'+btn('deal44:'+l.id,marketIcon46('right',18),'soft')+'</div>').join('');popup('Снижение цен',(lowered.length?'<p>Цена ниже той, при которой ты включил отслеживание.</p>'+rows(lowered):'<p>Пока нет снижений среди отслеживаемых лотов.</p>')+(watched.length?'<h3>Отслеживаемые предложения</h3>'+rows(watched.filter(l=>l.price>=l.watchedPrice)):'<p>Открой лот и нажми «Следить за ценой», чтобы получить уведомление при снижении.</p>'))}

let rareMarket46=null,rareMarketLoading46=false;
function rareMarketKey46(l){return ({18:'stellochka',21:'onyx',22:'huang'})[l.shadow]|| (window.MalfoidRelic46?.isRare(l.key)?l.key:l.rarity==='Запредельный'?'huang':l.rarity==='Секретный'?'stellochka':null)}
function rareMarketKnown46(l){return !!(window.MalfoidRelic46?.isRare(l.key)&&(l.mine||rareMarket46?.keys?.includes(l.key)))}
function marketPetName46(l){if(rareMarketKey46(l)&&!rareMarketKnown46(l))return '?';const n=l.name||'Питомец';return n.charAt(0).toLocaleUpperCase('ru')+n.slice(1)}
async function refreshRareMarket46(force=false){
 if(rareMarketLoading46||(!force&&rareMarket46))return;
 rareMarketLoading46=true;
 try{rareMarket46=await bridge.rarePets?.()||{keys:[]}}catch{rareMarket46={keys:[]}}finally{rareMarketLoading46=false}
 redrawMarket46();
}
function marketArt46(l){
 const key=rareMarketKey46(l),relic=window.MalfoidRelic46;
 if(key&&relic){const known=rareMarketKnown46(l),source=known&&key==='stellochka'&&rareMarket46?.sprite?'data:image/webp;base64,'+rareMarket46.sprite:undefined;
  return '<span class="marketArt46 marketRelicHost46">'+relic.markup(key,{source,hidden:!known,size:114})+'</span>';
 }
 return '<img class="marketArt46" alt="" src="'+(l.key==='stellochka'?'secret-pet-silhouette.webp':'pets/'+encodeURIComponent(l.key)+'.webp')+'">';
}

let marketStars46=new Set();
try{if(bridge.marketKey)marketStars46=new Set(JSON.parse(localStorage.getItem(bridge.marketKey))||[])}catch{}
function marketMedian46(l){
 const sales=(state44.recent||[]).filter(([key,level,,price])=>key===l.key&&Number(level)===Number(l.level)&&Number.isFinite(price)&&price>0).map(row=>row[3]).sort((a,b)=>a-b);
 if(!sales.length)return 'нет сделок';const m=Math.floor(sales.length/2);return fmt(sales.length%2?sales[m]:(sales[m-1]+sales[m])/2)+' мон.';
}
function marketLots46(){
 let list=state44.lots.filter(l=>marketTab===3?l.sold:(l.status?l.status==='open':!l.sold)&&(marketTab===0?!l.gift:marketTab===1?l.mine:marketTab===5?!l.gift&&marketStars46.has(String(l.id)):l.gift));
 const q=marketQuery46.trim().toLocaleLowerCase('ru');
 list=list.filter(l=>(!q||marketPetName46(l).toLocaleLowerCase('ru').includes(q))&&(!marketRarity46||l.rarity===marketRarity46));
 if(marketSort46==='priceAsc')list.sort((a,b)=>a.price-b.price);
 else if(marketSort46==='priceDesc')list.sort((a,b)=>b.price-a.price);
 else if(marketSort46==='name')list.sort((a,b)=>marketPetName46(a).localeCompare(marketPetName46(b),'ru'));
 else list.sort((a,b)=>Number(b.id)-Number(a.id));
 const colors={'Обычный':'#c6e8df','Редкий':'#76bfea','Эпический':'#d0a6ff','Легендарный':'#ffc273','Мифический':'#ff8797','Секретный':'#a2dbbe','Запредельный':'#ffe4a1'};
 const cards=list.map(l=>{
  const star=marketStars46.has(String(l.id));
  const open=!l.sold&&(!l.status||l.status==='open'),ordinary=open&&!l.gift&&!l.mine;
  const data='<div class="between marketLotMeta46"><small style="color:'+(colors[l.rarity]||'#b7c8bf')+'">'+safe(l.rarity||'')+'</small><small>Ур. '+safe(l.level)+'</small></div>'+marketArt46(l)+'<h3>'+safe(marketPetName46(l))+'</h3><small class="marketSeller46">'+safe(l.mine?'Мой лот':l.seller||'Участник')+(l.buyer?' → '+safe(l.buyer):'')+'</small>';
  const price='<div class="marketPrice46 between"><b>'+(l.gift?'Подарок':coin+' '+fmt(l.price))+'</b>'+(l.sold?date44(l.time*1000):ordinary?'<span class="marketDealArrow46">'+marketIcon46('right',16)+'</span>':(l.mine?'':l.gift?btn('deal44:'+l.id,'Принять','primary'):'')+(l.mine||l.gift?btn('cancel44:'+l.id,l.mine?'Снять':'Отклонить','soft'):''))+'</div>';
  const median=l.gift?'':'<small class="marketMedian46">Медиана · '+(state44.marketDays||7)+' д. · '+marketMedian46(l)+'</small>';
  const body=ordinary?'<button type="button" class="marketLotMain46" data-a="deal44:'+safe(l.id)+'" aria-label="Открыть лот · '+safe(marketPetName46(l))+'">'+data+price+median+'</button>':'<div class="marketLotStatic46">'+data+price+median+(open&&!l.gift&&l.mine?btn('marketLower46:'+l.id,'Снизить цену','soft'):'')+'</div>';
  return '<article class="lot44" data-lot="'+safe(l.id)+'">'+body+(open&&!l.gift?'<button type="button" class="marketStar46" data-a="marketFav46:'+safe(l.id)+'" aria-pressed="'+star+'" aria-label="'+(star?'Убрать из избранного':'В избранное')+'">'+marketIcon46('star',20)+'</button>':'')+'</article>';

 });
 return cards.join('')||'<p class="marketEmpty46">'+(marketTab===5?'Нет лотов в избранном.':'Подходящих предложений нет.')+'</p>';
}
function redrawMarket46(){const box=$('#marketLots46');if(box)box.innerHTML=marketLots46()}
// Switch just the market's list. Keep the hero, header, focused filter and scroll state.
let marketLedgerTimer46=0;
const marketTabOrder46=[0,1,3,5,2,4];
function marketSelection46(next,past){
 if(!next||!past||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 shopSelection46(next,past);
}
function marketAnimateList46(direction){
 const host=$('#marketLots46');if(!host)return;
 host.getAnimations?.().forEach(a=>a.cancel());
 if(direction&&!matchMedia('(prefers-reduced-motion: reduce)').matches)host.animate([{opacity:.35,translate:(direction*12)+'px 0px'},{opacity:1,translate:'0px 0px'}],{duration:285,easing:'cubic-bezier(.19,.85,.25,1)'});
}
function selectMarketTab46(id){
 if(!marketTabOrder46.includes(id))return;
 const wasPending=Boolean(marketLedgerTimer46);clearTimeout(marketLedgerTimer46);marketLedgerTimer46=0;
 if(id===marketTab&&!wasPending)return;
 const keys='.marketPage46 button[data-a^="marketTab:"],.marketTabs46 [data-a="marketLedger46"]';
 const past=$('.marketTabs46 button[aria-pressed=true],.marketMore46 button[aria-pressed=true]')?.getBoundingClientRect();
 const direction=Math.sign(marketTabOrder46.indexOf(id)-marketTabOrder46.indexOf(marketTab));
 marketTab=id;
 if(tab!==4||id===4||!$('#marketLots46')){render();}
 else{
  document.querySelectorAll(keys).forEach(b=>{
   const selected=b.dataset.a==='marketTab:'+id;
   b.classList.remove('slidingMark46');b.classList.toggle('primary',selected);b.classList.toggle('soft',!selected);b.setAttribute('aria-pressed',String(selected));
  });
  redrawMarket46();
 }
 marketSelection46($('.marketTabs46 button[aria-pressed=true],.marketMore46 button[aria-pressed=true]'),past);marketAnimateList46(direction);
}
function selectMarketLedger46(button){
 clearTimeout(marketLedgerTimer46);marketLedgerTimer46=0;
 if(!bridge.marketLedger){selectMarketTab46(3);return;}
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){bridge.marketLedger();return;}
 const past=$('.marketTabs46 button[aria-pressed=true]')?.getBoundingClientRect();
 $('.marketTabs46')?.querySelectorAll('button').forEach(b=>{b.classList.remove('slidingMark46');b.classList.toggle('primary',b===button);b.classList.toggle('soft',b!==button);b.setAttribute('aria-pressed',String(b===button))});
 marketSelection46(button,past);marketLedgerTimer46=setTimeout(()=>{marketLedgerTimer46=0;if(tab===4&&button.isConnected)bridge.marketLedger()},270);
}

function market44(){
 void refreshRareMarket46();
 const nav=(items)=>items.map(([i,name])=>'<button class="'+(marketTab===i?'primary':'soft')+'" data-a="marketTab:'+i+'" aria-pressed="'+(marketTab===i)+'">'+name+'</button>').join('');
 const controls=marketHero46()+'<div class="marketControls46"><div class="marketTabs46">'+nav([[0,'В продаже'],[1,'Мои лоты']])+'<button type="button" class="soft" data-a="marketLedger46" aria-pressed="false">Сделки</button>'+nav([[5,'Избранное']])+'</div></div>';
 const aux='<details class="marketMore46 marketAux46" '+([2,3,4].includes(marketTab)?'open':'')+'><summary>Дополнительно</summary><div class="chips">'+nav([[2,'Подарки'],[3,'История рынка'],[4,'Экономика']])+btn('refresh44','Обновить','soft')+'</div></details>';
 if(marketTab===4)return '<div class="marketPage46">'+controls+aux+'</div>'+review44();
 const rarities=marketRarities46;
 const select=(v,label,selected)=>'<option value="'+safe(v)+'"'+(v===selected?' selected':'')+'>'+safe(label)+'</option>';
 return '<div class="marketPage46">'+controls+'<div class="marketFilters46"><input type="search" id="marketSearch46" aria-label="Найти питомца" placeholder="Найти питомца" value="'+safe(marketQuery46)+'"><select id="marketRarity46" aria-label="Редкость">'+select('','Все редкости',marketRarity46)+rarities.map(r=>select(r,r,marketRarity46)).join('')+'</select><select id="marketSort46" aria-label="Сортировка">'+[['new','Сначала новые'],['priceAsc','Дешевле'],['priceDesc','Дороже'],['name','По названию']].map(([v,n])=>select(v,n,marketSort46)).join('')+'</select>'+(available44(50)?btn('marketWatchList46','Снижение цен','soft')+btn('marketSaveFilter46','Сохранить фильтр','soft')+'<button type="button" class="soft" data-a="marketLoadFilter46" '+(marketSavedFilter46?'':'hidden')+'>Мой фильтр</button>':'')+'</div><div class="tiles44 marketLots46" id="marketLots46">'+marketLots46()+'</div></div>';
}
document.addEventListener('input',e=>{if(e.target.id==='marketSearch46'){marketQuery46=e.target.value;redrawMarket46()}});
document.addEventListener('change',e=>{if(e.target.id==='marketRarity46'){marketRarity46=e.target.value;redrawMarket46()}else if(e.target.id==='marketSort46'){marketSort46=e.target.value;redrawMarket46()}});
function offer44(){
 const pets=state44.inventory.filter(p=>!p[4]&&!state44.lots.some(x=>x.mine&&!x.sold&&x.pet===String(p[0])))
 popup('Новое предложение',!pets.length?'<p>На складе нет свободных питомцев.</p>':'<label>Питомец<select id="pet44">'+pets.map(([id,key,l,n])=>'<option value="'+id+'">'+safe(n||key)+' · Ур. '+l+' · №'+id+'</option>').join('')+'</select></label><label>Цена в монетах<input id="price44" type="number" min="1" max="999999999" step="1" placeholder="Введите цену"></label><p>На руки после пошлины <b id="net44">0</b></p>'+btn('list44','Выставить на рынок','primary wide')+'<h3>Или отправить бесплатно</h3><select id="target44"><option value="">Выбери получателя</option>'+state44.people.map(([u,n])=>'<option value="'+u+'">'+safe(n)+'</option>').join('')+'</select>'+btn('gift44','Предложить подарок','soft wide'))
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-a]')
 if(!b)return
 if(bridge.premiumOnly&&b.dataset.a==='premiumOnlyRetry46'&&!loading){await bootPremiumOnly46();return}
 const [a,p]=b.dataset.a.split(':'),id=Number(p)
 if(a==='publicRetry46'){await visit44(p);return}
 if(a==='publicTrade46'&&/^\d+$/.test(p)){modal.close();bridge.tradeWith?.(p);return}
 if(!b||loading||busy44||!state44)return
 try{
 switch(a){
 case 'go44':bridge.go(p);return
 case 'trade44':bridge.trades();return
 case 'patron46':bridge.fund?.();return
 case 'refresh44':await update();return
 case 'visit44':await visit44(p);return
 case 'category44':selectShopCategory46(id);return
 case 'mine44':selectShopMine46(id);return
 case 'premiumOnlyRetry46':await bootPremiumOnly46();return
 case 'premium46':openPremiumModal46();return
 case 'premiumCheckout46':openPremiumCheckout46();return
 case 'premiumFold46':togglePremiumFold46(b);return
 case 'wardrobe46':wardrobe46(true);return
 case 'wardrobeTab46':wardrobeCat46=id;wardrobe46();return
 case 'wardrobeAll46':if(wardrobeAll46)wardrobeMineOnly46();else{wardrobeAll46=true;wardrobe46()}return
 case 'wardrobeMine46':wardrobeMineOnly46();return
 case 'wardrobeShowAll46':wardrobeAll46=true;wardrobe46();return
 case 'wardrobeReset46':resetWardrobeDraft46();wardrobe46();return
 case 'wardrobeChoose46':if(wardrobeCat46===6){if(id===0||product(id)?.cat===4)wardrobeAvatar46=id}else if(product(id)?.cat===wardrobeCat46||id===10*wardrobeCat46){wardrobeDraft46[wardrobeCat46]=id;if(wardrobeCat46===3&&id===30)wardrobeRole46=null}wardrobe46(false,true);return
 case 'wardrobeRole46':if(wardrobeCat46===3&&s.titles[id]){wardrobeDraft46[3]=30;wardrobeRole46=id;wardrobe46(false,true)}return
 case 'wardrobePreset46':{const style=usablePreset46(presetData46()?.[id]);if(style){wardrobeDraft46=style.slice();wardrobe46()}return}
 case 'wardrobeApply46':if(wardrobeUnlocked46()){const roleChanged=wardrobeDraft46[3]===30&&(wardrobeRole46??null)!==(Number.isInteger(s.role)&&s.role>=0?s.role:null),payload={style:wardrobeDraft46,portrait:wardrobeAvatar46,...(roleChanged?{role:wardrobeRole46,pins:s.pins}: {})};if(await action44('wear',payload)){wardrobeDraft46=null;if(roleChanged)await update()}}return
 case 'personal46':personal46();return
 case 'savePersonal46':await action44('profile',{bio:$('#bio46').value,favorite:Number($('#pet46').value),color:$('#custom46').checked?$('#color46').value:''});return
 case 'portraitPreview46':if(!product(id)||id<500)return;popup(product(id).name,avatarArt46(id)+(available44(id)?btn('portrait46:'+id,'Применить','primary wide'):sparkOffer46(id)?btn('spark46:'+id,'Купить за Искры','primary wide'):'<p>Награда призыва</p>'));return
 case 'portrait46':if(id===0||available44(id)){if(await action44('portrait',{id},shopFitId46===id)&&shopFitId46===id){resetShopFit46();paintShopPreview46();scrollShopPreview46()}}return
 case 'supply46':showSupply46(id);return
 case 'supplyPay46':{const v=(state44.supplies||[]).find(x=>x.id===id);if(!v||!v.left||v.full)return;const data={supply:true,id,price:v.price};if(id>=2){const species=$('#supplySpecies46')?.value;if(!v.pets?.some(x=>x.key===species))return;data.species=species;}await action44('spark_buy',data);return}
 case 'spark46':{
  const v=state44.cosmetics.shop.find(p=>p.id===id)
  if(!v||v.owned)return toast('Уже в коллекции')
  if(tab===3&&shopFitId46===id)scrollShopPreview46(false);
   popup('Покупка за Искры','<h3>'+safe(v.name)+'</h3>'+ (tab===3&&shopFitId46===id?'<div class="shopBuyPreview46">'+shopPreview46()+'</div>':id>=500?avatarArt46(id):product(id)&&id!==27?'<span class="artBox44">'+(product(id).cat===0?framed(id):product(id).cat===1?art44(id):product(id).cat===2?fx(id):icon('crown'))+'</span>':'')+(id===27?'<p>Комплект включает «Полевые записи», «Янтарь», «Оранжерею», «Светлячки» и титул. Цена фиксирована, даже если часть предметов у тебя уже есть.</p>':'')+(id===405?'<p>Комплект включает Малахит, Тишину архива, Свет страниц и титул Архивариус.</p>':'')+field('Баланс',fmt(state44.sparks))+btn('sparkPay46:'+id,'Купить · ✦ '+fmt(v.price),'primary wide'));return}
 case 'sparkPay46':await action44('spark_buy',{id,price:state44.cosmetics.shop.find(p=>p.id===id).price},shopFitId46===id);return
 case 'look44':preview44(id);return
  case 'sparkKitApply46':{
   const kit=sparkKits46[id],offer=sparkOffer46(id);
   if(category44!==5||shopFitId46!==id||!offer?.owned||!kit?.every(available44))return;
   // The bestiary bundle's title has no wearable numeric ID in the server
   // catalog. Preserve the canonical current title while applying granted art.
   if(await action44('wear',{style:sparkKitStyle46(id)},true)){resetShopFit46();paintShopPreview46();scrollShopPreview46()}return}
  case 'shopRoleFit46':fitRole46(id);return
  case 'shopRoleApply46':if(has(id)&&s.titles[id]&&await action44('showcase',{role:id,pins:s.pins,chooseTitle:true},shopFitRole46===id)){resetShopFit46();paintShopPreview46();scrollShopPreview46()}return
 case 'apply44':{const a=product(id);if(!a||id>=500||!available44(id))return;const style=active44();style[Math.min(a.cat,3)]=id;if(await action44('wear',{style},shopFitId46===id)&&shopFitId46===id){resetShopFit46();paintShopPreview46();scrollShopPreview46()}return}
  case 'shopBuy46':{const a=product(id);if(!a||available44(id)||!a.price||id===50)return;if(tab===3&&shopFitId46===id)scrollShopPreview46(false);popup(shopReferenceName46(a),'<div class="shopBuyPreview46">'+shopPreview46()+'</div>'+field('Баланс',coin+' '+fmt(state44.cash))+field('Стоимость',coin+' '+fmt(a.price))+(a.days>0?field('Срок',a.days+' дн.'):'')+btn('buy44:'+id,'Купить','primary wide'));return}
 case 'buy44':await action44('buy',{id,price:product(id).price},shopFitId46===id);return
 case 'styles44':showStyles46();return
 case 'stylesReload46':if(await update())showStyles46();return
 case 'load44':{const style=usablePreset46(presetData46()?.[id]);if(!style)return toast('Стиль недоступен');await action44('wear',{style});return}
 case 'save44':{const presets=presetData46();if(!presets||presets.length>=presetLimit46())return; if(await action44('save'))showStyles46();return}
 case 'remove44':{const presets=presetData46();if(!presets||!Number.isInteger(id)||id<0||id>=presets.length)return;if(await action44('remove',{id}))showStyles46();return}
 case 'previewClear46':{if(shopPreviewStyle46){resetShopFit46();paintShopPreview46();return}if([0,1,2,3].includes(category44)&&active44()[category44]!==category44*10){const style=active44();style[category44]=category44*10;await action44('wear',{style})}else if(category44===6&&state44.closet.portrait)await action44('portrait',{id:0});return}
 case 'bundle46':showOutfits46();return
 case 'bundleTry46':showOutfit46(id);return
 case 'purchases46':popup('Покупки',(state44.receipts||[]).map(x=>field(safe(product(x.id)?.name||'Оформление')+' · '+date44(x.time),fmt(x.price))).join('')||'<p>Покупок пока нет.</p>');return
 case 'marketSaveFilter46':saveMarketFilter46();return
 case 'marketLoadFilter46':loadMarketFilter46();return
 case 'marketWatchList46':showMarketWatchList46();return
 case 'marketFav46':{const key=String(id);if(marketStars46.has(key))marketStars46.delete(key);else{if(marketStars46.size>=(available44(50)?50:5))return toast('Лимит избранного');marketStars46.add(key);}try{if(bridge.marketKey)localStorage.setItem(bridge.marketKey,JSON.stringify([...marketStars46]))}catch{}redrawMarket46();return}
 case 'marketWatch46':{if(!available44(50)){openPremiumModal46();return;}const l=state44.lots.find(x=>x.id===id);if(l)await action44('market_watch',{id,price:l.price,on:!l.watchedPrice});return}
 case 'marketLower46':{const l=state44.lots.find(x=>x.id===id);if(!l||!l.mine)return;popup('Снизить цену',field('Текущая цена',fmt(l.price))+'<label>Новая цена<input id="marketLowerPrice46" type="number" min="1" max="'+(l.price-1)+'" value="'+Math.max(1,l.price-1)+'"></label>'+btn('marketLowerPay46:'+id,'Подтвердить','primary wide'));return}
 case 'marketLowerPay46':{const l=state44.lots.find(x=>x.id===id),input=$('#marketLowerPrice46');if(l&&input?.reportValidity())await action44('lower_price',{id,previous:l.price,price:input.valueAsNumber});return}
 case 'marketLedger46':selectMarketLedger46(b);return
 case 'marketTab':selectMarketTab46(id);return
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
 case 'deal44':{const l=state44.lots.find(x=>x.id===id);popup(safe(marketPetName46(l)),marketArt46(l)+field('Продавец',l.sellerId&&!l.mine&&/^\d+$/.test(String(l.sellerId))?btn('visit44:'+l.sellerId,safe(l.seller||'Участник')+' '+marketIcon46('right',16),'soft marketSellerLink46'):safe(l.seller||'Участник'))+field('Уровень',l.level)+(l.gift?'':field('Медиана · '+(state44.marketDays||7)+' д.',marketMedian46(l))+btn('marketWatch46:'+l.id,l.watchedPrice?(l.price<l.watchedPrice?'Цена снизилась · снять':'Отслеживается'):'Следить за ценой','soft wide'))+btn('take44:'+id,l.gift?'Принять подарок':'Купить за '+fmt(l.price),'primary wide'));return}
 case 'take44':await action44('take',{id,price:state44.lots.find(x=>x.id===id).price});return
 default:return
 }
 render()
 }catch(err){toast(err.message)}
})

function peerMark46([id,name,premium,color,glow],compact=false){const pro=premium===true||premium===1,tone=/^#[0-9a-f]{6}$/i.test(color||'')?color:pro?'#bfb0ff':'#e2efe9';return '<span class="peerMark46">'+(compact?'':'<i aria-hidden="true">'+safe((name||"?").trim().slice(0,1).toUpperCase())+'</i>')+'<span class="'+(pro||glow?'peerGlow46':'')+'" style="--tone:'+tone+';color:var(--tone)">'+safe(name||"Участник")+'</span>'+(pro?'<small class="peerPremium46">'+premiumIcon46('gem',12)+' Premium</small>':'')+'</span>'}
