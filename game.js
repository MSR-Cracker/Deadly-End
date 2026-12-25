/* ============================================================
   DEADLY END — النهاية المميتة
   Based on FableDevil by Leonxlnx (MIT License).
   Canvas platformer. Every trap is perfectly planned.
   ============================================================ */
"use strict";

const W = 960, H = 540;
const cv = document.getElementById("game");
const ctx = cv.getContext("2d");

// ---------------------------------------------------------------- helpers
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const aabb = (a, b) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const R = (x, y, w, h) => ({ x, y, w, h });
const FONT = "'Outfit', 'Segoe UI', Tahoma, system-ui, sans-serif";

// ---------------------------------------------------------------- theme
const PALETTES = {
  dark: {
    paper: "#0a0a0c", paper2: "#16161a", ink: "#f4f4f5",
    grid: "rgba(244,244,245,0.05)", vignette: "rgba(0,0,0,0.45)",
    danger: "#e10600", accent: "#e10600", door: "#e10600",
    blood: "#e10600", bloodDark: "#8f0400", dust: "#52525b",
    metal: "#26262c", crack: "rgba(0,0,0,0.55)", wipe: "#000000",
    shadow: "rgba(0,0,0,0.4)", muted: "rgba(244,244,245,0.75)",
  },
};

// ---- character sprites (real artwork, code drawing is fallback) ----
const SPRITES = {};
for (const n of ["idle","run1","run2","run3","run4","jump","fall","ghost","door","door1","door2","door3","door4","spring","spikes","plat-ice","plat-snow","plat-crack","plat-melt","plat-float","plat-moving","trap-saw","trap-button","trap-button-pressed","plat-wall","crumble1","crumble2","crumble3","crumble4","fallblock1","fallblock2","fallblock3","trap-side-spikes","trap-invert","portal1","portal2","portal3","portal4","pose-victory","plat-stone","plat-lava","plat-conveyor","plat-ghost","trap-pendulum","trap-crusher","trap-laser","trap-turret","trap-gate","trap-laser-receiver","trap-saw-rail","trap-pendulum-mount","trap-crusher-piston","trap-gate-top","trap-gate-bottom","fireball1","fireball2","fireball3","fireball4","icicle","btn-grow","btn-shrink","coin","snowball","snowflake","fire","door-frozen"]) {
  const img = new Image();
  img.src = "assets/" + n + ".webp";
  SPRITES[n] = img;
}
function spriteReady(img) { return img && img.complete && img.naturalWidth > 0; }
// per-world in-game level backgrounds (user artwork)
const LEVEL_BGS1 = [1, 2, 3, 4, 5].map((n) => { const img = new Image(); img.src = "assets/level-bg-" + n + ".webp"; return img; });
const LEVEL_BGS2 = ["bg-lake", "bg-cave", "bg-peak"].map((n) => { const img = new Image(); img.src = "assets/" + n + ".webp"; return img; });
let LEVEL_BGS = LEVEL_BGS1;
function drawSpikesSprite(x, baseY, w, fullH, revealH, dir) {
  const img = SPRITES.spikes;
  if (!spriteReady(img)) return false;
  // The sprite is a wide row of ~13 spikes. Tile it at a natural spike
  // scale (segment height ~82% of trap height, aspect preserved) so the
  // tips land just above the kill box and segments repeat cleanly instead
  // of one cropped, pasted-looking slab.
  const segH = Math.max(32, fullH * 0.82);
  const segW = segH * img.naturalWidth / img.naturalHeight;
  // sink the base bar a few px into the platform so it sits IN the ground
  const sink = 5;
  const topY = baseY + sink - segH;
  ctx.save();
  ctx.beginPath();
  if (dir === "up") ctx.rect(x - 2, baseY - revealH, w + 4, revealH + sink + 2);
  else ctx.rect(x - 2, baseY - sink - 2, w + 4, revealH + sink + 2);
  ctx.clip();
  if (dir !== "up") { ctx.translate(0, baseY * 2); ctx.scale(1, -1); }
  // soft ground shadow under the base bar, grounds the sprite on the platform
  if (revealH > 20) { ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.ellipse(x + w / 2, baseY + sink - 2, w / 2 + 4, 5, 0, 0, Math.PI * 2);
    ctx.fill(); }
  // dark silhouette pass offset down: subtle outline/glow so edges blend
  // into the scene instead of looking pasted on
  ctx.globalAlpha = 0.55;
  ctx.filter = "brightness(0)";
  for (let sx = x; sx < x + w - 1; sx += segW) {
    ctx.drawImage(img, sx, topY + 2, segW, segH);
  }
  ctx.filter = "none";
  ctx.globalAlpha = 1;
  for (let sx = x; sx < x + w - 1; sx += segW) {
    ctx.drawImage(img, sx, topY, segW, segH);
  }
  ctx.restore();
  return true;
}



// ---- platform / trap sprite helpers (fall back to code stone when loading) ----
function drawTiledSprite(img, x, y, w, h, minTileH = 46) {
  if (!spriteReady(img) || w <= 0 || h <= 0) return false;
  // Sprites carry a ~4px transparent border from chroma slicing; tiling the
  // full frame left a visible dark/green seam between tiles. Crop the
  // source inset and overlap tiles by 2px so the floor reads as one body.
  const inset = Math.min(6, img.naturalWidth * 0.03);
  const sw = img.naturalWidth - inset * 2, sh = img.naturalHeight - inset * 2;
  const tileH = Math.max(h, minTileH);
  const tileW = tileH * sw / sh;
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  for (let sx = x - 1; sx < x + w - 1; sx += tileW - 2)
    ctx.drawImage(img, inset, inset, sw, sh, sx, y - 1, tileW + 2, tileH + 2);
  ctx.restore();
  return true;
}
function drawSlabSprite(img, x, y, w, opts = {}) {
  if (!spriteReady(img) || w <= 0) return false;
  const dw = w + (opts.padX ?? 10);
  const dh = dw * img.naturalHeight / img.naturalWidth;
  ctx.save();
  if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
  if (opts.flip) { ctx.translate(x + w / 2, 0); ctx.scale(-1, 1); ctx.translate(-(x + w / 2), 0); }
  const inset = Math.min(6, img.naturalWidth * 0.03);
  ctx.drawImage(img, inset, inset, img.naturalWidth - inset * 2, img.naturalHeight - inset * 2,
    x + w / 2 - dw / 2, y - (opts.topPad ?? 3), dw, dh);
  ctx.restore();
  return true;
}
function drawSolidSprite(x, y, w, h, kind) {
  if (MODE === 1) {
    if (h >= 90 && w <= 90) return drawTiledSprite(SPRITES["plat-wall"], x, y, w, h, 90);
    if (h >= 50) return drawTiledSprite(SPRITES["plat-lava"], x, y, w, h, 90);
    if (h <= 26 && w <= 280) return drawSlabSprite(SPRITES["plat-float"], x, y, w);
    return drawTiledSprite(SPRITES["plat-stone"], x, y, w, h);
  }
  if (kind === "snow") return drawTiledSprite(SPRITES["plat-snow"], x, y, w, h, 70);
  if (kind === "glass") return drawTiledSprite(SPRITES["plat-ice"], x, y, w, h, 70);
  if (h >= 90 && w <= 90) return drawIceWall(x, y, w, h);
  if (h <= 26 && w <= 280) return drawSlabSprite(SPRITES["plat-ice"], x, y, w);
  return drawTiledSprite(SPRITES["plat-ice"], x, y, w, h, 80);
}

// Tall ice wall: tiles VERTICALLY inside the exact collision rect, so the
// visual body always equals the solid body (no floating slice, no invisible
// barrier). Used by thaw gates and tall wall solids in every level.
function drawIceWall(x,y,w,h){
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
  const g=ctx.createLinearGradient(x,y,x+w,y);
  g.addColorStop(0,"#7fc4e8");g.addColorStop(0.45,"#d8f2ff");g.addColorStop(1,"#5fa8d4");
  ctx.fillStyle=g;ctx.fillRect(x,y,w,h);
  const img=SPRITES["plat-wall"]||SPRITES["plat-ice"];
  if(spriteReady(img)){
    const inset=Math.min(6,img.naturalWidth*0.03);
    const sw=img.naturalWidth-inset*2,sh=img.naturalHeight-inset*2;
    const tileW=w+8,tileH=tileW*sh/sw;
    for(let sy=y-tileH*0.5;sy<y+h;sy+=tileH-3)
      ctx.drawImage(img,inset,inset,sw,sh,x-4,sy,tileW,tileH);
  }
  // icy sheen + cracks so it reads as one frozen wall, floor to ceiling
  ctx.fillStyle="rgba(255,255,255,.28)";ctx.fillRect(x+w*0.18,y,Math.max(3,w*0.14),h);
  ctx.strokeStyle="rgba(240,252,255,.75)";ctx.lineWidth=1.6;
  for(let i=0;i<Math.max(2,h/110);i++){const cy=y+30+i*110;
    ctx.beginPath();ctx.moveTo(x+w*0.7,cy);ctx.lineTo(x+w*0.35,cy+34);ctx.lineTo(x+w*0.62,cy+66);ctx.stroke();}
  ctx.restore();
  ctx.strokeStyle="rgba(190,235,255,.95)";ctx.lineWidth=2;ctx.strokeRect(x+1,y+1,w-2,h-2);
  return true;
}
// Natural campfire base: crossed logs + stone ring (no flat orange ellipse).
function drawFireBase(x,y,scale=1){
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
  ctx.fillStyle="rgba(20,14,10,.45)";ctx.beginPath();ctx.ellipse(0,-1,40,7,0,0,Math.PI*2);ctx.fill();
  for(const [ang,col] of [[0.32,"#5a3d24"],[-0.28,"#4a3018"],[0.05,"#6b4a2c"]]){
    ctx.save();ctx.rotate(ang);ctx.fillStyle=col;
    ctx.beginPath();ctx.roundRect(-30,-7,60,9,4);ctx.fill();
    ctx.fillStyle="#8a6844";ctx.beginPath();ctx.ellipse(29,-2.5,4.5,4.5,0,0,Math.PI*2);ctx.fill();
    ctx.restore();}
  for(let i=0;i<9;i++){const a=Math.PI*(i/8);const sx=Math.cos(a)*40,sy=-Math.sin(a)*5+1;
    ctx.fillStyle=i%2?"#66788c":"#54657a";ctx.beginPath();
    ctx.ellipse(sx,sy,9,6.5,a,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="rgba(220,240,255,.35)";ctx.beginPath();ctx.ellipse(sx-2,sy-2,4,2.4,a,0,Math.PI*2);ctx.fill();}
  ctx.restore();
}
const theme = PALETTES.dark; // dark artwork theme only (day/night removed)
// ---- merged modes: 1 = Volcanic Lava (de_*), 2 = Frozen (de2_*) ----
let MODE = 1;
try { MODE = localStorage.getItem("de_mode") === "2" ? 2 : 1; } catch {}
const storePrefix = () => MODE === 2 ? "de2_" : "de_";


// ---------------------------------------------------------------- i18n (8 languages, no libraries)
const LANGS = [
  ["en", "English"], ["ar", "العربية"], ["de", "Deutsch"], ["es", "Español"],
  ["ru", "Русский"], ["id", "Bahasa Indonesia"], ["zh", "中文"], ["tr", "Türkçe"],
];
const I18N = {
  en: { subtitle:"every level is lying to you.", play:"PLAY", map:"MAP", settings:"SETTINGS", back:"BACK", backToMenu:"BACK TO MENU",
    world:"CHAPTER {n}", world1:"FROZEN LAKE", world2:"ICE CAVE", world3:"STORM PEAK", cleared:"{n}/10 cleared", totalDeaths:"total deaths", deathsLabel:"DEATHS", current:"YOU ARE HERE", nextWorld:"NEXT CHAPTER", prevWorld:"PREV CHAPTER", volume:"Volume", muteDesc:"Mute all audio output",
    master:"Master", music:"Music", sfx:"Effects", muteAll:"Mute all", language:"Language",
    resetProgress:"Reset progress", resetSure:"Sure? Tap again", restart:"restart", pause:"PAUSED", resume:"RESUME", reviveHint:"press anywhere to come back to life", rotate:"rotate your phone for a bigger view",
    installApp:"INSTALL APP", installHint:"Install it and the browser bar disappears for good.", installIos:"Tap Share, then Add to Home Screen — no browser bar.", modeBadge:"YOU ESCAPED THE ICE", modeName:"Frozen End", modeLabel:"FROZEN END", endTitle:"YOU ESCAPED THE ICE!", endSub:"Another door is still locked out there...", endLevels:"LEVELS", endDeaths:"DEATHS", endTime:"PLAY TIME", endNextMode:"FROZEN END", endNextSoon:"Another door is still locked...", replayFinal:"REPLAY LEVEL 30", skipHint:"press anywhere to skip", fineNext:"FINE. NEXT.", what:"WHAT?!",
    controlsLayout:"Controls layout", layoutMoveLeft:"Move left · Jump right", layoutJumpLeft:"Jump left · Move right",
    death:["OUCH.","LOL.","SKILL ISSUE.","SO CLOSE.","AGAIN?","PERFECTLY PLANNED.","YOU FELL FOR IT.","THE DEVIL LAUGHS.","CLASSIC.","WHO PUT THAT THERE?","OOPS.","TRY WALKING SLOWER.","THAT ONE'S ON YOU.","HE-HE.","NICE ONE."], },
  ar: { subtitle:"كل مرحلة هتضحك عليك وتوقعك.", play:"العب", map:"الخريطة", settings:"الإعدادات", back:"ارجع", backToMenu:"ارجع للقائمة",
    world:"الفصل {n}", world1:"البحيرة المتجمدة", world2:"كهف الجليد", world3:"قمة العاصفة", cleared:"خلّصت {n} من 10", totalDeaths:"كل مرات الموت", deathsLabel:"مرات الموت", current:"إنت هنا", nextWorld:"الفصل اللي بعده", prevWorld:"الفصل اللي قبله", volume:"الصوت", muteDesc:"اقفل الصوت كله",
    master:"الصوت كله", music:"الموسيقى", sfx:"المؤثرات", muteAll:"كتم الصوت", language:"اللغة",
    resetProgress:"امسح تقدّمي", resetSure:"متأكد؟ دوس تاني", restart:"من الأول", pause:"وقفنا شوية", resume:"كمّل لعب", reviveHint:"دوس في أي حتة عشان ترجع تعيش", rotate:"لف موبايلك عشان تشوف أحسن",
    installApp:"ثبّت اللعبة", installHint:"ثبّتها وشريط المتصفح هيختفي على طول.", installIos:"دوس مشاركة وبعدين إضافة للشاشة الرئيسية — من غير شريط متصفح.", modeBadge:"نجوت من التلج", modeName:"النهاية المتجمدة", modeLabel:"النهاية المتجمدة", endTitle:"نجوت من التلج!", endSub:"لسه في باب تاني مقفول بره...", endLevels:"المراحل", endDeaths:"مرات الموت", endTime:"وقت اللعب", endNextMode:"FROZEN END", endNextSoon:"لسه في باب تاني مقفول...", replayFinal:"عيد المرحلة 30", skipHint:"دوس في أي حتة عشان تعدّي", fineNext:"ماشي... اللي بعده", what:"إيه ده؟!",
    controlsLayout:"اتجاه أزرار التحكم", layoutMoveLeft:"الحركة شمال · النط يمين", layoutJumpLeft:"النط شمال · الحركة يمين",
    death:["آييي.","هههه، وقعت.","دي مش غلطة اللعبة.","كنت قريب أوي.","تاني؟ بجد؟","كل حاجة كانت مترتبة.","أكلت الطُعم.","الشيطان ميت ضحك.","حركة كلاسيكية.","مين حط دي هنا؟","أووبس.","امشِ على مهلك شوية.","دي عليك إنت.","هي هي هي.","حلوة... بس مت."], },
  de: { subtitle:"jedes Level lügt dich an.", play:"SPIELEN", map:"KARTE", settings:"EINSTELLUNGEN", back:"ZURÜCK", backToMenu:"ZUM MENÜ",
    world:"KAPITEL {n}", world1:"DIE GRUBEN", world2:"DIE STACHELN", world3:"DAS ENDE", cleared:"{n}/10 geschafft", totalDeaths:"Tode gesamt", deathsLabel:"TODE", current:"DU BIST HIER", nextWorld:"NÄCHSTES KAPITEL", prevWorld:"VORIGES KAPITEL", volume:"Lautstärke", muteDesc:"Gesamten Ton stummschalten",
    master:"Gesamt", music:"Musik", sfx:"Effekte", muteAll:"Alles stumm", language:"Sprache",
    resetProgress:"Fortschritt löschen", resetSure:"Sicher? Nochmal tippen", restart:"Neustart", pause:"PAUSE", resume:"WEITER", reviveHint:"Tippe irgendwo, um wieder ins Leben zu kommen", rotate:"Drehe dein Handy für mehr Sicht",
    installApp:"APP INSTALLIEREN", installHint:"Installiere sie und die Browserleiste verschwindet für immer.", installIos:"Tippe auf Teilen, dann Zum Home-Bildschirm — ohne Browserleiste.", modeBadge:"GESCHAFFT", modeName:"Vulkanlava", modeLabel:"VULKANLAVA", endTitle:"VULKANLAVA GESCHAFFT!", endSub:"Das war der erste Modus.", endLevels:"LEVEL", endDeaths:"TODE", endTime:"SPIELZEIT", endNextMode:"FROZEN END", endNextSoon:"Kommt bald. Ruh dich aus, solange du kannst.", replayFinal:"LEVEL 30 NOCHMAL", skipHint:"Tippe irgendwo zum Überspringen", fineNext:"GUT. WEITER.", what:"WAS?!",
    controlsLayout:"Steuerung", layoutMoveLeft:"Bewegen links · Springen rechts", layoutJumpLeft:"Springen links · Bewegen rechts",
    death:["AUTSCH.","LOL.","SKILL-PROBLEM.","SO KNAPP.","SCHON WIEDER?","PERFEKT GEPLANT.","REINGEFALLEN.","DER TEUFEL LACHT.","KLASSIKER.","WER WAR DAS?","UPS.","GEH LANGSAMER.","DEINE SCHULD.","HE-HE.","NETT."], },
  es: { subtitle:"cada nivel te está mintiendo.", play:"JUGAR", map:"MAPA", settings:"AJUSTES", back:"ATRÁS", backToMenu:"AL MENÚ",
    world:"CAPÍTULO {n}", world1:"LOS POZOS", world2:"LOS PINCHOS", world3:"EL FIN", cleared:"{n}/10 completados", totalDeaths:"muertes totales", deathsLabel:"MUERTES", current:"ESTÁS AQUÍ", nextWorld:"SIGUIENTE CAPÍTULO", prevWorld:"CAPÍTULO ANTERIOR", volume:"Volumen", muteDesc:"Silenciar todo el audio",
    master:"General", music:"Música", sfx:"Efectos", muteAll:"Silenciar todo", language:"Idioma",
    resetProgress:"Borrar progreso", resetSure:"¿Seguro? Toca otra vez", restart:"REINICIAR", pause:"PAUSA", resume:"SEGUIR", reviveHint:"pulsa en cualquier parte para volver a la vida", rotate:"gira tu teléfono para ver mejor",
    installApp:"INSTALAR APP", installHint:"Instálala y la barra del navegador desaparece para siempre.", installIos:"Toca Compartir y luego Añadir a pantalla de inicio, sin barra.", modeBadge:"COMPLETADO", modeName:"Lava Volcánica", modeLabel:"LAVA VOLCÁNICA", endTitle:"¡LAVA VOLCÁNICA COMPLETADA!", endSub:"...", endLevels:"NIVELES", endDeaths:"MUERTES", endTime:"TIEMPO DE JUEGO", endNextMode:"FROZEN END", endNextSoon:"Muy pronto. Descansa mientras puedas.", replayFinal:"REPETIR NIVEL 30", skipHint:"pulsa en cualquier parte para saltar", fineNext:"BIEN. SIGUIENTE.", what:"¿¡QUÉ?!",
    controlsLayout:"Controles", layoutMoveLeft:"Mover izquierda · Saltar derecha", layoutJumpLeft:"Saltar izquierda · Mover derecha",
    death:["AY.","JAJA.","FALTA DE HABILIDAD.","CASI.","¿OTRA VEZ?","PERFECTAMENTE PLANEADO.","CAÍSTE.","EL DIABLO SE RÍE.","CLÁSICO.","¿QUIÉN PUSO ESO?","UPS.","CAMINA MÁS DESPACIO.","ESA ES TUYA.","JE-JE.","BUENA."], },
  ru: { subtitle:"каждый уровень тебе врёт.", play:"ИГРАТЬ", map:"КАРТА", settings:"НАСТРОЙКИ", back:"НАЗАД", backToMenu:"В МЕНЮ",
    world:"ГЛАВА {n}", world1:"ЯМЫ", world2:"ШИПЫ", world3:"КОНЕЦ", cleared:"пройдено {n}/10", totalDeaths:"всего смертей", deathsLabel:"СМЕРТЕЙ", current:"ТЫ ЗДЕСЬ", nextWorld:"СЛЕДУЮЩАЯ ГЛАВА", prevWorld:"ПРЕДЫДУЩАЯ ГЛАВА", volume:"Громкость", muteDesc:"Выключить весь звук",
    master:"Общая", music:"Музыка", sfx:"Эффекты", muteAll:"Выключить звук", language:"Язык",
    resetProgress:"Сбросить прогресс", resetSure:"Уверен? Нажми ещё раз", restart:"заново", pause:"ПАУЗА", resume:"ПРОДОЛЖИТЬ", reviveHint:"нажми в любом месте, чтобы вернуться к жизни", rotate:"поверни телефон для большего обзора",
    installApp:"УСТАНОВИТЬ", installHint:"Установи игру — и панель браузера исчезнет навсегда.", installIos:"Нажми Поделиться, затем На экран Домой — без панели браузера.", modeBadge:"ПРОЙДЕН", modeName:"Вулканическая лава", modeLabel:"ВУЛКАНИЧЕСКАЯ ЛАВА", endTitle:"ВУЛКАНИЧЕСКАЯ ЛАВА ПРОЙДЕНА!", endSub:"...", endLevels:"УРОВНИ", endDeaths:"СМЕРТЕЙ", endTime:"ВРЕМЯ ИГРЫ", endNextMode:"FROZEN END", endNextSoon:"Скоро. Отдохни, пока можно.", replayFinal:"ЕЩЁ РАЗ УРОВЕНЬ 30", skipHint:"нажми в любом месте, чтобы пропустить", fineNext:"ЛАДНО. ДАЛЬШЕ.", what:"ЧТО?!",
    controlsLayout:"Управление", layoutMoveLeft:"Движение слева · Прыжок справа", layoutJumpLeft:"Прыжок слева · Движение справа",
    death:["АЙ.","ХА.","ПРОБЛЕМА СКИЛЛА.","ТАК БЛИЗКО.","ОПЯТЬ?","ИДЕАЛЬНЫЙ ПЛАН.","ПОПАЛСЯ.","ДЬЯВОЛ СМЕЁТСЯ.","КЛАССИКА.","КТО ЭТО ПОСТАВИЛ?","УПС.","ИДИ МЕДЛЕННЕЕ.","ЭТО ТВОЯ ВИНА.","ХИ-ХИ.","НЕПЛОХО."], },
  id: { subtitle:"setiap level membohongimu.", play:"MAIN", map:"PETA", settings:"PENGATURAN", back:"KEMBALI", backToMenu:"KE MENU",
    world:"BAB {n}", world1:"LUBANG", world2:"DURI", world3:"AKHIR", cleared:"{n}/10 selesai", totalDeaths:"total kematian", deathsLabel:"KEMATIAN", current:"KAMU DI SINI", nextWorld:"BAB BERIKUTNYA", prevWorld:"BAB SEBELUMNYA", volume:"Volume", muteDesc:"Bisukan semua audio",
    master:"Utama", music:"Musik", sfx:"Efek", muteAll:"Bisukan semua", language:"Bahasa",
    resetProgress:"Reset progres", resetSure:"Yakin? Ketuk lagi", restart:"ULANGI", pause:"JEDA", resume:"LANJUT", reviveHint:"tekan di mana saja untuk hidup lagi", rotate:"putar ponselmu untuk tampilan lebih besar",
    installApp:"PASANG APLIKASI", installHint:"Pasang dan bilah browser hilang selamanya.", installIos:"Ketuk Bagikan, lalu Tambah ke Layar Utama — tanpa bilah browser.", modeBadge:"SELESAI", modeName:"Lava Vulkanik", modeLabel:"LAVA VULKANIK", endTitle:"LAVA VULKANIK SELESAI!", endSub:"...", endLevels:"LEVEL", endDeaths:"KEMATIAN", endTime:"WAKTU MAIN", endNextMode:"FROZEN END", endNextSoon:"Segera hadir. Istirahatlah selagi bisa.", replayFinal:"ULANGI LEVEL 30", skipHint:"tekan di mana saja untuk melewati", fineNext:"BAIK. LANJUT.", what:"APA?!",
    controlsLayout:"Tata letak kontrol", layoutMoveLeft:"Gerak kiri · Lompat kanan", layoutJumpLeft:"Lompat kiri · Gerak kanan",
    death:["ADUH.","WKWK.","MASALAH SKILL.","NYARIS.","LAGI?","TERENCANA SEMPURNA.","KENA JEBAKAN.","IBLIS TERTAWA.","KLASIK.","SIAPA TARUH ITU?","UPS.","JALAN LEBIH PELAN.","ITU SALAHMU.","HE-HE.","BAGUS."], },
  zh: { subtitle:"每一关都在骗你。", play:"开始", map:"地图", settings:"设置", back:"返回", backToMenu:"返回菜单",
    world:"第 {n} 章", world1:"陷阱坑", world2:"尖刺", world3:"终点", cleared:"已完成 {n}/10", totalDeaths:"总死亡次数", deathsLabel:"死亡", current:"你在这里", nextWorld:"下一章", prevWorld:"上一章", volume:"音量", muteDesc:"静音所有音频",
    master:"主音量", music:"音乐", sfx:"音效", muteAll:"全部静音", language:"语言",
    resetProgress:"重置进度", resetSure:"确定？再点一次", restart:"重开", pause:"暂停", resume:"继续", reviveHint:"点击任意位置复活", rotate:"旋转手机以获得更大画面",
    installApp:"安装应用", installHint:"安装后浏览器地址栏将永久消失。", installIos:"点击分享，然后添加到主屏幕——没有地址栏。", modeBadge:"已完成", modeName:"火山熔岩", modeLabel:"火山熔岩", endTitle:"火山熔岩完成！", endSub:"...", endLevels:"关卡", endDeaths:"死亡次数", endTime:"游戏时间", endNextMode:"FROZEN END", endNextSoon:"即将推出。趁现在好好休息。", replayFinal:"重玩第 30 关", skipHint:"点击任意位置跳过", fineNext:"好吧。下一关。", what:"什么？！",
    controlsLayout:"控制布局", layoutMoveLeft:"移动在左 · 跳跃在右", layoutJumpLeft:"跳跃在左 · 移动在右",
    death:["哎哟。","哈哈。","技术问题。","差一点。","又来？","计划完美。","上当了。","恶魔在笑。","经典。","谁放的？","哎呀。","走慢点。","这怪你。","嘿嘿。","不错。"], },
  tr: { subtitle:"her bölüm sana yalan söylüyor.", play:"OYNA", map:"HARİTA", settings:"AYARLAR", back:"GERİ", backToMenu:"MENÜYE DÖN",
    world:"BÖLÜM {n}", world1:"ÇUKURLAR", world2:"DİKENLER", world3:"SON", cleared:"{n}/10 tamamlandı", totalDeaths:"toplam ölüm", deathsLabel:"ÖLÜM", current:"BURADASIN", nextWorld:"SONRAKİ BÖLÜM", prevWorld:"ÖNCEKİ BÖLÜM", volume:"Ses", muteDesc:"Tüm sesi kapat",
    master:"Ana Ses", music:"Müzik", sfx:"Efektler", muteAll:"Hepsini sessize al", language:"Dil",
    resetProgress:"İlerlemeyi sıfırla", resetSure:"Emin misin? Tekrar dokun", restart:"yeniden", pause:"DURAKLATILDI", resume:"DEVAM", reviveHint:"hayata dönmek için herhangi bir yere bas", rotate:"daha büyük görünüm için telefonunu çevir",
    installApp:"UYGULAMAYI KUR", installHint:"Kur ve tarayıcı çubuğu sonsuza dek kaybolsun.", installIos:"Paylaş, sonra Ana Ekrana Ekle — tarayıcı çubuğu olmadan.", modeBadge:"TAMAMLANDI", modeName:"Volkanik Lav", modeLabel:"VOLKANİK LAV", endTitle:"VOLKANİK LAV TAMAMLANDI!", endSub:"...", endLevels:"BÖLÜMLER", endDeaths:"ÖLÜM", endTime:"OYUN SÜRESİ", endNextMode:"FROZEN END", endNextSoon:"Çok yakında. Fırsatın varken dinlen.", replayFinal:"30. BÖLÜMÜ TEKRARLA", skipHint:"geçmek için herhangi bir yere bas", fineNext:"PEKİ. SIRADAKİ.", what:"NE?!",
    controlsLayout:"Kontrol düzeni", layoutMoveLeft:"Hareket solda · Zıplama sağda", layoutJumpLeft:"Zıplama solda · Hareket sağda",
    death:["AH.","HAHA.","BECERİ SORUNU.","ÇOK YAKINDI.","YİNE Mİ?","MÜKEMMEL PLAN.","TUZAĞA DÜŞTÜN.","ŞEYTAN GÜLÜYOR.","KLASİK.","BUNU KİM KOYDU?","UPS.","DAHA YAVAŞ YÜRÜ.","BU SENİN HATAN.","HE-HE.","GÜZELDİ."], },
};
let curLang = "en";
const MODE_TEXT = {
 1:{en:{world1:"THE PITS",world2:"THE SPIKES",world3:"THE END",modeBadge:"YOU ESCAPED THE VOLCANO",modeName:"Volcanic Lava",modeLabel:"VOLCANIC LAVA",endTitle:"YOU ESCAPED THE VOLCANO!",endSub:"The giant door opened... and the ice is waiting beyond it.",endNextSoon:"The door is open. Enter if your heart is brave.",mode1Name:"VOLCANIC LAVA",mode2Name:"FROZEN END",modeLocked:"Locked... escape the volcano first"},
    ar:{world1:"الحُفر",world2:"الشوك",world3:"النهاية",modeBadge:"نجوت من البركان",modeName:"الحمم البركانية",modeLabel:"الحمم البركانية",endTitle:"نجوت من البركان!",endSub:"الباب العملاق اتفتح... ووراه التلج مستنيك.",endNextSoon:"الباب مفتوح. ادخل لو قلبك جامد.",mode1Name:"الحمم البركانية",mode2Name:"النهاية المتجمدة",modeLocked:"مقفول... اخرج من البركان الأول"}},
 2:{en:{world1:"FROZEN LAKE",world2:"ICE CAVE",world3:"STORM PEAK",modeBadge:"YOU ESCAPED THE ICE",modeName:"Frozen End",modeLabel:"FROZEN END",endTitle:"YOU ESCAPED THE ICE!",endSub:"Another door is still locked out there...",endNextSoon:"Another door is still locked...",mode1Name:"VOLCANIC LAVA",mode2Name:"FROZEN END",modeLocked:"Locked... escape the volcano first"},
    ar:{world1:"البحيرة المتجمدة",world2:"كهف الجليد",world3:"قمة العاصفة",modeBadge:"نجوت من التلج",modeName:"النهاية المتجمدة",modeLabel:"النهاية المتجمدة",endTitle:"نجوت من التلج!",endSub:"لسه في باب تاني مقفول بره...",endNextSoon:"لسه في باب تاني مقفول...",mode1Name:"الحمم البركانية",mode2Name:"النهاية المتجمدة",modeLocked:"مقفول... اخرج من البركان الأول"}}
};
function mode2Unlocked(){ try{ const d1=JSON.parse(localStorage.getItem("de_done"))||{}; return !!d1[29]; }catch{return false} }
function refreshModeUI(){
  document.body.classList.toggle("mode-frozen", MODE===2);
  const ml=document.querySelector(".map-mode-label"); if(ml)ml.textContent=t("modeLabel");
  const nb=document.getElementById("end-next-btn");
  if(nb) nb.classList.toggle("hidden", MODE!==1);
  const lock=document.querySelector(".end-next-lock"); if(lock)lock.style.display=MODE===1?"none":"";
}
function t(key, vars) {
  const mt = MODE_TEXT[MODE] && (MODE_TEXT[MODE][curLang] || MODE_TEXT[MODE].en);
  let str = (mt && mt[key]) || (I18N[curLang] && I18N[curLang][key]) || I18N.en[key] || key;
  if (vars) for (const k in vars) str = str.replace("{" + k + "}", vars[k]);
  return str;
}
function deathLines() { return (I18N[curLang] || I18N.en).death; }
function applyLang(code, save = true) {
  if (!I18N[code]) code = "en";
  curLang = code;
  document.documentElement.lang = code;
  document.documentElement.dir = code === "ar" ? "rtl" : "ltr";
  if (save) { try { localStorage.setItem("de_lang", code); } catch {} }
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll(".lang-btn").forEach((b) => {
    const on = b.dataset.lang === code;
    b.classList.toggle("active", on);
    b.setAttribute("aria-selected", on ? "true" : "false");
  });
  const lc = document.getElementById("lang-current");
  if (lc) { const found = LANGS.find(([c]) => c === code); if (found) lc.textContent = found[1]; }
  const lcount = document.querySelector(".lang-count");
  if (lcount) lcount.textContent = code.toUpperCase();
  const hn = document.getElementById("hud-levelname");
  if (hn && typeof LEVELS !== "undefined" && Game.level)
    hn.textContent = code === "ar" ? (LEVEL_NAMES_AR[Game.levelIndex] || LEVELS[Game.levelIndex].name) : LEVELS[Game.levelIndex].name;
  if (typeof buildMap === "function" && !document.getElementById("map-screen").classList.contains("hidden")) buildMap(mapWorld);
  updateDeathHud();
  if (typeof refreshInstallUI === "function") refreshInstallUI();
}
// First supported language in the device/browser preference list wins;
 // unsupported device language falls back to English. Auto-detected language
 // is never saved — only a manual change in Settings writes de_lang, so a
 // wrong first detection can never stick.
function detectLang(candidates) {
  for (const raw of candidates || []) {
    if (!raw) continue;
    let code = String(raw).trim().toLowerCase().split(/[-_]/)[0];
    if (code === "in") code = "id"; // legacy Indonesian code
    if (I18N[code]) return code;
  }
  return "en";
}
function initLang() {
  let saved = null;
  try { saved = localStorage.getItem("de_lang"); } catch {}
  if (saved && I18N[saved]) { curLang = saved; return; }
  const candidates = [];
  try { candidates.push(Intl.DateTimeFormat().resolvedOptions().locale); } catch {}
  if (navigator.languages && navigator.languages.length) candidates.push(...navigator.languages);
  else if (navigator.language) candidates.push(navigator.language);
  curLang = detectLang(candidates);
}

// ---------------------------------------------------------------- audio
const AudioFX = (() => {
  // settings persisted: {master, music, sfx, muted} each 0..1
  const cfg = { master: 0.8, music: 0.6, sfx: 0.9, muted: false };
  try { Object.assign(cfg, JSON.parse(localStorage.getItem("de_audio")) || {}); } catch {}
  const saveCfg = () => { try { localStorage.setItem("de_audio", JSON.stringify(cfg)); } catch {} };

  let ac = null, master = null, musicBus = null, sfxBus = null;
  let musicMode = "menu"; // "menu" (calmer) | "game"
  let musicTimer = null, nextStepTime = 0, step = 0, started = false;

  const applyGains = () => {
    if (!ac) return;
    const now = ac.currentTime;
    master.gain.setTargetAtTime(cfg.muted ? 0 : cfg.master * cfg.master * 0.9, now, 0.03);
    musicBus.gain.setTargetAtTime(cfg.music * cfg.music * 0.5, now, 0.05);
    sfxBus.gain.setTargetAtTime(cfg.sfx * cfg.sfx, now, 0.03);
  };

  const ensure = () => {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -18; comp.knee.value = 24;
      comp.ratio.value = 8; comp.attack.value = 0.003; comp.release.value = 0.18;
      master = ac.createGain();
      musicBus = ac.createGain();
      sfxBus = ac.createGain();
      musicBus.connect(master);
      sfxBus.connect(master);
      master.connect(comp).connect(ac.destination);
      applyGains();
    }
    if (ac.state === "suspended" && !document.hidden) ac.resume();
    if (!started) { started = true; startMusic(); }
    return ac;
  };

  // ---- procedural music: calm, mysterious. Am – F – Dm – E, ~92 BPM ----
  const BPM = 92, STEP = 60 / BPM / 2; // 8th notes
  const CHORDS = [
    { root: 110.0, tones: [220.0, 261.63, 329.63] },   // Am
    { root: 87.31, tones: [174.61, 220.0, 261.63] },   // F
    { root: 73.42, tones: [146.83, 174.61, 220.0] },   // Dm
    { root: 82.41, tones: [164.81, 207.65, 246.94] },  // E
  ];
  function padNote(freq, t0, dur, vol) {
    const o = ac.createOscillator(), o2 = ac.createOscillator();
    const f = ac.createBiquadFilter(), g = ac.createGain();
    o.type = "triangle"; o.frequency.value = freq;
    o2.type = "sine"; o2.frequency.value = freq; o2.detune.value = 6;
    f.type = "lowpass"; f.Q.value = 0.7; f.frequency.value = 900;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(f); o2.connect(f); f.connect(g).connect(musicBus);
    o.start(t0); o2.start(t0); o.stop(t0 + dur + 0.05); o2.stop(t0 + dur + 0.05);
  }
  function pluck(freq, t0, vol) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = "sine"; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5);
    o.connect(g).connect(musicBus);
    o.start(t0); o.stop(t0 + 0.55);
  }
  function bassNote(freq, t0, dur, vol) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = "sine"; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(musicBus);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function scheduleStep(st, t0) {
    const bar = Math.floor(st / 8) % CHORDS.length;
    const ch = CHORDS[bar];
    const inBar = st % 8;
    const game = musicMode === "game";
    if (inBar === 0) {
      for (const f of ch.tones) padNote(f, t0, STEP * 8, game ? 0.05 : 0.04);
      bassNote(ch.root, t0, STEP * 4, game ? 0.14 : 0.1);
    }
    if (game && inBar === 4) bassNote(ch.root, t0, STEP * 3, 0.11);
    // menu/title ambience variations: distant bell + low drone swell
    if (!game && inBar === 6 && Math.random() < 0.4) pluck(ch.tones[0] * 8, t0, 0.022);
    if (!game && inBar === 4 && Math.random() < 0.3) padNote(ch.root * 2, t0, STEP * 4, 0.018);
    if (game && inBar === 2 && Math.random() < 0.25) pluck(ch.root * 4, t0, 0.03);
    // sparse arpeggio, denser in game
    const density = game ? 0.62 : 0.3;
    if (Math.random() < density) {
      const toneF = ch.tones[Math.floor(Math.random() * ch.tones.length)];
      pluck(toneF * (Math.random() < 0.35 ? 4 : 2), t0, game ? 0.045 : 0.035);
    }
  }
  function startMusic() {
    if (musicTimer || !ac) return;
    nextStepTime = ac.currentTime + 0.06;
    step = 0;
    musicTimer = setInterval(() => {
      if (!ac || document.hidden) return;
      while (nextStepTime < ac.currentTime + 0.12) {
        scheduleStep(step, nextStepTime);
        nextStepTime += STEP;
        step++;
      }
    }, 25);
  }
  document.addEventListener("visibilitychange", () => {
    if (!ac) return;
    if (document.hidden) ac.suspend();
    else if (started) { ac.resume(); nextStepTime = Math.max(nextStepTime, ac.currentTime + 0.06); }
  });

  const vary = () => 1 + (Math.random() * 0.06 - 0.03); // ±3% pitch variety
  function tone(freq, dur, type = "triangle", vol = 0.12, slide = 0, delay = 0) {
    if (cfg.muted) return;
    const a = ensure(), t0 = a.currentTime + delay;
    const o = a.createOscillator(), g = a.createGain();
    const f0 = freq * vary();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f0 + slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(sfxBus);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }
  function noise(dur, vol = 0.25, lp = 900, delay = 0, lpEnd = 0, type = "lowpass", q = 0.8) {
    if (cfg.muted) return;
    const a = ensure(), t0 = a.currentTime + delay;
    const len = Math.floor(a.sampleRate * dur);
    const buf = a.createBuffer(1, len, a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = a.createBufferSource();
    src.buffer = buf;
    const f = a.createBiquadFilter();
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(lp, t0);
    if (lpEnd) f.frequency.exponentialRampToValueAtTime(lpEnd, t0 + dur);
    const g = a.createGain(); g.gain.value = vol;
    src.connect(f).connect(g).connect(sfxBus);
    src.start(t0);
  }
  return {
    init: ensure,
    settings: () => ({ ...cfg }),
    setVolume(kind, v) {
      cfg[kind] = clamp(v, 0, 1);
      saveCfg(); applyGains();
    },
    setMusicMode(mode) { musicMode = mode; },
    duck() { // brief music dip on death
      if (!ac || !musicBus) return;
      const now = ac.currentTime, base = cfg.music * cfg.music * 0.5;
      musicBus.gain.cancelScheduledValues(now);
      musicBus.gain.setValueAtTime(base * 0.25, now);
      musicBus.gain.linearRampToValueAtTime(base, now + 0.9);
    },
    click: () => tone(660, 0.06, "triangle", 0.08, 120),
    hover: () => { if (ac && started && !cfg.muted) tone(880, 0.035, "sine", 0.025, 160); },
    whoosh: () => noise(0.28, 0.1, 700, 0, 2400, "bandpass", 1.4),
    uiBack: () => tone(520, 0.09, "triangle", 0.08, -180),
    doorCreak: () => { tone(96, 0.55, "sawtooth", 0.045, 55); noise(0.5, 0.05, 420, 0, 900, "bandpass", 6); tone(64, 0.4, "sine", 0.1, -18, 0.08); },
    buttonPress: () => { tone(180, 0.09, "square", 0.07, -70); noise(0.05, 0.1, 700); },
    buttonRelease: () => tone(300, 0.07, "square", 0.045, 90),
    gateSlide: () => { noise(0.45, 0.12, 260, 0, 520, "bandpass", 2.5); tone(72, 0.42, "sine", 0.07, 24); },
    portal: () => { tone(240, 0.34, "sine", 0.11, 620); tone(1200, 0.3, "sine", 0.05, -760, 0.03); noise(0.3, 0.05, 1600, 0, 500, "bandpass", 2); },
    fireball: () => { noise(0.42, 0.16, 500, 0, 2600, "bandpass", 1.1); noise(0.18, 0.07, 3400, 0.02); tone(140, 0.3, "sawtooth", 0.05, 180); },
    sawBuzz: (vol = 0.05) => { tone(92, 0.16, "sawtooth", vol, 18); noise(0.14, vol * 0.7, 2800, 0, 1800, "bandpass", 4); },
    crumble: () => { noise(0.4, 0.18, 900, 0, 180); noise(0.07, 0.12, 2600, 0.05); noise(0.07, 0.1, 2100, 0.16); noise(0.07, 0.08, 1700, 0.27); },
    laserZap: () => { tone(1500, 0.16, "sawtooth", 0.07, -1050); noise(0.12, 0.09, 3200, 0, 900, "bandpass", 3); },
    jump: () => { tone(220, 0.14, "sine", 0.16, 440); noise(0.05, 0.03, 2400); },
    land: () => noise(0.06, 0.08, 420),
    death: () => {
      noise(0.28, 0.32, 3000, 0, 200);
      tone(320, 0.32, "sawtooth", 0.13, -260);
      noise(0.03, 0.18, 5200, 0.02);   // bone crackle
      noise(0.03, 0.14, 4600, 0.09);
    },
    pop: () => tone(620, 0.08, "triangle", 0.12, 340),
    rumble: () => noise(0.35, 0.2, 200),
    slam: () => { noise(0.18, 0.3, 320); tone(88, 0.2, "sine", 0.22, -42); },
    poof: () => { tone(460, 0.16, "triangle", 0.1, -300); noise(0.1, 0.05, 1200); },
    bounce: () => {
      if (cfg.muted) return;
      const a = ensure(), t0 = a.currentTime;
      const o = a.createOscillator(), g = a.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(180 * vary(), t0);
      o.frequency.exponentialRampToValueAtTime(900, t0 + 0.16);
      const lfo = a.createOscillator(), lg = a.createGain();
      lfo.frequency.value = 42; lg.gain.setValueAtTime(0, t0);
      lg.gain.linearRampToValueAtTime(60, t0 + 0.2);
      lfo.connect(lg).connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.17, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.26);
      o.connect(g).connect(sfxBus);
      o.start(t0); lfo.start(t0);
      o.stop(t0 + 0.28); lfo.stop(t0 + 0.28);
    },
    zap: () => { tone(1150, 0.12, "sawtooth", 0.06, -680); noise(0.07, 0.08, 1700); },
    beep: () => tone(880, 0.05, "sine", 0.05),
    win: () => { // door creak plays separately from Door.startOpening
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, "triangle", 0.14, 0, i * 0.09));
    },
    // ending: giant door rumble, then a triumphant major fanfare + bells
    endingRumble: () => { noise(1.5, 0.22, 140, 0, 320); tone(55, 1.5, "sine", 0.24, 22); tone(82, 1.3, "triangle", 0.1, 14, 0.1); },
    fanfare: () => {
      [392, 523, 659, 784].forEach((f, i) => { tone(f, 0.55, "triangle", 0.17, 0, i * 0.13); tone(f / 2, 0.6, "sine", 0.13, 0, i * 0.13); });
      [1047, 1319, 1568].forEach((f, i) => tone(f, 0.8, "sine", 0.09, 0, 0.52 + i * 0.12));
      tone(262, 1.4, "triangle", 0.12, 0, 0.52); tone(523, 1.4, "sine", 0.1, 0, 0.52);
      noise(0.7, 0.06, 5000, 0.5, 9000, "bandpass", 1.2); // sparkle wash
    },
    laugh: () => { [300, 262, 300, 262, 218].forEach((f, i) => tone(f, 0.1, "triangle", 0.09, -28, i * 0.11)); },
    toggleMute: () => { cfg.muted = !cfg.muted; saveCfg(); applyGains(); return cfg.muted; },
    setMuted: (m) => { cfg.muted = !!m; saveCfg(); applyGains(); return cfg.muted; },
    isMuted: () => cfg.muted,
  };
})();

// ---------------------------------------------------------------- input
const keys = {};
let jumpBuffered = 0;
addEventListener("keydown", (e) => {
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(e.key)) e.preventDefault();
  if (!keys[e.code]) {
    if (["Space", "ArrowUp", "KeyW"].includes(e.code)) jumpBuffered = 0.12;
  }
  keys[e.code] = true;
  if (Game.state === "dead" && !Game.paused && !e.repeat && !["KeyM", "KeyT", "KeyF", "Escape", "KeyP"].includes(e.code)) Game.requestRespawn();
  if (e.code === "KeyR" && Game.state === "play" && !Game.paused) Game.restartLevel(true);
  if ((e.code === "Escape" || e.code === "KeyP") && ["play", "dead"].includes(Game.state) && !e.repeat) togglePause();
  else if (e.code === "Escape" && ["win", "betweenLevels"].includes(Game.state)) showMap();
  if (e.code === "KeyM") { setMuteIcon(AudioFX.toggleMute()); syncMuteCheckbox(); }
  if (e.code === "KeyF") toggleFullscreen();
  AudioFX.init();
});
addEventListener("keyup", (e) => (keys[e.code] = false));
addEventListener("pointerdown", (e) => {
  if (Game.state !== "dead" || Game.paused) return;
  if (e.target.closest("#hud button, input, select, textarea, a, #topbar")) return; // touch controls DO revive: press anywhere means anywhere
  Game.requestRespawn();
});

// touch input (mobile)
const touch = { left: false, right: false, jump: false };
// Desktop (fine pointer, even touchscreen laptops) gets no touch buttons
// and no reserved finger band; only coarse-pointer phones/tablets do.
const IS_TOUCH = matchMedia("(pointer: coarse)").matches && !matchMedia("(pointer: fine)").matches;

const heldLeft = () => keys["ArrowLeft"] || keys["KeyA"] || touch.left;
const heldRight = () => keys["ArrowRight"] || keys["KeyD"] || touch.right;
const heldJump = () => keys["Space"] || keys["ArrowUp"] || keys["KeyW"] || touch.jump;

// ---------------------------------------------------------------- particles (fixed pool, no per-frame allocation)
const MAX_PARTICLES = 300;
const particles = [];
for (let i = 0; i < MAX_PARTICLES; i++)
  particles.push({ alive: false, x: 0, y: 0, vx: 0, vy: 0, r: 2, life: 1, t: 0, color: "#fff", grav: false, shape: 0, rot: 0, vr: 0 });
let particleCursor = 0;
function spawnParticle(x, y, vx, vy, r, life, color, grav, shape = 0) {
  // round-robin reuse: oldest slot gets recycled when pool is full
  for (let n = 0; n < MAX_PARTICLES; n++) {
    particleCursor = (particleCursor + 1) % MAX_PARTICLES;
    const p = particles[particleCursor];
    if (!p.alive) {
      p.alive = true; p.x = x; p.y = y; p.vx = vx; p.vy = vy;
      p.r = r; p.life = life; p.t = 0; p.color = color; p.grav = grav;
      p.shape = shape; p.rot = rand(0, Math.PI * 2); p.vr = rand(-14, 14);
      return;
    }
  }
}
function clearParticles() { for (const p of particles) p.alive = false; deathFx.length = 0; }
function spawnBoneDust(x, y) {
  // no blood: white/grey bone dust puff instead
  for (let i = 0; i < 26; i++) {
    const a = rand(-Math.PI, 0), sp = rand(120, 420);
    spawnParticle(x, y, Math.cos(a) * sp, Math.sin(a) * sp, rand(2.5, 6), rand(0.5, 1.1),
      Math.random() < 0.65 ? "#f4f4f5" : "#a1a1aa", true);
  }
}
function spawnDust(x, y, n = 6, color = null) {
  for (let i = 0; i < n; i++)
    spawnParticle(x + rand(-10, 10), y, rand(-60, 60), rand(-90, -20), rand(2, 4.5), rand(0.25, 0.5), color || theme.dust, false);
}
function spawnPoof(x, y) {
  for (let i = 0; i < 14; i++) {
    const a = rand(0, Math.PI * 2), sp = rand(40, 160);
    spawnParticle(x, y, Math.cos(a) * sp, Math.sin(a) * sp, rand(3, 7), rand(0.3, 0.55), theme.accent, false);
  }
}
// ending celebration: bone-white / red / gold shards raining from above
function spawnBoneConfetti(n = 40) {
  const colors = ["#f4f4f5", "#d4d4d8", "#e10600", "#f5c542"];
  for (let i = 0; i < n; i++)
    spawnParticle(rand(60, W - 60), rand(-30, 120), rand(-70, 70), rand(30, 150),
      rand(2.5, 5.5), rand(1.6, 3.2), colors[i % colors.length], true, 1);
}
// rock crumble: grey/brown stone chunks + dust (shape 1 = rotating shard)
function spawnCrumble(x, y, n = 12, spread = 46) {
  for (let i = 0; i < n; i++)
    spawnParticle(x + rand(-spread, spread), y + rand(-4, 6), rand(-90, 90), rand(-40, 90),
      rand(2.5, 6), rand(0.45, 0.95), ["#57534e", "#78716c", "#44403c", "#a8a29e"][i % 4], true, 1);
  spawnDust(x, y, Math.ceil(n / 2), "#78716c");
}
// death burst: bone dust + white bone shards + dark body bits + expanding ring/flash.
// Tasteful and pooled: shards reuse the particle pool, ring is one stroked circle.
const deathFx = []; // {x,y,t} expanding ring + flash, max a couple alive
function spawnDeathBurst(x, y) {
  spawnBoneDust(x, y);
  for (let i = 0; i < 13; i++) { // bone shards (skull white/grey triangles)
    const a = rand(-Math.PI, Math.PI * 0.15), sp = rand(90, 330);
    spawnParticle(x, y, Math.cos(a) * sp, Math.sin(a) * sp - 60, rand(3, 6.5), rand(0.45, 0.9),
      Math.random() < 0.75 ? "#f4f4f5" : "#a1a1aa", true, 1);
  }
  for (let i = 0; i < 8; i++) { // dark body bits
    const a = rand(-Math.PI, 0), sp = rand(60, 240);
    spawnParticle(x, y + 6, Math.cos(a) * sp, Math.sin(a) * sp, rand(2.5, 5), rand(0.4, 0.8), "#17171c", true, 1);
  }
  for (let i = 0; i < 10; i++) { // red sparks, fast and short
    const a = rand(0, Math.PI * 2), sp = rand(220, 460);
    spawnParticle(x, y, Math.cos(a) * sp, Math.sin(a) * sp, rand(1.2, 2.2), rand(0.16, 0.34), theme.danger, false);
  }
  deathFx.push({ x, y, t: 0 });
  if (deathFx.length > 3) deathFx.shift();
}
function updateDeathFx(dt) {
  for (let i = deathFx.length - 1; i >= 0; i--) {
    deathFx[i].t += dt;
    if (deathFx[i].t > 0.55) deathFx.splice(i, 1);
  }
}
function drawDeathFx() {
  for (const fx of deathFx) {
    const k = fx.t / 0.55;
    const ease = 1 - Math.pow(1 - k, 3);
    // soft flash
    if (fx.t < 0.16) {
      ctx.globalAlpha = (1 - fx.t / 0.16) * 0.28;
      ctx.fillStyle = theme.danger;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, 26 + ease * 30, 0, Math.PI * 2);
      ctx.fill();
    }
    // expanding ring
    ctx.globalAlpha = (1 - k) * 0.85;
    ctx.strokeStyle = theme.danger;
    ctx.lineWidth = 3.5 * (1 - k) + 0.8;
    ctx.beginPath();
    ctx.arc(fx.x, fx.y, 10 + ease * 74, 0, Math.PI * 2);
    ctx.stroke();
    // inner white ring, delayed feel via smaller radius
    ctx.globalAlpha = (1 - k) * 0.5;
    ctx.strokeStyle = "#f4f4f5";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(fx.x, fx.y, 6 + ease * 48, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
function updateParticles(dt) {
  for (const p of particles) {
    if (!p.alive) continue;
    p.t += dt;
    if (p.t > p.life) { p.alive = false; continue; }
    if (p.grav) p.vy += 1300 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.shape) p.rot += p.vr * dt;
  }
}
function drawParticles() {
  for (const p of particles) {
    if (!p.alive) continue;
    ctx.globalAlpha = 1 - p.t / p.life;
    ctx.fillStyle = p.color;
    if (p.shape === 1) { // rotating shard (bone/body bit)
      const c = Math.cos(p.rot), sn = Math.sin(p.rot), r = p.r;
      ctx.beginPath();
      ctx.moveTo(p.x + c * r * 1.5, p.y + sn * r * 1.5);
      ctx.lineTo(p.x - sn * r - c * r * 0.7, p.y + c * r - sn * r * 0.7);
      ctx.lineTo(p.x + sn * r - c * r * 0.7, p.y - c * r - sn * r * 0.7);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- bone dust piles (persist until respawn)
let stains = [];
function addStain(x, y) {
  for (let i = 0; i < 8; i++) stains.push({ x: x + rand(-26, 26), y: y + rand(-4, 4), r: rand(3, 9) });
}


// interim dark-stone platform look (until platform sprites arrive):
// gradient body, lit top edge, block seams + deterministic cracks
function drawStoneRect(x, y, w, h, opts = {}) {
  if (w <= 0 || h <= 0) return;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, opts.top || "#3a3a42");
  g.addColorStop(0.18, "#26262e");
  g.addColorStop(1, "#0d0d11");
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  // lit top edge so the walkable surface reads instantly on dark art
  ctx.fillStyle = opts.edge || "rgba(244,244,245,0.85)";
  ctx.fillRect(x, y, w, Math.min(3.5, h));
  ctx.fillStyle = "rgba(237,10,6,0.35)";
  ctx.fillRect(x, y + Math.min(3.5, h), w, 1.5);
  // stone block seams
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  const seam = 56;
  for (let sx = x + seam - ((x % seam) + seam) % seam; sx < x + w - 4; sx += seam) {
    if (sx > x + 4) ctx.fillRect(sx, y + 4, 2, h - 4);
  }
  if (h > 34) ctx.fillRect(x, y + 30, w, 2);
  // deterministic cracks (stable per position, no flicker)
  ctx.strokeStyle = "rgba(0,0,0,0.55)";
  ctx.lineWidth = 1.4;
  const seed = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
  const nCracks = Math.max(1, Math.floor(w / 130));
  for (let i = 0; i < nCracks; i++) {
    const cx = x + ((seed * 97 + i * 131) % Math.max(20, w - 16)) + 8;
    const cy = y + 6 + ((seed * 57 + i * 41) % Math.max(8, h - 14));
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + 5, cy + 7);
    ctx.lineTo(cx + 1, cy + 13);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(0,0,0,0.65)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);
}

// jagged crack lines over a sprite (crumbling / landed rock)
function drawCracks(x, y, w, h, alpha = 0.7) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = "rgba(0,0,0,0.9)";
  ctx.lineWidth = 1.8; ctx.lineCap = "round";
  const seed = Math.abs(Math.sin(x * 3.7 + y * 9.1) * 1000) % 1;
  for (let i = 0; i < 4; i++) {
    let cx = x + w * (0.18 + 0.2 * i) + seed * 6, cy = y;
    ctx.beginPath(); ctx.moveTo(cx, cy);
    for (let j = 0; j < 4; j++) { cx += ((i + j) % 2 ? -1 : 1) * (4 + seed * 5); cy += h / 4; ctx.lineTo(cx, cy); }
    ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, cy - h / 4); ctx.lineTo(cx + (i % 2 ? 12 : -12), cy - h / 8); ctx.stroke();
  }
  ctx.restore();
}

// ================================================================ TRAPS
// Every trap implements: update(dt,g), solids() -> [rects], kills() -> [rects], draw()
//
// Reveal algorithm (speed + distance): a hidden trap stays invisible until
// the player's predicted time-to-arrival is a short, roughly constant lead
// time. Reveal distance therefore grows with closing speed
// (dist = closingSpeed * lead), while activation speed also scales with
// closing speed, so a rushing player meets a fully lethal trap with too
// little time to react on first encounter. A player who has learned it can
// stop, backtrack, brake or hop: the trap still fires in the same place,
// but harmlessly ahead of / behind them. Slow approaches reveal very late
// spatially yet with the same reaction window, keeping retries fair.
function revealInfo(player, targetX, opts = {}) {
  const cx = player.x + player.w / 2;
  const dx = targetX - cx;
  const closing = dx >= 0 ? player.vx : -player.vx; // speed toward the trap
  const lead = opts.lead ?? 0.2;
  const minDist = opts.minDist ?? 26;
  const maxDist = opts.maxDist ?? 130;
  const dist = clamp(Math.abs(closing) * lead, minDist, maxDist);
  return {
    dx, closing, dist,
    tta: closing > 1 ? Math.abs(dx) / closing : Infinity,
    // activation multiplier: faster approach => trap springs faster
    rate: clamp(0.75 + Math.abs(closing) / 260, 0.75, 2.1),
    near: Math.abs(dx) <= dist && closing > (opts.minSpeed ?? 35),
  };
}
function markReveal(g, name) {
  g.revealCount = (g.revealCount || 0) + 1;
  g.lastReveal = name;
}

class CollapseFloor {
  constructor(rect, trigger, opts = {}) {
    this.rect = { ...rect };
    this.trigger = trigger;
    this.shakeTime = opts.shakeTime ?? 0.18;
    this.delay = opts.delay ?? 0;
    this.reset();
  }
  reset() { this.state = "idle"; this.t = 0; this.dy = 0; this.vy = 0; this.fxT = 0; this.fallT = 0; }
  update(dt, g) {
    if (this.state === "shake" || (this.state === "fall" && this.fallT < 0.3)) {
      this.fxT -= dt;
      if (this.fxT <= 0) { this.fxT = 0.07; spawnCrumble(this.rect.x + this.rect.w / 2, this.rect.y + this.dy + 8, 4, this.rect.w / 2); }
    }
    if (this.state === "idle" && aabb(g.player, this.trigger)) {
      this.state = "wait"; this.t = 0;
    } else if (this.state === "wait") {
      this.t += dt;
      if (this.t >= this.delay) { this.state = "shake"; this.t = 0; AudioFX.rumble(); g.shake(4, 0.18); }
    } else if (this.state === "shake") {
      this.t += dt;
      if (this.t >= this.shakeTime) { this.state = "fall"; AudioFX.crumble(); spawnCrumble(this.rect.x + this.rect.w / 2, this.rect.y + 10, 18, this.rect.w / 2); }
    } else if (this.state === "fall") {
      this.fallT += dt;
      this.vy += 2400 * dt;
      this.dy += this.vy * dt;
      if (this.fallT >= 0.6 || this.rect.y + this.dy > H + 60) this.state = "gone";
    }
  }
  solids() { return this.state === "fall" || this.state === "gone" ? [] : [this.rect]; }
  kills() { return []; }
  draw() {
    if (this.state === "gone" || this.dy > H) return;
    const r = this.rect;
    let ox = 0;
    if (this.state === "shake") ox = rand(-2.5, 2.5);
    if (this.state === "fall") {
      const n = Math.max(2, Math.floor(r.w / 46));
      const cw = r.w / n;
      for (let i = 0; i < n; i++) {
        const wob = Math.sin(i * 7.3) * this.dy * 0.18;
        const cf = SPRITES["crumble" + (this.dy < 70 ? 2 : this.dy < 180 ? 3 : 4)];
        const alpha = clamp(1 - (this.fallT - 0.25) / 0.35, 0, 1);
        if (!drawSlabSprite(cf, r.x + i * cw + 1, r.y + this.dy + wob, cw - 2, { alpha })) {
          ctx.save(); ctx.globalAlpha = alpha;
          drawStoneRect(r.x + i * cw + 1, r.y + this.dy + wob, cw - 2, r.h);
          ctx.restore();
        }
      }
    } else if (!drawSolidSprite(r.x + ox, r.y, r.w, r.h)) {
      drawStoneRect(r.x + ox, r.y, r.w, r.h);
    }
  }
}

class PopSpikes {
  constructor(x, y, w, trigger, opts = {}) {
    this.x = x; this.y = y; this.w = w;
    this.dir = opts.dir ?? "up";
    this.size = opts.size ?? 26;
    this.delay = opts.delay ?? 0;
    this.trigger = trigger; // null => periodic
    this.period = opts.period ?? 0;
    this.phase = opts.phase ?? 0;
    this.holdOut = opts.holdOut ?? 0.8;
    this.speed = opts.speed ?? 14;
    this.reset();
  }
  reset() { this.out = 0; this.state = this.trigger ? "idle" : "cycle"; this.t = -this.delay; this.ct = this.phase; this.rate = 1; }
  update(dt, g) {
    if (this.state === "idle") {
      const p = g.player;
      const info = revealInfo(p, this.x + this.w / 2, { lead: 0.2, minDist: 30, maxDist: 105 });
      const sameBand = Math.abs((p.y + p.h) - this.y) < 150;
      if ((MODE === 1 ? aabb(p, this.trigger) : (aabb(p, this.trigger) && Math.abs(p.vx) < 90) || (info.near && sameBand && p.grounded))) {
        this.state = "popping"; this.t = -this.delay; this.rate = info.rate; markReveal(g, "pop-spikes");
      }
    } else if (this.state === "popping") {
      this.t += dt;
      if (this.t >= 0) {
        if (this.out === 0 && Math.abs(g.player.x - this.x) < 460) AudioFX.pop();
        this.out = clamp(this.out + this.speed * this.rate * dt, 0, 1);
      }
    } else if (this.state === "cycle") {
      this.ct += dt;
      const cyc = this.ct % this.period;
      if (cyc < this.holdOut) {
        if (this.out < 0.1 && Math.abs(g.player.x - this.x) < 460) AudioFX.pop();
        this.out = clamp(this.out + this.speed * dt, 0, 1);
      } else {
        this.out = clamp(this.out - this.speed * 0.6 * dt, 0, 1);
      }
    }
  }
  solids() { return []; }
  kills() {
    if (this.out <= 0.01) return [];
    const h = Math.max(2, this.size * this.out);
    if (this.dir === "up") return [R(this.x + 4, this.y - h, this.w - 8, h)];
    return [R(this.x + 4, this.y, this.w - 8, h)];
  }
  draw() {
    if (this.out <= 0.03) return; // fully invisible until truly erupting
    const h = this.size * this.out;
    if (drawSpikesSprite(this.x, this.y, this.w, this.size + 12, h, this.dir)) return;
    const n = Math.max(2, Math.round(this.w / 18));
    const sw = this.w / n;
    ctx.fillStyle = theme.ink;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const bx = this.x + i * sw;
      if (this.dir === "up") {
        ctx.moveTo(bx, this.y);
        ctx.lineTo(bx + sw / 2, this.y - h);
        ctx.lineTo(bx + sw, this.y);
      } else {
        ctx.moveTo(bx, this.y);
        ctx.lineTo(bx + sw / 2, this.y + h);
        ctx.lineTo(bx + sw, this.y);
      }
    }
    ctx.fill();
  }
}

class FallBlock {
  constructor(rect, trigger, opts = {}) {
    this.home = { ...rect };
    this.trigger = trigger;
    this.shakeT = opts.shakeTime ?? 0.12;
    this.floorY = opts.floorY ?? 480;
    this.reset();
  }
  reset() { this.rect = { ...this.home }; this.state = "idle"; this.t = 0; this.vy = 0; }
  update(dt, g) {
    if (this.state === "idle" && aabb(g.player, this.trigger)) {
      this.state = "shake"; this.t = 0; AudioFX.rumble();
    } else if (this.state === "shake") {
      this.t += dt;
      if (this.t > this.shakeT) this.state = "fall";
    } else if (this.state === "fall") {
      this.vy += 3000 * dt;
      this.rect.y += this.vy * dt;
      if (this.rect.y + this.rect.h >= this.floorY) {
        this.rect.y = this.floorY - this.rect.h;
        this.state = "landed";
        AudioFX.slam(); AudioFX.crumble();
        g.shake(7, 0.22);
        spawnCrumble(this.rect.x + this.rect.w / 2, this.floorY - 4, 16, this.rect.w / 2);
        spawnDust(this.rect.x + this.rect.w / 2, this.floorY, 12);
      }
    }
  }
  // landed = stays forever as solid rubble/block (per-level design);
  // only crumbling platforms / collapsing floors fade away after breaking.
  solids() { return this.state === "fall" ? [] : [this.rect]; }
  kills() { return this.state === "fall" ? [R(this.rect.x - 1, this.rect.y, this.rect.w + 2, this.rect.h + 4)] : []; }
  draw() {
    const r = this.rect;
    let ox = this.state === "shake" ? rand(-2, 2) : 0;
    const fbImg = SPRITES[this.state === "landed" ? "fallblock3" : this.state === "shake" || this.state === "fall" ? "fallblock2" : "fallblock1"];
    if (spriteReady(fbImg)) {
      const dw = r.w * 1.18, dh = dw * fbImg.naturalHeight / fbImg.naturalWidth;
      ctx.drawImage(fbImg, r.x + ox + r.w / 2 - dw / 2, r.y + r.h - dh, dw, dh);
      return;
    }
    drawStoneRect(r.x + ox, r.y, r.w, r.h);
    ctx.strokeStyle = theme.crack;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(r.x + r.w * 0.3 + ox, r.y);
    ctx.lineTo(r.x + r.w * 0.45 + ox, r.y + r.h * 0.5);
    ctx.lineTo(r.x + r.w * 0.32 + ox, r.y + r.h);
    ctx.stroke();
  }
}

class Crusher {
  constructor(x, w, opts = {}) {
    this.x = x; this.w = w;
    this.topY = opts.topY ?? 0;
    this.headH = opts.headH ?? 46;
    this.floorY = opts.floorY ?? 480;
    this.period = opts.period ?? 0;
    this.phase = opts.phase ?? 0;
    this.trigger = opts.trigger ?? null;
    this.slamSpeed = opts.slamSpeed ?? 1500;
    this.upSpeed = opts.upSpeed ?? 240;
    this.holdT = opts.hold ?? 0.32;
    this.reset();
  }
  reset() {
    this.y = this.topY;
    this.state = this.trigger ? "armed" : "waiting";
    this.t = this.phase;
    this.slammed = false;
  }
  update(dt, g) {
    const maxY = this.floorY - this.headH;
    if (this.state === "armed") {
      if (aabb(g.player, this.trigger)) { this.state = "slam"; }
    } else if (this.state === "waiting") {
      this.t += dt;
      if (this.t >= this.period) { this.t = 0; this.state = "slam"; }
    } else if (this.state === "slam") {
      this.y += this.slamSpeed * dt;
      if (this.y >= maxY) {
        this.y = maxY;
        this.state = "hold"; this.t = 0;
        if (!this.slammed) { AudioFX.slam(); g.shake(6, 0.18); spawnCrumble(this.x + this.w / 2, this.floorY - 3, 8, this.w / 2); spawnDust(this.x + this.w / 2, this.floorY, 10); }
        this.slammed = true;
      }
    } else if (this.state === "hold") {
      this.t += dt;
      if (this.t >= this.holdT) this.state = "rise";
    } else if (this.state === "rise") {
      this.y -= this.upSpeed * dt;
      if (this.y <= this.topY) {
        this.y = this.topY;
        this.slammed = false;
        this.state = this.trigger ? "spent" : "waiting";
        this.t = 0;
      }
    }
  }
  headRect() { return R(this.x, this.y, this.w, this.headH); }
  solids() { return [this.headRect()]; }
  kills() {
    if (this.state === "slam" || this.state === "hold") return [R(this.x - 1, this.y + this.headH - 24, this.w + 2, 28)];
    return [];
  }
  draw() {
    const piston = SPRITES["trap-crusher-piston"];
    if (spriteReady(piston) && this.y > this.topY + 6) {
      const pw = 36, ph = pw * piston.naturalHeight / piston.naturalWidth;
      ctx.save(); ctx.beginPath(); ctx.rect(this.x + this.w / 2 - pw / 2, this.topY, pw, this.y - this.topY + 8); ctx.clip();
      for (let py = this.topY - ph + ((this.y - this.topY) % ph); py < this.y + 8; py += ph)
        ctx.drawImage(piston, this.x + this.w / 2 - pw / 2, py, pw, ph);
      ctx.restore();
    } else {
      ctx.fillStyle = theme.metal;
      ctx.fillRect(this.x + this.w / 2 - 9, this.topY, 18, this.y - this.topY + 4);
    }
    const h = this.headRect();
    if (spriteReady(SPRITES["trap-crusher"])) {
      const dw = h.w * 1.12, dh = dw * SPRITES["trap-crusher"].naturalHeight / SPRITES["trap-crusher"].naturalWidth;
      ctx.drawImage(SPRITES["trap-crusher"], h.x + h.w / 2 - dw / 2, h.y + h.h - dh, dw, dh);
      return;
    }
    ctx.fillStyle = theme.ink;
    ctx.fillRect(h.x, h.y, h.w, h.h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(h.x, h.y + h.h - 12, h.w, 12);
    ctx.clip();
    ctx.fillStyle = theme.accent;
    for (let i = -1; i < h.w / 16 + 1; i++) {
      ctx.beginPath();
      ctx.moveTo(h.x + i * 16, h.y + h.h);
      ctx.lineTo(h.x + i * 16 + 8, h.y + h.h - 12);
      ctx.lineTo(h.x + i * 16 + 16, h.y + h.h - 12);
      ctx.lineTo(h.x + i * 16 + 8, h.y + h.h);
      ctx.fill();
    }
    ctx.restore();
  }
}

class CrumblePlatform {
  constructor(rect, opts = {}) {
    this.home = { ...rect };
    this.delay = opts.delay ?? 0.35;
    this.reset();
  }
  reset() { this.rect = { ...this.home }; this.state = "idle"; this.t = 0; this.vy = 0; this.fxT = 0; this.fallT = 0; }
  update(dt, g) {
    if (this.state === "shaking" || (this.state === "fall" && this.fallT < 0.3)) {
      this.fxT -= dt;
      if (this.fxT <= 0) { this.fxT = 0.06; spawnCrumble(this.rect.x + this.rect.w / 2, this.rect.y + 12, 4, this.rect.w / 2); }
    }
    if (this.state === "idle") {
      const p = g.player;
      const standing = p.grounded &&
        Math.abs(p.y + p.h - this.rect.y) < 3 &&
        p.x + p.w > this.rect.x && p.x < this.rect.x + this.rect.w;
      if (standing) { this.state = "shaking"; this.t = 0; AudioFX.rumble(); }
    } else if (this.state === "shaking") {
      this.t += dt;
      if (this.t >= this.delay) { this.state = "fall"; AudioFX.crumble(); spawnCrumble(this.rect.x + this.rect.w / 2, this.rect.y + 12, 16, this.rect.w / 2); }
    } else if (this.state === "fall") {
      this.fallT += dt;
      this.vy += 2400 * dt;
      this.rect.y += this.vy * dt;
      if (this.fallT >= 0.6 || this.rect.y > H + 60) this.state = "gone";
    }
  }
  solids() { return this.state === "fall" || this.state === "gone" ? [] : [this.rect]; }
  kills() { return []; }
  draw() {
    if (this.state === "gone" || this.rect.y > H + 40) return;
    const ox = this.state === "shaking" ? rand(-2.5, 2.5) : 0;
    const alpha = this.state === "fall" ? clamp(1 - (this.fallT - 0.25) / 0.35, 0, 1) : 1;
    const crImg = SPRITES[this.state === "fall" ? (this.vy > 650 ? "crumble4" : "crumble3") : this.state === "shaking" ? "crumble2" : "crumble1"];
    if (drawSlabSprite(crImg, this.rect.x + ox, this.rect.y, this.rect.w, { alpha })) return;
    ctx.save(); ctx.globalAlpha = alpha;
    drawStoneRect(this.rect.x + ox, this.rect.y, this.rect.w, this.rect.h, { edge: "rgba(255,190,120,0.9)" });
    ctx.fillStyle = "rgba(0,0,0,0.7)";
    for (let i = 1; i < 3; i++)
      ctx.fillRect(this.rect.x + (this.rect.w / 3) * i - 1 + ox, this.rect.y + 2, 2, this.rect.h - 4);
    ctx.restore();
  }
}

class SlidingHole {
  constructor(x0, x1, opts = {}) {
    this.x0 = x0; this.x1 = x1;
    this.y = opts.y ?? 480;
    this.h = opts.h ?? 60;
    this.gapW = opts.gapW ?? 92;
    this.startGap = opts.startGap ?? x1 - 100;
    this.speed = opts.speed ?? 130;
    this.trigger = opts.trigger ?? null;
    this.homing = opts.homing ?? true;
    this.reset();
  }
  reset() { this.gx = this.startGap; this.active = !this.trigger; }
  update(dt, g) {
    if (!this.active && this.trigger && aabb(g.player, this.trigger)) { this.active = true; AudioFX.rumble(); }
    if (!this.active) return;
    const target = clamp(g.player.x + g.player.w / 2, this.x0 + this.gapW / 2 + 4, this.x1 - this.gapW / 2 - 4);
    const d = target - this.gx;
    const step = clamp(d, -this.speed * dt, this.speed * dt);
    this.gx += step;
  }
  solids() {
    const gl = this.gx - this.gapW / 2, gr = this.gx + this.gapW / 2;
    const out = [];
    if (gl > this.x0 + 2) out.push(R(this.x0, this.y, gl - this.x0, this.h));
    if (gr < this.x1 - 2) out.push(R(gr, this.y, this.x1 - gr, this.h));
    return out;
  }
  kills() { return []; }
  draw() {
    for (const s of this.solids()) { if (!drawSolidSprite(s.x, s.y, s.w, s.h)) drawStoneRect(s.x, s.y, s.w, s.h); }
    const gl = this.gx - this.gapW / 2, gr = this.gx + this.gapW / 2;
    ctx.fillStyle = "#26262e";
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      ctx.moveTo(gl, this.y + i * 18);
      ctx.lineTo(gl + 7, this.y + i * 18 + 9);
      ctx.lineTo(gl, this.y + i * 18 + 18);
      ctx.moveTo(gr, this.y + i * 18);
      ctx.lineTo(gr - 7, this.y + i * 18 + 9);
      ctx.lineTo(gr, this.y + i * 18 + 18);
    }
    ctx.fill();
  }
}

class StaticSpikes {
  constructor(x, y, w, opts = {}) {
    this.x = x; this.y = y; this.w = w;
    this.size = opts.size ?? 26;
    this.dir = opts.dir ?? "up";
    this.reset();
  }
  reset() { this.revealed = MODE === 1; this.revealT = MODE === 1 ? 1 : 0; }
  update(dt, g) {
    // Pit spikes stay FULLY invisible (no tips peeking at the bottom or
    // screen edge) until the player actually falls into the pit airspace,
    // then erupt. Kill box is unchanged, so falling in still kills.
    if (this.revealed) { this.revealT = Math.min(1, this.revealT + dt * 9); return; }
    const pl = g.player, cx = pl.x + pl.w / 2;
    const overPit = cx > this.x - 10 && cx < this.x + this.w + 10;
    // Reveal only once the player has actually dropped INTO the pit, well
    // below the bridge/floor surface above it. The old threshold sat above
    // that surface, so normal hopping on the crack bridge revealed the pit
    // spikes while the player was still safely on top (user screenshot).
    const fellIn = this.dir === "up"
      ? (!pl.grounded && pl.y + pl.h > this.y - 4 && pl.vy > 120)
      : (!pl.grounded && pl.y < this.y + 4 && pl.vy < -120);
    if (overPit && fellIn) { this.revealed = true; markReveal(g, "pit-spikes"); AudioFX.pop(); }
  }
  solids() { return []; }
  kills() {
    if (this.dir === "up") return [R(this.x + 2, this.y - this.size + 2, this.w - 4, this.size)];
    return [R(this.x + 2, this.y - 2, this.w - 4, this.size)];
  }
  draw() {
    if (!this.revealed) return; // hidden: nothing peeks before the fall
    const rh = (this.size + 12) * Math.max(0.2, this.revealT);
    if (this.dir === "up") { // base slab under the spikes (pit floor)
      ctx.fillStyle = "#22384e"; ctx.fillRect(this.x - 4, this.y - 2, this.w + 8, 14);
      ctx.fillStyle = "rgba(170,225,255,.5)"; ctx.fillRect(this.x - 4, this.y - 2, this.w + 8, 3);
    }
    if (drawSpikesSprite(this.x, this.y, this.w, this.size + 12, rh, this.dir)) return;
    const n = Math.max(2, Math.round(this.w / 18)), sw = this.w / n;
    ctx.fillStyle = theme.ink;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const bx = this.x + i * sw;
      if (this.dir === "up") {
        ctx.moveTo(bx, this.y); ctx.lineTo(bx + sw / 2, this.y - this.size); ctx.lineTo(bx + sw, this.y);
      } else {
        ctx.moveTo(bx, this.y); ctx.lineTo(bx + sw / 2, this.y + this.size); ctx.lineTo(bx + sw, this.y);
      }
    }
    ctx.fill();
  }
}

class InvertZone {
  constructor(rect) { this.rect = rect; }
  reset() {}
  update(dt, g) { if (aabb(g.player, this.rect)) g.invertControls = true; }
  solids() { return []; }
  kills() { return []; }
  draw() {
    const r = this.rect, now = performance.now() / 1000;
    ctx.save();
    // pulsing translucent fill
    ctx.globalAlpha = 0.08 + Math.sin(now * 3.2) * 0.025;
    ctx.fillStyle = theme.accent;
    ctx.fillRect(r.x, r.y, r.w, r.h);
    // wavy animated edges (left/right)
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2.5;
    for (const ex of [r.x, r.x + r.w]) {
      ctx.beginPath();
      for (let y = r.y; y <= r.y + r.h; y += 8) {
        const xx = ex + Math.sin(y * 0.09 + now * 6) * 3.5;
        if (y === r.y) ctx.moveTo(xx, y); else ctx.lineTo(xx, y);
      }
      ctx.stroke();
    }
    // rotating invert sign artwork (code arrows are the fallback below)
    const cx = r.x + r.w / 2, cy = r.y + 62;
    const sign = SPRITES["trap-invert"];
    if (spriteReady(sign)) {
      ctx.translate(cx, cy);
      ctx.rotate(now * 2.4);
      ctx.globalAlpha = 0.92;
      ctx.drawImage(sign, -27, -27, 54, 54);
      ctx.restore();
      return;
    }
    const rad = 21;
    ctx.translate(cx, cy);
    ctx.rotate(now * 2.4);
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = theme.accent;
    ctx.fillStyle = theme.accent;
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    for (const flip of [0, Math.PI]) {
      ctx.save();
      ctx.rotate(flip);
      ctx.beginPath();
      ctx.arc(0, 0, rad, -0.35, Math.PI * 0.72);
      ctx.stroke();
      const ea = Math.PI * 0.72;
      const hx = Math.cos(ea) * rad, hy = Math.sin(ea) * rad;
      ctx.translate(hx, hy);
      ctx.rotate(ea + Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, -9); ctx.lineTo(7, 5); ctx.lineTo(-7, 5);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------- NEW TRAPS

class MovingPlatform {
  // ferries the player. Moves between (x,y) and (toX,toY) with easing + pause at ends.
  constructor(rect, opts = {}) {
    this.w = rect.w; this.h = rect.h;
    this.ax = rect.x; this.ay = rect.y;
    this.bx = opts.toX ?? rect.x; this.by = opts.toY ?? rect.y;
    this.speed = opts.speed ?? 80;
    this.phase = opts.phase ?? 0;
    this.pause = opts.pause ?? 0;
    this.reset();
  }
  reset() {
    const dist = Math.hypot(this.bx - this.ax, this.by - this.ay) || 1;
    this.travel = dist / this.speed;
    this.cycle = this.travel * 2 + this.pause * 2;
    this.t = this.phase * this.cycle;
    const p = this._posAt(this.t);
    this.px = p.x; this.py = p.y; this.dx = 0; this.dy = 0;
  }
  _posAt(t) {
    let u = ((t % this.cycle) + this.cycle) % this.cycle;
    let f;
    if (u < this.travel) f = u / this.travel;
    else if (u < this.travel + this.pause) f = 1;
    else if (u < this.travel * 2 + this.pause) f = 1 - (u - this.travel - this.pause) / this.travel;
    else f = 0;
    const e = easeInOut(f);
    return { x: lerp(this.ax, this.bx, e), y: lerp(this.ay, this.by, e) };
  }
  update(dt, g) {
    const prevx = this.px, prevy = this.py;
    this.t += dt;
    const p = this._posAt(this.t);
    this.px = p.x; this.py = p.y;
    this.dx = this.px - prevx; this.dy = this.py - prevy;
    const pl = g.player;
    const onTop = pl.vy >= -1 &&
      pl.x + pl.w > prevx + 2 && pl.x < prevx + this.w - 2 &&
      Math.abs((pl.y + pl.h) - prevy) <= 8;
    if (onTop) { pl.x += this.dx; pl.y += this.dy; }
  }
  solids() { return [R(this.px, this.py, this.w, this.h)]; }
  kills() { return []; }
  draw() {
    if (drawSlabSprite(SPRITES["plat-moving"], this.px, this.py, this.w)) return;
    drawStoneRect(this.px, this.py, this.w, this.h, { edge: "rgba(255,120,110,0.95)" });
    ctx.fillStyle = "rgba(244,244,245,0.8)";
    for (let i = 0; i < 3; i++)
      ctx.fillRect(this.px + this.w / 2 - 14 + i * 12, this.py + this.h / 2 - 1.5, 6, 3);
  }
}

class Conveyor {
  // a solid belt that pushes whoever stands on it. The sprite's own red
  // chevrons scroll (tiled with a moving offset) — no code-drawn arrows.
  constructor(rect, opts = {}) {
    this.rect = { ...rect };
    this.dir = opts.dir ?? 1;
    this.force = opts.force ?? 150;
    this.reset();
  }
  reset() { this.t = 0; }
  update(dt, g) {
    this.t += dt;
    const p = g.player, r = this.rect;
    const standing = p.grounded && Math.abs((p.y + p.h) - r.y) < 4 &&
      p.x + p.w > r.x && p.x < r.x + r.w;
    if (standing) p.x += this.dir * this.force * dt;
  }
  solids() { return [this.rect]; }
  kills() { return []; }
  draw() {
    const r = this.rect;
    const img = SPRITES["plat-conveyor"];
    if (!spriteReady(img)) { drawStoneRect(r.x, r.y, r.w, r.h, { top: "#2c2c34" }); return; }
    const inset = 6, sw = img.naturalWidth - inset * 2, sh = img.naturalHeight - inset * 2;
    const tileH = r.h + 14, tileW = tileH * sw / sh;
    const off = ((this.t * this.force) % tileW + tileW) % tileW;
    ctx.save();
    ctx.beginPath(); ctx.rect(r.x, r.y - 2, r.w, r.h + 2); ctx.clip();
    if (this.dir < 0) { ctx.translate(r.x + r.w / 2, 0); ctx.scale(-1, 1); ctx.translate(-(r.x + r.w / 2), 0); }
    for (let sx = r.x - tileW + off; sx < r.x + r.w; sx += tileW - 2)
      ctx.drawImage(img, inset, inset, sw, sh, sx, r.y - 4, tileW + 2, tileH);
    // dark end caps so the belt reads as a machine, not a floating strip
    ctx.fillStyle = "rgba(10,10,12,0.55)";
    ctx.fillRect(r.x, r.y - 2, 7, r.h + 2);
    ctx.fillRect(r.x + r.w - 7, r.y - 2, 7, r.h + 2);
    ctx.restore();
  }
}

class Spring {
  // non-solid bounce pad. preserves horizontal momentum for running spring-jumps.
  constructor(x, y, opts = {}) {
    this.x = x; this.y = y; this.w = opts.w ?? 50; this.h = opts.h ?? 14;
    this.power = opts.power ?? -980;
    this.reset();
  }
  reset() { this.c = 0; }
  update(dt, g) {
    this.c = Math.max(0, this.c - dt * 5);
    const p = g.player;
    const overX = p.x + p.w > this.x + 3 && p.x < this.x + this.w - 3;
    const bottom = p.y + p.h;
    if (overX && p.vy >= 0 && bottom >= this.y - 6 && bottom <= this.y + 40) {
      p.y = this.y - p.h;
      p.vy = this.power;
      p.grounded = false;
      this.c = 1;
      AudioFX.bounce();
      spawnDust(this.x + this.w / 2, this.y, 6);
    }
  }
  solids() { return []; }
  kills() { return []; }
  draw() {
    // One sprite + constant footprint: the separate "compressed" artwork
    // has a different design/width, so swapping to it made the spring
    // visibly change size and shape. Squash the same sprite instead —
    // same width always, height compresses smoothly and springs back.
    const springImg = SPRITES.spring;
    if (spriteReady(springImg)) {
      const base = this.y + this.h + 10;
      const bob = this.c > 0.01 ? 0 : Math.sin(performance.now() / 300) * 1.5;
      const sw = 42, sh = 62 * (1 - this.c * 0.45);
      ctx.drawImage(springImg, this.x + this.w / 2 - sw / 2, base - sh + bob, sw, sh);
      return;
    }
    const comp = this.c * 7;               // compression squash on bounce
    const baseY = this.y + this.h + 8;     // sits on the platform surface
    const topY = this.y + comp;            // top plate underside
    const cx = this.x + this.w / 2;
    // chevron arrows floating above: "this launches you up"
    const bob = Math.sin(performance.now() / 260) * 2.5;
    ctx.save();
    ctx.globalAlpha = 0.75;
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 3.5;
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    for (let i = 0; i < 2; i++) {
      const cy = this.y - 16 - i * 11 + bob;
      ctx.beginPath();
      ctx.moveTo(cx - 9, cy + 5); ctx.lineTo(cx, cy - 4); ctx.lineTo(cx + 9, cy + 5);
      ctx.stroke();
    }
    ctx.restore();
    // thick red coils with a darker under-stroke + bright highlight pass
    const coils = 3, inset = 8;
    const coilPath = () => {
      ctx.beginPath();
      const steps = coils * 2;
      for (let i = 0; i <= steps; i++) {
        const yy = lerp(baseY - 4, topY + 6, i / steps);
        const xx = this.x + (i % 2 === 0 ? inset : this.w - inset);
        if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
      }
    };
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.strokeStyle = theme.bloodDark; ctx.lineWidth = 7; coilPath(); ctx.stroke();
    ctx.strokeStyle = theme.accent; ctx.lineWidth = 4.5; coilPath(); ctx.stroke();
    ctx.save();
    ctx.globalAlpha = 0.55; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.6;
    ctx.translate(-1.2, -1.2); coilPath(); ctx.stroke();
    ctx.restore();
    // metal base plate with bolts
    ctx.fillStyle = theme.metal;
    roundRect(this.x - 2, baseY - 5, this.w + 4, 7, 2); ctx.fill();
    ctx.fillStyle = theme.ink;
    for (const bx of [this.x + 5, this.x + this.w - 5]) {
      ctx.beginPath(); ctx.arc(bx, baseY - 1.5, 1.8, 0, Math.PI * 2); ctx.fill();
    }
    // top launch plate
    ctx.fillStyle = theme.accent;
    roundRect(this.x - 2, topY - 2, this.w + 4, 8, 3); ctx.fill();
    ctx.save();
    ctx.globalAlpha = 0.35; ctx.fillStyle = "#ffffff";
    roundRect(this.x - 2, topY - 2, this.w + 4, 3, 2); ctx.fill();
    ctx.restore();
  }
}

class Saw {
  // spinning blade gliding along a polyline (ping-pong).
  constructor(path, opts = {}) {
    this.path = path.map((p) => ({ ...p }));
    this.r = opts.r ?? 22;
    this.speed = opts.speed ?? 130;
    this.reset();
  }
  reset() {
    this.seg = 0; this.dir = 1; this.f = 0; this.spin = 0; this.buzzT = 0;
    this.x = this.path[0].x; this.y = this.path[0].y;
  }
  update(dt, g) {
    this.spin += dt * 9;
    this.buzzT -= dt;
    if (g && g.player && this.buzzT <= 0) {
      const d = Math.hypot(g.player.x - this.x, g.player.y - this.y);
      if (d < 280) { this.buzzT = 0.17; AudioFX.sawBuzz(0.015 + 0.05 * (1 - d / 280)); }
    }
    if (this.path.length < 2) return;
    const a = this.path[this.seg];
    const b = this.path[this.seg + this.dir];
    if (!b) { this.dir *= -1; return; }
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    this.f += (this.speed * dt) / len;
    while (this.f >= 1) {
      this.f -= 1;
      this.seg += this.dir;
      if (this.seg + this.dir < 0 || this.seg + this.dir >= this.path.length) {
        this.dir *= -1;
      }
    }
    const a2 = this.path[this.seg], b2 = this.path[this.seg + this.dir] || a2;
    this.x = lerp(a2.x, b2.x, this.f);
    this.y = lerp(a2.y, b2.y, this.f);
  }
  solids() { return []; }
  kills() { return [R(this.x - this.r * 0.9, this.y - this.r * 0.9, this.r * 1.8, this.r * 1.8)]; }
  draw() {
    const rail = SPRITES["trap-saw-rail"];
    if (this.path.length > 1) { // rail the saw rides on, anchored at both ends
      ctx.save(); ctx.strokeStyle = "#5c6a7a"; ctx.lineWidth = 7; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(this.path[0].x, this.path[0].y);
      for (let i = 1; i < this.path.length; i++) ctx.lineTo(this.path[i].x, this.path[i].y);
      ctx.stroke(); ctx.strokeStyle = "rgba(190,232,255,.8)"; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = "#3d4a5c";
      for (const pt of [this.path[0], this.path[this.path.length - 1]]) {
        ctx.beginPath(); ctx.arc(pt.x, pt.y, 10, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    if (spriteReady(rail) && this.path.length > 1) {
      for (let i = 0; i < this.path.length - 1; i++) {
        const a = this.path[i], b = this.path[i + 1];
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        ctx.save();
        ctx.translate(a.x, a.y);
        ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
        ctx.globalAlpha = 0.9;
        for (let rx = 0; rx < len; rx += 62) ctx.drawImage(rail, rx, -13, 64, 26);
        ctx.restore();
      }
    }
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.spin);
    if (spriteReady(SPRITES["trap-saw"])) {
      const d = this.r * 2.2;
      ctx.drawImage(SPRITES["trap-saw"], -d / 2, -d / 2, d, d);
      ctx.restore();
      return;
    }
    ctx.fillStyle = theme.ink;
    const teeth = 10;
    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a0 = (i / teeth) * Math.PI * 2;
      const a1 = ((i + 0.5) / teeth) * Math.PI * 2;
      ctx.lineTo(Math.cos(a0) * this.r, Math.sin(a0) * this.r);
      ctx.lineTo(Math.cos(a1) * this.r * 0.74, Math.sin(a1) * this.r * 0.74);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = theme.paper;
    ctx.beginPath(); ctx.arc(0, 0, this.r * 0.26, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

class Laser {
  // telegraphed beam. off -> warn -> fire, cyclic.
  constructor(opts = {}) {
    this.x = opts.x; this.y = opts.y; this.len = opts.len ?? 400;
    this.vertical = opts.vertical ?? false;
    this.thick = opts.thick ?? 10;
    this.period = opts.period ?? 2.2;
    this.warn = opts.warn ?? 0.55;
    this.fire = opts.fire ?? 0.5;
    this.phase = opts.phase ?? 0;
    this.reset();
  }
  reset() { this.t = this.phase * this.period; this.fired = false; }
  update(dt) {
    this.t += dt;
    const st = this._state();
    if (st === "fire" && !this.fired) { AudioFX.laserZap(); this.fired = true; }
    if (st !== "fire") this.fired = false;
    if (st === "warn" && Math.random() < 0.06) AudioFX.beep();
  }
  _state() {
    const u = this.t % this.period;
    if (u < this.period - this.warn - this.fire) return "off";
    if (u < this.period - this.fire) return "warn";
    return "fire";
  }
  _beam() {
    // extend beyond nominal len so the beam truly reaches the floor/platform
    // surface (y=30 + len=418 ended at 448, exactly a standing player's top,
    // and strict AABB never overlapped -> bottom of beam did not kill)
    const ext = 40;
    return this.vertical
      ? R(this.x - this.thick / 2, this.y, this.thick, this.len + ext)
      : R(this.x, this.y - this.thick / 2, this.len + ext, this.thick);
  }
  solids() { return []; }
  kills() { return this._state() === "fire" ? [this._beam()] : []; }
  draw() {
    const st = this._state();
    const now = performance.now() / 1000;
    const b = this._beam();
    const ex = this.vertical ? this.x : this.x + b.w;   // impact end
    const ey = this.vertical ? this.y + b.h : this.y;
    // emitter nubs
    ctx.fillStyle = theme.metal;
    if (this.vertical) {
      ctx.fillRect(this.x - 8, this.y - 8, 16, 8);
      ctx.fillRect(this.x - 8, ey, 16, 8);
    } else {
      ctx.fillRect(this.x - 8, this.y - 8, 8, 16);
      ctx.fillRect(ex, this.y - 8, 8, 16);
    }
    if (spriteReady(SPRITES["trap-laser"])) {
      ctx.save();
      ctx.translate(this.x, this.y);
      if (this.vertical) ctx.rotate(Math.PI / 2);
      const ew = 46, eh = ew * SPRITES["trap-laser"].naturalHeight / SPRITES["trap-laser"].naturalWidth;
      ctx.drawImage(SPRITES["trap-laser"], -ew * 0.72, -eh / 2, ew, eh);
      ctx.restore();
    }
    const recv = SPRITES["trap-laser-receiver"];
    if (spriteReady(recv)) {
      ctx.save();
      ctx.translate(ex, ey);
      if (this.vertical) ctx.rotate(Math.PI / 2);
      const rw = 36, rh = rw * recv.naturalHeight / recv.naturalWidth;
      ctx.drawImage(recv, -rw * 0.28, -rh / 2, rw, rh);
      ctx.restore();
    }
    if (st === "off") return;
    ctx.save();
    if (st === "warn") {
      // charging: dashed guide + growing charge glow at the emitter lens
      const u = this.t % this.period;
      const charge = clamp((u - (this.period - this.warn - this.fire)) / this.warn, 0, 1);
      ctx.globalAlpha = 0.35 + charge * 0.4;
      ctx.strokeStyle = theme.danger;
      ctx.setLineDash([8, 8]);
      ctx.lineDashOffset = -now * 60;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(this.x, this.y); ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.setLineDash([]);
      const cg = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, 10 + charge * 22);
      cg.addColorStop(0, "rgba(255,240,230," + (0.5 + charge * 0.5) + ")");
      cg.addColorStop(0.35, "rgba(255,60,40," + (0.45 + charge * 0.4) + ")");
      cg.addColorStop(1, "rgba(225,6,0,0)");
      ctx.globalAlpha = 1;
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.arc(this.x, this.y, 10 + charge * 22, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      return;
    }
    // ---- fire: layered professional beam ----
    const flick = 0.85 + Math.sin(now * 47) * 0.08 + Math.sin(now * 91) * 0.07;
    const layer = (half, color, alpha) => {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      if (this.vertical) ctx.fillRect(this.x - half, this.y, half * 2, b.h);
      else ctx.fillRect(this.x, this.y - half, b.w, half * 2);
    };
    layer(this.thick * 1.5 * flick, "rgba(225,6,0,0.16)", 1);          // outer glow
    layer(this.thick * 0.95 * flick, "rgba(255,30,10,0.38)", 1);       // mid glow
    layer(this.thick * 0.55, "#ff1e0a", 0.95);                          // red body
    layer(this.thick * 0.30, "#ff7a4d", 0.95);                          // hot inner
    layer(Math.max(1.4, this.thick * 0.14), "#fff4ec", 1);              // white-hot core
    // energy pulses traveling along the beam
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = "#ffd9c9";
    const beamLen = this.vertical ? b.h : b.w;
    for (let i = 0; i < 5; i++) {
      const f = ((now * 1.9 + i / 5) % 1);
      const px = this.vertical ? this.x : this.x + f * beamLen;
      const py = this.vertical ? this.y + f * beamLen : this.y;
      const pr = 3.2 + Math.sin(f * Math.PI) * 2.4;
      const pg = ctx.createRadialGradient(px, py, 0, px, py, pr * 2.6);
      pg.addColorStop(0, "rgba(255,244,236,0.95)");
      pg.addColorStop(0.4, "rgba(255,90,50,0.55)");
      pg.addColorStop(1, "rgba(225,6,0,0)");
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.arc(px, py, pr * 2.6, 0, Math.PI * 2); ctx.fill();
    }
    // impact glow + sparks where the beam lands
    const ig = ctx.createRadialGradient(ex, ey, 0, ex, ey, 34 * flick);
    ig.addColorStop(0, "rgba(255,244,236,0.95)");
    ig.addColorStop(0.3, "rgba(255,70,40,0.75)");
    ig.addColorStop(1, "rgba(225,6,0,0)");
    ctx.globalAlpha = 1;
    ctx.fillStyle = ig;
    ctx.beginPath(); ctx.arc(ex, ey, 34 * flick, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,170,120,0.9)";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + Math.sin(now * 23 + i * 2.7) * 0.5;
      const r0 = 5, r1 = 13 + ((now * 90 + i * 17) % 14);
      ctx.beginPath();
      ctx.moveTo(ex + Math.cos(a) * r0, ey + Math.sin(a) * r0);
      ctx.lineTo(ex + Math.cos(a) * r1, ey + Math.sin(a) * r1);
      ctx.stroke();
    }
    // emitter lens flare
    const lg = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, 20 * flick);
    lg.addColorStop(0, "rgba(255,244,236,0.95)");
    lg.addColorStop(0.4, "rgba(255,60,40,0.6)");
    lg.addColorStop(1, "rgba(225,6,0,0)");
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.arc(this.x, this.y, 20 * flick, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

class Teleporter {
  // step in A -> appear at B (and back if twoWay).
  constructor(ax, ay, bx, by, opts = {}) {
    const w = opts.w ?? 30, h = opts.h ?? 48;
    this.a = R(ax, ay, w, h);
    this.b = R(bx, by, w, h);
    this.twoWay = opts.twoWay ?? true;
    this.reset();
  }
  reset() { this.cool = 0; this.t = 0; }
  update(dt, g) {
    this.t += dt;
    this.cool = Math.max(0, this.cool - dt);
    if (this.cool > 0) return;
    const p = g.player;
    const warp = (from, to) => {
      spawnPoof(from.x + from.w / 2, from.y + from.h / 2);
      p.x = to.x + to.w / 2 - p.w / 2;
      p.y = to.y + to.h - p.h;
      p.vx = 0;
      this.cool = 0.45;
      AudioFX.portal();
      spawnPoof(to.x + to.w / 2, to.y + to.h / 2);
    };
    if (aabb(p, this.a)) warp(this.a, this.b);
    else if (this.twoWay && aabb(p, this.b)) warp(this.b, this.a);
  }
  solids() { return []; }
  kills() { return []; }
  _portal(r) {
    const portalImg = SPRITES["portal" + (1 + Math.floor(this.t * 7) % 4)];
    if (spriteReady(portalImg)) {
      const pulse = 1 + Math.sin(this.t * 4) * 0.03;
      const dw = r.w * 1.9 * pulse, dh = dw * portalImg.naturalHeight / portalImg.naturalWidth;
      ctx.save();
      ctx.globalAlpha = 0.92 + Math.sin(this.t * 4) * 0.08;
      ctx.drawImage(portalImg, r.x + r.w / 2 - dw / 2, r.y + r.h - dh, dw, dh);
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.translate(r.x + r.w / 2, r.y + r.h / 2);
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, r.w / 2, r.h / 2, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.ellipse(0, 0, r.w / 2 - 2, r.h / 2 - 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.7;
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const a = this.t * 2 + i * 2.1;
      ctx.beginPath();
      ctx.ellipse(0, 0, (r.w / 2 - 4) * (0.4 + 0.2 * i), (r.h / 2 - 4) * (0.4 + 0.2 * i), a, 0, Math.PI * 1.4);
      ctx.stroke();
    }
    ctx.restore();
  }
  draw() { this._portal(this.a); if (this.twoWay) this._portal(this.b); else this._portal(this.b); }
}

class Button {
  // floor switch. sets g.flags[key]. momentary or latching.
  constructor(x, y, key, opts = {}) {
    this.x = x; this.y = y; this.w = opts.w ?? 44; this.h = 10;
    this.key = key;
    this.momentary = opts.momentary ?? false;
    this.reset();
  }
  reset() { this.pressed = false; this.dip = 0; }
  update(dt, g) {
    const hit = R(this.x, this.y - 8, this.w, this.h + 12);
    const on = aabb(g.player, hit);
    if (this.momentary) {
      if (on && !this.pressed) AudioFX.buttonPress();
      if (!on && this.pressed) AudioFX.buttonRelease();
      this.pressed = on;
    }
    else if (on) { if (!this.pressed) AudioFX.buttonPress(); this.pressed = true; }
    g.flags[this.key] = this.pressed;
    this.dip = clamp(this.dip + (this.pressed ? 1 : -1) * dt * 8, 0, 1);
  }
  solids() { return []; }
  kills() { return []; }
  draw() {
    const img = SPRITES[this.pressed ? "trap-button-pressed" : "trap-button"];
    if (spriteReady(img)) {
      // natural aspect, anchored on the floor line (was wide + squashed)
      const dw = this.w + 14, dh = dw * img.naturalHeight / img.naturalWidth;
      ctx.drawImage(img, 5, 5, img.naturalWidth - 10, img.naturalHeight - 10,
        this.x + this.w / 2 - dw / 2, this.y + 12 - dh + this.dip * 2, dw, dh);
      return;
    }
    ctx.fillStyle = theme.metal;
    ctx.fillRect(this.x + 4, this.y + 4, this.w - 8, this.h);
    ctx.fillStyle = this.pressed ? theme.accent : theme.ink;
    roundRect(this.x, this.y + this.dip * 5, this.w, 7, 3); ctx.fill();
  }
}

class Gate {
  // solid when closed; slides into the ceiling when its flag opens it.
  constructor(rect, key, opts = {}) {
    this.rect = { ...rect };
    this.key = key;
    this.invert = opts.invert ?? false;
    this.reset();
  }
  reset() { this.open = 0; this.wasMoving = false; }
  update(dt, g) {
    let want = !!g.flags[this.key];
    if (this.invert) want = !want;
    const before = this.open;
    this.open = clamp(this.open + (want ? 1 : -1) * dt * 4, 0, 1);
    const moving = this.open !== before;
    if (moving && !this.wasMoving) AudioFX.gateSlide();
    this.wasMoving = moving;
  }
  _cur() {
    const r = this.rect;
    const shift = this.open * (r.h + 4);
    return R(r.x, r.y - shift, r.w, r.h);
  }
  solids() { return this.open > 0.92 ? [] : [this._cur()]; }
  kills() { return []; }
  draw() {
    const c = this._cur();
    if (spriteReady(SPRITES["plat-ice"])) {
      ctx.save();
      ctx.beginPath(); ctx.rect(c.x - 4, c.y, c.w + 8, c.h); ctx.clip();
      const img = SPRITES["plat-ice"];
      const dw = c.w * 1.5, dh = dw * img.naturalHeight / img.naturalWidth;
      for (let ty = c.y + c.h - dh; ty > c.y - dh; ty -= dh - 2)
        ctx.drawImage(img, 5, 5, img.naturalWidth - 10, img.naturalHeight - 10,
          c.x + c.w / 2 - dw / 2, ty, dw, dh);
      const capW = c.w * 1.7;
      const topCap = null, botCap = null;
      if (spriteReady(topCap)) ctx.drawImage(topCap, c.x + c.w / 2 - capW / 2, c.y - 4, capW, capW * topCap.naturalHeight / topCap.naturalWidth);
      if (spriteReady(botCap)) { const bh = capW * botCap.naturalHeight / botCap.naturalWidth; ctx.drawImage(botCap, c.x + c.w / 2 - capW / 2, c.y + c.h - bh + 4, capW, bh); }
      ctx.restore();
      return;
    }
    drawStoneRect(c.x, c.y, c.w, c.h, { edge: "rgba(237,10,6,0.8)" });
    ctx.fillStyle = theme.accent;
    for (let i = 0; i < 3; i++) ctx.fillRect(c.x + c.w / 2 - 2, c.y + 10 + i * (c.h / 3), 4, c.h / 6);
  }
}

class BlinkPlatform {
  // solid platform that phases in and out on a timer.
  constructor(rect, opts = {}) {
    this.rect = { ...rect };
    this.period = opts.period ?? 1.8;
    this.onFrac = opts.onFrac ?? 0.5;
    this.phase = opts.phase ?? 0;
    this.reset();
  }
  reset() { this.t = this.phase * this.period; }
  update(dt) { this.t += dt; }
  _on() { return (this.t % this.period) < this.period * this.onFrac; }
  solids() { return this._on() ? [this.rect] : []; }
  kills() { return []; }
  draw() {
    const on = this._on();
    const r = this.rect;
    if (on) {
      if (!drawSlabSprite(SPRITES["plat-ice"], r.x, r.y, r.w, { alpha: 0.96 }))
        drawStoneRect(r.x, r.y, r.w, r.h, { edge: "rgba(160,220,255,0.9)" });
    } else if (spriteReady(SPRITES["plat-ice"])) {
      drawSlabSprite(SPRITES["plat-ice"], r.x, r.y, r.w, { alpha: 0.16 });
    } else {
      ctx.save();
      ctx.globalAlpha = 0.18;
      ctx.strokeStyle = theme.ink;
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 2;
      roundRect(r.x, r.y, r.w, r.h, 4); ctx.stroke();
      ctx.restore();
    }
  }
}

class Pendulum {
  // swinging spiked bob mounted at (px,py).
  constructor(px, py, opts = {}) {
    this.px = px; this.py = py;
    this.len = opts.len ?? 380;
    this.amp = opts.amp ?? 0.85;
    this.speed = opts.speed ?? 1.6;
    this.r = opts.r ?? 18;
    this.phase = opts.phase ?? 0;
    this.reset();
  }
  reset() { this.t = this.phase; }
  update(dt) { this.t += dt; }
  _ang() { return Math.sin(this.t * this.speed) * this.amp; }
  _bob() { const a = this._ang(); return { x: this.px + Math.sin(a) * this.len, y: this.py + Math.cos(a) * this.len }; }
  solids() { return []; }
  kills() { const b = this._bob(); return [R(b.x - this.r * 1.45, b.y - this.r * 2.0, this.r * 2.9, this.r * 3.45)]; }
  draw() {
    const b = this._bob();
    ctx.strokeStyle = theme.metal;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(this.px, this.py); ctx.lineTo(b.x, b.y); ctx.stroke();
    const mount = SPRITES["trap-pendulum-mount"];
    if (spriteReady(mount)) {
      const mw = 56, mh = mw * mount.naturalHeight / mount.naturalWidth;
      ctx.drawImage(mount, this.px - mw / 2, this.py - 14, mw, mh);
    } else {
      ctx.fillStyle = theme.ink;
      ctx.beginPath(); ctx.arc(this.px, this.py, 5, 0, Math.PI * 2); ctx.fill();
    }
    // axe head sprite, aligned with swing angle
    if (spriteReady(SPRITES["trap-pendulum"])) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(this._ang());
      const dw = this.r * 3.4, dh = dw * SPRITES["trap-pendulum"].naturalHeight / SPRITES["trap-pendulum"].naturalWidth;
      ctx.drawImage(SPRITES["trap-pendulum"], -dw / 2, -dh * 0.62, dw, dh);
      ctx.restore();
      return;
    }
    // spiked bob
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.fillStyle = theme.ink;
    const teeth = 8;
    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a0 = (i / teeth) * Math.PI * 2;
      const a1 = ((i + 0.5) / teeth) * Math.PI * 2;
      ctx.lineTo(Math.cos(a0) * this.r, Math.sin(a0) * this.r);
      ctx.lineTo(Math.cos(a1) * this.r * 0.7, Math.sin(a1) * this.r * 0.7);
    }
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

class Turret {
  // fires fireballs horizontally on a timer. Sprite is drawn at a size
  // that keeps two stacked turrets (42px apart in level 18) from merging
  // into one blob, fully inside the right edge, muzzle at the shot spawn.
  constructor(x, y, opts = {}) {
    this.x = x; this.y = y;
    this.dir = opts.dir ?? -1;
    this.period = opts.period ?? 1.6;
    this.speed = opts.speed ?? 260;
    this.phase = opts.phase ?? 0;
    this.r = opts.r ?? 7;
    this.reset();
  }
  reset() { this.t = this.phase * this.period; this.shots = []; this.flash = 0; }
  muzzleX() { return this.x + this.dir * 34; }
  update(dt) {
    this.t += dt;
    this.flash = Math.max(0, this.flash - dt * 6);
    if (this.t >= this.period) {
      this.t -= this.period;
      this.shots.push({ x: this.muzzleX(), y: this.y });
      this.flash = 1;
      AudioFX.fireball();
    }
    for (const s of this.shots) s.x += this.dir * this.speed * dt;
    this.shots = this.shots.filter((s) => s.x > -30 && s.x < W + 30);
  }
  solids() { return []; }
  kills() { const rr = Math.max(this.r, 13); return this.shots.map((s) => R(s.x - rr, s.y - rr, rr * 2, rr * 2)); }
  draw() {
    if (spriteReady(SPRITES["trap-turret"])) {
      const img = SPRITES["trap-turret"];
      const dw = 52, dh = dw * img.naturalHeight / img.naturalWidth;
      ctx.save();
      ctx.translate(this.x, this.y);
      if (this.dir > 0) ctx.scale(-1, 1); // sprite cannon faces left
      // cannon mouth sits at local x=-34 (the muzzle), body extends right
      // but stays on-screen: x=942 -> sprite spans ~908..960
      ctx.drawImage(img, 4, 4, img.naturalWidth - 8, img.naturalHeight - 8,
        -34, -dh / 2, dw, dh);
      if (this.flash > 0) {
        ctx.globalAlpha = this.flash * 0.85;
        const fg = ctx.createRadialGradient(-36, 0, 0, -36, 0, 20);
        fg.addColorStop(0, "rgba(255,240,220,0.95)");
        fg.addColorStop(0.4, "rgba(255,110,40,0.7)");
        fg.addColorStop(1, "rgba(225,6,0,0)");
        ctx.fillStyle = fg;
        ctx.beginPath(); ctx.arc(-36, 0, 20, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    } else {
      ctx.fillStyle = theme.metal;
      ctx.fillRect(this.x - (this.dir < 0 ? 4 : 14), this.y - 11, 18, 22);
      ctx.fillRect(this.x + (this.dir < 0 ? -14 : 6), this.y - 4, 10, 8);
    }
    for (const s of this.shots) {
      const fbFrame = SPRITES["fireball" + (1 + Math.floor(performance.now() / 90 + Math.abs(s.x) / 40) % 4)];
      if (spriteReady(fbFrame)) {
        const dw = 52, dh = dw * fbFrame.naturalHeight / fbFrame.naturalWidth;
        ctx.save();
        ctx.translate(s.x, s.y);
        if (this.dir < 0) ctx.scale(-1, 1); // sprite orb leads to the right
        // flickering fire glow + ember trail behind the orb
        const fl = 0.85 + Math.sin(performance.now() / 45 + s.x * 0.05) * 0.15;
        const gg = ctx.createRadialGradient(0, 0, 0, 0, 0, 26 * fl);
        gg.addColorStop(0, "rgba(255,180,90,0.55)");
        gg.addColorStop(0.5, "rgba(255,80,30,0.28)");
        gg.addColorStop(1, "rgba(225,6,0,0)");
        ctx.fillStyle = gg;
        ctx.beginPath(); ctx.arc(0, 0, 26 * fl, 0, Math.PI * 2); ctx.fill();
        ctx.drawImage(fbFrame, -dw * 0.72, -dh / 2, dw, dh);
        ctx.restore();
        if (Math.random() < 0.7)
          spawnParticle(s.x - this.dir * 16, s.y + rand(-5, 5), -this.dir * rand(20, 70), rand(-36, 10),
            rand(1.6, 3.4), rand(0.2, 0.42), Math.random() < 0.5 ? "#ff7a2a" : "#ffb347", false);
      } else {
        ctx.fillStyle = theme.danger;
        ctx.beginPath(); ctx.arc(s.x, s.y, this.r, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}

// ---------------------------------------------------------------- door
function drawDoorShape(x, y, w, h, color = null, frame = 0) {
  const accent = color || theme.door;
  const pulse = 0.5 + Math.sin(performance.now() / 420) * 0.5;
  const arch = (inset) => {
    ctx.beginPath();
    ctx.moveTo(x + inset, y + h);
    ctx.lineTo(x + inset, y + 14);
    ctx.quadraticCurveTo(x + inset, y + inset, x + w / 2, y + inset);
    ctx.quadraticCurveTo(x + w - inset, y + inset, x + w - inset, y + 14);
    ctx.lineTo(x + w - inset, y + h);
    ctx.closePath();
  };
  ctx.save();
  // soft outer glow, gently pulsing (pre-rendered-style radial gradient, no shadowBlur)
  const glow = ctx.createRadialGradient(x + w / 2, y + h / 2, 4, x + w / 2, y + h / 2, w * 1.15);
  glow.addColorStop(0, `rgba(225,6,0,${0.28 + pulse * 0.22})`);
  glow.addColorStop(1, "rgba(225,6,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(x - w * 0.7, y - h * 0.25, w * 2.4, h * 1.5);
  const doorImg = SPRITES["door" + (clamp(frame, 0, 3) + 1)];
  const useImg = spriteReady(doorImg) ? doorImg : SPRITES.door;
  if (spriteReady(useImg)) {
    const dh = h * 1.48, dw = dh * useImg.naturalWidth / useImg.naturalHeight;
    ctx.drawImage(useImg, x + w / 2 - dw / 2, y + h - dh, dw, dh);
    ctx.restore();
    return;
  }
  ctx.fillStyle = "#0a0a0c";
  arch(0); ctx.fill();
  // glowing red frame
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  arch(1.5); ctx.stroke();
  // inner panel lines
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 1.6;
  arch(6); ctx.stroke();
  ctx.globalAlpha = 1;
  // light slit down the middle (something is behind this door)
  const grad = ctx.createLinearGradient(x + w / 2 - 4, 0, x + w / 2 + 4, 0);
  grad.addColorStop(0, "rgba(225,6,0,0)");
  grad.addColorStop(0.5, `rgba(255,70,50,${0.55 + pulse * 0.35})`);
  grad.addColorStop(1, "rgba(225,6,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(x + w / 2 - 4, y + 12, 8, h - 12);
  // skull emblem above the slit
  const sx = x + w / 2, sy = y + 17;
  ctx.fillStyle = "#f4f4f5";
  ctx.beginPath(); ctx.arc(sx, sy, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(sx - 3.5, sy + 3, 7, 4.5);
  ctx.fillStyle = "#0a0a0c";
  ctx.beginPath();
  ctx.arc(sx - 2.8, sy + 0.5, 1.9, 0, Math.PI * 2);
  ctx.arc(sx + 2.8, sy + 0.5, 1.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(sx - 2.8, sy + 0.5, 0.9, 0, Math.PI * 2);
  ctx.arc(sx + 2.8, sy + 0.5, 0.9, 0, Math.PI * 2);
  ctx.fill();
  // handle
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(x + w - 9, y + h / 2 + 8, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

class FakeDoor {
  constructor(x, y, opts = {}) {
    this.x = x; this.y = y; this.w = 38; this.h = 64;
    this.reset();
  }
  reset() { this.sprung = false; this.out = 0; this.rate = 1; }
  update(dt, g) {
    if (!this.sprung) {
      const p = g.player;
      const info = revealInfo(p, this.x + this.w / 2, { lead: 0.19, minDist: 24, maxDist: 92 });
      const sameBand = Math.abs((p.y + p.h) - (this.y + this.h)) < 90;
      if (aabb(p, R(this.x - 2, this.y, this.w + 4, this.h)) || (MODE === 2 && info.near && sameBand && p.grounded)) {
        this.sprung = true; this.rate = info.rate; markReveal(g, "fake-door");
        AudioFX.laugh();
      }
    }
    if (this.sprung) this.out = clamp(this.out + 16 * this.rate * dt, 0, 1);
  }
  solids() { return []; }
  kills() { return this.out > 0.01 ? [R(this.x - 6, this.y, this.w + 12, this.h)] : []; }
  draw() {
    const side = SPRITES["trap-side-spikes"];
    if (this.out > 0.01 && spriteReady(side)) {
      const sw = 38, sh = sw * side.naturalHeight / side.naturalWidth;
      const slide = (1 - this.out) * 26;
      ctx.drawImage(side, this.x - sw + 8 + slide, this.y + this.h - sh, sw, sh);
      ctx.save();
      ctx.translate(this.x + this.w - 8 - slide, 0); ctx.scale(-1, 1);
      ctx.drawImage(side, -sw, this.y + this.h - sh, sw, sh);
      ctx.restore();
      drawDoorShape(this.x, this.y, this.w, this.h);
      return;
    }
    drawDoorShape(this.x, this.y, this.w, this.h);
    if (this.out > 0.01) {
      const n = 4;
      ctx.fillStyle = theme.ink;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const by = this.y + this.h - i * (this.h / n);
        const len = 30 * this.out;
        ctx.moveTo(this.x + 4, by);
        ctx.lineTo(this.x - len, by - this.h / n / 2);
        ctx.lineTo(this.x + 4, by - this.h / n);
        ctx.moveTo(this.x + this.w - 4, by);
        ctx.lineTo(this.x + this.w + len, by - this.h / n / 2);
        ctx.lineTo(this.x + this.w - 4, by - this.h / n);
      }
      ctx.fill();
    }
  }
}

class Door {
  constructor(positions, opts = {}) {
    this.positions = positions.map((p) => ({ ...p }));
    this.fleeDist = opts.fleeDist ?? 110;
    this.hidden = opts.hidden ?? false;      // real door stays invisible...
    this.revealNear = opts.revealNear ?? null; // ...until you jump near the fake one
    this.w = 38; this.h = 64;
    this.reset();
  }
  reset() { this.i = 0; this.poofT = 0; this.opening = false; this.openT = 0; this.revealed = !this.hidden; }
  startOpening() { this.opening = true; this.openT = 0; AudioFX.doorCreak(); }
  get pos() { return this.positions[this.i]; }
  update(dt, g) {
    this.poofT = Math.max(0, this.poofT - dt);
    if (!this.revealed) {
      const p = g.player, cx = p.x + p.w / 2;
      // logic: the fake door is the only one you see; jumping beside it
      // (checking what's above/around it) makes the real door materialise.
      if (!p.grounded && p.vy < -60 && this.revealNear !== null && Math.abs(cx - this.revealNear) < 320) {
        this.revealed = true; this.poofT = 0.3;
        spawnPoof(this.pos.x + this.w / 2, this.pos.y + this.h / 2);
        AudioFX.poof(); AudioFX.laugh();
      }
    }
    if (this.opening) this.openT += dt;
    if (this.i < this.positions.length - 1) {
      const p = g.player;
      const dx = (p.x + p.w / 2) - (this.pos.x + this.w / 2);
      const dy = (p.y + p.h / 2) - (this.pos.y + this.h / 2);
      if (Math.hypot(dx, dy) < this.fleeDist) {
        spawnPoof(this.pos.x + this.w / 2, this.pos.y + this.h / 2);
        this.i++;
        this.poofT = 0.25;
        spawnPoof(this.pos.x + this.w / 2, this.pos.y + this.h / 2);
        AudioFX.poof();
        if (this.i === this.positions.length - 1) AudioFX.laugh();
      }
    }
  }
  playerWins(p) {
    const r = R(this.pos.x + 6, this.pos.y + 6, this.w - 12, this.h - 6);
    return this.revealed && this.i === this.positions.length - 1 && aabb(p, r);
  }
  draw() {
    if (!this.revealed) return; // hidden: no door, no marker, nothing
    const s = this.poofT > 0 ? 1 + this.poofT * 1.2 : 1;
    ctx.save();
    ctx.translate(this.pos.x + this.w / 2, this.pos.y + this.h);
    ctx.scale(s, s);
    ctx.translate(-(this.w / 2), -this.h);
    const frame = !this.opening ? 0 : this.openT < 0.14 ? 0 : this.openT < 0.32 ? 1 : this.openT < 0.52 ? 2 : 3;
    drawDoorShape(0, 0, this.w, this.h, null, frame);
    ctx.restore();
  }
}

// ================================================================ ICE TRAPS (Mode 2)
// Same trap contract as Mode 1: update(dt,g), solids(), kills(), draw().

class IceCrack {
  // thin ice: cracks under your feet, then drops. Big player breaks it instantly.
  constructor(rect, opts = {}) { this.rect = { ...rect, kind: "glass" }; this.delay = opts.delay ?? 0.42; this.breakBig = opts.breakBig ?? false; this.reset(); }
  reset() { this.t = 0; this.state = "idle"; this.dy = 0; this.vy = 0; }
  update(dt, g) {
    const p = g.player;
    if (this.state === "idle") {
      const standing = p.grounded && Math.abs((p.y + p.h) - this.rect.y) < 6 && p.x + p.w > this.rect.x && p.x < this.rect.x + this.rect.w;
      if (standing) {
        this.t += dt * ((p.scale || 1) > 1.2 ? 10 : (p.scale||1) < 0.8 ? 0.55 : 1.35);
        if (Math.random() < dt * 10) spawnCrumble(p.x + p.w / 2, this.rect.y + 4, 2, 26);
        if (this.t > 0.12 && !this._creaked) { this._creaked = true; AudioFX.rumble(); }
        if (this.t >= this.delay) { this.state = "fall"; AudioFX.crumble(); g.shake(4, 0.18); }
      } else this.t = Math.max(0, this.t - dt * 2.2); // airborne: cracks settle -> hopping is the only way
    } else if (this.state === "fall") {
      this.vy += 2400 * dt; this.dy += this.vy * dt;
      if (this.dy > 700) this.state = "gone";
    }
  }
  solids() { return this.state === "idle" ? [this.rect] : []; }
  kills() { return []; }
  draw() {
    if (this.state === "gone") return;
    const r = this.rect, ox = this.state === "idle" && this.t > 0.1 ? rand(-1.6, 1.6) : 0;
    if (this.state === "idle") { // tapered ice posts under both ends: a bridge, not a floating slab
      ctx.fillStyle = "rgba(140,205,240,.85)";
      for (const px of [r.x + 10, r.x + r.w - 10]) {
        ctx.beginPath(); ctx.moveTo(px - 13, r.y + 30); ctx.lineTo(px + 13, r.y + 30);
        ctx.lineTo(px + 4, r.y + 118); ctx.lineTo(px - 4, r.y + 118); ctx.closePath(); ctx.fill();
      }
    }
    if (!drawTiledSprite(SPRITES["plat-crack"], r.x + ox, r.y + this.dy, r.w, Math.max(r.h, 34), 60))
      drawStoneRect(r.x + ox, r.y + this.dy, r.w, r.h, { edge: "rgba(170,225,255,0.95)" });
    if (this.t > 0.05) drawCracks(r.x + ox, r.y + this.dy, r.w, Math.min(r.h, 40), clamp(this.t / this.delay, 0, 1));
  }
}

function drawIceCeiling(cx, w, decoys = true) {
  // One ice-rock mass hanging from above the screen. The plat-ice sprite
  // already ends in a jagged icicle underside, so it is drawn tall enough
  // that only that natural jagged edge shows — NO added teeth polygon and
  // NO horizontal bar (the old bar read as a grey shelf with icicles
  // glued under it: "ice on top of ice", user screenshot). Icicle tops
  // sit at y=26, embedded inside the mass body above its jagged edge.
  const x = cx - w / 2;
  if (!drawTiledSprite(SPRITES["plat-ice"], x, -62, w, 118, 118))
    drawStoneRect(x, -62, w, 118);
  // soft shadow gradient under the mass, fading out (no hard line)
  const grad = ctx.createLinearGradient(0, 34, 0, 86);
  grad.addColorStop(0, "rgba(6,24,40,.34)");
  grad.addColorStop(1, "rgba(6,24,40,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(x - 6, 34, w + 12, 52);
  if (!decoys) return;
  // Decoy icicles: SAME sprite, size and embed depth as the real trap.
  const img = SPRITES.icicle;
  for (const dx of [-62, 0, 62]) {
    if (spriteReady(img)) { const h = 72, iw = h * img.naturalWidth / img.naturalHeight;
      ctx.drawImage(img, cx + dx - iw / 2, 26, iw, h); }
  }
}
class IceOverhang {
  constructor(x, w = 200) { this.x = x; this.w = w; }
  update() {} solids() { return [R(this.x - this.w / 2, -46, this.w, 100)]; } kills() { return []; }
  draw() { drawIceCeiling(this.x, this.w, true); }
}
class Icicle {
  constructor(x, y, floorY = 480, opts = {}) { this.x = x; this.y0 = y; this.floorY = floorY; this.range = opts.range ?? 95; this.bait = opts.bait ?? false; this.shakeTime = opts.shakeTime ?? 0.45; this.arch = opts.arch ?? true; this.reset(); }
  reset() { this.state = "idle"; this.t = 0; this.y = this.y0; this.vy = 0; this.shakeNow = this.shakeTime; }
  update(dt, g) {
    const p = g.player;
    const cx = p.x + p.w / 2;
    // Predicted-intercept reveal: shake starts when time-to-arrival equals
    // shake + fall time, so a rusher arrives exactly as it lands. Faster
    // approach => earlier trigger point and shorter shake; stopping or
    // backtracking lets it land harmlessly in front of you.
    const fallTime = Math.sqrt(2 * Math.max(60, this.floorY - 64 - this.y0) / 2600);
    const info = revealInfo(p, this.x, { lead: 1, minDist: 0, maxDist: 9999, minSpeed: this.bait ? 130 : 35 });
    this.shakeNow = clamp(this.shakeTime * 190 / Math.max(120, Math.abs(p.vx)), 0.13, this.shakeTime);
    const intercept = p.grounded && info.closing > (this.bait ? 130 : 35) &&
      info.dx > 0 && info.tta <= this.shakeNow + fallTime && p.y > this.y0;
    const slowTrigger = !this.bait && Math.abs(cx - this.x) < this.range && p.y > this.y0;
    if (this.state === "idle" && (intercept || slowTrigger)) {
      this.state = "shake"; markReveal(g, "icicle"); AudioFX.rumble();
    }
    else if (this.state === "shake") { this.t += dt; if (this.t >= this.shakeNow) { this.state = "fall"; } }
    else if (this.state === "fall") {
      this.vy += 2600 * dt; this.y += this.vy * dt;
      if (this.y + 64 >= this.floorY) { this.state = "landed"; this.t = 0; AudioFX.slam(); spawnCrumble(this.x, this.floorY, 10, 30); g.shake(3, 0.14); }
    } else if (this.state === "landed") { this.t += dt; if (this.t > 0.6) this.state = "gone"; }
  }
  solids() { return []; }
  kills() { return (this.state === "fall"||this.state==="landed") ? [R(this.x - 9, this.y + 8, 18, 56)] : []; }
  draw() {
    if (this.state === "gone") return; // idle: hangs visible, identical to decoys
    // Own ceiling mass + side decoys when no IceOverhang was placed, so a
    // bait icicle never hangs from empty air. Drawn first; the real icicle
    // (center) is embedded into it exactly like the decoys.
    if (this.arch && this.y0 <= 44) {
      drawIceCeiling(this.x, 210, false);
      const dimg = SPRITES.icicle;
      if (spriteReady(dimg)) { const h = 72, iw = h * dimg.naturalWidth / dimg.naturalHeight;
        for (const dx of [-62, 62]) ctx.drawImage(dimg, this.x + dx - iw / 2, 26, iw, h); }
    }
    const ox = this.state === "shake" ? rand(-2.4, 2.4) : 0;
    const img = SPRITES.icicle;
    if (spriteReady(img)) { const h = 72, w = h * img.naturalWidth / img.naturalHeight; ctx.drawImage(img, this.x - w / 2 + ox, this.y, w, h); return; }
    ctx.fillStyle = "#bfe9ff"; ctx.beginPath();
    ctx.moveTo(this.x - 11 + ox, this.y); ctx.lineTo(this.x + 11 + ox, this.y); ctx.lineTo(this.x + ox, this.y + 64); ctx.closePath(); ctx.fill();
  }
}

class MeltPlatform {
  constructor(rect, opts = {}) { this.rect = { ...rect, kind: "ice", oneWay: true }; this.meltTime = opts.meltTime ?? 0.95; this.reset(); }
  reset() { this.t = 0; this.gone = false; }
  update(dt, g) {
    if (this.gone) return;
    const p = g.player;
    const standing = p.grounded && Math.abs((p.y + p.h) - this.rect.y) < 6 && p.x + p.w > this.rect.x && p.x < this.rect.x + this.rect.w;
    if (standing) {
      this.t += dt;
      if (Math.random() < dt * 8) spawnParticle(p.x + p.w / 2 + rand(-20, 20), this.rect.y + 12, 0, 60, 2, 0.5, "#9fdcff", true);
      if (this.t >= this.meltTime) { this.gone = true; AudioFX.poof(); }
    }
  }
  solids() { if(this.gone) return []; const shrink=(this.t/this.meltTime)*this.rect.w*0.55; return [{...this.rect,x:this.rect.x+shrink/2,w:this.rect.w-shrink}]; }
  kills() { return []; }
  draw() {
    if (this.gone) return;
    const r = this.rect, k = 1 - (this.t / this.meltTime) * 0.45;
    ctx.save(); ctx.globalAlpha = 0.45 + 0.55 * k;
    if (!drawSlabSprite(SPRITES["plat-melt"], r.x, r.y + (1 - k) * 8, r.w)) drawStoneRect(r.x, r.y, r.w, r.h);
    ctx.restore();
  }
}

class WindZone {
  constructor(rect, dir = -1, force = 300) { this.rect = rect; this.dir = dir; this.force = force; this.t = 0; }
  update(dt, g) {
    this.t += dt;
    const gust = 0.7 + 0.3 * Math.sin(this.t * 1.4);
    if (aabb(g.player, this.rect)) g.player.vx += this.dir * this.force * gust * dt;
    if (Math.random() < dt * 22) spawnParticle(
      this.dir < 0 ? this.rect.x + this.rect.w : this.rect.x,
      this.rect.y + Math.random() * this.rect.h,
      this.dir * rand(180, 340), rand(-16, 16), rand(1.4, 2.8), 1.4, "rgba(230,246,255,0.9)", false);
  }
  solids() { return []; } kills() { return []; } draw() {}
}

class Avalanche {
  // Animated avalanche: a pack of rolling snowballs that grow as they
  // chase you, with snow spray and rumble. No static square image.
  constructor(opts = {}) { this.speed = opts.speed ?? 252; this.triggerX = opts.triggerX ?? 120; this.floorY = opts.floorY ?? 480; this.reset(); }
  reset() { this.x = -380; this.active = false; this.t = 0; this.rot = 0; }
  update(dt, g) {
    this.t += dt;
    if (!this.active) {
      const info = revealInfo(g.player, this.triggerX, { lead: 0.22, minDist: 0, maxDist: 110, minSpeed: 60 });
      if (g.player.x > this.triggerX || (info.dx > 0 && info.near)) {
        this.active = true;
        this.x = -380 + clamp((Math.abs(g.player.vx) - 170) * 0.32, 0, 64);
        markReveal(g, "avalanche"); AudioFX.rumble(); g.shake(6, 0.45);
      }
    }
    if (this.active) {
      this.x += this.speed * dt;
      this.rot += this.speed * dt / 90; // rolling rotation
      // dense snow spray kicked up by the balls + powder cloud behind
      for (let i = 0; i < 3; i++) if (Math.random() < dt * 55)
        spawnParticle(this.x + rand(60, 330), this.floorY - rand(0, 90), rand(-160, -30), rand(-190, -40), rand(2, 6), rand(0.5, 1.0), "#f2faff", true);
      if (Math.random() < dt * 26)
        spawnParticle(this.x + rand(0, 200), this.floorY - rand(40, 240), rand(-90, -20), rand(-30, 30), rand(4, 9), rand(0.7, 1.3), "rgba(234,247,255,0.75)", false);
      if (Math.random() < dt * 3) g.shake(3, 0.14);
    }
  }
  solids() { return []; }
  kills() { return this.active ? [R(this.x + 40, this.floorY - 330, 270, 330)] : []; }
  draw() {
    if (!this.active) return;
    const img = SPRITES.snowball;
    const grow = clamp(0.72 + this.t * 0.10, 0.72, 1.18); // balls grow while chasing
    // [offsetX, radius, bouncePhase, rotSpeed] front ball leads, pack behind/above
    const balls = [
      [238, 96, 0.0, 1.00], [128, 122, 1.7, 0.82], [18, 142, 3.4, 0.70],
      [196, 66, 2.6, 1.35], [84, 78, 0.9, 1.15], [-28, 96, 4.5, 0.90],
      [150, 48, 5.3, 1.6],
    ];
    // powder cloud silhouette behind the pack (soft circles, no square edges)
    ctx.save();
    ctx.fillStyle = "rgba(226,243,255,0.26)";
    for (let i = 0; i < 9; i++) {
      const cx = this.x - 60 + i * 46 + Math.sin(this.t * 3 + i * 1.9) * 10;
      const cy = this.floorY - 70 - (i % 3) * 62 - Math.sin(this.t * 4.2 + i) * 8;
      ctx.beginPath(); ctx.arc(cx, cy, (58 + (i % 4) * 16) * grow, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    for (const [ox, r0, phase, rs] of balls) {
      const r = r0 * grow;
      const bounce = Math.abs(Math.sin(this.t * 5.2 + phase)) * 12;
      const cx = this.x + ox, cy = this.floorY - r + 14 - bounce;
      // ground shadow
      ctx.save(); ctx.fillStyle = "rgba(10,30,50,0.35)";
      ctx.beginPath(); ctx.ellipse(cx, this.floorY + 6, r * 0.92, 13, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      ctx.save();
      ctx.translate(cx, cy); ctx.rotate(this.rot * rs + phase);
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip(); // circular: no square edges ever
      if (spriteReady(img)) ctx.drawImage(img, -r, -r, r * 2, r * 2);
      else { ctx.fillStyle = "#eaf7ff"; ctx.fillRect(-r, -r, r * 2, r * 2); }
      // rolling surface detail so rotation reads clearly
      ctx.fillStyle = "rgba(160,205,240,0.5)";
      for (let i = 0; i < 6; i++) {
        const a = i * 1.13 + phase, d = r * (0.35 + (i % 3) * 0.2);
        ctx.beginPath(); ctx.arc(Math.cos(a) * d, Math.sin(a) * d, r * 0.13, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      // rim light
      ctx.save(); ctx.strokeStyle = "rgba(255,255,255,0.65)"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, r - 2, -2.4, -0.7); ctx.stroke(); ctx.restore();
    }
  }
}

class SizeButton {
  constructor(x, y, scale) { this.x = x; this.y = y; this.scale = scale; this.cool = 0; this.t = Math.random() * 6; }
  update(dt, g) {
    this.t += dt; this.cool = Math.max(0, this.cool - dt);
    if (this.cool <= 0 && aabb(g.player, R(this.x - 24, this.y - 52, 48, 52)) && Math.abs((g.player.scale || 1) - this.scale) > 0.01) {
      if (g.setPlayerScale(this.scale)) { this.cool = 0.8; AudioFX.pop(); spawnPoof(g.player.x + g.player.w / 2, g.player.y + g.player.h / 2); }
    }
  }
  solids() { return []; } kills() { return []; }
  draw() {
    const img = SPRITES[this.scale > 1 ? "btn-grow" : "btn-shrink"];
    const bob = Math.sin(this.t * 3) * 1.5, s = 56;
    // stone pedestal planted in the ground: the button stands on something
    ctx.save();
    ctx.fillStyle = "#3d4a5c";
    ctx.beginPath();
    ctx.moveTo(this.x - 20, this.y); ctx.lineTo(this.x - 13, this.y - 34);
    ctx.lineTo(this.x + 13, this.y - 34); ctx.lineTo(this.x + 20, this.y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(244,251,255,.95)";
    ctx.beginPath(); ctx.ellipse(this.x, this.y - 34, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = 0.35; ctx.fillStyle = this.scale > 1 ? "#ff5040" : "#54c8ff";
    ctx.beginPath(); ctx.ellipse(this.x, this.y - 26 + bob, 30, 30, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    if (spriteReady(img)) ctx.drawImage(img, this.x - s / 2, this.y - s + bob, s, s);
    // direction only: UP triangle = grow, DOWN triangle = shrink (no text)
    const grow = this.scale > 1, cy = this.y - 26 + bob;
    ctx.fillStyle = grow ? "#ff5040" : "#54c8ff"; ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
    ctx.beginPath();
    if (grow) { ctx.moveTo(this.x, cy - 15); ctx.lineTo(this.x - 13, cy + 9); ctx.lineTo(this.x + 13, cy + 9); }
    else { ctx.moveTo(this.x, cy + 15); ctx.lineTo(this.x - 13, cy - 9); ctx.lineTo(this.x + 13, cy - 9); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

class GravityZone {
  constructor(rect, dir) { this.rect = rect; this.dir = dir; }
  update(dt, g) { if (aabb(g.player, this.rect) && g.gravDir !== this.dir) { g.gravDir = this.dir; AudioFX.zap(); spawnPoof(g.player.x + g.player.w / 2, g.player.y + g.player.h / 2); } }
  solids() { return []; } kills() { return []; }
  draw() {} // hidden: no zone marker, gravity flips without warning
}

class CoinTrap {
  constructor(x, y) { this.x = x; this.y = y; this.reset(); }
  reset() { this.sprung = false; this.t = 0; this.rate = 1; }
  update(dt, g) {
    if (!this.sprung) {
      const p = g.player;
      const info = revealInfo(p, this.x, { lead: 0.17, minDist: 22, maxDist: 82 });
      const sameBand = Math.abs((p.y + p.h / 2) - this.y) < 80;
      if (aabb(p, R(this.x - 16, this.y - 16, 32, 32)) || (info.near && sameBand && p.grounded)) {
        this.sprung = true; this.rate = info.rate; markReveal(g, "coin"); AudioFX.laugh();
      }
    }
    if (this.sprung) this.t += dt * this.rate;
  }
  solids() { return []; }
  kills() { return this.sprung && this.t < 0.8 ? [R(this.x - 30, this.y + 40 - 80*clamp(this.t/0.12,0,1), 60, 80*clamp(this.t/0.12,0,1))] : []; }
  draw() {
    if (this.sprung && this.t > 0.8) return;
    const img = SPRITES.coin, bob = Math.sin(performance.now() / 300) * 4;
    if (!this.sprung && spriteReady(img)) ctx.drawImage(img, this.x - 20, this.y - 20 + bob, 40, 40);
    if (this.sprung) drawSpikesSprite(this.x - 34, this.y + 40, 68, 80, 80 * clamp(this.t / 0.12, 0, 1), "up");
  }
}

class Snowball {
  constructor(x, y, range = 220, speed = 150) { this.x0 = x; this.y = y; this.range = range; this.speed = speed; this.reset(); }
  reset() { this.t = Math.random() * 6; this.x = this.x0; }
  update(dt) { this.t += dt; this.x = this.x0 + Math.sin(this.t * this.speed / this.range) * this.range; }
  solids() { return []; }
  kills() { return [R(this.x - 24, this.y - 48, 48, 48)]; }
  draw() {
    const img = SPRITES.snowball;
    ctx.save(); ctx.translate(this.x, this.y - 24); ctx.rotate(this.x / 24);
    if (spriteReady(img)) ctx.drawImage(img, -27, -27, 54, 54);
    else { ctx.fillStyle = "#eaf7ff"; ctx.beginPath(); ctx.arc(0, 0, 25, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
}


// ---- NEW Mode-2 mechanics (invented for Frozen, not reskins) ----
class SpeedGate { // invisible speed window: shards erupt at the last moment
  constructor(x,y,min,max){this.x=x;this.y=y;this.min=min;this.max=max;this.t=0;this.passed=false;this.sprung=false;this.revealT=0;}
  update(dt,g){this.t+=dt;const p=g.player,cx=p.x+p.w/2;
    if(this.sprung){const sp0=Math.abs(p.vx);
      // Shards stay lethal while visible. They only retract if you fix
      // your speed BEFORE touching them; overlap always kills (kills()).
      const touching=aabb(p,R(this.x-30,this.y-150,60,150));
      if(!touching&&sp0>=this.min&&sp0<=this.max){this.revealT-=dt*5;if(this.revealT<=0){this.revealT=0;this.sprung=false;}}
      else this.revealT=Math.min(1,this.revealT+dt*7);}
    if(!this.passed&&!this.sprung){
      // Reveal only when arrival is ~0.16s away AND current speed would
      // fail the window; braking/speeding into the window in time saves you.
      const info=revealInfo(p,this.x,{lead:0.16,minDist:22,maxDist:88});
      const sp=Math.abs(p.vx);
      if(info.near&&p.y+p.h>this.y-190&&(sp<this.min||sp>this.max)){
        this.sprung=true;markReveal(g,"speed-gate");AudioFX.rumble();}
    }
    if(!this.passed&&cx>this.x+16)this.passed=true;}
  solids(){return[];}
  kills(){if(!this.sprung)return[];const h=150*Math.max(0.25,this.revealT);
    return[R(this.x-30,this.y-h,60,h)];}
  check(g){const p=g.player,cx=p.x+p.w/2;
    if(!this.passed&&Math.abs(cx-this.x)<10&&p.y+p.h>this.y-190){
      const sp=Math.abs(p.vx); if(sp<this.min||sp>this.max){if(!this.sprung)markReveal(g,"speed-gate");this.sprung=true;return true;}} return false;}
  draw(){if(!this.sprung)return; // ice shards erupt only on trigger
    drawSpikesSprite(this.x-34,this.y,68,150,150*Math.max(0.25,this.revealT),"up");}
}
class BrakePad { // deep snow drift: kills momentum fast, looks like plain snow
  constructor(rect){this.rect={...rect,kind:"snow"};}
  update(dt,g){const p=g.player;
    if(p.grounded&&Math.abs((p.y+p.h)-this.rect.y)<8&&p.x+p.w>this.rect.x&&p.x<this.rect.x+this.rect.w)
      p.vx*=Math.exp(-16*dt);}
  solids(){return[this.rect];}kills(){return[];}
  draw(){const r=this.rect;ctx.save();
    // irregular overlapping drifts, no outline, no text
    const bumps=[[0.18,0.34,11],[0.42,0.40,15],[0.66,0.38,13],[0.86,0.30,9]];
    for(const [fx,fw,fh] of bumps){ctx.fillStyle="rgba(244,251,255,.96)";
      ctx.beginPath();ctx.ellipse(r.x+r.w*fx,r.y+7,r.w*fw/2,fh,0,Math.PI,0);ctx.fill();}
    ctx.fillStyle="rgba(190,222,244,.55)";
    for(const [fx,fw] of [[0.30,0.22],[0.58,0.26],[0.80,0.18]]){
      ctx.beginPath();ctx.ellipse(r.x+r.w*fx,r.y+9,r.w*fw/2,5,0,Math.PI,0);ctx.fill();}
    ctx.restore();}
}
class MomentumPad { // polished chute: launches you to fixed speed
  constructor(rect,dir=1,speed=540){this.rect={...rect,kind:"glass"};this.dir=dir;this.speed=speed;}
  update(dt,g){const p=g.player;
    if(p.grounded&&Math.abs((p.y+p.h)-this.rect.y)<8&&p.x+p.w>this.rect.x&&p.x<this.rect.x+this.rect.w)
      p.vx=this.dir*this.speed;}
  solids(){return[this.rect];}kills(){return[];}
  draw(){const r=this.rect;ctx.save();
    // polished chute: glossy streaks only, no arrows/text
    ctx.fillStyle="rgba(150,220,255,.75)";ctx.fillRect(r.x,r.y-3,r.w,6);
    ctx.strokeStyle="rgba(255,255,255,.8)";ctx.lineWidth=2;
    for(let i=0;i<4;i++){const yy=r.y-9-i*5;ctx.beginPath();
      ctx.moveTo(r.x+14+i*9,yy);ctx.lineTo(r.x+r.w-14-i*9,yy);ctx.stroke();}
    ctx.restore();}
}
class Campfire { // resets freeze timer
  constructor(x,y){this.x=x;this.y=y;this.t=Math.random()*6;}
  update(dt,g){this.t+=dt;const p=g.player;
    if(Math.abs((p.x+p.w/2)-this.x)<70&&Math.abs((p.y+p.h)-this.y)<90)g.freezeT=0;}
  solids(){return[];}kills(){return[];}
  draw(){const img=SPRITES.fire;ctx.save();
    drawFireBase(this.x,this.y,1);
    const g1=ctx.createRadialGradient(this.x,this.y-24,4,this.x,this.y-24,90);
    g1.addColorStop(0,"rgba(255,170,60,.55)");g1.addColorStop(1,"rgba(255,170,60,0)");
    ctx.fillStyle=g1;ctx.fillRect(this.x-90,this.y-114,180,180);
    if(spriteReady(img))ctx.drawImage(img,this.x-30,this.y-64+Math.sin(this.t*9)*2,60,64);
    else{ctx.fillStyle="#ff9a3c";ctx.beginPath();ctx.ellipse(this.x,this.y-26,16,26+Math.sin(this.t*9)*4,0,0,Math.PI*2);ctx.fill();}
    ctx.restore();}
}
class FreezeTimer { // you freeze solid unless you reach fire in time
  constructor(limit=7){this.limit=limit;}
  update(dt,g){g.freezeT=(g.freezeT||0)+dt;
    if(g.freezeT>this.limit&&g.state==="play")g.die(g.player.x+g.player.w/2,g.player.y+g.player.h/2);}
  solids(){return[];}kills(){return[];}
  draw(){/* HUD bar drawn in screen space via Game.drawFreeze */}
}
class GrowingSnowball { // rolls at you, grows; jump it late = too big
  constructor(x,y,opts={}){this.x0=x;this.y=y;this.speed=opts.speed??190;this.triggerX=opts.triggerX??200;this.reset();}
  reset(){this.x=this.x0;this.r=22;this.active=false;this.t=0;}
  update(dt,g){this.t+=dt;const p=g.player;
    if(!this.active){
      // Reveal distance scales with approach speed: rushing wakes it from
      // farther away, already rolling and growing toward you.
      const info=revealInfo(p,this.x0,{lead:0.85,minDist:240,maxDist:560,minSpeed:50});
      if(p.x>this.triggerX&&(info.near||p.x>this.x0-240)){this.active=true;markReveal(g,"snowball");}
    }
    if(this.active){this.x-=this.speed*dt;this.r=Math.min(58,this.r+dt*7);}}
  solids(){return[];}
  kills(){return this.active?[R(this.x-this.r*0.8,this.y-this.r*1.7,this.r*1.6,this.r*1.7)]:[];}
  draw(){if(!this.active)return;const img=SPRITES.snowball;ctx.save();ctx.translate(this.x,this.y-this.r);ctx.rotate(-this.x/this.r);
    if(spriteReady(img))ctx.drawImage(img,-this.r,-this.r,this.r*2,this.r*2);
    else{ctx.fillStyle="#eaf7ff";ctx.beginPath();ctx.arc(0,0,this.r,0,Math.PI*2);ctx.fill();}
    ctx.restore();}
}
class MirrorIce { // reflection shows fake spikes; real ones pop behind you
  constructor(x,y,w){this.x=x;this.y=y;this.w=w;this.reset();}
  reset(){this.sprung=false;this.t=0;this.rate=1;this.killW=this.w*0.5;}
  update(dt,g){const p=g.player;
    const info=revealInfo(p,this.x+this.w*0.55,{lead:0.18,minDist:24,maxDist:90});
    if(!this.sprung&&(p.x+p.w/2>this.x+this.w*0.55||(info.near&&p.grounded))){
      this.sprung=true;this.rate=info.rate;this.killW=clamp(p.x-this.x-12,0,this.w*0.5);markReveal(g,"mirror");AudioFX.laugh();}
    if(this.sprung)this.t+=dt*this.rate;}
  solids(){return[];}
  kills(){if(!(this.sprung&&this.killW>8))return[];const h=44*clamp(this.t/0.1,0,1);return h>1?[R(this.x,this.y-h,this.killW,h)]:[];}
  draw(){ctx.save(); // fake reflection lies flat ON the ice surface only
    ctx.beginPath();ctx.rect(this.x+this.w*0.55,this.y+2,this.w*0.45,16);ctx.clip();
    ctx.globalAlpha=0.22;
    drawSpikesSprite(this.x+this.w*0.55,this.y+18,this.w*0.45,-18,18,"down");ctx.restore();
    if(this.sprung&&this.killW>8)drawSpikesSprite(this.x,this.y,this.killW,44,44*clamp(this.t/0.1,0,1),"up");}
}
class GustWind { // timed gusts with warning snow
  constructor(rect,dir=-1,force=620,period=3.2){this.rect=rect;this.dir=dir;this.force=force;this.period=period;this.t=0;}
  update(dt,g){this.t+=dt;const ph=this.t%this.period;
    const gusting=ph>1.4&&ph<2.6, warn=ph>0.9&&ph<=1.4;
    if(gusting&&aabb(g.player,this.rect))g.player.vx+=this.dir*this.force*dt;
    if((gusting||warn)&&Math.random()<dt*(gusting?40:14))
      spawnParticle(this.dir<0?this.rect.x+this.rect.w:this.rect.x,
        this.rect.y+Math.random()*this.rect.h,this.dir*rand(220,420),rand(-14,14),rand(1.4,3),1.2,"rgba(230,246,255,.95)",false);}
  solids(){return[];}kills(){return[];}draw(){}
}
class Darkness { // only a light circle around player
  constructor(radius=190){this.radius=radius;}
  update(){}solids(){return[];}kills(){return[];}
  draw(){/* handled in screen space */}
}
class ThawGate { // stand on frozen button to thaw; icicles punish standing still
  constructor(btnX,btnY,gateRect,need=1.4){this.bx=btnX;this.by=btnY;this.gate={...gateRect,kind:"ice"};this.need=need;this.t=0;this.open=false;}
  update(dt,g){if(this.open)return;const p=g.player;
    const on=p.grounded&&Math.abs((p.y+p.h)-this.by)<8&&Math.abs((p.x+p.w/2)-this.bx)<44;
    if(on){this.t+=dt;if(Math.random()<dt*16)spawnParticle(this.bx+rand(-30,30),this.by-6,0,-70,2.4,0.5,"#ffb35c",true);
      if(this.t>=this.need){this.open=true;AudioFX.win();g.shake(4,0.25);}}
    else this.t=Math.max(0,this.t-dt*0.25);}
  solids(){return this.open?[]:[this.gate];}kills(){return[];}
  draw(){const img=SPRITES.fire;ctx.save();
    // thaw fire sits on logs/stones like a campfire, no orange ellipse
    drawFireBase(this.bx,this.by,0.9);
    const g1=ctx.createRadialGradient(this.bx,this.by-22,4,this.bx,this.by-22,80);
    g1.addColorStop(0,"rgba(255,170,60,.5)");g1.addColorStop(1,"rgba(255,170,60,0)");
    ctx.fillStyle=g1;ctx.fillRect(this.bx-80,this.by-102,160,160);
    const fk=0.75+clamp(this.t/this.need,0,1)*0.7; // flame swells as it thaws, no text
    if(spriteReady(img))ctx.drawImage(img,this.bx-24*fk,this.by-54*fk,48*fk,52*fk);
    else{ctx.fillStyle="#ff9a3c";ctx.beginPath();ctx.ellipse(this.bx,this.by-24*fk,15*fk,24*fk,0,0,Math.PI*2);ctx.fill();}
    if(!this.open){const r=this.gate;drawIceWall(r.x,r.y,r.w,r.h);}
    ctx.restore();}
}
class SpeedSpikes { // pop only if you cross fast (punish rushing) or slow (punish waiting)
  constructor(x,y,w,mode="fast",thresh=240){this.x=x;this.y=y;this.w=w;this.mode=mode;this.thresh=thresh;this.reset();}
  reset(){this.sprung=false;this.t=0;this.rate=1;}
  update(dt,g){const p=g.player,cx=p.x+p.w/2;
    if(!this.sprung&&cx<this.x+6){
      const sp=Math.abs(p.vx);
      // fast mode: reveal at speed*lead; slow mode: reveal only very close
      const info=revealInfo(p,this.x,{lead:this.mode==="fast"?0.2:0.12,
        minDist:this.mode==="fast"?30:18,maxDist:this.mode==="fast"?105:46,minSpeed:20});
      const wrongSpeed=(this.mode==="fast"&&sp>this.thresh)||(this.mode==="slow"&&sp<this.thresh);
      if(p.grounded&&wrongSpeed&&(info.near||cx>this.x-26)){
        this.sprung=true;this.rate=info.rate;markReveal(g,"speed-spikes");AudioFX.rumble();}}
    if(this.sprung)this.t+=dt*this.rate;}
  solids(){return[];}
  kills(){if(!this.sprung)return[];const h=46*clamp(this.t/0.08,0,1);if(h<=1)return[];
    return this.y<=60?[R(this.x,this.y,this.w,h)]:[R(this.x,this.y-h,this.w,h)];}
  draw(){if(!this.sprung)return; // hidden until sprung; ceiling set hangs DOWN from the roof
    if(this.y<=60)drawSpikesSprite(this.x,this.y,this.w,46,46*clamp(this.t/0.08,0,1),"down");
    else drawSpikesSprite(this.x,this.y,this.w,46,46*clamp(this.t/0.08,0,1),"up");}
}

// ================================================================ LEVELS
const floorSeg = (x0, x1, y = 480, kind = "ice") => ({ ...R(x0, y, x1 - x0, 700), kind });
const snowSeg = (x0, x1, y = 480) => floorSeg(x0, x1, y, "snow");
const glassSeg = (x0, x1, y = 480) => floorSeg(x0, x1, y, "glass");
const wallL = () => R(-40, -600, 40, 1800);
const wallR = (x = W) => R(x, -600, 40, 1800);
const roof = (h = 30, w = W) => R(0, 0, w, h);
// jump-through platform: solid only from above (spring up through it, land on top)
const oneWay = (x, y, w, h) => ({ ...R(x, y, w, h), oneWay: true });

const pop = (x, y = 480) => new PopSpikes(x, y, 42, R(x - 140, y - 170, 16, 170), { delay: 0.02, size: 18 });
const bait = (x) => new Icicle(x, 26, 480, { bait: true, shakeTime: 0.28 });
// open-air bait: overhang + decoy overhangs so the ledge is not a trap marker
const baitArch = (x, floorY = 480) => [new IceOverhang(x - 330, 170), new IceOverhang(x, 210),
  new IceOverhang(x + 340, 180), new Icicle(x, 30, floorY, { bait: true, shakeTime: 0.28, arch: false })];
const crackRun = (x0, x1) => { const a=[]; for(let x=x0;x<x1;x+=160) a.push(new IceCrack(R(x,480,Math.min(160,x1-x),54))); return a; };
const LEVELS2 = [
 // W1 Frozen Lake — learn speed, hopping, bait, melt, size
 {name:"BRAKE CHECK",build:()=>({w:1200,h:540,spawn:{x:50,y:440},door:new Door([{x:1116,y:416}]),
  solids:[glassSeg(0,1200),wallL(),wallR(1200)],
  traps:[new BrakePad(R(430,480,280,20)),new SpeedGate(700,480,0,175),pop(880),new SpeedSpikes(1000,480,80,"fast",250)]})},
 {name:"HOP OR SINK",build:()=>({w:1200,h:540,spawn:{x:50,y:440},door:new Door([{x:1116,y:416}]),
  solids:[snowSeg(0,300),snowSeg(700,1200),wallL(),wallR(1200)],
  traps:[...crackRun(300,700),new StaticSpikes(300,536,400,{dir:"up",size:40}),...baitArch(930),pop(1040)]})},
 {name:"SLOW THEN FAST",build:()=>({w:1440,h:540,spawn:{x:50,y:440},door:new Door([{x:1356,y:416}]),
  solids:[snowSeg(0,300),glassSeg(300,900),snowSeg(900,1440),wallL(),wallR(1440)],
  traps:[new SpeedSpikes(470,480,90,"fast",210),new BrakePad(R(600,480,210,20)),new SpeedGate(800,480,0,175),
    new MomentumPad(R(930,480,230,20),1,560),new SpeedGate(1180,480,330,999),pop(1280)]})},
 {name:"BAITED CEILING",build:()=>({w:1440,h:540,spawn:{x:50,y:440},door:new Door([{x:1356,y:416}]),
  solids:[floorSeg(0,1440),roof(26,1440),wallL(),wallR(1440)],
  traps:[new BrakePad(R(230,480,150,20)),bait(430),new SpeedSpikes(560,480,90,"slow",130),new BrakePad(R(660,480,150,20)),bait(860),new SpeedSpikes(990,480,90,"slow",130),new BrakePad(R(1040,480,120,20)),bait(1210),pop(1300)]})},
 {name:"MELT CHAIN",build:()=>({w:1600,h:540,spawn:{x:50,y:440},door:new Door([{x:1516,y:416}],{hidden:true,revealNear:1419}),
  solids:[snowSeg(0,240),snowSeg(1220,1600),wallL(),wallR(1600)],
  traps:[new StaticSpikes(240,536,980,{dir:"up",size:42}),
    new MeltPlatform(R(262,450,115,16)),new MeltPlatform(R(452,412,105,16)),new MeltPlatform(R(642,450,105,16)),
    new MeltPlatform(R(832,412,105,16)),new MeltPlatform(R(1022,450,105,16)),new FakeDoor(1400,416)]})},
 {name:"SHRINK THEN BREAK",build:()=>({w:1440,h:720,spawn:{x:50,y:440},door:new Door([{x:1356,y:416}]),
  solids:[floorSeg(0,980),{...R(1220,480,220,54),kind:"ice",oneWay:true},
    {...R(1400,534,40,126),kind:"ice"},floorSeg(980,1440,660),R(520,0,36,452),wallL(),wallR(1440)],
  traps:[new SizeButton(300,480,0.6),pop(640),new SizeButton(800,480,1.6),
    new IceCrack(R(980,480,240,40)),pop(1120,660),new Spring(1280,660,{power:-1150}),
    new SpeedSpikes(1180,660,80,"slow",150)]})},
 {name:"MIRROR LIE",build:()=>({w:1440,h:540,spawn:{x:50,y:440},door:new Door([{x:1356,y:416}],{hidden:true,revealNear:999}),
  solids:[glassSeg(0,1440),wallL(),wallR(1440)],
  traps:[new MirrorIce(380,480,300),new CoinTrap(800,438),new FakeDoor(980,416),
    new BrakePad(R(1080,480,140,20)),new SpeedGate(1270,480,0,180)]})},
 {name:"FREEZE TIMER",build:()=>({w:1920,h:540,spawn:{x:50,y:440},door:new Door([{x:1836,y:416}]),
  solids:[floorSeg(0,1920),wallL(),wallR(1920)],
  traps:[new FreezeTimer(6.5),new Campfire(620,480),new Campfire(1240,480),
    pop(430),pop(1050),new SpeedSpikes(1500,480,90,"fast",240),new BrakePad(R(1600,480,210,20)),new SpeedGate(1800,480,0,190)]})},
 {name:"GROWING BALL",build:()=>({w:1440,h:540,spawn:{x:50,y:440},door:new Door([{x:1356,y:416}]),
  solids:[snowSeg(0,360),snowSeg(760,1440),wallL(),wallR(1440)],
  traps:[...crackRun(360,760),new StaticSpikes(360,536,400,{dir:"up",size:40}),
    new GrowingSnowball(1180,480,{speed:175,triggerX:820}),pop(1280)]})},
 {name:"LAKE EXAM",build:()=>({w:1920,h:540,spawn:{x:50,y:440},door:new Door([{x:1836,y:416}]),
  solids:[snowSeg(0,280),snowSeg(760,1120),R(1120,0,36,452),snowSeg(1120,1200),snowSeg(1500,1920),wallL(),wallR(1920)],
  traps:[...crackRun(280,760),new StaticSpikes(280,536,480,{dir:"up",size:40}),...baitArch(900),
    new SizeButton(1060,480,0.6),new MeltPlatform(R(1180,450,105,16)),new MeltPlatform(R(1340,450,105,16)),
    new StaticSpikes(1200,536,300,{dir:"up",size:40}),pop(1720)]})},
 // W2 Ice Cave
 {name:"DARK ALTERNATION",build:()=>({w:1440,h:540,spawn:{x:50,y:440},door:new Door([{x:1356,y:416}]),
  solids:[floorSeg(0,1440),roof(26,1440),wallL(),wallR(1440)],
  traps:[new Darkness(210),new SpeedSpikes(420,480,90,"fast",220),new SpeedSpikes(700,480,90,"slow",140),
    bait(1020),pop(1240)]})},
 {name:"HEAVY FREEZE",build:()=>({w:1440,h:720,spawn:{x:50,y:440},door:new Door([{x:1356,y:596}]),
  solids:[snowSeg(0,520),floorSeg(520,1440,660),wallL(),wallR(1440)],
  traps:[new FreezeTimer(8),new SizeButton(280,480,1.6),new IceCrack(R(520,480,240,40)),
    new Campfire(900,660),new GrowingSnowball(1280,660,{speed:150,triggerX:820}),pop(1300,660)]})},
 {name:"CEILING RUN",build:()=>({w:1440,h:540,spawn:{x:50,y:440},door:new Door([{x:1356,y:416}]),
  solids:[floorSeg(0,1440),R(0,0,1440,40),wallL(),wallR(1440)],
  traps:[new GravityZone(R(300,0,170,540),-1),new StaticSpikes(520,540,360,{dir:"up",size:44}),
    new SpeedSpikes(980,40,90,"fast",220),new GravityZone(R(1120,0,170,540),1),pop(1300)]})},
 {name:"MOMENTUM PORTAL",build:()=>({w:1440,h:540,spawn:{x:50,y:440},door:new Door([{x:1356,y:416}],{hidden:true,revealNear:1239}),
  solids:[floorSeg(0,620),floorSeg(900,1440),wallL(),wallR(1440)],
  traps:[new MomentumPad(R(300,480,180,20),1,580),new Teleporter(540,432,960,432,{w:30,h:48,twoWay:false}),
    new StaticSpikes(620,536,280,{dir:"up",size:42}),new SpeedGate(1120,480,0,200),new FakeDoor(1220,416)]})},
 {name:"AVALANCHE BRAKES",build:()=>({w:2400,h:540,spawn:{x:50,y:440},door:new Door([{x:2316,y:416}]),
  solids:[floorSeg(0,2400),wallL(),wallR(2400)],
  traps:[new Avalanche({speed:255,triggerX:150}),pop(700),new SpeedSpikes(1050,480,90,"slow",150),
    new SpeedGate(1300,480,200,999),pop(1650),new SpeedSpikes(1950,480,90,"slow",150),pop(2200)]})},
 {name:"THAW UNDER FIRE",build:()=>({w:1440,h:540,spawn:{x:50,y:440},door:new Door([{x:1356,y:416}]),
  solids:[floorSeg(0,1440),roof(26,1440),wallL(),wallR(1440)],
  traps:[new FreezeTimer(23),new Campfire(120,480),new BrakePad(R(470,480,180,20)),new ThawGate(560,480,R(900,26,34,454),1.5),new Icicle(560,26,480,{range:70,shakeTime:1.35}),
    bait(1120),pop(1280)]})},
 {name:"MELT CLIMB",build:()=>({w:960,h:1260,spawn:{x:50,y:1160},door:new Door([{x:876,y:176}]),
  solids:[floorSeg(0,960,1200),R(800,240,160,16),{...R(916,256,44,220),kind:"ice"},wallL(),wallR()],
  traps:[new FreezeTimer(20),new Campfire(90,1200),new MeltPlatform(R(100,1130,300,16),{meltTime:999}),new MeltPlatform(R(340,1060,300,16),{meltTime:999}),new MeltPlatform(R(580,990,300,16),{meltTime:999}),
    new MeltPlatform(R(340,920,300,16),{meltTime:999}),new MeltPlatform(R(100,850,300,16),{meltTime:999}),new MeltPlatform(R(340,780,300,16),{meltTime:999}),
    new MeltPlatform(R(580,710,300,16),{meltTime:999}),new MeltPlatform(R(340,640,300,16),{meltTime:999}),new MeltPlatform(R(580,570,300,16),{meltTime:999}),
    new MeltPlatform(R(580,500,300,16),{meltTime:999}),new MeltPlatform(R(620,430,180,16)),new MeltPlatform(R(620,360,180,16)),
    new MeltPlatform(R(620,290,180,16)),new GustWind(R(0,300,960,800),-1,130,3.4),
    new StaticSpikes(0,1256,960,{dir:"up",size:40})]})},
 {name:"SAW SPEEDWAY",build:()=>({w:1920,h:540,spawn:{x:50,y:440},door:new Door([{x:1836,y:416}]),
  solids:[glassSeg(0,1920),roof(26,1920),wallL(),wallR(1920)],
  traps:[new Saw([{x:520,y:444},{x:920,y:444}],{r:25,speed:185}),new BrakePad(R(1080,480,270,20)),
    new SpeedGate(1340,480,0,180),bait(1560),pop(1760)]})},
 {name:"THREE SIZES",build:()=>({w:2040,h:720,spawn:{x:50,y:440},door:new Door([{x:1956,y:416}]),
  solids:[floorSeg(0,1080),{...R(1320,480,720,54),kind:"ice"},R(500,0,36,452),floorSeg(1080,1500,660),R(1750,0,36,452),wallL(),wallR(2040)],
  traps:[new FreezeTimer(11),new SizeButton(280,480,0.6),new SizeButton(760,480,1.6),
    new IceCrack(R(1080,480,240,40)),new Campfire(1280,660),new SizeButton(1600,480,0.6),
    new Spring(1250,660,{power:-980}),pop(1880)]})},
 {name:"CAVE EXAM",build:()=>({w:2400,h:540,spawn:{x:50,y:440},door:new Door([{x:2316,y:416}]),
  solids:[snowSeg(0,300),snowSeg(820,1200),snowSeg(1760,2400),wallL(),wallR(2400)],
  traps:[new Darkness(230),new FreezeTimer(10),...crackRun(300,820),new StaticSpikes(300,536,520,{dir:"up",size:40}),
    new Campfire(1000,480),new MeltPlatform(R(1380,450,105,16)),new MeltPlatform(R(1560,450,105,16)),new MeltPlatform(R(1680,412,105,16)),
    new StaticSpikes(1320,536,440,{dir:"up",size:40}),pop(2050),new SpeedSpikes(2180,480,80,"fast",230)]})},
 // W3 Storm Peak
 {name:"GUST TIMING",build:()=>({w:1920,h:540,spawn:{x:50,y:440},door:new Door([{x:1836,y:416}]),
  solids:[floorSeg(0,700),floorSeg(1240,1920),wallL(),wallR(1920)],
  traps:[new GustWind(R(500,0,1100,540),-1,700,3.2),new MeltPlatform(R(760,450,105,16)),
    new MeltPlatform(R(950,412,105,16)),new MeltPlatform(R(1120,450,105,16)),
    new StaticSpikes(700,536,540,{dir:"up",size:42}),pop(1600),...baitArch(1760)]})},
 {name:"TAILWIND BRAKE",build:()=>({w:1920,h:540,spawn:{x:50,y:440},door:new Door([{x:1836,y:416}]),
  solids:[glassSeg(0,1920),wallL(),wallR(1920)],
  traps:[new GustWind(R(250,0,1300,540),1,520,3.6),new BrakePad(R(620,480,290,20)),new SpeedSpikes(920,480,90,"fast",230),
    new BrakePad(R(1080,480,290,20)),new SpeedGate(1360,480,0,180),...baitArch(1600),pop(1780)]})},
 {name:"STORM CHASE",build:()=>({w:2880,h:540,spawn:{x:50,y:440},door:new Door([{x:2796,y:416}]),
  solids:[snowSeg(0,700),snowSeg(1180,1800),snowSeg(2280,2880),wallL(),wallR(2880)],
  traps:[new Avalanche({speed:262,triggerX:150}),...crackRun(700,1180),new StaticSpikes(700,536,480,{dir:"up",size:40}),
    pop(1500),...crackRun(1800,2280),new StaticSpikes(1800,536,480,{dir:"up",size:40}),
    new GustWind(R(1900,0,700,540),-1,260,3.0),pop(2600)]})},
 {name:"GRAVITY GATES",build:()=>({w:1920,h:540,spawn:{x:50,y:440},door:new Door([{x:1836,y:416}]),
  solids:[floorSeg(0,1920),R(0,0,1920,40),wallL(),wallR(1920)],
  traps:[new GravityZone(R(320,0,170,540),-1),new StaticSpikes(560,540,380,{dir:"up",size:44}),
    new SpeedGate(1040,40,0,200),new GravityZone(R(1180,0,170,540),1),new Icicle(1520,26,480,{bait:true,shakeTime:0.28}),pop(1740)]})},
 {name:"PEAK FREEZE CLIMB",build:()=>({w:960,h:1440,spawn:{x:50,y:1340},door:new Door([{x:876,y:176}]),
  solids:[floorSeg(0,960,1380),R(800,240,160,16),{...R(916,256,44,220),kind:"ice"},wallL(),wallR()],
  traps:[new FreezeTimer(36),new Campfire(90,1380),new MeltPlatform(R(100,1310,300,16),{meltTime:999}),new MeltPlatform(R(340,1240,300,16),{meltTime:999}),
    new MeltPlatform(R(580,1170,300,16),{meltTime:999}),new MeltPlatform(R(340,1100,300,16),{meltTime:999}),new MeltPlatform(R(100,1030,300,16),{meltTime:999}),new MeltPlatform(R(100,960,300,16),{meltTime:999}),new MeltPlatform(R(100,840,300,16),{meltTime:999}),new Campfire(200,840),
    new MeltPlatform(R(340,770,300,16),{meltTime:999}),new MeltPlatform(R(580,700,300,16),{meltTime:999}),new MeltPlatform(R(340,630,300,16),{meltTime:999}),
    new MeltPlatform(R(580,560,300,16),{meltTime:999}),new MeltPlatform(R(560,490,300,16),{meltTime:999}),new MeltPlatform(R(560,420,300,16),{meltTime:999}),
    new MeltPlatform(R(560,350,300,16),{meltTime:999}),new MeltPlatform(R(560,280,300,16),{meltTime:999}),
    new StaticSpikes(0,1436,960,{dir:"up",size:40})]})},
 {name:"MELT SPRINT",build:()=>({w:1920,h:540,spawn:{x:50,y:440},door:new Door([{x:1836,y:416}]),
  solids:[snowSeg(0,240),snowSeg(1680,1920),wallL(),wallR(1920)],
  traps:[new FreezeTimer(9),new StaticSpikes(240,536,1440,{dir:"up",size:42}),
    new MeltPlatform(R(290,450,100,16)),new MeltPlatform(R(465,412,100,16)),new MeltPlatform(R(640,450,100,16)),
    new MeltPlatform(R(815,412,100,16)),new MeltPlatform(R(990,450,100,16)),new MeltPlatform(R(1165,412,100,16)),
    new MeltPlatform(R(1340,450,100,16)),new MeltPlatform(R(1515,412,100,16)),pop(1720)]})},
 {name:"GIANT THAW TINY",build:()=>({w:2400,h:720,spawn:{x:50,y:440},door:new Door([{x:2316,y:596}]),
  solids:[floorSeg(0,1500),{...R(1740,480,660,54),kind:"ice"},floorSeg(1500,2400,660),R(1960,300,36,332),wallL(),wallR(2400)],
  traps:[new FreezeTimer(20),new Campfire(120,480),new SizeButton(300,480,1.6),new BrakePad(R(610,480,180,20)),new ThawGate(700,480,R(1040,0,34,480),1.5),
    new IceOverhang(370,170),new IceOverhang(700,210),new IceOverhang(1030,170),new Icicle(775,26,480,{range:50,shakeTime:1.6,arch:false}),new Campfire(1220,480),new IceCrack(R(1500,480,240,40)),
    new SizeButton(1840,660,0.6),pop(2180,660)]})},
 {name:"MELT MIRROR",build:()=>({w:1920,h:540,spawn:{x:50,y:440},door:new Door([{x:1836,y:416}]),
  solids:[snowSeg(0,320),snowSeg(1160,1920),wallL(),wallR(1920)],
  traps:[new StaticSpikes(320,536,920,{dir:"up",size:42}),new GustWind(R(320,0,920,540),1,160,3.4),
    new MeltPlatform(R(400,450,145,16)),
    new MeltPlatform(R(660,412,145,16)),
    new MeltPlatform(R(920,450,145,16)),
    new MirrorIce(1360,480,300),new SpeedSpikes(1760,480,80,"slow",150)]})},
 {name:"FINAL CHASE",build:()=>({w:2880,h:540,spawn:{x:50,y:440},door:new Door([{x:2720,y:416},{x:2480,y:288}],{fleeDist:170}) ,
  solids:[snowSeg(0,800),snowSeg(1280,2000),snowSeg(2320,2880),R(2400,352,480,16),{...R(2836,368,44,112),kind:"ice"},wallL(),wallR(2880)],
  traps:[new Avalanche({speed:252,triggerX:150}),...crackRun(800,1280),new StaticSpikes(800,536,480,{dir:"up",size:40}),
    pop(1600),new MeltPlatform(R(2060,450,105,16)),new MeltPlatform(R(2220,412,105,16)),
    new StaticSpikes(2000,536,480,{dir:"up",size:40}),new Spring(2360,480,{power:-1100})]})},
 {name:"THE FROZEN END",build:()=>({w:2880,h:720,spawn:{x:50,y:440},door:new Door([{x:2796,y:596}]),
  solids:[snowSeg(0,300),snowSeg(820,1300),R(1300,0,36,452),floorSeg(1300,2220),{...R(2440,480,440,54),kind:"ice"},floorSeg(2100,2880,660),wallL(),wallR(2880)],
  traps:[new FreezeTimer(16),new Darkness(260),...crackRun(300,820),new StaticSpikes(300,536,520,{dir:"up",size:40}),
    new Campfire(1000,480),new SizeButton(1180,480,0.6),new BrakePad(R(1530,480,180,20)),new ThawGate(1620,480,R(1960,0,34,480),1.4),
    new IceOverhang(1290,170),new IceOverhang(1620,210),new IceOverhang(1950,170),new Icicle(1620,26,480,{range:70,shakeTime:1.35,arch:false}),new SizeButton(2060,480,1.6),new IceCrack(R(2220,480,220,40)),
    new BrakePad(R(2460,660,120,20)),...baitArch(2620,660),pop(2760,660)]})},
];
const LEVEL_NAMES_AR2 = [
  "افرمّل الأول","نط أو اغرق","بطيء بعدين سريع","سقف بيصطادك","سلسلة الذوبان",
  "صغّر بعدين اكسر","كذبة المراية","عداد التجمد","الكرة اللي بتكبر","امتحان البحيرة",
  "ضلمة وتبديل","تجمد تقيل","جري على السقف","بوابة الاندفاع","انهيار وفرامل",
  "سيّح تحت النار","اطلع وانت بتسيح","منشار السرعة","تلات أحجام","امتحان الكهف",
  "توقيت الريح","ريح وفرامل","مطاردة العاصفة","بوابات الجاذبية","اطلع ومتتجمدش",
  "سباق الذوبان","عملاق يسيّح وصغير","وامض ومراية","المطاردة الأخيرة","النهاية المتجمدة",
];
const LEVELS1 = (() => {
const floorSeg = (x0, x1, y = 480) => R(x0, y, x1 - x0, H - y);
const wallL = () => R(-40, -200, 40, H + 400);
const wallR = () => R(W, -200, 40, H + 400);
const roof = (h = 30) => R(0, 0, W, h);
const oneWay = (x, y, w, h) => ({ ...R(x, y, w, h), oneWay: true });
return [
  // ---------------------------------------------------- 1
  {
    name: "NOTHING TO SEE HERE",
    build: () => ({
      spawn: { x: 60, y: 440 },
      door: new Door([{ x: 876, y: 416 }]),
      solids: [floorSeg(0, 400), floorSeg(500, 960), wallL(), wallR()],
      traps: [
        new CollapseFloor(R(400, 480, 100, 60), R(330, 300, 30, 180)),
        new PopSpikes(760, 480, 80, R(708, 330, 26, 150), { delay: 0.06 }),
      ],
    }),
  },
  // ---------------------------------------------------- 2
  {
    name: "TRUST ISSUES",
    build: () => ({
      spawn: { x: 60, y: 440 },
      door: new Door([{ x: 876, y: 416 }]),
      solids: [floorSeg(0, 200), floorSeg(760, 960), wallL(), wallR()],
      traps: [
        new CrumblePlatform(R(270, 408, 92, 16), { delay: 0.32 }),
        new CrumblePlatform(R(430, 360, 92, 16), { delay: 0.32 }),
        new CrumblePlatform(R(590, 408, 92, 16), { delay: 0.18 }),
        new FallBlock(R(440, 40, 70, 42), R(430, 200, 92, 170), { floorY: 540 }),
        new PopSpikes(764, 480, 70, R(700, 330, 20, 150), { delay: 0.02 }),
      ],
    }),
  },
  // ---------------------------------------------------- 3
  {
    name: "POINTY SITUATION",
    build: () => ({
      spawn: { x: 50, y: 440 },
      door: new Door([{ x: 880, y: 416 }]),
      solids: [floorSeg(0, 960), wallL(), wallR()],
      traps: [
        new PopSpikes(220, 480, 64, null, { period: 1.7, phase: 0.0, holdOut: 0.75 }),
        new PopSpikes(330, 480, 64, null, { period: 1.7, phase: 0.28, holdOut: 0.75 }),
        new PopSpikes(440, 480, 64, null, { period: 1.7, phase: 0.56, holdOut: 0.75 }),
        new PopSpikes(550, 480, 64, null, { period: 1.7, phase: 0.84, holdOut: 0.75 }),
        new PopSpikes(660, 480, 64, null, { period: 1.7, phase: 1.12, holdOut: 0.75 }),
        new PopSpikes(790, 480, 76, R(742, 330, 18, 150), { delay: 0.05 }),
      ],
    }),
  },
  // ---------------------------------------------------- 4
  {
    name: "THE SKY IS FALLING",
    build: () => ({
      spawn: { x: 55, y: 440 },
      door: new Door([{ x: 876, y: 416 }]),
      solids: [floorSeg(0, 960), roof(40), wallL(), wallR()],
      traps: [
        new FallBlock(R(200, 40, 64, 42), R(180, 200, 104, 280)),
        new FallBlock(R(360, 40, 64, 42), R(340, 200, 104, 280)),
        new FallBlock(R(520, 40, 64, 42), R(500, 200, 104, 280)),
        new FallBlock(R(680, 40, 64, 42), R(660, 200, 104, 280)),
        new FallBlock(R(820, 40, 76, 42), R(770, 200, 40, 280), { shakeTime: 0.04 }),
      ],
    }),
  },
  // ---------------------------------------------------- 5  (NEW: moving platform)
  {
    name: "GOING UP?",
    build: () => ({
      spawn: { x: 60, y: 440 },
      door: new Door([{ x: 884, y: 416 }]),
      solids: [floorSeg(0, 300), floorSeg(620, 960), wallL(), wallR()],
      traps: [
        new MovingPlatform(R(300, 452, 100, 16), { toX: 520, speed: 95, pause: 0.5 }),
        new PopSpikes(806, 480, 70, R(706, 330, 18, 150), { delay: 0.05 }),
      ],
    }),
  },
  // ---------------------------------------------------- 6  (fleeing door)
  {
    name: "COME BACK HERE!",
    build: () => ({
      spawn: { x: 60, y: 440 },
      door: new Door(
        [
          { x: 870, y: 416 },
          { x: 470, y: 416 },
          { x: 120, y: 416 },
          { x: 856, y: 288 },
        ],
        { fleeDist: 105 }
      ),
      solids: [floorSeg(0, 960), R(640, 420, 92, 14), R(800, 352, 160, 16), wallL(), wallR()],
      traps: [
        new PopSpikes(652, 420, 68, R(640, 320, 92, 100), { delay: 0.45 }),
      ],
    }),
  },
  // ---------------------------------------------------- 7  (NEW: conveyor)
  {
    name: "TREADMILL DAY",
    build: () => ({
      spawn: { x: 150, y: 440 },
      door: new Door([{ x: 884, y: 416 }]),
      solids: [floorSeg(120, 960), wallL(), wallR()],
      traps: [
        new Conveyor(R(300, 480, 320, 60), { dir: -1, force: 165 }),
        new PopSpikes(812, 480, 66, R(720, 330, 16, 150), { delay: 0.04 }),
      ],
    }),
  },
  // ---------------------------------------------------- 8  (sliding hole)
  {
    name: "THE FLOOR HATES YOU",
    build: () => ({
      spawn: { x: 55, y: 440 },
      door: new Door([{ x: 880, y: 416 }]),
      solids: [wallL(), wallR()],
      traps: [
        new SlidingHole(0, 960, { gapW: 96, startGap: 760, speed: 150, trigger: R(120, 300, 20, 180) }),
        new PopSpikes(806, 480, 64, R(756, 330, 16, 150), { delay: 0.03 }),
      ],
    }),
  },
  // ---------------------------------------------------- 9  (NEW: spring)
  {
    name: "BOING",
    build: () => ({
      spawn: { x: 60, y: 440 },
      door: new Door([{ x: 884, y: 226 }]),
      solids: [floorSeg(0, 440), R(480, 290, 480, 16), wallL(), wallR()],
      traps: [
        new Spring(360, 480, { power: -1220 }),
        new PopSpikes(700, 290, 60, R(580, 200, 18, 90), { delay: 0.3 }),
      ],
    }),
  },
  // ---------------------------------------------------- 10 (invert)
  {
    name: "?NOISUFNOC",
    build: () => ({
      spawn: { x: 55, y: 440 },
      door: new Door([{ x: 880, y: 416 }]),
      solids: [floorSeg(0, 350), floorSeg(430, 540), floorSeg(620, 960), wallL(), wallR()],
      traps: [
        new InvertZone(R(280, 0, 420, 480)),
        new StaticSpikes(355, 540, 70, { dir: "up", size: 40 }),
        new StaticSpikes(545, 540, 70, { dir: "up", size: 40 }),
        new PopSpikes(700, 480, 64, R(648, 330, 16, 150), { delay: 0.4 }),
      ],
    }),
  },
  // ---------------------------------------------------- 11 (NEW: blink platforms)
  {
    name: "NOW YOU SEE IT",
    build: () => ({
      spawn: { x: 60, y: 440 },
      door: new Door([{ x: 884, y: 416 }]),
      solids: [floorSeg(0, 250), floorSeg(740, 960), wallL(), wallR()],
      traps: [
        new BlinkPlatform(R(300, 430, 96, 16), { period: 1.7, onFrac: 0.62, phase: 0.0 }),
        new BlinkPlatform(R(444, 400, 96, 16), { period: 1.7, onFrac: 0.62, phase: 0.34 }),
        new BlinkPlatform(R(588, 430, 96, 16), { period: 1.7, onFrac: 0.62, phase: 0.68 }),
        new PopSpikes(806, 480, 66, R(720, 330, 16, 150), { delay: 0.05 }),
      ],
    }),
  },
  // ---------------------------------------------------- 12 (fake doors)
  {
    name: "PICK A DOOR",
    build: () => ({
      spawn: { x: 55, y: 440 },
      door: new Door([{ x: 884, y: 416 }]),
      solids: [floorSeg(0, 960), wallL(), wallR()],
      traps: [
        new FakeDoor(380, 416),
        new FakeDoor(600, 416),
        new FallBlock(R(800, 40, 70, 42), R(745, 200, 50, 280), { shakeTime: 0.05 }),
        new PopSpikes(700, 480, 70, R(560, 330, 30, 150), { delay: 0.85 }),
      ],
    }),
  },
  // ---------------------------------------------------- 13 (NEW: saw)
  {
    name: "SAW IT COMING",
    build: () => ({
      spawn: { x: 55, y: 440 },
      door: new Door([{ x: 884, y: 416 }]),
      solids: [floorSeg(0, 960), roof(30), wallL(), wallR()],
      traps: [
        new Saw([{ x: 300, y: 444 }, { x: 640, y: 444 }], { r: 24, speed: 165 }),
        new Saw([{ x: 520, y: 90 }, { x: 520, y: 430 }], { r: 22, speed: 185 }),
        new PopSpikes(820, 480, 64, R(740, 330, 16, 150), { delay: 0.04 }),
      ],
    }),
  },
  // ---------------------------------------------------- 14 (crushers)
  {
    name: "FLAT EARTH SOCIETY",
    build: () => ({
      spawn: { x: 50, y: 440 },
      door: new Door([{ x: 880, y: 416 }]),
      solids: [floorSeg(0, 960), roof(36), wallL(), wallR()],
      traps: [
        new Crusher(230, 92, { topY: 36, period: 1.9, phase: 0.0 }),
        new Crusher(450, 92, { topY: 36, period: 1.9, phase: 0.95 }),
        new Crusher(640, 92, { topY: 36, period: 1.9, phase: 0.45 }),
        new Crusher(806, 100, { topY: 36, trigger: R(770, 320, 12, 160), slamSpeed: 2100 }),
      ],
    }),
  },
  // ---------------------------------------------------- 15 (NEW: laser)
  {
    name: "SAY CHEESE",
    build: () => ({
      spawn: { x: 55, y: 440 },
      door: new Door([{ x: 884, y: 416 }]),
      solids: [floorSeg(0, 960), roof(30), wallL(), wallR()],
      traps: [
        new Laser({ x: 300, y: 30, len: 418, vertical: true, period: 2.2, warn: 0.55, fire: 0.5, phase: 0.0 }),
        new Laser({ x: 480, y: 30, len: 418, vertical: true, period: 2.2, warn: 0.55, fire: 0.5, phase: 0.5 }),
        new Laser({ x: 660, y: 30, len: 418, vertical: true, period: 2.2, warn: 0.55, fire: 0.5, phase: 1.0 }),
        new PopSpikes(820, 480, 64, R(740, 330, 16, 150), { delay: 0.04 }),
      ],
    }),
  },
  // ---------------------------------------------------- 16 (NEW: teleporter)
  {
    name: "MIND THE GAP",
    build: () => ({
      spawn: { x: 55, y: 440 },
      door: new Door([{ x: 884, y: 416 }]),
      solids: [floorSeg(0, 360), floorSeg(620, 960), wallL(), wallR()],
      traps: [
        new StaticSpikes(360, 540, 260, { dir: "up", size: 44 }),
        new Teleporter(300, 432, 648, 432, { w: 30, h: 48, twoWay: false }),
        new PopSpikes(806, 480, 66, R(720, 330, 16, 150), { delay: 0.05 }),
      ],
    }),
  },
  // ---------------------------------------------------- 17 (NEW: pendulum)
  {
    name: "TICK TOCK",
    build: () => ({
      spawn: { x: 55, y: 440 },
      door: new Door([{ x: 884, y: 416 }]),
      solids: [floorSeg(0, 960), roof(30), wallL(), wallR()],
      traps: [
        new Pendulum(240, 30, { len: 400, amp: 0.85, speed: 1.6, r: 18, phase: 0.0 }),
        new Pendulum(470, 30, { len: 400, amp: 0.85, speed: 1.6, r: 18, phase: 1.1 }),
        new Pendulum(700, 30, { len: 400, amp: 0.85, speed: 1.6, r: 18, phase: 2.2 }),
        new PopSpikes(844, 480, 58, R(764, 330, 14, 150), { delay: 0.04 }),
      ],
    }),
  },
  // ---------------------------------------------------- 18 (NEW: turret)
  {
    name: "INCOMING",
    build: () => ({
      spawn: { x: 55, y: 440 },
      door: new Door([{ x: 884, y: 416 }]),
      solids: [floorSeg(0, 960), wallL(), wallR()],
      traps: [
        new Turret(942, 430, { dir: -1, period: 1.3, speed: 300, phase: 0.0 }),
        new Turret(942, 388, { dir: -1, period: 1.7, speed: 250, phase: 0.6 }),
        new PopSpikes(300, 480, 64, null, { period: 1.8, phase: 0, holdOut: 0.7 }),
      ],
    }),
  },
  // ---------------------------------------------------- 19 (NEW: button + gate)
  {
    name: "PRESS TO WIN",
    build: () => ({
      spawn: { x: 55, y: 440 },
      door: new Door([{ x: 884, y: 416 }]),
      solids: [floorSeg(0, 960), wallL(), wallR()],
      traps: [
        new Button(330, 470, "g", { momentary: false }),
        new Gate(R(620, 300, 28, 180), "g"),
        new FakeDoor(720, 416),
        new PopSpikes(812, 480, 66, R(740, 330, 16, 150), { delay: 0.05 }),
      ],
    }),
  },
  // ---------------------------------------------------- 20 (NEW: ferries + spikes)
  {
    name: "ELEVATOR ACTION",
    build: () => ({
      spawn: { x: 55, y: 440 },
      door: new Door([{ x: 884, y: 416 }]),
      solids: [floorSeg(0, 300), floorSeg(660, 960), R(450, 330, 120, 16), wallL(), wallR()],
      traps: [
        new StaticSpikes(300, 540, 360, { dir: "up", size: 46 }),
        new MovingPlatform(R(300, 452, 120, 16), { toY: 320, speed: 62, pause: 0.45 }),
        new MovingPlatform(R(560, 320, 120, 16), { toY: 452, speed: 62, pause: 0.45, phase: 0.5 }),
        new PopSpikes(812, 480, 64, R(740, 330, 16, 150), { delay: 0.05 }),
      ],
    }),
  },
  // ---------------------------------------------------- 21 (NEW: conveyor + crushers)
  {
    name: "RUNAWAY BELT",
    build: () => ({
      spawn: { x: 80, y: 440 },
      door: new Door([{ x: 884, y: 416 }]),
      solids: [floorSeg(0, 960), roof(30), wallL(), wallR()],
      traps: [
        new Conveyor(R(260, 480, 420, 60), { dir: 1, force: 150 }),
        new Crusher(360, 90, { topY: 30, period: 1.7, phase: 0.0 }),
        new Crusher(520, 90, { topY: 30, period: 1.7, phase: 0.85 }),
        new Crusher(660, 90, { topY: 30, period: 1.7, phase: 0.4 }),
        new PopSpikes(812, 480, 64, R(740, 330, 16, 150), { delay: 0.04 }),
      ],
    }),
  },
  // ---------------------------------------------------- 22 (NEW: springs)
  {
    name: "SPRING FEVER",
    build: () => ({
      spawn: { x: 60, y: 440 },
      door: new Door([{ x: 884, y: 416 }]),
      solids: [floorSeg(0, 300), floorSeg(460, 650), floorSeg(790, 960), wallL(), wallR()],
      traps: [
        new StaticSpikes(300, 540, 160, { dir: "up", size: 44 }),
        new StaticSpikes(650, 540, 140, { dir: "up", size: 44 }),
        new Spring(250, 480, { power: -1080 }),
        new Spring(600, 480, { power: -1080 }),
        new PopSpikes(820, 480, 64, R(742, 330, 16, 150), { delay: 0.05 }),
      ],
    }),
  },
  // ---------------------------------------------------- 23 (NEW: blink + saw)
  {
    name: "PEEKABOO",
    build: () => ({
      spawn: { x: 55, y: 440 },
      door: new Door([{ x: 884, y: 416 }]),
      solids: [floorSeg(0, 260), floorSeg(700, 960), wallL(), wallR()],
      traps: [
        new StaticSpikes(260, 540, 440, { dir: "up", size: 46 }),
        new BlinkPlatform(R(320, 420, 100, 16), { period: 1.6, onFrac: 0.6, phase: 0.0 }),
        new BlinkPlatform(R(540, 420, 100, 16), { period: 1.6, onFrac: 0.6, phase: 0.5 }),
        new Saw([{ x: 480, y: 150 }, { x: 480, y: 360 }], { r: 22, speed: 180 }),
        new PopSpikes(806, 480, 66, R(720, 330, 16, 150), { delay: 0.05 }),
      ],
    }),
  },
  // ---------------------------------------------------- 24 (NEW: turret + laser)
  {
    name: "CROSSFIRE",
    build: () => ({
      spawn: { x: 55, y: 440 },
      door: new Door([{ x: 884, y: 416 }]),
      solids: [floorSeg(0, 960), roof(30), wallL(), wallR()],
      traps: [
        new Turret(942, 430, { dir: -1, period: 1.2, speed: 300 }),
        new Laser({ x: 430, y: 30, len: 418, vertical: true, period: 2.0, warn: 0.5, fire: 0.45, phase: 0.0 }),
        new Laser({ x: 620, y: 30, len: 418, vertical: true, period: 2.0, warn: 0.5, fire: 0.45, phase: 0.5 }),
        new PopSpikes(280, 480, 64, null, { period: 1.7, phase: 0, holdOut: 0.7 }),
      ],
    }),
  },
  // ---------------------------------------------------- 25 (NEW: teleporter + platform)
  {
    name: "PORTAL HOPPER",
    build: () => ({
      spawn: { x: 55, y: 440 },
      door: new Door([{ x: 884, y: 196 }]),
      solids: [floorSeg(0, 300), floorSeg(640, 960), R(760, 260, 200, 16), wallL(), wallR()],
      traps: [
        new StaticSpikes(300, 540, 340, { dir: "up", size: 46 }),
        new MovingPlatform(R(320, 452, 100, 16), { toX: 520, speed: 95, pause: 0.4 }),
        new Teleporter(700, 432, 820, 222, { w: 30, h: 48, twoWay: false }),
        new PopSpikes(806, 260, 60, R(720, 180, 16, 80), { delay: 0.05 }),
      ],
    }),
  },
  // ---------------------------------------------------- 26 (NEW: pop spikes + lasers)
  {
    name: "RHYTHM HELL",
    build: () => ({
      spawn: { x: 55, y: 440 },
      door: new Door([{ x: 884, y: 416 }]),
      solids: [floorSeg(0, 960), roof(30), wallL(), wallR()],
      traps: [
        new PopSpikes(240, 480, 64, null, { period: 1.5, phase: 0.0, holdOut: 0.7 }),
        new PopSpikes(360, 480, 64, null, { period: 1.5, phase: 0.3, holdOut: 0.7 }),
        new PopSpikes(480, 480, 64, null, { period: 1.5, phase: 0.6, holdOut: 0.7 }),
        new Laser({ x: 600, y: 30, len: 418, vertical: true, period: 1.8, warn: 0.45, fire: 0.4, phase: 0.0 }),
        new Laser({ x: 720, y: 30, len: 418, vertical: true, period: 1.8, warn: 0.45, fire: 0.4, phase: 0.9 }),
        new PopSpikes(844, 480, 58, R(770, 330, 14, 150), { delay: 0.04 }),
      ],
    }),
  },
  // ---------------------------------------------------- 27 (NEW: mixed sampler)
  {
    name: "KITCHEN SINK",
    build: () => ({
      spawn: { x: 55, y: 440 },
      door: new Door([{ x: 884, y: 416 }]),
      solids: [floorSeg(0, 360), floorSeg(540, 960), roof(30), wallL(), wallR()],
      traps: [
        new Conveyor(R(120, 480, 200, 60), { dir: 1, force: 120 }),
        new StaticSpikes(360, 540, 180, { dir: "up", size: 44 }),
        new MovingPlatform(R(360, 452, 100, 16), { toX: 450, speed: 80, pause: 0.4 }),
        new Saw([{ x: 660, y: 150 }, { x: 660, y: 360 }], { r: 20, speed: 170 }),
        new Crusher(770, 90, { topY: 30, period: 1.8, phase: 0.3 }),
        new PopSpikes(844, 480, 58, R(800, 330, 14, 150), { delay: 0.04 }),
      ],
    }),
  },
  // ---------------------------------------------------- 28 (NEW: trust nobody)
  {
    name: "TRUST NOBODY",
    build: () => ({
      spawn: { x: 55, y: 440 },
      door: new Door([{ x: 884, y: 416 }]),
      solids: [floorSeg(0, 620), floorSeg(770, 960), wallL(), wallR()],
      traps: [
        new FakeDoor(300, 416),
        new FakeDoor(520, 416),
        new CollapseFloor(R(620, 480, 150, 60), R(560, 300, 30, 180)),
        new Button(700, 470, "x", { momentary: false }),
        new FallBlock(R(820, 40, 70, 42), R(790, 200, 40, 280), { shakeTime: 0.05 }),
      ],
    }),
  },
  // ---------------------------------------------------- 29 (the gauntlet)
  {
    name: "THE OLD GAUNTLET",
    build: () => ({
      spawn: { x: 45, y: 440 },
      door: new Door(
        [
          { x: 884, y: 416 },
          { x: 70, y: 200 },
        ],
        { fleeDist: 70 }
      ),
      solids: [
        floorSeg(0, 230), floorSeg(360, 960, 480),
        R(40, 264, 130, 16), R(205, 336, 90, 14), R(330, 410, 80, 14),
        wallL(), wallR(),
      ],
      traps: [
        new CollapseFloor(R(230, 480, 130, 60), R(170, 280, 24, 200)),
        new FallBlock(R(420, 40, 64, 42), R(400, 200, 104, 280)),
        new SlidingHole(500, 790, { gapW: 88, startGap: 740, speed: 135, trigger: R(470, 300, 20, 180) }),
        new PopSpikes(800, 480, 70, R(750, 330, 20, 150), { delay: 0.05 }),
        new PopSpikes(218, 336, 64, R(205, 240, 90, 96), { delay: 0.5 }),
      ],
    }),
  },
  // ---------------------------------------------------- 30 (NEW: finale)
  {
    name: "THE FINAL FABLE",
    build: () => ({
      spawn: { x: 50, y: 440 },
      door: new Door(
        [
          { x: 884, y: 416 },
          { x: 110, y: 236 },
        ],
        { fleeDist: 78 }
      ),
      solids: [floorSeg(0, 250), floorSeg(700, 960), oneWay(40, 300, 210, 16), roof(30), wallL(), wallR()],
      traps: [
        new Spring(150, 480, { power: -1000 }),
        new MovingPlatform(R(280, 452, 100, 16), { toX: 560, speed: 100, pause: 0.35 }),
        new Saw([{ x: 470, y: 150 }, { x: 470, y: 430 }], { r: 22, speed: 190 }),
        new Laser({ x: 610, y: 30, len: 418, vertical: true, period: 1.9, warn: 0.45, fire: 0.4 }),
        new PopSpikes(806, 480, 66, R(720, 330, 16, 150), { delay: 0.05 }),
        new StaticSpikes(250, 540, 450, { dir: "up", size: 44 }),
      ],
    }),
  },
];
})();
const LEVEL_NAMES_AR1 = [
  "مفيش حاجة هنا","مشاكل ثقة","وضع شائك","السما بتقع","طالعين ولا إيه؟",
  "ارجع هنا!","يوم المشاية","الأرض بتكرهك","بوينج","؟شوشرة",
  "دلوقتي شفتها","اختار باب","شفتها جاية","جمعية الأرض المسطحة","ابتسم للكاميرا",
  "خد بالك من الفجوة","تك توك","جاي عليك","دوس عشان تكسب","الأسانسير",
  "السير الهارب","حمى السوسته","بيكابو","نار من كل ناحية","نطاط البوابات",
  "جحيم الإيقاع","حوض المطبخ","متثقش في حد","الممر القديم","الحكاية الأخيرة",
];
let LEVELS = MODE === 2 ? LEVELS2 : LEVELS1;
let LEVEL_NAMES_AR = MODE === 2 ? LEVEL_NAMES_AR2 : LEVEL_NAMES_AR1;
LEVEL_BGS = MODE === 2 ? LEVEL_BGS2 : LEVEL_BGS1;
function setMode(m, save = true) {
  MODE = m === 2 ? 2 : 1;
  LEVELS = MODE === 2 ? LEVELS2 : LEVELS1;
  LEVEL_NAMES_AR = MODE === 2 ? LEVEL_NAMES_AR2 : LEVEL_NAMES_AR1;
  LEVEL_BGS = MODE === 2 ? LEVEL_BGS2 : LEVEL_BGS1;
  if (save) { try { localStorage.setItem("de_mode", String(MODE)); } catch {} }
  loadProgress(); updateDeathHud(); refreshModeUI();
  if (typeof applyLang === "function") applyLang(curLang, false);
}
let vignetteCache = { mode: null, grad: null };

// ================================================================ GAME
const Game = {
  state: "menu",
  levelIndex: 0,
  level: null,
  player: null,
  deaths: 0,
  invertControls: false,
  flags: {},
  deathT: 0,
  deathLine: "",
  deathX: 0,
  deathY: 0,
  winT: 0,
  shakeAmt: 0,
  shakeT: 0,
  wipe: 0,
  wipeDir: 0,
  wipeNext: null,
  time: 0,
  playTime: 0, // seconds in levels, persisted (de_playtime)
  _playSaveT: 0,
  camX: 0, camY: 0, gravDir: 1,
  endingT: 0,
  endingFlags: {},
  paused: false,

  shake(amt, t) { this.shakeAmt = Math.max(this.shakeAmt, amt); this.shakeT = Math.max(this.shakeT, t); },

  loadLevel(i) {
    this.levelIndex = i;
    const def = LEVELS[i];
    this.flags = {};
    this.level = def.build();
    this.level.name = def.name;
    this.level.w = this.level.w || W;
    this.level.h = this.level.h || H;
    this.camX = 0; this.camY = Math.max(0, this.level.h - H); this.freezeT = 0;
    this.revealCount = 0; this.lastReveal = null;
    this.gravDir = 1;
    this.spawnPlayer();
    stains = [];
    clearParticles();
    document.getElementById("hud-levelname").textContent =
      curLang === "ar" ? (LEVEL_NAMES_AR[i] || def.name) : def.name;
    document.getElementById("hud-levelnum").textContent = i + 1;
  },

  spawnPlayer() {
    const s = this.level.spawn;
    this.player = {
      x: s.x, y: s.y, w: 26, h: 32,
      vx: 0, vy: 0,
      grounded: false, coyote: 0, face: 1,
      squash: 0, jumping: false, scale: 1, surface: null,
    };
  },

  setPlayerScale(sc) {
    const p = this.player; if (!p) return false;
    const cx = p.x + p.w / 2, bottom = p.y + p.h, top = p.y;
    const nw = 26 * sc, nh = 32 * sc;
    const cand = { x: cx - nw / 2, y: this.gravDir > 0 ? bottom - nh : top, w: nw, h: nh };
    for (const sol of this.collectSolids()) {
      if (sol.oneWay) continue;
      if (aabb({ x: cand.x + 2, y: cand.y + 2, w: nw - 4, h: nh - 4 }, sol)) return false;
    }
    p.x = cand.x; p.y = cand.y; p.w = nw; p.h = nh; p.scale = sc;
    return true;
  },

  restartLevel(manual = false) {
    if (manual) { this.deaths++; saveProgress(); updateDeathHud(); }
    this.loadLevel(this.levelIndex);
    this.state = "play";
  },

  die(x, y) {
    if (this.state !== "play") return;
    this.deaths++;
    saveProgress();
    updateDeathHud();
    AudioFX.death();
    AudioFX.duck();
    spawnDeathBurst(x, y);
    addStain(x, y + 20);
    this.shake(9, 0.3);
    this.state = "dead";
    this.deathT = 0;
    this.deathX = x;
    this.deathY = y;
    const dl = deathLines(); this.deathLine = dl[Math.floor(Math.random() * dl.length)];
  },

  winLevel() {
    this.state = "win";
    this.winT = 0;
    if (this.level && this.level.door.startOpening) this.level.door.startOpening();
    AudioFX.win();
    const done = getDone();
    done[this.levelIndex] = true;
    try { localStorage.setItem(storePrefix() + "done", JSON.stringify(done)); } catch {};
  },

  startWipe(cb) {
    if (this.wipeDir !== 0) return; // one transition at a time
    this.wipeDir = 1;
    this.wipeNext = cb;
    // lock input during the transition so held keys don't leak into the next level
    for (const k in keys) keys[k] = false;
    touch.left = touch.right = touch.jump = false;
    jumpBuffered = 0;
  },

  requestRespawn() {
    if (this.state !== "dead" || this.deathT < 0.45) return;
    this.startWipe(() => { this.loadLevel(this.levelIndex); this.state = "play"; });
    this.state = "respawning";
  },

  update(dt) {
    if (this.paused) return;
    this.time += dt;
    if (["play", "dead", "win"].includes(this.state)) {
      this.playTime += dt;
      this._playSaveT += dt;
      if (this._playSaveT > 5) { this._playSaveT = 0; saveProgress(); }
    }
    if (this.state === "ending") this.updateEnding(dt);
    else if (this.state === "end" && Math.random() < dt * 2.2) spawnBoneConfetti(6);
    this.shakeT = Math.max(0, this.shakeT - dt);
    if (this.shakeT <= 0) this.shakeAmt = 0;
    updateParticles(dt);
    updateDeathFx(dt);

    if (this.wipeDir !== 0) {
      // eased in draw(); ~0.45s each way for a smooth, unhurried transition
      this.wipe += this.wipeDir * dt / 0.45;
      if (this.wipeDir > 0 && this.wipe >= 1) {
        this.wipe = 1;
        if (this.wipeNext) this.wipeNext();
        this.wipeNext = null;
        this.wipeDir = -1;
      } else if (this.wipeDir < 0 && this.wipe <= 0) {
        this.wipe = 0; this.wipeDir = 0;
      }
    }

    // input/gameplay locked while a transition wipe is running (incl. reveal)
    if (this.state === "play" && this.wipeDir === 0) this.updatePlay(dt);
    else if (this.state === "dead") {
      this.deathT += dt;
      for (const t of this.level.traps) t.update(dt, this);
      // stays dead until the player presses anywhere (see requestRespawn)
    } else if (this.state === "win") {
      this.winT += dt;
      this.level.door.update(dt, this); // door opening animation frames
      if (this.winT > 0.95) {
        this.state = "betweenLevels";
        if (this.levelIndex + 1 >= LEVELS.length) {
          this.startWipe(() => startEnding());
        } else {
          this.startWipe(() => { this.loadLevel(this.levelIndex + 1); this.state = "play"; });
        }
      }
    }
  },

  _solidsCache: [],
  collectSolids() {
    const out = this._solidsCache;
    out.length = 0;
    for (const s of this.level.solids) out.push(s);
    for (const t of this.level.traps) for (const s of t.solids()) out.push(s);
    return out;
  },

  updatePlay(dt) {
    const p = this.player;
    this.invertControls = false;

    for (const t of this.level.traps) t.update(dt, this);
    this.level.door.update(dt, this);

    let dir = 0;
    if (heldLeft()) dir -= 1;
    if (heldRight()) dir += 1;
    if (this.invertControls) dir = -dir;
    if (dir !== 0) p.face = dir;

    const surf = p.grounded ? p.surface : null;
    const SPEED = (surf === "glass" ? 385 : surf === "ice" ? 340 : 285) * (p.scale > 1.2 ? 0.92 : p.scale < 0.8 ? 1.05 : 1);
    let accel;
    if (!p.grounded) accel = 3400;
    else if (surf === "glass") accel = dir !== 0 ? 620 : 110;
    else if (surf === "ice") accel = dir !== 0 ? 1150 : 320;
    else accel = dir !== 0 ? 5200 : 6500;
    const target = dir * SPEED;
    if (target > p.vx) p.vx = Math.min(target, p.vx + accel * dt);
    else if (target < p.vx) p.vx = Math.max(target, p.vx - accel * dt);

    jumpBuffered = Math.max(0, jumpBuffered - dt);
    p.coyote = p.grounded ? 0.1 : Math.max(0, p.coyote - dt);
    if (jumpBuffered > 0 && p.coyote > 0) {
      p.vy = -645 * this.gravDir * (p.scale < 0.8 ? 0.9 : p.scale > 1.2 ? 1.06 : 1);
      p.grounded = false;
      p.coyote = 0;
      p.jumping = true;
      jumpBuffered = 0;
      AudioFX.jump();
      spawnDust(p.x + p.w / 2, p.y + p.h, 4);
    }
    if (p.vy * this.gravDir >= 0) p.jumping = false;
    if (!heldJump() && p.jumping && p.vy * this.gravDir < -220) { p.vy = -220 * this.gravDir; p.jumping = false; }

    p.vy = clamp(p.vy + 2150 * this.gravDir * dt, -980, 980);

    const solids = this.collectSolids();
    const wasGrounded = p.grounded;

    p.x += p.vx * dt;
    for (const s of solids) {
      if (s.oneWay) continue;
      if (aabb(p, s)) {
        if (p.vx > 0) p.x = s.x - p.w;
        else if (p.vx < 0) p.x = s.x + s.w;
        else p.x = p.x + p.w / 2 < s.x + s.w / 2 ? s.x - p.w : s.x + s.w;
        p.vx = 0;
      }
    }

    const prevBottom = p.y + p.h, prevTop = p.y;
    p.y += p.vy * dt;
    p.grounded = false;
    const prevSurface = p.surface; p.surface = null;
    for (const s of solids) {
      if (s.oneWay) {
        if (this.gravDir > 0 && p.vy > 0 && prevBottom <= s.y + 32 && aabb(p, s)) {
          p.y = s.y - p.h; p.grounded = true; p.surface = s.kind || "snow"; p.vy = 0;
        }
        continue;
      }
      if (aabb(p, s)) {
        if (p.vy * this.gravDir > 0) {
          p.y = this.gravDir > 0 ? s.y - p.h : s.y + s.h;
          p.grounded = true; p.surface = s.kind || "snow";
          if (!wasGrounded && Math.abs(p.vy) > 350) { AudioFX.land(); spawnDust(p.x + p.w / 2, this.gravDir > 0 ? p.y + p.h : p.y, 5); p.squash = 0.12; }
          p.vy = 0;
        } else if (p.vy * this.gravDir < 0) {
          p.y = this.gravDir > 0 ? s.y + s.h : s.y - p.h;
          p.vy = 0;
        }
      }
    }
    if (!p.grounded && wasGrounded && p.vy * this.gravDir >= 0) p.surface = prevSurface;
    p.squash = Math.max(0, p.squash - dt);

    for (const s of solids) {
      if (s.oneWay) continue;
      if (aabb(R(p.x + 4, p.y + 4, p.w - 8, p.h - 8), s)) {
        this.die(p.x + p.w / 2, p.y + p.h / 2);
        return;
      }
    }

    for (const t of this.level.traps) {
      if (t.check && t.check(this)) { this.die(p.x + p.w / 2, p.y + p.h / 2); return; }
      for (const k of t.kills()) {
        if (aabb(p, k)) { this.die(p.x + p.w / 2, p.y + p.h / 2); return; }
      }
    }

    if (p.y > this.level.h + 40 || p.y + p.h < -260) {
      this.deaths++;
      saveProgress();
      updateDeathHud();
      AudioFX.death();
      AudioFX.duck();
      spawnDeathBurst(p.x + p.w / 2, clamp(p.y, 20, this.level.h - 14));
      this.state = "dead";
      this.deathT = 0;
      this.deathX = p.x + p.w / 2;
      this.deathY = clamp(p.y, 30, this.level.h - 30);
      const dl = deathLines(); this.deathLine = dl[Math.floor(Math.random() * dl.length)];
      this.shake(6, 0.25);
      return;
    }

    // camera follows (wide/tall levels); single-screen levels stay locked
    const tx = clamp(p.x + p.w / 2 - W / 2, 0, Math.max(0, this.level.w - W));
    const ty = clamp(p.y + p.h / 2 - H / 2, 0, Math.max(0, this.level.h - H));
    const k = 1 - Math.pow(0.0015, dt);
    this.camX += (tx - this.camX) * k;
    this.camY += (ty - this.camY) * k;
    if (Math.abs(tx - this.camX) > 420) this.camX = tx;
    if (Math.abs(ty - this.camY) > 320) this.camY = ty;

    if (this.level.door.playerWins(p)) this.winLevel();
  },


  // ============================================================ ENDING
  // Cinematic: run to the giant door, it opens with light spill, flash,
  // new-world silhouette teaser, bone confetti, then the mode panel.
  // Timeline (s): run-in 0.15-2.2, pause, door opens 2.6-3.6,
  // walk into light 3.6-4.6, flash 4.05, reveal 4.3-5.2, panel 5.6.
  updateEnding(dt) {
    this.endingT += dt;
    const t = this.endingT, f = this.endingFlags;
    updateParticles(dt);
    if (t > 0.3 && t < 2.2 && Math.random() < dt * 14)
      spawnDust(lerp(-70, 352, clamp((t - 0.15) / 2.05, 0, 1)), 452, 1);
    if (t >= 2.6 && !f.door) { f.door = true; AudioFX.doorCreak(); AudioFX.endingRumble(); this.shake(4, 1.1); }
    if (t >= 4.05 && !f.flash) { f.flash = true; AudioFX.fanfare(); spawnBoneConfetti(70); }
    if (t > 4.1 && t < 5.4 && Math.random() < dt * 26) spawnBoneConfetti(3);
    if (t >= 5.6 && !f.panel) { f.panel = true; showEnd(); }
  },

  drawEnding() {
    const et = Math.min(this.endingT, 6);
    const open = clamp((et - 2.6) / 1.0, 0, 1);          // door opening amount
    const reveal = clamp((et - 4.3) / 0.9, 0, 1);        // new world crossfade
    const doorCx = W / 2, doorBase = 452, doorH = 362;
    const frame = et < 2.6 ? 0 : et < 3.0 ? 1 : et < 3.5 ? 2 : 3;

    // volcanic cave backdrop
    const bg = LEVEL_BGS[0];
    if (spriteReady(bg)) {
      const cropX = bg.naturalWidth * 0.14;
      const px = -((this.camX * 0.18) % 60), py = -((this.camY * 0.12) % 40);
        ctx.drawImage(bg, cropX, 0, bg.naturalWidth - cropX * 2, bg.naturalHeight, px - 30, py - 20, W + 90, H + 60);
    }
    ctx.fillStyle = `rgba(5,5,8,${0.42 - open * 0.14})`;
    ctx.fillRect(0, 0, W, H);

    // new world teaser: silhouette art crossfading over the cave
    const newBg = LEVEL_BGS[2]; // doors-library cave, mysterious tint
    if (reveal > 0 && spriteReady(newBg)) {
      ctx.save();
      ctx.globalAlpha = reveal * 0.92;
      ctx.filter = "hue-rotate(155deg) saturate(1.1) brightness(0.98)";
      const cropX = newBg.naturalWidth * 0.14;
      ctx.drawImage(newBg, cropX, 0, newBg.naturalWidth - cropX * 2, newBg.naturalHeight, 0, 0, W, H);
      ctx.restore();
      ctx.fillStyle = `rgba(4,10,16,${reveal * 0.34})`;
      ctx.fillRect(0, 0, W, H);
    }

    // light spill from the doorway onto the floor
    if (open > 0) {
      const spill = ctx.createRadialGradient(doorCx, doorBase - 60, 10, doorCx, doorBase - 60, 430);
      spill.addColorStop(0, `rgba(255,214,170,${0.55 * open})`);
      spill.addColorStop(0.45, `rgba(237,10,6,${0.28 * open})`);
      spill.addColorStop(1, "rgba(237,10,6,0)");
      ctx.fillStyle = spill;
      ctx.fillRect(0, 0, W, H);
      ctx.save();
      ctx.globalAlpha = 0.34 * open;
      ctx.fillStyle = "#ffd9a8";
      ctx.beginPath();
      ctx.moveTo(doorCx - 62, doorBase);
      ctx.lineTo(doorCx + 62, doorBase);
      ctx.lineTo(doorCx + 250, H);
      ctx.lineTo(doorCx - 250, H);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // ground
    if (!drawTiledSprite(SPRITES["plat-ice"], -10, doorBase, W + 20, H - doorBase, 90))
      drawStoneRect(-10, doorBase, W + 20, H - doorBase);

    // giant door (existing opening frames, scaled large)
    const doorImg = SPRITES["door" + (frame + 1)];
    let doorW = doorH * 0.79;
    if (spriteReady(doorImg)) {
      doorW = doorH * doorImg.naturalWidth / doorImg.naturalHeight;
      const glow = ctx.createRadialGradient(doorCx, doorBase - doorH / 2, 10, doorCx, doorBase - doorH / 2, doorH * 0.85);
      glow.addColorStop(0, `rgba(237,10,6,${0.22 + open * 0.4})`);
      glow.addColorStop(1, "rgba(237,10,6,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(doorCx - doorH, doorBase - doorH * 1.2, doorH * 2, doorH * 1.4);
      ctx.drawImage(doorImg, doorCx - doorW / 2, doorBase - doorH, doorW, doorH);
    } else {
      drawDoorShape(doorCx - 60, doorBase - doorH * 0.66, 120, doorH * 0.66, null, frame);
    }

    // new world silhouette inside the open doorway (over the bright interior)
    if (frame >= 2 && spriteReady(newBg)) {
      ctx.save();
      ctx.globalAlpha = clamp((et - 3.2) / 0.7, 0, 1) * (1 - reveal * 0.55);
      ctx.beginPath();
      const aw = doorW * 0.52, ah = doorH * 0.72, ax = doorCx - aw / 2, ay = doorBase - ah;
      ctx.moveTo(ax, doorBase);
      ctx.lineTo(ax, ay + aw / 2);
      ctx.quadraticCurveTo(ax, ay, doorCx, ay);
      ctx.quadraticCurveTo(ax + aw, ay, ax + aw, ay + aw / 2);
      ctx.lineTo(ax + aw, doorBase);
      ctx.closePath();
      ctx.clip();
      ctx.filter = "hue-rotate(155deg) saturate(1.15) brightness(0.85)";
      ctx.drawImage(newBg, ax - aw * 0.4, ay - 30, aw * 1.8, ah * 1.15);
      ctx.restore();
    }

    // character: run in, pause, then walk into the light shrinking away
    let cx, ch = 118, alpha = 1, sprite;
    if (et < 2.2) {
      const k = easeInOut(clamp((et - 0.15) / 2.05, 0, 1));
      cx = lerp(-70, doorCx - 128, k);
      sprite = "run" + (1 + Math.floor(et / 0.11) % 4);
    } else if (et < 3.6) {
      cx = doorCx - 128;
      sprite = et < 3.1 ? "idle" : "pose-victory";
    } else {
      const k = clamp((et - 3.6) / 1.1, 0, 1);
      cx = lerp(doorCx - 128, doorCx, easeInOut(k));
      ch = 118 * (1 - k * 0.48);
      alpha = 1 - k * 0.82;
      sprite = "run" + (1 + Math.floor(et / 0.16) % 4);
    }
    const img = SPRITES[sprite];
    if (spriteReady(img) && alpha > 0.02) {
      const bob = et < 2.2 ? Math.abs(Math.sin(et * 16)) * 3 : Math.sin(et * 2.6) * 1.6;
      const cw = ch * img.naturalWidth / img.naturalHeight;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.beginPath();
      ctx.ellipse(cx, doorBase + 4, cw * 0.42, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(img, cx - cw / 2, doorBase - ch - bob, cw, ch);
      ctx.restore();
    }

    drawParticles();

    // flash at the reveal moment
    if (et > 4.0 && et < 4.55) {
      const fk = 1 - Math.abs(et - 4.18) / 0.37;
      ctx.fillStyle = `rgba(255,238,220,${clamp(fk, 0, 1) * 0.75})`;
      ctx.fillRect(0, 0, W, H);
    }

    // cinematic letterbox bars (in at start, out as the panel arrives)
    const barIn = clamp(et / 0.5, 0, 1) * clamp((5.7 - et) / 0.5, 0, 1);
    const barH = 44 * easeInOut(barIn);
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, barH);
    ctx.fillRect(0, H - barH, W, barH);

    if (this.state === "ending" && et > 0.8 && et < 5.4) {
      ctx.save();
      ctx.globalAlpha = 0.55 + 0.3 * Math.sin(this.time * 3);
      ctx.fillStyle = "#f4f4f5";
      ctx.font = `600 15px ${FONT}`;
      ctx.textAlign = "center";
      ctx.fillText(t("skipHint"), W / 2, H - 16);
      ctx.restore();
    }
  },

  // ============================================================== draw
  draw() {
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = theme.paper;
    ctx.fillRect(0, 0, W, H);
    if (this.state === "ending" || this.state === "end") {
      if (this.shakeAmt > 0)
        ctx.translate(rand(-this.shakeAmt, this.shakeAmt), rand(-this.shakeAmt, this.shakeAmt));
      this.drawEnding();
      ctx.restore();
      this.drawWipe();
      return;
    }
    // world artwork behind gameplay (cover; 1280x720 art == 16:9 canvas)
    if (this.level) {
      const bg = LEVEL_BGS[clamp(Math.floor(this.levelIndex / 10), 0, 2)];
      if (spriteReady(bg)) {
        // crop 14% off each side of the artwork: the pillars/rocks painted
        // at the left/right edges sat beside the play area in every level
        // (user asked to remove them); center art fills the canvas instead.
        const cropX = bg.naturalWidth * 0.14;
        ctx.drawImage(bg, cropX, 0, bg.naturalWidth - cropX * 2, bg.naturalHeight, 0, 0, W, H);
        // subtle shade so platforms/character pop; light theme gets a
        // gentle light veil (never a white wash) to keep black platforms readable
        ctx.fillStyle = "rgba(4,12,24,0.30)";
        ctx.fillRect(0, 0, W, H);
      }
    }

    if (this.shakeAmt > 0) {
      ctx.translate(rand(-this.shakeAmt, this.shakeAmt), rand(-this.shakeAmt, this.shakeAmt));
    }

    if (this.level) {
      ctx.save();
      ctx.translate(-Math.round(this.camX), -Math.round(this.camY));
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = "#d4d4d8";
      for (const s of stains) {
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      for (const s of this.level.solids) {
        if (s.x + s.w < this.camX - 40 || s.x > this.camX + W + 40 || s.y + s.h < this.camY - 40 || s.y > this.camY + H + 40) continue;
        const dh = Math.min(s.h, (this.level.h || H) - s.y + 60);
        if (!drawSolidSprite(s.x, s.y, s.w, dh, s.kind)) drawStoneRect(s.x, s.y, s.w, dh);
      }

      // door AFTER solids: floating-slab art extends below its hitbox and
      // used to cover the lower half of a door standing on it (level 6).
      this.level.door.draw();

      for (const t of this.level.traps) t.draw();

      if (this.state === "play" || this.state === "win" || this.state === "betweenLevels") this.drawPlayer();

      drawParticles();
      drawDeathFx();
      if (this.state === "dead" || this.state === "respawning") this.drawGhost();
      ctx.restore(); // back to screen space for vignette + death/win text


      // Darkness levels: light circle around player only
      const dark = this.level.traps.find(t=>t.constructor.name==="Darkness");
      if(dark&&this.player){const px=this.player.x+this.player.w/2-this.camX,py=this.player.y+this.player.h/2-this.camY;
        const dg=ctx.createRadialGradient(px,py,dark.radius*0.35,px,py,dark.radius);
        dg.addColorStop(0,"rgba(2,6,14,0)");dg.addColorStop(1,"rgba(2,6,14,0.96)");
        ctx.fillStyle=dg;ctx.fillRect(0,0,W,H);}
      // Freeze timer bar
      const fz=this.level.traps.find(t=>t.constructor.name==="FreezeTimer");
      if(fz&&this.state==="play"){const k=clamp(1-(this.freezeT||0)/fz.limit,0,1);
        ctx.fillStyle="rgba(0,0,0,.55)";ctx.fillRect(W/2-130,14,260,16);
        ctx.fillStyle=k>0.35?"#7fd4ff":"#ff5040";ctx.fillRect(W/2-127,17,254*k,10);
        }
      // vignette (gradient cached)
      if (!vignetteCache.grad) {
        const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.34, W / 2, H / 2, H * 0.95);
        vg.addColorStop(0, "rgba(0,0,0,0)");
        vg.addColorStop(1, theme.vignette);
        vignetteCache = { grad: vg };
      }
      ctx.fillStyle = vignetteCache.grad;
      ctx.fillRect(0, 0, W, H);

      if (this.state === "dead" || this.state === "respawning") {
        const a = clamp(this.deathT * 4, 0, 1);
        ctx.globalAlpha = a;
        ctx.fillStyle = theme.danger;
        ctx.font = `900 58px ${FONT}`;
        ctx.textAlign = "center";
        // exactly two shakes over 0.38s, then perfectly still (restrained, not a party)
        const shakeT = 0.38;
        const wob = this.deathT < shakeT
          ? Math.sin((this.deathT / shakeT) * Math.PI * 4) * 5 * (1 - this.deathT / shakeT)
          : 0;
        ctx.fillText(this.deathLine, W / 2 + wob, H / 2 - 30);
        ctx.globalAlpha = 1;
        if (this.state === "dead" && this.deathT > 0.45) {
          const fadeIn = clamp((this.deathT - 0.45) * 2.5, 0, 1);
          ctx.globalAlpha = fadeIn * (0.62 + 0.28 * Math.sin(this.time * 3.2));
          ctx.fillStyle = theme.muted;
          ctx.font = `600 17px ${FONT}`;
          ctx.textAlign = "center";
          ctx.fillText(t("reviveHint"), W / 2, IS_TOUCH ? H - 118 : H - 30);
          ctx.globalAlpha = 1;
        }
      }

      if (this.state === "win" || this.state === "betweenLevels") {
        const a = clamp(this.winT * 5, 0, 1);
        ctx.globalAlpha = a;
        ctx.fillStyle = theme.accent;
        ctx.font = `900 52px ${FONT}`;
        ctx.textAlign = "center";
        ctx.fillText(this.levelIndex + 1 >= LEVELS.length ? t("what") : t("fineNext"), W / 2, H / 2 - 40);
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
    this.drawWipe();
  },

  drawWipe() {
    if (this.wipe > 0.001) {
      const e = easeInOut(clamp(this.wipe, 0, 1));
      const maxR = Math.hypot(W, H) / 2 + 40;
      const r = (1 - e) * maxR;
      // soft fade under the circular wipe so the cut never feels abrupt
      ctx.globalAlpha = e * 0.45;
      ctx.fillStyle = theme.wipe;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.rect(0, 0, W, H);
      ctx.arc(W / 2, H / 2, Math.max(r, 0), 0, Math.PI * 2, true);
      ctx.fill();
    }
  },

  // cached radial glow sprite (no shadowBlur in the hot path)
  _glowSprite(color) {
    if (!this._glowCache) this._glowCache = {};
    if (!this._glowCache[color]) {
      const c = document.createElement("canvas");
      c.width = c.height = 96;
      const g = c.getContext("2d");
      const grad = g.createRadialGradient(48, 48, 4, 48, 48, 48);
      grad.addColorStop(0, color);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, 96, 96);
      this._glowCache[color] = c;
    }
    return this._glowCache[color];
  },

  // ghost sprite rises from the death point and hovers, bobbing gently,
  // while waiting for the respawn press (no blood, just the spirit)
  drawGhost() {
    const img = SPRITES.ghost;
    if (!spriteReady(img)) return;
    const t = this.deathT;
    const rise = Math.min(t / 1.1, 1);
    const ease = 1 - Math.pow(1 - rise, 3);
    const bob = Math.sin(this.time * 2.4) * 4 * rise;
    const sway = Math.sin(this.time * 1.7) * 3 * rise;
    const gh = 62, gw = gh * img.naturalWidth / img.naturalHeight;
    const gx = this.deathX + sway;
    const gy = this.deathY - ease * 56 + bob;
    ctx.save();
    // soft pale glow behind the ghost
    ctx.globalAlpha = 0.35 * ease;
    const glow = this._glowSprite("rgba(220,240,255,0.85)");
    ctx.drawImage(glow, gx - 52, gy - gh / 2 - 52, 104, 104);
    ctx.globalAlpha = (0.25 + 0.75 * ease) * (0.88 + 0.12 * Math.sin(this.time * 3));
    ctx.drawImage(img, gx - gw / 2, gy - gh / 2, gw, gh);
    ctx.restore();
  },

  drawPlayer() {
    const p = this.player;
    let name = this.state === "win" ? "pose-victory" : "idle";
    if (!p.grounded) name = p.vy * this.gravDir < -40 ? "jump" : "fall";
    else if (Math.abs(p.vx) > 30) name = "run" + (1 + Math.floor(performance.now() / 110) % 4);
    const img = SPRITES[name];
    if (!spriteReady(img)) { this.drawPlayerFallback(); return; }
    const squashY = p.squash > 0 ? 1 - p.squash * 2.2 : 1;
    const stretchY = !p.grounded ? clamp(1 + Math.abs(p.vy) / 3200, 1, 1.12) : squashY;
    const cx = p.x + p.w / 2, by = this.gravDir > 0 ? p.y + p.h : p.y;
    if (p.grounded) {
      ctx.save(); ctx.globalAlpha = 0.5; ctx.fillStyle = theme.shadow;
      ctx.beginPath(); ctx.ellipse(cx, by + (this.gravDir > 0 ? 2 : -2), p.w * 0.85, 4.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    let H = 58 * (p.scale || 1);
    if (this.state === "win") { // shrink + fade as he steps into the open door
      const k = clamp(this.winT / 0.8, 0, 1);
      H = 58 * (p.scale || 1) * (1 - k * 0.45);
      ctx.save(); ctx.globalAlpha = 1 - k * 0.85;
      const Wd2 = H * img.naturalWidth / img.naturalHeight;
      ctx.translate(cx, by); ctx.scale(p.face < 0 ? -1 : 1, 1);
      ctx.drawImage(img, -Wd2 / 2, -H, Wd2, H);
      ctx.restore(); return;
    }
    const Wd = H * img.naturalWidth / img.naturalHeight;
    const bob = p.grounded && Math.abs(p.vx) <= 30 ? Math.sin(performance.now() / 480) * 0.8 : 0;
    ctx.save();
    ctx.translate(cx, by + bob * this.gravDir);
    ctx.scale((p.face < 0 ? -1 : 1) / stretchY, stretchY * this.gravDir);
    ctx.drawImage(img, -Wd / 2, -H, Wd, H);
    ctx.restore();
    if (p.grounded && Math.abs(p.vx) > 180 && Math.random() < 0.25) spawnDust(p.x + p.w / 2 - p.face * 10, p.y + p.h, 1);
  },

  drawPlayerFallback() {
    const p = this.player;
    const squashY = p.squash > 0 ? 1 - p.squash * 2.2 : 1;
    const stretchY = !p.grounded ? clamp(1 + Math.abs(p.vy) / 2600, 1, 1.18) : squashY;
    const sx = 1 / stretchY;
    const cx = p.x + p.w / 2, by = p.y + p.h;
    const now = performance.now();

    // ground shadow (wider, matches the bigger visual)
    if (p.grounded) {
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = theme.shadow;
      ctx.beginPath();
      ctx.ellipse(cx, by + 2, p.w * 0.78, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(cx, by);
    ctx.scale(sx, stretchY);

    // Concept-quality character: big coordinated skull + chunky black body.
    // Visual is larger than the 26x32 hitbox; physics untouched.
    const lookX = p.face * 3;
    const lookY = clamp(p.vy / 700, -2.4, 2.4);
    const moving = p.grounded && Math.abs(p.vx) > 30;
    const swing = moving ? Math.sin(now / 68) : 0;
    const airPose = !p.grounded;
    const bob = moving ? Math.abs(Math.sin(now / 68)) * 1.6 : Math.sin(now / 480) * 0.7;
    const ink = "#0a0a0c";

    // soft red glow behind the skull (cached sprite, cheap drawImage)
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.drawImage(this._glowSprite("rgba(225,6,0,0.55)"), -34, -72 - bob, 68, 68);
    ctx.restore();

    ctx.translate(0, -bob);

    // ---- legs: thick, with feet ----
    ctx.strokeStyle = ink;
    ctx.lineCap = "round";
    ctx.lineWidth = 8;
    const legL = airPose ? [-6, -3] : [-5 + swing * 6, 0];
    const legR = airPose ? [7, -5] : [5 - swing * 6, 0];
    ctx.beginPath();
    ctx.moveTo(-5, -9); ctx.lineTo(legL[0], legL[1] - 2);
    ctx.moveTo(5, -9); ctx.lineTo(legR[0], legR[1] - 2);
    ctx.stroke();
    ctx.fillStyle = ink;
    for (const [fx, fy] of [legL, legR]) {
      ctx.beginPath();
      ctx.ellipse(fx + p.face * 1.5, fy - 1.6, 5.2, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // ---- arms: thick, swinging / raised in air ----
    ctx.lineWidth = 7.5;
    const armL = airPose ? [-15, -26] : [-14, -11 + swing * 4];
    const armR = airPose ? [15, -28] : [14, -11 - swing * 4];
    ctx.beginPath();
    ctx.moveTo(-8, -19); ctx.lineTo(armL[0], armL[1]);
    ctx.moveTo(8, -19); ctx.lineTo(armR[0], armR[1]);
    ctx.stroke();
    for (const [hx, hy] of [armL, armR]) {
      ctx.beginPath(); ctx.arc(hx, hy, 4, 0, Math.PI * 2); ctx.fill();
    }

    // ---- torso: chunky rounded body with rim light ----
    const torsoGrad = ctx.createLinearGradient(-11, -26, 11, -4);
    torsoGrad.addColorStop(0, "#26262c");
    torsoGrad.addColorStop(0.55, ink);
    torsoGrad.addColorStop(1, "#000000");
    ctx.fillStyle = torsoGrad;
    roundRect(-11, -26, 22, 19, 9);
    ctx.fill();
    ctx.strokeStyle = "rgba(244,244,245,0.4)";
    ctx.lineWidth = 1.6;
    roundRect(-11, -26, 22, 19, 9);
    ctx.stroke();
    // belly highlight
    ctx.fillStyle = "rgba(244,244,245,0.10)";
    ctx.beginPath();
    ctx.ellipse(-3.5, -16, 5.5, 7, 0.25, 0, Math.PI * 2);
    ctx.fill();
    // red scarf knot
    ctx.fillStyle = theme.danger;
    ctx.beginPath(); ctx.arc(0, -24.5, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-2.5, -22); ctx.lineTo(-6.5 - swing * 2, -15); ctx.lineTo(-1, -16.5);
    ctx.closePath(); ctx.fill();

    // ---- skull: big cranium + narrower jaw, shaded ----
    const skullX = lookX * 0.45;
    const skullY = -40; // cranium center; top reaches ~-56
    const skullPath = () => {
      ctx.beginPath();
      ctx.moveTo(skullX - 10, skullY + 13);
      ctx.bezierCurveTo(skullX - 17.5, skullY + 8, skullX - 18, skullY - 6, skullX - 12, skullY - 12.5);
      ctx.bezierCurveTo(skullX - 6, skullY - 17.5, skullX + 6, skullY - 17.5, skullX + 12, skullY - 12.5);
      ctx.bezierCurveTo(skullX + 18, skullY - 6, skullX + 17.5, skullY + 8, skullX + 10, skullY + 13);
      ctx.lineTo(skullX + 8.5, skullY + 18.5);
      ctx.quadraticCurveTo(skullX + 8.5, skullY + 21.5, skullX + 5, skullY + 21.5);
      ctx.lineTo(skullX - 5, skullY + 21.5);
      ctx.quadraticCurveTo(skullX - 8.5, skullY + 21.5, skullX - 8.5, skullY + 18.5);
      ctx.closePath();
    };
    const skullGrad = ctx.createLinearGradient(skullX - 16, skullY - 16, skullX + 14, skullY + 20);
    skullGrad.addColorStop(0, "#ffffff");
    skullGrad.addColorStop(0.6, "#f1f1f4");
    skullGrad.addColorStop(1, "#c9c9d1");
    skullPath();
    ctx.fillStyle = skullGrad;
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.6;
    ctx.lineJoin = "round";
    ctx.stroke();
    // cranium highlight
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.beginPath();
    ctx.ellipse(skullX - 7, skullY - 9, 6.5, 4, -0.6, 0, Math.PI * 2);
    ctx.fill();
    // cheek shading
    ctx.fillStyle = "rgba(10,10,12,0.08)";
    ctx.beginPath();
    ctx.ellipse(skullX + 11.5, skullY + 7, 4.5, 6.5, 0.3, 0, Math.PI * 2);
    ctx.fill();

    // crack + tiny smoke wisp
    ctx.strokeStyle = "rgba(10,10,12,0.55)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(skullX + 8, skullY - 14.5);
    ctx.lineTo(skullX + 5.6, skullY - 10);
    ctx.lineTo(skullX + 8.4, skullY - 6.5);
    ctx.stroke();
    ctx.save();
    ctx.strokeStyle = "rgba(160,160,170,0.65)";
    ctx.lineWidth = 1.8;
    ctx.lineCap = "round";
    const wob = Math.sin(now / 260) * 1.6;
    ctx.beginPath();
    ctx.moveTo(skullX + 8, skullY - 16);
    ctx.bezierCurveTo(skullX + 6 + wob, skullY - 20, skullX + 10 - wob, skullY - 23, skullX + 8 + wob, skullY - 27);
    ctx.stroke();
    ctx.restore();

    // ---- big eye sockets with glowing red pupils ----
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.ellipse(skullX - 6.8 + lookX * 0.5, skullY + 1.5, 5.6, 6.9, 0, 0, Math.PI * 2);
    ctx.ellipse(skullX + 6.8 + lookX * 0.5, skullY + 1.5, 5.6, 6.9, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const ex of [-6.8, 6.8]) {
      const px = skullX + ex + lookX * 0.5 + p.face * 1.6;
      const py = skullY + 1.5 + lookY;
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.drawImage(this._glowSprite("rgba(225,6,0,0.8)"), px - 7, py - 7, 14, 14);
      ctx.restore();
      ctx.fillStyle = theme.danger;
      ctx.beginPath(); ctx.arc(px, py, 2.7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.beginPath(); ctx.arc(px - 0.9, py - 0.9, 0.9, 0, Math.PI * 2); ctx.fill();
    }

    // nose hole
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.moveTo(skullX + lookX * 0.5, skullY + 7);
    ctx.lineTo(skullX + lookX * 0.5 - 2.4, skullY + 12);
    ctx.lineTo(skullX + lookX * 0.5 + 2.4, skullY + 12);
    ctx.closePath();
    ctx.fill();

    // flat natural "-_-" mouth: short straight line, no teeth, no smile
    ctx.strokeStyle = "rgba(10,10,12,0.85)";
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(skullX - 3.4, skullY + 17.5);
    ctx.lineTo(skullX + 3.4, skullY + 17.5);
    ctx.stroke();

    ctx.restore();

    if (p.grounded && Math.abs(p.vx) > 180 && Math.random() < 0.25) {
      spawnDust(p.x + p.w / 2 - p.face * 10, p.y + p.h, 1);
    }
  },
};

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---------------------------------------------------------------- progress / DOM
function getDone() {
  try { return JSON.parse(localStorage.getItem(storePrefix() + "done")) || {}; } catch { return {}; }
}
function saveProgress() {
  try {
    localStorage.setItem(storePrefix() + "deaths", Game.deaths);
    localStorage.setItem(storePrefix() + "playtime", Math.floor(Game.playTime));
  } catch {}
}
function formatPlayTime(sec) {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
  const mm = h ? String(m).padStart(2, "0") : String(m);
  return (h ? h + ":" : "") + mm + ":" + String(s).padStart(2, "0");
}
function loadProgress() {
  const p = storePrefix();
  let d = null; try { d = localStorage.getItem(p + "deaths"); } catch {}
  Game.deaths = parseInt(d) || 0;
  try { Game.playTime = parseInt(localStorage.getItem(p + "playtime")) || 0; } catch { Game.playTime = 0; }
}
function updateDeathHud() {
  document.getElementById("hud-deaths").textContent = Game.deaths;
  document.getElementById("menu-deaths").textContent = Game.deaths;
  const md = document.getElementById("map-deaths");
  if (md) md.textContent = Game.deaths;
}

const menuEl = document.getElementById("menu");
const mapEl = document.getElementById("map-screen");
const settingsEl = document.getElementById("settings-screen");
const hudEl = document.getElementById("hud");
const endEl = document.getElementById("end-screen");
const touchEl = document.getElementById("touch-controls");
const pauseEl = document.getElementById("pause-screen");
// topbar icon buttons live on the menu/end screens only — during gameplay they
// overlapped the HUD deaths counter, and map/settings have their own icons
function setTopbarVisible(v) { document.body.classList.toggle("hide-topbar", !v); }

// ---------------------------------------------------------------- topbar controls (theme / mute / fullscreen)
const VOL_ON = '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 8.5a4 4 0 0 1 0 7M18.5 6a7.5 7.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const VOL_OFF = '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const FS_ON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
const FS_OFF = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/></svg>';

function syncMuteCheckbox() {
  const c = document.getElementById("mute-all");
  if (c) c.checked = AudioFX.isMuted();
}
function setMuteIcon(muted) {
  const el = document.getElementById("ic-mute");
  if (el) el.innerHTML = muted ? VOL_OFF : VOL_ON;
}
function setFsIcon() {
  const el = document.getElementById("ic-fs");
  if (el) el.innerHTML = document.fullscreenElement ? FS_ON : FS_OFF;
}
// Hide the browser address bar on phones: fullscreen (needs a user tap —
 // browsers refuse it on page load) + landscape lock where supported.
 // Installed as a PWA (manifest display:fullscreen) there is no bar at all.
const IS_STANDALONE = matchMedia("(display-mode: fullscreen)").matches
  || matchMedia("(display-mode: standalone)").matches
  || navigator.standalone === true;
async function lockLandscape() {
  try { await screen.orientation?.lock?.("landscape"); } catch {}
}
async function enterFullscreen() {
  if (IS_STANDALONE || document.fullscreenElement) { lockLandscape(); return; }
  const el = document.documentElement;
  try {
    const req = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
    if (!req) return;
    // navigationUI:"hide" asks Chrome to drop its bars; older engines that
    // reject the options object fall back to a plain request.
    try { await req.call(el, { navigationUI: "hide" }); }
    catch { await req.call(el); }
    lockLandscape();
  } catch {}
  queueFit();
}
function toggleFullscreen() {
  if (!document.fullscreenElement) { enterFullscreen(); return; }
  try { (document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen)?.call(document); } catch {}
}
document.addEventListener("fullscreenchange", () => {
  setFsIcon();
  if (!document.fullscreenElement) { try { screen.orientation?.unlock?.(); } catch {} }
  fit(); queueFit();
});
document.addEventListener("webkitfullscreenchange", () => { fit(); queueFit(); });
// First tap anywhere on a touch device goes fullscreen (bar disappears);
// exiting is fine — PLAY / starting a level re-enters.
if (IS_TOUCH && !IS_STANDALONE) {
  addEventListener("pointerdown", () => enterFullscreen(), { once: true, capture: true });
}
// PWA install: Android Chrome fires beforeinstallprompt; iOS gets a hint.
let deferredInstall = null;
const IS_IOS = /iphone|ipad|ipod/i.test(navigator.userAgent)
  || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
function refreshInstallUI() {
  try { refreshInstallUIInner(); } catch {} // boot may call before defs below init
}
function refreshInstallUIInner() {
  const btn = document.getElementById("install-btn");
  const hint = document.getElementById("install-hint");
  if (!btn || !hint) return;
  const show = !IS_STANDALONE && (!!deferredInstall || IS_IOS);
  btn.classList.toggle("hidden", !show);
  hint.classList.toggle("hidden", !show);
  if (show && IS_IOS && !deferredInstall) hint.textContent = t("installIos");
  else if (show) hint.textContent = t("installHint");
}
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredInstall = e; refreshInstallUI(); });
addEventListener("appinstalled", () => { deferredInstall = null; refreshInstallUI(); });
// Service worker: makes the game installable on Android Chrome (no bar
// once installed) and playable offline. Network-first, so updates land.
if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
  // Installed app follows site updates: check for a new worker on open and
  // whenever the app returns to foreground; when it takes control, reload
  // once so the new version runs immediately (no reinstall needed).
  let swReloaded = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (swReloaded) return; swReloaded = true; location.reload();
  });
  addEventListener("load", async () => {
    try {
      const reg = await navigator.serviceWorker.register("sw.js", { updateViaCache: "none" });
      const check = () => reg.update().catch(() => {});
      check();
      document.addEventListener("visibilitychange", () => { if (!document.hidden) check(); });
      setInterval(check, 60 * 60 * 1000);
    } catch {}
  });
}

function wireTopbar() {
  const bt = null;
  const bm = null;
  const bf = null;
  if (bm) bm.addEventListener("click", () => { AudioFX.init(); const m = AudioFX.toggleMute(); setMuteIcon(m); syncMuteCheckbox(); });
  if (bf) bf.addEventListener("click", () => { toggleFullscreen(); });
  setMuteIcon(AudioFX.isMuted());
  setFsIcon();
}

// ---------------------------------------------------------------- touch controls
function bindHold(id, on, off) {
  const el = document.getElementById(id);
  const press = (e) => { e.preventDefault(); el.classList.add("held"); AudioFX.init(); on(); };
  const release = (e) => { e.preventDefault(); el.classList.remove("held"); off(); };
  el.addEventListener("pointerdown", press);
  el.addEventListener("pointerup", release);
  el.addEventListener("pointercancel", release);
  el.addEventListener("pointerleave", release);
  el.addEventListener("contextmenu", (e) => e.preventDefault());
}
bindHold("tc-left", () => (touch.left = true), () => (touch.left = false));
bindHold("tc-right", () => (touch.right = true), () => (touch.right = false));
bindHold("tc-jump",
  () => { touch.jump = true; jumpBuffered = 0.12; },
  () => (touch.jump = false)
);
// HUD icon buttons: back to map (top-left) / restart (top-right).
// pointerdown + the global respawn handler ignoring <button> means these
// never trigger the press-anywhere respawn.
document.getElementById("hud-back").addEventListener("pointerdown", (e) => {
  e.preventDefault(); e.stopPropagation();
  AudioFX.init(); AudioFX.uiBack(); setPaused(false); showMap();
});
document.getElementById("hud-restart").addEventListener("pointerdown", (e) => {
  e.preventDefault(); e.stopPropagation();
  AudioFX.init();
  if (Game.state === "play") Game.restartLevel(true);
  else if (Game.state === "dead") Game.requestRespawn();
});

document.getElementById("hud-pause").addEventListener("pointerdown", (e) => {
  e.preventDefault(); e.stopPropagation(); togglePause();
});
document.getElementById("pause-resume").addEventListener("click", () => { AudioFX.click(); setPaused(false); });
document.getElementById("pause-restart").addEventListener("click", () => {
  AudioFX.click(); setPaused(false);
  if (Game.state === "play") Game.restartLevel(true);
  else if (Game.state === "dead") Game.requestRespawn();
});
document.getElementById("pause-map").addEventListener("click", () => { AudioFX.click(); setPaused(false); showMap(); });

function setTouchControlsVisible(v) {
  touchEl.classList.toggle("hidden", !(v && IS_TOUCH));
  fit();
}

// ---------------------------------------------------------------- world map (3 worlds x 10)
const WORLD_KEYS = ["world1", "world2", "world3"];
// winding node positions per world, % of map area [x, y]
const NODE_POS = [
  [[8,72],[20,40],[33,66],[45,32],[56,60],[66,28],[76,56],[85,30],[92,58],[95,22]],
  [[8,30],[19,62],[31,34],[42,68],[53,38],[63,70],[73,36],[82,64],[90,34],[95,66]],
  [[10,58],[22,26],[34,54],[46,24],[57,52],[67,22],[77,50],[86,24],[92,52],[95,18]],
];
let mapWorld = 0;
let settingsReturn = "menu";

function unlockedUpTo() {
  const done = getDone();
  for (let i = 0; i < LEVELS.length; i++) if (!done[i]) return i;
  return LEVELS.length; // all done
}

function buildMap(worldIdx) {
  mapWorld = clamp(worldIdx, 0, 2);
  const bgLayer = document.getElementById("map-bg-layer");
  if (bgLayer) bgLayer.style.backgroundImage =
    "linear-gradient(180deg, rgba(5,5,8,.30), rgba(5,5,8,.46)), url(\"assets/" + (MODE === 2 ? "ice-map-bg-" : "lava-map-bg-") + (mapWorld + 1) + ".webp\")";
  const done = getDone();
  const unlocked = unlockedUpTo();
  const current = Math.min(unlocked, LEVELS.length - 1);
  const base = mapWorld * 10;
  document.getElementById("world-label").textContent = curLang==="ar" ? "الفصل " + ["الأول","الثاني","الثالث"][mapWorld] : t("world", { n: mapWorld + 1 });
  document.getElementById("world-name").textContent = t(WORLD_KEYS[mapWorld]);
  document.getElementById("world-prev").disabled = MODE === 1 && mapWorld === 0;
  document.getElementById("world-next").disabled = (MODE === 2 && mapWorld === 2) || (MODE === 1 && mapWorld === 2 && !mode2Unlocked());
  { const nt=document.getElementById("world-next-thumb"), pt=document.getElementById("world-prev-thumb");
    const nb=document.getElementById("world-next"), nl=document.getElementById("world-next-label");
    const iceEntry = MODE===1 && mapWorld===2;
    if(pt) pt.style.display="none";
    if(nt){ nt.style.display=iceEntry?"":"none"; if(iceEntry) nt.src="assets/ice-map-bg-1.webp"; }
    if(nb) nb.classList.toggle("ice-entry", iceEntry);
    if(nl) nl.textContent = iceEntry ? t("mode2Name") : t("nextWorld"); }
  let cleared = 0;
  for (let i = 0; i < 10; i++) if (done[base + i]) cleared++;
  document.getElementById("map-cleared").textContent = t("cleared", { n: cleared });
  const pf = document.getElementById("map-progress-fill");
  if (pf) pf.style.width = cleared * 10 + "%";
  updateDeathHud();

  const pos = NODE_POS[mapWorld];
  const pts = pos.map(([x, y]) => x + "," + y).join(" ");
  document.getElementById("map-path-todo").setAttribute("points", pts);
  // red path covers cleared nodes in this world (+ up to current node)
  const pathCount = clamp(Math.max(cleared, current - base + 1), 0, 10);
  const donePts = pos.slice(0, unlocked <= base ? 0 : pathCount)
    .map(([x, y]) => x + "," + y).join(" ");
  document.getElementById("map-path-done").setAttribute("points", donePts);

  const wrap = document.getElementById("map-nodes");
  wrap.innerHTML = "";
  for (let i = 0; i < 10; i++) {
    const idx = base + i;
    const b = document.createElement("button");
    b.className = "map-node";
    b.style.left = pos[i][0] + "%";
    b.style.top = pos[i][1] + "%";
    const isDone = !!done[idx];
    const isCurrent = idx === current && unlocked < LEVELS.length;
    const isLocked = idx > unlocked;
    if (isDone) b.classList.add("done");
    if (isCurrent) b.classList.add("current");
    if (isLocked) { b.classList.add("locked"); b.disabled = true; }
    b.setAttribute("aria-label", "Level " + (idx + 1));
    b.innerHTML =
      (isCurrent ? '<span class="node-current-tag">' + t("current") + '</span><img class="node-character" src="assets/map-marker.webp" alt="" aria-hidden="true">' : "") +
      '<span class="node-door">' +
      '<span class="node-num">' + (idx + 1) + "</span>" +
      (isDone ? '<img class="node-icon node-ghost" src="assets/" + (MODE === 2 ? "snowflake" : "ui-skull-gold") + ".webp" alt="" aria-hidden="true">'
        : isLocked ? '<img class="node-icon lock-ic" src="assets/ui-lock.webp" alt="" aria-hidden="true">'
        : '<span class="node-icon door-glow"></span>') +
      "</span>";
    b.addEventListener("click", () => { AudioFX.init(); AudioFX.click(); startGame(idx); });
    wrap.appendChild(b);
  }
}

function setPaused(v) {
  Game.paused = v;
  pauseEl.classList.toggle("hidden", !v);
  setTouchControlsVisible(!v && ["play", "dead"].includes(Game.state));
  if (v) { touch.left = touch.right = touch.jump = false; }
}
function togglePause() {
  if (!["play", "dead"].includes(Game.state)) return;
  AudioFX.init(); AudioFX.click();
  setPaused(!Game.paused);
}
function hideScreens() {
  setPaused(false);
  menuEl.classList.add("hidden");
  mapEl.classList.add("hidden");
  settingsEl.classList.add("hidden");
  endEl.classList.add("hidden");
}

function startGame(i) {
  AudioFX.init();
  AudioFX.setMusicMode("game");
  if (IS_TOUCH) enterFullscreen();
  hideScreens();
  hudEl.classList.remove("hidden");
  setTopbarVisible(false);
  setTouchControlsVisible(true);
  Game.loadLevel(i);
  Game.state = "play";
  Game.wipe = 1;
  Game.wipeDir = -1;
}

function showMenu() {
  hideScreens();
  setTopbarVisible(true);
  menuEl.classList.remove("hidden");
  hudEl.classList.add("hidden");
  setTouchControlsVisible(false);
  Game.state = "menu";
  AudioFX.setMusicMode("menu");
  updateDeathHud();
}

function showMap() {
  AudioFX.init(); AudioFX.click(); AudioFX.whoosh();
  setTopbarVisible(false);
  hideScreens();
  mapEl.classList.remove("hidden");
  hudEl.classList.add("hidden");
  setTouchControlsVisible(false);
  Game.state = "menu";
  AudioFX.setMusicMode("menu");
  // open on the world containing the current level
  buildMap(Math.floor(Math.min(unlockedUpTo(), LEVELS.length - 1) / 10));
}

function closeLangDropdown() {
  const dd = document.getElementById("lang-dropdown");
  const list = document.getElementById("lang-list");
  const toggle = document.getElementById("lang-toggle");
  if (dd) dd.classList.remove("open");
  if (list) list.hidden = true;
  if (toggle) toggle.setAttribute("aria-expanded", "false");
}
function showSettings(from) {
  closeLangDropdown();
  AudioFX.init(); AudioFX.click();
  settingsReturn = from || "menu";
  setTopbarVisible(false);
  if (settingsReturn === "pause") {
    // keep the paused game alive behind settings; back returns to pause
    pauseEl.classList.add("hidden");
    settingsEl.classList.remove("hidden");
    syncSettingsUI();
    return;
  }
  hideScreens();
  settingsEl.classList.remove("hidden");
  hudEl.classList.add("hidden");
  setTouchControlsVisible(false);
  Game.state = "menu";
  syncSettingsUI();
}

function syncSettingsUI() {
  applyControlLayout(controlLayout, false);
  syncMuteCheckbox();
  const cfg = AudioFX.settings();
  for (const kind of ["master", "music", "sfx"]) {
    const slider = document.getElementById("vol-" + kind);
    const label = document.getElementById("vol-" + kind + "-val");
    if (slider) { slider.value = Math.round(cfg[kind] * 100); slider.style.setProperty("--fill", slider.value + "%"); }
    if (label) label.textContent = Math.round(cfg[kind] * 100) + "%";
  }
  document.querySelectorAll(".lang-btn").forEach((b) => {
    const on = b.dataset.lang === curLang;
    b.classList.toggle("active", on);
    b.setAttribute("aria-selected", on ? "true" : "false");
  });
  const lc = document.getElementById("lang-current");
  if (lc) { const found = LANGS.find(([c]) => c === curLang); if (found) lc.textContent = found[1]; }
}

function startEnding() {
  setTopbarVisible(false);
  hideScreens();
  hudEl.classList.add("hidden");
  setTouchControlsVisible(false);
  clearParticles();
  Game.state = "ending";
  Game.endingT = 0;
  Game.endingFlags = {};
  AudioFX.setMusicMode("menu");
  saveProgress();
  // reduced motion: straight to the revealed final scene + panel
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    Game.endingT = 5.6;
    Game.endingFlags = { door: true, flash: true, panel: true };
    showEnd();
  }
}
function skipEnding() {
  if (Game.state !== "ending" || Game.endingT < 0.8) return;
  Game.endingT = 5.6;
  Game.endingFlags.panel = true;
  spawnBoneConfetti(50);
  showEnd();
}
addEventListener("pointerdown", (e) => {
  if (e.target.closest("button, input, select, textarea, a")) return;
  skipEnding();
});
addEventListener("keydown", (e) => { if (!e.repeat) skipEnding(); });

function showEnd() {
  setTopbarVisible(true);
  hideScreens();
  hudEl.classList.add("hidden");
  setTouchControlsVisible(false);
  endEl.classList.remove("hidden");
  Game.state = "end";
  AudioFX.setMusicMode("menu");
  saveProgress();
  refreshModeUI();
  document.getElementById("end-deaths").textContent = Game.deaths;
  document.getElementById("end-time").textContent = formatPlayTime(Game.playTime);
}

// PLAY opens the world map; pick a level door there to start
const endNextBtn=document.getElementById("end-next-btn");
if (endNextBtn) endNextBtn.addEventListener("click", () => { AudioFX.whoosh(); setMode(2); showMap(); });
document.getElementById("play-btn").addEventListener("click", () => { if (IS_TOUCH) enterFullscreen(); setMode(mode2Unlocked() ? 2 : 1); showMap(); });
document.getElementById("install-btn")?.addEventListener("click", async () => {
  AudioFX.init(); AudioFX.click();
  if (deferredInstall) {
    const promptEvent = deferredInstall; deferredInstall = null;
    try { await promptEvent.prompt(); await promptEvent.userChoice; } catch {}
    refreshInstallUI();
  }
  // iOS: no install API — the hint under the button explains Share > Add.
});
document.getElementById("settings-btn").addEventListener("click", () => showSettings("menu"));
document.getElementById("end-menu-btn").addEventListener("click", () => { AudioFX.uiBack(); showMenu(); });
document.getElementById("map-back").addEventListener("click", () => { AudioFX.uiBack(); showMenu(); });
// sound/mute lives in Settings only (mute-all toggle + volume sliders)
document.getElementById("map-settings").addEventListener("click", () => showSettings("map"));
// NEXT/PREV WORLD: carousel slide — old page rolls out, new page rolls in.
// Map screen is dir=ltr always, so next slides left / prev slides right in every language.
let mapSliding = false;
function slideMap(delta) {
  if (mapSliding) return;
  // story continues across regions: volcano world 3 -> ice world 1 (once unlocked), and back
  if (delta > 0 && MODE === 1 && mapWorld === 2) { if (!mode2Unlocked()) return; setMode(2); mapWorld = 0; buildMap(0); return; }
  if (delta < 0 && MODE === 2 && mapWorld === 0) { setMode(1); mapWorld = 2; buildMap(2); return; }
  const target = clamp(mapWorld + delta, 0, 2);
  if (target === mapWorld) return;
  const viewport = document.getElementById("map-viewport");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!viewport || reduced || typeof viewport.animate !== "function") { buildMap(target); return; }
  mapSliding = true;
  const prevBtn = document.getElementById("world-prev");
  const nextBtn = document.getElementById("world-next");
  prevBtn.disabled = true;
  nextBtn.disabled = true;
  viewport.classList.add("sliding");
  // snapshot of the outgoing page (banner + progress + path + nodes)
  const clone = document.createElement("div");
  clone.className = "map-page-clone";
  clone.setAttribute("aria-hidden", "true");
  for (const child of [...viewport.children]) {
    const c = child.cloneNode(true);
    if (child.id === "map-area") c.classList.add("map-area-clone");
    c.removeAttribute("id");
    c.querySelectorAll("[id]").forEach((n) => {
      if (n.id === "map-svg") n.classList.add("map-svg-clone");
      if (n.id === "map-path-todo") n.classList.add("map-path-todo-clone");
      if (n.id === "map-path-done") n.classList.add("map-path-done-clone");
      if (n.id === "map-progress-fill") n.classList.add("map-progress-fill-clone");
      n.removeAttribute("id");
    });
    clone.appendChild(c);
  }
  viewport.appendChild(clone);
  buildMap(target); // new page content underneath the clone
  prevBtn.disabled = true; // buildMap reset these; keep nav locked until slide ends
  nextBtn.disabled = true;
  const dir = delta > 0 ? 1 : -1; // next: pages move left; prev: pages move right
  const dur = 480;
  const easing = "cubic-bezier(0.22, 1, 0.36, 1)";
  const live = [...viewport.children].filter((c) => c !== clone);
  for (const el of live) {
    el.animate(
      [{ transform: `translateX(${dir * 100}%)` }, { transform: "translateX(0)" }],
      { duration: dur, easing, fill: "backwards" }
    );
  }
  const out = clone.animate(
    [{ transform: "translateX(0)" }, { transform: `translateX(${-dir * 100}%)` }],
    { duration: dur, easing, fill: "forwards" }
  );
  const finish = () => {
    clone.remove();
    viewport.classList.remove("sliding");
    mapSliding = false;
    prevBtn.disabled = MODE === 1 && mapWorld === 0;
    nextBtn.disabled = (MODE === 2 && mapWorld === 2) || (MODE === 1 && mapWorld === 2 && !mode2Unlocked());
  };
  if (out && out.finished && out.finished.then) out.finished.then(finish).catch(finish);
  else setTimeout(finish, dur + 30);
}
document.getElementById("world-prev").addEventListener("click", () => { AudioFX.click(); AudioFX.whoosh(); slideMap(-1); });
document.getElementById("world-next").addEventListener("click", () => { AudioFX.click(); AudioFX.whoosh(); slideMap(1); });
document.getElementById("settings-back").addEventListener("click", () => {
  AudioFX.uiBack();
  closeLangDropdown();
  if (settingsReturn === "pause") {
    settingsEl.classList.add("hidden");
    pauseEl.classList.remove("hidden"); // Game.paused stayed true
  }
  else if (settingsReturn === "map") { hideScreens(); mapEl.classList.remove("hidden"); buildMap(mapWorld); }
  else showMenu();
});
const pauseSettingsBtn = document.getElementById("pause-settings");
if (pauseSettingsBtn) pauseSettingsBtn.addEventListener("click", () => showSettings("pause"));
const endMapBtn = document.getElementById("end-map-btn");
if (endMapBtn) endMapBtn.addEventListener("click", () => { AudioFX.whoosh(); showMap(); });
const endReplayBtn = document.getElementById("end-replay-btn");
if (endReplayBtn) endReplayBtn.addEventListener("click", () => { AudioFX.click(); startGame(LEVELS.length - 1); });

// touch control layout: movement-left/jump-right (default) or swapped.
// Container is dir=ltr in HTML so RTL UI language can never mirror it.
let controlLayout = "move-left";
try { if (localStorage.getItem("de_controls") === "jump-left") controlLayout = "jump-left"; } catch {}
function applyControlLayout(layout, save = true) {
  controlLayout = layout === "jump-left" ? "jump-left" : "move-left";
  const tc = document.getElementById("touch-controls");
  if (tc) tc.classList.toggle("layout-jump-left", controlLayout === "jump-left");
  for (const [id, val] of [["layout-move-left", "move-left"], ["layout-jump-left", "jump-left"]]) {
    const b = document.getElementById(id);
    if (b) { b.classList.toggle("active", controlLayout === val); b.setAttribute("aria-pressed", controlLayout === val ? "true" : "false"); }
  }
  if (save) { try { localStorage.setItem("de_controls", controlLayout); } catch {} }
}
for (const [id, val] of [["layout-move-left", "move-left"], ["layout-jump-left", "jump-left"]]) {
  const b = document.getElementById(id);
  if (b) b.addEventListener("click", () => { AudioFX.init(); applyControlLayout(val); AudioFX.click(); });
}
applyControlLayout(controlLayout, false);

// no selection / copy / long-press callout anywhere in the game
document.addEventListener("contextmenu", (e) => e.preventDefault());
document.addEventListener("dragstart", (e) => e.preventDefault());
document.addEventListener("selectstart", (e) => { if (!e.target.closest || !e.target.closest("input")) e.preventDefault(); });
document.querySelectorAll("img").forEach((im) => { im.draggable = false; });

// settings wiring
for (const kind of ["master", "music", "sfx"]) {
  const slider = document.getElementById("vol-" + kind);
  slider.addEventListener("input", () => {
    AudioFX.init();
    AudioFX.setVolume(kind, slider.value / 100);
    document.getElementById("vol-" + kind + "-val").textContent = slider.value + "%";
    slider.style.setProperty("--fill", slider.value + "%");
  });
}
document.getElementById("mute-all").addEventListener("change", (e) => {
  AudioFX.init();
  setMuteIcon(AudioFX.setMuted(e.target.checked));
});
(function buildLangDropdown() {
  const dd = document.getElementById("lang-dropdown");
  const wrap = document.getElementById("lang-list");
  const toggle = document.getElementById("lang-toggle");
  if (!dd || !wrap || !toggle) return;
  const options = [];
  for (const [code, name] of LANGS) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "lang-btn";
    b.dataset.lang = code;
    b.setAttribute("role", "option");
    b.setAttribute("aria-selected", code === curLang ? "true" : "false");
    b.innerHTML = '<span class="lang-name"></span><span class="lang-check" aria-hidden="true"></span>';
    b.querySelector(".lang-name").textContent = name;
    b.addEventListener("click", () => {
      AudioFX.init(); applyLang(code); AudioFX.click();
      closeLangDropdown();
      toggle.focus();
    });
    b.addEventListener("keydown", (e) => {
      const i = options.indexOf(b);
      if (e.key === "ArrowDown") { e.preventDefault(); (options[i + 1] || options[0]).focus(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); (options[i - 1] || options[options.length - 1]).focus(); }
      else if (e.key === "Home") { e.preventDefault(); options[0].focus(); }
      else if (e.key === "End") { e.preventDefault(); options[options.length - 1].focus(); }
      else if (e.key === "Escape") { e.preventDefault(); closeLangDropdown(); toggle.focus(); }
    });
    options.push(b);
    wrap.appendChild(b);
  }
  function openDropdown(focusOption) {
    dd.classList.add("open");
    wrap.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
    if (focusOption) {
      const active = options.find((o) => o.dataset.lang === curLang) || options[0];
      active.focus();
    }
  }
  toggle.addEventListener("click", () => {
    AudioFX.init(); AudioFX.click();
    if (dd.classList.contains("open")) closeLangDropdown();
    else openDropdown(false);
  });
  toggle.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); openDropdown(true); }
    else if (e.key === "Escape") closeLangDropdown();
  });
  document.addEventListener("click", (e) => {
    if (dd.classList.contains("open") && !dd.contains(e.target)) closeLangDropdown();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && dd.classList.contains("open")) closeLangDropdown();
  });
})();
let resetArmed = false, resetTimer = null;
document.getElementById("reset-progress").addEventListener("click", (e) => {
  const btn = e.currentTarget;
  if (!resetArmed) {
    AudioFX.init(); AudioFX.buttonPress();
    resetArmed = true;
    btn.classList.add("confirm");
    btn.querySelector("[data-i18n]").textContent = t("resetSure");
    resetTimer = setTimeout(() => {
      resetArmed = false;
      btn.classList.remove("confirm");
      btn.querySelector("[data-i18n]").textContent = t("resetProgress");
    }, 3000);
    return;
  }
  clearTimeout(resetTimer);
  resetArmed = false;
  btn.classList.remove("confirm");
  btn.querySelector("[data-i18n]").textContent = t("resetProgress");
  try {
    for (const p of ["de_", "de2_"]) { localStorage.removeItem(p + "done"); localStorage.removeItem(p + "deaths"); localStorage.removeItem(p + "playtime"); }
  } catch {}
  Game.deaths = 0;
  Game.playTime = 0;
  updateDeathHud();
  AudioFX.crumble();
});

// ---------------------------------------------------------------- layout / overlays sizing
let renderScale = 1;
function fit() {
  const vw = (window.visualViewport && window.visualViewport.width) || window.innerWidth;
  const vh = (window.visualViewport && window.visualViewport.height) || window.innerHeight;
  const pad = 0; // no reserved black border on desktop either
  // Touch gameplay: reserve a bottom band for the thumb buttons so the
  // playfield ground (and the character standing on it) sits ABOVE the
  // controls instead of underneath the player's thumbs. Presentation
  // only — level layout/physics untouched.
  const controlsOn = IS_TOUCH && typeof touchEl !== "undefined" && touchEl && !touchEl.classList.contains("hidden");
  const reserve = controlsOn && vw > vh ? Math.round(Math.min(84, Math.max(56, vh * 0.16))) : 0;
  const scale = Math.min((vw - pad) / W, (vh - pad - reserve) / H);
  const cw = Math.round(W * scale), ch = Math.round(H * scale);
  cv.style.width = cw + "px";
  cv.style.height = ch + "px";
  document.getElementById("stage").style.paddingBottom = reserve + "px";
  // DPR-aware backing store, capped (2 desktop / 1.5 touch) for sharpness without GPU burn
  const dpr = Math.min(window.devicePixelRatio || 1, IS_TOUCH ? 1.5 : 2);
  const bw = Math.max(W, Math.round(cw * dpr)), bh = Math.max(H, Math.round(ch * dpr));
  if (cv.width !== bw || cv.height !== bh) { cv.width = bw; cv.height = bh; }
  renderScale = bw / W;
  // Overlays are laid out at the fixed 960x540 design size and scaled as one
  // unit with the canvas — same proportions on every screen, letterboxed,
  // never cropped or overlapping (portrait phones included).
  for (const el of [menuEl, endEl, mapEl, settingsEl, pauseEl]) {
    el.style.width = W + "px";
    el.style.height = H + "px";
    el.style.left = "50%";
    el.style.top = `calc(50% - ${reserve / 2}px)`;
    el.style.transform = `translate(-50%, -50%) scale(${scale})`;
  }
  hudEl.style.width = W + "px";
  hudEl.style.left = "50%";
  hudEl.style.top = `calc(50% - ${ch / 2 + reserve / 2}px)`;
  hudEl.style.transform = `translateX(-50%) scale(${scale})`;
  document.documentElement.style.setProperty("--stage-scale", scale);
  const rot = document.getElementById("rotate-hint");
  if (rot) rot.classList.toggle("show", IS_TOUCH && vw < vh);
}
let fitQueued = false;
function queueFit() {
  if (fitQueued) return;
  fitQueued = true;
  requestAnimationFrame(() => { fitQueued = false; fit(); });
}
addEventListener("resize", queueFit);
if (window.visualViewport) window.visualViewport.addEventListener("resize", queueFit);

// hover tick for every button/screen control (title-screen variety)
if (matchMedia("(pointer: fine)").matches) {
  document.addEventListener("mouseover", (e) => {
    const b = e.target.closest && e.target.closest("button");
    if (b && !b.disabled && !b.contains(e.relatedTarget)) AudioFX.hover();
  });
}

// ---------------------------------------------------------------- boot
try { localStorage.removeItem("de_theme"); localStorage.removeItem("de2_theme"); } catch {} // migrate: theme pref no longer used
wireTopbar();
loadProgress();
initLang();
applyLang(curLang, false);
syncSettingsUI();
updateDeathHud();
fit();

// ---------------------------------------------------------------- loading screen
(function loadingScreen() {
  const el = document.getElementById("loading-screen");
  if (!el) return;
  const bar = document.getElementById("loading-bar-fill");
  const pct = document.getElementById("loading-pct");
  const extra = ["btn-icon-back","btn-icon-restart","btn-nav","btn-play","btn-settings","hud-badge","hud-banner","lava-map-bg-1","lava-map-bg-2","lava-map-bg-3","ice-map-bg-1","ice-map-bg-2","ice-map-bg-3","menu-combined","lava-menu-bg","ice-menu-bg","lava-settings-bg","ice-settings-bg","lava-pause-bg","ice-pause-bg","lava-loading-bg","map-marker","menu-bg","node-current","node-done","node-locked","pause-bg","settings-bg","tc-jump-img","tc-left-img","tc-right-img","victory-bg","loading-bg","throne-bg","ui-banner","ui-counter","ui-skull-gold","ui-lock","ui-slider-thumb","ui-slider-track","ui-toggle-track","ui-toggle-knob","ui-loading-frame","ui-lang-panel","banner-flag","menu-body","menu-skull1","menu-skull2","menu-skull3","menu-skull4","menu-skull5","menu-skull6","menu-skull7","menu-skull8"];
  const imgs = [...Object.values(SPRITES), ...LEVEL_BGS];
  for (const n of extra) { const im = new Image(); im.src = "assets/" + n + ".webp"; imgs.push(im); }
  let done = 0; const total = imgs.length; const t0 = performance.now();
  let finished = false;
  function render() {
    const p = total ? Math.round(done / total * 100) : 100;
    if (bar) bar.style.width = p + "%";
    if (pct) pct.textContent = p + "%";
  }
  function finish() {
    if (finished) return; finished = true;
    const wait = Math.max(0, 600 - (performance.now() - t0)); // min ~600ms, no flash
    setTimeout(() => {
      if (bar) bar.style.width = "100%";
      if (pct) pct.textContent = "100%";
      el.classList.add("loading-done");
      setTimeout(() => el.remove(), 520);
    }, wait);
  }
  function tick() { done++; render(); if (done >= total) finish(); }
  render();
  for (const im of imgs) {
    if (im.complete && im.naturalWidth > 0) tick();
    else { im.addEventListener("load", tick, { once: true }); im.addEventListener("error", tick, { once: true }); }
  }
  setTimeout(finish, 5000); // never trap the player on loading
})();


// ---------------------------------------------------------------- menu character animation
// Separate parts: static headless body + skull frames on top. Only the
// skull moves (smooth eased tilt/shift, hard frame switches so there is
// no crossfade ghost and no glow). First play ~4s after the menu opens,
// then every ~10s while still in the menu. Leaving resets the schedule.
(function menuWink() {
  const wrap = document.querySelector(".menu-skull-wrap");
  const img = document.getElementById("menu-char");
  if (!wrap || !img) return;
  const frames = [1,2,3,4,5,6,7,8].map(n => "assets/menu-skull" + n + ".webp");
  frames.forEach(src => { const im = new Image(); im.src = src; });
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { img.src = frames[0]; return; }
  // [time ms, frame, translateX, translateY, rotate deg]
  const keys = [
    [0,    0, 0,  0,  0],
    [550,  1, -3, 1, -2],
    [1000, 2, -5, 1, -3],
    [1500, 3, 0,  0,  0],
    [2000, 4, 4,  1,  2.5],
    [2500, 5, 0,  0,  0],
    [2900, 6, -1, 1, -1.5],
    [3400, 7, 0, -2,  0],
    [4000, 0, 0,  0,  0],
  ];
  const DUR = 4000;
  const ease = x => x < .5 ? 4*x*x*x : 1 - Math.pow(-2*x + 2, 3) / 2;
  function poseAt(t) {
    for (let i = 0; i < keys.length - 1; i++) {
      const k1 = keys[i], k2 = keys[i+1];
      if (t >= k1[0] && t <= k2[0]) {
        const p = ease((t - k1[0]) / (k2[0] - k1[0]));
        return [2,3,4].map(j => k1[j] + (k2[j] - k1[j]) * p);
      }
    }
    return [0,0,0];
  }
  let visibleSince = null, playStart = null, nextPlay = null, shownFrame = 0, lastTrigger = 0;
  function setFrame(f) { if (shownFrame !== f) { img.src = frames[f]; shownFrame = f; } }
  (function tick(now) {
    requestAnimationFrame(tick);
    const menu = document.getElementById("menu");
    const visible = menu && !menu.classList.contains("hidden") && getComputedStyle(menu).display !== "none" && !document.hidden;
    if (!visible) { visibleSince = null; playStart = null; nextPlay = null; setFrame(0); wrap.style.transform = ""; return; }
    if (visibleSince === null) { visibleSince = now; nextPlay = now + 4000; }
    if (playStart === null && now >= nextPlay) { playStart = now; lastTrigger = now; }
    const breath = Math.sin(now / 900) * 1.4;
    if (playStart === null) {
      wrap.style.transform = `translateY(${breath.toFixed(2)}px)`;
      setFrame(0);
      return;
    }
    const t = now - playStart;
    if (t >= DUR) { playStart = null; nextPlay = now + 10000; setFrame(0); return; }
    const [tx, ty, rot] = poseAt(t);
    wrap.style.transform = `translate(${tx.toFixed(2)}px, ${(ty + breath * 0.35).toFixed(2)}px) rotate(${rot.toFixed(2)}deg)`;
    let cur = keys[0];
    for (const k of keys) { if (t >= k[0]) cur = k; else break; }
    setFrame(cur[1]);
  })(performance.now());
  // Tap/click the character to replay the wink — anti-spam: only when it
  // is not already playing and at least 3s since the last trigger.
  const charWrap = document.querySelector(".menu-char-wrap");
  if (charWrap) {
    charWrap.style.cursor = "pointer";
    charWrap.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      const now = performance.now();
      if (playStart !== null || now - lastTrigger < 3000) return;
      lastTrigger = now; playStart = now; nextPlay = now + DUR + 10000;
    });
  }
})();

// ---------------------------------------------------------------- main loop
let last = performance.now();
function frame(now) {
  let dt = (now - last) / 1000;
  last = now;
  dt = Math.min(dt, 1 / 30);
  if (!document.hidden) {
    Game.update(dt);
    ctx.setTransform(renderScale, 0, 0, renderScale, 0, 0);
    Game.draw();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

refreshModeUI();
