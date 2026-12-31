// The preview is a separate, local-only artifact. No fixture routes are shipped to Discord.
import {readFileSync as read,writeFileSync as write,readdirSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readCatalogue} from './catalog.mjs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {build}=require('esbuild');
const here=dirname(fileURLToPath(import.meta.url));
const root=resolve(here,'../../miniapp');
const file=n=>read(resolve(root,n),'utf8').replaceAll('\r\n','\n');
function uri(n){
  const ext=n.split('.').pop();
  return 'data:'+(ext==='mp3'?'audio/mpeg':ext==='mp4'?'video/mp4':'image/'+ext)+';base64,'+read(resolve(root,n)).toString('base64');
}
const assets=Object.fromEntries(readdirSync(resolve(root,'pets')).filter(f=>f.endsWith('.webp')).map(f=>[f,uri('pets/'+f)]));
const catalogue=readCatalogue(file('../config/settings.ini'),file('../rust/src/pets.rs'));
const clips=Object.fromEntries(['case-opening.mp3','case-secret.mp3','menu-ambient.mp3','case-secret-explosion.mp4','secret-pet-silhouette.webp','shadow21.png','shadow22.png',
  ...readdirSync(resolve(root,'libertify')).filter(n=>n.endsWith('.mp3')).map(n=>'libertify/'+n)].map(n=>[n,uri(n)]));
let app=file('app.js')
  .replace(/  if \(!params.get\("frame_id"\)\) \{[\s\S]*?    session = login.session;/,
    '  try { const login={user_id:"preview",name:"Влад",game:"lobby"};session="preview";')
  .replace(/    await discordCommand\("AUTHENTICATE".*;/,'')
  .replace(/  const options = \{ cache: "no-store"[\s\S]*?(?=  try \{ gameLobby\.library\?\.observe)/,
    '  const data = await previewData(path,body);\n')
  .replace(/  if \(!session\) return null;\n  const response = await fetch\(path,[\s\S]*?return response.ok \? response.blob\(\) : null;/,
    '  return path.includes("preview")||path.endsWith("avatar.png")?fetch(document.querySelector(".brand-mark img").src).then(r=>r.blob()):null;')
  .replace('hideSplash();','document.getElementById("splash").hidden=true;window.GameAudio?.menuReady();setTimeout(()=>window.scrollTo(0,0),50);')
  .replace('openGame(initialGame);','const requested=location.hash.slice(1); if(requested) history.replaceState(null,"",location.href.split("#")[0]); openGame([ ...gameLinks ].some(b=>b.dataset.game===requested)?requested:initialGame);');
const scene=await build({entryPoints:[resolve(here,'../dealer/scene.js')],nodePaths:require.resolve.paths('three'),format:'iife',globalName:'dealerScene',bundle:true,write:false,minify:true,legalComments:'inline'});
const demo=file('../tools/dealer/demo.mjs').replaceAll('export function','function');
const prelude='const caseData='+JSON.stringify(catalogue)+',previewClips='+JSON.stringify(clips)+';const petImages='+JSON.stringify(assets)+';\n'+scene.outputFiles[0].text+
  '\nwindow.dealerPreview={module:dealerScene,model:Uint8Array.from(atob("'+read(resolve(root,'malfoid-dealer.glb')).toString('base64')+'"),c=>c.charCodeAt(0)).buffer};\n'+
  'const previewData=(()=>{'+demo+'\n'+file('../tools/library/services.js')+'\n'+file('../tools/library/fixtures.js')+'\n})();';
const script=s=>'<script>'+s.replaceAll('</script','<\\/script')+'</script>';

const html=file('index.html').replace(/<link rel="stylesheet" href="static\/([\w.-]+)[^"]*">/g,(_,n)=>
  '<style>'+file(n).replace(/url\(["']?([\w.-]+\.(?:png|webp))(?:\?[^"')]+)?["']?\)/g,(_,img)=>'url("'+uri(img)+'")')+'</style>')
  .replace('src="static/malfoid-portrait.png"','src="'+uri('malfoid-portrait.png')+'"')
  .replace('<body>',()=>'<body>'+script(prelude))
  .replace(/<script src="static\/([\w.-]+)[^"]*"><\/script>/g,(_,n)=>{

    let code=n==='app.js'?app:file(n);
    if(n==='cases.js'||n==='cases-trades.js')code=code.replace(/`static\/pets\/\$\{(?:encodeURIComponent\(pet.key\)|pet.key)\}\.webp`/,'petImages[pet.key+".webp"]').replace('"static/secret-pet-silhouette.webp"','previewClips["secret-pet-silhouette.webp"]').replace('"static/case-secret-explosion.mp4"','previewClips["case-secret-explosion.mp4"]');
    if(n==='casino_slots.js')code=code.replace('static/slots-portrait.png',uri('slots-portrait.png'));
    if(n==='audio.js')code=code.replace('"static/menu-ambient.mp3"','previewClips["menu-ambient.mp3"]').replace('`static/${caseSounds[name].file}`','previewClips[caseSounds[name].file]');
    if(n==='libertify.js')code=code.replace('"static/libertify/" + file + ".mp3"','previewClips["libertify/"+file+".mp3"]');
    if(n==='forecasts.js')code=code.replace(' · Polymarket',' · Примеры событий');
    if(n==='exchange.js')code=code.replace('Kraken <span','Демо <span');
    if(n==='library.js')code=code.replace('malfoid:games:','malfoid:demo:games:').replace("'Привет, '+who","'Привет, '+who+' · Демо'");
    if(n==='poker.js'||n==='table_blackjack.js')code=code.replace('let mode = "online";','let mode = "solo";').replace('Кошелёк сервера ·','Демо-баланс ·');
    if(n==='durak.js')code=code.replace("let current = tabs[0];","let current = tabs.at(-1);");
    return script(code);
  });
for(const needle of ['static/${caseSounds','static/case-secret','static/secret-pet','static/pets/','static/libertify/','if (!params.get("frame_id"))','onlineTab.hidden=true']) {
  if(html.includes(needle))throw Error('Offline preview has unresolved dependency: '+needle);
}
write(process.argv[2]||resolve(here,'Games-Test.html'),html.replace('</body>',()=>script(file('../tools/library/preview-mode.js'))+'</body>'));
