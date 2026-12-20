const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const os=require('node:os');
const {execFileSync}=require('node:child_process');

function build(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'v39-'));
  const file=path.join(dir,'preview.html');
  try{
    execFileSync(process.execPath,[path.join(__dirname,'preview-v39.cjs'),file]);
    return fs.readFileSync(file,'utf8');
  }finally{
    if(fs.existsSync(file))fs.unlinkSync(file);
    fs.rmdirSync(dir);
  }
}
const html=build();
function section(from,to){
  const start=html.indexOf(from),end=html.indexOf(to,start);
  assert.ok(start>=0&&end>start,from);
  return html.slice(start,end);
}

for(const [lang,initial,invalid,valid] of [
  ['de','blume','uuuuu','kerze'],['ru','сосна','ыыыыы','книга'],['en','crane','zzzzz','apple']
]){
  test(lang+' demo rejects nonsense and duplicate guesses, flips exactly the submitted row',async()=>{
    const flips=[];
    const boardEl={children:Array.from({length:6},(_,r)=>({
      classList:{add(){},remove(){}},
      children:Array.from({length:5},(_,c)=>({
        style:{},animate(frames,options){flips.push([r,c,options.delay,frames[1].transform])}
      }))
    }))};
    const context=vm.createContext({
      boardEl,keyboardEl:{querySelectorAll:()=>[]},document:{getElementById:()=>({})},
      window:{},matchMedia:()=>({matches:false}),setTimeout:fn=>fn(),
      LENGTH:5,ROWS:6,lang,busy:false,typed:'',wordRating:null,refreshPlayers(){},showGameStatus(){},
      setStatus(){},state:{day:'demo',letters:{},rows:[],balance:0,rewards:[]},
    });
    vm.runInContext([
      section('const dictionaries=', 'const wordRating='),
      section('function guess(word)', 'function setup(language,initial)'),
      section('function wordMotion()', 'function showGameStatus()'),
      section('function shake()', 'async function press(key)'),
      section('async function press(key)', 'window.addEventListener("keydown"'),
    ].join('\n'),context);
    assert.ok(vm.runInContext('dictionaries[lang].has(answers[lang])',context));
    for(const word of [initial,invalid,initial,valid]){
      context.typed=word;
      await vm.runInContext('press("enter")',context);
    }
    assert.equal(context.state.rows.map(r=>r.word).join(),initial+','+valid);
    assert.equal(flips.length,10);
    flips.forEach(([row,column,delay,rotation],i)=>{
      assert.equal(row,Math.floor(i/5));
      assert.equal(column,i%5);
      assert.equal(delay,column*90);
      assert.match(rotation,/rotateX\(90deg\)/);
    });
  });
}
