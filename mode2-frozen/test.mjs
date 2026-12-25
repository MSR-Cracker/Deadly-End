import fs from 'fs';
const els={};const mk=()=>({style:{},classList:{add(){},remove(){}},addEventListener(){},getContext:()=>new Proxy({},{get:(t,p)=>p==='canvas'?{}:(()=>{})}),set innerHTML(v){this._h=v},get innerHTML(){return this._h||''},querySelectorAll:()=>[]});
global.document={getElementById:id=>els[id]??=mk(),querySelectorAll:()=>[]};
global.localStorage={getItem:()=>null,setItem(){}};global.addEventListener=()=>{};global.requestAnimationFrame=()=>{};
global.Image=class{constructor(){this.complete=true;this.naturalWidth=10}};
global.window=global;global.performance={now:()=>Date.now()};
eval(fs.readFileSync(new URL('./game.js',import.meta.url),'utf8'));
const F=window.__FROZEN__;let pass=0,fail=0;const t=(n,c)=>{console.log((c?'PASS':'FAIL'),n);c?pass++:fail++;};
t('30 levels',F.LEVELS.length===30);t('3 worlds',new Set(F.LEVELS.map(l=>l.world)).size===3);
t('wide+tall levels',F.LEVELS.some(l=>l.w>=2400)&&F.LEVELS.some(l=>l.h>540));
// movement + ice slide
F.startLevel(0);F.keys.ArrowRight=true;for(let i=0;i<90;i++)F.step();const x1=F.player.x;F.keys.ArrowRight=false;for(let i=0;i<30;i++)F.step();
t('player moves right',x1>200);t('slides on ice after release',F.player.x>x1+5);
// trap kill
F.startLevel(0);F.player.x=800;F.player.y=430;F.step();t('spikes kill',!!F.dead);
// crack floor collapses
F.startLevel(1);F.player.x=500;F.player.y=438;for(let i=0;i<80;i++)F.step();t('crack floor drops player / dies or falls',F.player.y>445||!!F.dead);
// shrink button + gate
F.startLevel(3);F.player.x=310;F.player.y=410;F.step();t('shrink button',F.player.scale===0.6);
// grow
F.startLevel(4);F.player.x=310;F.player.y=410;F.step();t('grow button',F.player.scale===1.55);
// camera follows wide level
F.startLevel(9);F.player.x=1800;F.player.y=438;F.step();t('camera scrolls',F.cam.x>500);
// chaser kills idle
F.startLevel(9);for(let i=0;i<60*8&&!F.dead;i++)F.step();t('avalanche catches idle player',!!F.dead);
// portal
F.startLevel(12);F.player.x=390;F.player.y=420;F.step();t('portal teleports',F.player.x>700);
// gravity flip zone
F.startLevel(11);F.player.x=600;F.player.y=200;F.step();t('gravity flips',F.player.grav===-1);
// fake door kills
F.startLevel(17);F.player.x=570;F.player.y=400;F.step();t('fake door kills',!!F.dead);
console.log(`\n${pass} pass, ${fail} fail`);process.exit(fail?1:0);
