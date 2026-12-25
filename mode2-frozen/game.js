'use strict';
/* Deadly End — Mode 2 Frozen. Standalone experimental prototype, NOT part of main game yet. */
const cv=document.getElementById('game'),ctx=cv.getContext('2d'),W=960,VH=540;
let renderScale=1;
function fitCanvas(){const r=cv.getBoundingClientRect();const dpr=Math.min(window.devicePixelRatio||1,2.5);cv.width=Math.round(r.width*dpr);cv.height=Math.round(r.height*dpr);renderScale=cv.width/W;ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';}
addEventListener('resize',fitCanvas);
const $=id=>document.getElementById(id);
const ASSETS={};['bg-lake','bg-cave','bg-peak','bg-map','bg-menu','plat-ice','plat-snow','plat-crack','plat-melt','spikes','icicle','saw','door','door-frozen','snowball','avalanche','btn-grow','btn-shrink','snowflake','fire','coin','portal','char','char-frozen'].forEach(n=>{const i=new Image();i.src='assets/'+n+'.webp';ASSETS[n]=i;});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),overlap=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
// Level DSL: S solid(type snow|ice|glass|crack|melt), H hazard(spikes|saw|snowball), I icicle, B button(grow|shrink), P portal pair, G gravity zone, W wind zone, D door, F fake/runaway door
function L(name,world,w,h,spawn,door,items,opts={}){return{name,world,w,h,spawn,door,items,...opts};}
const S=(x,y,w,h=36,t='snow')=>({k:'S',x,y,w,h,t}),H=(x,y,w=72,h=54,t='spikes',o={})=>({k:'H',x,y,w,h,t,...o}),
I=(x,y)=>({k:'I',x,y,w:44,h:86,state:0,vy:0}),B=(x,y,t)=>({k:'B',x,y,w:52,h:52,t,used:0}),
P=(x,y,id)=>({k:'P',x,y,w:64,h:84,id}),G=(x,y,w,h)=>({k:'G',x,y,w,h}),WN=(x,y,w,h,f)=>({k:'W',x,y,w,h,f}),
F=(x,y,run=0)=>({k:'F',x,y,w:76,h:104,run,ox:x});
const FLOOR=470;
function base(w=960){return[S(-40,FLOOR,w+80,90,'snow')];}
const LEVELS=[
L('أول زحلقة',0,1280,540,[60,400],[1130,366],[S(-40,FLOOR,340,90),S(300,FLOOR,560,90,'ice'),S(860,FLOOR,460,90),S(430,356,190,30,'ice'),S(690,282,190,30),H(790,416),I(610,30),H(1010,416)]),
L('الأرض تنشق',0,1440,540,[60,400],[1290,366],[S(-40,FLOOR,420,90),S(380,FLOOR,560,90,'crack'),S(940,FLOOR,540,90),S(520,350,190,30,'ice'),S(820,282,190,30),I(700,30),H(1080,416)]),
L('رقاقات السقف',0,1440,540,[60,400],[1290,366],[S(-40,FLOOR,520,90),S(480,FLOOR,520,90,'ice'),S(1000,FLOOR,480,90),S(560,350,190,30),S(900,282,190,30,'ice'),I(420,30),I(680,30),I(940,30),H(1140,416)]),
L('صغّر عشان تعدي',0,1280,540,[60,400],[1130,366],[...base(1280),B(300,400,'shrink'),S(560,330,40,140),S(560,300,40,30),H(760,416),B(900,400,'grow')]),
L('كبّر واكسر',0,1280,540,[60,400],[1130,366],[S(-40,FLOOR,500,90),S(460,FLOOR,360,90,'crack'),S(820,FLOOR,500,90),B(300,400,'grow'),S(560,330,36,140,'crack')]),
L('منصات بتسيح',0,1440,540,[60,400],[1290,366],[S(-40,FLOOR,320,90),S(330,430,170,34,'melt'),S(560,370,170,34,'melt'),S(790,430,170,34,'melt'),S(1010,FLOOR,470,90)]),
L('زجاجي',0,1600,540,[60,400],[1450,366],[S(-40,FLOOR,300,90),S(260,FLOOR,900,90,'glass'),S(1160,FLOOR,480,90),H(620,416),H(920,416)]),
L('باب بيهرب',0,1440,540,[60,400],[1280,366],[...base(1440),F(620,366,520),H(900,416)]),
L('عملة كدابة',0,1280,540,[60,400],[1130,366],[S(-40,FLOOR,520,90),S(480,FLOOR,300,90,'crack'),S(780,FLOOR,540,90),{k:'C',x:600,y:390,w:44,h:44} ,H(940,416)]),
L('انهيار!',0,2400,540,[80,400],[2240,366],[...base(2400),H(700,416),H(1200,416),H(1750,416),S(900,380,180,30,'ice'),S(1500,380,180,30,'ice')],{chaser:235}),
L('كهف الجليد',1,1440,540,[60,400],[1290,366],[...base(1440),I(400,30),I(700,30),H(560,416),H(980,416)]),
L('جاذبية مقلوبة',1,1440,540,[60,400],[1290,366],[S(-40,FLOOR,420,90),S(380,60,700,40,'ice'),S(1080,FLOOR,400,90),G(380,0,700,540),H(560,100),H(820,100)]),
L('بوابات',1,1600,540,[60,400],[1450,366],[...base(1600),S(520,250,40,220),P(380,386,'a'),P(760,386,'a'),H(1050,416),P(1180,386,'b'),P(1360,386,'b')]),
L('كرة تلج',1,1600,540,[60,400],[1450,366],[...base(1600),H(900,390,80,80,'snowball',{vx:-150}),H(1250,390,80,80,'snowball',{vx:-190})]),
L('منشار جليد',1,1440,540,[60,400],[1290,366],[...base(1440),H(560,390,84,84,'saw',{axis:'x',amp:150,sp:1.6}),H(980,390,84,84,'saw',{axis:'y',amp:70,sp:2})]),
L('طويل لفوق',1,960,1080,[80,940],[800,120],[S(-40,1010,1040,90),S(120,880,220,32,'ice'),S(430,760,220,32,'melt'),S(140,640,220,32,'crack'),S(470,520,220,32,'ice'),S(150,400,220,32),S(500,290,220,32,'melt'),S(720,224,280,32),I(560,60)]),
L('حجمين',1,1920,540,[60,400],[1770,366],[...base(1920),B(280,400,'shrink'),S(520,340,40,130),B(760,400,'grow'),S(1040,FLOOR,420,90,'crack'),H(1300,416),B(1520,400,'shrink'),S(1660,340,40,130)]),
L('باب مزيف',1,1440,540,[60,400],[1290,366],[...base(1440),F(560,366,0),F(900,366,260),H(760,416)]),
L('ريح الكهف',1,1920,540,[60,400],[1770,366],[S(-40,FLOOR,420,90),S(430,430,260,34,'ice'),S(760,370,260,34,'ice'),S(1090,430,260,34,'ice'),S(1400,FLOOR,560,90),WN(380,0,1040,540,420)]),
L('مطاردة الكهف',1,2880,540,[80,400],[2720,366],[...base(2880),I(800,30),I(1500,30),H(1100,416),H(2000,416),S(600,380,200,30,'melt'),S(1700,380,200,30,'crack')],{chaser:255}),
L('قمة العاصفة',2,1600,540,[60,400],[1450,366],[...base(1600),WN(0,0,1600,540,-380),H(650,416),H(1050,416)]),
L('عكس الريح',2,1920,540,[60,400],[1770,366],[S(-40,FLOOR,500,90),S(500,420,300,34,'glass'),S(880,350,300,34,'ice'),S(1260,420,300,34,'glass'),S(1600,FLOOR,360,90),WN(450,0,1150,540,520)]),
L('عملاق وصغير',2,1920,540,[60,400],[1770,366],[...base(1920),B(260,400,'grow'),S(560,FLOOR,500,90,'crack'),B(1160,400,'shrink'),S(1400,335,40,135),H(1580,416)]),
L('سقف بينزل',2,1440,540,[60,400],[1290,366],[...base(1440),I(420,20),I(650,20),I(880,20),I(1100,20),H(760,416)]),
L('بوابة غلط',2,1920,540,[60,400],[1770,366],[...base(1920),P(420,386,'a'),P(700,386,'a'),H(820,416),P(1050,386,'b'),P(1500,386,'b'),H(1250,416)]),
L('ذوبان سريع',2,1920,540,[60,400],[1770,366],[S(-40,FLOOR,300,90),S(300,430,160,32,'melt'),S(520,370,160,32,'melt'),S(740,430,160,32,'melt'),S(960,370,160,32,'melt'),S(1180,430,160,32,'melt'),S(1400,FLOOR,560,90)]),
L('جاذبية وريح',2,1920,540,[60,400],[1770,366],[S(-40,FLOOR,420,90),S(380,60,900,40,'glass'),S(1280,FLOOR,680,90),G(380,0,900,540),WN(380,0,900,540,300),H(700,100),H(1000,100)]),
L('بابين كدابين',2,1920,540,[60,400],[1770,366],[...base(1920),F(520,366,420),F(1100,366,0),H(860,416),I(1400,30)]),
L('الانهيار الكبير',2,2880,540,[80,400],[2720,366],[...base(2880),H(650,416),H(1250,416),H(1900,416),S(900,380,190,30,'glass'),S(1550,380,190,30,'melt'),I(2200,30)],{chaser:275}),
L('النهاية المتجمدة',2,2400,1080,[80,940],[2240,366],[S(-40,1010,700,90),S(220,880,220,32,'ice'),S(520,760,220,32,'melt'),S(820,640,220,32,'crack'),S(1120,540,260,34,'glass'),S(1450,FLOOR,990,90),B(1600,400,'shrink'),S(1820,340,40,130),F(1980,366,180),H(2150,416)],{chaser:0}),
];
const WORLD_BG=['bg-lake','bg-cave','bg-peak'];
let state='menu',levelIdx=0,items=[],player=null,cam={x:0,y:0},deaths=+localStorage.getItem('frozen_deaths')||0,done=JSON.parse(localStorage.getItem('frozen_done')||'[]'),keys={},dead=0,win=0,time=0,chaser=null,toastT=0;
function toast(t){$('toast').textContent=t;$('toast').classList.remove('hidden');toastT=2;}
function startLevel(i){levelIdx=i;const lv=LEVELS[i];items=JSON.parse(JSON.stringify(lv.items));player={x:lv.spawn[0],y:lv.spawn[1],w:26,h:32,vx:0,vy:0,face:1,ground:false,coyote:0,buffer:0,scale:1,grav:1,surface:'snow'};dead=0;win=0;time=0;chaser=lv.chaser?{x:-260,speed:lv.chaser}:null;state='play';$('menu').style.display='none';$('hud').classList.remove('hidden');updateHud();toast('المرحلة '+(i+1)+' — '+lv.name);}
function updateHud(){$('lvl').textContent=(levelIdx+1)+'/30 • '+LEVELS[levelIdx].name;$('deaths').textContent='💀 '+deaths;}
function toMenu(){state='menu';$('menu').style.display='flex';$('hud').classList.add('hidden');buildLevels();}
function buildLevels(){$('levels').innerHTML=LEVELS.map((l,i)=>`<button class="${done.includes(i)?'done':''}" data-i="${i}">${i+1}</button>`).join('');document.querySelectorAll('#levels button').forEach(b=>b.onclick=()=>startLevel(+b.dataset.i));}
$('play').onclick=()=>startLevel(Math.min(done.length,29));$('restart').onclick=()=>startLevel(levelIdx);$('home').onclick=toMenu;buildLevels();
addEventListener('keydown',e=>{keys[e.code]=true;if(['ArrowLeft','ArrowRight','ArrowUp','Space'].includes(e.code))e.preventDefault();if(e.code==='KeyR'&&state==='play')startLevel(levelIdx);if(e.code==='Escape')toMenu();if(dead&&performance.now()-dead>450)startLevel(levelIdx);});
addEventListener('keyup',e=>keys[e.code]=false);
document.querySelectorAll('#touch button').forEach(b=>{const k=b.dataset.k;const on=e=>{e.preventDefault();keys[k]=true;if(dead&&performance.now()-dead>450)startLevel(levelIdx);};b.addEventListener('touchstart',on,{passive:false});b.addEventListener('touchend',()=>keys[k]=false);b.addEventListener('mousedown',on);b.addEventListener('mouseup',()=>keys[k]=false);});
cv.addEventListener('pointerdown',()=>{if(dead&&performance.now()-dead>450)startLevel(levelIdx);});
function die(){if(dead||win)return;dead=performance.now();deaths++;localStorage.setItem('frozen_deaths',deaths);updateHud();toast('مت! دوس في أي حتة عشان ترجع');}
function setScale(s){const oldH=player.h;player.scale=s;player.w=26*s;player.h=32*s;player.y-=player.h-oldH;toast(s<1?'صغرت! تعدي من الضيق':s>1?'كبرت! تكسر الجليد الرقيق':'رجعت لحجمك');}
function solids(){return items.filter(i=>i.k==='S'&&!i.gone);}
function step(dt){if(state!=='play')return;time+=dt;if(toastT>0&&(toastT-=dt)<=0)$('toast').classList.add('hidden');
 const lv=LEVELS[levelIdx];if(dead||win){if(win&&(time-win)>1.2){if(levelIdx<29)startLevel(levelIdx+1);else{toast('خلصت المود التلجي كله! ❄');toMenu();}}return;}
 const left=keys.ArrowLeft||keys.KeyA||keys.left,right=keys.ArrowRight||keys.KeyD||keys.right,jump=keys.ArrowUp||keys.KeyW||keys.Space||keys.jump;
 // gravity / wind zones
 let grav=1,wind=0;for(const z of items){if((z.k==='G'||z.k==='W')&&overlap(player,z)){if(z.k==='G')grav=-1;else wind=z.f;}}
 if(grav!==player.grav){player.grav=grav;player.vy=0;}
 const surf=player.surface,maxSp=player.scale<1?250:player.scale>1?300:285;
 const accel=player.ground?(surf==='glass'?500:surf==='ice'?950:5200):3400;
 const friction=player.ground?(surf==='glass'?90:surf==='ice'?260:6500):0;
 if(left){player.vx-=accel*dt;player.face=-1;}if(right){player.vx+=accel*dt;player.face=1;}
 if(!left&&!right&&player.ground){const s=Math.sign(player.vx);player.vx-=s*Math.min(Math.abs(player.vx),friction*dt);}
 player.vx=clamp(player.vx,-maxSp,maxSp)+wind*dt;player.vx=clamp(player.vx,-maxSp-300,maxSp+300);
 if(jump&&!player.jumpHeld)player.buffer=.12;else player.buffer=Math.max(0,player.buffer-dt);player.jumpHeld=jump;
 player.coyote=player.ground?.1:Math.max(0,player.coyote-dt);
 if(player.buffer>0&&player.coyote>0){player.vy=-800*player.grav*(player.scale<1?.82:player.scale>1?1.08:1);player.buffer=0;player.coyote=0;player.ground=false;}
 if(!jump&&Math.sign(player.vy)===-player.grav&&Math.abs(player.vy)>300)player.vy*=.86;
 player.vy+=2150*player.grav*dt;player.vy=clamp(player.vy,-1100,1100);
 // X move
 player.x+=player.vx*dt;for(const s of solids())if(overlap(player,s)){if(player.vx>0)player.x=s.x-player.w;else if(player.vx<0)player.x=s.x+s.w;player.vx=0;}
 // Y move
 const wasGround=player.ground;player.ground=false;player.surface='snow';player.y+=player.vy*dt;
 for(const s of solids().sort((a,b)=>(a.t==='snow')-(b.t==='snow')))if(overlap(player,s)){
   if(player.grav>0&&player.vy>=0&&player.y+player.h-s.y<28){player.y=s.y-player.h;player.vy=0;player.ground=true;if(s.t!=='snow'||player.surface==='snow')player.surface=s.t;standOn(s,dt);}
   else if(player.grav<0&&player.vy<=0&&s.y+s.h-player.y<28){player.y=s.y+s.h;player.vy=0;player.ground=true;if(s.t!=='snow'||player.surface==='snow')player.surface=s.t;standOn(s,dt);}
   else if(player.vy>0){player.y=s.y-player.h;player.vy=0;}else if(player.vy<0){player.y=s.y+s.h;player.vy=0;}
 }
 if(player.y>lv.h+80||player.y<-160)die();
 // chaser
 if(chaser){chaser.x+=chaser.speed*dt*(time>0.6?1:0);if(player.x<chaser.x+150)die();}
 // items update + interact
 for(const it of items){
  if(it.k==='H'){if(it.t==='snowball'){it.x+=it.vx*dt;it.rot=(it.rot||0)+it.vx*dt/40;if(it.x<0||it.x>lv.w)it.vx*=-1;}
    if(it.axis){it.ox=it.ox??it.x;it.oy=it.oy??it.y;const o=Math.sin(time*it.sp)*it.amp;if(it.axis==='x')it.x=it.ox+o;else it.y=it.oy+o;}
    const hb={x:it.x+8,y:it.y+10,w:it.w-16,h:it.h-10};if(overlap(player,hb))die();}
  if(it.k==='I'){if(it.state===0&&Math.abs(player.x-it.x)<90&&player.y>it.y){it.state=1;it.t=.45;}
    else if(it.state===1){it.t-=dt;it.x+=Math.sin(time*60)*1.2;if(it.t<=0)it.state=2;}
    else if(it.state===2){it.vy+=1800*dt;it.y+=it.vy*dt;if(overlap(player,{x:it.x+10,y:it.y+20,w:24,h:60}))die();if(it.y>lv.h)it.state=3;}}
  if(it.k==='B'&&!it.used&&overlap(player,it)){it.used=1;setScale(it.t==='grow'?1.55:.6);}
  if(it.k==='C'&&overlap(player,it)){it.gone=1;die();} // trap coin
  if(it.k==='P'&&overlap(player,it)&&!player.portalCd){const other=items.find(o=>o.k==='P'&&o.id===it.id&&o!==it);if(other){player.x=other.x+2;player.y=other.y+other.h-player.h;player.portalCd=.8;}}
  if(it.k==='F'){if(it.run&&Math.abs(player.x-it.x)<190&&it.x<it.ox+it.run)it.x+=330*dt;if(overlap(player,it))die();}
 }
 player.portalCd=Math.max(0,(player.portalCd||0)-dt);
 const door={x:lv.door[0],y:lv.door[1],w:76,h:104};
 if(overlap(player,door)&&!win){win=time;if(!done.includes(levelIdx)){done.push(levelIdx);localStorage.setItem('frozen_done',JSON.stringify(done));}toast('عديتها! ❄');}
 cam.x=clamp(player.x+player.w/2-W/2,0,Math.max(0,lv.w-W));cam.y=clamp(player.y+player.h/2-VH/2,0,Math.max(0,lv.h-VH));
}
function standOn(s,dt){
 if(s.t==='crack'){s.timer=(s.timer||0)+dt*(player.scale>1?2.2:player.scale<1?.45:1);if(s.timer>.75)s.gone=1;}
 if(s.t==='melt'){s.timer=(s.timer||0)+dt;if(s.timer>1.15)s.gone=1;}
}
function img(n,x,y,w,h,flip){const i=ASSETS[n];if(!i||!i.complete||!i.naturalWidth)return false;ctx.save();if(flip){ctx.translate(x+w,y);ctx.scale(-1,1);ctx.drawImage(i,0,0,w,h);}else ctx.drawImage(i,x,y,w,h);ctx.restore();return true;}
function draw(){ctx.setTransform(renderScale,0,0,renderScale,0,0);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';const lv=state==='play'?LEVELS[levelIdx]:null;const bg=state==='menu'?'bg-menu':WORLD_BG[lv.world];
 const bi=ASSETS[bg];if(bi&&bi.complete&&bi.naturalWidth){const px=state==='play'?-cam.x*.18:0;ctx.drawImage(bi,px-60,0,W+120,VH);}else{ctx.fillStyle='#0a2238';ctx.fillRect(0,0,W,VH);}
 ctx.fillStyle='rgba(3,16,30,.16)';ctx.fillRect(0,0,W,VH);
 // snow particles
 ctx.fillStyle='rgba(255,255,255,.75)';for(let i=0;i<70;i++){const x=(i*137+performance.now()*.03*(1+i%3))%W,y=(i*89+performance.now()*.05*(1+i%4))%VH;ctx.fillRect(x,y,2.4,2.4);}
 if(state!=='play')return;
 ctx.save();ctx.translate(-cam.x,-cam.y);
 for(const it of items){
  if(it.k==='G'){ctx.fillStyle='rgba(120,200,255,.10)';ctx.fillRect(it.x,it.y,it.w,it.h);}
  if(it.k==='W'){ctx.strokeStyle='rgba(200,240,255,.35)';ctx.lineWidth=3;for(let i=0;i<5;i++){const y=it.y+70+i*95,x=it.x+((performance.now()*.35*(it.f>0?1:-1)+i*260)%Math.max(1,it.w));ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(it.f>0?70:-70),y);ctx.stroke();}}
 }
 for(const it of items){
  if(it.k==='S'&&!it.gone){const n=it.t==='snow'?'plat-snow':it.t==='crack'?'plat-crack':it.t==='melt'?'plat-melt':'plat-ice';
    const shrink=it.t==='melt'&&it.timer?it.timer/1.15*.35:0;
    ctx.fillStyle='rgba(0,10,25,.35)';ctx.fillRect(it.x+4,it.y+it.h-4,it.w,10);
    const th=(it.h>50?92:64)*(1-shrink);for(let x=it.x-6;x<it.x+it.w;x+=178)img(n,x,it.y-8,190,th);
    if(it.t==='crack'&&it.timer){ctx.strokeStyle='#123';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(it.x+20,it.y+4);ctx.lineTo(it.x+it.w/2,it.y+22);ctx.lineTo(it.x+it.w-30,it.y+6);ctx.stroke();}}
  if(it.k==='H'){if(it.t==='spikes')img('spikes',it.x-4,it.y-24,it.w+8,it.h+30);
    if(it.t==='saw'){ctx.save();ctx.translate(it.x+it.w/2,it.y+it.h/2);ctx.rotate(performance.now()*.012);img('saw',-it.w/2,-it.h/2,it.w,it.h);ctx.restore();}
    if(it.t==='snowball'){ctx.save();ctx.translate(it.x+it.w/2,it.y+it.h/2);ctx.rotate(it.rot||0);img('snowball',-it.w/2,-it.h/2,it.w,it.h);ctx.restore();}}
  if(it.k==='I'&&it.state<3)img('icicle',it.x,it.y,it.w,it.h);
  if(it.k==='B')img(it.t==='grow'?'btn-grow':'btn-shrink',it.x,it.y,it.w,it.h);
  if(it.k==='P'){ctx.save();ctx.translate(it.x+it.w/2,it.y+it.h/2);ctx.rotate(performance.now()*.003);img('portal',-36,-42,72,84);ctx.restore();}
  if(it.k==='C'&&!it.gone)img('coin',it.x,it.y+Math.sin(performance.now()*.005)*5,it.w,it.h);
  if(it.k==='F')img('door-frozen',it.x,it.y,it.w,it.h);
 }
 ctx.save();ctx.shadowColor='rgba(255,40,60,.8)';ctx.shadowBlur=26;img('door',lv.door[0]-8,lv.door[1]-10,92,116);ctx.restore();
 if(chaser)img('avalanche',chaser.x-260,lv.h-330,430,330);
 if(player&&!dead){const s=player.scale,vh=66*s,vw=vh*.72;const bob=player.ground&&Math.abs(player.vx)>30?Math.sin(performance.now()*.02)*2:0;
  ctx.fillStyle='rgba(0,0,0,.3)';ctx.beginPath();ctx.ellipse(player.x+player.w/2,player.y+player.h+4,20*s,5,0,0,7);ctx.fill();
  img('char',player.x+player.w/2-vw/2,player.y+player.h-vh+bob,vw,vh,player.face<0);}
 if(dead)img('char-frozen',player.x-14,player.y-42,54,74);
 ctx.restore();
 if(win){ctx.fillStyle='rgba(190,235,255,.35)';ctx.fillRect(0,0,W,VH);}
}
let last=performance.now();
function loop(now){const dt=Math.min(.033,(now-last)/1000);last=now;step(dt);draw();fitCanvas();requestAnimationFrame(loop);}
requestAnimationFrame(loop);
// test hooks
window.__FROZEN__={LEVELS,startLevel,step:()=>step(1/60),get player(){return player},get state(){return state},get cam(){return cam},get dead(){return dead},keys};
