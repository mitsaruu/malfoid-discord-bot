import {createRequire} from 'node:module';
import {readFileSync as read, writeFileSync as write} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
process.chdir(dirname(fileURLToPath(import.meta.url)));
const require=createRequire(import.meta.url);
const {build}=require('esbuild');
const three=dirname(require.resolve('three'));
const license=read(resolve(three,'../LICENSE'),'utf8');
const banner={js:'/*!\n'+license+'\n*/'};
const base={bundle:true,minify:true,legalComments:'inline',banner,target:'es2022',nodePaths:require.resolve.paths('three')};
const assets='../../miniapp/';
const scene=await build({...base,format:'esm',entryPoints:['scene.js'],write:false});
write(assets+'dealer-scene.js',scene.outputFiles[0].text.replace(/[ \t]+$/gm,''));
const preview=await build({...base,entryPoints:['preview.js'],format:'iife',write:false});
write(process.argv[2]||'preview.html',read('template.html','utf8')
  .replace('/*STYLE*/',()=>['style.css','casino.css'].map(n=>read(assets+n,'utf8')).join('\n'))
  .replace('MODEL_DATA',()=>read(assets+'malfoid-dealer.glb').toString('base64'))
  .replace('/*APP*/',()=>preview.outputFiles[0].text.replaceAll('</script','<\\/script')));
