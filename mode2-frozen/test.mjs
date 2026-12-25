// Simulation tests for Mode 2 Frozen (Mode-1 engine). Run: node test.mjs
import { readFileSync } from "fs";
import vm from "vm";
const grad = { addColorStop() {} };
const ctxStub = new Proxy({}, { get(t, k) {
  if (k === "createLinearGradient" || k === "createRadialGradient") return () => grad;
  if (k === "measureText") return () => ({ width: 10 });
  return () => {};
}, set() { return true; } });
const el = () => new Proxy({
  style: new Proxy({}, { get: (o,k) => k in o ? o[k] : () => {}, set: (o,k,v) => (o[k]=v, true) }), dataset: {}, classList: { add(){}, remove(){}, toggle(){}, contains(){ return true; } },
  textContent: "", innerHTML: "", width: 960, height: 540,
  addEventListener(){}, querySelector(){ return el(); }, querySelectorAll(){ return []; },
  closest(){ return null; }, setAttribute(){}, getContext(){ return ctxStub; },
}, { get(t, k) { return k in t ? t[k] : () => {}; }, set(t, k, v) { t[k] = v; return true; } });
const store = {};
const sandbox = {
  console, performance, Math, JSON, Intl, setInterval: () => 0, clearInterval(){}, setTimeout: () => 0, clearTimeout(){},
  requestAnimationFrame: () => 0,
  localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => store[k] = String(v), removeItem: k => delete store[k] },
  AudioContext: class { constructor(){ this.currentTime = 0; this.sampleRate = 44100; this.state = "running"; this.destination = {}; }
    createGain(){ return { gain: { value:0, setTargetAtTime(){}, setValueAtTime(){}, exponentialRampToValueAtTime(){}, linearRampToValueAtTime(){}, cancelScheduledValues(){} }, connect(x){ return x || this; } }; }
    createDynamicsCompressor(){ return { threshold:{}, knee:{}, ratio:{}, attack:{}, release:{}, connect(x){ return x; } }; }
    createOscillator(){ return { type:"", frequency:{ value:0, setValueAtTime(){}, exponentialRampToValueAtTime(){} }, detune:{}, connect(x){ return x; }, start(){}, stop(){} }; }
    createBiquadFilter(){ return { type:"", Q:{}, frequency:{ value:0, setValueAtTime(){}, exponentialRampToValueAtTime(){} }, connect(x){ return x; } }; }
    createBuffer(c, len){ return { getChannelData: () => new Float32Array(len) }; }
    createBufferSource(){ return { buffer:null, connect(x){ return x; }, start(){} }; }
    resume(){} suspend(){} },
  navigator: { languages: ["ar"], language: "ar" },
  matchMedia: () => ({ matches: false, addEventListener(){} }),
  addEventListener(){}, innerWidth: 1280, innerHeight: 720, devicePixelRatio: 2,
  Image: class { constructor(){ this.complete = true; this.naturalWidth = 100; this.naturalHeight = 100; } addEventListener(){} },
  document: { getElementById: () => el(), querySelector: () => el(), querySelectorAll: () => [],
    documentElement: el(), body: el(), hidden: false, addEventListener(){}, createElement: () => el() },
};
sandbox.window = sandbox; sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(readFileSync(new URL("./game.js", import.meta.url), "utf8")
  + "\n;globalThis.__T = { Game, LEVELS, keys };", sandbox);
const { Game, LEVELS, keys } = sandbox.__T;
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n); };
const step = n => { for (let i = 0; i < n; i++) Game.update(1/60); };
const load = i => { Game.loadLevel(i); Game.state = "play"; for (const k in keys) keys[k] = false; };
ok("30 levels", LEVELS.length === 30);
ok("all levels build", LEVELS.every(l => { const b = l.build(); return b.door && b.spawn && b.solids.length; }));
ok("wide levels", LEVELS.some(l => (l.build().w || 960) >= 1920));
ok("tall levels", LEVELS.some(l => (l.build().h || 540) >= 1080));
load(6); step(30); keys.ArrowRight = true; step(60);
const xRun = Game.player.x; ok("player moves right", xRun > 200);
keys.ArrowRight = false; const vx0 = Game.player.vx; step(20);
ok("slides on ice after release", Game.player.x > xRun + 8 && vx0 > 100);
load(1); Game.player.x = 380; Game.player.y = 440; step(90);
ok("cracking ice drops/kills", Game.state === "dead" || Game.player.y > 470);
load(15); Game.player.x = 540; Game.player.y = 440; step(240);
ok("icicle kills", Game.state === "dead");
load(5); Game.player.x = 430; Game.player.y = 448; keys.ArrowRight = true; step(120);
ok("normal blocked by low gate", Game.player.x < 520);
load(5); Game.setPlayerScale(0.6); Game.player.x = 430; Game.player.y = 460; keys.ArrowRight = true; step(120);
ok("small passes gate", Game.player.x > 520);
load(11); Game.setPlayerScale(1.6); Game.player.x = 520; Game.player.y = 420; step(60);
ok("big breaks ice", Game.player.y > 470 || Game.state === "dead");
load(12); Game.player.x = 360; Game.player.y = 440; step(90);
ok("gravity flips to ceiling", Game.gravDir === -1 && Game.player.y < 80);
load(14); Game.player.x = 400; Game.player.y = 440; step(360);
ok("avalanche catches idle", Game.state === "dead");
load(8); Game.player.x = 1500; Game.player.y = 440; step(90);
ok("camera scrolled wide", Game.camX > 400);
load(4); const melt = Game.level.traps.find(t => t.constructor.name === "MeltPlatform");
Game.player.x = melt.rect.x + 40; Game.player.y = melt.rect.y - 40; step(150);
ok("melt platform gone", melt.gone === true);
load(20); Game.player.x = 600; Game.player.y = 440; step(120); const wx = Game.player.x; step(120);
ok("wind pushes back", Game.player.x < wx - 10);
load(6); Game.player.x = 975; Game.player.y = 440; step(60);
ok("fake door kills", Game.state === "dead");
load(13); Game.player.x = 305; Game.player.y = 440; step(30);
ok("portal teleports", Game.player.x > 700);
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
