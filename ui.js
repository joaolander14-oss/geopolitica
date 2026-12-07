'use strict';
/* ===== Interface v2: mapa de províncias, painéis, telas de construções e tropas ===== */
const $ = (s, r) => (r||document).querySelector(s);
const UI = (function(){
  const CM = Game.CM, IDS = Game.IDS, PM = Game.PM, BYC = Game.BYC, fmt = Game.fmt, fmtPop = Game.fmtPop;
  let G = null;
  const S = {tab:'nacao', mode:'politico', sel:null, auto:false, newsAll:false, k:1, tx:0, ty:0, move:null, mis:null, bfilter:'all'};
  const canvas = $('#map'), ctx = canvas.getContext('2d');
  const cpaths = {}, ppaths = {}, corder = [];
  const PX = {}, PY = {}, zpaths = {}, ZX = {}, ZY = {};
  const ZM = Game.ZM, PZ = Game.PZ;
  const cellZ = new Map(); let segPath = null;
  const GOVCOL = {democracia:'#4a9be0', republica:'#5db3c9', mon_const:'#a78bd6', mon_abs:'#d9a441', comunismo:'#d9473f', socialismo:'#e8788a', fascismo:'#6b5a3d', junta:'#7a8a4a', teocracia:'#3fa88a', oligarquia:'#b57cc0', tecnocracia:'#7fd1c2', tribal:'#a07a55',
    federacao:'#6aa7e0', democracia_direta:'#9ad0ff', imperio:'#8e44ad', califado:'#1f7a5c', corporativismo:'#8d7b68', ditadura_pessoal:'#6c3483', rep_mercantil:'#c9a227', anarquismo:'#3d3d3d'};
  const TERCOL = {plan:'#7a9a4a', mont:'#8a7a6a', flor:'#2f6a3a', dese:'#c9a95a', urb:'#7a7f8a', art:'#cfe6f0'};
  const RESCOL = {agr:'#5c9c3c', none:'#3a3f46', petroleo:'#1b1b1b', carvao:'#4b4b4b', ferro:'#8a5a44', cobre:'#c77b30', ouro:'#e0b44a', aluminio:'#a7b4c2', titanio:'#7fb8d6', tungstenio:'#4f6fa8', cromo:'#9b8bb3', fosfato:'#c9c27a', uranio:'#7cd65a', diamante:'#e8f4ff'};
  const MODES = [['politico','Político'],['terreno','Terreno'],['pib','PIB'],['militar','Poder militar'],['tropas','Tropas'],['construcoes','Construções'],['recursos','Recursos'],['relacao','Relações'],['governo','Governos'],['guerra','Guerras']];
  const TABS = [['nacao','🏛️ Nação'],['visao','🧭 Visão'],['economia','💹 Economia'],['pesquisa','🔬 Pesquisa'],['politica','⚖️ Governo'],['politicas','📜 Políticas'],['militar','🪖 Militar'],['prov','📍 Local'],['construir','🏗️ Construir'],['recrutar','🎖️ Recrutar'],['alvo','🎯 Alvo'],['objetivo','🏆 Final'],['mundo','🌐 Mundo'],['noticias','📰 Notícias']];

  /* ---------- projeção ---------- */
  const RAD = Math.PI/180;
  const projY = lat => -Math.log(Math.tan(Math.PI/4 + Math.max(-80,Math.min(84,lat))*RAD/2))/RAD;
  const unprojY = y => (2*Math.atan(Math.exp(-y*RAD)) - Math.PI/2)/RAD;
  function mkPath(polys){
    const p = new Path2D();
    polys.forEach(fl => { for (let i=0;i<fl.length;i+=2){ const x=fl[i]/100, y=projY(fl[i+1]/100); if (i===0) p.moveTo(x,y); else p.lineTo(x,y);} p.closePath(); });
    return p;
  }
  function buildPaths(){
    WORLD.forEach(c => { cpaths[c.id] = mkPath(c.polys); c.px = c.cx; c.py = projY(c.cy); });
    corder.push(...WORLD.slice().sort((a,b)=>b.area-a.area).map(c=>c.id));
    PROVS.forEach(p => { ppaths[p.id] = mkPath(p.polys); PX[p.id] = p.cx; PY[p.id] = projY(p.cy); });
    SEA.zones.forEach(z => { const id = '@'+z.id.slice(1); const p = new Path2D();
      for (let k=0;k<z.cells.length;k+=2){ const i=z.cells[k], j=z.cells[k+1]; const y1 = projY(SEA.lat0+j+1), y0 = projY(SEA.lat0+j); p.rect(-180+i, y1, 1, y0-y1); cellZ.set(i+j*SEA.nx, id); }
      zpaths[id] = p; ZX[id] = z.cx; ZY[id] = projY(z.cy); });
    segPath = new Path2D(); const s = SEA.segs;
    for (let k=0;k<s.length;k+=4){ segPath.moveTo(s[k], projY(s[k+1])); segPath.lineTo(s[k+2], projY(s[k+3])); }
  }
  /* ---- ícones SVG no canvas: as mesmas imagens usadas nas abas e telas ---- */
  const IMGC = {}, TINT = {};
  function giPath(grp, key){ return GI_FILES[grp] && GI_FILES[grp][key]; }
  function giImg(path){ const k = path.split('/').pop().replace('.svg',''); let im = IMGC[k]; if (!im){ im = new Image(); im.onload = () => { redraw(); }; im.src = 'data:image/svg+xml;base64,' + GI_DATA[k]; IMGC[k] = im; } return im; }
  function drawGI(x, y, size, grp, key, color){
    const p = giPath(grp, key); if (!p) return false; const im = giImg(p); if (!im.complete || !im.naturalWidth) return true;
    const px = Math.max(8, Math.round(size*S.d)), tk = p + color + px; let c = TINT[tk];
    if (!c){ c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'); g.drawImage(im, 0, 0, px, px); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, px, px); TINT[tk] = c; }
    ctx.drawImage(c, x - size/2, y - size/2, size, size); return true;
  }
  const unitCol = t => GI_COL.unit[UNITS[t].dom];
  const LX = id => id[0]==='@' ? ZX[id] : PX[id], LY = id => id[0]==='@' ? ZY[id] : PY[id];
  const LPATH = id => id[0]==='@' ? zpaths[id] : ppaths[id];
  function resize(){
    const r = canvas.parentElement.getBoundingClientRect(); const d = devicePixelRatio||1;
    canvas.width = r.width*d; canvas.height = r.height*d; S.W = r.width; S.H = r.height; S.d = d;
  }
  function fit(){ S.k = Math.min(S.W/370, S.H/(projY(-56)-projY(80))); S.tx = S.W/2; S.ty = S.H/2 - projY(15)*S.k + 20; clampView(); }
  function fitRegion(){
    if (!G || G.region==='mundo' || !G.region) return;
    const xs = [], ys = [];
    for (const p of PROVS){ if (G.actors[G.prov[p.id].o].out) continue; xs.push(PX[p.id]); ys.push(PY[p.id]); }
    xs.sort((a,b)=>a-b); ys.sort((a,b)=>a-b);
    const q = (a, f) => a[Math.min(a.length-1, Math.max(0, Math.floor(a.length*f)))];
    const x0 = q(xs,.05), x1 = q(xs,.95), y0 = q(ys,.05), y1 = q(ys,.95);
    const dx = Math.max(10, x1-x0+8), dy = Math.max(8, y1-y0+8);
    S.k = Math.min(S.W/dx, S.H/dy); S.tx = S.W/2 - (x0+x1)/2*S.k; S.ty = S.H/2 - (y0+y1)/2*S.k; clampView();
  }
  function clampTo(o){
    o.k = Math.max(S.W/420, Math.min(90, o.k));
    const minX = S.W - 190*o.k, maxX = 190*o.k, minY = S.H - 95*o.k, maxY = -projY(84)*o.k + 40;
    o.tx = Math.min(maxX, Math.max(minX, o.tx)); o.ty = Math.min(maxY, Math.max(minY, o.ty));
  }
  function clampView(){ S.vt = null; clampTo(S); }

  /* ---------- cores ---------- */
  function lerpCol(t, a, b){ return `rgb(${Math.round(a[0]+(b[0]-a[0])*t)},${Math.round(a[1]+(b[1]-a[1])*t)},${Math.round(a[2]+(b[2]-a[2])*t)})`; }
  /* névoa de guerra: informação que o jogador tem sobre outras nações */
  const meId = () => { const m = Game.curActor(); return m ? m.id : null; };
  const intelOf = id => { const m = meId(); return m ? Game.intel(m, id) : 2; };
  const fuzz = (v, id) => { let h = 0; for (const c of id) h = (h*31 + c.charCodeAt(0)) % 997; return v*(1 + ((h % 31) - 15)/100); };
  const approx = v => { const e = Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.max(1,v))) - 1)); return (Math.round(v/e)*e).toLocaleString('pt-BR'); };
  const powTxt = x => { const l = intelOf(x.id), p = Game.power(x); return l >= 2 ? Math.round(p).toLocaleString('pt-BR') : l === 1 ? '≈ '+approx(fuzz(p, x.id)) : '❓'; };
  function ownerColor(oid, me){
    const A = G.actors[oid]; if (!A) return '#444';
    if (A.out) return '#141c26';
    const mode = S.mode;
    if (mode==='politico'||mode==='tropas'||mode==='construcoes'){ return (A.vassalOf && G.actors[A.vassalOf]) ? G.actors[A.vassalOf].color : A.color; }
    if (mode==='pib'){ const v = Math.log10(Math.max(1,Game.actorGdp(A))); return lerpCol(Math.min(1,Math.max(0,(v-.7)/4)), [30,50,80],[240,200,70]); }
    if (mode==='militar'){ const l = me && oid!==me.id ? Game.intel(me.id, oid) : 2; if (l < 1) return '#2a303b'; const v = Math.log10(Math.max(1, l >= 2 ? Game.power(A) : fuzz(Game.power(A), oid))); return lerpCol(Math.min(1,Math.max(0,(v-.3)/3.8)), [40,45,70],[230,70,60]); }
    if (mode==='governo') return GOVCOL[A.gov] || '#555';
    if (mode==='relacao'){
      if (!me) return '#555'; if (oid===me.id) return '#4a9be0';
      const t = (Game.opinion(oid, me.id)+100)/200;
      return t<.5 ? lerpCol(t*2,[200,50,50],[120,120,120]) : lerpCol((t-.5)*2,[120,120,120],[60,200,110]);
    }
    if (mode==='guerra'){
      if (!me) return '#555'; if (oid===me.id) return '#4a9be0';
      if (Game.atWar(me.id,oid)) return '#e5584f'; if (Game.hasTr('alliance',me.id,oid)) return '#4fc27a';
      if (A.vassalOf===me.id) return '#e0b44a'; if (me.vassalOf===oid) return '#c78a1a';
      if (G.wars.some(w => w.att.includes(oid)||w.def.includes(oid))) return '#a9622e';
      return '#3a4a5c';
    }
    return A.color;
  }

  /* ---------- desenho ---------- */
  let dirty = true;
  const redraw = () => { dirty = true; };
  /* ---------- cenas de batalha (v4.8): reencenam o resultado já calculado pelo motor ---------- */
  const SCN = {q:[], cur:null, after:[], saved:null, off: localStorage.getItem('geo_cine') === '0'};
  const SC_MS = 5400, _stripe = {};
  function stripePat(c1, c2){
    const key = c1+'|'+c2; if (_stripe[key]) return _stripe[key];
    const c = document.createElement('canvas'); c.width = 12; c.height = 12; const x = c.getContext('2d'); x.fillStyle = c1; x.fillRect(0,0,12,12); x.fillStyle = c2;
    x.beginPath(); x.moveTo(0,6); x.lineTo(6,0); x.lineTo(12,0); x.lineTo(0,12); x.closePath(); x.fill(); x.beginPath(); x.moveTo(12,6); x.lineTo(6,12); x.lineTo(12,12); x.closePath(); x.fill();
    return _stripe[key] = ctx.createPattern(c, 'repeat');
  }
  function sceneWanted(e, me0){ if (SCN.off || S.auto || !G.prov[e.loc]) return false; return !!((me0 && (e.ao === me0.id || e.do === me0.id)) || (visibleLoc(e.loc) && S.k >= 3)); }
  function enqueueScene(e){ if (SCN.q.length >= 6) return false; SCN.q.push(e); if (!SCN.cur) nextScene(); return true; }
  function endCine(){
    SCN.cur = null; SCN.q = []; document.body.classList.remove('cine'); $('#cine').style.display = 'none';
    if (SCN.saved){ viewTo(SCN.saved.k, SCN.saved.tx, SCN.saved.ty); SCN.saved = null; }
    const rep = SCN.after.shift(); SCN.after = []; if (rep) showReportNow(rep); redraw();
  }
  const sumM = m => Object.values(m||{}).reduce((s,v)=>s+v,0);
  function buildSide(side, m, lost, rg){
    const tot = sumM(m), lot = Math.max(1, Math.ceil(tot/22)), dots = [], info = {}, deadList = [];
    Object.keys(m).filter(t => m[t] > 0).forEach(t => {
      const lt = Math.min(m[t], (lost && lost[t]) || 0), partial = lt > 0 && lt < m[t]; let n = Math.max(1, Math.round(m[t]/lot)); if (partial) n = Math.max(2, n);
      const dead = lt >= m[t] ? n : (lt > 0 ? Math.min(n-1, Math.max(1, Math.round(lt/lot))) : 0);
      const mine = []; for (let i = 0; i < n; i++){ const dt = {side, t, off:(Math.random()-.5)*2, gap:0, die:Infinity, ph:Math.random()*6}; dots.push(dt); mine.push(dt); }
      mine.sort(() => Math.random()-.5).slice(0, dead).forEach(dt => deadList.push(dt));
      info[t] = {n0:m[t], lost:lt, dead:Math.min(dead, mine.length)};
    });
    dots.sort(() => Math.random()-.5).forEach((dt, i) => { dt.gap = .03 + (i/Math.max(1,dots.length))*.2 + Math.random()*.03; });
    deadList.sort(() => Math.random()-.5).forEach((dt, j) => { dt.die = (rg ? .1 : .2) + (rg ? .46 : .42)*((j + Math.random()*.9)/Math.max(1, deadList.length)); });
    return {dots, info};
  }
  function nextScene(){
    const e = SCN.q.shift(); if (!e){ endCine(); return; }
    if (!SCN.saved) SCN.saved = {k:S.k, tx:S.tx, ty:S.ty};
    document.body.classList.add('cine'); $('#cine').style.display = 'block';
    const me0 = Game.curActor(), x1 = LX(e.loc), y1 = LY(e.loc), x0 = e.from ? LX(e.from) : x1 - 6, y0 = e.from ? LY(e.from) : y1;
    const dx = x1-x0, dy = y1-y0, len = Math.hypot(dx,dy) || 6, ux = dx/len, uy = dy/len;
    const sx0 = x0 + ux*len*.2, sy0 = y0 + uy*len*.2, L = len*1.35;
    const am = e.am || {[e.at||'inf']:e.a0}, dm = e.dm || {[e.dt||'inf']:e.d0};
    const ranged = e.k !== 'b' || !Object.keys(am).some(t => UNITS[t] && UNITS[t].dom === 'L');
    const sA = buildSide('a', am, e.al, ranged), sD = buildSide('d', dm, e.dl, ranged);
    const rr = (e.d/Math.max(1,e.d0)) - (e.a/Math.max(1,e.a0)), pf = e.cap ? .98 : .38 + Math.max(-.35, Math.min(.35, rr))*.7;
    const Ao = G.actors[e.ao], Do = G.actors[e.do];
    SCN.cur = {e, t0:performance.now(), dots:sA.dots.concat(sD.dots), info:{a:sA.info, d:sD.info}, disp:{a:Object.assign({}, am), d:Object.assign({}, dm)}, sx0, sy0, ux, uy, L, w:len*.4, ang:Math.atan2(uy,ux), pf, cap:e.cap, rec:e.rec,
      oldCol: ownerColor(e.do, me0), newCol: ownerColor(e.ao, me0), ca: Ao ? Ao.color : '#ff6b5e', cd: Do ? Do.color : '#6fa8ff', capSet:0, hudKey:'', ranged};
    $('#cineCap').textContent = `${e.mt ? '🚀' : '⚔️'} ${Ao ? Ao.name : '?'} ataca ${PM[e.loc].n}`;
    sceneProfile(SCN.cur, ppaths[e.loc], {x:x1, y:y1}, {x:ux, y:uy}, len);
    { const ty = {}; (e.sev || []).forEach(se => Object.keys(se.ty || {}).forEach(t => ty[t] = (ty[t]||0) + se.ty[t])); if (e.k === 'b' && !(e.sev && e.sev.length)) Object.keys(am).forEach(t => { if (UNITS[t] && UNITS[t].dom === 'A') ty[t] = am[t]; });
      const t00 = performance.now() + 250; if (Object.keys(ty).length){ const ee = {loc:e.loc, from:(e.sev && e.sev[0] && e.sev[0].from) || e.from, ao:e.ao, ty}, st = buildStrike(ee); if (st){ st.e = ee; st.sl = st.list; st.t0 = t00; FX.list.push(st); } }
      if (e.mt){ const nuke = e.mt === 'nuclear'; FX.list.push({k:'strike', e:{loc:e.loc, from:e.from, ao:e.ao, ty:{}}, ms:(nuke ? 3000 : 2000), sl:[{k:'missile', t:e.mt, n:1, delay:0, dur:(nuke ? 2700 : 1700), ic:e.ic}], t0:t00}); } }
    const k2 = Math.max(S.k, Math.min(70, S.W*.38/Math.max(len,1))); viewTo(k2, S.W/2 - x1*k2, S.H/2 - y1*k2);
  }
  /* tropas exibidas no território durante a cena (diminuem junto com os soldadinhos) */
  function sceneL(sc, f){
    const g = []; for (const t in sc.disp.d) if (sc.disp.d[t] > 0) g.push({o:sc.e.do, t, n:sc.disp.d[t]});
    if (sc.cap || f < .8) for (const t in sc.disp.a) if (sc.disp.a[t] > 0) g.push({o:sc.e.ao, t, n:sc.disp.a[t]});
    return {g};
  }
  function updDisp(sc, f){
    ['a','d'].forEach(sd => { for (const t in sc.info[sd]){ const i = sc.info[sd][t]; const done = sc.dots.filter(dt => dt.side===sd && dt.t===t && f >= dt.die).length;
      sc.disp[sd][t] = i.dead ? Math.round(i.n0 - i.lost*Math.min(1, done/i.dead)) : i.n0; } });
    const key = JSON.stringify(sc.disp); if (key === sc.hudKey) return; sc.hudKey = key;
    const col = (sd) => { const m = sc.disp[sd], A = G.actors[sd === 'a' ? sc.e.ao : sc.e.do], tot = sumM(m);
      return `<div class="chc" style="border-color:${A ? A.color : '#888'}"><div class="cht"><b>${A ? A.name : '?'}</b> <span class="muted small">${sd === 'a' ? 'atacante' : 'defensor'}</span> <b class="gold">${tot}</b></div>${sd === 'a' && sc.e.mt ? `<span class="chu">${MISSILES[sc.e.mt].ico} <b>${sc.e.ic ? 'interceptado' : 1}</b></span>` : ''}${Object.keys(m).filter(t => sc.info[sd][t]).map(t => `<span class="chu ${m[t] <= 0 ? 'dead' : ''}">${UNITS[t].ico} <b>${Math.max(0, m[t])}</b></span>`).join('')}</div>`; };
    $('#cineHud').innerHTML = col('a') + col('d');
  }
  /* ---------- frente de batalha orgânica: acompanha o formato real da província ---------- */
  function sceneProfile(sc, path, T, u, len){
    const K = 25, wmax = sc.w*1.5, R = len*1.2, N = 56, entry = [], exit = [];
    ctx.save(); ctx.setTransform(1,0,0,1,0,0);
    for (let k = 0; k < K; k++){ const o = (k/(K-1) - .5)*2*wmax; let en = null, ex = null;
      for (let i = 0; i <= N; i++){ const s0 = -R + 2*R*i/N, x = T.x + u.x*s0 - u.y*o, y = T.y + u.y*s0 + u.x*o; if (ctx.isPointInPath(path, x, y)){ if (en === null) en = s0; ex = s0; } }
      entry.push(en); exit.push(ex); }
    ctx.restore();
    const fill = a => { let any = a.findIndex(v => v !== null); if (any < 0){ return false; } for (let k = 0; k < K; k++){ if (a[k] === null){ let b = -1, bd = 99; for (let j = 0; j < K; j++) if (a[j] !== null && Math.abs(j-k) < bd){ bd = Math.abs(j-k); b = j; } a[k] = a[b]; } } return true; };
    const okE = fill(entry), okX = fill(exit);
    if (!okE || !okX){ for (let k = 0; k < K; k++){ entry[k] = -len*.4; exit[k] = len*.4; } }
    const smooth = a => { for (let it = 0; it < 2; it++){ const c = a.slice(); for (let k = 1; k < K-1; k++) a[k] = (c[k-1] + 2*c[k] + c[k+1])/4; } };
    smooth(entry); smooth(exit);
    sc.prof = {K, wmax, entry, exit, T, u};
  }
  function Pw(sc, q, o){
    const P = sc.prof, kf = Math.max(0, Math.min(P.K-1, (o/P.wmax*.5 + .5)*(P.K-1))), i0 = Math.floor(kf), i1 = Math.min(P.K-1, i0+1), fr = kf - i0;
    const en = P.entry[i0]*(1-fr) + P.entry[i1]*fr, ex = P.exit[i0]*(1-fr) + P.exit[i1]*fr, s0 = en + (ex-en)*q;
    return {x:P.T.x + P.u.x*s0 - P.u.y*o, y:P.T.y + P.u.y*s0 + P.u.x*o};
  }
  function frontPts(sc, q, t){
    const P = sc.prof, pts = [], qc = Math.max(0, Math.min(1, q)), amp = Math.sqrt(Math.max(0, Math.sin(Math.PI*Math.min(1, Math.max(0, q))))) ;
    for (let k = 0; k < P.K; k++){ const o = (k/(P.K-1) - .5)*2*P.wmax, bias = .06*Math.cos(o/P.wmax*Math.PI/2)*(1 - Math.abs(qc-.5)*1.4);
      const wob = amp*(Math.sin(t/430 + k*.9)*.045 + Math.sin(t/250 + k*1.9)*.028 + Math.sin(t/900 + k*.4)*.03);
      pts.push(Pw(sc, Math.max(-.3, Math.min(1.1, q + bias + wob)), o)); }
    return pts;
  }
  function frontPath(sc, fp, withBack){
    ctx.beginPath(); ctx.moveTo(fp[0].x, fp[0].y); for (let i = 1; i < fp.length-1; i++) ctx.quadraticCurveTo(fp[i].x, fp[i].y, (fp[i].x+fp[i+1].x)/2, (fp[i].y+fp[i+1].y)/2); ctx.lineTo(fp[fp.length-1].x, fp[fp.length-1].y);
    if (withBack){ const P = sc.prof, W = P.wmax*2.4, v = {x:-P.u.y, y:P.u.x}, ex = W - P.wmax, la = fp[fp.length-1], fi = fp[0], b = Pw(sc, -.9, W), c = Pw(sc, -.9, -W);
      ctx.lineTo(la.x + v.x*ex, la.y + v.y*ex); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(fi.x - v.x*ex, fi.y - v.y*ex); ctx.closePath(); }
  }
  function drawScene(){
    const sc = SCN.cur; if (!sc) return; const t = performance.now() - sc.t0, f = Math.min(1, t/SC_MS), d = S.d, k = S.k, e = sc.e, path = ppaths[e.loc]; if (!path) return;
    updDisp(sc, f);
    const ez = x => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3), sm = x => { x = Math.max(0, Math.min(1, x)); return x*x*(3-2*x); };
    let pl; if (f < .17) pl = .05 + .33*ez(f/.17); else if (f < .52) pl = .38 + (sc.pf-.38)*sm((f-.17)/.35); else pl = sc.pf + ((sc.cap ? 1.05 : .25) - sc.pf)*sm((f-.52)/.28);
    pl = Math.max(0, Math.min(1.08, pl));
    if (sc.ranged) pl = .5;
    ctx.save(); ctx.setTransform(d*k,0,0,d*k,d*S.tx,d*S.ty); ctx.clip(path);
    if (S.mode === 'politico'){ ctx.fillStyle = sc.oldCol; ctx.fillRect(-1e4,-1e4,2e4,2e4);
      if (sc.cap && f > .17){ const fp = frontPts(sc, pl, t); ctx.save(); ctx.globalAlpha = .95; ctx.fillStyle = sc.newCol; frontPath(sc, fp, true); ctx.fill(); ctx.globalAlpha = .9; ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.6/k; frontPath(sc, fp, false); ctx.stroke(); ctx.restore(); } }
    if (sc.cap && f > .5 && f < .78){ ctx.globalAlpha = .5*Math.sin(((f-.5)/.28)*Math.PI); ctx.fillStyle = sc.rec ? '#ffd400' : '#ff3b30'; ctx.fillRect(-1e4,-1e4,2e4,2e4); }
    ctx.restore();
    ctx.save(); ctx.setTransform(d*k,0,0,d*k,d*S.tx,d*S.ty); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3/k; ctx.stroke(path); ctx.clip(path); ctx.setTransform(d,0,0,d,0,0);
    const Pq = (q, o) => { const w = Pw(sc, q, o); return {x:w.x*k + S.tx, y:w.y*k + S.ty}; }, vx = -sc.uy, vy = sc.ux;
    const c0 = Pq(pl, 0), c0x = c0.x, c0y = c0.y;
    sc.dots.forEach(dt => {
      if (sc.ranged && dt.side === 'a') return;
      const kg = LANDK[dt.t]; let gp = dt.gap*(kg === 'tank' || kg === 'heavy' ? 1.35 : kg === 'cavalry' ? .7 : 1) + (kg === 'sniper' ? .22 : 0);
      let p = dt.side === 'a' ? pl - gp : pl + gp; if (!sc.cap && f > .52 && dt.side === 'a') p -= .3*ez((f-.52)/.28);
      p = Math.max(-.25, Math.min(1.0, p)); const wob = Math.sin(t/260 + dt.ph)*.05, c = Pq(p, (dt.off + wob)*sc.w), o = 0;
      let al = 1; if (dt.side === 'd' && sc.cap && f > .52) al = 1 - ez((f-.52)/.2);
      if (f >= dt.die){ if (!dt.dead){ dt.dead = true; dt.dieAt = t; } const q = (t-dt.dieAt)/380; if (q >= 1) return; al *= 1 - q; ctx.globalAlpha = al; ctx.strokeStyle = '#ff5a4a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(c.x + vx*o, c.y + vy*o, 7 + 14*q, 0, 6.283); ctx.stroke(); }
      if (al <= .02) return;
      const kd = LANDK[dt.t] || (AIRK[dt.t] ? 'air' : 'foot'), dir = dt.side === 'a' ? 1 : -1, ph = dt.ph*300, fireT = (t + ph) % 1000, mov = f < .5;
      let x = c.x + vx*o, y = c.y + vy*o, rad = 7.5;
      if (kd === 'militia'){ x += Math.sin(t/130 + dt.ph)*3.5; y += Math.cos(t/150 + dt.ph)*3; }
      if (kd === 'cavalry'){ y -= Math.abs(Math.sin(t/75 + dt.ph))*4.5; }
      if (kd === 'foot' || kd === 'elite'){ y -= Math.abs(Math.sin(t/140 + dt.ph))*(mov ? 2.2 : 1); }
      if (kd === 'tank') rad = 8.8; if (kd === 'heavy') rad = 10.5; if (kd === 'mech') rad = 8.5; if (kd === 'air') rad = 8;
      if (kd === 'special' && dt.side === 'a' && f < .4) al *= .22 + .14*Math.sin(t/38 + dt.ph);
      // poeira de blindados, mecanizados e cavalaria em movimento
      if ((kd === 'tank' || kd === 'heavy' || kd === 'mech' || kd === 'cavalry') && mov && dt.side === 'a'){ ctx.globalAlpha = .3*al; ctx.fillStyle = '#b79c6e'; for (let k = 1; k < 4; k++){ ctx.beginPath(); ctx.arc(x - sc.ux*k*8, y - sc.uy*k*8 + 4, 3 + k, 0, 6.283); ctx.fill(); } }
      // atirador: linha de mira discreta até a linha de choque
      if (kd === 'sniper' && f > .12 && f < .75){ ctx.globalAlpha = .3*al; ctx.strokeStyle = '#ff4b3e'; ctx.setLineDash([2,5]); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(c0x, c0y); ctx.stroke(); ctx.setLineDash([]); if (fireT < 160){ ctx.globalAlpha = al; ctx.strokeStyle = '#fff6c0'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(c0x, c0y); ctx.stroke(); } }
      ctx.globalAlpha = al; ctx.fillStyle = dt.side === 'a' ? sc.ca : sc.cd; ctx.strokeStyle = kd === 'aura' ? '#ffd400' : '#000'; ctx.lineWidth = kd === 'aura' ? 2 : 1.2; ctx.beginPath(); ctx.arc(x, y, rad, 0, 6.283); ctx.fill(); ctx.stroke();
      const recoil = ((kd === 'tank' || kd === 'heavy') && fireT < 140 && f > .18 && f < .85) ? -3*dir : 0;
      drawGI(x + sc.ux*recoil, y + sc.uy*recoil, rad*1.5, 'u', dt.t, '#ffffff');
      // assinaturas de disparo e combate por categoria
      if (f > .18 && f < .85){
        if ((kd === 'tank' || kd === 'heavy') && fireT < 140){ flash(x + sc.ux*dir*(rad+5), y + sc.uy*dir*(rad+5), fireT/140); ctx.save(); ctx.globalAlpha = (1-fireT/140)*.5; ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(x + sc.ux*dir*(rad+8), y + sc.uy*dir*(rad+8), 6 + fireT/5, 0, 6.283); ctx.stroke(); ctx.restore(); }
        else if ((kd === 'foot' || kd === 'militia' || kd === 'special' || kd === 'air') && fireT < 110) flash(x + sc.ux*dir*(rad+3), y + sc.uy*dir*(rad+3), fireT/110);
        else if (kd === 'elite' && Math.floor((t+ph)/110)%4 === 0){ ctx.save(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.8; ctx.globalAlpha = .9*al; ctx.beginPath(); ctx.moveTo(x + sc.ux*dir*10 - 6, y + sc.uy*dir*10 - 8); ctx.lineTo(x + sc.ux*dir*10 + 6, y + sc.uy*dir*10 + 8); ctx.stroke(); ctx.restore(); }
        else if (kd === 'aa' && fireT < 320){ ctx.save(); ctx.fillStyle = 'rgba(50,50,50,.6)'; ctx.globalAlpha = (1-fireT/320)*al; ctx.beginPath(); ctx.arc(x + (rnd01(Math.floor(t/320)+dt.ph)-.5)*30, y - 20 - rnd01(Math.floor(t/320)+3)*14, 4 + fireT/40, 0, 6.283); ctx.fill(); ctx.restore(); }
        else if (kd === 'mech'){ strikeIco(x + 8*dir, y + 6, 7, 'inf', dt.side === 'a' ? sc.ca : sc.cd, al); strikeIco(x + 8*dir, y - 6, 7, 'inf', dt.side === 'a' ? sc.ca : sc.cd, al); }
      }
      if (kd === 'aura'){ const r = ((t + ph) % 1200)/1200; ctx.globalAlpha = (1-r)*.7*al; ctx.strokeStyle = '#ffd400'; ctx.beginPath(); ctx.arc(x, y, 9 + r*26, 0, 6.283); ctx.stroke(); } });
    ctx.globalAlpha = sc.ranged ? 0 : 1; ctx.strokeStyle = sc.rec ? '#ffd400' : '#ff6b5e'; ctx.lineWidth = 2.4; ctx.setLineDash([6,4]); ctx.lineDashOffset = -(t/60)%10;
    { const fp = frontPts(sc, pl, t).map(w => ({x:w.x*k + S.tx, y:w.y*k + S.ty})), tr = () => { ctx.beginPath(); ctx.moveTo(fp[0].x, fp[0].y); for (let i = 1; i < fp.length-1; i++) ctx.quadraticCurveTo(fp[i].x, fp[i].y, (fp[i].x+fp[i+1].x)/2, (fp[i].y+fp[i+1].y)/2); ctx.lineTo(fp[fp.length-1].x, fp[fp.length-1].y); };
      const ga = ctx.globalAlpha; ctx.lineJoin = 'round'; ctx.setLineDash([]); ctx.globalAlpha = ga*.25; ctx.lineWidth = 7; tr(); ctx.stroke(); ctx.globalAlpha = ga; ctx.lineWidth = 2.4; ctx.setLineDash([6,4]); tr(); ctx.stroke(); ctx.setLineDash([]); }
    ctx.restore();
    if (f > .55 && !sc.capSet && sc.ranged){ sc.capSet = 1; const nm = PM[e.loc].n, Do2 = G.actors[e.do], Ao2 = G.actors[e.ao]; $('#cineCap').textContent = `🏁 ${nm}: ${Do2 ? Do2.name : 'inimigo'} perdeu ${e.d||0} unidade(s)${e.a ? ' · '+(Ao2 ? Ao2.name : 'atacante')+' perdeu '+e.a : ''}${e.ic ? ' · míssil interceptado' : ''}`; }
    else if (f > .55 && !sc.capSet){ sc.capSet = 1; const nm = PM[e.loc].n; $('#cineCap').textContent = sc.cap ? (sc.rec ? `🚩 Reconquista de ${nm}!` : `🚩 ${nm} tomada!`) : (e.d/Math.max(1,e.d0) > e.a/Math.max(1,e.a0) ? '⚔️ Defesa abalada, mas a província resiste' : '🛡️ Ataque repelido'); }
  }
  $('#cineOff').checked = SCN.off; $('#cineSkip').onclick = () => endCine();
  $('#cineOff').onchange = e => { SCN.off = e.target.checked; localStorage.setItem('geo_cine', SCN.off ? '0' : '1'); if (SCN.off) endCine(); };

  /* ---------- animações de ataque por tipo de unidade (v4.14) ---------- */
  const AIRK = {drn:'recon', mal:'recon', kam:'kam', amc:'amc', heli:'heli', ftr:'jet', int:'jet', stf:'jet', bmb:'bomber', stl:'bomber', sbm:'bomber', awc:'awacs', atr:'atr', atk:'tanker'};
  const LANDK = {inf:'foot', gdn:'foot', eng:'foot', par:'foot', mil:'militia', gur:'elite', leg:'elite', jun:'elite', irgc:'elite', kos:'cavalry', tnk:'tank', td:'tank', htk:'heavy', mec:'mech', apc:'mech',
    spc:'special', spz:'special', seal:'special', mar:'special', snp:'sniper', aa:'aa', saa:'aa', adm:'aa', gen:'aura', genb:'aura'};
  const NAVK = {pb:'ship', cor:'ship', usv:'ship', frg:'ship', des:'ship', cru:'ship', ars:'ship', bsh:'ship', sub:'sub', ssn:'sub', ssbn:'sub', uuv:'sub', car:'carrier', lhd:'landing', min:'mine', msw:'sweep'};
  const SHIPLV = {pb:1, cor:1, usv:1, frg:2, des:3, cru:4, ars:4, bsh:6};
  const DUR = {ship:1900, sub:2500, carrier:3100, landing:3300, mine:2300, sweep:3100, foot:2300, militia:2600, elite:1900, cavalry:1800, tank:2600, heavy:3000, mech:2700, special:2400, sniper:2200, aa:2000, aura:2400, recon:3200, kam:1500, amc:2000, heli:3200, jet:1100, bomber:2300, awacs:3400, atr:2800, tanker:1100, art:1600, spg:2300, mlrs:1800, naval:1500};
  const lerpN = (a, b, t) => a + (b-a)*t;
  function buildStrike(e){
    const ty = e.ty || {}, list = []; let navDone = false, i = 0;
    Object.keys(ty).forEach(t => { const U = UNITS[t]; if (!U) return; let k = null;
      if (AIRK[t] && t !== 'atk') k = AIRK[t]; else if (LANDK[t]) k = LANDK[t]; else if (t === 'art' || t === 'spg' || t === 'mlrs') k = t; else if (NAVK[t]){ k = NAVK[t]; }
      if (!k) return; list.push({k, t, n:ty[t], delay:(i++)*170, dur:DUR[k]}); });
    if (ty.atk && list.some(s => AIRK[s.t])){ const lead = list.find(s => AIRK[s.t]); list.push({k:'tanker', t:'atk', n:ty.atk, delay:lead.delay, dur:Math.round(lead.dur*.55), follow:lead}); }
    if (!list.length) return null;
    return {k:'strike', ms:Math.max(...list.map(s => s.delay + s.dur)) + 300, list};
  }
  function strikeIco(x, y, size, t, col, al){ ctx.save(); ctx.globalAlpha = al === undefined ? 1 : al; ctx.fillStyle = 'rgba(13,21,31,.8)'; ctx.beginPath(); ctx.arc(x, y, size*.75, 0, 6.283); ctx.fill(); ctx.restore();
    ctx.save(); ctx.globalAlpha = al === undefined ? 1 : al; if (!drawGI(x, y, size, 'u', t, col)){ ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, size/3, 0, 6.283); ctx.fill(); } ctx.restore(); }
  function burst(x, y, r, p, col){ if (p <= 0 || p >= 1) return; ctx.save(); ctx.globalAlpha = 1-p; ctx.strokeStyle = col || '#ffb347'; ctx.lineWidth = 2.4*(1-p)+.6; ctx.beginPath(); ctx.arc(x, y, r*(.25+.75*p), 0, 6.283); ctx.stroke();
    ctx.fillStyle = col || '#ff7a3a'; ctx.globalAlpha = (1-p)*.55; ctx.beginPath(); ctx.arc(x, y, r*.5*(1-p*.4), 0, 6.283); ctx.fill();
    ctx.globalAlpha = 1-p; ctx.fillStyle = '#fff'; for (let i = 0; i < 6; i++){ const a = i*1.047 + r, d = r*(.4+.9*p); ctx.fillRect(x + Math.cos(a)*d, y + Math.sin(a)*d, 2, 2); } ctx.restore(); }
  function arcPt(A, B, q, h){ return {x:lerpN(A.x, B.x, q), y:lerpN(A.y, B.y, q) - Math.sin(q*Math.PI)*h}; }
  function rnd01(seed){ const x = Math.sin(seed*127.1 + 311.7)*43758.5453; return x - Math.floor(x); }
  const STRK = {
    recon(s, A, B, p, tt, col){            // discreto: circula alto, sem rastro nem impacto
      const R = s.t === 'mal' ? 34 : 26, en = Math.min(1, p/.2), cx = lerpN(A.x, B.x, en), cy = lerpN(A.y, B.y, en), ang = tt/430;
      const x = cx + Math.cos(ang)*R*en, y = cy + Math.sin(ang)*R*.55*en - 16*en, fade = p > .88 ? (1-p)/.12 : 1;
      ctx.save(); ctx.globalAlpha = .3*fade; ctx.strokeStyle = col; ctx.setLineDash([3,5]); ctx.beginPath(); ctx.ellipse(B.x, B.y-16, R, R*.55, 0, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(x, y+18, 6, 2.5, 0, 0, 6.283); ctx.fill(); ctx.restore();
      strikeIco(x, y, 10, s.t, col, .85*fade); if (s.t === 'mal' && p > .7 && p < .86) burst(B.x, B.y, 8, (p-.7)/.16, '#9fd0ff'); s.pos = {x, y}; },
    kam(s, A, B, p, tt, col){              // mergulho final e explosão; não volta
      const q = p*p; if (p < .9){ const x = lerpN(A.x, B.x, q) + Math.sin(tt/45)*3*(1-q), y = lerpN(A.y, B.y, q) + Math.cos(tt/38)*2*(1-q); strikeIco(x, y, 9, 'kam', col); s.pos = {x, y}; }
      else burst(B.x, B.y, 30, (p-.9)/.1, '#ff5a3a'); },
    amc(s, A, B, p, tt, col){              // baixo, rápido e errático; faz volta de bombardeio
      let x, y; const perp = {x:-(B.y-A.y), y:B.x-A.x}, pl = Math.hypot(perp.x, perp.y) || 1;
      const wob = k => Math.sin(tt/42 + k)*9*(1-Math.abs(.5-Math.min(1,k))*0), wx = perp.x/pl, wy = perp.y/pl;
      if (p < .4){ const q = p/.4; x = lerpN(A.x, B.x, q) + wx*Math.sin(tt/40)*10; y = lerpN(A.y, B.y, q) + wy*Math.sin(tt/40)*10; }
      else if (p < .7){ const a = (p-.4)/.3*6.283 + 1; x = B.x + Math.cos(a)*18; y = B.y + Math.sin(a)*12; if (Math.floor(tt/110)%3 === 0) burst(B.x + Math.cos(a+1)*8, B.y + Math.sin(a+1)*6, 7, (tt%110)/110, '#ffd27a'); }
      else { const q = (p-.7)/.3; x = lerpN(B.x, A.x, q) + wx*Math.sin(tt/36)*10; y = lerpN(B.y, A.y, q) + wy*Math.sin(tt/36)*10; }
      strikeIco(x, y, 10, 'amc', col); s.pos = {x, y}; },
    heli(s, A, B, p, tt, col){             // baixo e lento, paira antes de atacar
      let x, y; if (p < .35){ const q = p/.35; x = lerpN(A.x, B.x, q*q*(3-2*q)); y = lerpN(A.y, B.y, q*q*(3-2*q)) - 6; }
      else if (p < .75){ x = B.x + Math.sin(tt/260)*2; y = B.y - 14 + Math.sin(tt/130)*2; if (Math.floor(tt/140)%2 === 0){ ctx.save(); ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 1.2; ctx.setLineDash([3,3]); ctx.beginPath(); ctx.moveTo(x, y+6); ctx.lineTo(B.x + (rnd01(Math.floor(tt/140))-.5)*10, B.y + 4); ctx.stroke(); ctx.restore(); } if (Math.floor(tt/140)%2 === 1) burst(B.x + (rnd01(Math.floor(tt/140)+9)-.5)*14, B.y + 3, 6, (tt%140)/140, '#ffb347'); }
      else { const q = (p-.75)/.25; x = lerpN(B.x, A.x, q*q*(3-2*q)); y = lerpN(B.y-14, A.y, q*q*(3-2*q)) - 6; }
      strikeIco(x, y, 12, 'heli', col);
      ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.4; const ra = tt/22; for (let k = 0; k < 2; k++){ const a = ra + k*1.571; ctx.beginPath(); ctx.moveTo(x - Math.cos(a)*11, y - 9 - Math.sin(a)*2); ctx.lineTo(x + Math.cos(a)*11, y - 9 + Math.sin(a)*2); ctx.stroke(); } ctx.restore(); s.pos = {x, y}; },
    jet(s, A, B, p, tt, col){              // rápido e reto, passa direto; furtivo é translúcido até atacar
      const q = 1 - Math.pow(1-p, 1.6), over = 1.5, qq = q*over, x = A.x + (B.x-A.x)*qq, y = A.y + (B.y-A.y)*qq - 10, dx = B.x-A.x, dy = B.y-A.y, d = Math.hypot(dx, dy) || 1, ux = dx/d, uy = dy/d;
      const pass = qq >= 1; let al = 1;
      if (s.t === 'stf'){ al = pass ? 1 : .2 + .16*Math.sin(tt/35); if (pass && qq < 1.12) burst(B.x, B.y, 20, (qq-1)/.12, '#bfe0ff'); }
      else { const len = s.t === 'int' ? 55 : 80; ctx.save(); const gr = ctx.createLinearGradient(x, y, x - ux*len, y - uy*len); gr.addColorStop(0, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); ctx.strokeStyle = gr; ctx.lineWidth = s.t === 'int' ? 1.2 : 2;
        if (s.t === 'ftr'){ ctx.beginPath(); ctx.moveTo(x - uy*3, y + ux*3); ctx.lineTo(x - uy*3 - ux*len, y + ux*3 - uy*len); ctx.moveTo(x + uy*3, y - ux*3); ctx.lineTo(x + uy*3 - ux*len, y - ux*3 - uy*len); ctx.stroke(); }
        else { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - ux*len, y - uy*len); ctx.stroke(); } ctx.restore(); if (pass && qq < 1.1) burst(B.x, B.y, 16, (qq-1)/.1, '#ffb347'); }
      strikeIco(x, y, 12, s.t, col, al*(p > .92 ? (1-p)/.08 : 1)); s.pos = {x, y}; },
    bomber(s, A, B, p, tt, col){           // voo alto e constante; trilha de bombas em linha reta
      const qq = p*1.45, x = A.x + (B.x-A.x)*qq, y = A.y + (B.y-A.y)*qq - 20, dx = B.x-A.x, dy = B.y-A.y, d = Math.hypot(dx, dy) || 1, ux = dx/d, uy = dy/d, N = s.t === 'sbm' ? 11 : 7, big = s.t === 'sbm' ? 15 : 11;
      const firstDrop = .62/1.45*1 + 0;   // posição do avião em p quando a primeira bomba cai
      let al = 1; if (s.t === 'stl') al = p < .45 ? .2 + .15*Math.sin(tt/40) : 1;
      ctx.save(); ctx.globalAlpha = .25; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(x, y+20, 9, 3, 0, 0, 6.283); ctx.fill(); ctx.restore();
      for (let i = 0; i < N; i++){ const qi = .86 + .34*(i/(N-1)), pi = qi/1.45, age = (p - pi)*s.dur; if (age < 0 || age > 700) continue; const bx = A.x + dx*qi, by = A.y + dy*qi;
        if (age < 120){ ctx.save(); ctx.fillStyle = '#222'; ctx.fillRect(bx-1, by - 20 + age*.16, 2.4, 5); ctx.restore(); } else burst(bx, by, s.t === 'sbm' ? 22 : 16, (age-120)/580, '#ff6a3a'); }
      strikeIco(x, y, big, s.t, col, al*(p > .93 ? (1-p)/.07 : 1)); s.pos = {x, y}; },
    awacs(s, A, B, p, tt, col){            // só vigia: orbita longe e emite círculos de radar
      const T = {x:lerpN(A.x, B.x, .6), y:lerpN(A.y, B.y, .6)}, en = Math.min(1, p/.25), ang = tt/700, x = lerpN(A.x, T.x, en) + Math.cos(ang)*24*en, y = lerpN(A.y, T.y, en) + Math.sin(ang)*13*en - 20;
      ctx.save(); ctx.strokeStyle = '#5be0ff'; ctx.lineWidth = 1.5; for (let k = 0; k < 3; k++){ const r = ((tt + k*750) % 2250)/2250; ctx.globalAlpha = (1-r)*.6*(p > .9 ? (1-p)/.1 : 1); ctx.beginPath(); ctx.arc(T.x, T.y, 8 + r*110, 0, 6.283); ctx.stroke(); } ctx.restore();
      strikeIco(x, y, 15, 'awc', col, p > .9 ? (1-p)/.1 : 1); s.pos = {x, y}; },
    atr(s, A, B, p, tt, col){              // transporte: paraquedistas descem devagar e pousam; sem explosão
      const qq = p*1.5, x = A.x + (B.x-A.x)*Math.min(qq, 1.45), y = A.y + (B.y-A.y)*Math.min(qq, 1.45) - 18;
      if (p < .8) strikeIco(x, y, 14, 'atr', col, p > .65 ? (.8-p)/.15 : 1); s.pos = {x, y};
      const n = Math.min(8, Math.max(3, Math.round(s.nl || 6))), lt = s.lt || 'par';
      for (let i = 0; i < n; i++){ const st = .34 + i*.022, q = (p - st)/.4; if (q < 0) continue; const e = Math.min(1, q), px = B.x + (i-(n-1)/2)*7 + Math.sin(tt/300 + i)*4*(1-e), py = lerpN(B.y-62, B.y, e*(2-e)*.9 + e*.1);
        ctx.save(); ctx.globalAlpha = q > 1 ? Math.max(0, 1-(q-1)*2.5) : 1; if (e < 1){ ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(px, py-5, 5, Math.PI, 0); ctx.stroke(); ctx.beginPath(); ctx.moveTo(px-5, py-5); ctx.lineTo(px, py); ctx.lineTo(px+5, py-5); ctx.stroke(); }
        ctx.restore(); strikeIco(px, py + 1, 8, lt, col, q > 1 ? Math.max(0, 1-(q-1)*2.5) : 1); if (q >= 1 && q < 1.4) burst(px, B.y + 2, 6, (q-1)/.4, '#8be08b'); } },
    tanker(s, A, B, p, tt, col){           // só acompanha outro avião, ao lado da formação
      const L = s.follow && s.follow.pos; if (!L || p > 1) return; ctx.save(); ctx.strokeStyle = 'rgba(255,220,120,.7)'; ctx.setLineDash([2,3]); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(L.x + 16, L.y + 12); ctx.lineTo(L.x + 3, L.y + 3); ctx.stroke(); ctx.restore(); strikeIco(L.x + 18, L.y + 13, 11, 'atk', col, p > .85 ? (1-p)/.15 : 1); },
    art(s, A, B, p, tt, col){              // um projétil em arco alto e lento
      const h = Math.min(95, Math.hypot(B.x-A.x, B.y-A.y)*.55 + 30), q = p/.82;
      strikeIco(A.x, A.y + 2, 12, 'art', col, p > .9 ? (1-p)/.1 : 1);
      if (p < .12) burst(A.x, A.y, 10, p/.12, '#ffe08a');
      if (q < 1){ const P = arcPt(A, B, q, h); ctx.save(); ctx.fillStyle = '#ffe9b0'; ctx.beginPath(); ctx.arc(P.x, P.y, 2.6, 0, 6.283); ctx.fill(); ctx.globalAlpha = .3; for (let k = 1; k < 5; k++){ const Q = arcPt(A, B, Math.max(0, q-k*.03), h); ctx.beginPath(); ctx.arc(Q.x, Q.y, 1.6, 0, 6.283); ctx.fill(); } ctx.restore(); }
      else burst(B.x, B.y, 22, (p-.82)/.18, '#ff7a3a'); },
    spg(s, A, B, p, tt, col){              // como a comum, mas a origem se desloca entre disparos
      for (let k = 0; k < 2; k++){ const st = k*.42, pp = (p - st)/.58; if (pp < 0 || pp > 1) continue; const sh = (k ? 11 : -11), perp = Math.hypot(B.y-A.y, B.x-A.x) || 1, ox = A.x - (B.y-A.y)/perp*sh, oy = A.y + (B.x-A.x)/perp*sh;
        const h = Math.min(80, Math.hypot(B.x-ox, B.y-oy)*.45 + 24), q = pp/.8; strikeIco(ox, oy + 2, 12, 'spg', col, pp > .85 ? (1-pp)/.15 : 1); if (pp < .1){ burst(ox, oy, 9, pp/.1, '#ffe08a'); ctx.save(); ctx.globalAlpha = .4*(1-pp*8); ctx.fillStyle = '#b9a07a'; ctx.beginPath(); ctx.arc(ox - 6, oy + 3, 6, 0, 6.283); ctx.fill(); ctx.restore(); }
        if (q < 1){ const P = arcPt({x:ox, y:oy}, B, q, h); ctx.save(); ctx.fillStyle = '#ffe9b0'; ctx.beginPath(); ctx.arc(P.x, P.y, 2.3, 0, 6.283); ctx.fill(); ctx.restore(); } else burst(B.x + (k ? 6 : -6), B.y + (k ? 3 : -3), 18, (pp-.8)/.2, '#ff7a3a'); } },
    mlrs(s, A, B, p, tt, col){             // saraivada de riscos finos e rápidos
      strikeIco(A.x, A.y + 2, 13, 'mlrs', col, p > .9 ? (1-p)/.1 : 1);
      const N = 10; for (let i = 0; i < N; i++){ const st = i*.04, pp = (p - st)/.5; if (pp < 0) continue; const tx = B.x + (rnd01(i+1)-.5)*54, ty = B.y + (rnd01(i+7)-.5)*34, T = {x:tx, y:ty}, q = Math.min(1, pp);
        if (pp < .1) burst(A.x + (i%3)*3, A.y - (i%2)*3, 8, pp/.1, '#ffd27a');
        if (pp < 1){ const P = arcPt(A, T, q, 22), P0 = arcPt(A, T, Math.max(0, q-.12), 22); ctx.save(); ctx.strokeStyle = '#ffd9a0'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(P0.x, P0.y); ctx.lineTo(P.x, P.y); ctx.stroke(); ctx.restore(); }
        else burst(tx, ty, 11, Math.min(1, (pp-1)/.4), '#ff6a3a'); } },
    naval(s, A, B, p, tt, col){            // projétil naval raso e respingo
      strikeIco(A.x, A.y + 1, 13, s.t, col, p > .85 ? (1-p)/.15 : 1);
      const q = p/.55; if (p < .1) burst(A.x, A.y, 9, p/.1, '#ffe08a');
      if (q < 1){ const P = arcPt(A, B, q, 12); ctx.save(); ctx.fillStyle = '#fff4c8'; ctx.beginPath(); ctx.arc(P.x, P.y, 2.8, 0, 6.283); ctx.fill(); ctx.restore(); }
      else { const r = (p-.55)/.45; burst(B.x, B.y, 20, r, '#ff8a3a'); if (r < 1){ ctx.save(); ctx.strokeStyle = '#9fd8ff'; ctx.globalAlpha = (1-r)*.8; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.ellipse(B.x, B.y + 4, 8 + r*34, (8 + r*34)*.4, 0, 0, 6.283); ctx.stroke(); ctx.beginPath(); ctx.ellipse(B.x, B.y + 4, 4 + r*20, (4 + r*20)*.4, 0, 0, 6.283); ctx.stroke(); ctx.fillStyle = '#d6efff'; for (let i = 0; i < 6; i++){ const a = i*1.05 + 1, d = r*26, up = Math.sin(r*Math.PI)*16; ctx.fillRect(B.x + Math.cos(a)*d, B.y + 4 + Math.sin(a)*d*.4 - up, 2, 2); } ctx.restore(); } } }
  };
  /* ----- tropas terrestres: cada categoria com a sua assinatura e o ícone da própria unidade ----- */
  const nSp = s => Math.max(1, Math.min(6, Math.round(Math.sqrt(s.n || 4))));
  const flash = (x, y, p) => { if (p <= 0 || p >= 1) return; ctx.save(); ctx.globalAlpha = 1-p; ctx.fillStyle = '#ffe9a0'; ctx.beginPath(); ctx.arc(x, y, 2 + 4*(1-p), 0, 6.283); ctx.fill(); ctx.restore(); };
  function marchers(s, A, B, p, tt, col, o){
    const n = nSp(s), ux = B.x-A.x, uy = B.y-A.y, d = Math.hypot(ux, uy) || 1, nx = -uy/d, ny = ux/d, go = Math.min(1, p/(o.arr || .55)), dist = (o.stop || .82), fade = p > .9 ? (1-p)/.1 : 1;
    for (let i = 0; i < n; i++){ const j = o.loose ? (rnd01(i+3)-.5) : 0, lag = o.loose ? rnd01(i+11)*.25 : 0, g = Math.max(0, Math.min(1, (go - lag)/(1-lag))), q = g*dist, off = (i-(n-1)/2)*(o.gap || 9) + j*24;
      const x = A.x + ux*q + nx*off + (o.loose ? Math.sin(tt/200 + i)*3 : 0), y = A.y + uy*q + ny*off - Math.abs(Math.sin(tt/(o.bob || 130) + i))*(o.hop || 2.4);
      if (o.dust && g < 1){ ctx.save(); ctx.globalAlpha = .35*fade; ctx.fillStyle = '#b79c6e'; for (let k = 1; k < 4; k++){ ctx.beginPath(); ctx.arc(x - ux/d*k*7, y + 5 + k, 3 + k, 0, 6.283); ctx.fill(); } ctx.restore(); }
      strikeIco(x, y, o.size || 10, s.t, col, fade);
      if (go >= 1 && p < .9 && Math.floor(tt/(o.rate || 150) + i)%3 === 0) flash(x + ux/d*8, y - 1, (tt%(o.rate || 150))/(o.rate || 150)); }
    if (go >= 1 && p < .92) { const hp = ((tt/260)%1); burst(B.x + (rnd01(Math.floor(tt/260))-.5)*18, B.y + (rnd01(Math.floor(tt/260)+5)-.5)*12, o.boom || 9, hp, o.bc || '#ffb347'); }
  }
  Object.assign(STRK, {
    foot(s, A, B, p, tt, col){ marchers(s, A, B, p, tt, col, {}); },
    militia(s, A, B, p, tt, col){ marchers(s, A, B, p, tt, col, {loose:true, size:9, rate:210, boom:7, arr:.65}); },
    cavalry(s, A, B, p, tt, col){ marchers(s, A, B, p, tt, col, {dust:true, size:11, hop:5, bob:70, arr:.38, stop:.9}); },
    elite(s, A, B, p, tt, col){ marchers(s, A, B, p, tt, col, {size:11, arr:.4, stop:.9, rate:260});
      if (p > .42 && p < .85){ const k = Math.floor(tt/110)%3; ctx.save(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.8; ctx.globalAlpha = .9*(1 - (tt%110)/110); for (let i = 0; i < 2; i++){ const ox = (i ? 7 : -7) + (k-1)*5; ctx.beginPath(); ctx.moveTo(B.x + ox - 7, B.y - 9); ctx.lineTo(B.x + ox + 7, B.y + 9); ctx.stroke(); } ctx.restore(); } },
    tank(s, A, B, p, tt, col){ const n = Math.min(3, nSp(s)), ux = B.x-A.x, uy = B.y-A.y, d = Math.hypot(ux, uy) || 1, go = Math.min(1, p/.6), fade = p > .9 ? (1-p)/.1 : 1;
      for (let i = 0; i < n; i++){ const q = go*.78, x = A.x + ux*q - uy/d*(i-(n-1)/2)*14, y = A.y + uy*q + ux/d*(i-(n-1)/2)*14; if (go < 1){ ctx.save(); ctx.globalAlpha = .4*fade; ctx.fillStyle = '#a58b60'; for (let k = 1; k < 5; k++){ ctx.beginPath(); ctx.arc(x - ux/d*k*8, y + 6, 3 + k, 0, 6.283); ctx.fill(); } ctx.restore(); }
        const fire = go >= 1 && ((tt + i*220)%900) < 140, rec = fire ? -3 : 0; strikeIco(x + ux/d*rec, y + uy/d*rec, 14, s.t, col, fade); if (fire){ flash(x + ux/d*12, y + uy/d*12, ((tt + i*220)%900)/140); burst(B.x + (i-1)*8, B.y + 2, 14, ((tt + i*220)%900)/140, '#ff7a3a'); } } },
    heavy(s, A, B, p, tt, col){ const ux = B.x-A.x, uy = B.y-A.y, d = Math.hypot(ux, uy) || 1, go = Math.min(1, p/.62), q = go*.76, x = A.x + ux*q, y = A.y + uy*q, fade = p > .92 ? (1-p)/.08 : 1;
      if (go < 1){ ctx.save(); ctx.globalAlpha = .45*fade; ctx.fillStyle = '#a58b60'; for (let k = 1; k < 6; k++){ ctx.beginPath(); ctx.arc(x - ux/d*k*9, y + 8, 4 + k, 0, 6.283); ctx.fill(); } ctx.restore(); }
      const f1 = go >= 1 && ((tt)%1100) < 200; strikeIco(x - (f1 ? ux/d*5 : 0), y - (f1 ? uy/d*5 : 0), 18, s.t, col, fade);
      if (f1){ flash(x + ux/d*16, y + uy/d*16, (tt%1100)/200); burst(B.x, B.y, 24, (tt%1100)/200, '#ff6a3a'); ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.globalAlpha = 1-(tt%1100)/200; ctx.beginPath(); ctx.arc(B.x, B.y, 10 + 40*((tt%1100)/200), 0, 6.283); ctx.stroke(); ctx.restore(); } },
    mech(s, A, B, p, tt, col){ const ux = B.x-A.x, uy = B.y-A.y, d = Math.hypot(ux, uy) || 1, go = Math.min(1, p/.4), q = go*.8, x = A.x + ux*q, y = A.y + uy*q, fade = p > .92 ? (1-p)/.08 : 1;
      if (go < 1){ ctx.save(); ctx.globalAlpha = .35*fade; ctx.fillStyle = '#b79c6e'; for (let k = 1; k < 4; k++){ ctx.beginPath(); ctx.arc(x - ux/d*k*8, y + 6, 3 + k, 0, 6.283); ctx.fill(); } ctx.restore(); }
      strikeIco(x, y, 13, s.t, col, p > .55 ? Math.max(0, 1-(p-.55)*3)*fade : 1);
      if (p > .4){ const q2 = Math.min(1, (p-.4)/.2); for (let i = 0; i < 3; i++){ const px = x + (i-1)*13*q2 + ux/d*8*q2, py = y + (i-1)*5*q2 - Math.abs(Math.sin(tt/120 + i))*2; strikeIco(px, py, 9, 'inf', col, fade); if (p > .6 && Math.floor(tt/160 + i)%3 === 0) flash(px + ux/d*7, py, (tt%160)/160); }
        if (p > .6 && p < .92) burst(B.x + (rnd01(Math.floor(tt/240))-.5)*16, B.y, 9, (tt%240)/240, '#ffb347'); } },
    special(s, A, B, p, tt, col){ const n = Math.min(4, nSp(s)), ux = B.x-A.x, uy = B.y-A.y, d = Math.hypot(ux, uy) || 1, go = Math.min(1, p/.7), q = go*.88, rev = p >= .7, fade = p > .92 ? (1-p)/.08 : 1;
      if (s.t === 'mar' && p < .15){ ctx.save(); ctx.strokeStyle = '#9fd8ff'; ctx.globalAlpha = 1-p/.15; ctx.beginPath(); ctx.ellipse(A.x, A.y + 4, 6 + p*90, (6 + p*90)*.4, 0, 0, 6.283); ctx.stroke(); ctx.restore(); }
      for (let i = 0; i < n; i++){ const x = A.x + ux*q - uy/d*(i-(n-1)/2)*11, y = A.y + uy*q + ux/d*(i-(n-1)/2)*11, al = rev ? 1 : .2 + .14*Math.sin(tt/38 + i*2); strikeIco(x, y, 10, s.t, col, al*fade); }
      if (rev && p < .78) burst(B.x, B.y, 18, (p-.7)/.08, '#ffffff'); if (rev && p < .9 && Math.floor(tt/150)%2 === 0) flash(B.x - 6, B.y - 2, (tt%150)/150); },
    sniper(s, A, B, p, tt, col){ const fade = p > .9 ? (1-p)/.1 : 1; strikeIco(A.x, A.y, 11, s.t, col, fade);
      const r = 26*(1 - Math.min(1, p/.6)) + 6; ctx.save(); ctx.globalAlpha = .85*fade; ctx.strokeStyle = '#ff4b3e'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(B.x, B.y, r, 0, 6.283); ctx.moveTo(B.x - r - 5, B.y); ctx.lineTo(B.x + r + 5, B.y); ctx.moveTo(B.x, B.y - r - 5); ctx.lineTo(B.x, B.y + r + 5); ctx.stroke();
      if (p < .6){ ctx.globalAlpha = .25; ctx.setLineDash([2,5]); ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke(); ctx.setLineDash([]); }
      if (p > .6 && p < .75){ const k = (p-.6)/.15; ctx.globalAlpha = 1-k; ctx.strokeStyle = '#fff6c0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(lerpN(A.x, B.x, Math.min(1, k*3)), lerpN(A.y, B.y, Math.min(1, k*3))); ctx.stroke(); } ctx.restore(); if (p > .66 && p < .9) burst(B.x, B.y, 12, (p-.66)/.24, '#ff5a4a'); },
    aa(s, A, B, p, tt, col){ const fade = p > .9 ? (1-p)/.1 : 1; strikeIco(A.x, A.y, 13, s.t, col, fade);
      for (let i = 0; i < 6; i++){ const st = i*.1, pp = (p - st)/.35; if (pp < 0 || pp > 1.2) continue; const tx = B.x + (rnd01(i+2)-.5)*50, ty = B.y - 28 - rnd01(i+8)*26; if (pp <= 1){ ctx.save(); ctx.strokeStyle = '#ffe9a0'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(lerpN(A.x, tx, pp), lerpN(A.y, ty, pp)); ctx.stroke(); ctx.restore(); }
        else { ctx.save(); ctx.fillStyle = 'rgba(40,40,40,.6)'; ctx.globalAlpha = Math.max(0, 1.2 - pp)*3; ctx.beginPath(); ctx.arc(tx, ty, 6 + (pp-1)*30, 0, 6.283); ctx.fill(); ctx.restore(); burst(tx, ty, 8, Math.min(1, (pp-1)/.2), '#ffcc66'); } } },
    aura(s, A, B, p, tt, col){ const go = Math.min(1, p/.5), x = lerpN(A.x, B.x, go*.8), y = lerpN(A.y, B.y, go*.8), fade = p > .9 ? (1-p)/.1 : 1; strikeIco(x, y, 13, s.t, col, fade);
      ctx.save(); ctx.strokeStyle = '#ffd400'; ctx.lineWidth = 1.6; for (let k = 0; k < 2; k++){ const r = ((tt + k*600) % 1200)/1200; ctx.globalAlpha = (1-r)*.7*fade; ctx.beginPath(); ctx.arc(x, y, 10 + r*34, 0, 6.283); ctx.stroke(); }
      ctx.fillStyle = '#ffd400'; ctx.globalAlpha = .8*fade; for (let k = 0; k < 3; k++){ const r = ((tt/9 + k*18) % 40); ctx.beginPath(); ctx.moveTo(x - 4 + (k-1)*10, y - 12 - r); ctx.lineTo(x + (k-1)*10, y - 17 - r); ctx.lineTo(x + 4 + (k-1)*10, y - 12 - r); ctx.fill(); } ctx.restore(); }
  });
  STRK.missile = function(s, A, B, p, tt, col){
    const nuke = s.t === 'nuclear', fast = s.t === 'hiper', low = s.t === 'cruzeiro' || s.t === 'antinavio', hi = s.t === 'icbm' || s.t === 'balistico', d = Math.hypot(B.x-A.x, B.y-A.y);
    const h = low ? 10 : hi ? Math.max(130, d*.7) : Math.max(80, d*.45), flyEnd = nuke ? .72 : .66, stop = s.ic ? .6 : 1;
    const q = Math.min(stop, Math.min(1, p/flyEnd)), qq = fast ? Math.pow(q, .55) : q;
    if (p < flyEnd || (s.ic && q < stop)){
      const P = arcPt(A, B, qq, h), P0 = arcPt(A, B, Math.max(0, qq-.03), h), ang = Math.atan2(P.y-P0.y, P.x-P0.x);
      ctx.save(); for (let k = 1; k <= 10; k++){ const Q = arcPt(A, B, Math.max(0, qq - k*.018), h); ctx.globalAlpha = (1 - k/11)*.7; ctx.fillStyle = k < 4 ? (fast ? '#bfe0ff' : '#ffb347') : 'rgba(190,190,190,.8)'; ctx.beginPath(); ctx.arc(Q.x, Q.y, (nuke ? 3.5 : 2.4) - k*.12, 0, 6.283); ctx.fill(); }
      ctx.globalAlpha = 1; ctx.translate(P.x, P.y); ctx.rotate(ang); ctx.fillStyle = nuke ? '#ffe9a0' : '#ffffff'; ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(-5, -2.8); ctx.lineTo(-3, 0); ctx.lineTo(-5, 2.8); ctx.closePath(); ctx.fill();
      if (fast){ ctx.strokeStyle = 'rgba(180,220,255,.6)'; ctx.beginPath(); ctx.moveTo(-6, -7); ctx.lineTo(8, 0); ctx.lineTo(-6, 7); ctx.stroke(); } ctx.restore();
    }
    if (s.ic && p >= flyEnd*.6/.66*.9){ const P = arcPt(A, B, stop, h), r = Math.min(1, (p - flyEnd*.9)/.3); if (r > 0){ burst(P.x, P.y, 30, Math.min(.99, r), '#7fd0ff'); ctx.save(); ctx.globalAlpha = (1-r)*.8; ctx.strokeStyle = '#7fd0ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(P.x, P.y - 4, 12 + r*26, Math.PI, 0); ctx.stroke(); ctx.restore(); } }
    else if (p >= flyEnd){ const r = (p - flyEnd)/(1 - flyEnd);
      if (nuke){ ctx.save(); ctx.globalAlpha = Math.max(0, .95 - r*.9); ctx.fillStyle = '#fffbe0'; ctx.beginPath(); ctx.arc(B.x, B.y, 20 + r*150, 0, 6.283); ctx.fill(); ctx.globalAlpha = Math.max(0, .8 - r); ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(B.x, B.y, 30 + r*210, 0, 6.283); ctx.stroke(); ctx.restore(); burst(B.x, B.y - r*30, 60, Math.min(.99, r), '#ff5a2a'); }
      else burst(B.x, B.y, hi ? 40 : 30, Math.min(.99, r*1.2), s.t === 'scorcher' ? '#ffd24a' : '#ff6a3a'); }
  };

  /* ----- classes de navio: cada uma com a sua assinatura e o ícone da própria unidade ----- */
  Object.assign(STRK, {
    ship(s, A, B, p, tt, col){          // disparo cresce com a classe; encouraçado treme e solta fumaça
      const lv = SHIPLV[s.t] || 2, big = 11 + lv*.9, fade = p > .9 ? (1-p)/.1 : 1, shake = s.t === 'bsh' ? Math.sin(tt/25)*(p > .1 && p < .7 ? 1.4 : 0) : 0;
      ctx.save(); ctx.globalAlpha = .35*fade; ctx.strokeStyle = '#d8f0ff'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(A.x, A.y + 8, 10 + lv*2, 3.5, 0, 0, 6.283); ctx.stroke(); ctx.restore();
      strikeIco(A.x + shake, A.y + Math.sin(tt/300)*1.2, big, s.t, col, fade);
      for (let i = 0; i < lv; i++){ const st = .08 + i*(.5/lv), pp = (p - st)/.34; if (pp < 0 || pp > 1.5) continue; const T = {x:B.x + (rnd01(i+4)-.5)*(8 + lv*6), y:B.y + (rnd01(i+9)-.5)*(6 + lv*4)};
        if (pp < .12){ burst(A.x + (B.x-A.x)*.04, A.y + (B.y-A.y)*.04, 7 + lv*2, pp/.12, '#ffe08a'); if (lv >= 4){ ctx.save(); ctx.globalAlpha = (1-pp/.12)*.4; ctx.fillStyle = '#9aa'; ctx.beginPath(); ctx.arc(A.x + 6, A.y - 6, 6 + pp*60, 0, 6.283); ctx.fill(); ctx.restore(); } }
        if (pp <= 1){ const P = arcPt(A, T, pp, 10 + lv*2); ctx.save(); ctx.fillStyle = '#fff4c8'; ctx.beginPath(); ctx.arc(P.x, P.y, 1.8 + lv*.25, 0, 6.283); ctx.fill(); ctx.restore(); }
        else { const r = Math.min(1, (pp-1)/.5); burst(T.x, T.y, 12 + lv*4, r, '#ff8a3a'); ctx.save(); ctx.strokeStyle = '#9fd8ff'; ctx.globalAlpha = (1-r)*.8; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(T.x, T.y + 4, 6 + r*(18 + lv*3), (6 + r*(18 + lv*3))*.4, 0, 0, 6.283); ctx.stroke(); ctx.restore(); } } },
    sub(s, A, B, p, tt, col){           // quase invisível; só o rastro do torpedo e a explosão submersa
      const fade = p > .9 ? (1-p)/.1 : 1, n = s.t === 'ssn' ? 2 : 1;
      strikeIco(A.x, A.y, 11, s.t, col, (.14 + .06*Math.sin(tt/180))*fade);
      ctx.save(); ctx.strokeStyle = '#7fd0ff'; ctx.lineWidth = 1; ctx.globalAlpha = .25*fade*(1 - (tt%1400)/1400); ctx.beginPath(); ctx.arc(A.x, A.y, 6 + (tt%1400)/1400*34, 0, 6.283); ctx.stroke(); ctx.restore();
      for (let i = 0; i < n; i++){ const st = .16 + i*.14, q = Math.max(0, Math.min(1, (p - st)/(s.t === 'ssn' ? .42 : .5))); if (q <= 0) continue; const x = lerpN(A.x, B.x, q), y = lerpN(A.y, B.y, q);
        ctx.save(); ctx.strokeStyle = 'rgba(220,245,255,.7)'; ctx.setLineDash([3,4]); ctx.lineWidth = 1.4; ctx.globalAlpha = fade; ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]);
        if (q < 1){ ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 6.283); ctx.fill(); for (let k = 0; k < 3; k++){ ctx.globalAlpha = .5*fade; ctx.beginPath(); ctx.arc(x - (B.x-A.x)/(Math.hypot(B.x-A.x, B.y-A.y)||1)*k*6, y - (B.y-A.y)/(Math.hypot(B.x-A.x, B.y-A.y)||1)*k*6 - k*2, 1.6, 0, 6.283); ctx.fill(); } }
        ctx.restore();
        if (q >= 1){ const r = Math.min(1, (p - st - .5)/.3); if (r > 0 && r < 1){ ctx.save(); ctx.globalAlpha = 1-r; ctx.strokeStyle = '#d8f4ff'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.ellipse(B.x, B.y + 3, 8 + r*34, (8 + r*34)*.4, 0, 0, 6.283); ctx.stroke(); const g = ctx.createLinearGradient(B.x, B.y + 3, B.x, B.y - 44*Math.sin(r*Math.PI)); g.addColorStop(0, 'rgba(220,245,255,.85)'); g.addColorStop(1, 'rgba(220,245,255,0)'); ctx.fillStyle = g; ctx.fillRect(B.x - 6 - r*4, B.y - 44*Math.sin(r*Math.PI), 12 + r*8, 44*Math.sin(r*Math.PI) + 3); ctx.restore(); } } } },
    carrier(s, A, B, p, tt, col){       // só lança aviões; o porta-aviões não atira
      const fade = p > .93 ? (1-p)/.07 : 1; strikeIco(A.x, A.y, 16, s.t, col, fade);
      ctx.save(); ctx.fillStyle = '#ffd400'; ctx.globalAlpha = (Math.sin(tt/120) > 0 ? .9 : .15)*fade; ctx.beginPath(); ctx.arc(A.x + 9, A.y - 7, 1.8, 0, 6.283); ctx.fill(); ctx.restore();
      for (let i = 0; i < 3; i++){ const st = .06 + i*.16, pp = (p - st)/.6; if (pp < 0 || pp > 1) continue; const go = pp < .5 ? pp/.5 : 1 - (pp-.5)/.5, x = lerpN(A.x, B.x, go*.9), y = lerpN(A.y, B.y, go*.9) - 14*Math.sin(go*Math.PI*.9) - 4;
        ctx.save(); ctx.globalAlpha = .4*(1-Math.abs(pp-.5)*1.6); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (pp < .5 ? -1 : 1)*(A.x-B.x)/(Math.hypot(A.x-B.x, A.y-B.y)||1)*26, y + (pp < .5 ? -1 : 1)*(A.y-B.y)/(Math.hypot(A.x-B.x, A.y-B.y)||1)*26); ctx.stroke(); ctx.restore();
        strikeIco(x, y, 9, 'ftr', col, fade); if (pp > .45 && pp < .62) burst(B.x + (i-1)*10, B.y, 14, (pp-.45)/.17, '#ff7a3a'); } },
    landing(s, A, B, p, tt, col){       // desembarca na praia: lanchas, respingos e tropas correndo; sem explosões
      const fade = p > .92 ? (1-p)/.08 : 1, Sh = {x:lerpN(A.x, B.x, .72), y:lerpN(A.y, B.y, .72)}; strikeIco(A.x, A.y, 14, s.t, col, fade);
      for (let i = 0; i < 3; i++){ const st = .05 + i*.07, q = Math.max(0, Math.min(1, (p - st)/.42)); if (q <= 0) continue; const x = lerpN(A.x, Sh.x, q) + (i-1)*9, y = lerpN(A.y, Sh.y, q) + (i-1)*4 + Math.sin(tt/150 + i)*1.2;
        ctx.save(); ctx.strokeStyle = 'rgba(220,245,255,.6)'; ctx.globalAlpha = (1-q*.5)*fade; ctx.setLineDash([2,3]); ctx.beginPath(); ctx.moveTo(lerpN(A.x, Sh.x, Math.max(0, q-.2)) + (i-1)*9, lerpN(A.y, Sh.y, Math.max(0, q-.2)) + (i-1)*4); ctx.lineTo(x, y); ctx.stroke(); ctx.restore(); strikeIco(x, y, 9, 'trn', col, p > .62 ? Math.max(0, 1-(p-.62)*4)*fade : 1); }
      if (p > .46 && p < .62){ const r = (p-.46)/.16; ctx.save(); ctx.globalAlpha = 1-r; ctx.strokeStyle = '#9fd8ff'; ctx.beginPath(); ctx.ellipse(Sh.x, Sh.y + 3, 8 + r*30, (8 + r*30)*.4, 0, 0, 6.283); ctx.stroke(); ctx.restore(); }
      for (let i = 0; i < 6; i++){ const st = .5 + i*.03, q = (p - st)/.42; if (q < 0) continue; const e = Math.min(1, q), x = lerpN(Sh.x, B.x, e) + (i-2.5)*6, y = lerpN(Sh.y, B.y, e) + (i%2 ? 3 : -3) - Math.abs(Math.sin(tt/110 + i))*2; strikeIco(x, y, 8, 'inf', col, q > 1 ? Math.max(0, 1-(q-1)*3)*fade : fade); } },
    mine(s, A, B, p, tt, col){          // sem atacante visível: só a mina, o clarão e o gêiser
      const bob = Math.sin(tt/260)*2; if (p < .55){ strikeIco(B.x, B.y + 3 + bob, 11, 'min', col, .55); ctx.save(); ctx.fillStyle = '#ff3b30'; ctx.globalAlpha = Math.sin(tt/110) > 0 ? .95 : .15; ctx.beginPath(); ctx.arc(B.x + 5, B.y - 3 + bob, 1.8, 0, 6.283); ctx.fill(); ctx.restore(); }
      else { const r = Math.min(1, (p-.55)/.4); burst(B.x, B.y, 30, r, '#ffb347'); ctx.save(); ctx.globalAlpha = (1-r)*.9; ctx.strokeStyle = '#d8f4ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(B.x, B.y + 3, 6 + r*40, (6 + r*40)*.4, 0, 0, 6.283); ctx.stroke(); const g = ctx.createLinearGradient(B.x, B.y, B.x, B.y - 60*Math.sin(r*Math.PI)); g.addColorStop(0, 'rgba(235,250,255,.9)'); g.addColorStop(1, 'rgba(235,250,255,0)'); ctx.fillStyle = g; ctx.fillRect(B.x - 8, B.y - 60*Math.sin(r*Math.PI), 16, 60*Math.sin(r*Math.PI) + 3); ctx.restore(); } },
    sweep(s, A, B, p, tt, col){         // caça-minas varre em vez de atirar
      const fade = p > .92 ? (1-p)/.08 : 1, x = B.x + Math.sin(tt/520)*46, y = B.y + Math.sin(tt/320)*4;
      ctx.save(); ctx.strokeStyle = 'rgba(160,220,255,.55)'; ctx.setLineDash([4,4]); ctx.lineWidth = 1.4; ctx.globalAlpha = fade; ctx.beginPath(); ctx.arc(x, y, 18 + Math.sin(tt/200)*2, -.4, Math.PI + .4); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
      strikeIco(x, y, 12, s.t, col, fade);
      for (let i = 0; i < 4; i++){ const st = .22 + i*.16, r = (p - st)/.22; if (r > 0 && r < 1) burst(B.x - 60 + i*40, B.y + 6, 12, r, '#9fd8ff'); } }
  });
  function drawStrikes(sx, sy){
    const t = performance.now(), me = Game.curActor();
    for (const f of FX.list){ if (f.k !== 'strike') continue; const e = f.e, A = {x:sx(e.from || e.loc), y:sy(e.from || e.loc)}, B = {x:sx(e.loc), y:sy(e.loc)}; if (!e.from || e.from === e.loc){ A.x -= 80; A.y -= 50; } if (Math.max(A.x, B.x) < -80 || Math.min(A.x, B.x) > S.W + 80 || Math.max(A.y, B.y) < -80 || Math.min(A.y, B.y) > S.H + 80) continue;
      const Ao = G.actors[e.ao], col = Ao ? Ao.color : '#ffffff', tt0 = t - f.t0;
      f.sl.forEach(s => { const tt = tt0 - s.delay; if (tt < 0 || tt > s.dur) return; if (!s.lt){ const ty = e.ty || {}, lk = Object.keys(ty).filter(k => UNITS[k] && UNITS[k].dom === 'L'); s.lt = lk.length ? lk.sort((p,q) => ty[q]-ty[p])[0] : 'par'; } if (!s.nl){ const ty = e.ty || {}; s.nl = Object.keys(ty).filter(k => UNITS[k] && UNITS[k].dom === 'L').reduce((q,k) => q + ty[k], 0) / 2 || 6; } ctx.save(); try { STRK[s.k](s, A, B, tt/s.dur, tt, col); } catch(err){} ctx.restore(); }); }
  }
  /* mira do observador avançado: marca a província onde há um olheiro */
  function drawReticles(sx, sy){
    const me = Game.curActor(); if (!me || S.k < 2.5){ S.retAnim = false; return; } const t = performance.now(); let any = false;
    for (const pid of me.prov){ const P = G.prov[pid]; if (!P.g.some(g => g.o === me.id && g.t === 'fo' && g.n > 0)) continue; const x = sx(pid), y = sy(pid); if (x < -30 || x > S.W + 30 || y < -30 || y > S.H + 30) continue; any = true;
      ctx.save(); ctx.translate(x + 15, y - 17); ctx.rotate(t/2600); ctx.strokeStyle = '#ff6b5e'; ctx.lineWidth = 1.4; ctx.globalAlpha = .75 + .25*Math.sin(t/260); ctx.beginPath(); ctx.arc(0, 0, 8, 0, 6.283); ctx.moveTo(-12, 0); ctx.lineTo(-5, 0); ctx.moveTo(5, 0); ctx.lineTo(12, 0); ctx.moveTo(0, -12); ctx.lineTo(0, -5); ctx.moveTo(0, 5); ctx.lineTo(0, 12); ctx.stroke(); ctx.restore(); strikeIco(x + 15, y - 17, 9, 'fo', me.color, 1); }
    S.retAnim = any;
  }
  /* ---------- animações (v4.4): tween, zoom suave, deslizar de tropas, flashes, formigas ---------- */
  const FX = {list:[], tw:[], last:0};
  const eoc = t => 1 - Math.pow(1-t, 3);
  function tween(ms, fn, done){ FX.tw.push({t0:performance.now(), ms, fn, done}); redraw(); }
  function stepAnim(){
    const t = performance.now(); let need = false;
    if (FX.tw.length){ FX.tw = FX.tw.filter(w => { const p = Math.min(1, (t-w.t0)/w.ms); try { w.fn(eoc(p), p); } catch(e){} if (p >= 1){ if (w.done) w.done(); return false; } return true; }); need = true; }
    if (FX.list.length){ FX.list = FX.list.filter(f => t - f.t0 < f.ms); need = true; }
    if (SCN.cur){ if (t - SCN.cur.t0 >= SC_MS){ SCN.cur = null; if (SCN.q.length) nextScene(); else endCine(); } need = true; }
    if (S.vt){ const v = S.vt; S.k += (v.k-S.k)*.22; S.tx += (v.tx-S.tx)*.22; S.ty += (v.ty-S.ty)*.22;
      if (Math.abs(v.k-S.k) < .002*S.k && Math.abs(v.tx-S.tx) < .4 && Math.abs(v.ty-S.ty) < .4){ S.k = v.k; S.tx = v.tx; S.ty = v.ty; S.vt = null; } need = true; }
    if ((S.move || S.mis || S.ordAnim || S.frontAnim || S.retAnim) && t - FX.last > 45) need = true;
    return need;
  }
  function frame(){ if (G){ const a = stepAnim(); if (dirty || a){ dirty = false; FX.last = performance.now(); draw(); } } requestAnimationFrame(frame); }
  function viewTo(k, tx, ty){ const o = {k, tx, ty}; clampTo(o); S.vt = o; redraw(); }
  const visibleLoc = id => { const x = LX(id)*S.k+S.tx, y = LY(id)*S.k+S.ty; return x > -50 && x < S.W+50 && y > -30 && y < S.H+30; };
  let lastSnap = null, lastSnapG = null, seenB = 0, lastBld = null;
  function takeSnap(){ const sn = {}; for (const id of Game.allLocs()){ const L = Game.LOC(id); for (const g of L.g){ const k = g.o+'|'+g.t; const m = sn[k] || (sn[k] = {}); m[id] = (m[id]||0) + g.n; } } return sn; }
  function detectFX(){
    if (!G) return; const me0 = Game.curActor(), t0 = performance.now();
    if (G !== lastSnapG){ lastSnapG = G; lastSnap = takeSnap(); seenB = G.bseq || 0; lastBld = null; FX.list = []; return; }
    const ns = takeSnap(), moves = {};
    if (S.k >= 3.2 || S.mode === 'tropas'){
      for (const key in ns){ const a = ns[key], b = lastSnap[key]; if (!b) continue;
        const gain = [], lose = [];
        for (const id in a){ const d = a[id] - (b[id]||0); if (d > 0) gain.push([id,d]); }
        for (const id in b){ const d = (a[id]||0) - b[id]; if (d < 0) lose.push([id,-d]); }
        if (!gain.length || !lose.length) continue;
        const [o,t] = key.split('|');
        for (const gn of gain){ while (gn[1] > 0){ let best = null, bd = 1e9; for (const ls of lose){ if (ls[1] <= 0) continue; const d = Math.hypot(LX(gn[0])-LX(ls[0]), LY(gn[0])-LY(ls[0])); if (d < bd){ bd = d; best = ls; } }
          if (!best) break; const take = Math.min(gn[1], best[1]); gn[1] -= take; best[1] -= take; const mk = o+'|'+best[0]+'|'+gn[0]; if (!moves[mk] || moves[mk].n < take) moves[mk] = {o, t, from:best[0], to:gn[0], n:take}; } }
      }
      Object.values(moves).filter(m => visibleLoc(m.from) || visibleLoc(m.to)).slice(0, 50).forEach(m => FX.list.push(Object.assign({k:'slide', t0, ms:750}, m)));
    }
    lastSnap = ns;
    const pend = {}, strikeOk = e => !SCN.off && !S.auto && ((me0 && (e.ao === me0.id || e.do === me0.id)) || visibleLoc(e.loc)) && FX.list.filter(f => f.k === 'strike').length < 8;
    const pushStrike = (ee) => { const st = buildStrike(ee); if (st){ st.e = ee; st.sl = st.list; st.t0 = t0; FX.list.push(st); } };
    (G.bq || []).forEach(e => { if (e.id <= seenB) return;
      if (e.k === 's'){ (pend[e.loc] = pend[e.loc] || []).push(e); return; }
      let sceneOn = false;
      if (e.sc && (e.k === 'b' || e.k === 'a' || e.k === 'm') && sceneWanted(e, me0)){ e.sev = pend[e.loc] || []; delete pend[e.loc]; sceneOn = enqueueScene(e); if (!sceneOn && e.sev.length){ e.sev.forEach(se => { if (strikeOk(se)) pushStrike(se); }); } }
      if (!sceneOn && e.k === 'b' && e.am && e.md !== 'air' && e.md !== 'para' && strikeOk(e)){ const ty = Object.assign({}, e.am); if (Object.keys(ty).length) pushStrike(Object.assign({}, e, {ty})); }
      if (sceneOn) return;
      if (FX.list.length < 140) FX.list.push({k:'flash', t0, ms:1500, loc:e.loc, a:e.a, d:e.d, kind:e.k, cap:e.cap}); });
    for (const loc in pend) pend[loc].forEach(se => { if (strikeOk(se)) pushStrike(se); });
    seenB = G.bseq || seenB;
    if (me0){ const cur = {}; me0.prov.forEach(p => cur[p] = G.prov[p].b.length);
      if (lastBld && lastBld.id === me0.id){ for (const p in cur) if (lastBld.m[p] !== undefined && cur[p] > lastBld.m[p]) FX.list.push({k:'pulse', t0, ms:1500, loc:p}); }
      lastBld = {id:me0.id, m:cur}; }
    if (FX.list.length) redraw();
  }
  function drawFX(sx, sy, drawSym, me){
    const t = performance.now(), d = S.d;
    for (const f of FX.list){ const p = Math.max(0, Math.min(1, (t-f.t0)/f.ms)), e = eoc(p);
      if (f.k === 'slide'){
        const A = G.actors[f.o]; if (!A) continue; const x1 = sx(f.from), y1 = sy(f.from), x2 = sx(f.to), y2 = sy(f.to), x = x1+(x2-x1)*e, y = y1+(y2-y1)*e;
        ctx.save(); ctx.globalAlpha = .5*(1-p); ctx.strokeStyle = A.color; ctx.lineWidth = 3; ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x,y); ctx.stroke(); ctx.restore();
        const mine = !!me && f.o===me.id, hostile = !!me && Game.atWar(me.id, f.o), friendly = !!me && !hostile && !mine && Game.isFriendly(me.id, f.o);
        ctx.save(); ctx.globalAlpha = Math.min(1, 1.5*(1-p)+.3); drawSym(x, y-4, f.t, A.color, mine, hostile, friendly); ctx.restore();
      } else if (f.k === 'flash'){
        const x = sx(f.loc), y = sy(f.loc); if (x < -70 || x > S.W+70 || y < -50 || y > S.H+50) continue;
        ctx.save(); ctx.setTransform(d*S.k,0,0,d*S.k,d*S.tx,d*S.ty); const pth = LPATH(f.loc);
        if (pth){ ctx.globalAlpha = .6*(1-p)*(Math.sin(p*Math.PI*5) > 0 ? 1 : .5); ctx.fillStyle = p < .22 ? '#ffffff' : '#ff3b30'; ctx.fill(pth); } ctx.restore();
        ctx.save(); ctx.globalAlpha = 1-p; ctx.strokeStyle = f.cap ? '#ffd400' : '#ff5a4a'; ctx.lineWidth = 3*(1-p)+1; ctx.beginPath(); ctx.arc(x, y, 8+46*e, 0, 6.283); ctx.stroke(); ctx.restore();
        ctx.save(); ctx.globalAlpha = p < .65 ? 1 : (1-p)/.35; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.85)';
        const up = 16 + 34*e, ic = f.kind === 'm' ? '🚀' : f.kind === 'a' ? '💥' : '⚔️';
        ctx.font = '700 15px "Segoe UI"'; const tx1 = ic + (f.d ? ' −'+f.d : ''); ctx.strokeText(tx1, x, y-up); ctx.fillStyle = '#ff6b5e'; ctx.fillText(tx1, x, y-up);
        if (f.a){ ctx.font = '700 12px "Segoe UI"'; const t2 = '−'+f.a+' 🪖'; ctx.strokeText(t2, x, y-up+16); ctx.fillStyle = '#ffb347'; ctx.fillText(t2, x, y-up+16); }
        if (f.cap){ ctx.font = '700 12px "Segoe UI"'; ctx.strokeText('🚩 capturada', x, y-up+32); ctx.fillStyle = '#ffd400'; ctx.fillText('🚩 capturada', x, y-up+32); } ctx.restore();
      } else if (f.k === 'pulse'){
        const x = sx(f.loc), y = sy(f.loc); if (x < -70 || x > S.W+70 || y < -50 || y > S.H+50) continue;
        ctx.save(); ctx.setTransform(d*S.k,0,0,d*S.k,d*S.tx,d*S.ty); const pth = LPATH(f.loc);
        if (pth){ ctx.globalAlpha = .55*(1-p)*Math.abs(Math.sin(p*Math.PI*3)); ctx.fillStyle = '#3df07a'; ctx.fill(pth); ctx.globalAlpha = (1-p); ctx.strokeStyle = '#3df07a'; ctx.lineWidth = 3/S.k; ctx.stroke(pth); } ctx.restore();
        ctx.save(); ctx.globalAlpha = p < .6 ? 1 : (1-p)/.4; ctx.textAlign = 'center'; ctx.font = '700 14px "Segoe UI"'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.85)'; const up = 14 + 28*e;
        ctx.strokeText('🏗️ pronto!', x, y-up); ctx.fillStyle = '#7dff9f'; ctx.fillText('🏗️ pronto!', x, y-up); ctx.restore();
      }
    }
  }
  /* contadores animados: elementos com data-cnt (chave), data-v (valor), data-f (fmt|int|pct) e data-pre */
  const cntPrev = {}, CNT_F = {fmt: v => fmt(v), int: v => String(Math.round(v)), pct: v => (v*100).toFixed(1)+'%'};
  function animCounters(root){
    root.querySelectorAll('[data-cnt]').forEach(el => {
      const key = el.dataset.cnt, v = +el.dataset.v, f = CNT_F[el.dataset.f || 'fmt'], pre = el.dataset.pre || '', prev = cntPrev[key]; cntPrev[key] = v;
      if (prev === undefined || !isFinite(prev) || !isFinite(v) || Math.abs(v-prev) <= Math.max(Math.abs(prev),1)*.0005) return;
      if (Math.abs(v-prev) > Math.max(Math.abs(prev),1)*.03){ el.classList.add(v > prev ? 'cup' : 'cdn'); setTimeout(() => el.classList.remove('cup','cdn'), 800); }
      tween(450, p => { if (el.isConnected) el.textContent = pre + f(prev + (v-prev)*p); });
    });
  }
  const unitTotal = L => L.g.reduce((s,g)=>s+g.n, 0);
  let _terPats = null;
  function terPats(){
    if (_terPats) return _terPats; const mk = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); f(x); return ctx.createPattern(c, 'repeat'); };
    _terPats = {
      mont: mk(10, 10, x => { x.strokeStyle = 'rgba(40,28,20,.85)'; x.lineWidth = 1.4; x.beginPath(); x.moveTo(0,10); x.lineTo(10,0); x.moveTo(-2,2); x.lineTo(2,-2); x.moveTo(8,12); x.lineTo(12,8); x.stroke(); }),
      flor: mk(9, 9, x => { x.fillStyle = 'rgba(10,50,20,.85)'; x.beginPath(); x.arc(2.5,2.5,1.5,0,6.3); x.arc(7,7,1.5,0,6.3); x.fill(); }),
      dese: mk(7, 7, x => { x.fillStyle = 'rgba(120,80,20,.8)'; x.fillRect(1,1,1,1); x.fillRect(4,5,1,1); }),
      urb:  mk(8, 8, x => { x.strokeStyle = 'rgba(30,35,45,.8)'; x.lineWidth = 1; x.strokeRect(.5,.5,7,7); }),
      art:  mk(8, 8, x => { x.fillStyle = 'rgba(255,255,255,.9)'; x.fillRect(1,1,1.4,1.4); x.fillRect(5,5,1.4,1.4); })
    }; return _terPats;
  }
  function draw(){
    const d = S.d, k = S.k, W = canvas.width, H = canvas.height;
    ctx.setTransform(1,0,0,1,0,0);
    ctx.fillStyle = '#06202f'; ctx.fillRect(0,0,W,H);
    const me = Game.curActor();
    ctx.setTransform(d*k,0,0,d*k,d*S.tx,d*S.ty);
    if (k > 2.2 && segPath){ ctx.strokeStyle = 'rgba(120,180,230,.17)'; ctx.lineWidth = .6/k; ctx.stroke(segPath); }
    if (S.sel && S.sel[0]==='@'){ ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fill(zpaths[S.sel]); }
    const col = {};
    ctx.lineJoin = 'round';
    for (const p of PROVS){
      const P = G.prov[p.id], o = P.o;
      let c;
      if (S.mode==='construcoes'){ if (me && o===me.id){ const n = P.b.length + (P.cq?1:0); c = lerpCol(Math.min(1,n/Game.slotsOf(p.id)), [60,70,95],[110,210,120]); } else c = '#27323f'; }
      else if (S.mode==='recursos') c = RESCOL[P.res] || '#333';
      else if (S.mode==='terreno') c = TERCOL[P.ter] || '#333';
      else { if (!(o in col)) col[o] = ownerColor(o, me); c = col[o]; }
      ctx.fillStyle = c; ctx.fill(ppaths[p.id]);
    }
    if ((S.mode==='terreno' && k >= 1.1) || (S.mode==='politico' && k >= 1.5)){ const pts = terPats(); for (const p of PROVS){ const pt = pts[G.prov[p.id].ter]; if (!pt) continue; pt.setTransform(new DOMMatrix().scale(1/(d*k))); ctx.globalAlpha = S.mode==='terreno' ? .55 : .2; ctx.fillStyle = pt; ctx.fill(ppaths[p.id]); } ctx.globalAlpha = 1; }
    { const wN = Math.cos(2*Math.PI*((G.month + .5)/12)); if (S.mode==='politico' || S.mode==='terreno'){ ctx.fillStyle = '#fff';
        for (const p of PROVS){ const t = G.prov[p.id].ter; const a0 = t==='art' ? .28 : (t==='mont' || t==='flor') && wN > .2 ? .2*wN : 0; if (a0 > 0){ ctx.globalAlpha = a0; ctx.fill(ppaths[p.id]); } }
        ctx.globalAlpha = 1; } }
    if (S.mode==='politico') for (const p of PROVS){ const A = G.actors[G.prov[p.id].o]; if (A && A.vassalOf && G.actors[A.vassalOf]){ ctx.globalAlpha=.5; ctx.fillStyle=A.color; ctx.fill(ppaths[p.id]); ctx.globalAlpha=1; } }
    ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = .5/k;
    if (k > 2.2) for (const p of PROVS) ctx.stroke(ppaths[p.id]);
    ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = .8/k;
    for (const id of corder) ctx.stroke(cpaths[id]);
    if (k >= 1.2){ ctx.lineWidth = 1/k; ctx.strokeStyle = '#2a2000'; ctx.fillStyle = '#ffd34d';
      for (const id in G.actors){ const A = G.actors[id]; if (!A || A.out || !A.capP) continue; const cx = LX(A.capP), cy = LY(A.capP); if (cx === undefined || cy === undefined) continue;
        const r = Math.min(7, 5.5)/k; ctx.beginPath(); for (let i = 0; i < 10; i++){ const rr = i % 2 ? r*.45 : r, an = -Math.PI/2 + i*Math.PI/5; ctx.lineTo(cx + Math.cos(an)*rr, cy + Math.sin(an)*rr); } ctx.closePath(); ctx.fill(); ctx.stroke(); } }
    if (S.sel && G.prov[S.sel]){
      const so = G.prov[S.sel].o;
      ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 1.4/k;
      for (const p of PROVS) if (G.prov[p.id].o===so) ctx.stroke(ppaths[p.id]);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3/k; ctx.stroke(ppaths[S.sel]);
    }
    if (me){
      ctx.strokeStyle = '#e0b44a'; ctx.lineWidth = 1.6/k;
      for (const p of PROVS) if (G.prov[p.id].o===me.id) ctx.stroke(ppaths[p.id]);
      ctx.strokeStyle = '#ff4b3e'; ctx.lineWidth = 1.6/k; ctx.setLineDash([5/k,3/k]);
      for (const p of PROVS){ const o = G.prov[p.id].o; if (o!==me.id && Game.atWar(me.id,o)) ctx.stroke(ppaths[p.id]); }
      ctx.setLineDash([]);
    }
    // território contestado: listras com as cores dos dois lados (trocou de mãos há pouco ou combate recente)
    if (k >= 1.4){ for (const p of PROVS){ const P = G.prov[p.id]; let other = null;
        if (P.prev && P.prev !== P.o && G.turn - (P.since||0) <= 2) other = P.prev; else if (P.pr && P.pr.v > .05 && P.pr.o !== P.o) other = P.pr.o;
        if (!other || !G.actors[other] || !G.actors[P.o]) continue; const pat = stripePat(G.actors[P.o].color, G.actors[other].color); pat.setTransform(new DOMMatrix().scale(1/(d*k)));
        ctx.globalAlpha = .45; ctx.fillStyle = pat; ctx.fill(ppaths[p.id]); ctx.globalAlpha = 1; } }
    // linha de frente: pressão contínua dos atacantes dentro da província (pontos avançando)
    { let any = false; const tnow = performance.now();
      for (const p of PROVS){ const pr = G.prov[p.id].pr; if (!pr || pr.v < .05) continue; const A = G.actors[pr.o]; if (!A) continue; any = true;
        const x0 = LX(pr.from), y0 = LY(pr.from), tx = LX(p.id), ty = LY(p.id), R = Math.hypot(tx-x0, ty-y0)*(.35+.85*pr.v) || 1;
        ctx.save(); ctx.clip(ppaths[p.id]); ctx.globalAlpha = .4; ctx.fillStyle = A.color; ctx.beginPath(); ctx.arc(x0, y0, R, 0, 6.283); ctx.fill();
        ctx.globalAlpha = .95; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2/k; ctx.setLineDash([3/k, 4/k]); ctx.lineDashOffset = -(tnow/60)/k; ctx.beginPath(); ctx.arc(x0, y0, R, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
        const ang = Math.atan2(ty-y0, tx-x0);
        for (let i = 0; i < 9; i++){ const a2 = ang + (i-4)*.17, ph = ((tnow/900) + i*.37) % 1, rr = R - (1-ph)*R*.2; ctx.globalAlpha = 1 - ph*.6; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x0+Math.cos(a2)*rr, y0+Math.sin(a2)*rr, 1.7/k, 0, 6.283); ctx.fill(); }
        ctx.restore(); }
      S.frontAnim = any; }
    const tg = S.move ? S.move.tg : S.mis ? S.mis.tg : null;
    if (tg){
      for (const id in tg){ const kind = tg[id]; const c = kind==='attack' ? '#ff3b30' : '#35e07a';
        const pth = LPATH(id); if (!pth) continue;
        ctx.globalAlpha = .38; ctx.fillStyle = c; ctx.fill(pth); ctx.globalAlpha = 1;
        if (id[0]!=='@'){ ctx.strokeStyle = c; ctx.lineWidth = 2.2/k; ctx.setLineDash([7/k,5/k]); ctx.lineDashOffset = -(performance.now()/45)/k; ctx.stroke(pth); ctx.setLineDash([]); ctx.lineDashOffset = 0; } }
      const from = S.move ? S.move.from : S.mis.from;
      ctx.strokeStyle = '#ffd400'; ctx.lineWidth = 3.2/k; if (from[0]==='@'){ ctx.globalAlpha=.5; ctx.fillStyle='#ffd400'; ctx.fill(zpaths[from]); ctx.globalAlpha=1; } else ctx.stroke(ppaths[from]);
    }
    // ---- espaço de tela ----
    ctx.setTransform(d,0,0,d,0,0);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const sx = id => LX(id)*k+S.tx, sy = id => LY(id)*k+S.ty;
    const warOwners = new Set(); G.wars.forEach(w => { w.att.concat(w.def).forEach(x => warOwners.add(x)); });
    for (const id of corder){
      const c = CM[id]; const x = c.px*k + S.tx, y = c.py*k + S.ty;
      if (x<-60||x>S.W+60||y<-30||y>S.H+30) continue;
      const sa = c.area*k*k*.6, o = G.prov[BYC[id][0]].o;
      if (G.actors[o].out) continue;
      if (sa < 40){ ctx.fillStyle = col[o]||ownerColor(o,me); ctx.strokeStyle='#000'; ctx.lineWidth=1; ctx.beginPath(); ctx.arc(x,y,3.2,0,6.283); ctx.fill(); ctx.stroke(); }
      if (k < 9 && (sa > 1100 || (sa>380 && k>5))){
        const fs = Math.min(15, 8.5+Math.sqrt(sa)/40);
        ctx.font = `500 ${fs}px "Segoe UI"`; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.65)'; ctx.strokeText(c.name, x, y); ctx.fillStyle = '#fff'; ctx.fillText(c.name, x, y);
        if (sa > 2500){ const im = fimg(id); if (im && im.complete && im.naturalWidth){ const tw = ctx.measureText(c.name).width, fw = Math.min(22, 10+fs*.6), fh = fw*.75; ctx.drawImage(im, x - tw/2 - fw - 4, y - fh/2, fw, fh); } }
      }
    }
    if (k > 9){
      ctx.font = '600 11px "Segoe UI"';
      for (const p of PROVS){ const x = sx(p.id), y = sy(p.id); if (x<-50||x>S.W+50||y<-20||y>S.H+20) continue;
        const nm = p.n.includes(' · ') ? p.n.split(' · ')[1] : p.n; ctx.lineWidth=3; ctx.strokeStyle='rgba(0,0,0,.6)'; ctx.strokeText(nm,x,y-10); ctx.fillStyle='#fff'; ctx.fillText(nm,x,y-10); }
    }
    // estreitos estratégicos
    if (k >= 1.8) Game.STR.forEach(S2 => { const st = G.str && G.str[S2.id]; const x = sx(S2.zone), y = sy(S2.zone); if (x<-40||x>S.W+40||y<-20||y>S.H+20) return;
      ctx.font = '700 10px "Segoe UI"'; const blocked = st && st.blocked; ctx.fillStyle = blocked ? '#ff6b5e' : '#7fd0ff'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.75)';
      const t = S2.n.replace('Estreito de ','').replace('Estreitos ','').replace('Canal de ','').replace('Canal do ','');
      const tw = ctx.measureText(t).width; ctx.strokeText(t, x+8, y+22); ctx.fillText(t, x+8, y+22);
      if (!drawGI(x + 8 - tw/2 - 9, y+22, 13, 'b', 'baseNaval', blocked ? '#ff6b5e' : '#7fd0ff')){} if (blocked){ ctx.font='11px "Segoe UI"'; ctx.fillText('🚧', x + 8 + tw/2 + 9, y+22); } });
    // ordens de marcha
    if (me){ ctx.strokeStyle = '#4aa3ff'; ctx.fillStyle = '#4aa3ff'; ctx.lineWidth = 2; ctx.setLineDash([6,4]); ctx.lineDashOffset = -(performance.now()/40)%10; const oa = MIL.orderArrows(me.id); S.ordAnim = oa.length > 0;
      oa.forEach(([a,b]) => { const x1=sx(a), y1=sy(a), x2=sx(b), y2=sy(b); ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
        const an = Math.atan2(y2-y1,x2-x1); ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(x2,y2); ctx.lineTo(x2-9*Math.cos(an-.4), y2-9*Math.sin(an-.4)); ctx.lineTo(x2-9*Math.cos(an+.4), y2-9*Math.sin(an+.4)); ctx.fill(); ctx.setLineDash([6,4]); ctx.lineDashOffset = -(performance.now()/40)%10; });
      ctx.setLineDash([]); ctx.lineDashOffset = 0; }
    if (S.move && S.move.tg){
      const fx0 = sx(S.move.from), fy0 = sy(S.move.from); ctx.lineWidth = 2; ctx.setLineDash([7,5]); ctx.lineDashOffset = -(performance.now()/40)%12; ctx.globalAlpha = .85;
      for (const id in S.move.tg){ const x2 = sx(id), y2 = sy(id); if (Math.abs(x2-fx0) > 900 || Math.abs(y2-fy0) > 700) continue; const atk = S.move.tg[id]==='attack'; ctx.strokeStyle = ctx.fillStyle = atk ? '#ff6b5e' : '#7dff9f';
        ctx.beginPath(); ctx.moveTo(fx0,fy0); ctx.lineTo(x2,y2); ctx.stroke(); const an = Math.atan2(y2-fy0,x2-fx0); ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(x2,y2); ctx.lineTo(x2-8*Math.cos(an-.4), y2-8*Math.sin(an-.4)); ctx.lineTo(x2-8*Math.cos(an+.4), y2-8*Math.sin(an+.4)); ctx.fill(); ctx.setLineDash([7,5]); ctx.lineDashOffset = -(performance.now()/40)%12; }
      ctx.setLineDash([]); ctx.lineDashOffset = 0; ctx.globalAlpha = 1; }
    // marcadores de tropas (províncias e zonas)
    const showU = k >= 3.2 || S.mode==='tropas';
    ctx.font = '700 10.5px "Segoe UI"';
    const badge = (id, L, yOff) => {
      if (SCN.cur && id === SCN.cur.e.loc) L = sceneL(SCN.cur, Math.min(1, (performance.now()-SCN.cur.t0)/SC_MS));
      const x = sx(id), y0 = sy(id) + (yOff||0); if (x<-30||x>S.W+30||y0<-20||y0>S.H+20) return;
      const byO = {}; L.g.forEach(g => { (byO[g.o] = byO[g.o] || {n:0, best:null, bv:0}); const o = byO[g.o]; o.n += g.n; const v = g.n*UNITS[g.t].pts; if (v > o.bv){ o.bv = v; o.best = g.t; } });
      let i = 0;
      for (const o in byO){ if (i>1) break; const A = G.actors[o]; if (!A) continue; if (me && o!==me.id && Game.intel(me.id, o) < 1) continue;
        const st = byO[o], n = st.n, txt = n>=1000 ? (n/1000).toFixed(1)+'k' : ''+n;
        const cy = y0 + i*26 - 4; const mine = me && o===me.id; const hostile = me && Game.atWar(me.id,o);
        const friendly = me && !hostile && !mine && Game.isFriendly(me.id, o);
        drawSym(x, cy, st.best, A.color, mine, hostile, friendly);
        ctx.font = '700 10px "Segoe UI"'; ctx.fillStyle = '#fff'; ctx.lineWidth = 2.5; ctx.strokeStyle='rgba(0,0,0,.8)'; ctx.strokeText(txt, x, cy+15); ctx.fillText(txt, x, cy+15);
        i++; }
    };
    const SYM = {mil:'inf',inf:'inf',mar:'inf',spc:'inf',kos:'cav',gur:'inf',leg:'inf',jun:'inf',spz:'inf',seal:'inf',irgc:'inf',mec:'mec',tnk:'arm',htk:'arm',genb:'arm',art:'art',mlrs:'art',aa:'aa',adm:'aa',tel:'msl',gen:'hq',
      amc:'air',drn:'air',kam:'air',heli:'heli',ftr:'air',bmb:'air',stl:'air',awc:'air',atr:'air',cor:'nav',des:'nav',cru:'nav',bsh:'nav',car:'nav',trn:'nav',genn:'nav',sub:'sub',ssbn:'sub',min:'mine'};
    function drawSym(x, y, t, color, mine, hostile, friendly){
      const w = 27, h = 21; ctx.lineJoin = 'round';
      const path = () => { ctx.beginPath();
        if (hostile){ ctx.moveTo(x, y-h/2-4); ctx.lineTo(x+w/2+4, y); ctx.lineTo(x, y+h/2+4); ctx.lineTo(x-w/2-4, y); ctx.closePath(); }
        else if (friendly) ctx.roundRect(x-w/2, y-h/2, w, h, 8); else ctx.roundRect(x-w/2, y-h/2, w, h, 3); };
      path(); ctx.fillStyle = '#0d151f'; ctx.fill();
      ctx.lineWidth = 3.2; ctx.strokeStyle = color; ctx.stroke();
      if (mine || hostile){ path(); ctx.lineWidth = 1.2; ctx.strokeStyle = mine ? '#ffd400' : '#ff3b30'; ctx.stroke(); }
      if (!t || !drawGI(x, y, 16, 'u', t, unitCol(t))){ ctx.fillStyle = '#fff'; ctx.font = '700 11px "Segoe UI"'; ctx.fillText('▲', x, y+1); }
    }
    if (showU){
      if (k < 7){ // um marcador por nação (total), no zoom médio
        const agg = {};
        for (const p of PROVS){ G.prov[p.id].g.forEach(g => { const o = agg[g.o] = agg[g.o] || {}; o[g.t] = (o[g.t]||0) + g.n; }); }
        for (const o in agg){ const A = G.actors[o]; if (!A || A.out) continue; if (me && o!==me.id && Game.intel(me.id, o) < 1) continue; badge(A.capP, {g:Object.keys(agg[o]).map(t => ({o, t, n:agg[o][t]}))}, 22); }
      } else for (const p of PROVS){ const P = G.prov[p.id]; if (P.g.length) badge(p.id, P); }
    }
    if (k >= 1.6 || S.mode==='tropas') for (const z in G.sea){ const L = G.sea[z]; if (L.g.length) badge(z, L); }
    if (S.mode==='construcoes' && me && k>=4){
      ctx.font='12px "Segoe UI"';
      for (const pid of me.prov){ const P=G.prov[pid]; if(!P.b.length && !P.cq) continue; const x=sx(pid), y=sy(pid); if (x<-30||x>S.W+30||y<-20||y>S.H+20) continue;
        const lst = P.b.slice().sort((x,y) => (BUILDINGS[y].cat==='civ') - (BUILDINGS[x].cat==='civ')).slice(0,5); const w0 = lst.length*15 + (P.cq?15:0); let px = x - w0/2 + 7.5;
        lst.forEach(t => { drawGI(px, y+14, 14, 'b', t, GI_COL.build[BUILDINGS[t].cat]); px += 15; });
        if (P.cq){ drawGI(px, y+14, 14, 'b', P.cq.t, '#ffffff'); ctx.font='10px "Segoe UI"'; ctx.fillText('🚧', px+9, y+10); } }
    }
    if (S.mode!=='construcoes' && me && k>=3){ // construções civis sempre visíveis no zoom alto (só as suas)
      for (const pid of me.prov){ const P=G.prov[pid]; const lst = P.b.filter(t => BUILDINGS[t].cat==='civ'); if (!lst.length) continue; const x=sx(pid), y=sy(pid); if (x<-30||x>S.W+30||y<-20||y>S.H+20) continue;
        const w0 = Math.min(lst.length,4)*13; let px = x - w0/2 + 6.5; ctx.fillStyle='rgba(0,0,0,.45)'; ctx.beginPath(); ctx.roundRect(x-w0/2-2, y+7, w0+4, 15, 5); ctx.fill();
        lst.slice(0,4).forEach(t => { drawGI(px, y+14.5, 12, 'b', t, GI_COL.build.civ); px += 13; }); }
    }
    if (S.mode==='recursos' && k>=3.5){
      ctx.font='13px "Segoe UI"';
      for (const p of PROVS){ const P = G.prov[p.id]; if (P.res==='none') continue; const x=sx(p.id), y=sy(p.id); if (x<-30||x>S.W+30||y<-20||y>S.H+20) continue;
        const key = P.res==='agr' ? 'alimentos' : P.res; const R0 = RESOURCES[key]; if (!R0) continue;
        ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.beginPath(); ctx.arc(x, y, 10, 0, 6.283); ctx.fill();
        drawGI(x, y, 15, 'r', key, R0.raw ? GI_COL.raw : GI_COL.ind); }
    }
    for (const id of corder){ const o = G.prov[BYC[id][0]].o; if (!warOwners.has(o)) continue; const c = CM[id]; const x = c.px*k+S.tx, y = c.py*k+S.ty; if (c.area*k*k*.6 < 500) continue; if (x<0||x>S.W||y<0||y>S.H) continue; ctx.font='13px "Segoe UI"'; ctx.fillStyle='#fff'; ctx.fillText('⚔️', x, y+14); }
    drawReticles(sx, sy);
    drawScene();
    drawStrikes(sx, sy);
    drawFX(sx, sy, drawSym, me);
  }
  function hit(mx,my){
    const d=S.d, k=S.k;
    ctx.setTransform(d*k,0,0,d*k,d*S.tx,d*S.ty);
    let found = null;
    for (let i=corder.length-1;i>=0;i--){
      const id = corder[i];
      if (ctx.isPointInPath(cpaths[id], mx*d, my*d)){
        found = BYC[id][0];
        for (const pid of BYC[id]) if (ctx.isPointInPath(ppaths[pid], mx*d, my*d)){ found = pid; break; }
        break;
      }
    }
    ctx.setTransform(1,0,0,1,0,0);
    if (found) return found;
    let best=null, bd=64;
    for (const id of corder){ const c=CM[id]; if (c.area*k*k*.6 >= 40) continue;
      const dx = c.px*k+S.tx-mx, dy = c.py*k+S.ty-my, dd = dx*dx+dy*dy; if (dd<bd){ bd=dd; best=BYC[id][0]; } }
    if (best) return best;
    const lon = (mx-S.tx)/k, lat = unprojY((my-S.ty)/k);
    const i = Math.floor(lon+180), j = Math.floor(lat-SEA.lat0);
    if (i<0||i>=SEA.nx||j<0||j>=SEA.ny) return null;
    return cellZ.get(i+j*SEA.nx) || null;
  }

  /* ---------- interação do mapa ---------- */
  let drag = null, moved = false;
  canvas.addEventListener('mousedown', e => { S.vt = null; drag = {x:e.clientX, y:e.clientY, tx:S.tx, ty:S.ty}; moved = false; canvas.classList.add('drag'); });
  /* toque: arrastar com 1 dedo, pinça com 2 dedos, toque curto seleciona */
  let tch = null;
  canvas.addEventListener('touchstart', e => { e.preventDefault(); S.vt = null; const ts = e.touches;
    if (ts.length === 1) tch = {mode:'pan', x:ts[0].clientX, y:ts[0].clientY, tx:S.tx, ty:S.ty, moved:false};
    else if (ts.length >= 2){ const a = ts[0], b = ts[1]; tch = {mode:'pinch', d0:Math.hypot(a.clientX-b.clientX, a.clientY-b.clientY)||1, k0:S.k, tx0:S.tx, ty0:S.ty, cx0:(a.clientX+b.clientX)/2, cy0:(a.clientY+b.clientY)/2, moved:true}; } }, {passive:false});
  canvas.addEventListener('touchmove', e => { e.preventDefault(); if (!tch) return; const ts = e.touches, r = canvas.getBoundingClientRect();
    if (tch.mode==='pan' && ts.length===1){ const dx = ts[0].clientX-tch.x, dy = ts[0].clientY-tch.y; if (Math.abs(dx)+Math.abs(dy) > 8) tch.moved = true; if (tch.moved){ S.tx = tch.tx+dx; S.ty = tch.ty+dy; clampView(); redraw(); } }
    else if (tch.mode==='pinch' && ts.length>=2){ const a = ts[0], b = ts[1], dist = Math.hypot(a.clientX-b.clientX, a.clientY-b.clientY), cx = (a.clientX+b.clientX)/2, cy = (a.clientY+b.clientY)/2;
      const wx = (tch.cx0-r.left-tch.tx0)/tch.k0, wy = (tch.cy0-r.top-tch.ty0)/tch.k0; S.k = tch.k0*dist/tch.d0; S.tx = (cx-r.left) - wx*S.k; S.ty = (cy-r.top) - wy*S.k; clampView(); S.tx = (cx-r.left) - wx*S.k; S.ty = (cy-r.top) - wy*S.k; clampView(); redraw(); } }, {passive:false});
  canvas.addEventListener('touchend', e => { e.preventDefault(); const t = tch;
    if (t && t.mode==='pan' && !t.moved && e.touches.length===0 && G){ const c = e.changedTouches[0], r = canvas.getBoundingClientRect(); const id = hit(c.clientX-r.left, c.clientY-r.top); if (id) clickProv(id); }
    if (e.touches.length === 0) tch = null; else if (e.touches.length === 1 && t && t.mode==='pinch') tch = {mode:'pan', x:e.touches[0].clientX, y:e.touches[0].clientY, tx:S.tx, ty:S.ty, moved:true}; }, {passive:false});
  canvas.addEventListener('touchcancel', () => { tch = null; });
  window.addEventListener('mouseup', e => {
    if (drag && !moved && G){
      const r = canvas.getBoundingClientRect(); const id = hit(e.clientX-r.left, e.clientY-r.top);
      if (id) clickProv(id);
    }
    drag = null; canvas.classList.remove('drag');
  });
  function clickProv(id){
    const a = Game.curActor();
    if (id[0]!=='@' && G.actors[G.prov[id].o].out){ toast('Fora do cenário: este mapa regional não inclui '+CM[G.prov[id].c].name+'.'); return; }
    if (S.mis){
      if (S.mis.tg[id]){ const r = MIL.launch(a.id, S.mis.m, S.mis.la, id); toast(r.msg, 5200); endMove(); Game.recalcAll(); renderAll(); }
      else toast('Alvo inválido para este míssil (alcance, guerra ou tipo de alvo).');
      return;
    }
    if (S.move){
      if (S.move.tg[id]){
        const r = Game.moveUnits(a.id, S.move.from, S.move.list, id);
        toast(r.msg, r.ok ? 5200 : 3600);
        if (r.ok){ tut('move'); S.sel = id; endMove(); Game.recalcAll(); S.tab = 'prov'; renderAll(); if (r.battle && r.battle.rep) showReport(r.battle.rep); return; }
      } else { const pl = Game.planMove(a.id, S.move.from, S.move.list, id);
        const po = pl.err ? MIL.planMove(a.id, S.move.from, S.move.list, id, {order:true}) : null;
        if (po && !po.err && !po.hostile && po.path && po.turns > 1){
          if (confirm(`Fora do alcance de um turno. Mover em etapas por território amigo levará cerca de ${po.turns} turnos (as tropas andam sozinhas a cada mês). Confirmar a marcha?`)){ const r2 = Game.moveUnits(a.id, S.move.from, S.move.list, id, {plan:true}); toast(r2.msg || 'Marcha ordenada.', 4200); endMove(); Game.recalcAll(); renderAll(); }
        } else toast(pl.err || 'Destino inválido.'); }
      return;
    }
    S.sel = id; if (a && id[0]!=='@' && G.prov[id].o!==a.id) tut('target');
    if (id[0]==='@') S.tab = 'prov';
    else if (!['prov','alvo','construir','recrutar'].includes(S.tab)) S.tab = 'prov';
    renderAll();
  }
  function startMove(from, list){
    const a = Game.curActor(); if (!a) return;
    list = list.filter(x => x.n>0);
    if (!list.length){ toast('Selecione unidades para mover.'); return; }
    const tg = MIL.moveTargets(a.id, from, list);
    if (!Object.keys(tg).length){ toast('Nenhum destino possível para essas unidades (já agiram? sem alcance? faltam transportes?).'); return; }
    S.mis = null; S.move = {from, list, tg, pred:{}}; S.sel = from;
    closeModal(); modalKind = null;
    const n = list.reduce((s,x)=>s+x.n,0);
    banner(`🎯 Movendo <b>${n}</b> unidade(s) de <b>${Game.lname(from)}</b> — 🟢 mover · 🔴 atacar. Passe o mouse num alvo vermelho para ver a chance de vitória. Terra: 1 província por turno (tanques 2).`);
    if (S.k < 3) { S.k = 3; S.tx = S.W/2 - LX(from)*S.k; S.ty = S.H/2 - LY(from)*S.k; clampView(); }
    redraw();
  }
  function startMissile(m, laKey){
    const a = Game.curActor(); const la = MIL.launchers(a.id).find(x => x.k===laKey); if (!la) return;
    const tg = MIL.launchTargets(a.id, m, la);
    if (!Object.keys(tg).length){ toast('Nenhum alvo inimigo ao alcance deste lançador.'); return; }
    S.move = null; S.mis = {m, la:laKey, from:la.loc, tg}; closeModal(); modalKind = null;
    banner(`${MISSILES[m].ico} Lançando <b>${MISSILES[m].n}</b> de <b>${Game.lname(la.loc)}</b> (alcance ${MISSILES[m].rng}°) — clique num alvo vermelho.`);
    redraw();
  }
  function banner(html){ const b = $('#banner'); clearTimeout(banner.t); b.classList.remove('out','in'); b.innerHTML = html + ` <button id="bCancel" class="small danger">Cancelar (Esc)</button>`; b.style.display = 'block'; void b.offsetWidth; b.classList.add('in'); }
  function endMove(){ S.move = null; S.mis = null; const b = $('#banner'); if (b.style.display !== 'none' && b.classList.contains('in')){ b.classList.remove('in'); b.classList.add('out'); clearTimeout(banner.t); banner.t = setTimeout(() => { b.style.display = 'none'; b.classList.remove('out'); }, 170); } else b.style.display = 'none'; redraw(); }
  $('#banner').addEventListener('click', e => { if (e.target.id==='bCancel') endMove(); });
  window.addEventListener('keydown', e => { if (e.key==='Escape' && (S.move||S.mis)) endMove(); });
  window.addEventListener('mousemove', e => {
    if (drag){
      const dx = e.clientX-drag.x, dy = e.clientY-drag.y;
      if (Math.abs(dx)+Math.abs(dy)>4) moved = true;
      if (moved){ S.tx = drag.tx+dx; S.ty = drag.ty+dy; clampView(); redraw(); }
    }
    const r = canvas.getBoundingClientRect(); const tip = $('#tip');
    if (e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom||!G||(drag&&moved)){ tip.style.display='none'; return; }
    const id = hit(e.clientX-r.left, e.clientY-r.top);
    if (!id){ tip.style.display='none'; return; }
    const L = Game.LOC(id), me = Game.curActor();
    let h = `<b>${Game.lname(id)}</b>`;
    if (id[0]==='@'){ h += `<br><span class="muted">Zona marítima</span>`; }
    else if (G.actors[L.o].out){ h += `<br><span class="muted">Fora do cenário (mapa regional)</span>`; }
    else { const o = G.actors[L.o];
      h += L.c!==o.id ? `<br><span class="muted">Sob controle de</span> ${o.name}` : `<br>${o.name}`;
      h += `<br>PIB ${fmt(L.gdp*Game.pmult(id))} · ${fmtPop(L.pop)} · ${RES_NAMES[L.res]}<br>${TERRAIN[L.ter||'plan'].ico} ${TERRAIN[L.ter||'plan'].n}`;
      if (L.b.length) h += `<br>${L.b.map(t=>BUILDINGS[t].ico).join(' ')}`;
      if (me && o.id!==me.id) h += `<br>Opinião deles: <b>${Game.opinion(o.id, me.id)}</b>`; }
    if (L.g.length) h += `<br>${L.g.map(g=>{ const hid = me && g.o!==me.id && Game.atWar(me.id,g.o) && UNITS[g.t].stealth; return hid ? '❓?' : `${UNITS[g.t].ico}${g.n}`; }).join(' ')}`;
    if (S.move && S.move.tg[id]==='attack'){
      if (!(id in S.move.pred)) S.move.pred[id] = MIL.predict(me.id, S.move.from, S.move.list, id, 30);
      const p = S.move.pred[id];
      if (p) h += `<br><b style="color:${p.win>.65?'#4fc27a':p.win>.35?'#e0b44a':'#e5584f'}">🎲 Vitória ~${Math.round(p.win*100)}%</b><br>Perdas previstas: você ~${p.lossA.toFixed(1)}, eles ~${p.lossD.toFixed(1)}${p.stealthHidden?'<br>⚠️ podem haver furtivos':''}`;
    }
    tip.innerHTML = h; tip.style.display = 'block';
    tip.style.left = Math.min(r.width-270, e.clientX-r.left+14)+'px'; tip.style.top = Math.min(r.height-150, e.clientY-r.top+14)+'px';
  });
  canvas.addEventListener('mouseleave', () => { $('#tip').style.display='none'; });
  canvas.addEventListener('wheel', e => { e.preventDefault(); const r = canvas.getBoundingClientRect(); zoomAt(e.clientX-r.left, e.clientY-r.top, e.deltaY<0 ? 1.25 : .8); }, {passive:false});
  function zoomAt(mx,my,f){
    const base = S.vt || {k:S.k, tx:S.tx, ty:S.ty};
    const wx2 = (mx-base.tx)/base.k; const o = {k:base.k*f, tx:0, ty:0}; clampTo(o); o.tx = mx - wx2*o.k; o.ty = my - (my-base.ty)/base.k*o.k; clampTo(o); S.vt = o; redraw();
  }
  $('#zoom').addEventListener('click', e => { const z = e.target.dataset.z; if (!z) return; if (z==='0'){ const o = {k:S.k, tx:S.tx, ty:S.ty}; fit(); const tg = {k:S.k, tx:S.tx, ty:S.ty}; S.k = o.k; S.tx = o.tx; S.ty = o.ty; viewTo(tg.k, tg.tx, tg.ty); } else zoomAt(S.W/2,S.H/2, z==='+'?1.5:1/1.5); });
  window.addEventListener('resize', () => { resize(); clampView(); redraw(); });

  /* ---------- helpers ---------- */
  const escH = x => String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const U2H = x => String(x).replace(/\[\[u:(\w+)\]\]/g, (m, t) => UNITS[t] ? UNITS[t].ico : '');   // tokens de unidade viram ícones SVG
  function toast(msg, ms){ if (msg===undefined || msg===null || String(msg)==='') return; const t=$('#toast'); t.innerHTML = U2H(escH(msg)); t.classList.add('show'); clearTimeout(toast.t); toast.t=setTimeout(()=>t.classList.remove('show'), ms||3200); }
  const bar = (v, max, col) => `<div class="bar"><i style="width:${Math.max(0,Math.min(100,v/max*100))}%;${col?'background:'+col:''}"></i></div>`;
  const pc = v => (v*100).toFixed(1)+'%';
  const colStab = v => v>=60?'var(--ok)':v>=35?'var(--ac)':'var(--bad)';
  function flag(a){ const ini = a.name.split(/\s+/).map(w=>w[0]).join('').slice(0,3).toUpperCase();
    return flagUrl(a.id) ? `<div class="flag" style="background:${a.color};padding:0;overflow:hidden"><img src="${flagUrl(a.id)}" alt="" style="width:100%;height:100%;object-fit:cover"></div>` : `<div class="flag" style="background:${a.color}">${ini}</div>`; }
  const FC = {};
  function fimg(id){ if (!(id in FC)){ const u = flagUrl(id); if (!u){ FC[id] = null; } else { const i = new Image(); i.onload = redraw; i.src = u; FC[id] = i; } } return FC[id]; }
  const me = () => Game.curActor();
  const selActor = () => S.sel && S.sel[0]!=='@' && G.prov[S.sel] ? G.actors[G.prov[S.sel].o] : null;
  const toProv = id => (id && id[0]==='@') ? id : PM[id] ? id : (BYC[id] ? BYC[id][0] : null);
  function unitChips(P, owner){ return P.g.filter(g=>!owner||g.o===owner).map(g=>`<span data-tipu="${g.t}" style="${g.mv===G.turn?'opacity:.55':''}">${UNITS[g.t].ico} ${g.n}</span>`).join(''); }
  function myUnitTotals(a){
    const t = {}; let n = 0;
    for (const id of Game.allLocs()){ Game.LOC(id).g.forEach(g => { if (g.o===a.id){ t[g.t] = (t[g.t]||0)+g.n; n += g.n; } }); }
    return {t, n};
  }
  const adminOf = a => a.c.inc*Math.min(.15, .02*Math.sqrt(a.prov.length));
  const balance = a => a.net !== undefined ? a.net : a.c.inc*(1-FISC.pubTotal(a)-a.bud.tech-a.bud.inv) - a.c.upkeep - adminOf(a);


  /* ---------- tooltips ricos ---------- */
  const tip2 = $('#tip2');
  const strongWeak = t => {
    const U = UNITS[t], st = MIL.us(me() ? me().id : null, t), good = [], bad = [];
    const tg = ['tropas terrestres','aeronaves','navios'];
    st.a.forEach((v,i) => { if (v >= 6) good.push(tg[i]); });
    if (U.vs) for (const k in U.vs) good.push('bônus contra '+(UNITS[k]?UNITS[k].n:k));
    if (st.d[0] <= 2 && U.dom!=='A') bad.push('ataques terrestres'); if (U.dom!=='A' && st.d[1] <= 1) bad.push('aviões e drones'); if (U.dom==='S' && st.d[2] <= 2) bad.push('outros navios');
    if (U.dom==='A' && st.d[1] <= 2) bad.push('caças e antiaérea'); if (st.hp <= 3) bad.push('fogo pesado (pouca vida)');
    const gt = [], bt = []; for (const k in TERRAIN){ const m = TERRAIN[k].m[t]; if (m >= 1.1) gt.push(TERRAIN[k].ico+' '+TERRAIN[k].n); else if (m && m <= .85) bt.push(TERRAIN[k].ico+' '+TERRAIN[k].n); }
    return {good, bad, gt, bt};
  };
  function tipUnit(t){
    const U = UNITS[t], a = me(), st = MIL.us(a ? a.id : null, t), sw = strongWeak(t);
    const mats = U.mat ? Object.entries(U.mat).map(([r,q])=>`${RESOURCES[r].ico}${RESOURCES[r].n} ${q}`).join(', ') : '—';
    const vet = a && a.xp && a.xp[t] ? `<br>⭐ Veterania: +${Math.round(Math.min(.3,a.xp[t]/300*.3)*100)}%` : '';
    return `<b>${U.ico} ${U.n}</b> ${U.rare?'<span class="gold">★ rara</span>':''}<div class="small muted">${U.d_}</div>
      <div class="small">⚔️ Ataque: terra <b>${st.a[0]}</b> · ar <b>${st.a[1]}</b> · mar <b>${st.a[2]}</b><br>🛡️ Defesa: terra <b>${st.d[0]}</b> · ar <b>${st.d[1]}</b> · mar <b>${st.d[2]}</b><br>❤️ Vida <b>${st.hp}</b> · ${U.dom==='L'?'movimento <b>'+st.mv+'</b>':U.dom==='A'?'alcance <b>'+st.mv+'°</b>':'saltos <b>'+st.mv+'</b>'}${st.crit?' · crítico '+Math.round(st.crit*100)+'%':''}${st.stealth?'<br>👁️ Furtivo (ataca primeiro)':''}${U.cap?'<br>📦 Carga: '+(U.cap.L?U.cap.L+' terrestres':U.cap.A+' aeronaves'):''}${U.launcher?'<br>🚀 Lança mísseis':''}${U.bomb?'<br>💥 Pode bombardear':''}${U.oneshot?'<br>💣 Consumido no ataque':''}${U.recon?'<br>🔭 Revela furtivos':''}</div>
      ${sw.good.length?`<div class="small ok">✔ Forte contra: ${sw.good.join(', ')}</div>`:''}${sw.bad.length?`<div class="small bad">✘ Fraco contra: ${sw.bad.join(', ')}</div>`:''}${sw.gt.length?`<div class="small ok">Bom em: ${sw.gt.join(', ')}</div>`:''}${sw.bt.length?`<div class="small bad">Sofre em: ${sw.bt.join(', ')}</div>`:''}
      <div class="small muted">Treina em: ${BUILDINGS[U.b]?BUILDINGS[U.b].ico+' '+BUILDINGS[U.b].n:'—'} · tecnologia ${U.tech}${U.only?' · '+U.only.join('/'):''}<br>Materiais: ${mats}${U.fuel?' · ⛽'+U.fuel+'/mês':''}${vet}</div>`;
  }
  function tipBuild(t){
    const B = BUILDINGS[t]; const fx = Object.entries(B.fx).map(([k,v]) => `${k} ${v>0?'+':''}${typeof v==='number'&&Math.abs(v)<1?(v*100).toFixed(1)+'%':v}`).join(' · ');
    const mat = BMAT[t] ? Object.entries(BMAT[t]).map(([r,q])=>`${RESOURCES[r].ico}${q}`).join(' ') : '—';
    const up = BUP[t] ? Object.entries(BUP[t]).map(([r,q])=>`${RESOURCES[r].ico}${q}`).join(' ') : '—';
    const rc = B.recipe ? RECIPES[B.recipe] : null;
    return `<b>${B.ico} ${B.n}</b> <span class="muted small">(${BCAT[B.cat]})</span><div class="small muted">${B.d}</div><div class="small">Efeitos: ${fx||'—'}${B.lim?'<br>Limite: '+B.lim+' por nação':''}${B.coast?'<br>🌊 Só em costa':''}${B.res?'<br>Exige jazida: '+(B.res==='mineral'?'mineral':RES_NAMES[B.res]):''}<br>⏳ ${B.time} meses · materiais: ${mat}<br>Consumo mensal: ${up}${rc?'<br>🏭 Receita: '+Object.entries(rc.in).map(([r,q])=>RESOURCES[r].ico+q).join(' + ')+' → '+Object.entries(rc.out).map(([r,q])=>RESOURCES[r].ico+q).join(' '):''}${B.power?'<br>⚡ Gera '+B.power.out+' energia/mês':''}</div>`;
  }

  function tipRes(r){
    const a = me(); if (!a) return ''; const R = RESOURCES[r], f = (a.flow||{})[r] || {p:0,c:0};
    const prod = BUILD_ORDER.filter(b => (BUILDINGS[b].prod && BUILDINGS[b].prod[r]) || (BUILDINGS[b].recipe && RECIPES[BUILDINGS[b].recipe].out[r]) || (BUILDINGS[b].power && r==='energia') || (BUILDINGS[b].res && (BUILDINGS[b].res===r || (BUILDINGS[b].res==='mineral' && MINERALS.includes(r))))).map(b => BUILDINGS[b].emo+' '+BUILDINGS[b].n);
    const cons = BUILD_ORDER.filter(b => (BUP[b] && BUP[b][r]) || (BUILDINGS[b].recipe && RECIPES[BUILDINGS[b].recipe].in[r]) || (BUILDINGS[b].power && BUILDINGS[b].power.in.includes(r))).map(b => BUILDINGS[b].emo+' '+BUILDINGS[b].n);
    const users = [...UNIT_ORDER.filter(t => UNITS[t].mat && UNITS[t].mat[r]).map(t => UNITS[t].ico), ...MIS_ORDER.filter(m => MISSILES[m].mat[r]).map(m => MISSILES[m].emo)];
    const emb = Economy_embargoes(r);
    return `<b>${R.ico} ${R.n}</b> ${R.raw?'':'<span class="muted small">(industrial)</span>'}<div class="small">Estoque <b>${(a.res[r]||0).toFixed(1)}</b> · +${f.p.toFixed(1)} / −${f.c.toFixed(1)} por mês<br>Preço de mercado: ${fmt(G.mkt[r].p)} (base ${fmt(G.mkt[r].base)})${a.short&&a.short[r]?'<br><span class="bad">⚠ falta '+Math.round(a.short[r]*100)+'% da demanda</span>':''}</div>
      ${prod.length?`<div class="small ok">Produzido por: ${prod.join(', ')}</div>`:''}${cons.length?`<div class="small bad">Consumido por: ${cons.join(', ')}</div>`:''}${users.length?`<div class="small muted">Usado em: ${users.join(' ')}</div>`:''}<div class="small muted">Consumo base: população, bens, indústrias e tropas (combustível).${emb}</div>`;
  }
  const Economy_embargoes = r => { const a = me(); const n = a ? ECO.embargoCount(a.id, r) : 0; return n ? `<br><span class="bad">🚫 ${n} embargo(s) contra você: compras ${Math.round(Math.min(1.2,.3*n)*100)}% mais caras.</span>` : ''; };
  function techParts(a){
    const c = a.c, g = GOVS[a.gov], m = c.m, eff = Math.max(.4, Math.min(1.3, .4 + c.gpc/40000));
    const mult = (g.tech + m.tech - 1), perMonth = Math.max(0, a.bud.tech*Game.TECH_K*mult*eff/Math.pow(a.tech,Game.TECH_EXP));
    return `<b>Pesquisa: nível ${a.tech.toFixed(2)}</b><div class="small">Orçamento de pesquisa: <b>${Math.round(a.bud.tech*100)}%</b> da receita<br>Regime (${g.nome}): ×${g.tech}<br>Universidades, leis, líderes e políticas: ${m.tech>=0?'+':''}${Math.round(m.tech*100)}%<br>Eficiência (riqueza por habitante): ×${eff.toFixed(2)}<br>Freio do nível atual: ÷${Math.pow(a.tech,Game.TECH_EXP).toFixed(2)}<hr style="border-color:#27374a">Avanço: <b>+${perMonth.toFixed(3)}</b> por mês (~${(perMonth*12).toFixed(2)} por ano)</div>`;
  }
  function infamyParts(a){
    return `<b>Infâmia ${Math.round(a.infamy)} · traições ${a.traitor.toFixed(1)}</b><div class="small">Sobe com: guerra sem casus belli (+8), quebrar pactos (+5 a +12), trair aliados (+20), espionagem descoberta (+3), ataques nucleares (+40), anexações (+4).<br>Efeitos: aceitação de tratados cai, opinião mundial piora (−0,32 por ponto) e países viram casus belli contra você acima de 35.<br>Desce sozinha: ${(.35*(1+(a.c.m.infdecay||0))).toFixed(2)} por mês. Traição desce bem mais devagar.</div>`;
  }

  function netParts(a){
    const c = a.c, f = a.fin, proj = !f;
    const F = f || {inc:c.inc, pub:FISC.pubTotal(a)*c.inc, tech:a.bud.tech*c.inc, inv:a.bud.inv*c.inc, upk:c.upkeep, adm:adminOf(a), drain:0, trade:0};
    const rows = [['Arrecadação de impostos', F.inc], ['Serviços públicos (16 áreas)', -F.pub], ['Dinheiro impresso', F.print||0], ['Juros da dívida', -(F.intr||0)], ['Inflação sobre o caixa', F.infl||0], ['Parcelas de empréstimos', F.loan||0], ['Pesquisa', -F.tech], ['Investimento', -F.inv], ['Manutenção das tropas', -F.upk], ['Administração do Estado', -F.adm], ['Comércio de recursos (vendas − compras)', F.trade||0], ['Gastos ociosos / inflação do caixa', -F.drain]];
    const sum = rows.reduce((s,r)=>s+r[1],0);
    const real = a.net !== undefined ? a.net : sum, other = real - sum;
    if (Math.abs(other) > Math.max(.01, Math.abs(real)*.02)) rows.push(['Outros (prédios, ajuda, acordos, vassalagem…)', other]);
    const col = v => v>0?'ok':v<0?'bad':'';
    return `<b>Saldo mensal${proj?' (projeção)':' do último mês'}</b><div class="small">${rows.filter(r=>Math.abs(r[1])>=.0005).map(r=>`<div style="display:flex;justify-content:space-between;gap:14px"><span>${r[0]}</span><b class="${col(r[1])}">${r[1]>=0?'+':'−'}${fmt(Math.abs(r[1]))}</b></div>`).join('')}<hr style="border-color:#27374a"><div style="display:flex;justify-content:space-between"><span>Saldo</span><b class="${col(real)}">${real>=0?'+':'−'}${fmt(Math.abs(real))}</b></div></div><div class="small muted">Tesouro acima de 6 meses de receita perde 5% do excesso por mês. Serviços públicos sobem até +12 pontos com o tempo.</div>`;
  }
  function inflParts(a){
    const t = a.itarget===undefined ? a.infl : a.itarget, c = a.c;
    const rows = [['Base', 2], ['Economia aquecida / recessão', (Math.max(0,c.growth-.035)*1.3 + Math.min(0,c.growth)*1.6)*100], ['Dinheiro impresso', a.cb.print*55], ['Déficit monetizado', a.treasury<0 ? Math.min(4, -a.treasury/Math.max(c.inc,.01)*.4) : 0],
      ['Escassez de bens', ((a.short.alimentos||0)*1.5 + (a.short.bens||0) + (a.short.combustivel||0) + (a.short.energia||0)*.8)], ['Guerras', c.ws*.4], ['IVA e tarifas', (c.m.infl||0)*100], ['Subsídios', -a.sp.subsidios*25], ['Juros do banco central', -(a.cb.rate-.04)*50]];
    return `<b>Inflação: ${(a.infl*100).toFixed(1)}% ao ano — ${FISC.label(a.infl)[0]}</b><div class="small">Meta do mês (pontos %):${rows.filter(r=>Math.abs(r[1])>=.05).map(r=>`<div style="display:flex;justify-content:space-between;gap:14px"><span>${r[0]}</span><b class="${r[1]>0?'bad':'ok'}">${r[1]>=0?'+':'−'}${Math.abs(r[1]).toFixed(1)}</b></div>`).join('')}<div style="display:flex;justify-content:space-between"><span>Meta</span><b>${(t*100).toFixed(1)}%</b></div></div><div class="small muted">A inflação converge devagar para a meta. Inflação corrói o tesouro (e a dívida); deflação encarece a dívida e trava o crescimento.</div>`;
  }
  function tipStats(kind){
    const a = me(); if (!a) return '';
    const list = kind==='stab' ? Game.stabParts(a) : kind==='growth' ? a.c.gp : null;
    if (kind==='net') return netParts(a);
    if (kind==='infl') return inflParts(a);
    if (kind==='tech') return techParts(a);
    if (kind==='infamy') return infamyParts(a);
    if (kind==='inc'){ const c = a.c; return `<b>Receita mensal</b><div class="small">PIB/12 = ${fmt(c.gdp/12)}<br>× imposto ${Math.round(a.tax*100)}%<br>× (1 ${c.m.inc>=0?'+':'−'} ${Math.abs(c.m.inc*100).toFixed(1)}% bônus)<br>× (1 − ${(c.corr*50).toFixed(0)}% corrupção)${a.stab<30?'<br>× 0,8 (instabilidade)':''}<br>= <b>${fmt(c.inc)}</b></div>`; }
    const fmtv = v => kind==='stab' ? (v>=0?'+':'')+v.toFixed(1) : (v>=0?'+':'')+(v*100).toFixed(2)+'%';
    const tot = list.reduce((s,p)=>s+p[1],0);
    return `<b>${kind==='stab'?'De onde vem a estabilidade (alvo)':'De onde vem o crescimento anual'}</b><div class="small">${list.filter(p=>Math.abs(p[1])>1e-6||kind==='stab').map(p=>`<div style="display:flex;justify-content:space-between;gap:14px"><span>${p[0]}</span><b class="${p[1]>0?'ok':p[1]<0?'bad':''}">${fmtv(p[1])}</b></div>`).join('')}<hr style="border-color:#27374a"><div style="display:flex;justify-content:space-between"><span>Total${kind==='stab'?' (alvo)':''}</span><b>${kind==='stab'?Math.max(0,Math.min(100,tot)).toFixed(1):(Math.max(-.12,Math.min(.11,tot))*100).toFixed(2)+'%'}</b></div></div>`;
  }
  document.addEventListener('mouseover', e => {
    if (!G) return;
    const el = e.target.closest && e.target.closest('[data-tipu],[data-tipb],[data-tips],[data-tipr]'); if (!el){ tip2.style.display = 'none'; return; }
    const html = el.dataset.tipu ? tipUnit(el.dataset.tipu) : el.dataset.tipb ? tipBuild(el.dataset.tipb) : el.dataset.tipr ? tipRes(el.dataset.tipr) : tipStats(el.dataset.tips);
    if (!html){ tip2.style.display = 'none'; return; }
    tip2.innerHTML = html; tip2.style.display = 'block';
    const r = el.getBoundingClientRect(), tw = 330;
    let x = r.left - tw - 8; if (x < 8) x = Math.min(innerWidth - tw - 8, r.right + 8);
    tip2.style.left = Math.max(8, x) + 'px'; tip2.style.top = Math.max(8, Math.min(innerHeight - tip2.offsetHeight - 8, r.top)) + 'px';
  });
  document.addEventListener('mouseleave', () => { tip2.style.display = 'none'; });
  window.addEventListener('scroll', () => { tip2.style.display = 'none'; }, true);

  /* ---------- barra superior ---------- */
  function renderTop(){
    const a = me(); const el = $('#stats');
    const wS = Math.cos(2*Math.PI*((G.month + .5)/12)); let h = `<div class="chip" title="Estação no hemisfério norte (o sul é o oposto)">📅 <b>${MESES[G.month]}/${G.year}</b> ${wS > .6 ? '❄️' : wS < -.6 ? '☀️' : G.month < 6 ? '🌱' : '🍂'}</div>`;
    if (G.region && G.region!=='mundo') h += `<div class="chip" title="${REGIONS[G.region].d}">${REGIONS[G.region].n}</div>`;
    if (G.players.length>1) h += `<div class="chip">🎮 <b>${G.players[G.cur].name}</b></div>`;
    if (a){
      const c = a.c, bal = balance(a);
      h += `<div class="chip">${a.name}</div>
        <div class="chip" data-tips="net">💰 <b data-cnt="top_tre" data-v="${a.treasury}">${fmt(a.treasury)}</b> <span class="${bal>=0?'ok':'bad'} small">${bal>=0?'+':'−'}${fmt(Math.abs(bal))}/m</span></div>
        <div class="chip">📈 <b data-cnt="top_gdp" data-v="${c.gdp}">${fmt(c.gdp)}</b></div>
        <div class="chip">🪖 <b data-cnt="top_pts" data-v="${c.pts}" data-f="int">${Math.round(c.pts)}</b></div>
        <div class="chip ${a.stab<30?'bad':a.stab>60?'ok':''}">❤️ <b>${Math.round(a.stab)}</b></div>
        ${a.infamy>5?`<div class="chip bad">😈 <b>${Math.round(a.infamy)}</b></div>`:''}
        ${Game.warsOf(a.id).length?`<div class="chip bad">⚔️ <b>${Game.warsOf(a.id).length}</b></div>`:''}
        ${Object.keys(a.short||{}).length?`<div class="chip bad" title="Escassez">📦 falta ${Object.keys(a.short).map(r=>RESOURCES[r].ico).join('')}</div>`:''}`;
    } else h += `<div class="chip">Observando o mundo</div>`;
    el.innerHTML = h; animCounters(el);
    $('#bEnd').textContent = NET.isOn() ? ((NET.role()==='host' ? NET.S.ready.H : NET.S.me.ready) ? '⏳ Aguardando… (cancelar)' : 'Fim do turno ➜') : (G.players.length>1 && G.cur < G.players.length-1) ? 'Passar a vez ➜' : 'Fim do turno ➜';
    $('#bAuto').textContent = S.auto ? '⏸ Parar' : '▶ Auto';
  }
  function renderModes(){
    $('#modes').innerHTML = MODES.map(([k,n]) => `<button data-m="${k}" class="${S.mode===k?'on':''}">${n}</button>`).join('');
    const L = {
      terreno:Object.keys(TERRAIN).map(k=>`<span><i style="background:${TERCOL[k]}"></i>${TERRAIN[k].n}</span>`).join(''), politico:'Cada cor é uma nação · listras = vassalo · zoom revela províncias', pib:'<i style="background:rgb(30,50,80)"></i>pobre <i style="background:rgb(240,200,70)"></i>rico',
      militar:'<i style="background:rgb(40,45,70)"></i>fraco <i style="background:rgb(230,70,60)"></i>forte', tropas:'▲ = nº de unidades na província (borda amarela = suas, vermelha = inimigas)',
      construcoes:'<i style="background:rgb(60,70,95)"></i>vazia <i style="background:rgb(110,210,120)"></i>terrenos usados · só suas províncias', governo: Object.keys(GOVS).map(g=>`<span><i style="background:${GOVCOL[g]}"></i>${GOVS[g].nome.split(' ')[0]}</span>`).join(''),
      relacao:'<i style="background:rgb(200,50,50)"></i>hostil <i style="background:rgb(120,120,120)"></i>neutro <i style="background:rgb(60,200,110)"></i>amigo · azul = você',
      guerra:'<i style="background:#4a9be0"></i>você <i style="background:#e5584f"></i>inimigo <i style="background:#4fc27a"></i>aliado <i style="background:#e0b44a"></i>vassalo <i style="background:#a9622e"></i>outras guerras'
    };
    $('#legend').innerHTML = L[S.mode];
  }
  $('#modes').addEventListener('click', e => { const m = e.target.dataset.m; if (m){ S.mode = m; renderModes(); redraw(); } });

  function renderTabs(){
    const a = me();
    $('#tabs').innerHTML = TABS.map(([k,n]) => `<button data-t="${k}" class="${S.tab===k?'on':''}">${n}${k==='mundo'&&a&&G.offers.some(o=>o.to===a.id)?'<span class="dot"></span>':''}${k==='militar'&&a&&a.calls.length?'<span class="dot"></span>':''}</button>`).join('');
  }
  $('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b){ S.tab = b.dataset.t; renderAll(); } });
  let lastNews = null;
  function playNews(){
    if (!G || !G.news.length) return;
    const fresh = []; for (const n of G.news){ if (n===lastNews) break; fresh.push(n); if (fresh.length>25) break; }
    if (lastNews===null){ lastNews = G.news[0]; return; }
    lastNews = G.news[0];
    const me0 = Game.curActor(); const rel = fresh.filter(n => !n.minor || (me0 && n.who.includes(me0.id)));
    const has = t => rel.some(n => n.type===t);
    if (rel.some(n => n.type==='nuke')) SFX.play('nuke');
    else if (rel.some(n => n.type==='ending')) {}
    else if (rel.some(n => n.type==='battle' && /Míssil|míssil|🛰️|🎯|🧨|🌊|🌀|🔥|☄️|🌍|interceptado/.test(n.text))) SFX.play('missile');
    else if (rel.some(n => n.type==='battle' && n.text.startsWith('🚩'))) SFX.play('capture');
    else if (has('battle')) SFX.play('battle');
    else if (has('betray')) SFX.play('betray'); else if (rel.some(n => n.type==='war' && me0 && n.who.includes(me0.id) && /declar|invad|ataca/i.test(n.text))) SFX.play('siren'); else if (has('war')) SFX.play('war'); else if (rel.some(n => n.type==='diplo' && me0 && n.who.includes(me0.id))) SFX.play('radio'); else if (has('peace')) SFX.play('peace'); else if (has('build')) SFX.play('build');
  }
  const EV_SND = {agente_duplo:'morse', vazamento_docs:'morse', sabotagem_ok:'morse', rede_desmantelada:'morse', decodificacao:'morse', cupula:'radio', embaixador_exp:'radio', asilo:'radio', alianca_prop:'radio', mediacao:'radio', incidente_front:'radio', visita_estado:'radio', ultimato:'siren', sancao_coletiva:'radio', ruptura:'radio', mobiliza_geral:'march', motim:'march', ataque_surpresa:'siren', desercao:'march'};
  function avatarSvg(l){
    let h = 0; const nm = l.name || '?'; for (let i = 0; i < nm.length; i++) h = (h*31 + nm.charCodeAt(i)) % 9973;
    const skin = ['#f1c9a5','#e0ac82','#c68863','#a06a45','#7a4a2e','#f6d7bd'][h % 6], hair = ['#1b1b1b','#3b2a1a','#6b4423','#b8b8b8','#8a5a2b','#d9b36c'][(h >> 3) % 6];
    const arch = (typeof archetypeOf === 'function' ? archetypeOf(l.traits || []) : '') || '', mil = /milit|guerr|autorit/i.test(arch), sci = /vision|tecn|reform/i.test(arch), suit = mil ? '#4b5a3a' : sci ? '#2d4f7a' : '#4a3a5a';
    const fem = (h >> 5) % 2, g = (h >> 7) % 3;
    return `<svg class="avt" viewBox="0 0 40 40" width="34" height="34"><rect width="40" height="40" rx="6" fill="#16212d"/><path d="M6 40c1-9 8-12 14-12s13 3 14 12z" fill="${suit}"/><rect x="17" y="24" width="6" height="6" fill="${skin}"/><ellipse cx="20" cy="17" rx="8" ry="9.5" fill="${skin}"/>${fem ? `<path d="M11 18c-2-10 6-14 10-14s11 4 8 14c0-6-4-8-9-8s-9 2-9 8z" fill="${hair}"/><rect x="10" y="17" width="3" height="11" rx="1.5" fill="${hair}"/><rect x="27" y="17" width="3" height="11" rx="1.5" fill="${hair}"/>` : `<path d="M11.5 15c0-8 5-10 8.5-10s8.500 2 8.500 10c-2-4-5-5-8.500-5s-6.500 1-8.500 5z" fill="${hair}"/>`}<circle cx="16.500" cy="17" r="1.100" fill="#111"/><circle cx="23.500" cy="17" r="1.100" fill="#111"/><path d="M17 22.500q3 2 6 0" stroke="#5a2a20" stroke-width="1.100" fill="none"/>${mil ? '<rect x="14" y="3" width="12" height="4" rx="1" fill="#3a4a2a"/><rect x="12" y="6" width="16" height="2" fill="#2a3a1a"/>' : ''}${g === 2 && !fem ? '<path d="M14 21q6 7 12 0q-2 6-6 6t-6-6z" fill="' + hair + '" opacity=".85"/>' : ''}</svg>`;
  }
  function recordHist(abandon){
    try { const a = Game.curActor() || Game.findPlayerActor(0); if (!a || !G) return; const o = G.over; if (G._hist) return; G._hist = 1;
      const arr = JSON.parse(localStorage.getItem('geo_hist') || '[]'); const q = Game.qualityIndex(a);
      arr.push({at:Date.now(), who:a.name, region:G.region, year:G.year, turns:G.turn, win:!!(o && o.human), ending:o && o.ending ? o.ending.nome : (abandon ? 'abandonada' : '—'), gdp:Math.round(Game.actorGdp ? Game.actorGdp(a) : a.c.gdp), pw:Math.round(Game.power(a)), stab:Math.round(a.stab), q:Math.round(q.total), techs:Object.keys(a.techs||{}).length, prov:a.prov.length, mods:(G.mods||[]).join(',')});
      localStorage.setItem('geo_hist', JSON.stringify(arr.slice(-40))); } catch(e){}
  }
  function showHist(){
    modalKind = 'menu'; let arr = []; try { arr = JSON.parse(localStorage.getItem('geo_hist') || '[]'); } catch(e){}
    const cur = G && Game.curActor() ? Game.curActor() : null, row = r => `<tr><td>${r.who}</td><td>${r.year}</td><td>${r.turns}</td><td>${r.win ? '🏆 ' : ''}${r.ending}</td><td>${fmt(r.gdp)}</td><td>${r.pw.toLocaleString('pt-BR')}</td><td>${r.q}</td><td>${r.techs}</td></tr>`;
    const best = k => arr.reduce((m, r) => Math.max(m, r[k] || 0), 0), avg = k => arr.length ? arr.reduce((s, r) => s + (r[k] || 0), 0)/arr.length : 0;
    let cmp = '';
    if (cur && G){ const now = {gdp:Math.round(cur.c ? cur.c.gdp : 0), pw:Math.round(Game.power(cur)), q:Math.round(Game.qualityIndex(cur).total), techs:Object.keys(cur.techs||{}).length};
      const c = (n, v, k) => `<div class="small">${n}: <b>${k==='gdp' ? fmt(v) : v.toLocaleString('pt-BR')}</b> · média das partidas ${k==='gdp' ? fmt(avg(k)) : Math.round(avg(k)).toLocaleString('pt-BR')} · recorde ${k==='gdp' ? fmt(best(k)) : best(k).toLocaleString('pt-BR')} <span class="${v >= avg(k) ? 'ok' : 'bad'}">${v >= avg(k) ? '▲' : '▼'}</span></div>`;
      cmp = `<h3>Esta partida (${cur.name}) × suas anteriores</h3>${c('PIB',now.gdp,'gdp')}${c('Poder militar',now.pw,'pw')}${c('Qualidade do país',now.q,'q')}${c('Tecnologias',now.techs,'techs')}`; }
    modal(`<h2>📊 Histórico de partidas</h2>${cmp}${arr.length ? `<table class="hist"><tr><th>País</th><th>Ano</th><th>Meses</th><th>Resultado</th><th>PIB</th><th>Poder</th><th>Qualid.</th><th>Tec.</th></tr>${arr.slice().reverse().slice(0,12).map(row).join('')}</table>` : '<p class="muted">Nenhuma partida registrada ainda. Terminar um jogo (ou começar outro depois de 2 anos) grava os números aqui.</p>'}<div class="row" style="margin-top:8px"><span class="grow"></span><button data-mn="back">⬅ Voltar</button></div>`, 'wide');
  }
  function renderAll(){ if (G && G.over && !G._hist) recordHist(false); detectFX(); { const m0 = Game.curActor(); const w0 = !!(m0 && Game.warsOf(m0.id).length); SFX.drone(w0); SFX.mood(w0); } renderTop(); renderTabs(); renderPanel(); redraw(); checkModals(); playNews(); }
  function renderPanel(){
    const p = $('#panel'); const keep = p.scrollTop; const a = me(); let h = '';
    if (!a && ['nacao','visao','pesquisa','economia','politica','politicas','militar','objetivo'].includes(S.tab)) h = '<p class="muted">Você não tem uma nação neste momento.</p>';
    else switch (S.tab){
      case 'nacao': h = tabNacao(a); break; case 'economia': h = a ? tabEconomia(a) : ''; break; case 'pesquisa': h = a ? tabPesquisa(a) : ''; break; case 'visao': h = a ? tabVisao(a) : ''; break; case 'politica': h = tabPolitica(a); break; case 'militar': h = tabMilitar(a); break;
      case 'prov': h = tabProv(a); break; case 'alvo': h = tabAlvo(a); break; case 'objetivo': h = tabObjetivo(a); break;
      case 'politicas': h = a ? tabPoliticas(a) : ''; break; case 'construir': h = tabConstruir(a); break; case 'recrutar': h = tabRecrutar(a); break;
      case 'mundo': h = tabMundo(a); break; case 'noticias': h = tabNoticias(a); break;
    }
    p.innerHTML = h; p.scrollTop = keep; animCounters(p);
  }

  /* ----- Pesquisa: 3 trilhas com árvore clicável ----- */
  function researchShareHtml(a){
    const partners = Game.alliesOf(a.id).concat(G.tr.filter(x => x.t==='trade' && (x.a===a.id || x.b===a.id)).map(x => x.a===a.id ? x.b : x.a)).filter((v,i,r) => r.indexOf(v)===i && G.actors[v] && !G.actors[v].out);
    const pacts = a.rpact || [];
    let h = `<h3>🤝 Compartilhamento de pesquisa</h3><div class="card"><div class="small muted">Pacto de pesquisa (aliança ou comércio, até 3): cada parceiro soma 12% do ritmo do outro. Entre aliados ou parceiros de pacto você pode <b>presentear uma tecnologia</b> (recesso de 6 meses). Espionagem também rouba pontos e, às vezes, tecnologias.</div>`;
    if (!partners.length) h += '<div class="small muted">Nenhum aliado ou parceiro comercial disponível.</div>';
    partners.forEach(id => { const X = G.actors[id], inP = pacts.includes(id), gifts = TECHS.filter(T => a.techs && a.techs[T.id] && !Game.techErr(X, T));
      h += `<div class="row small" style="margin-top:4px;gap:6px;flex-wrap:wrap"><span class="grow"><b>${X.name}</b> · ${Object.keys(X.techs||{}).length} tec.${inP ? ' · <span class="ok">pacto ativo</span>' : ''}</span>
        <button class="btn sm" data-a="rpact" data-id="${id}" data-on="${inP?0:1}">${inP ? 'Encerrar pacto' : 'Pacto de pesquisa'}</button>
        ${gifts.length ? `<select id="sh_${id}" class="sm">${gifts.map(T => `<option value="${T.id}">${T.n}</option>`).join('')}</select><button class="btn sm" data-a="rshare" data-id="${id}">Compartilhar</button>` : '<span class="muted">nada a oferecer</span>'}</div>`; });
    return h + '</div>';
  }
  function tabPesquisa(a){
    const gain = Game.rpGain(a), P = Game.rpParts(a), tgt = a.rtarget ? TECHBY[a.rtarget] : null, have = a.rp || 0;
    const lagTxt = P.lag > 1.02 ? `<span class="ok">+${Math.round((P.lag-1)*100)}% por estar atrás da média</span>` : P.lag < .98 ? `<span class="gold">${Math.round((P.lag-1)*100)}% por liderar</span>` : 'na média mundial';
    let h = `<div class="grid"><div class="card"><div class="l">Pontos de pesquisa</div><div class="v">${Math.round(have)}</div><div class="small muted">+${gain.toFixed(1)} por mês</div></div>
      <div class="card"><div class="l">Tecnologias</div><div class="v">${P.own} <small>/ ${TECHS.length}</small></div><div class="small muted">média das potências: ${P.avg.toFixed(1)} · ${lagTxt}</div></div>
      <div class="card"><div class="l">Nível científico</div><div class="v">${a.tech.toFixed(2)}</div><div class="small muted">custo base ×${(.8+.08*a.tech).toFixed(2)}; cada tecnologia que você já tem encarece as próximas em 5%</div></div></div>
    <div class="card" style="margin:6px 0">${tgt ? `<div class="small">🔬 Pesquisando: <b>${tgt.ico} ${tgt.n}</b> — ${Math.round(have)}/${Game.techCostFor(a,tgt)} pontos</div>${bar(Math.min(have, Game.techCostFor(a,tgt)), Game.techCostFor(a,tgt), '#5db3c9')}` : '<div class="small gold">Escolha abaixo uma tecnologia para pesquisar.</div>'}
      <div class="small muted">Ritmo: orçamento ${Math.round(P.base*10)/10} × ${P.lag.toFixed(2)} (defasagem)${P.pact ? ` + ${P.pact.toFixed(1)} dos pactos` : ''}. Quanto mais avançado você é, mais caro fica cada avanço; quem está atrás aprende mais rápido. Tecnologias que aliados e potências já dominam saem até 50% mais baratas.</div></div>
    ${researchShareHtml(a)}
    <div class="small muted">Cada tecnologia libera unidades, prédios e mísseis <b>e também melhora as unidades que você já tem</b> (veja o selo ⬆ em cada cartão).</div>`;
    const NW = 150, NH = 92, GX = 46, GY = 12;
    TRACKS.forEach(tr => {
      const ts = TECHS.filter(t => t.trk===tr.id), pos = {}, used = {};
      ts.slice().sort((p,q) => p.era-q.era).forEach(T => {
        let want = T.req && T.req.length ? Math.round(T.req.reduce((s,r) => s + (pos[r] ? pos[r].row : 0), 0)/T.req.length) : 0;
        const key = r => T.era+'|'+r; let row = want, step = 0;
        while (used[key(row)]){ step++; row = want + (step%2 ? Math.ceil(step/2) : -Math.ceil(step/2)); if (row < 0) { row = want + step; } }
        used[key(row)] = 1; pos[T.id] = {row, era:T.era};
      });
      const minRow = Math.min(...Object.values(pos).map(p => p.row)), maxRow = Math.max(...Object.values(pos).map(p => p.row));
      const px = T => 30 + (T.era-1)*(NW+GX), py = T => 24 + (pos[T.id].row-minRow)*(NH+GY);
      const Wd = 30 + 12*(NW+GX), Ht = 24 + (maxRow-minRow+1)*(NH+GY) + 6;
      const stateOf = T => (a.techs && a.techs[T.id]) ? 'done' : a.rtarget===T.id ? 'tgt' : Game.techErr(a, T) ? 'lock' : 'open';
      let lines = '', nodes = '', eras = '';
      for (let e = 1; e <= 12; e++) eras += `<div class='tera' style='left:${30+(e-1)*(NW+GX)}px;width:${NW}px'>${e}. ${ERAS[e].replace('Era ','').replace('da ','').replace('do ','')}</div>`;
      ts.forEach(T => { (T.req||[]).forEach(r => { const R = TECHBY[r], x1 = px(R)+NW, y1 = py(R)+NH/2, x2 = px(T), y2 = py(T)+NH/2, mx = (x1+x2)/2, st = stateOf(R)==='done' ? (stateOf(T)==='lock' ? 'ok' : 'on') : 'off';
        lines += `<path d="M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}" class="tl ${st}"/>`; }); });
      ts.forEach(T => { const st = stateOf(T), err = st==='done' ? '' : Game.techErr(a, T);
        nodes += `<div class="tnode2 ${st}" style="left:${px(T)}px;top:${py(T)}px;width:${NW}px;height:${NH}px" ${st==='open' ? `data-a="rtech" data-id="${T.id}"` : ''} title="${T.d}${T.ub?' — Melhora: '+ubText(T.ub):''}${err?' — '+err:''}">
          <div class="tn">${st==='done'?'✔':st==='tgt'?'🔬':T.ico} ${T.n}</div><div class="small muted">${st==='done'?'concluída':Game.techCostFor(a,T)+' pts'}${T.grp?' · 🔀 escolha uma':''}</div><div class="small tdesc">${T.d}</div>${T.ub ? `<div class="small ok" style="font-size:10px">⬆ ${ubText(T.ub)}</div>` : ''}</div>`; });
      h += `<h3>${tr.ico} ${tr.n}</h3><div class="tscroll"><div class="tcanvas" style="width:${Wd}px;height:${Ht}px">${eras}<svg width="${Wd}" height="${Ht}" class="tsvg">${lines}</svg>${nodes}</div></div>`;
    });
    h += '<div class="small muted">↔ Role para os lados: as eras avançam para a direita, caminhos paralelos ficam lado a lado e as linhas ligam cada pré-requisito à tecnologia que ele libera. 🔀 = doutrinas excludentes (escolher uma bloqueia as outras).</div>';
    return h;
  }
  /* ----- Visão geral estratégica ----- */
  function qliHtml(a){
    const q = Game.qualityIndex(a), NM = {seg:['🛡️','Segurança'], sau:['🏥','Saúde'], edu:['🎓','Educação'], eco:['💰','Economia'], lib:['🕊️','Liberdade'], amb:['🌳','Meio ambiente']};
    const pq = Game.peopleQ(a), rm = Game.riskMult(a), mig = a.mig || 0;
    const all = Game.liveActors().map(x => ({id:x.id, t:Game.qualityIndex(x).total})).sort((p,r) => r.t-p.t), rank = all.findIndex(x => x.id===a.id)+1;
    const col = v => v>=65 ? 'var(--ok)' : v>=40 ? 'var(--ac)' : 'var(--bad)';
    return `<h3>🌐 Índice de qualidade do país</h3><div class="card"><div class="row"><div class="grow"><div class="l">Nota geral</div><div class="v" style="color:${col(q.total)}">${q.total.toFixed(0)} <small>/ 100</small></div></div><div class="small muted">#${rank} de ${all.length} no mundo</div></div>
      ${Object.keys(NM).map(k => `<div class="small">${NM[k][0]} ${NM[k][1]} <b style="color:${col(q.sub[k])}">${q.sub[k].toFixed(0)}</b></div>${bar(q.sub[k],100,col(q.sub[k]))}`).join('')}
      <div class="small muted">Junta segurança (estabilidade, guerras, polícia), saúde, educação (tecnologia e gastos), economia (renda por pessoa, crescimento, inflação), liberdade (regime e leis) e meio ambiente. Os gastos públicos mudam as notas.</div><div class="small">🫂 Bem-estar do povo (segurança, saúde, educação): <b>${pq.toFixed(0)}</b> → risco de golpe e secessão ×${rm.toFixed(2)}; aprovação ${a._qa>=0?'+':''}${(a._qa||0).toFixed(1)}; peso nas eleições. Liberdade e segurança também mexem na opinião das outras nações. 🧳 Migração (último ciclo): <b class="${mig>=0?'ok':'bad'}">${mig>=0?'+':'−'}${Math.round(Math.abs(mig)/1000)} mil</b>. A nota de economia não alimenta nada disso, para evitar ciclo.</div></div>
    <div class="small">🏛️ Consolidação do regime: <b>${Math.round(a.cons===undefined?40:a.cons)}/100</b> ${bar(a.cons===undefined?40:a.cons,100,'#8e7cc3')}<span class="small muted">Sobe com anos de estabilidade e aprovação; cai em guerras e ao trocar de regime. Regimes consolidados sofrem menos golpes.</span></div>`;
  }
  function tabVisao(a){
    Game.recalc(a); const c = a.c, inc = Math.max(.01, c.inc), alerts = [];
    if (a.treasury < 0) alerts.push(['bad', `💸 Tesouro negativo (${fmt(a.treasury)}). Corte gastos ou peça empréstimo.`]);
    if (c.upkeep > inc*.3) alerts.push(['bad', `🪖 Exército caro: manutenção ${Math.round(c.upkeep/inc*100)}% da receita.`]);
    if (a.infl > .08) alerts.push(['bad', `📈 Inflação alta (${(a.infl*100).toFixed(1)}%).`]); if (a.infl < -.005) alerts.push(['bad', `📉 Deflação (${(a.infl*100).toFixed(1)}%).`]);
    if (a.stab < 40) alerts.push(['bad', `❤️ Estabilidade baixa (${Math.round(a.stab)}).`]);
    if (a.prov.some(p => PM[p].c!==a.id) && a.stab < 45) alerts.push(['bad', '🏴 Risco de secessão nos territórios anexados.']);
    const sh = Object.keys(a.short||{}); if (sh.length) alerts.push(['bad', `📦 Falta de ${sh.map(r => RESOURCES[r].ico+' '+RESOURCES[r].n).join(', ')}.`]);
    const ev = (G.events[a.id]||[]).length; if (ev) alerts.push(['gold', `📨 ${ev} decisão(ões) pendente(s).`]);
    if (a.calls.length) alerts.push(['gold', '🤝 Convocação de aliados aguardando resposta (aba Militar).']);
    if (G.coal && G.coal.on){ if (G.coal.target===a.id) alerts.push(['bad', `🌐 COALIZÃO MUNDIAL contra você: ${G.coal.members.length} nações (${G.coal.members.slice(0,4).map(x => Game.nm(x)).join(', ')}…) sancionam e podem atacar. Baixe a infâmia e faça aliados.`]); else if (G.coal.members.includes(a.id)) alerts.push(['gold', `🌐 Você integra a coalizão contra ${Game.nm(G.coal.target)}.`]); else alerts.push(['muted', `🌐 Coalizão mundial contra ${Game.nm(G.coal.target)} (${G.coal.members.length} membros).`]); }
    else if (G.heg && G.heg.id===a.id && G.heg.share > .13) alerts.push(['gold', `👑 Você domina o cenário (${Math.round(G.heg.share*100)}% do peso mundial): acima de 16% o mundo forma uma coalizão contra você.`]);
        if (a.cargo === 'interino') alerts.push(['bad', '📉 Governo interino: guerras abalam a estabilidade e a diplomacia ficou mais difícil. Suba a aprovação (acima de 40) e a estabilidade para recuperar o cargo pleno.']); else if (a.cargo === 'forte') alerts.push(['gold', '🌟 Governo fortalecido: bônus de diplomacia e arrecadação enquanto a aprovação ficar alta.']);
    { const nem = G.nem && G.nem[a.id]; if (nem && G.actors[nem]) alerts.push(['gold', `🎯 Sua nêmesis: ${G.actors[nem].name} — ${Game.atWar(a.id, nem) ? 'em guerra com você' : 'vigia e espiona você'}.`]);
      Object.values(G.actors).filter(x => x.prep && x.prep.t===a.id).forEach(x => alerts.push(['bad', `⚠️ ${x.name} concentra tropas contra você (declaração em ~${x.prep.left} mês(es)).`])); }
    if (!a.rtarget) alerts.push(['gold', '🔬 Nenhuma pesquisa em andamento.']); if (!a.projq && a.treasury > inc*14) alerts.push(['muted', '🏛️ Caixa folgado: considere um projeto nacional.']);
    const wars = Game.warsOf(a.id), pw = Game.power(a);
    const threats = Game.liveActors().filter(x => x.id!==a.id && !x.vassalOf).map(x => { const hostile = Game.atWar(a.id, x.id), near = a.prov.reduce((m,p) => Math.min(m, x.prov.reduce((mm,q) => Math.min(mm, Game.pdist(p,q)), 99)), 99);
      const lv = Game.intel(a.id, x.id); return {x, hostile, near, lv, ratio:(lv>=2 ? Game.power(x) : lv===1 ? fuzz(Game.power(x), x.id) : 0)/Math.max(1,pw), op:Game.opinion(x.id, a.id)}; })
      .filter(t => t.hostile || (t.lv >= 1 && t.near < 14 && (t.op < -20 || t.ratio > 1.2))).sort((p,q) => (q.hostile-p.hostile) || (q.ratio-p.ratio)).slice(0,6);
    const ep = a.goal ? Game.endingProgress(a.id) : null, T = a.rtarget ? TECHBY[a.rtarget] : null;
    return `<h3>🧭 Visão geral — ${a.name}</h3>
    <div class="grid"><div class="card"><div class="l">Saldo mensal</div><div class="v ${balance(a)>=0?'ok':'bad'}">${balance(a)>=0?'+':'−'}${fmt(Math.abs(balance(a)))}</div><div class="small muted">tesouro ${fmt(a.treasury)}</div></div>
      <div class="card"><div class="l">Crescimento / inflação</div><div class="v">${pc(c.growth)} <small>· ${(a.infl*100).toFixed(1)}%</small></div><div class="small muted">juros ${tenths(a.cb.rate)}</div></div>
      <div class="card"><div class="l">Poder militar</div><div class="v">${Math.round(pw).toLocaleString('pt-BR')}</div><div class="small muted">${Math.round(c.pts)} pts · sustentável ${c.upkeep<=inc*.3?'sim':'<span class="bad">não</span>'}</div></div>
      <div class="card"><div class="l">Estabilidade / aprovação</div><div class="v">${Math.round(a.stab)} <small>· ${Math.round(a.appr)}%</small></div></div></div>
    ${qliHtml(a)}
    <h3>⚠️ Alertas</h3>${alerts.length ? alerts.map(x => `<div class="small ${x[0]}">${x[1]}</div>`).join('') : '<div class="small ok">Tudo sob controle.</div>'}
    <h3>🔬 Pesquisa e projeto</h3>
    <div class="card"><div class="small">${T ? `Pesquisando <b>${T.ico} ${T.n}</b>: ${Math.round(a.rp||0)}/${Game.techCostFor(a,T)}` : '<span class="gold">Sem pesquisa em andamento.</span>'} <a href="#" data-a="tab" data-t="pesquisa">abrir árvore</a></div>
      <div class="small">${a.projq ? `🏛️ Projeto: <b>${WONDERS[a.projq.id].ico} ${WONDERS[a.projq.id].n}</b> — ${a.projq.left} mês(es)` : 'Sem projeto nacional em obras.'} <a href="#" data-a="tab" data-t="nacao">ver projetos</a></div>
      <div class="small muted">Tecnologia ${a.tech.toFixed(2)} · ${Object.keys(a.techs||{}).length} tecnologias · ${Object.keys(a.proj||{}).length} projetos concluídos</div></div>
    <h3>⚔️ Guerras e ameaças</h3>
    ${wars.length ? wars.map(w => `<div class="small">⚔️ ${Game.nm(w.leadA)} × ${Game.nm(w.leadD)} — placar ${w.score>0?'+':''}${Math.round(w.score)} · ${G.turn-w.start} meses</div>`).join('') : '<div class="small ok">Em paz.</div>'}
    ${threats.filter(t => !t.hostile).map(t => `<div class="small"><span class="${t.ratio>1.2?'bad':'muted'}">🎯 ${t.x.name}</span>: poder ${t.lv>=2 ? '×'+t.ratio.toFixed(1) : '≈ ×'+t.ratio.toFixed(1)} do seu · ${Math.round(t.near)}° de distância · opinião ${Math.round(t.op)}</div>`).join('')}
    ${ep && ep.frac !== undefined ? `<h3>🏆 Objetivo</h3><div class="small">${(Game.endingDef(a.goal)||{}).nome||''}: <b>${Math.round(Math.min(1,ep.frac)*100)}%</b></div>${bar(Math.min(1,ep.frac)*100,100,'var(--ac)')}` : ''}`;
  }
  /* ----- Economia ----- */
  const tenths = v => (v*100).toFixed(1).replace('.',',')+'%';
  function ecoSliders(a){
    const row = (key, lab, tip, val, max, extra) => `<div class="sl eco" title="${tip}"><label>${lab}</label><input type="range" min="0" max="${Math.round(max*1000)}" value="${Math.round(val*1000)}" data-sl="${key}" data-sc="1000"><output>${tenths(val)}</output><span class="est" id="st_${key.replace('.','_')}">${extra||''}</span></div>`;
    return T_ORDER.map(k => { const T = TAXES[k], dk = FISC.dK(a,k);
      return row('tx.'+k, T.ico+' '+T.n, T.d_, a.tx[k], T.max, `<small class="${dk>.003?'bad':dk<-.003?'ok':'muted'}">rende ${tenths(T.w*a.tx[k])} do PIB</small>`); }).join('');
  }
  const spStatus = (a,k) => { const U = SPENDS[k]; if (!U.need) return `<small class="muted">${a.sp[k]>0?'ativo':'desligado'}</small>`; const e = FISC.e(a,k), r = a.sp[k]/FISC.need(a,k);
    return `<small class="${e<-.08?'bad':e>.08?'ok':'muted'}">${e<-.08?'⚠ abaixo do necessário':e>.08?'✔ acima do necessário':'adequado'} (${Math.round(r*100)}%)</small>`; };
  function ecoTop(a){
    const c = a.c, F = a.fin || {inc:c.inc, pub:FISC.pubTotal(a)*c.inc, tech:a.bud.tech*c.inc, inv:a.bud.inv*c.inc, upk:c.upkeep, adm:adminOf(a), drain:0, trade:0}, bal = balance(a), lab = FISC.label(a.infl);
    const exp = F.pub + F.tech + F.inv + F.upk + F.adm;
    return `<div class="grid">
      <div class="card" data-tips="inc"><div class="l">Receita / mês</div><div class="v" data-cnt="eco_inc" data-v="${c.inc}" data-pre="US$ ">US$ ${fmt(c.inc)}</div><div class="small muted">impostos ${tenths(a.tax)} do PIB${FISC.yieldF(a)<.99?' · <span class="bad">evasão '+Math.round((1-FISC.yieldF(a))*100)+'%</span>':''}</div></div>
      <div class="card" data-tips="net"><div class="l">Saldo / mês</div><div class="v ${bal>=0?'ok':'bad'}">${bal>=0?'+':'−'}${fmt(Math.abs(bal))}</div><div class="small muted">despesas ${fmt(exp)} · tesouro ${fmt(a.treasury)}</div></div>
      <div class="card" data-tips="infl"><div class="l">Inflação</div><div class="v ${lab[1]}">${(a.infl*100).toFixed(1)}%</div><div class="small muted">${lab[0]}</div></div>
      <div class="card" data-tips="growth"><div class="l">Crescimento</div><div class="v ${c.growth>=0?'ok':'bad'}">${c.growth>=0?'▲':'▼'} ${pc(c.growth)}</div><div class="small muted">juros ${tenths(a.cb.rate)}</div></div></div>`;
  }
  function tabEconomia(a){
    Game.recalc(a); const g = GOVS[a.gov];
    const sp = S_ORDER.map(k => { const U = SPENDS[k];
      return `<div class="sl eco" title="${U.d_}"><label>${U.ico} ${U.n}</label><input type="range" min="0" max="${Math.round(U.max*1000)}" value="${Math.round(a.sp[k]*1000)}" data-sl="sp.${k}" data-sc="1000"><output>${tenths(a.sp[k])}</output><span class="est" id="st_sp_${k}">${spStatus(a,k)}</span></div>`; }).join('');
    return `<div id="ecoTop">${ecoTop(a)}</div>
    <h3>Pacotes rápidos</h3>
    <div class="row" style="flex-wrap:wrap">${Object.keys(FISC.presets).map(k => `<button class="small" data-a="fpre" data-n="${k}" title="${FISC.presets[k].d}">${FISC.presets[k].n}</button>`).join('')}</div>
    <h3>💰 Impostos <small class="muted">(teto do regime: ${tenths(g.taxmax)} do PIB)</small></h3>
    ${ecoSliders(a)}
    <div class="small muted">Cada imposto pesa diferente na estabilidade, no crescimento e nos preços. Acima de 36% do PIB aparece evasão fiscal.</div>
    <h3>🏛️ Gastos públicos <small class="muted">(% da receita)</small></h3>
    ${sp}
    <div class="small">Total em serviços: <b id="spTot">${tenths(FISC.pubTotal(a))}</b> da receita. Cortar abaixo do <i>necessário</i> (que cresce com a renda e o envelhecimento) piora estabilidade e crescimento; gastar acima rende cada vez menos.</div>
    <h3>🔬 Pesquisa e 🏗️ Investimento</h3>
    <div class="sl eco"><label>🔬 Pesquisa</label><input type="range" min="0" max="300" value="${Math.round(a.bud.tech*1000)}" data-sl="tech" data-sc="1000"><output>${tenths(a.bud.tech)}</output></div>
    <div class="sl eco"><label>🏗️ Investimento</label><input type="range" min="0" max="300" value="${Math.round(a.bud.inv*1000)}" data-sl="inv" data-sc="1000"><output>${tenths(a.bud.inv)}</output></div>
    <h3>🏦 Banco central</h3>
    <div class="sl eco" title="Juros altos esfriam a inflação mas freiam o crescimento e encarecem a dívida. Juros baixos estimulam, mas aquecem os preços."><label>Taxa de juros</label><input type="range" min="0" max="250" value="${Math.round(a.cb.rate*1000)}" data-sl="cb.rate" data-sc="1000"><output>${tenths(a.cb.rate)}</output></div>
    <div class="sl eco" title="Imprimir dinheiro: a cada mês entra essa fração da receita no caixa, mas a inflação dispara."><label>🖨️ Imprimir moeda</label><input type="range" min="0" max="300" value="${Math.round(a.cb.print*1000)}" data-sl="cb.print" data-sc="1000"><output>${tenths(a.cb.print)}</output></div>
    ${bankPanel(a)}
    ${loanHtml(a)}
    <div class="small muted">Meta: inflação entre 1% e 4,5%. Acima de 5% o povo reclama; acima de 8% o crescimento sofre; deflação (preços caindo) trava consumo e encarece as dívidas. Corte juros e use subsídios contra a deflação; suba juros, pare de imprimir e corte déficits contra a inflação.</div>`;
  }
  function histChart(a){
    const h = a.ih || []; if (h.length < 3) return '<div class="small muted">O histórico aparece depois de alguns meses de jogo.</div>';
    const W = 300, H = 90, line = (i, col, lo, hi) => `<polyline fill="none" stroke="${col}" stroke-width="1.6" points="${h.map((r,k) => (k/(h.length-1)*W).toFixed(1)+','+(H-4-(Math.max(lo,Math.min(hi,r[i]))-lo)/(hi-lo||1)*(H-8)).toFixed(1)).join(' ')}"/>`;
    const inf = h.map(r => r[0]), tr = h.map(r => r[1]), rt = h.map(r => r[2]);
    const rg = arr => [Math.min(...arr), Math.max(...arr)];
    const [il, ih] = rg(inf), [tl, th] = rg(tr), [rl, rh] = rg(rt);
    return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:420px;background:#0e1822;border-radius:6px">${line(0,'#e0b44a',il,ih)}${line(1,'#5db3c9',tl,th)}${line(2,'#d9473f',rl,rh)}</svg>
      <div class="small"><span style="color:#e0b44a">━ inflação ${il.toFixed(1)}…${ih.toFixed(1)}%</span> · <span style="color:#5db3c9">━ tesouro/dívida ${fmt(tl)}…${fmt(th)}</span> · <span style="color:#d9473f">━ juros ${rl.toFixed(1)}…${rh.toFixed(1)}%</span></div>`;
  }
  function loanHtml(a){
    const ls = a.loans || [], cd = a.cd.loan || 0, allies = Game.liveActors().filter(x => x.id!==a.id && (Game.hasTr('alliance', a.id, x.id) || Game.opinion(x.id, a.id) >= 30)).sort((x,y) => y.treasury-x.treasury).slice(0,5);
    return `<div class="card" style="margin:8px 0"><div class="small">💳 <b>Empréstimos</b> ${ls.length ? '— em andamento: '+ls.map(l => `${l.from==='fmi'?'FMI':Game.nm(l.from)} (${fmt(l.pay)}/mês · ${l.left} meses)`).join(', ') : '— nenhum'}${cd?` · <span class="muted">novo pedido em ${cd} meses</span>`:''}</div>
      <div class="row" style="flex-wrap:wrap;margin-top:5px"><button class="small" data-a="loan" data-l="fmi" ${cd?'disabled':''} title="6 meses de receita; devolve 120% em 24 parcelas; impõe austeridade e −3 de estabilidade">🏦 Pedir ao FMI</button>${allies.map(x => `<button class="small" data-a="loan" data-l="${x.id}" ${cd?'disabled':''} title="Empréstimo com 10% de juros (caixa do credor: ${fmt(x.treasury)})">🤝 ${x.name}</button>`).join('')}</div></div>`;
  }
  function bankPanel(a){
    const t = a.itarget === undefined ? a.infl : a.itarget, r = a.cb.rate, pos = r > .05 ? '🔒 apertando (juros altos)' : r < .03 ? '🔓 afrouxando (juros baixos)' : '⚖️ neutra';
    return `<div class="card" style="margin:8px 0"><div class="small">🏦 <b>Banco central</b> — postura ${pos}${a.cb.print>0?' · 🖨️ imprimindo '+tenths(a.cb.print)+' da receita/mês':''}<br>Inflação atual <b class="${FISC.label(a.infl)[1]}">${(a.infl*100).toFixed(1)}%</b> · meta do mês (para onde os preços tendem) <b>${(t*100).toFixed(1)}%</b> · juros <b>${tenths(r)}</b>${a.human<0?'':' · a IA do banco só atua nos países controlados por bots'}</div><div style="margin-top:6px">${histChart(a)}</div></div>`;
  }
  function ecoUpdate(a){
    const t = $('#ecoTop'); if (t) t.innerHTML = ecoTop(a);
    S_ORDER.forEach(k => { const e = $('#st_sp_'+k); if (e) e.innerHTML = spStatus(a,k); });
    T_ORDER.forEach(k => { const e = $('#st_tx_'+k); if (e){ const dk = FISC.dK(a,k); e.innerHTML = `<small class="${dk>.003?'bad':dk<-.003?'ok':'muted'}">rende ${tenths(TAXES[k].w*a.tx[k])} do PIB</small>`; const inp = e.parentNode.querySelector('input'); if (inp && +inp.value !== Math.round(a.tx[k]*1000)){ inp.value = Math.round(a.tx[k]*1000); inp.nextElementSibling.textContent = tenths(a.tx[k]); } } });
    const tt = $('#spTot'); if (tt) tt.textContent = tenths(FISC.pubTotal(a));
  }

  /* ----- Nação ----- */
  function programsHtml(a){
    let h = `<h3>🏛️ Programas nacionais</h3><div class="small muted">Grandes programas, como o nuclear: exigem um prédio próprio e muito dinheiro, e dão um poder que nada mais dá.</div><div class="list">`;
    for (const id in Game.PROGRAMS){ const P = Game.PROGRAMS[id], done = a.prgDone && a.prgDone[id], run = a.prg && a.prg[id], err = Game.progErr(a, id);
      h += `<div class="card small"><div class="row"><span class="grow"><b>${P.ico} ${P.n}</b> ${done ? '<span class="ok">✔ concluído</span>' : run ? `<span class="gold">⏳ ${run} meses</span>` : ''}</span>${!done && !run ? `<button class="small" data-a="prog" data-id="${id}" title="${err.replace(/"/g,'')}">Iniciar (${fmt(a.inc*P.cost)}) <span class="${err?'bad':'ok'}">${err?'✘':'✔'}</span></button>` : ''}</div><div class="muted">${P.d}${P.inf ? ` · infâmia +${P.inf}` : ''}</div>${!done && !run && err ? `<div class="bad">${err}</div>` : ''}</div>`; }
    return h + '</div>';
  }
  function projHtml(a){
    const q = a.projq;
    return `<h3>🏛️ Projetos nacionais</h3>${q ? `<div class="law on"><div class="n">${WONDERS[q.id].ico} ${WONDERS[q.id].n} — em obras, ${q.left} mês(es)</div></div>` : ''}
    <div class="small muted">Monumentos e megaprojetos custam muitos meses de receita e dão bônus permanentes. Um de cada vez.</div>
    ${Object.keys(WONDERS).map(k => { const W = WONDERS[k], done = a.proj && a.proj[k], cost = Math.max(.1, a.inc*W.cost);
      return `<div class="law ${done?'on':''}"><div class="row"><div class="grow"><div class="n">${W.ico} ${W.n} ${done?'<span class="ok small">● concluído</span>':''}</div><div class="d">${W.d} · tecnologia ${W.tech} · ${W.time} meses</div></div>${done?'':`<button class="small ${q||a.tech<W.tech||a.treasury<cost?'':'good'}" data-a="proj" data-k="${k}" ${q||a.tech<W.tech?'disabled':''}>${fmt(cost)}</button>`}</div></div>`; }).join('')}`;
  }
  function tabNacao(a){
    Game.recalc(a); const c = a.c, g = GOVS[a.gov], bal = balance(a);
    const provs = a.prov.slice().sort((x,y)=>G.prov[y].gdp-G.prov[x].gdp);
    let h = `<div class="hd">${flag(a)}<div><div class="t">${a.name}</div><div class="s">${g.ico} ${g.nome} · Capital: ${PM[a.capP].n}</div></div></div>
    <div class="grid">
      <div class="card" data-tips="growth"><div class="l">PIB</div><div class="v">US$ ${fmt(c.gdp)}</div><div class="small ${c.growth>=0?'ok':'bad'}">${c.growth>=0?'▲':'▼'} ${pc(c.growth)} ao ano</div></div>
      <div class="card"><div class="l">População</div><div class="v">${fmtPop(c.pop)}</div><div class="small muted">PIB per capita US$ ${Math.round(c.gpc).toLocaleString('pt-BR')}</div></div>
      <div class="card" data-tips="net"><div class="l">Tesouro</div><div class="v ${a.treasury<0?'bad':''}" data-cnt="nac_tre" data-v="${a.treasury}" data-pre="US$ ">US$ ${fmt(a.treasury)}</div><div class="small ${bal>=0?'ok':'bad'}">${bal>=0?'+':'−'}${fmt(Math.abs(bal))} por mês</div></div>
      <div class="card" data-tips="infl"><div class="l">Inflação</div><div class="v ${FISC.label(a.infl)[1]}">${(a.infl*100).toFixed(1)}% <small>/ano</small></div><div class="small muted">${FISC.label(a.infl)[0]} · juros ${(a.cb.rate*100).toFixed(1)}%</div></div>
      <div class="card" data-tips="inc"><div class="l">Receita mensal</div><div class="v">US$ ${fmt(c.inc)}</div><div class="small muted">Corrupção ${Math.round(c.corr*100)}%</div></div>
      <div class="card" data-tips="stab"><div class="l">Estabilidade</div><div class="v" style="color:${colStab(a.stab)}">${Math.round(a.stab)}</div>${bar(a.stab,100,colStab(a.stab))}</div>
      <div class="card"><div class="l">Aprovação do governo</div><div class="v" style="color:${colStab(a.appr)}">${Math.round(a.appr)}%</div>${bar(a.appr,100,colStab(a.appr))}</div>
      <div class="card" data-tips="tech"><div class="l">Tecnologia</div><div class="v">${a.tech.toFixed(2)} <small>/ 10</small></div>${bar(a.tech,10)}</div>
      <div class="card" data-tips="infamy"><div class="l">Infâmia / Traição</div><div class="v ${a.infamy>30?'bad':''}">${Math.round(a.infamy)} <small>· traições ${a.traitor.toFixed(1)}</small></div>${bar(a.infamy,100,'var(--bad)')}</div>
    </div>
    <h3>Orçamento do Estado</h3>
    <div class="small">Impostos <b>${Math.round(a.tax*100)}%</b> do PIB · serviços públicos <b>${Math.round(FISC.pubTotal(a)*100)}%</b> da receita · pesquisa <b>${Math.round(a.bud.tech*100)}%</b> · investimento <b>${Math.round(a.bud.inv*100)}%</b> · inflação <b class="${FISC.label(a.infl)[1]}">${(a.infl*100).toFixed(1)}%</b> · juros <b>${(a.cb.rate*100).toFixed(1)}%</b></div>
    <div class="row" style="flex-wrap:wrap;margin-top:6px"><button class="primary" data-a="tab" data-t="economia">💹 Abrir painel de Economia</button></div>
    <div class="small muted">Tropas custam ${fmt(c.upkeep)}/mês. O saldo vai ao tesouro, com o qual você <b>constrói</b> e <b>recruta</b>.</div>
    <div class="row" style="flex-wrap:wrap;margin-top:8px"><button class="primary" data-a="scrB">🏗️ Tela de construções</button><button class="primary" data-a="scrT">🪖 Tela de tropas</button></div>
    ${projHtml(a)}
    ${programsHtml(a)}
    <h3>Ações rápidas</h3>
    <div class="row" style="flex-wrap:wrap">
      <button class="small" data-a="act" data-n="propaganda" title="Custa 1 mês de receita">📢 Propaganda (+5 estab.)</button>
      <button class="small" data-a="act" data-n="infra" title="Custa 3 meses de receita">🏗️ Infraestrutura</button>
      <button class="small" data-a="act" data-n="mobilizar" title="Custa 1,5 mês de receita">🚩 Mobilizar tropas</button>
      <button class="small" data-a="act" data-n="nuclear">☢️ ${a.nprog>0?'Programa nuclear ('+a.nprog+'m)':'Programa nuclear'}</button>
    </div>
    <h3>Províncias (${a.prov.length})</h3><div class="list">${provs.slice(0,12).map(t => `<div style="cursor:pointer" data-a="sel" data-id="${t}"><span class="grow">${PM[t].n}${t===a.capP?' <span class="gold">★</span>':''} <span class="small">${G.prov[t].b.map(b=>BUILDINGS[b].ico).join('')}</span></span><span class="muted small">${fmt(G.prov[t].gdp*Game.pmult(t))}</span></div>`).join('')}${provs.length>12?`<div class="muted small">… e mais ${provs.length-12} (veja a tela de construções)</div>`:''}</div>`;
    const vs = Game.liveActors().filter(x => x.vassalOf===a.id);
    if (vs.length) h += `<h3>Vassalos</h3><div class="list">${vs.map(v=>`<div><span class="grow">${v.name}</span><button class="small" data-a="sel" data-id="${v.capP}">Ver</button></div>`).join('')}</div>`;
    if (a.vassalOf) h += `<p class="bad">Você é vassalo de ${Game.nm(a.vassalOf)}: paga 20% da receita.</p>`;
    if (a.tm.length) h += `<h3>Efeitos temporários</h3><div class="chips">${a.tm.map(t => `<span>${t.why}: ${t.k} ${t.v>0?'+':''}${(t.v*100).toFixed(1)}% (${t.left}m)</span>`).join('')}</div>`;
    return h;
  }

  function leaderCard(a, r){
    const l = a.leaders[r];
    const tr = l.traits.map(t => `<span title="${Object.entries(TRAITS[t].fx).map(([k,v])=>k+' '+(v>0?'+':'')+v).join(', ')}">${TRAITS[t].nome}</span>`).join('');
    const rn = r==='exec' ? 'Poder Executivo' : r==='leg' ? 'Poder Legislativo' : r==='jud' ? 'Poder Judiciário' : ROLES[r].nome;
    return `<div class="card" style="margin:6px 0"><div class="row"><div class="grow"><div class="small muted">${rn}</div>
      <div style="font-weight:600">${Game.titleOf(a,r)} ${l.name}</div><div class="chips">${tr}<span>${Math.round(l.age)} anos</span></div></div>
      <div style="width:120px"><div class="small muted">Lealdade ${l.loyal}</div>${bar(l.loyal,100)}</div>
      ${r!=='exec'?`<div style="display:flex;flex-direction:column;gap:3px"><button class="small" data-a="act" data-n="demitir" data-r="${r}">Substituir</button><button class="small" data-a="act" data-n="subornar" data-r="${r}">Comprar lealdade</button></div>`:''}</div></div>`;
  }

  /* ----- Militar ----- */
  function sustHtml(a){
    const c = a.c, inc = Math.max(.01, c.inc), pp = c.upkeep > 0 && c.pts > 0 ? c.upkeep/(c.pts + (c.upx||0)) : 0;
    const sust = pp > 0 ? inc*.30/pp : c.pts, r = c.pts/Math.max(1,sust), rm = c.pts/Math.max(1,c.manCap), cond = MIL.armyCond(a), up = c.upkeep/inc;
    const lvl = Math.max(r, rm*.9), col = lvl < .8 ? 'var(--ok)' : lvl < 1.05 ? 'var(--ac)' : 'var(--bad)';
    const msg = a.treasury < -inc*4 ? '🔴 Espiral de dívida: o Estado já está cortando unidades.' : lvl >= 1.05 ? '🟠 Superextensão: o exército custa mais do que a economia aguenta.' : lvl >= .8 ? '🟡 Perto do limite sustentável.' : '🟢 Sustentável.';
    return `<h3>🩺 Sustentabilidade militar</h3><div class="card"><div class="small">${msg}</div>${bar(Math.min(150,lvl*100), 150, col)}
      <div class="small muted">Pontos ${Math.round(c.pts)} · sustentável pela receita (≤30%) ~${Math.round(sust)} · mão de obra ${Math.round(c.manCap)} · manutenção ${fmt(c.upkeep)}/mês (${Math.round(up*100)}% da receita)${c.upx>.05?` · <b>+${fmt(c.upx*(c.upkeep/Math.max(.01,c.pts+c.upx)))} por tropas longe de casa</b>`:''}</div>
      <div class="small">Condição do exército: <b class="${cond.f<.97?'bad':'ok'}">×${cond.f.toFixed(2)}</b>${cond.parts.map(p => ` · <span class="bad">${p[0]} ${Math.round(p[1]*100)}%</span>`).join('') || ' · <span class="ok">sem penalidades</span>'}</div>
      <div class="small muted">Rações: cada soldado come mais que um civil; se faltar comida, as tropas lutam pior. Tropas muito longe da capital custam mais e atacam com menos eficácia. Guerra longa sem recrutar reforços gasta a tropa.</div></div>`;
  }
  function tabMilitar(a){
    const c = a.c, ut = myUnitTotals(a);
    const rank = Game.liveActors().sort((x,y)=>Game.power(y)-Game.power(x));
    const pos = rank.findIndex(x=>x.id===a.id)+1;
    let h = sustHtml(a) + `<h3>Forças armadas</h3><div class="grid">
      <div class="card"><div class="l">Unidades</div><div class="v">${ut.n.toLocaleString('pt-BR')}</div><div class="small muted">${Math.round(c.pts)} pontos · limite ${Math.round(c.manCap)}</div></div>
      <div class="card"><div class="l">Poder militar</div><div class="v">${Math.round(Game.power(a)).toLocaleString('pt-BR')}</div><div class="small muted">#${pos} do mundo</div></div>
      <div class="card"><div class="l">Tecnologia militar</div><div class="v">${a.tech.toFixed(2)}</div><div class="small muted">+${Math.round((a.tech-1)*12)}% de eficácia em combate</div></div>
      <div class="card"><div class="l">🚀 Mísseis</div><div class="v">${MIS_ORDER.reduce((s,m)=>s+(a.mis[m]||0),0)}</div><div class="small muted">☢️ ${a.mis.nuclear||0} nucleares${a.nprog>0?' · programa '+a.nprog+'m':''}</div></div>
      <div class="card"><div class="l">Manutenção</div><div class="v">${fmt(c.upkeep)}/m</div><div class="small muted">preço por ponto: ${fmt(c.pp)}</div></div>
      <div class="card"><div class="l">Cansaço de guerra</div><div class="v ${a.wear>40?'bad':''}">${Math.round(a.wear)}</div>${bar(a.wear,100,'var(--bad)')}</div></div>
    <div class="chips" style="margin-top:6px">${UNIT_ORDER.filter(t=>ut.t[t]).map(t=>`<span data-tipu="${t}">${UNITS[t].ico} ${ut.t[t]}</span>`).join('')||'<span>Sem tropas</span>'}</div>
    <div class="row" style="margin-top:8px"><button class="primary" data-a="scrT">🪖 Tela de tropas</button><button data-a="scrB">🏗️ Construções</button></div>`;
    if (a.calls.length){
      h += `<h3>📯 Convocações de aliados</h3>`;
      a.calls.forEach((cl,i) => { const w = G.wars.find(x=>x.id===cl.war); if (!w) return;
        h += `<div class="war"><b>${Game.nm(cl.from)}</b> pede sua ajuda ${cl.side==='def'?'contra a agressão de':'na guerra contra'} <b>${Game.nm(cl.side==='def'?w.leadA:w.leadD)}</b>.
        <div class="row"><button class="small danger" data-a="call" data-i="${i}" data-j="1">Entrar na guerra</button><button class="small" data-a="call" data-i="${i}" data-j="0">Recusar (honra −)</button></div></div>`; });
    }
    const ws = Game.warsOf(a.id);
    h += `<h3>Guerras (${ws.length})</h3>`;
    if (!ws.length) h += `<p class="muted">Você está em paz. Selecione uma província inimiga e use <b>Alvo</b> para declarar guerra; depois mova tropas até a fronteira e ataque.</p>`;
    ws.forEach(w => {
      const sc = w.score; const col = n => G.actors[n] ? G.actors[n].name : '—';
      h += `<div class="war"><b>${col(w.leadA)}</b> ⚔️ <b>${col(w.leadD)}</b> <span class="muted small">(${w.n} meses)</span>
        <div class="small">Atacantes: ${w.att.map(col).join(', ')}<br>Defensores: ${w.def.map(col).join(', ')}</div>
        <div class="score"><i style="${sc>=0?`left:50%;width:${sc/2}%;background:#e5584f`:`right:50%;width:${-sc/2}%;background:#4a9be0`}"></i><b></b></div>
        <div class="small muted">← defensores · placar ${Math.round(sc)} · atacantes → (a guerra termina em ±100: tome províncias, principalmente a capital)</div>
        ${(w.leadA===a.id||w.leadD===a.id)?`<div class="row"><button class="small" data-a="peace" data-w="${w.id}">🕊️ Propor paz</button></div>`:'<div class="small muted">Só o líder do lado negocia a paz.</div>'}
        ${w.pending?'<div class="gold small">⏳ Aguardando você decidir os termos de paz.</div>':''}</div>`;
    });
    h += `<h3>Maiores potências militares</h3><div class="small muted">❓ = sem informação (fronteira, aliança, guerra, espionagem ou reconhecimento revelam números exatos).</div><div class="list">${rank.slice(0,10).map((x,i)=>`<div><span style="width:22px" class="muted">${i+1}</span><span class="grow">${x.name}</span><span class="muted small">${powTxt(x)} ${intelOf(x.id)>=2 && x.mis&&x.mis.nuclear?'☢️'+x.mis.nuclear:''}</span></div>`).join('')}</div>`;
    return h;
  }

  /* ----- Alvo (nação) ----- */
  function tabAlvo(a){
    const T = selActor();
    if (!T) return '<p class="muted">Clique em uma província no mapa para ver a nação dona e agir (diplomacia, guerra, espionagem).</p>';
    Game.recalc(T);
    const mine = a && T.id===a.id;
    const ut = myUnitTotals(T);
    let h = `<div class="hd">${flag(T)}<div><div class="t">${T.name}</div><div class="s">${GOVS[T.gov].ico} ${GOVS[T.gov].nome}${T.id!==G.prov[S.sel].c?` · província de ${CM[G.prov[S.sel].c].name}`:''}</div></div></div>`;
    if (T.vassalOf) h += `<div class="small gold">Vassalo de ${Game.nm(T.vassalOf)}</div>`;
    h += `<div class="grid">
      <div class="card"><div class="l">PIB</div><div class="v">${fmt(T.c.gdp)}</div></div>
      <div class="card"><div class="l">População</div><div class="v">${fmtPop(T.c.pop)}</div></div>
      <div class="card"><div class="l">Tropas</div><div class="v">${intelOf(T.id)>=2 ? ut.n : '❓'} <small>poder ${powTxt(T)}</small></div>${intelOf(T.id)<2 ? '<div class="small muted">Sem informação exata: use 🕵️ Espionar ou reconhecimento aéreo.</div>' : ''}</div>
      <div class="card"><div class="l">Tecnologia${T.mis.nuclear?' · ☢️':''}</div><div class="v">${T.tech.toFixed(1)} <small>${T.mis.nuclear?'· '+T.mis.nuclear+' mísseis nucleares':''}</small></div></div>
      <div class="card"><div class="l">Estabilidade</div><div class="v" style="color:${colStab(T.stab)}">${Math.round(T.stab)}</div></div>
      <div class="card"><div class="l">Infâmia</div><div class="v ${T.infamy>30?'bad':''}">${Math.round(T.infamy)}</div></div></div>
    <div class="small muted" style="margin-top:6px">Líder: <b>${Game.leaderName(T,'exec')}</b> · ${T.prov.length} província(s)</div>`;
    const e = Game.endingDef(T.goal); if (e) h += `<div class="small" style="margin-top:4px">🏆 Objetivo declarado: <b class="gold">${e.nome}</b></div>`;
    if (!a || mine){ if (mine) h += `<p class="muted">Este é o seu país. Use as abas <b>Nação</b>, <b>Política</b> e <b>Militar</b>.</p>`; return h; }
    const op = Game.opinion(T.id, a.id), op2 = Game.opinion(a.id, T.id), reach = Game.reach(a.id, T.id);
    const tr = ['alliance','nap','trade','intel'].filter(t => Game.hasTr(t,a.id,T.id));
    const san1 = G.tr.some(x=>x.t==='sanction'&&x.a===a.id&&x.b===T.id), san2 = G.tr.some(x=>x.t==='sanction'&&x.a===T.id&&x.b===a.id);
    const war = Game.atWar(a.id,T.id);
    h += `<h3>Relação</h3><div class="row"><div class="grow">Opinião deles de você <b style="color:${op>=0?'var(--ok)':'var(--bad)'}">${op}</b></div><div class="grow">Opinião sua <b>${op2}</b></div></div>
      <div class="chips">${tr.map(t=>`<span>${t==='alliance'?'🤝 Aliança':t==='nap'?'📜 Pacto de não-agressão':t==='intel'?'🕵️ Inteligência compartilhada':'📦 Acordo comercial'}</span>`).join('')}${san1?'<span>🚫 Você os sanciona</span>':''}${san2?'<span>🚫 Eles sancionam você</span>':''}${war?'<span style="background:#6b2a2c">⚔️ EM GUERRA</span>':''}${reach?`<span>Fronteira ${reach==='land'?'terrestre':'marítima'}</span>`:'<span>Sem fronteira</span>'}</div>`;
    h += `<h3>Diplomacia</h3><div class="row" style="flex-wrap:wrap">`;
    if (!war){
      const btn = (t,label) => { const ev = Game.diploEval(a.id,T.id,t); return `<button class="small" data-a="treaty" data-t="${t}" title="${ev.why.join(' ').replace(/"/g,'')}">${label} <span class="${ev.ok?'ok':'bad'}">${ev.ok?'✔':'✘'}</span></button>`; };
      if (!tr.includes('alliance')) h += btn('alliance','🤝 Aliança');
      if (!tr.includes('nap') && !tr.includes('alliance')) h += btn('nap','📜 Pacto não-agressão');
      if (!tr.includes('trade')) h += btn('trade','📦 Acordo comercial');
      if (!tr.includes('intel') && !tr.includes('alliance')) h += btn('intel','🕵️ Compartilhar inteligência');
      if (a.prgDone && a.prgDone.cyber && !tr.includes('alliance')) h += `<button class="small danger" data-a="cyber" title="Sabota a economia do alvo sem guerra; risco de escândalo">💻 Ciberataque</button>`;
      { const gv = TECHS.filter(X => T.techs && T.techs[X.id] && !Game.techErr(a, X)); if (gv.length && (tr.includes('alliance') || tr.includes('intel'))) h += `<select id="asktech" class="sm">${gv.map(X => `<option value="${X.id}">${X.n}</option>`).join('')}</select><button class="small" data-a="asktech">🔬 Pedir tecnologia</button>`; }
      h += btn('vassal','👑 Pedir vassalagem');
      h += `<button class="small" data-a="aid" title="Dá 1 mês de receita; +25 de opinião">🎁 Ajuda externa</button>`;
      h += san1 ? `<button class="small" data-a="unsanction">Suspender sanções</button>` : `<button class="small" data-a="sanction">🚫 Sancionar</button>`;
      tr.forEach(t => h += `<button class="small danger" data-a="breaktr" data-t="${t}">💔 Romper ${t==='alliance'?'aliança':t==='nap'?'pacto':t==='intel'?'pacto de inteligência':'acordo'}</button>`);
    } else { if (a.prgDone && a.prgDone.cyber) h += `<button class="small danger" data-a="cyber">💻 Ciberataque</button>`; if (a.prgDone && a.prgDone.bio) h += `<button class="small danger" data-a="bio">☣️ Ataque biológico</button>`; h += `<span class="muted small">Em guerra: mova tropas até a fronteira, ataque as províncias dele e negocie a paz na aba Militar.</span>`; }
    h += `</div><div class="small muted">Passe o mouse nos botões para ver o motivo da aceitação/recusa.</div><h3>Guerra</h3>`;
    const err = Game.canDeclare(a.id, T.id); const cb = Game.casusBelli(a.id, T.id);
    const betr = Game.hasTr('alliance',a.id,T.id) ? '🗡️ TRAIÇÃO a um aliado! (+infâmia severa)' : Game.hasTr('nap',a.id,T.id) ? '🗡️ Quebra de pacto (+infâmia)' : '';
    const callAl = Game.alliesOf(T.id).filter(x => G.actors[x] && x!==a.id).map(Game.nm);
    h += `<div class="small">${cb?`<span class="ok">Casus belli: ${cb}</span>`:'<span class="bad">Sem casus belli: +8 infâmia e relações pioram.</span>'}${betr?`<br><span class="bad">${betr}</span>`:''}${callAl.length?`<br>Aliados que podem intervir: ${callAl.join(', ')}`:''}</div>
      <div class="row"><button class="danger" data-a="war" ${err?'disabled title="'+err+'"':''}>⚔️ Declarar guerra a ${T.name}</button></div>${err?`<div class="small muted">${err}</div>`:''}
      <div class="small muted">Força: você ${Math.round(Game.power(a))} × ${powTxt(T)} deles.</div>
      <h3>Operações secretas</h3><div class="small muted">Intervalo de ${Math.max(1,3-Math.floor(a.bs.spy))} meses. ${a.cd.spy>0?'<b>Recesso: '+a.cd.spy+'m</b>':''}</div>`;
    Object.keys(Game.SPY).forEach(k => { const s = Game.SPY[k]; const cost = Math.max(.08, a.inc*s.cost*.35);
      h += `<div class="law"><div class="row"><div class="grow"><div class="n">${s.ico} ${s.nome}</div><div class="d">${s.desc}</div></div><div style="text-align:right"><button class="small" data-a="spy" data-o="${k}" ${a.cd.spy>0?'disabled':''}>${fmt(cost)}</button><div class="small muted">risco ${Math.round(s.risk*100)}%+</div></div></div></div>`; });
    if (MIS_ORDER.some(m => a.mis[m]>0)) h += `<h3>🚀 Mísseis</h3><button class="danger" data-a="scrM">🚀 Abrir central de mísseis</button><div class="small muted">Escolha o lançador e clique no alvo. ☢️ O ataque nuclear devasta a província e o mundo vira contra você.</div>`;
    return h;
  }

  /* ----- Objetivo ----- */
  function tabObjetivo(a){
    const p = Game.endingProgress(a.id); let h = '';
    if (!p) h += `<p class="muted">Você não escolheu um final.</p>`;
    else {
      h += `<h3>Seu final</h3><div class="card"><div class="t gold" style="font-size:17px">🏆 ${p.e.nome}</div><div class="small muted">${p.e.desc}</div>
        <div style="margin-top:6px">${p.pct?`${(p.have*100).toFixed(1)}% de ${(p.need*100).toFixed(0)}% necessários`:`${p.have} de ${p.need} necessários (${p.total} na lista)`}</div>${bar(Math.min(1,p.frac),1)}</div>`;
      if (p.list.length) h += `<div class="chips" style="margin-top:6px">${p.list.map(x => `<span style="cursor:pointer;${p.missing.includes(x)?'':'background:#1f5a38'}" data-a="sel" data-id="${x}">${p.missing.includes(x)?'⬜':'✅'} ${CM[x].name}</span>`).join('')}</div><div class="small muted">Um país conta como seu quando você (ou um vassalo) controla ao menos metade das províncias dele.</div>`;
    }
    h += `<h3>Trocar de final</h3><div class="small muted">Você pode mudar o objetivo a qualquer momento.</div>`;
    Game.endingsFor(a.id).forEach(e => { h += `<div class="law ${a.goal===e.id?'on':''}"><div class="row"><div class="grow"><div class="n">${e.nome}</div><div class="d">${e.desc}</div></div><button class="small" data-a="goal" data-id="${e.id}" ${a.goal===e.id?'disabled':''}>${a.goal===e.id?'Atual':'Escolher'}</button></div></div>`; });
    h += `<h3>Competidores</h3>`;
    Game.liveActors().filter(x => x.goal && x.id!==a.id).forEach(x => {
      const q = Game.endingProgress(x.id); if (!q) return;
      h += `<div class="law"><div class="row"><div class="grow"><b>${x.name}</b> ${x.human>=0?'<span class="gold small">(jogador)</span>':''}<div class="d">${q.e.nome}</div>${bar(Math.min(1,q.frac),1,q.frac>.7?'var(--bad)':'')}</div><div class="small muted">${Math.round(q.frac*100)}%</div></div></div>`; });
    return h;
  }

  /* ----- Mundo ----- */

  function chartBlock(){
    const H = G.hist; const m = S.chartM || 'gdp';
    let h = `<h3>📈 Evolução</h3><div class="row" style="flex-wrap:wrap">${[['gdp','PIB'],['pw','Poder militar'],['prov','Províncias']].map(([k,n])=>`<button class="small ${m===k?'primary':''}" data-a="chartm" data-m="${k}">${n}</button>`).join('')}</div>`;
    if (!H || H.t.length < 3) return h + '<p class="muted small">Os gráficos aparecem após alguns meses de jogo (um ponto por trimestre).</p>';
    const ids = (G.track||[]).filter(id => H.s[id]); const W = 400, HT = 170, pl = 40, pb = 18, pt = 8;
    const t0 = H.t[0], t1 = H.t[H.t.length-1] || t0+1;
    let mx = 1; ids.forEach(id => H.s[id][m].forEach(v => { if (v>mx) mx = v; }));
    const X = t => pl + (t-t0)/(t1-t0||1)*(W-pl-8), Y = v => HT-pb - v/mx*(HT-pb-pt);
    const meId = G.players.length ? G.players[Math.min(G.cur,G.players.length-1)].cid : null;
    const fm = v => m==='gdp' ? fmt(v) : m==='pw' ? (v>=1000?(v/1000).toFixed(1)+'k':v) : v;
    let svg = `<svg viewBox="0 0 ${W} ${HT}" style="width:100%;background:#0b141e;border-radius:8px;border:1px solid var(--line)">`;
    for (let i=0;i<=4;i++){ const v = mx*i/4, y = Y(v); svg += `<line x1="${pl}" x2="${W-8}" y1="${y}" y2="${y}" stroke="#223244" stroke-width="1"/><text x="${pl-4}" y="${y+3}" text-anchor="end" fill="#8a9bb0" font-size="9">${fm(Math.round(v))}</text>`; }
    for (let i=0;i<=4;i++){ const t = t0+(t1-t0)*i/4; svg += `<text x="${X(t)}" y="${HT-5}" text-anchor="middle" fill="#8a9bb0" font-size="9">${Math.round(t)}</text>`; }
    ids.forEach(id => { const A = G.actors[id]; const col = A ? A.color : (CM[id] ? Game.colorOf(id) : '#888'); const ser = H.s[id][m];
      const pts = ser.map((v,i) => X(H.t[i]).toFixed(1)+','+Y(v).toFixed(1)).join(' ');
      svg += `<polyline points="${pts}" fill="none" stroke="${col}" stroke-width="${id===meId?3.2:1.5}" opacity="${id===meId?1:.85}" stroke-linejoin="round"/>`; });
    svg += '</svg>';
    h += svg + `<div class="chips" style="margin-top:6px">${ids.map(id => { const A = G.actors[id]; const col = A ? A.color : Game.colorOf(id); const last = H.s[id][m][H.s[id][m].length-1];
      return `<span style="${id===meId?'outline:1px solid var(--ac)':''}"><i style="display:inline-block;width:9px;height:9px;border-radius:2px;background:${col};margin-right:4px"></i>${CM[id]?CM[id].name:id}: <b>${fm(last)}</b>${A?'':' ✖'}</span>`; }).join('')}</div>`;
    return h;
  }
  function tabMundo(a){
    const W = Game.worldTotals();
    const rk = Game.liveActors().map(x => ({x, g:Game.actorGdp(x)})).sort((p,q)=>q.g-p.g).slice(0,12);
    let h = '';
    if (a && G.offers.some(o=>o.to===a.id)){
      h += `<h3>📨 Propostas recebidas</h3>`;
      G.offers.forEach((o,i) => { if (o.to!==a.id) return;
        const txt = o.type==='deal' ? ((o.deal.s===o.from ? 'quer te vender ' : 'quer te comprar ') + o.deal.q + ' ' + RESOURCES[o.deal.r].ico + RESOURCES[o.deal.r].n + '/mês a ' + fmt(o.deal.p) + ' por ' + o.deal.left + ' meses') : o.type==='peace' ? 'propõe paz' : o.type==='alliance' ? 'propõe uma aliança' : o.type==='nap' ? 'propõe um pacto de não-agressão' : 'propõe um acordo comercial';
        h += `<div class="law"><div class="row"><div class="grow"><b>${Game.nm(o.from)}</b> ${txt}.</div><button class="small good" data-a="offer" data-i="${i}" data-y="1">Aceitar</button><button class="small" data-a="offer" data-i="${i}" data-y="0">Recusar</button></div></div>`; });
    }
    if (G.cartels.length) h += `<h3>🛢️ Cartéis</h3><div class="list">${G.cartels.map(c=>`<div><span class="grow"><b>${c.n}</b> ${RESOURCES[c.r].ico} <span class="small muted">${c.m.length} membros · ${Math.round((c.share||0)*100)}% da produção</span></span></div>`).join('')}</div>`;
    h += `<h3>⚓ Estreitos estratégicos</h3><div class="list">${Game.STR.map(S2 => { const st = (G.str && G.str[S2.id]) || {}; return `<div style="cursor:pointer" data-a="sel" data-id="${S2.zone}"><span class="grow"><b>${S2.n}</b> <span class="small muted">${st.holder?'frota de '+Game.nm(st.holder):'sem frota'}</span></span>${st.blocked?'<b class="bad">🚧 bloqueado</b>':'<span class="ok small">aberto</span>'}</div>`; }).join('')}</div><div class="small muted">Clique para ver no mapa. Posicione frotas lá: quem controla pode bloquear em guerra e o preço do petróleo e dos bens sobe para todos.</div>
    <h3>Maiores economias</h3><div class="list">${rk.map((r,i)=>`<div style="cursor:pointer" data-a="sel" data-id="${r.x.capP}"><span class="muted" style="width:22px">${i+1}</span><span class="flag" style="width:16px;height:16px;border-width:1px;background:${r.x.color}"></span><span class="grow">${r.x.name}</span><span class="small muted">${(r.g/W.gdp*100).toFixed(1)}% · US$ ${fmt(r.g)}</span></div>`).join('')}</div>`;
    h += `<h3>Guerras no mundo (${G.wars.length})</h3>`;
    if (!G.wars.length) h += `<p class="muted">Paz mundial… por enquanto.</p>`;
    G.wars.forEach(w => { h += `<div class="war"><b>${Game.nm(w.leadA)}</b>${w.att.length>1?` +${w.att.length-1}`:''} ⚔️ <b>${Game.nm(w.leadD)}</b>${w.def.length>1?` +${w.def.length-1}`:''} <span class="muted small">placar ${Math.round(w.score)}</span></div>`; });
    const adj = {}; G.tr.filter(t=>t.t==='alliance').forEach(t => { (adj[t.a]=adj[t.a]||new Set()).add(t.b); (adj[t.b]=adj[t.b]||new Set()).add(t.a); });
    const vis = new Set(), groups = [];
    Object.keys(adj).forEach(k => { if (vis.has(k)) return; const comp=[], st=[k]; vis.add(k); while(st.length){ const x=st.pop(); comp.push(x); adj[x].forEach(y=>{ if(!vis.has(y)){vis.add(y);st.push(y);} }); } if (comp.length>=3) groups.push(comp); });
    h += `<h3>Blocos de aliança</h3>`;
    groups.sort((x,y)=>y.length-x.length).slice(0,6).forEach(g => { const gd = g.reduce((s,x)=>s+(G.actors[x]?Game.actorGdp(G.actors[x]):0),0); h += `<div class="law"><div class="n">${g.length} nações · PIB ${fmt(gd)}</div><div class="d">${g.slice(0,14).map(Game.nm).join(', ')}${g.length>14?'…':''}</div></div>`; });
    if (!groups.length) h += `<p class="muted">Nenhum bloco relevante.</p>`;
    h = chartBlock() + h;
    h += `<div class="row" style="margin-top:14px"><button data-a="save">💾 Salvar / carregar</button><button data-a="menu" class="danger">☰ Menu</button></div>`;
    return h;
  }
  function tabNoticias(a){
    const f = S.newsF || 'imp';
    const list = G.news.filter(n => f==='all' || (f==='head' ? (n.imp>=2 || (a && n.who.includes(a.id) && !n.minor)) : (n.imp>=1 || (a && n.who.includes(a.id) && !n.minor)))).slice(0, 160);
    let h = `<div class="row" style="flex-wrap:wrap">${[['head','🔥 Manchetes'],['imp','⭐ Importantes'],['all','📃 Tudo']].map(([k,n])=>`<button class="small ${f===k?'primary':''}" data-a="newsf" data-f="${k}">${n}</button>`).join('')}<span class="muted small">${list.length} item(ns)</span></div><div class="news">`;
    list.forEach(n => { const mineN = a && n.who.includes(a.id); h += `<div class="${n.type} ${mineN?'mine':''} ${n.imp>=2?'imp2':''}"><span class="when">${MESES[n.m]}/${n.y}</span>${U2H(n.text)}</div>`; });
    return h + '</div>';
  }

  /* ----- Governo (sistema, poderes, parlamento, leis) ----- */
  function tabPolitica(a){
    const g = GOVS[a.gov];
    let h = `<h3>Sistema de governo</h3>
    <div class="card"><div class="t gold" style="font-size:16px">${g.ico} ${g.nome}</div><div class="small muted">${g.desc}</div>
      <div class="chips" style="margin-top:6px"><span>Crescimento ${(g.eco*100).toFixed(1)}%</span><span>Militar ×${g.mil}</span><span>Imposto máx. ${Math.round(g.taxmax*100)}%</span><span>Pesquisa ×${g.tech}</span><span>Diplomacia ×${g.dip}</span><span>Cansaço de guerra ×${g.cw}</span><span>Corrupção ${Math.round(g.corr*100)}%</span><span>Liberdade ${Math.round(g.lib*100)}%</span></div></div>
    <div class="row"><select id="govSel" class="grow">${Object.keys(GOVS).map(k=>`<option value="${k}" ${k===a.gov?'selected':''}>${GOVS[k].ico} ${GOVS[k].nome}</option>`).join('')}</select><button data-a="gov" class="danger">Reformar regime</button></div>
    <div class="small muted">${Object.keys(GOVS).length} regimes disponíveis. Custa 2,5 meses de receita, derruba estabilidade, troca os 3 poderes e refaz o parlamento. ${a.cd.reform>0?'Em transição: '+a.cd.reform+'m.':''}</div>`;
    h += rosterHtml(a);
    h += `<div class="row" style="flex-wrap:wrap">
      <button class="small" data-a="act" data-n="eleicao">🗳️ Campanha de popularidade</button>
      <button class="small" data-a="act" data-n="elec_antecip">🗳️ Antecipar eleições</button>
      <button class="small danger" data-a="act" data-n="dissolver">🏛️ Dissolver parlamento</button>
      <button class="small danger" data-a="act" data-n="aparelhar">⚖️ Aparelhar judiciário</button></div>
    <div class="small muted">Risco mensal de golpe: <b class="${Game.coupRisk(a)>1?'bad':''}">${Game.coupRisk(a).toFixed(1)}%</b>.</div>`;
    if (a.parl){
      const P = a.parl, sz = P.size;
      h += coalHtml(a);
    }
    h += `<h3>Leis (${Object.keys(LAWS).length})</h3><div class="small muted">Intervalo mínimo de 3 meses entre propostas. ${a.cd.law>0?'<b>Recesso: '+a.cd.law+'m</b>':''}</div>`;
    Object.keys(LAWS).forEach(k => {
      const L = LAWS[k], on = !!a.laws[k]; const ch = Game.lawChance(a,k,!on);
      h += `<div class="law ${on?'on':''}"><div class="row"><div class="grow"><div class="n">${L.ico} ${L.nome} ${on?'<span class="ok small">● em vigor</span>':''}</div><div class="d">${L.desc}</div></div>
        <div style="text-align:right"><button class="small ${on?'':'good'}" data-a="law" data-k="${k}" data-on="${on?0:1}">${on?'Revogar':'Propor'}</button><div class="small muted">${ch.sup!=null&&GOVS[a.gov].lib>=.3?Math.round(ch.sup*100)+'% apoio · ':''}${Math.round(ch.pass*100)}% aprov.${ch.block>0?' · '+Math.round(ch.block*100)+'% veto':''}</div></div></div></div>`;
    });
    return h;
  }

  /* ----- Roster político com arrastar e soltar ----- */
  const FXL = {eco:['Crescimento', v => (v>=0?'+':'−')+Math.abs(v*100).toFixed(1)+'%'], est:['Estabilidade', v => (v>=0?'+':'−')+Math.abs(v).toFixed(1)], inc:['Receita', v => (v>=0?'+':'−')+Math.abs(v*100).toFixed(0)+'%'],
    mil:['Poder militar', v => (v>=0?'+':'−')+Math.abs(v*100).toFixed(0)+'%'], tech:['Pesquisa', v => (v>=0?'+':'−')+Math.abs(v*100).toFixed(0)+'%'], dip:['Diplomacia', v => (v>=0?'+':'−')+Math.abs(v*100).toFixed(0)+'%'],
    corr:['Corrupção', v => (v>=0?'+':'−')+Math.abs(v*100).toFixed(0)+'%'], lib:['Liberdade', v => (v>=0?'+':'−')+Math.abs(v*100).toFixed(0)+'%']};
  const ROLE_N = {exec:'Chefe de governo', leg:'Legislativo', jud:'Judiciário', defesa:'Ministro da Defesa', econ:'Ministro da Economia', exterior:'Ministro do Exterior'};
  const stars = n => { const k = Math.max(1, Math.min(5, 3+n)); return '★'.repeat(k)+'☆'.repeat(5-k); };
  const traitChips = l => l.traits.map(t => `<span title="${Object.entries(TRAITS[t].fx).map(([k,v])=>k+' '+(v>0?'+':'')+v).join(', ')}">${TRAITS[t].nome}</span>`).join('');
  function fxDelta(a, traits, role){
    const nw = Game.roleFx(traits, role), od = Game.roleFx(a.leaders[role].traits, role), out = [];
    for (const k in FXL){ const d = (nw[k]||0) - (od[k]||0); if (Math.abs(d) > 1e-6) out.push([k, d]); }
    return out;
  }
  const fxHtml = list => list.length ? list.map(([k,d]) => `<span class="${(k==='corr'?d<0:d>0)?'ok':'bad'}">${FXL[k][0]} ${FXL[k][1](d)}</span>`).join(' · ') : '<span class="muted">sem mudança nos efeitos</span>';
  function bestRole(c){ let br = null, bs = -9; ['exec','defesa','econ','exterior','leg','jud'].forEach(r => { const f = Game.fitScore(c.traits, r); if (f > bs){ bs = f; br = r; } }); return [br, bs]; }
  function rosterHtml(a){
    const pool = Game.ensurePool(a), lib = GOVS[a.gov].lib, sel = S.pick;
    const slot = r => { const l = a.leaders[r], f = Game.fitScore(l.traits, r), isEx = r==='exec';
      return `<div class="slot" data-slot="${r}"><div class="small muted">${ROLE_N[r]} — ${Game.titleOf(a,r)}</div>
        <div class="lead" draggable="${!isEx}" data-drag="slot:${r}"><span style="float:right">${avatarSvg(l)}</span><b>${l.name}</b> <span class="small muted">${Math.round(l.age)} anos</span><div class="gold small">${archetypeOf(l.traits)}</div><div class="chips">${traitChips(l)}</div>
        <div class="small"><span class="gold" title="Adequação ao cargo">${stars(f)}</span> · lealdade ${l.loyal} · popularidade ${l.pop}</div>${bar(l.loyal,100)}</div>
        <div class="pv small muted">${isEx ? (lib>=.6 ? 'Solte um candidato aqui para <b>apoiá-lo</b> nas próximas eleições.' : 'Solte um candidato aqui para escolher o <b>sucessor</b> (custa 3 meses de receita).') : 'Solte um candidato aqui para nomeá-lo; solte outro cargo para trocar.'}${isEx && a.endorse ? '<div class="gold">Apoio: '+a.endorse.name+'</div>' : ''}</div>
        ${sel ? `<button class="small good" data-a="nom" data-r="${r}">Nomear selecionado aqui</button>` : ''}</div>`; };
    const cand = c => { const [br, bs] = bestRole(c);
      return `<div class="cand ${sel===c.id?'sel':''}" draggable="true" data-drag="cand:${c.id}" data-a="pick" data-id="${c.id}"><div><b>${c.name}</b> <span class="small muted">${Math.round(c.age)} anos</span></div><div class="gold small">${archetypeOf(c.traits)}</div><div class="chips">${traitChips(c)}</div>
        <div class="small muted">Melhor em: <b>${ROLE_N[br]}</b> <span class="gold">${stars(bs)}</span> · lealdade ${c.loyal}</div></div>`; };
    return `<h3>Os Três Poderes e o Gabinete</h3>
    <div class="small muted">🖱️ <b>Arraste</b> um candidato do banco para um cargo (ou clique no candidato e depois em “Nomear”). Arraste um cargo sobre outro para trocá-los; arraste um titular para o banco para demiti-lo. Ao passar sobre um cargo você vê o efeito da troca.</div>
    <div class="roster">${['exec','leg','jud','defesa','econ','exterior'].map(slot).join('')}</div>
    <h3>Banco de candidatos <small class="muted">(${pool.length})</small></h3>
    <div class="poolz" data-pool="1">${pool.map(cand).join('') || '<div class="muted small">Vazio.</div>'}<div class="small muted poolhint">Solte aqui um titular para demiti-lo (um substituto sorteado assume).</div></div>
    <div class="row" style="flex-wrap:wrap"><button class="small" data-a="poolnew">🔎 Buscar novos nomes (0,5 mês de receita)</button>
      <button class="small" data-a="act" data-n="subornar" data-r="leg" title="+25 de lealdade do legislativo">💰 Comprar lealdade (Leg.)</button><button class="small" data-a="act" data-n="subornar" data-r="jud">💰 Comprar lealdade (Jud.)</button></div>`;
  }
  function coalHtml(a){
    const P = a.parl, sz = P.size, sh = POL.govShare(a);
    const chip = (p,i) => `<div class="party" draggable="true" data-drag="party:${i}" style="border-left:6px solid ${p.c}"><b>${p.n}</b>${i===P.lead?' <span class="gold small">★ chefe</span>':''}<div class="small muted">${p.e<-.2?'esquerda':p.e>.2?'direita':'centro'} · ${p.s<-.2?'liberal':p.s>.2?'autoritário':'moderado'} · <b>${Math.round(p.seat*sz)}</b> cadeiras (${Math.round(p.seat*100)}%)</div></div>`;
    const vlog = (a.vlog||[]).length ? `<h3>🗳️ Histórico de votações</h3>${a.vlog.map(v => `<div class="law"><div class="small"><b>${LAWS[v.law] ? LAWS[v.law].nome : v.law}</b> (${v.enact?'aprovar':'revogar'}) — <span class="${v.out==='aprovada'?'ok':'bad'}">${v.out}</span> <span class="muted">· ${MESES[v.t%12]}/${2025+Math.floor(v.t/12)}</span></div><div class="chips">${v.rows.map(r => `<span style="border-left:4px solid ${r[1]}" title="${r[0]}: ${r[2]}% das cadeiras${r[4]?' (governo)':''}">${r[3]?'✔':'✘'} ${r[0]}</span>`).join('')}</div></div>`).join('')}` : '';
    return `<h3>Parlamento (${sz} cadeiras)</h3>
    <div style="display:flex;height:16px;border-radius:5px;overflow:hidden;margin:6px 0">${P.p.map((p,i)=>`<div title="${p.n}" style="width:${p.seat*100}%;background:${p.c};${P.gov.includes(i)?'':'opacity:.5'}"></div>`).join('')}</div>
    <div class="small">Governo tem <b class="${sh>=.5?'ok':'bad'}">${Math.round(sh*100)}%</b> das cadeiras${sh<.5?' — <b class="bad">minoria: leis passam com mais dificuldade</b>':''}. 🖱️ Arraste os partidos entre as colunas para montar a coalizão (custa 0,4 mês de receita; intervalo de 3 meses).</div>
    <div class="coal"><div class="coalcol" data-coal="gov"><div class="small gold">🏛️ Governo</div>${P.p.map((p,i)=>P.gov.includes(i)?chip(p,i):'').join('')}</div>
      <div class="coalcol" data-coal="opp"><div class="small muted">🗣️ Oposição</div>${P.p.map((p,i)=>P.gov.includes(i)?'':chip(p,i)).join('')}</div></div>
    <div class="small muted">A coalizão do governo vota com o Executivo; os demais votam por ideologia. ${GOVS[a.gov].plebiscito?'Neste regime as leis vão a plebiscito.':''}</div>${vlog}`;
  }
  const dnd = {id:null};
  function dropDone(r){ if (r){ toast(r.msg, 4200); } Game.recalcAll(); renderAll(); }
  document.addEventListener('dragstart', e => { const t = e.target.closest && e.target.closest('[data-drag]'); if (!t) return; dnd.id = t.dataset.drag; S.dragId = dnd.id; e.dataTransfer.setData('text/plain', dnd.id); e.dataTransfer.effectAllowed = 'move'; t.classList.add('dragging'); });
  document.addEventListener('dragend', e => { dnd.id = null; document.querySelectorAll('.dragging,.over').forEach(x => x.classList.remove('dragging','over')); });
  function dzone(e){ return e.target.closest && e.target.closest('[data-slot],[data-pool],[data-coal]'); }
  document.addEventListener('dragover', e => {
    const z = dzone(e); if (!z || !dnd.id) return; e.preventDefault(); z.classList.add('over');
    if (z.dataset.slot && z.dataset.pvid !== dnd.id){ z.dataset.pvid = dnd.id; const a = me(), pv = z.querySelector('.pv'), [k, v] = dnd.id.split(':');
      if (pv && a){ if (k==='cand'){ const c = a.pool.find(x => x.id===+v); if (c && z.dataset.slot!=='exec') pv.innerHTML = `<b>${c.name}</b> no cargo: <span class="gold">${stars(Game.fitScore(c.traits, z.dataset.slot))}</span><br>${fxHtml(fxDelta(a, c.traits, z.dataset.slot))}`; else if (c) pv.innerHTML = `Apoiar/escolher <b>${c.name}</b>: ${fxHtml(fxDelta(a, c.traits, 'exec'))}`; }
        else if (k==='slot' && v !== z.dataset.slot && z.dataset.slot!=='exec'){ pv.innerHTML = `Trocar <b>${ROLE_N[v]}</b> ⇄ <b>${ROLE_N[z.dataset.slot]}</b>`; } } }
  });
  document.addEventListener('dragleave', e => { const z = dzone(e); if (z && !z.contains(e.relatedTarget)){ z.classList.remove('over'); delete z.dataset.pvid; } });
  document.addEventListener('drop', e => {
    const z = dzone(e); if (!z || !dnd.id) return; e.preventDefault(); z.classList.remove('over'); const a = me(); if (!a) return; const [k, v] = dnd.id.split(':'); dnd.id = null;
    if (z.dataset.slot){ if (k==='cand') return dropDone(Game.appoint(a.id, z.dataset.slot, +v)); if (k==='slot') return dropDone(Game.swapRoles(a.id, v, z.dataset.slot)); }
    if (z.dataset.pool && k==='slot'){ if (v==='exec') return dropDone({msg:'O chefe de governo não pode ser demitido aqui.'}); return dropDone(Game.appoint(a.id, v, 'new')); }
    if (z.dataset.coal && k==='party') return dropDone(POL.moveParty(a.id, +v, z.dataset.coal==='gov'));
  });
  /* ----- Políticas nacionais e doutrina ----- */
  function tabPoliticas(a){
    let h = `<div class="small muted">Mudar uma política custa meio mês de receita e −2 de estabilidade; depois há 4 meses de espera. ${a.cd.pol>0?'<b class="bad">Aguarde '+a.cd.pol+'m.</b>':''}</div>`;
    for (const cat in POLICIES){ const P = POLICIES[cat];
      h += `<h3>${P.n}</h3><div class="row" style="flex-wrap:wrap;gap:5px">`;
      for (const k in P.o){ const o = P.o[k]; const on = a.pol[cat]===k;
        h += `<button class="small ${on?'primary':''}" data-a="pol" data-c="${cat}" data-o="${k}" title="${o.d}" ${on?'disabled':''}>${o.n}</button>`; }
      h += `</div><div class="small muted">${P.o[a.pol[cat]].d}</div>`;
    }
    h += `<h3>🎖️ Doutrina militar (estratégias do atWar)</h3><div class="small muted">Troca custa 1 mês de receita; o Estado-Maior leva 12 meses para aceitar outra. ${a.cd.doc>0?'<b class="bad">Aguarde '+a.cd.doc+'m.</b>':''}</div>`;
    for (const k in DOCTRINES){ const D = DOCTRINES[k]; const on = a.doc===k;
      h += `<div class="law ${on?'on':''}"><div class="row"><div class="grow"><div class="n">${D.n} ${on?'<span class="ok small">● atual</span>':''}</div><div class="d">${D.d}</div></div>${on?'':`<button class="small" data-a="doc" data-k="${k}">Adotar</button>`}</div></div>`; }
    return h;
  }
  /* ----- Local (província ou zona marítima) ----- */
  function tabProv(a){
    if (!S.sel || !Game.LOC(S.sel)) return '<p class="muted">Clique numa província ou numa zona marítima do mapa. Dê zoom para ver as províncias e os mares.</p>';
    const id = S.sel, zone = id[0]==='@', L = Game.LOC(id);
    let h = '';
    if (zone){ const Z = ZM[id];
      h += `<div class="hd"><div class="flag" style="background:#1d4f7a">🌊</div><div><div class="t">${Z.n}</div><div class="s">Zona marítima · vizinhas: ${Z.a.length} zonas · ${Z.p.length} costa(s)</div></div></div>`;
      const stx = Game.STR.find(x => x.zone===id);
      if (stx){ const st = G.str && G.str[id==='x'?'':stx.id] || {}; const holder = st.holder ? Game.nm(st.holder) : '—';
        h += `<div class="law ${st.blocked?'':'on'}"><div class="n">⚓ ${stx.n} ${st.blocked?'<span class="bad">🚧 BLOQUEADO</span>':'<span class="ok">aberto</span>'}</div><div class="d">${stx.d} Passa ~${Math.round(stx.oil*100)}% do petróleo e ~${Math.round(stx.goods*100)}% dos bens do mundo. Quem tem a maior frota aqui (${holder}) o controla; se estiver em guerra, o estreito é bloqueado: preços sobem no mundo todo e seus inimigos perdem crescimento.</div></div>`; }
      if (Z.p.length) h += `<div class="small muted">Costas: ${Z.p.slice(0,8).map(p=>`<a href="#" data-a="sel" data-id="${p}">${PM[p].n}</a>`).join(', ')}${Z.p.length>8?'…':''}</div>`;
    } else {
      const o = G.actors[L.o], mine = a && L.o===a.id;
      h += `<div class="hd">${flag(o)}<div><div class="t">${PM[id].n}</div><div class="s">${o.name}${L.c!==o.id?` · originalmente ${CM[L.c].name}`:''}${PM[id].f&1?' · ★ capital do país':''}${Game.isCoast(id)?' · 🌊 costeira':''}</div></div></div>
      <div class="grid">
        <div class="card"><div class="l">PIB da província</div><div class="v">${fmt(L.gdp*Game.pmult(id))}</div></div>
        <div class="card"><div class="l">População</div><div class="v">${fmtPop(L.pop)}</div></div>
        <div class="card"><div class="l">Terreno</div><div class="v" style="font-size:14px">${TERRAIN[L.ter||'plan'].ico} ${TERRAIN[L.ter||'plan'].n}</div><div class="small muted">${TERRAIN[L.ter||'plan'].desc}</div></div>
        <div class="card"><div class="l">Jazida</div><div class="v" style="font-size:14px">${L.res==='agr'?'🌾':RESOURCES[L.res]?RESOURCES[L.res].ico:''} ${RES_NAMES[L.res]}</div>${L.rem!==undefined?`${bar(Math.max(0,L.rem), L.rem0||L.rem||1, L.rem<=0.01?'var(--bad)':'var(--ac)')}<div class="small muted">${L.rem<=0.01?'⛏️ Esgotada':'Reservas: '+Math.round(L.rem)+' / '+Math.round(L.rem0||L.rem)}</div>`:''}</div>
        <div class="card"><div class="l">Construções</div><div class="v">${L.b.length+(L.cq?1:0)} <small>/ ${Game.slotsOf(id)}</small></div><div style="font-size:15px">${L.b.map(t=>`<span title="${BUILDINGS[t].n}">${BUILDINGS[t].ico}</span>`).join('')}${L.cq?'🚧':''}</div></div></div>`;
      if (mine) h += `<div class="row"><button class="primary small" data-a="tab" data-t="construir">🏗️ Construir aqui</button><button class="primary small" data-a="tab" data-t="recrutar">🎖️ Recrutar aqui</button>${(L.res==='none'||L.res==='agr'||(L.rem!==undefined&&L.rem<=0.01))?`<button class="small" data-a="prosp" title="Custa 1,5 mês de receita; chance de achar petróleo ou minério">🔎 Prospectar</button>`:''}</div>`;
      else if (a) h += `<div class="row"><button class="small" data-a="tab" data-t="alvo">🎯 Ver nação ${o.name}</button></div>`;
    }
    h += troopsSection(a, id);
    if (a && Game.isHostile(a.id, id)){
      h += `<h3>⚔️ Atacar ${Game.lname(id)}</h3>`;
      if (!zone){ const src = MIL.combinedSources(a.id, id); const n = src.reduce((s,x)=>s+x.list.reduce((q,y)=>q+y.n,0),0);
        h += `<div class="row"><button class="danger" data-a="combined" ${n?'':'disabled'}>⚔️ Ataque combinado (${n} unidades de ${src.length} origem/ns)</button></div><div class="small muted">Junta todas as tropas terrestres vizinhas e aeronaves no alcance numa só batalha.</div>`;
        const bs = MIL.bombardSources(a.id, id); const nb = bs.reduce((s,x)=>s+x.list.reduce((q,y)=>q+y.n,0),0);
        h += `<div class="row"><button data-a="bombard" ${nb?'':'disabled'}>💥 Bombardear (${nb} artilharia/navios)</button></div><div class="small muted">Artilharia vizinha e navios na costa atiram sem avançar; só a artilharia inimiga responde.</div>`; }
      h += `<div class="row"><button data-a="scrM">🚀 Atacar com mísseis</button></div>`;
    }
    return h;
  }
  function troopsSection(a, id){
    const L = Game.LOC(id); let h = `<h3>Tropas aqui</h3>`;
    if (!L.g.length) return h + `<p class="muted small">Sem unidades.</p>`;
    const myG = a ? L.g.filter(g => g.o===a.id) : [];
    if (a && id[0]!=='@' && G.prov[id].o===a.id && PM[id].c!==a.id){
      const pn = myG.filter(g => g.t==='pol').reduce((s,g)=>s+g.n,0), risk = a.stab < 30 ? 'alto' : a.stab < 45 ? 'médio' : 'baixo';
      h += `<div class="small ${a.stab<45?'bad':'muted'}">🏴 Território anexado: risco de secessão <b>${risk}</b>${pn?` · 👮 ${pn} policial(is) reduzem a revolta`:' · estacione 👮 polícia de ocupação para reduzir'}.</div>`; }
    const others = L.g.filter(g => !a || g.o!==a.id);
    if (id[0]!=='@' && G.prov[id].pr){ const pr = G.prov[id].pr; h += `<div class="small ${a && pr.o===a.id ? 'ok' : 'bad'}">⚔️ Frente de batalha: <b>${Math.round(pr.v*100)}%</b> de pressão de ${Game.nm(pr.o)} (enfraquece a defesa em até 18% no próximo ataque; decai todo mês).</div>`; }
    if (myG.length){
      const byT = {}; myG.forEach(g => { byT[g.t] = byT[g.t]||{n:0, mov:0, ord:0}; byT[g.t].n += g.n; if (g.mv!==G.turn) byT[g.t].mov += g.n; if (g.to) byT[g.t].ord += g.n; });
      if (id[0]==='@'){ const cg = MIL.cargoAt(a.id, id); h += `<div class="small muted">Carga: ${cg.land}/${cg.capL} terrestres · ${cg.air}/${cg.capA} aeronaves.</div>`; }
      UNIT_ORDER.filter(t=>byT[t]).forEach(t => { const u = UNITS[t], x = byT[t], st = MIL.us(a.id, t), xp = (a.xp && a.xp[t]) || 0, rk = MIL.rankOf(xp), nt = UPGRADE[t], ucost = nt && x.mov ? Game.upgradeUnitCost(a, t, x.mov) : 0;
        h += `<div class="law" data-tipu="${t}"><div class="row"><div class="grow"><div class="n">${u.ico} ${u.n}: ${x.n} <span class="muted small">(${x.mov} disponíveis${x.ord?', '+x.ord+' em marcha':''})</span> <span class="gold small" title="Experiência: ${Math.round(xp)} — bônus de combate +${Math.round((Math.min(.3, xp/300*.3))*100)}%">${rk[1]} ${rk[0]}</span></div>
          <div class="d">Atq ${st.a.join('/')} · Def ${st.d.join('/')} · HP ${st.hp} · ${u.dom==='L'?'mov '+st.mv:u.dom==='A'?'alcance '+st.mv+'°':'saltos '+st.mv}${u.cap?' · carga '+(u.cap.L?u.cap.L+'🪖':u.cap.A+'✈️'):''}</div></div>
          <input type="number" min="0" max="${x.mov}" value="${x.mov}" data-mv="${t}" style="width:62px" ${x.mov?'':'disabled'}></div>${nt && x.mov ? `<div class="row"><button class="small" data-a="uunit" data-t="${t}" title="Troca as unidades disponíveis aqui pela versão mais nova, pagando 35% do custo">⬆ Modernizar → ${UNITS[nt].ico} ${UNITS[nt].n} (${fmt(ucost)})</button></div>` : ''}</div>`; });
      h += `<div class="row" style="flex-wrap:wrap"><button class="primary" data-a="move">🎯 Mover / atacar</button><button class="small danger" data-a="disband">Dispensar</button><button class="small" data-a="merge" title="Junta pilhas do mesmo tipo e mesmo estado de movimento">🔗 Mesclar pilhas</button>${myG.some(g=>g.to)?'<button class="small" data-a="cancelOrd">✖ Cancelar ordens de marcha</button>':''}</div>
        <div class="small muted">🪖 Terra: 1 passo/turno (tanques 2) por território amigo. ✈️ Ar: ataca e volta. 🚢 Mar: navegam pelas zonas marítimas; para embarcar, selecione <b>transportes + tropas</b> no porto e escolha uma zona; depois selecione as tropas na zona e clique numa costa para desembarcar ou invadir.</div>`;
    }
    if (others.length){
      const byO = {}; others.forEach(g => (byO[g.o] = byO[g.o]||[]).push(g));
      for (const o in byO){ const A = G.actors[o]; const hostile = a && A && Game.atWar(a.id, o); if (a && !hostile && Game.intel(a.id, o) < 1){ h += `<div class="law"><div class="n">${A?A.name:'?'}</div><div class="small muted">❓ forças desconhecidas (sem informação sobre esta nação)</div></div>`; continue; }
        h += `<div class="law"><div class="n">${A?A.name:'?'} ${hostile?'<span class="bad small">(inimigo)</span>':''}</div><div class="chips">${byO[o].map(g => (hostile && UNITS[g.t].stealth) ? '<span>❓ unidade oculta</span>' : `<span>${UNITS[g.t].ico} ${UNITS[g.t].n}: ${g.n}</span>`).join('')}</div></div>`; }
    }
    return h;
  }
  /* ----- Construir ----- */
  function tabConstruir(a){
    const id = S.sel;
    if (!a || !id || id[0]==='@' || !G.prov[id] || G.prov[id].o!==a.id) return `<p class="muted">Selecione uma província <b>sua</b> no mapa para construir. Visão geral na <a href="#" data-a="scrB">tela de construções</a>.</p>`;
    const P = G.prov[id];
    let h = `<div class="hd">${flag(a)}<div><div class="t">🏗️ ${PM[id].n}</div><div class="s">${P.b.length+(P.cq?1:0)}/${Game.slotsOf(id)} terrenos · jazida: ${RES_NAMES[P.res]} · tesouro ${fmt(a.treasury)}</div></div></div>`;
    if (P.cq) h += `<div class="law on"><div class="row"><div class="grow n">🚧 ${BUILDINGS[P.cq.t].ico} ${BUILDINGS[P.cq.t].n} em obras — ${P.cq.left} mês(es)</div>${P.cq.left>1?`<button class="small" data-a="rushb" title="Paga um extra para concluir no próximo turno">⚡ Acelerar</button>`:''}</div></div>`;
    h += `<div class="small" style="margin:6px 0">🧭 Especialização: ${P.spec?`<b>${SPEC[P.spec].ico} ${SPEC[P.spec].n}</b> — ${SPEC[P.spec].d}`:'<span class="muted">nenhuma</span>'}</div><div class="row" style="flex-wrap:wrap">${Object.keys(SPEC).map(k => `<button class="small ${P.spec===k?'good':''}" data-a="spec" data-k="${k}" title="${SPEC[k].d}">${SPEC[k].ico} ${SPEC[k].n}</button>`).join('')}${P.spec?'<button class="small" data-a="spec" data-k="">✖ Remover</button>':''}</div><div class="small muted">Muda de verdade o que a província rende (custa meio mês de receita).</div>`;
    if (P.b.length){ h += `<h3>Construído</h3>`; P.b.forEach(t => { const d = BUILDINGS[t]; const lv = Game.blv(id, t); const uerr = Game.canUpgrade(a.id, id, t);
      h += `<div class="law" data-tipb="${t}"><div class="row"><div class="grow"><div class="n">${d.ico} ${d.n} <span class="gold small">${'▰'.repeat(lv)}${'▱'.repeat(3-lv)} nível ${lv}</span></div><div class="d">${d.d} · efeitos ×${LVL_MULT(lv)}${uerr&&lv<3?` <span class="muted">(${uerr})</span>`:''}</div></div>
        <div style="display:flex;flex-direction:column;gap:3px"><button class="small ${uerr?'':'good'}" data-a="upg" data-t="${t}" ${uerr?'disabled':''}>⬆ ${fmt(Game.upgradeCost(a,id,t))}</button><button class="small danger" data-a="demol" data-t="${t}">Demolir</button></div></div></div>`; }); }
    ['eco','ind','mil','gov','civ'].forEach(cat => {
      h += `<h3>${BCAT[cat]}</h3>`;
      BUILD_ORDER.filter(t=>BUILDINGS[t].cat===cat).forEach(t => { const d = BUILDINGS[t]; const err = Game.canBuild(a.id,id,t); const cost = Game.buildCost(a,id,t);
        const mat = BMAT[t] ? ' · '+Object.entries(BMAT[t]).map(([r,q])=>`${RESOURCES[r].ico}${q}`).join(' ') : '';
        h += `<div class="law" data-tipb="${t}" style="${err?'opacity:.6':''}"><div class="row"><div class="grow"><div class="n">${d.ico} ${d.n} <span class="muted small">· ${d.time}m${mat}</span></div><div class="d">${d.d}${err?` <span class="bad">${err}</span>`:''}</div></div><button class="small ${err?'':'good'}" data-a="build" data-t="${t}" ${err?'disabled':''}>${fmt(cost)}</button></div></div>`; });
    });
    return h;
  }
  /* ----- Recrutar (tropas e mísseis) ----- */
  function tabRecrutar(a){
    const id = S.sel;
    if (!a || !id || id[0]==='@' || !G.prov[id] || G.prov[id].o!==a.id) return `<p class="muted">Selecione uma província <b>sua</b> para recrutar. Tropas exigem quartel, fábrica de blindados, base aérea ou naval; mísseis exigem fábrica de mísseis.</p>`;
    const P = G.prov[id];
    let h = `<div class="hd">${flag(a)}<div><div class="t">🎖️ ${PM[id].n}</div><div class="s">${P.b.filter(t=>BUILDINGS[t].cat==='mil').map(t=>BUILDINGS[t].ico+' '+BUILDINGS[t].n).join(' · ')||'Sem prédios militares'}</div></div></div>
      <div class="small muted">Preço por ponto: ${fmt(a.c.pp)} × doutrina ${Game.docCost(a,'inf').toFixed(2)} · mão de obra ${Math.round(a.c.pts)}/${Math.round(a.c.manCap)} · <a href="#" data-a="scrU">🔓 desbloqueios</a> · <a href="#" data-a="scrR">📦 recursos</a></div>
      <label class="small"><input type="checkbox" data-a="auto" ${a.autoTrade?'checked':''}> Comprar automaticamente materiais que faltarem</label>
      <label class="small"><input type="checkbox" data-a="autoref" ${a.autoRef?'checked':''}> Reforço automático: tropas novas marcham sozinhas para o front mais próximo</label>`;
    if (P.q.length) h += `<div class="law on"><div class="n">Fila: ${P.q.map((q,qi)=>`${q.n}× ${q.m?MISSILES[q.m].ico:UNITS[q.t].ico} (${q.left}m)${q.left>1?` <button class="small" data-a="rushq" data-i="${qi}" title="Paga um extra para ficar pronto no próximo turno">⚡</button>`:''}`).join(' · ')}</div></div>`;
    [['L','🪖 Terrestres'],['A','✈️ Aéreas'],['S','🚢 Navais']].forEach(([dom, title]) => {
      h += `<h3>${title}</h3>`;
      UNIT_ORDER.filter(t => UNITS[t].dom===dom).forEach(t => { const u = UNITS[t]; const err = Game.canTrain(a.id,id,t,1); const cost = Game.trainCost(a,t,1); const st = MIL.us(a.id,t);
        const mat = u.mat ? Object.entries(u.mat).map(([r,q])=>`${RESOURCES[r].ico}${q}`).join(' ') : '';
        h += `<div class="law" data-tipu="${t}" style="${err?'opacity:.6':''}"><div class="row"><div class="grow"><div class="n">${u.ico} ${u.n} ${u.rare?'<span class="gold small">★ rara</span>':''} <span class="muted small">· ${fmt(cost)} ${mat}</span></div>
          <div class="d">Atq ${st.a.join('/')} · Def ${st.d.join('/')} · HP ${st.hp} — ${u.d_}${err?` <span class="bad">${err}</span>`:''}</div></div>
          <input type="number" min="1" max="999" value="1" data-tr="${t}" style="width:54px" ${err&&!err.startsWith('Faltam')?'disabled':''}><button class="small ${err?'':'good'}" data-a="train" data-t="${t}" ${err&&!(err.startsWith('Faltam')&&a.autoTrade)?'disabled':''}>Treinar</button></div></div>`; });
    });
    h += `<h3>🚀 Mísseis</h3>`;
    if (!P.b.includes('fabmissil')) h += `<p class="muted small">Construa uma <b>Fábrica de mísseis</b> nesta província para produzir mísseis.</p>`;
    else MIS_ORDER.forEach(m => { const M = MISSILES[m]; const err = Game.canMakeMissile(a.id,id,m,1); const cost = Game.misCost(a,m,1);
      h += `<div class="law" style="${err?'opacity:.6':''}"><div class="row"><div class="grow"><div class="n">${M.ico} ${M.n} <span class="muted small">· estoque ${a.mis[m]||0} · ${fmt(cost)} · ${Object.entries(M.mat).map(([r,q])=>RESOURCES[r].ico+q).join(' ')}</span></div><div class="d">Alcance ${M.rng}° · ${M.d}${err?` <span class="bad">${err}</span>`:''}</div></div>
        <input type="number" min="1" max="50" value="1" data-mk="${m}" style="width:50px"><button class="small ${err?'':'good'}" data-a="mkmis" data-m="${m}" ${err&&!(err.startsWith('Faltam')&&a.autoTrade)?'disabled':''}>Produzir</button></div></div>`; });
    return h;
  }

  /* ---------- eventos do painel ---------- */
  $('#panel').addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = me(); const d = b.dataset; const T = selActor();
    if (b.tagName==='A') e.preventDefault();
    switch (d.a){
      case 'sel': { const p = toProv(d.id); if (p){ S.sel = p; S.tab = 'prov'; if (S.k<5) focusOn(p, 1.4); renderAll(); } return; }
      case 'tab': S.tab = d.t; renderAll(); return;
      case 'rpact': toast(Game.researchPact(a.id, d.id, d.on==='1').msg, 4500); break;
      case 'rshare': { const sel = document.getElementById('sh_'+d.id); toast(Game.shareTech(a.id, d.id, sel ? sel.value : '').msg, 4500); break; }
      case 'prog': toast(Game.startProgram(a.id, d.id).msg, 5000); break;
      case 'cyber': toast(Game.cyberAttack(a.id, T.id).msg, 6000); break;
      case 'bio': if (confirm('Usar arma biológica contra '+T.name+'? A infâmia mundial subirá muito.')) toast(Game.bioStrike(a.id, T.id).msg, 7000); break;
      case 'asktech': { const sel = document.getElementById('asktech'); toast(Game.askTech(a.id, T.id, sel ? sel.value : '').msg, 5000); break; }
      case 'rtech': toast(Game.setResearch(a.id, d.id).msg, 4000); break;
      case 'loan': toast(Game.takeLoan(a.id, d.l).msg, 5000); break;
      case 'uunit': { const inp = b.closest('.law').querySelector('[data-mv]'); toast(Game.upgradeUnits(a.id, S.sel, d.t, inp ? +inp.value : 0).msg, 4500); break; }
      case 'merge': toast(Game.mergeStacks(a.id, S.sel).msg, 2500); break;
      case 'rushb': toast(Game.rush(a.id, S.sel, 'b').msg, 4000); break;
      case 'rushq': toast(Game.rush(a.id, S.sel, 'q', +d.i).msg, 4000); break;
      case 'spec': toast(Game.setSpec(a.id, S.sel, d.k || null).msg, 3500); break;
      case 'proj': toast(Game.startProject(a.id, d.k).msg, 4500); break;
      case 'autoref': Game.setAutoRef(a.id, b.checked); return;
      case 'fpre': Game.fiscalPreset(a.id, d.n); toast('Pacote aplicado: '+FISC.presets[d.n].n, 3000); renderAll(); return;
      case 'goalvo': S.tab = 'alvo'; renderAll(); return;
      case 'scrB': showBuildScreen(); return;
      case 'scrT': showTroopsScreen(); return;
      case 'scrR': showResScreen(); tut('res'); return;
      case 'scrM': showMisScreen(); return;
      case 'scrU': showUnlockScreen(); return;
      case 'auto': Game.setAuto(a.id, b.checked); return;
      case 'act': if (d.n==='mobilizar') SFX.play('march'); toast(Game.doAction(a.id, d.n, d.r)); break;
      case 'pick': S.pick = S.pick===+d.id ? null : +d.id; renderPanel(); return;
      case 'nom': { const r = Game.appoint(a.id, d.r, S.pick); S.pick = null; toast(r.msg, 4200); break; }
      case 'poolnew': toast(Game.refreshPool(a.id).msg, 3500); break;
      case 'law': { const r = Game.setLaw(a.id, d.k, d.on==='1'); toast(r.msg); if (r.ok) tut('policy'); break; }
      case 'gov': toast(Game.changeGov(a.id, $('#govSel').value, 'reforma').msg); break;
      case 'pol': { const r = POL.setPolicy(a.id, d.c, d.o); toast(r.msg); if (r.ok) tut('policy'); break; }
      case 'doc': { const r = POL.setDoctrine(a.id, d.k); toast(r.msg); if (r.ok) tut('policy'); break; }
      case 'call': Game.answerCall(a.id, +d.i, d.j==='1'); break;
      case 'peace': toast(Game.manualPeace(a.id, +d.w).msg); break;
      case 'treaty': toast(Game.proposeTreaty(a.id, T.id, d.t).msg); break;
      case 'aid': toast(Game.sendAid(a.id, T.id, 1).msg); break;
      case 'sanction': Game.sanction(a.id, T.id); toast('Sanções impostas.'); break;
      case 'unsanction': Game.liftSanction(a.id, T.id); toast('Sanções suspensas.'); break;
      case 'breaktr': if (confirm('Romper tratado? Isso causa infâmia e fama de traidor.')){ Game.breakTreaty(a.id, T.id, d.t); toast('Tratado rompido.'); } break;
      case 'war': { if (!confirm(`Declarar guerra a ${T.name}?`)) return; toast(Game.declareWar(a.id, T.id).msg); break; }
      case 'spy': toast(Game.spyOp(a.id, T.id, d.o).msg); break;
      case 'nuke': showMisScreen(); return;
      case 'goal': toast(Game.setGoal(a.id, d.id).msg); break;
      case 'offer': if (d.y==='1') Game.acceptOffer(+d.i); else Game.declineOffer(+d.i); break;
      case 'newsf': S.newsF = d.f; break;
      case 'chartm': S.chartM = d.m; break;
      case 'save': showSlots(); return;
      case 'menu': showMenu(); return;
      case 'build': { const r = Game.buildBuilding(a.id, S.sel, d.t); toast(r.msg); if (r.ok) tut('build'); break; }
      case 'demol': if (confirm('Demolir este prédio?')) Game.demolish(a.id, S.sel, d.t); break;
      case 'train': { const inp = b.parentElement.querySelector('[data-tr]'); const r = Game.trainUnit(a.id, S.sel, d.t, +inp.value||1); toast(r.msg); if (r.ok) tut('train'); break; }
      case 'mkmis': { const inp = b.parentElement.querySelector('[data-mk]'); toast(Game.makeMissile(a.id, S.sel, d.m, +inp.value||1).msg); break; }
      case 'upg': toast(Game.upgradeBuilding(a.id, S.sel, d.t).msg); break;
      case 'prosp': toast(Game.prospect(a.id, S.sel).msg, 4200); break;
      case 'move': startMove(S.sel, readMv()); return;
      case 'disband': { const l = readMv(); if (!l.length || !confirm('Dispensar as unidades selecionadas?')) return; l.forEach(x => Game.disband(a.id, S.sel, x.t, x.n)); toast('Unidades dispensadas.'); break; }
      case 'cancelOrd': Game.LOC(S.sel).g.forEach(g => { if (g.o===a.id) delete g.to; }); toast('Ordens canceladas.'); break;
      case 'combined': { const r = MIL.combinedAttack(a.id, S.sel); toast(r.msg, 5200); Game.recalcAll(); renderAll(); if (r.battle && r.battle.rep) showReport(r.battle.rep); return; }
      case 'bombard': toast(MIL.bombard(a.id, S.sel).msg, 5000); break;
    }
    Game.recalcAll(); renderAll();
  });
  function readMv(){ return [...document.querySelectorAll('#panel [data-mv]')].map(i => ({t:i.dataset.mv, n:Math.max(0, Math.min(+i.max, Math.floor(+i.value||0)))})).filter(x=>x.n>0); }
  $('#panel').addEventListener('input', e => {
    const s = e.target.dataset.sl; if (!s) return;
    const a = me(); const sc = +e.target.dataset.sc || 100, v = +e.target.value/sc;
    Game.setBudget(a.id, s, v); e.target.nextElementSibling.textContent = sc===1000 ? tenths(s.startsWith('tx.') ? a.tx[s.slice(3)] : s.startsWith('sp.') ? a.sp[s.slice(3)] : s==='cb.rate' ? a.cb.rate : s==='cb.print' ? a.cb.print : v) : Math.round(v*100)+'%'; if (sc===1000) ecoUpdate(a); renderTop(); tut('budget');
  });

  /* ---------- telas ---------- */
  function showBuildScreen(){
    const a = me(); if (!a) return; Game.recalc(a);
    modalKind = 'screen';
    const bs = a.bs, cnt = bs.cnt, f = S.bfilter;
    const provs = a.prov.slice().sort((x,y)=>G.prov[y].gdp-G.prov[x].gdp);
    let h = `<h2>🏗️ Construções de ${a.name}</h2>
    <div class="row" style="flex-wrap:wrap">${['all','eco','ind','mil','gov','civ'].map(k=>`<button class="small ${f===k?'primary':''}" data-bf="${k}">${k==='all'?'Todas':BCAT[k]}</button>`).join('')}<span class="grow"></span><button class="small" data-close="1">✖ Fechar</button></div>
    <div class="chips" style="margin:8px 0">${BUILD_ORDER.filter(t=>cnt[t]&&(f==='all'||BUILDINGS[t].cat===f)).map(t=>`<span title="${BUILDINGS[t].d}">${BUILDINGS[t].ico} ${BUILDINGS[t].n}: ${cnt[t]}${BUILDINGS[t].lim?'/'+BUILDINGS[t].lim:''}</span>`).join('')||'<span>Nenhuma construção</span>'}</div>
    <div class="small muted">Efeitos nacionais: arrecadação +${(bs.inc*100).toFixed(1)}% · pesquisa +${(bs.tech*100).toFixed(0)}% · estabilidade +${bs.stab.toFixed(1)} · corrupção ${(bs.corr*100).toFixed(0)}% · crescimento +${(bs.grow*100).toFixed(2)}% · leis +${(bs.law*100).toFixed(0)}% · comércio +${(bs.trade*100).toFixed(0)}% · manutenção ${(bs.upk*100).toFixed(0)}%</div>
    <h3>Construção em massa</h3>
    <div class="row"><select id="massSel" class="grow">${BUILD_ORDER.filter(t=>f==='all'||BUILDINGS[t].cat===f).map(t=>`<option value="${t}">${BUILDINGS[t].emo} ${BUILDINGS[t].n}</option>`).join('')}</select><button class="primary small" data-mass="1">Construir onde for possível</button></div>
    <h3>Províncias (${provs.length})</h3>
    <div class="list" style="max-height:44vh;overflow:auto">${provs.map(pid => { const P = G.prov[pid];
      const bl = P.b.filter(t=>f==='all'||BUILDINGS[t].cat===f).map(t=>`<span title="${BUILDINGS[t].n}">${BUILDINGS[t].ico}</span>`).join('');
      return `<div><span class="grow"><b>${PM[pid].n}</b>${pid===a.capP?' <span class="gold">★</span>':''} <span class="muted small">${fmt(P.gdp*Game.pmult(pid))} · ${RES_NAMES[P.res]} · ${P.b.length+(P.cq?1:0)}/${Game.slotsOf(pid)}</span><br><span style="font-size:15px">${bl||'<span class="muted small">—</span>'}${P.cq?` 🚧${BUILDINGS[P.cq.t].ico}<span class="small muted">${P.cq.left}m</span>`:''}</span></span><button class="small" data-gp="${pid}" data-gt="construir">Construir aqui</button></div>`; }).join('')}</div>`;
    modal(h, 'wide');
  }
  function showTroopsScreen(){
    const a = me(); if (!a) return; Game.recalc(a);
    modalKind = 'screen';
    const ut = myUnitTotals(a), c = a.c;
    const locs = Game.allLocs().filter(id => Game.LOC(id).g.some(g=>g.o===a.id));
    const qs = a.prov.filter(pid => G.prov[pid].q.length);
    let h = `<h2>🪖 Forças armadas de ${a.name}</h2>
    <div class="row"><span class="small muted">Doutrina: <b>${DOCTRINES[a.doc].n}</b></span><span class="grow"></span><button class="small" data-sc="U">🔓 Desbloqueios</button><button class="small" data-sc="M">🚀 Mísseis</button><button class="small" data-close="1">✖ Fechar</button></div>
    <div class="grid">
      <div class="card"><div class="l">Unidades / pontos</div><div class="v">${ut.n.toLocaleString('pt-BR')} <small>${Math.round(c.pts)} pts (limite ${Math.round(c.manCap)})</small></div></div>
      <div class="card"><div class="l">Poder · Manutenção</div><div class="v">${Math.round(Game.power(a)).toLocaleString('pt-BR')} <small>${fmt(c.upkeep)}/mês · ⛽${(c.fuel||0).toFixed(1)}/mês</small></div></div></div>
    <div class="chips" style="margin:8px 0">${UNIT_ORDER.filter(t=>ut.t[t]).map(t=>`<span data-tipu="${t}">${UNITS[t].ico} ${UNITS[t].n}: <b>${ut.t[t]}</b>${(a.xp&&a.xp[t]>=30)?' <span class="gold" title="veteranos">'+'★'.repeat(Math.min(3,Math.floor(a.xp[t]/100)+1))+'</span>':''}</span>`).join('')}</div>
    <h3>Onde estão (${locs.length} locais)</h3>
    <div class="list" style="max-height:38vh;overflow:auto">${locs.sort((x,y)=>unitTotal(Game.LOC(y))-unitTotal(Game.LOC(x))).map(id => { const L = Game.LOC(id); const mov = L.g.some(g=>g.o===a.id&&g.mv!==G.turn);
      const ord = L.g.filter(g=>g.o===a.id&&g.to); const where = id[0]==='@' ? '🌊 ' : (L.o!==a.id ? '('+Game.nm(L.o)+') ' : '');
      return `<div><span class="grow"><b>${where}${Game.lname(id)}</b>${ord.length?` <span class="small" style="color:#4aa3ff">🧭 → ${Game.lname(ord[0].to)}</span>`:''}<br><span style="font-size:14px" class="chips">${unitChips(L, a.id)}</span></span>
        <button class="small" data-gp="${id}" data-gt="prov">Ver</button><button class="small primary" data-gm="${id}" ${mov?'':'disabled'}>Mover tudo…</button></div>`; }).join('')||'<div class="muted">Sem tropas.</div>'}</div>
    ${qs.length?`<h3>Em produção</h3><div class="list">${qs.map(pid=>`<div><span class="grow">${PM[pid].n}: ${G.prov[pid].q.map(q=>`${q.n}× ${q.m?MISSILES[q.m].ico:UNITS[q.t].ico} (${q.left}m)`).join(' · ')}</span></div>`).join('')}</div>`:''}`;
    modal(h, 'wide');
  }
  function showResScreen(){ tut('res');
    const a = me(); if (!a) return; Game.recalc(a);
    modalKind = 'screen';
    const fl = a.flow || {};
    const others = Game.liveActors().filter(x => x.id!==a.id).sort((x,y)=>x.name.localeCompare(y.name,'pt'));
    let h = `<h2>📦 Recursos e comércio — ${a.name}</h2>
    <div class="row"><label class="small"><input type="checkbox" data-auto2="1" ${a.autoTrade?'checked':''}> Gestor automático (vende excedentes e compra o que falta)</label><span class="grow"></span><button class="small" data-close="1">✖ Fechar</button></div>
    <div class="small muted">Tesouro: ${fmt(a.treasury)}. Preços em US$ por unidade. Escassez de alimentos e bens derruba estabilidade; de aço, eletrônicos e combustível freia a economia (e combustível enfraquece o exército).</div>
    <div class="list" style="max-height:42vh;overflow:auto">${RES_ORDER.map(r => { const R = RESOURCES[r], f = fl[r]||{p:0,c:0}, st = a.res[r]||0, sh = a.short && a.short[r];
      return `<div data-tipr="${r}"><span style="width:24px">${R.ico}</span><span class="grow"><b>${R.n}</b>${R.raw?'':' <span class="muted small">(industrial)</span>'} ${sh?`<span class="bad small">⚠ falta ${Math.round(sh*100)}%</span>`:''}<br><span class="small muted">estoque ${st.toFixed(1)} · +${f.p.toFixed(1)} / −${f.c.toFixed(1)} por mês · mercado: vende ${fmt(ECO.priceSell(a,r))} · compra ${fmt(ECO.priceBuy(a,r))}</span></span>
        <input type="number" min="1" value="10" data-q="${r}" style="width:58px"><button class="small" data-sell="${r}">Vender</button><button class="small good" data-buy="${r}">Comprar</button></div>`; }).join('')}</div>
    <h3>Acordos de fornecimento (${G.deals.filter(d=>d.s===a.id||d.b===a.id).length})</h3>
    <div class="list">${G.deals.filter(d=>d.s===a.id||d.b===a.id).map(d => `<div><span class="grow">${d.s===a.id?'Você vende a':'Você compra de'} <b>${Game.nm(d.s===a.id?d.b:d.s)}</b>: ${d.q} ${RESOURCES[d.r].ico}${RESOURCES[d.r].n}/mês a ${fmt(d.p)} (${d.left}m restantes)</span><button class="small danger" data-cdeal="${d.id}">Cancelar</button></div>`).join('') || '<div class="muted small">Nenhum acordo ativo.</div>'}</div>
    <h3>Propor novo acordo</h3>
    <div class="row" style="flex-wrap:wrap"><select id="dDir"><option value="sell">Vender para</option><option value="buy">Comprar de</option></select>
      <select id="dTo" style="max-width:180px">${others.map(x=>`<option value="${x.id}">${x.name}</option>`).join('')}</select>
      <select id="dRes">${RES_ORDER.map(r=>`<option value="${r}">${RESOURCES[r].emo} ${RESOURCES[r].n}</option>`).join('')}</select></div>
    <div class="row" style="flex-wrap:wrap">Qtd/mês <input type="number" id="dQ" value="5" min="1" style="width:60px"> Preço/un <input type="number" id="dP" step="0.01" value="${ECO.priceSell(a,'alimentos').toFixed(2)}" style="width:80px"> Meses <input type="number" id="dM" value="12" min="1" style="width:50px"><button class="primary small" data-deal="1">Propor</button></div>
    <div class="small muted">A IA aceita se precisar do recurso (ou tiver excedente) e o preço estiver perto do mercado. Acordos comerciais e boa opinião ajudam.</div>
    <h3>🚫 Embargos</h3>
    <div class="list">${G.emb.filter(x=>x.by===a.id||x.to===a.id).map(x => `<div><span class="grow">${x.by===a.id?'Você embarga':'<b>'+Game.nm(x.by)+'</b> embarga você em'} ${RESOURCES[x.r].ico} ${RESOURCES[x.r].n} ${x.by===a.id?'contra <b>'+Game.nm(x.to)+'</b>':''}</span>${x.by===a.id?`<button class="small" data-unemb="${x.to}|${x.r}">Suspender</button>`:''}</div>`).join('') || '<div class="muted small">Nenhum embargo envolvendo você.</div>'}</div>
    <div class="row" style="flex-wrap:wrap"><select id="eTo" style="max-width:170px">${others.map(x=>`<option value="${x.id}">${x.name}</option>`).join('')}</select><select id="eRes">${RES_ORDER.map(r=>`<option value="${r}">${RESOURCES[r].emo} ${RESOURCES[r].n}</option>`).join('')}</select><button class="small danger" data-emb="1">Decretar embargo</button></div>
    <div class="small muted">O alvo paga 30% mais caro por esse recurso (por embargador), perde acordos com você e a opinião dele piora.</div>
    <h3>🛢️ Cartéis</h3>
    <div class="list">${G.cartels.map(c => { const mine = c.m.includes(a.id); const share = ECO.cartelShare(c); return `<div><span class="grow"><b>${c.n}</b> ${RESOURCES[c.r].ico} <span class="small muted">${c.m.length} membro(s) · controla ${Math.round(share*100)}% da produção mundial · preço +${Math.round(Math.min(.9,share*1.6)*100)}%</span><br><span class="small muted">${c.m.slice(0,10).map(Game.nm).join(', ')}${c.m.length>10?'…':''}</span></span>${mine?`<button class="small" data-cleave="${c.id}">Sair</button>`:`<button class="small good" data-cjoin="${c.id}">Entrar</button>`}</div>`; }).join('') || '<div class="muted small">Nenhum cartel.</div>'}</div>
    <div class="row" style="flex-wrap:wrap"><select id="cRes">${RES_ORDER.filter(r=>RESOURCES[r].raw).map(r=>`<option value="${r}">${RESOURCES[r].emo} ${RESOURCES[r].n}</option>`).join('')}</select><button class="small" data-cnew="1">Fundar cartel</button><select id="cInv" style="max-width:170px">${others.map(x=>`<option value="${x.id}">${x.name}</option>`).join('')}</select><button class="small" data-cinvite="1">Convidar produtor</button></div>
    <div class="small muted">Quanto maior a fatia da produção mundial, mais o cartel encarece o recurso para todos — e mais os membros lucram. Só produtores entram.</div>
    <h3>Mercado mundial</h3><div class="chips">${RES_ORDER.map(r=>{ const M = G.mkt[r]; const t = M.p/M.base; return `<span title="${RESOURCES[r].n}">${RESOURCES[r].ico} ${fmt(M.p)} <b style="color:${t>1.15?'#e5584f':t<.85?'#4fc27a':'#aaa'}">${t>1.15?'▲':t<.85?'▼':'•'}</b></span>`; }).join('')}</div>`;
    modal(h, 'wide');
    const sel = $('#dRes'); if (sel) sel.onchange = () => { const r = sel.value; $('#dP').value = ($('#dDir').value==='sell' ? ECO.priceSell(a,r) : ECO.priceBuy(a,r)).toFixed(3); };
  }
  function showArtScreen(){
    const a = me(); if (!a) return; modalKind = 'screen';
    const bs = MIL.batteries(a.id), aco = a.res.aco || 0;
    const tot = bs.reduce((s,b) => s + b.list.reduce((q,x) => q + x.n, 0), 0), rdy = bs.reduce((s,b) => s + b.list.reduce((q,x) => q + x.left, 0), 0);
    let h = `<h2>💥 Artilharia — ${a.name}</h2><div class="row"><span class="small muted">Alcance em graus (distância real entre províncias): artilharia ${UNITS.art.rng}°, autopropulsada ${UNITS.spg.rng}°, MLRS ${UNITS.mlrs.rng}°. Cada disparo consome aço (e combustível, no MLRS). Bombardear antes de atacar dá <b>fogo preparatório</b> (+ataque no mesmo turno). O inimigo pode localizar sua bateria (radar ou contrabateria) e revidar no turno seguinte.</span><button class="small" id="artClose">Fechar</button></div>
    <div class="chips"><span>🔩 Aço: <b class="${aco<1?'bad':''}">${aco.toFixed(2)}</b></span><span>⛽ Combustível: <b>${(a.res.combustivel||0).toFixed(1)}</b></span><span>💥 Baterias prontas: <b>${rdy}</b> / ${tot}</span></div>
    <h3>Baterias (${bs.length})</h3><div style="max-height:56vh;overflow:auto">${bs.map(b => `<div class="law"><div><b>${Game.lname(b.loc)}</b> <span class="small muted">· ${b.list.map(x => `${UNITS[x.t].ico} ${UNITS[x.t].n} ×${x.n} <span class="${x.left?'ok':'bad'}">(${x.left?x.left+' pronta(s)':'já disparou'})</span>`).join(' · ')}</span></div>
      <div class="chips">${b.targets.length ? b.targets.map(t => `<button class="small danger" data-artfire="${b.loc}|${t.id}" title="${t.d.toFixed(1)}° de distância">🎯 ${Game.lname(t.id)} <span class="muted">(${t.d.toFixed(1)}° · inimigo ~${Math.round(t.str)})</span></button>`).join('') : `<span class="small muted">${b.rmax ? 'Nenhum alvo inimigo ao alcance.' : 'Todas já dispararam neste turno.'}</span>`}</div></div>`).join('') || '<div class="muted">Você não tem artilharia. Recrute em províncias com Quartel (comum) ou Blindados (autopropulsada, MLRS).</div>'}</div>`;
    modal(h, 'wide');
    const c = $('#artClose'); if (c) c.onclick = () => { closeModal(); modalKind = null; renderAll(); };
  }
  function showMisScreen(){
    const a = me(); if (!a) return;
    modalKind = 'screen';
    const las = MIL.launchers(a.id);
    let h = `<h2>🚀 Mísseis — ${a.name}</h2><div class="row"><span class="small muted">Produza em províncias com Fábrica de mísseis (aba Recrutar). Lançadores: silos, baterias costeiras, lançadores móveis, destróieres, cruzadores, submarinos e bombardeiros.</span><span class="grow"></span><button class="small" data-close="1">✖ Fechar</button></div>
    <h3>Estoque</h3><div class="chips">${MIS_ORDER.map(m=>`<span title="${MISSILES[m].d}">${MISSILES[m].ico} ${MISSILES[m].n}: <b>${a.mis[m]||0}</b> <span class="muted">(${MISSILES[m].rng}°)</span></span>`).join('')}</div>
    <h3>Lançadores (${las.length})</h3><div class="list" style="max-height:46vh;overflow:auto">${las.map(la => {
      const lbl = la.t==='silo' ? '🚀 Silo de mísseis' : la.t==='bateria' ? '🏰 Bateria costeira' : `${UNITS[la.t].ico} ${UNITS[la.t].n} ×${la.n}`;
      const ms = MIS_ORDER.filter(m => MISSILES[m].lau.includes(la.t));
      return `<div><span class="grow"><b>${lbl}</b> em ${Game.lname(la.loc)} <span class="small muted">· ${la.left} disparo(s) neste turno</span></span>${ms.map(m=>`<button class="small ${a.mis[m]&&la.left?'danger':''}" data-launch="${la.k}" data-m="${m}" ${a.mis[m]&&la.left?'':'disabled'} title="${MISSILES[m].n} (alcance ${MISSILES[m].rng}°)">${MISSILES[m].ico}${a.mis[m]||0}</button>`).join('')}</div>`; }).join('') || '<div class="muted">Nenhum lançador. Construa um silo, uma bateria costeira ou recrute lançadores móveis.</div>'}</div>
    <div class="small muted">Defesas antiaéreas, radares, antiaéreas e navios de escolta podem interceptar mísseis (exceto hipersônicos).</div>`;
    modal(h, 'wide');
  }
  function showUnlockScreen(){
    const a = me(); if (!a) return;
    modalKind = 'screen';
    let h = `<h2>🔓 Unidades e mísseis raros</h2><div class="row"><span class="small muted">Como no atWar, unidades raras também podem aparecer ao capturar províncias (7% de chance).</span><span class="grow"></span><button class="small" data-close="1">✖ Fechar</button></div><div class="list">`;
    UNIT_ORDER.filter(t => UNITS[t].rare).forEach(t => { const U = UNITS[t]; const have = a.unl[t]; const only = U.only && !U.only.includes(a.cap);
      h += `<div><span style="font-size:20px">${U.ico}</span><span class="grow"><b>${U.n}</b> <span class="small muted">tec ${U.tech}${U.only?' · '+U.only.map(c=>CM[c]?CM[c].name:c).join('/'):''}</span><br><span class="small muted">${U.d_}</span></span>${have?'<span class="ok">✔ liberada</span>':only?'<span class="muted small">só por captura</span>':`<button class="small" data-unl="${t}" ${a.tech<U.tech?'disabled':''}>${fmt(Game.unlockCost(a,t))}</button>`}</div>`; });
    MIS_ORDER.filter(m => MISSILES[m].rare).forEach(m => { const M = MISSILES[m]; const have = a.unl['m_'+m];
      h += `<div><span style="font-size:20px">${M.ico}</span><span class="grow"><b>${M.n}</b> <span class="small muted">tec ${M.tech}</span><br><span class="small muted">${M.d}</span></span>${have?'<span class="ok">✔ liberado</span>':`<button class="small" data-unlm="${m}" ${a.tech<M.tech?'disabled':''}>${fmt(a.inc*6)}</button>`}</div>`; });
    modal(h + '</div>', 'wide');
  }
  function showReport(rep){ if (SCN.cur || SCN.q.length){ SCN.after.push(rep); return; } showReportNow(rep); }
  function showReportNow(rep){
    modalKind = 'screen';
    const types = new Set(Object.keys(rep.att0).concat(Object.keys(rep.def0)));
    const row = (side0, side1) => [...types].filter(t => side0[t]).map(t => `<div>${UNITS[t].ico} ${UNITS[t].n}: ${side0[t]} → <b>${Math.max(0,side1[t]||0)}</b></div>`).join('') || '<div class="muted">—</div>';
    const res = rep.captured ? '<span class="ok">✔ Província conquistada!</span>' : rep.win ? '<span class="ok">✔ Vitória</span>' : '<span class="bad">✘ Os atacantes recuaram</span>';
    modal(`${hero('battle')}<h2>⚔️ Relatório de batalha — ${Game.lname(rep.loc)}</h2><p>${U2H(res)} · ${rep.rounds.length} rodada(s)${rep.bonus.firstA?' · ataque furtivo':''}${rep.bonus.firstD?' · emboscada furtiva':''} · defesa ×${rep.bonus.dbonus.toFixed(2)}${rep.bonus.amph<1?' · penalidade de desembarque':''}${rep.bonus.ter?' · terreno: '+TERRAIN[rep.bonus.ter].ico+' '+TERRAIN[rep.bonus.ter].n:''}${rep.bonus.cerco?' · defensores cercados (−15%)':''}${rep.bonus.sup&&rep.bonus.sup<1?' · linhas de suprimento esticadas (−8%)':''}</p>
      <div class="grid"><div class="card"><div class="l">Atacante: ${Game.nm(rep.a)}</div>${row(rep.att0, rep.att1)}</div><div class="card"><div class="l">Defensor: ${rep.d?Game.nm(rep.d):'—'}</div>${row(rep.def0, rep.def1)}</div></div>
      <button class="choice" data-close="1">OK</button>`);
  }

  /* ---------- modais ---------- */
  const ov = $('#overlay');
  function modal(html, cls){ ov.innerHTML = `<div class="modal ${cls||''}">${html}</div>`; ov.classList.add('show'); }
  function closeModal(){ ov.classList.remove('show'); ov.innerHTML = ''; }
  let modalKind = null;
  function checkModals(){
    if (G.over){ if (modalKind!=='over' && modalKind!=='over-seen') showOver(); return; }
    if (['menu','setup','switch','over','screen'].includes(modalKind)) return;
    const a = me(); if (!a){ if (modalKind){ closeModal(); modalKind=null; } return; }
    const q = G.events[a.id] && G.events[a.id][0];
    if (q){
      const info = Game.eventInfo(a.id, q);
      if (!info){ G.events[a.id].shift(); return checkModals(); }
      modalKind = 'event'; SFX.play(EV_SND[q.id] || 'alert');
      modal(`${hero(q.type==='terms'?'terms':q.id)}<h2>${info.title}</h2><p>${info.text}</p>${info.choices.map((c,i)=>`<button class="choice" data-ev="${i}">${c.t}<small>${c.d}</small></button>`).join('')}`);
      return;
    }
    if (modalKind==='event'){ closeModal(); modalKind=null; }
  }
  ov.addEventListener('click', e => {
    const t = e.target;
    const b = t.closest('[data-ev]'); if (b && modalKind==='event'){ const a = me(); const r = Game.resolveEvent(a.id, 0, +b.dataset.ev); closeModal(); modalKind=null; Game.recalcAll(); toast(r); renderAll(); return; }
    if (t.closest('[data-close]')){ closeModal(); modalKind=null; renderAll(); return; }
    const bf = t.closest('[data-bf]'); if (bf){ S.bfilter = bf.dataset.bf; showBuildScreen(); return; }
    const gp = t.closest('[data-gp]'); if (gp){ S.sel = gp.dataset.gp; S.tab = gp.dataset.gt || 'prov'; closeModal(); modalKind=null; focusOn(S.sel, 1.6); renderAll(); return; }
    const sc = t.closest('[data-sc]'); if (sc){ ({U:showUnlockScreen, M:showMisScreen, R:showResScreen})[sc.dataset.sc](); return; }
    const a0 = G ? me() : null;
    if (t.closest('[data-auto2]')){ Game.setAuto(a0.id, t.checked); return; }
    const sl = t.closest('[data-sell]'), by = t.closest('[data-buy]');
    if (sl || by){ const r = (sl||by).dataset[sl?'sell':'buy']; const q = +ov.querySelector('[data-q="'+r+'"]').value||1; const res = sl ? ECO.sell(a0, r, q) : ECO.buy(a0, r, q); toast(res.msg); renderTop(); showResScreen(); return; }
    if (t.closest('[data-deal]')){ const r = ECO.proposeDeal(a0.id, $('#dTo').value, $('#dRes').value, +$('#dQ').value, +$('#dP').value, $('#dDir').value, +$('#dM').value); toast(r.msg, 5000); showResScreen(); return; }
    const cd = t.closest('[data-cdeal]'); if (cd){ ECO.cancelDeal(a0.id, +cd.dataset.cdeal); toast('Acordo cancelado (opinião do parceiro cai).'); showResScreen(); return; }
    if (t.closest('[data-emb]')){ toast(ECO.embargo(a0.id, $('#eTo').value, $('#eRes').value).msg, 4500); showResScreen(); return; }
    const ue = t.closest('[data-unemb]'); if (ue){ const [to, r] = ue.dataset.unemb.split('|'); ECO.liftEmbargo(a0.id, to, r); toast('Embargo suspenso.'); showResScreen(); return; }
    if (t.closest('[data-cnew]')){ toast(ECO.createCartel(a0.id, $('#cRes').value).msg, 4500); showResScreen(); return; }
    const cj = t.closest('[data-cjoin]'); if (cj){ toast(ECO.joinCartel(a0.id, +cj.dataset.cjoin).msg, 4500); showResScreen(); return; }
    const cl = t.closest('[data-cleave]'); if (cl){ ECO.leaveCartel(a0.id, +cl.dataset.cleave); toast('Você saiu do cartel.'); showResScreen(); return; }
    if (t.closest('[data-cinvite]')){ const cr = G.cartels.find(x => x.r===$('#cRes').value && x.m.includes(a0.id)); toast(cr ? ECO.joinCartel($('#cInv').value, cr.id).msg : 'Você precisa ser membro de um cartel deste recurso.', 4500); showResScreen(); return; }
    const ss = t.closest('[data-slot-save]'); if (ss){ Store.save(+ss.dataset.slotSave).then(ok => { if (ok) toast('Salvo no slot '+ss.dataset.slotSave+'.'); showSlots(); }); return; }
    const sl2 = t.closest('[data-slot-load]'); if (sl2){ Store.load(+sl2.dataset.slotLoad).then(ok => { if (ok){ afterLoad(); toast('Jogo carregado.'); } else toast('Falha ao carregar este slot.'); }); return; }
    const sd = t.closest('[data-slot-del]'); if (sd){ Store.del(+sd.dataset.slotDel); showSlots(); return; }
    if (t.closest('[data-export]')){ exportFile(); return; }
    if (t.closest('[data-import]')){ importFile(); return; }
    const af = t.closest('[data-artfire]'); if (af){ const [lo, tg] = af.dataset.artfire.split('|'); const r = MIL.bombard(a0.id, tg, {from:lo}); toast(r.msg, 5600); Game.recalcAll(); renderTop(); showArtScreen(); return; }
    const lc = t.closest('[data-launch]'); if (lc){ startMissile(lc.dataset.m, lc.dataset.launch); return; }
    const ul = t.closest('[data-unl]'); if (ul){ toast(Game.unlockUnit(a0.id, ul.dataset.unl).msg); renderTop(); showUnlockScreen(); return; }
    const um = t.closest('[data-unlm]'); if (um){ toast(Game.unlockMissile(a0.id, um.dataset.unlm).msg); renderTop(); showUnlockScreen(); return; }
    const gm = t.closest('[data-gm]'); if (gm){ const a = me(); const pid = gm.dataset.gm; const list = []; Game.LOC(pid).g.forEach(g => { if (g.o===a.id && g.mv!==G.turn){ const x = list.find(y=>y.t===g.t); if (x) x.n += g.n; else list.push({t:g.t, n:g.n}); } }); startMove(pid, list); return; }
    if (t.closest('[data-mass]')){ const a = me(); const r = Game.massBuild(a.id, $('#massSel').value); Game.recalcAll(); if (r.pending) { renderTop(); return; } toast(`${r.n} obra(s) iniciada(s) por ${fmt(r.spent)}.${r.last?' '+r.last:''}`); renderTop(); showBuildScreen(); return; }
    const m = t.closest('[data-mn]'); if (m) menuAct(m.dataset.mn, m);
    if (t.closest('#swGo')){ closeModal(); modalKind=null; const pa = me(); if (pa){ S.sel = pa.capP; focusOn(pa.capP, 2.2); } renderAll(); }
    if (t.closest('#ngGo')) startFromSetup();
  });
  ov.addEventListener('mousedown', e => { if (e.target===ov && modalKind==='screen'){ closeModal(); modalKind=null; renderAll(); } });
  $('#bBuild').onclick = showBuildScreen; $('#bTroops').onclick = showTroopsScreen; $('#bRes').onclick = showResScreen; $('#bMis').onclick = showMisScreen; $('#bArt').onclick = showArtScreen;


  /* ---------- salvar/carregar em vários slots (gzip) + exportar/importar arquivo ---------- */
  const Store = (function(){
    const b64 = u8 => { let s = ''; for (let i=0;i<u8.length;i+=0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i+0x8000)); return btoa(s); };
    const unb64 = t => { const s = atob(t); const u = new Uint8Array(s.length); for (let i=0;i<s.length;i++) u[i] = s.charCodeAt(i); return u; };
    async function pack(str){ try { if (window.CompressionStream){ const buf = await new Response(new Blob([str]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer(); return 'gz:' + b64(new Uint8Array(buf)); } } catch(e){} return 'raw:' + str; }
    async function unpack(p){ if (p.startsWith('gz:')){ return await new Response(new Blob([unb64(p.slice(3))]).stream().pipeThrough(new DecompressionStream('gzip'))).text(); } return p.slice(4); }
    const meta = n => { try { return JSON.parse(localStorage.getItem('geo7_meta_'+n)); } catch(e){ return null; } };
    async function save(n){
      if (!G || G.tut) return false;
      try { const str = Game.serialize(); const p = await pack(str); localStorage.setItem('geo7_slot_'+n, p);
        const a = Game.findPlayerActor(0) || Game.curActor(); localStorage.setItem('geo7_meta_'+n, JSON.stringify({n, year:G.year, month:G.month, who:a?a.name:'Observador', region:G.region||'mundo', at:Date.now(), kb:Math.round(p.length/1024)})); return true; }
      catch(e){ if (n!==0) toast('Não foi possível salvar (armazenamento cheio?). Exporte para arquivo.', 5000); return false; }
    }
    async function load(n){ const p = localStorage.getItem('geo7_slot_'+n); if (!p) return false; try { return Game.deserialize(await unpack(p)); } catch(e){ return false; } }
    const has = n => !!localStorage.getItem('geo7_slot_'+n);
    const del = n => { localStorage.removeItem('geo7_slot_'+n); localStorage.removeItem('geo7_meta_'+n); };
    return {save, load, has, del, meta};
  })();
  function afterLoad(){ G = Game.G; closeModal(); modalKind = null; S.sel = null; endMove(); renderModes(); fit(); fitRegion(); const a = Game.curActor(); if (a && G.region==='mundo') focusOn(a.capP, 3.2); else if (a) focusOn(a.capP, 2.4); renderAll(); }
  function exportFile(){
    const a = Game.findPlayerActor(0) || Game.curActor(); const name = 'soberania-' + (a ? a.id : 'obs') + '-' + G.year + '-' + String(G.month+1).padStart(2,'0') + '.json';
    const url = URL.createObjectURL(new Blob([Game.serialize()], {type:'application/json'})); const el = document.createElement('a'); el.href = url; el.download = name; document.body.appendChild(el); el.click(); el.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast('Arquivo exportado: ' + name, 4500);
  }
  function importFile(){
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = () => { const f = inp.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { if (Game.deserialize(rd.result)){ afterLoad(); toast('Jogo importado.'); } else toast('Arquivo inválido.'); }; rd.readAsText(f); };
    inp.click();
  }
  function showSlots(){
    modalKind = 'menu';
    const rows = [0,1,2,3,4,5].map(n => { const m = Store.meta(n); const label = n===0 ? '🔄 Autosave' : '💾 Slot '+n;
      return `<div class="law"><div class="row"><div class="grow"><div class="n">${label}</div><div class="d">${m ? `${m.who} · ${MESES[m.month]}/${m.year} · ${REGIONS[m.region]?REGIONS[m.region].n:'Mundo'} · ${new Date(m.at).toLocaleString('pt-BR')} · ${m.kb} KB` : 'vazio'}</div></div>
        ${n>0 && G ? `<button class="small good" data-slot-save="${n}">Salvar aqui</button>` : ''}${m ? `<button class="small primary" data-slot-load="${n}">Carregar</button>` : ''}${m && n>0 ? `<button class="small danger" data-slot-del="${n}">✖</button>` : ''}</div></div>`; }).join('');
    modal(`<h2>💾 Salvar e carregar</h2><div class="small muted">O autosave é gravado a cada mês. Os slots 1–5 são seus. Os saves ficam compactados no navegador.</div>${rows}
      <div class="row" style="margin-top:8px;flex-wrap:wrap">${G?'<button data-export="1">⬇ Exportar para arquivo</button>':''}<button data-import="1">⬆ Importar de arquivo</button><span class="grow"></span><button data-mn="back">⬅ Voltar</button></div>`);
  }

  /* ---------- menu e setup ---------- */
  const APP_VER = 'v4.28';
  function showMenu(){
    modalKind = 'menu';
    const am = Store.meta(0), card = (k, ico, t, d, key, cls) => `<button class="mcard ${cls||''}" data-mn="${k}"><span class="mi">${ico}</span><span class="mt">${t}<kbd>${key}</kbd></span><small>${d}</small></button>`;
    const cont = G ? `<button class="mhero" data-mn="resume"><span class="mi">▶</span><span><b>Continuar partida atual</b><small>${(Game.curActor ? (Game.curActor()||{}).name : '') || ''} · ${MESES[G.month]||''}/${G.year}</small></span><kbd>Enter</kbd></button>`
      : am ? `<button class="mhero" data-mn="auto"><span class="mi">▶</span><span><b>Continuar do autosave</b><small>${am.who} · ${MESES[am.month]}/${am.year} · ${new Date(am.at).toLocaleString('pt-BR')}</small></span><kbd>Enter</kbd></button>` : '';
    modal(`<div class="mhead"><div class="globe">🌍</div><h1 class="title">GeoPolítica <small>${APP_VER}</small></h1><div class="sub">Geopolítica, províncias, construções, tropas, política, pesquisa e traições — ${IDS.length} nações, ${PROVS.length} províncias, 1 turno = 1 mês.</div></div>
      ${cont}
      <div class="mgrid">
        ${card('new','🆕','Novo jogo','1–4 jogadores no mesmo computador, países, regiões e finais históricos.','N')}
        ${card('tutorial','🎓','Tutorial com voz','Partida de treino narrada em português que ensina tudo.','T')}
        ${card('online','🌐','Jogar online','Crie uma sala ou entre com um código (até 4 jogadores).','O')}
        ${card('slots','💾','Salvar / carregar','5 slots + autosave, exportar e importar arquivo.','S')}
        ${card('help','📖','Como jogar','Resumo das regras, abas e atalhos.','H')}
        ${card('about','✨','Novidades','O que há de novo nesta versão.','V')}
        ${card('hist','📊','Histórico','Compare esta partida com as anteriores.','R')}
      </div>
      <div class="mfoot"><label><input type="checkbox" id="mCine" ${SCN.off?'':'checked'}> cenas de batalha</label><span class="grow"></span><span>Atalhos: N, T, O, S, H, V · Esc fecha</span></div>`);
    const c = document.getElementById('mCine'); if (c) c.onchange = e => { SCN.off = !e.target.checked; localStorage.setItem('geo_cine', SCN.off ? '0' : '1'); const o = document.getElementById('cineOff'); if (o) o.checked = SCN.off; };
  }
  document.addEventListener('keydown', e => {
    if (modalKind !== 'menu' || e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test((e.target||{}).tagName||'')) return;
    const m = {n:'new', t:'tutorial', o:'online', s:'slots', h:'help', v:'about', r:'hist'}[e.key.toLowerCase()];
    if (m){ e.preventDefault(); menuAct(m); } else if (e.key==='Enter'){ const b = ov.querySelector('.mhero'); if (b){ e.preventDefault(); b.click(); } }
  });
  function helpHtml(){
    return `<h2>📖 Como jogar</h2><div class="small" style="line-height:1.55">
    <p>Cada turno = 1 mês. Ajuste orçamento, leis, construções e tropas e clique em <b>Fim do turno</b>.</p>
    <p><b>📍 Províncias:</b> cada país é dividido em províncias (dê zoom). Cada província tem 3 terrenos (6 na capital) para <b>construir</b>: 10 construções de economia, 8 militares e 7 de governo.</p>
    <p><b>🌊 v3:</b> navios andam pelas <b>zonas marítimas</b> (clique no mar). Embarque tropas com transportes, leve-as pelo mar e desembarque. Ao mirar um ataque, veja a chance de vitória. Use ataque combinado, bombardeio e a central de 🚀 mísseis. 📦 Recursos: minas, poços, fazendas e fábricas produzem materiais exigidos por tropas e prédios; venda no mercado mundial ou faça acordos.</p>
    <p><b>🗺️ Mapas:</b> no novo jogo escolha o <b>mapa</b>: mundo inteiro ou uma região (Europa, Ásia, África, Américas, Oceania, Oriente Médio…). Países fora da região ficam apagados e fora do jogo; os finais históricos se ajustam à região.</p>
    <p><b>🔧 v3.2:</b> prédios sobem até o <b>nível 3</b> (aba Construir); jazidas de petróleo e minério <b>se esgotam</b> — prospecte novas; <b>terras raras</b> (China domina) alimentam chips; <b>embargos</b> e <b>cartéis</b> (OPEP) mexem nos preços; ícones SVG, bandeiras reais, sons e ilustrações nos eventos (🔊 liga/desliga no topo).</p>
    <p><b>✨ v3.1:</b> terrenos (montanha, floresta, deserto, cidade, ártico) mudam a força de cada tropa; estreitos estratégicos podem ser bloqueados por frotas; energia, ligas, chips e luxo entram na economia; símbolos militares no mapa (retângulo = seu/neutro, losango = inimigo); passe o mouse em unidades, prédios e números para ver os detalhes.</p>
    <p><b>🪖 Tropas (estilo atWar):</b> 12 tipos — infantaria, artilharia, tanque, antiaérea, caça, bombardeiro, destróier, submarino, cruzador, encouraçado, porta-aviões e transporte. Recrute em províncias com a construção certa, selecione unidades numa província e use <b>Mover/atacar</b>: clique no destino (verde = mover, vermelho = atacar). Terra: 1 província por turno. Ar: alcance em graus e retorna. Mar: entre províncias costeiras; invasões anfíbias usam transportes.</p>
    <p><b>⚔️ Guerra:</b> declare guerra (a um vizinho por terra ou mar), leve tropas à fronteira e tome as províncias; tomar a capital pesa muito. Quando o placar chega a ±100 a guerra se decide.</p>
    <p><b>🏆 Finais:</b> cada jogador (e alguns bots) escolhe um final histórico (Império Romano, Terceiro Reich…) ou geral. Vence quem concluir primeiro. Um país conta como seu quando você controla metade das províncias dele.</p>
    <p><b>💔 Traição, ⚖️ Política, 🕵️ Espionagem, ☢️ Nuclear</b> (exige silo): como na v1.</p>
    <p>Arraste o mapa, roda do mouse dá zoom, clique para selecionar. Esc cancela movimentos.</p></div>
    <p class="muted">Créditos: ícones de <a href="https://game-icons.net" target="_blank" rel="noopener">game-icons.net</a> (CC BY 3.0 — Lorc, Delapouite, Skoll, Cathelineau, Sbed, Willdabeast, Quoting e outros) · bandeiras de <a href="https://github.com/lipis/flag-icons" target="_blank" rel="noopener">flag-icons</a> (MIT) · fonte Rajdhani (SIL OFL) · dados de mapa Natural Earth (domínio público).</p>
    <button class="choice" data-mn="back">⬅ Voltar</button>`;
  }
  let menuAct = function(k){
    if (k==='resume'){ closeModal(); modalKind=null; renderAll(); }
    else if (k==='new') showSetup();
    else if (k==='tutorial'){ closeModal(); modalKind=null; GUIDE.start(); }
    else if (k==='online'){ closeModal(); modalKind=null; NETUI.open(); }
    else if (k==='slots') showSlots();
    else if (k==='load'){ if (Game.load()){ G = Game.G; closeModal(); modalKind=null; S.sel=null; endMove(); renderModes(); fit(); fitRegion(); renderAll(); toast('Jogo carregado.'); } }
    else if (k==='save'){ Game.save(); toast('Jogo salvo.'); }
    else if (k==='help'){ modalKind='menu'; modal(helpHtml()); }
    else if (k==='auto'){ Store.load(0).then(ok => { if (ok){ afterLoad(); toast('Autosave carregado.'); } else toast('Falha ao carregar o autosave.'); }); }
    else if (k==='about'){ modalKind='menu'; modal(`<h2>✨ Novidades — ${APP_VER}</h2><div class="small" style="line-height:1.6"><ul>
      <li><b>Construções civis desde o início</b>: todo país começa com hospital, escola e outros prédios civis (mais nos ricos), e eles aparecem no mapa.</li>
      <li><b>Emojis restantes viraram ícones</b>: construções civis, 260 emojis ao todo (só as setas ➜ ⬅ ⬆ ficam como texto).</li>
      <li><b>Ícones em todos os eventos</b>: 94 eventos agora têm ícone próprio (game-icons.net) com cor por tema, e os emojis mais comuns viram ícones SVG automaticamente na interface.</li>
      <li><b>Construções civis</b> (hospital, escola, parque, centro cultural, moradia) que sobem a nota de qualidade, mod <b>Arsenal limitado</b> e <b>cargo flutuante</b> (interino × fortalecido).</li>
      <li><b>Modificadores de partida</b>, nêmesis dedicada, fase de mobilização antes das guerras, estações do ano, relevo, capitais no mapa, retratos de líderes e histórico de partidas.</li>
      <li><b>Coalizão mundial</b> contra quem domina demais, e economia com freios: teto de crescimento, ciclos de recessão, dinheiro parado perde valor.</li>
      <li><b>Programas nacionais:</b> espacial, guerra cibernética, armas biológicas, vigilância em massa e energia nuclear civil.</li>
      <li><b>Pesquisa:</b> 12 eras, custo que cresce com o que você já sabe, bônus para quem está atrás, melhorias nas unidades, pactos e presentes de tecnologia.</li>
      <li><b>Diplomacia:</b> pacto de compartilhamento de inteligência e pedido de tecnologia a aliados.</li>
      <li><b>Batalhas:</b> cenas animadas por tipo de unidade, frente orgânica e fogo de artilharia.</li>
      <li><b>Modo online</b>, <b>tutorial com voz</b>, névoa de guerra, 88 eventos e 72 tipos de unidade.</li></ul></div><div class="row" style="margin-top:8px"><span class="grow"></span><button data-mn="back">⬅ Voltar</button></div>`); }
    else if (k==='hist') showHist();
    else if (k==='back') showMenu();
    else if (k==='close'){ closeModal(); modalKind='over-seen'; }
  };
  const sortedCountries = WORLD.slice().sort((a,b)=>a.name.localeCompare(b.name,'pt'));
  let setupPlayers = [{cid:'BRA', goal:null}], setupMods = [];
  let setupRegion = 'mundo';
  const regionCountries = rid => { const rs = Game.regionIds(rid); return sortedCountries.filter(c => rs.has(c.id)); };
  const topIn = (rid, n, skip) => { const rs = Game.regionIds(rid); return WORLD.filter(c => rs.has(c.id) && !(skip||[]).includes(c.id)).sort((a,b)=>b.gdp-a.gdp).slice(0, n||1).map(c => c.id); };
  function govFor(cid){ for (const g in GOV_BY) if (GOV_BY[g].split(' ').includes(cid)) return g; return cid==='AFG'?'teocracia':'republica'; }
  function showSetup(){
    modalKind = 'setup';
    let h = `<div class="setup"><h2>🆕 Novo jogo</h2>
      <div class="row"><label>🗺️ Mapa:</label><select id="regSel" class="grow">${Object.keys(REGIONS).map(k=>`<option value="${k}" ${k===setupRegion?'selected':''}>${REGIONS[k].n} (${Game.regionIds(k).size})</option>`).join('')}</select></div>
      <div class="info">${REGIONS[setupRegion].d} Países fora do mapa ficam apagados e não participam.</div>
      <div class="row"><label>Jogadores humanos (revezam no mesmo PC):</label><select id="nPl">${[1,2,3,4].map(n=>`<option ${n===setupPlayers.length?'selected':''}>${n}</option>`).join('')}</select></div>`;
    setupPlayers.forEach((p,i) => {
      if (!Game.regionIds(setupRegion).has(p.cid)) p.cid = topIn(setupRegion, 1, setupPlayers.map(q=>q.cid))[0] || topIn(setupRegion,1)[0];
      const gl = Game.endingsFor(p.cid, setupRegion);
      if (!p.goal || !gl.find(e=>e.id===p.goal)) p.goal = gl[0].id;
      const c = CM[p.cid]; const gdp = c.gdp>0?c.gdp/1000:c.pop/1e6*1.4;
      h += `<div class="pl"><b>Jogador ${i+1}</b>
        <select data-pc="${i}">${regionCountries(setupRegion).map(x=>`<option value="${x.id}" ${x.id===p.cid?'selected':''}>${x.name}</option>`).join('')}</select>
        <div class="info">${c.name}: PIB US$ ${fmt(gdp)} · pop. ${fmtPop(c.pop)} · ${BYC[p.cid].length} província(s) · ${CONTINENTS_PT[c.cont]||c.cont}${NUKES[p.cid]?' · ☢️ potência nuclear':''} · ${GOVS[govFor(p.cid)].nome}</div>
        <select data-pg="${i}">${gl.map(e=>`<option value="${e.id}" ${e.id===p.goal?'selected':''}>🏆 ${e.nome}</option>`).join('')}</select>
        <div class="info">${gl.find(e=>e.id===p.goal).desc}</div></div>`;
    });
    h += `<h3>🎲 Modificadores de partida</h3><div class="mods">${Object.keys(Game.MODS).map(k => `<label class="mod" title="${Game.MODS[k].d}"><input type="checkbox" data-mod="${k}" ${setupMods.includes(k)?'checked':''}> ${Game.MODS[k].ico} <b>${Game.MODS[k].n}</b><small>${Game.MODS[k].d}</small></label>`).join('')}</div>`;
    h += `<div class="row"><label>Bots com objetivo de final:</label><select id="nBot">${[0,3,5,7,10,15].map(n=>`<option ${n===7?'selected':''}>${n}</option>`).join('')}</select></div>
      <div class="info">Os bots escolhidos (entre as 30 maiores economias) perseguem um final histórico. Se um deles concluir antes de você, você perde.</div>
      <div class="row" style="margin-top:12px"><button id="ngGo" class="primary">Iniciar jogo</button><button data-mn="back">Cancelar</button></div></div>`;
    modal(h);
    const keep = f => { const nb=$('#nBot').value; f(); showSetup(); $('#nBot').value=nb; };
    $('#regSel').onchange = e => keep(() => { setupRegion = e.target.value; setupPlayers.forEach(p => p.goal = null); });
    $('#nPl').onchange = e => keep(() => { const n = +e.target.value; while (setupPlayers.length<n){ setupPlayers.push({cid:topIn(setupRegion,1,setupPlayers.map(q=>q.cid))[0], goal:null}); } setupPlayers.length = n; });
    ov.querySelectorAll('[data-pc]').forEach(s => s.onchange = () => keep(() => { setupPlayers[+s.dataset.pc].cid = s.value; setupPlayers[+s.dataset.pc].goal = null; }));
    ov.querySelectorAll('[data-mod]').forEach(c => c.onchange = () => { const k = c.dataset.mod; setupMods = setupMods.filter(x => x !== k); if (c.checked) setupMods.push(k); });
    ov.querySelectorAll('[data-pg]').forEach(s => s.onchange = () => keep(() => { setupPlayers[+s.dataset.pg].goal = s.value; }));
  }
  function startFromSetup(){
    const nb = +$('#nBot').value;
    const cids = setupPlayers.map(p=>p.cid);
    if (new Set(cids).size !== cids.length){ toast('Cada jogador precisa de um país diferente.'); return; }
    if (G && G.turn >= 24 && !G._hist) recordHist(true);
    Game.newGame({mods:setupMods.slice(), humans:setupPlayers.map((p,i)=>({cid:p.cid, goal:p.goal, name:'Jogador '+(i+1)})), botGoals:Math.min(nb, Math.max(0, Game.regionIds(setupRegion).size - setupPlayers.length)), region:setupRegion});
    G = Game.G; S.sel = G.actors[setupPlayers[0].cid].capP; S.tab='nacao'; S.auto=false; endMove();
    closeModal(); modalKind=null; renderModes(); fit(); fitRegion(); renderAll();
    focusOn(S.sel, G.region==='mundo' ? 3.2 : 2.4); startTutor();
    toast('Boa sorte, líder!');
  }
  function focusOn(pid, zoom){
    const k2 = Math.max(S.k, S.W/420*zoom/1.5); viewTo(k2, S.W/2 - PX[pid]*k2, S.H/2 - PY[pid]*k2);
  }
  function showOver(){
    modalKind = 'over';
    const o = G.over; let h = ''; const a = o.actor ? G.actors[o.actor] : null;
    if (o.kind==='ending'){
      h = `<h2 style="font-size:28px">${o.human?'🏆 VITÓRIA!':'💀 O jogo terminou'}</h2><p><b>${a.name}</b> ${a.human>=0?`(${G.players[a.human].name})`:'(bot)'} concluiu o final <b class="gold">${o.ending.nome}</b> em ${MESES[G.month]}/${G.year}.</p><p class="muted">${o.ending.desc}</p>${!o.human && G.players.length ? '<p class="bad">Nenhum jogador humano alcançou seu objetivo a tempo.</p>' : ''}`;
    } else if (o.kind==='allout') h = `<h2>💀 Todos os jogadores foram eliminados</h2><p>O mundo seguiu sem vocês.</p>`;
    else h = `<h2>⌛ Fim dos tempos (${G.year})</h2><p>Ninguém concluiu seu final. A maior potência foi <b>${a?a.name:'—'}</b>.</p>`;
    h += `<button class="choice" data-mn="new">🆕 Novo jogo</button><button class="choice" data-mn="close">👁 Continuar observando o mapa</button>`;
    modal(hero(o.kind==='ending' && o.human ? 'ending' : 'over') + h);
    SFX.play(o.kind==='ending' && o.human ? 'win' : 'lose');
  }


  /* ---------- tutorial: primeiros passos ---------- */
  const TUT = [['budget','🏛️ Ajuste o orçamento na aba Nação (imposto, pesquisa, investimento).'],['build','🏗️ Construa algo na aba Construir (clique numa província sua).'],['train','🎖️ Recrute tropas na aba Recrutar.'],
    ['res','📦 Abra 📦 Recursos e veja o mercado mundial.'],['policy','⚖️ Mude uma lei, política ou doutrina (abas Governo e Políticas).'],['target','🎯 Clique num país vizinho no mapa e veja a aba Alvo.'],['move','🚩 Mova tropas: aba Local → Mover/atacar.'],['turn','⏭️ Termine o turno (Fim do turno).']];
  let tutOn = false; const tutDone = {};
  function tutOff(){ try { return localStorage.getItem('geo_tut_off')==='1'; } catch(e){ return false; } }
  function startTutor(){ if (tutOff() || G.players.length===0) { $('#tutor').style.display='none'; return; } tutOn = true; for (const k in tutDone) delete tutDone[k]; renderTutor(); }
  function tut(k){ if (!tutOn || tutDone[k]) return; tutDone[k] = 1; renderTutor(); }
  function renderTutor(){
    const box = $('#tutor'); if (!tutOn){ box.style.display='none'; return; }
    const done = TUT.filter(t => tutDone[t[0]]).length;
    box.style.display = 'block';
    box.innerHTML = `<div class="th">🧭 Primeiros passos <span class="muted small">${done}/${TUT.length}</span><button class="small" data-tt="x" title="Fechar o tutorial">✖</button></div>` +
      TUT.map(t => `<div class="ts ${tutDone[t[0]]?'done':''}">${tutDone[t[0]]?'✅':'⬜'} ${t[1]}</div>`).join('') +
      (done===TUT.length ? `<div class="ts done">🎉 Pronto! Agora é com você. <button class="small" data-tt="off">Não mostrar mais</button></div>` : `<div class="small muted" style="margin-top:4px"><a href="#" data-tt="off">não mostrar de novo</a></div>`);
  }
  $('#tutor').addEventListener('click', e => { const b = e.target.closest('[data-tt]'); if (!b) return; e.preventDefault(); if (b.dataset.tt==='off'){ try { localStorage.setItem('geo_tut_off','1'); } catch(x){} } tutOn = false; renderTutor(); });

  /* ---------- turnos ---------- */
  function afterEnd(r){
    if (S.move) endMove();
    if (r && r.nextPlayer){
      modalKind = 'switch'; const p = G.players[G.cur];
      modal(`${hero('switch')}<h2>🎮 Vez de ${p.name}</h2><p>Passe o computador para <b>${p.name}</b> (${G.actors[p.cid]?G.actors[p.cid].name:''}).</p><button class="choice primary" id="swGo">Continuar</button>`);
    } else if (r && r.simulated && G.players.length>1){
      modalKind = 'switch'; const p = G.players[G.cur];
      modal(`<h2>📅 ${MESES[G.month]}/${G.year}</h2><p>Novo mês. Vez de <b>${p.name}</b>.</p><button class="choice primary" id="swGo">Continuar</button>`);
    }
    if (G.over) modalKind = null;
    if (r && r.simulated) Store.save(0);
    if (S.sel && !G.prov[S.sel]) S.sel = null;
    renderAll();
  }
  function snapOf(a){ return a ? {t:a.treasury, gdp:a.c.gdp, pts:a.c.pts, prov:a.prov.length, stab:a.stab, news0:G.news[0], war:Game.warsOf(a.id).length} : null; }
  function showDigest(snap){
    const a = me(); const box = $('#digest'); if (!a || !snap){ box.style.display='none'; return; }
    const d = (v, f) => v>=0 ? '<span class="ok">▲ '+f(v)+'</span>' : '<span class="bad">▼ '+f(-v)+'</span>';
    const fresh = []; for (const n of G.news){ if (n===snap.news0 || (snap.news0 && n.text===snap.news0.text && n.type===snap.news0.type && n.turn===snap.news0.turn)) break; fresh.push(n); if (fresh.length>80) break; }
    const mineN = fresh.filter(n => !n.minor && (n.imp>=2 || n.who.includes(a.id))).slice(0, 7);
    const pend = Game.pendingFor(a.id);
    let h = `<div class="dh">📅 Resumo — ${MESES[(G.month+11)%12]}/${G.month===0?G.year-1:G.year} <button data-dg="x" class="small">✖</button></div>
      <div class="dl">💰 Saldo do mês: <b class="${a.net>=0?'ok':'bad'}">${a.net>=0?'+':'−'}${fmt(Math.abs(a.net||0))}</b> · tesouro ${fmt(a.treasury)}</div>
      <div class="dl">📈 PIB ${d(a.c.gdp-snap.gdp, v=>fmt(v))} · ❤️ estabilidade ${d(a.stab-snap.stab, v=>v.toFixed(1))}</div>
      <div class="dl">🪖 Poder ${d(a.c.pts-snap.pts, v=>v.toFixed(1)+' pts')} · 📍 ${a.prov.length} províncias${a.prov.length!==snap.prov?' ('+(a.prov.length>snap.prov?'+':'')+(a.prov.length-snap.prov)+')':''}${Game.warsOf(a.id).length?' · ⚔️ '+Game.warsOf(a.id).length+' guerra(s)':''}</div>`;
    if (mineN.length) h += `<div class="dn">${mineN.map(n => `<div class="${n.type}">${U2H(n.text)}</div>`).join('')}</div>`;
    if (pend) h += `<div class="dl gold">📨 ${pend} decisão(ões)/proposta(s) aguardando você.</div>`;
    h += `<div class="dl"><button class="small" data-dg="news">📰 Ver notícias</button></div>`;
    box.innerHTML = h; box.style.display = 'block'; clearTimeout(showDigest.t); showDigest.t = setTimeout(() => { box.style.display = 'none'; }, 16000);
  }
  $('#digest').addEventListener('click', e => { const b = e.target.closest('[data-dg]'); if (!b) return; if (b.dataset.dg==='news'){ S.tab='noticias'; renderAll(); } $('#digest').style.display='none'; });
  function endTurn(){
    if (!G || G.over) return;
    const a = me();
    if (NET.isOn()){ if ((G.events[a.id]||[]).length){ toast('Resolva as decisões pendentes antes de encerrar o turno.'); checkModals(); return; } SFX.play('turn'); NET.endTurn(snapOf(a)); return; }
    if (a){ if ((G.events[a.id]||[]).length){ toast('Resolva as decisões pendentes antes de encerrar o turno.'); checkModals(); return; } if (a.calls.length && S.tab!=='militar') toast('Você tem convocações de aliados na aba Militar.'); }
    const snap = snapOf(a); tut('turn');
    const r = Game.endTurn(); afterEnd(r);
    if (r && r.simulated && G.players.length===1 && !G.over) showDigest(snap);
  }
  $('#bEnd').onclick = () => { SFX.play('turn'); endTurn(); };
  const snd = $('#bSnd'); const sndLabel = () => { snd.textContent = SFX.muted ? '🔇' : '🔊'; }; sndLabel();
  snd.onclick = () => { SFX.toggle(); sndLabel(); musLabel(); };
  const mus = $('#bMus'); const musLabel = () => { mus.textContent = SFX.music && !SFX.muted ? '🎵' : '🎶'; mus.style.opacity = SFX.music && !SFX.muted ? 1 : .45; }; musLabel();
  mus.onclick = () => { SFX.toggleMusic(); musLabel(); };
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('button'); if (b && b.id!=='bSnd' && b.id!=='bEnd') SFX.play('click'); });
  function advance(n){
    if (G.players.length>1){ toast('Avanço automático só no modo de 1 jogador.'); return; }
    let left = n; S.auto = true; renderTop();
    (function step(){
      if (!S.auto || G.over || left<=0){ S.auto=false; renderAll(); return; }
      const a = me();
      if (a && (G.events[a.id]||[]).length){ S.auto=false; renderAll(); return; }
      const wasWars = a ? Game.warsOf(a.id).length : 0;
      Game.endTurn(); left--;
      if (a){ const b = Game.curActor(); if (!b) S.auto=false; else if (b.calls.length || G.offers.some(o=>o.to===b.id) || Game.warsOf(b.id).length>wasWars) S.auto=false; }
      renderAll();
      if (S.auto) setTimeout(step, 90); else Store.save(0);
    })();
  }
  $('#bAuto').onclick = () => { if (S.auto){ S.auto=false; renderTop(); } else advance(600); };
  $('#b12').onclick = () => { if (!S.auto) advance(12); };
  $('#bMenu').onclick = showMenu;

  buildPaths(); resize(); fit(); renderModes();
  requestAnimationFrame(frame);
  showMenu();
  setTimeout(() => { const sp = document.getElementById('splash'); if (sp){ sp.classList.add('out'); setTimeout(() => sp.remove(), 700); } }, 900);
  window.UI = {S, renderAll, focusOn, startMove, showBuildScreen, showTroopsScreen};
  function enterOnline(idx){
    G = Game.G; G.cur = idx; S.tab = 'nacao'; S.auto = false; S.sel = Game.findPlayerActor(idx).capP; lastNews = null; endMove(); closeModal(); modalKind = null; document.body.classList.add('online');
    renderModes(); fit(); fitRegion(); renderAll(); focusOn(S.sel, G.region==='mundo' ? 3.2 : 2.4); startTutor(); toast('Partida online iniciada. Boa sorte!');
  }
  function onNetChange(o){
    if (!G || !Game.G) return; G = Game.G; if (S.sel && !G.prov[S.sel] && !G.sea[S.sel]) S.sel = null;
    const b = $('#bEnd'); const w = NET.waiting(), mine = NET.role()==='host' ? !!NET.S.ready.H : !!NET.S.me.ready;
    if (o && o.ready){ NET.S.waitList = o.ready; }
    if (b){ b.textContent = mine ? '⏳ Aguardando… (cancelar)' : 'Fim do turno ➜'; }
    if (o && o.sim){ b.textContent = 'Fim do turno ➜'; Game.recalcAll(); renderAll(); if (G.players.length >= 1 && o.snap) showDigest(o.snap); if (!G.over) Store.save(0); SFX.play('turn'); }
    else if (!o || !o.ready) { Game.recalcAll(); renderAll(); }
    else renderTop();
  }
  function onRemote(fn, res){
    if (fn === 'lobby'){ toast(res.msg, 3500); return; }
    const msg = typeof res === 'string' ? res : (res && res.msg); if (msg) toast(msg, 4500);
    Game.recalcAll(); renderAll(); if (res && res.battle && res.battle.rep) showReport(res.battle.rep);
    if (S.mis && fn==='MIL.launch') endMove();
  }
  function begin(){ G = Game.G; lastNews = null; S.sel = Game.findPlayerActor(0).capP; S.tab = 'nacao'; S.auto = false; endMove(); closeModal(); modalKind = null; document.body.classList.remove('online'); $('#tutor').style.display = 'none'; renderModes(); fit(); fitRegion(); renderAll(); focusOn(S.sel, 2.4); }
  return {FX, SCN, begin, closeModal, showArtScreen, enterOnline, onNetChange, onRemote, toast, snapOf, S, renderAll, focusOn, showBuildScreen, showTroopsScreen, showResScreen, showMisScreen, showUnlockScreen, showReport, startMissile, startFromSetup, setSetup:p=>{setupPlayers=p;}, getG:()=>G, startMove, clickProv, endMove};
})();
