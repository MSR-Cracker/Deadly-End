import { readFileSync } from "fs"; import vm from "vm";
const grad={addColorStop(){}};
const ctxStub=new Proxy({},{get(t,k){if(k.startsWith("create"))return()=>grad;if(k==="measureText")return()=>({width:10});return()=>{};},set(){return true;}});
const el=()=>new Proxy({style:new Proxy({},{get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>(o[k]=v,true)}),dataset:{},classList:{add(){},remove(){},toggle(){},contains(){return true;}},textContent:"",innerHTML:"",width:960,height:540,addEventListener(){},querySelector(){return el();},querySelectorAll(){return[];},closest(){return null;},setAttribute(){},getContext(){return ctxStub;}},{get(t,k){return k in t?t[k]:()=>{};},set(t,k,v){t[k]=v;return true;}});
const store={};
const sandbox={console,performance,Math,JSON,Intl,setInterval:()=>0,clearInterval(){},setTimeout:()=>0,clearTimeout(){},requestAnimationFrame:()=>0,
localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=String(v),removeItem:k=>delete store[k]},
AudioContext:class{constructor(){this.currentTime=0;this.sampleRate=44100;this.state="running";this.destination={};}
 createGain(){return{gain:{value:0,setTargetAtTime(){},setValueAtTime(){},exponentialRampToValueAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){}},connect(x){return x||this;}};}
 createDynamicsCompressor(){return{threshold:{},knee:{},ratio:{},attack:{},release:{},connect(x){return x;}};}
 createOscillator(){return{type:"",frequency:{value:0,setValueAtTime(){},exponentialRampToValueAtTime(){}},detune:{},connect(x){return x;},start(){},stop(){}};}
 createBiquadFilter(){return{type:"",Q:{},frequency:{value:0,setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(x){return x;}};}
 createBuffer(c,len){return{getChannelData:()=>new Float32Array(len)};}
 createBufferSource(){return{buffer:null,connect(x){return x;},start(){}};} resume(){} suspend(){}},
navigator:{languages:["ar"],language:"ar"},matchMedia:()=>({matches:false,addEventListener(){}}),
addEventListener(){},innerWidth:1280,innerHeight:720,devicePixelRatio:2,
Image:class{constructor(){this.complete=true;this.naturalWidth=100;this.naturalHeight=100;}addEventListener(){}},
document:{getElementById:()=>el(),querySelector:()=>el(),querySelectorAll:()=>[],documentElement:el(),body:el(),hidden:false,addEventListener(){},createElement:()=>el()}};
sandbox.window=sandbox;sandbox.globalThis=sandbox;vm.createContext(sandbox);
vm.runInContext(readFileSync(new URL("./game.js",import.meta.url),"utf8")+
"\n;globalThis.__T={Game,LEVELS,keys,setJump:v=>{jumpBuffered=v;}};",sandbox);
const {Game,LEVELS,keys,setJump}=sandbox.__T;
const DT=1/60;
function load(i){Game.loadLevel(i);Game.state="play";Game.wipeDir=0;for(const k in keys)keys[k]=false;}
function setKeys(l,r,j){keys.ArrowLeft=l;keys.ArrowRight=r;keys.Space=j;}
// hold-right audit
let holdFail=[];let revealFail=[];
const REVEAL_TYPES=new Set(["PopSpikes","Icicle","SpeedGate","SpeedSpikes","FakeDoor","CoinTrap","GrowingSnowball","Avalanche","MirrorIce"]);
for(let i=0;i<30;i++){load(i);setKeys(false,true,false);
  const hasReveal=Game.level.traps.some(t=>REVEAL_TYPES.has(t.constructor.name));
  for(let t=0;t<60*25&&Game.state==="play";t++)Game.update(DT);
  const won=Game.state==="win"||Game.state==="betweenLevels";
  console.log(`HOLD ${i+1} ${LEVELS[i].name}: ${Game.state} x=${Math.round(Game.player.x)} reveals=${Game.revealCount||0} last=${Game.lastReveal||"-"}`);
  if(won||Game.state==="play")holdFail.push(i+1);
  // (targeted first-encounter rush tests below cover reveal traps that a
  // plain hold-right bot dies before reaching, e.g. past crack/melt runs)
  void hasReveal;}
console.log("HOLD-RIGHT SURVIVORS:",holdFail.join(",")||"none");
// Targeted first-encounter rush: spawn just before each reveal-trap type at
// full speed, hold right, no braking/jumping. Must reveal AND kill.
const RUSH_TESTS=[
 ["pop-spikes",0,800,448],["speed-gate",0,688,448],["speed-spikes",2,350,448],
 ["icicle",3,950,448],["fake-door",4,1300,448],["coin",6,680,448],
 ["snowball",8,900,448],["avalanche",14,200,448],["mirror-then-coin",6,300,448]];
for(const [name,li,x,y] of RUSH_TESTS){
  load(li);Game.player.x=x;Game.player.y=y;Game.player.vx=340;setKeys(false,true,false);
  for(let t=0;t<60*6&&Game.state==="play";t++)Game.update(DT);
  const okR=Game.state==="dead"&&(Game.revealCount||0)>0;
  console.log(`RUSH ${name}: ${Game.state} reveals=${Game.revealCount||0} last=${Game.lastReveal||"-"}`);
  if(!okR)revealFail.push(name);}
console.log("RUSH-REVEAL FAILURES:",revealFail.join(",")||"none");
// solution controller
function runSolution(i,steps){
 load(i);let jumpHold=0;
 const pressJump=()=>{setJump(0.12);jumpHold=14;};
 for(const st of steps){
  let guard=0;
  while(Game.state==="play"&&guard++<60*20){
   const p=Game.player;let l=false,r=false;
   if(st.wait!==undefined){ if(guard>st.wait*60)break; }
   else if(st.to!==undefined){ if(p.x>=st.to)break; r=true;
     if(st.slow&&p.vx>st.slow)r=false;
     if(st.jumpAt)for(const jx of st.jumpAt)if(!st._done?.has(jx)&&p.x>=jx&&p.grounded){(st._done??=new Set()).add(jx);pressJump();}
     if(st.hop&&p.grounded&&jumpHold<=0&&p.x>=(st.hopFrom??0)){
       const ahead=Game.collectSolids().some(sol=>Math.abs(sol.y-(p.y+p.h))<24&&p.x+p.w+28>sol.x&&p.x+p.w+28<sol.x+sol.w);
       if(!ahead||st.hopAlways)pressJump();}
   } else if(st.leftTo!==undefined){ if(p.x<=st.leftTo)break; l=true;
     if(st.jumpAt)for(const jx of st.jumpAt)if(!st._done?.has(jx)&&p.x<=jx&&p.grounded){(st._done??=new Set()).add(jx);pressJump();}
   } else if(st.upTo!==undefined){ if(p.y<=st.upTo)break; r=p.x<(st.x??480);l=p.x>(st.x??480)+40;
     if(p.grounded&&jumpHold<=0)pressJump();
   } else if(st.climb){ const [tx,ty]=st.climb;
     if(p.grounded&&Math.abs((p.y+p.h)-ty)<10&&Math.abs(p.x+13-tx)<80)break;
     r=p.x+13<tx-5&&(p.grounded||p.vx<90); l=p.x+13>tx+5&&(p.grounded||p.vx>-90);
     if(p.grounded&&jumpHold<=0&&(p.y+p.h>ty+20))pressJump();
   }
   setKeys(l,r,jumpHold>0); if(jumpHold>0)jumpHold--;
   Game.update(DT); if(process.env.TRACE==i+1&&guard%5===0)console.log(" t",guard/60,"x",Math.round(p.x),"y",Math.round(p.y),"vx",Math.round(p.vx),"g",p.grounded,"sc",p.scale);
  }
  if(Game.state!=="play")break;
 }
 // final push to door
 let guard=0;while(Game.state==="play"&&guard++<60*8){setKeys(false,true,jumpHold>0);if(jumpHold>0)jumpHold--;Game.update(DT);}
 return Game.state;
}
import {SOLUTIONS} from "./solutions.mjs";
let solFail=[];
for(let i=0;i<30;i++){const st=runSolution(i,SOLUTIONS[i]||[{to:99999}]);
 console.log(`SOL ${i+1} ${LEVELS[i].name}: ${st} x=${Math.round(Game.player.x)} y=${Math.round(Game.player.y)}`);
 if(st!=="win"&&st!=="betweenLevels")solFail.push(i+1);}
console.log("SOLUTION FAILURES:",solFail.join(",")||"none");
process.exit(holdFail.length||revealFail.length||solFail.length?1:0);
