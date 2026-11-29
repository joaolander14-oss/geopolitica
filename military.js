'use strict';
/* ===== Módulo militar v3: movimento por terra/mar/ar, transporte, combate estilo atWar, bombardeio, mísseis, ordens de marcha, IA ===== */
const MIL = (function(){
  const E = () => Game, I = () => Game._i;
  const g = () => Game.G;
  const rnd = () => Game._i.rndf();
  const LT = LANDT;
  const STAT = {land:0, sea:0, air:0};
  const rankOf = x => x < 30 ? ['Recruta','⚪'] : x < 100 ? ['Experiente','⭐'] : x < 200 ? ['Veterano','⭐⭐'] : ['Elite','⭐⭐⭐'];
  const vet = (o, t) => { const A = Game.G.actors[o]; const x = A && A.xp ? (A.xp[t]||0) : 0; return 1 + Math.min(.3, x/300*.3); };
  const hasRecon = map => Object.keys(map).some(t => map[t] > 0 && UNITS[t].recon);

  /* ---------- estatísticas com doutrina ---------- */
  function us(owner, t){
    const U = UNITS[t]; const A = g().actors[owner]; const D = A ? DOCTRINES[A.doc] : null;
    const o = {a:U.a.slice(), d:U.d.slice(), hp:U.hp, mv:U.mv, crit:U.crit||0, stealth:!!U.stealth};
    const mods = []; if (D) mods.push(D.u);
    if (A && A.techs) for (const id in A.techs){ const T = TECHBY[id]; if (T && T.ub) mods.push(T.ub); }      // a árvore de pesquisa melhora as unidades
    if (!mods.length) return o;
    const keys = [t, '*', '*'+U.dom]; if (U.stealth) keys.push('*stealth');
    mods.forEach(Mo => keys.forEach(k => { const m = Mo[k]; if (!m) return;
      if (m.a){ for (let i=0;i<3;i++) if (o.a[i]>0) o.a[i] = Math.max(0, o.a[i]+m.a); }
      if (m.d){ for (let i=0;i<3;i++) if (o.d[i]>0) o.d[i] = Math.max(0, o.d[i]+m.d); }
      if (m.hp) o.hp = Math.max(1, o.hp+m.hp);
      if (m.mv){ if (U.dom==='A') o.mv = o.mv; else o.mv = Math.max(1, o.mv+m.mv); }
      if (m.mvp) o.mv = Math.round(o.mv*(1+m.mvp));
      if (m.stealth) o.stealth = true; }));
    if (D && D.crit) o.crit += D.crit;
    return o;
  }
  const domOf = t => UNITS[t].dom;

  /* ---------- grafos ---------- */
  function seaN(id){ const G = Game; return G.isZone(id) ? G.ZM[id].a.concat(G.ZM[id].p) : (G.PZ[id] || []); }
  function zoneBlocked(aid, z){ const L = g().sea[z]; return L.g.some(x => Game.atWar(aid, x.o)); }
  const ROUGH = {mont:2, flor:2, art:2};
  const stepCost = (n, cap) => Math.min(cap, ROUGH[(g().prov[n]||{}).ter] || 1);   // montanha, floresta e gelo gastam 2 passos
  function landPath(aid, from, to, max){
    const E_ = Game; if (E_.isZone(from)) return null;
    const par = {[from]:null}, dep = {[from]:0}, done = {}; let open = [from];
    while (open.length){
      open.sort((a,b) => dep[a]-dep[b]); const p = open.shift(); if (done[p]) continue; done[p] = 1;
      if (p===to){ const pa = mk(par, to); pa.c = dep[to]; return pa; }
      if (p!==from && !(E_.canEnter(aid,p) && !E_.isHostile(aid,p))) continue;
      for (const n of E_.PM[p].a){ const c = dep[p] + stepCost(n, max); if (c > max) continue; if (!(n in dep) || c < dep[n]){ dep[n] = c; par[n] = p; open.push(n); } }
    }
    return null;
  }
  function seaPath(aid, from, to, max){
    const E_ = Game;
    const par = {[from]:null}, dep = {[from]:0}, q = [from];
    for (let i=0;i<q.length;i++){ const p = q[i]; if (dep[p] >= max) continue;
      for (const n of seaN(p)){ if (n in par) continue; par[n] = p; dep[n] = dep[p]+1;
        if (n===to) return mk(par, to);
        if (E_.isZone(n) && !zoneBlocked(aid, n)) q.push(n); } }
    return null;
  }
  function mk(par, to){ const p = []; let c = to; while (c!==null && c!==undefined){ p.unshift(c); c = par[c]; } return p; }

  /* ---------- composição de uma lista ---------- */
  function comp(aid, list){
    const o = {L:0, A:0, S:0, capL:0, capA:0, capAirL:0, mv:{L:99, A:999, S:99}, lt:0};
    list.forEach(x => { const U = UNITS[x.t], s = us(aid, x.t);
      o[U.dom] += x.n; o.mv[U.dom] = Math.min(o.mv[U.dom], s.mv);
      if (U.cap){ if (U.dom==='S'){ o.capL += (U.cap.L||0)*x.n; o.capA += (U.cap.A||0)*x.n; } else if (U.cap.L) o.capAirL += U.cap.L*x.n; } });
    if (list.some(x => UNITS[x.t].tank && UNITS[x.t].dom==='S')) o.mv.S += 2;
    if (list.some(x => UNITS[x.t].tank && UNITS[x.t].dom==='A')) o.mv.A = Math.round(o.mv.A*1.35);
    return o;
  }
  function cargoAt(aid, loc){ // carga terrestre/aérea e capacidade numa zona
    const L = Game.LOC(loc); let land=0, air=0, capL=0, capA=0;
    L.g.forEach(x => { if (x.o!==aid) return; const U = UNITS[x.t];
      if (U.dom==='L') land += x.n; else if (U.dom==='A') air += x.n;
      else if (U.cap){ capL += (U.cap.L||0)*x.n; capA += (U.cap.A||0)*x.n; } });
    return {land, air, capL, capA};
  }

  /* ---------- planejamento ---------- */
  function planMove(aid, from, list, to, opt){
    opt = opt || {};
    const E_ = Game, GG = g();
    const Lf = E_.LOC(from), Lt = E_.LOC(to);
    if (!Lf || !Lt || from===to) return {err:'Destino inválido.'};
    list = list.filter(x => x.n > 0);
    if (!list.length) return {err:'Selecione unidades.'};
    for (const x of list) if (E_.gCount(from, aid, x.t, true) < x.n) return {err:`${UNITS[x.t].n}: unidades indisponíveis (já agiram neste turno?).`};
    const c = comp(aid, list);
    const hostile = E_.isHostile(aid, to);
    const toZone = E_.isZone(to), fromZone = E_.isZone(from);
    if (!hostile && !E_.canEnter(aid, to)) return {err:'Sem permissão: território de nação não-aliada. Declare guerra ou alie-se.'};
    const max = opt.order ? 400 : null;
    let mode, path;
    if (c.S){
      if (c.L > c.capL) return {err:`Transportes insuficientes: ${c.L} terrestres para capacidade ${c.capL}.`};
      if (c.A > c.capA) return {err:`Porta-aviões insuficientes: ${c.A} aeronaves para capacidade ${c.capA}.`};
      if (!toZone && !E_.isCoast(to)) return {err:'Navios só entram em províncias costeiras ou zonas marítimas.'};
      if (!fromZone && !E_.isCoast(from)) return {err:'Esta província não tem saída para o mar.'};
      if (fromZone){ const cg = cargoAt(aid, from); const leftCapL = cg.capL - c.capL, leftL = cg.land - c.L, leftCapA = cg.capA - c.capA, leftA = cg.air - c.A;
        if (leftL > leftCapL) return {err:'Leve junto as tropas embarcadas (ficariam sem transporte no mar).'};
        if (leftA > leftCapA) return {err:'Leve junto as aeronaves embarcadas (ficariam sem porta-aviões).'}; }
      path = seaPath(aid, from, to, max || c.mv.S);
      if (!path) return {err: opt.order ? 'Sem rota marítima até lá.' : `Fora do alcance naval (${c.mv.S} saltos por turno).`};
      if (!toZone && hostile && !c.L && !list.some(x => UNITS[x.t].a[0]>0)) return {err:'Estes navios não atacam alvos em terra.'};
      mode = toZone ? 'naval' : (hostile ? (c.L ? 'amph' : 'shore') : 'dock');
    } else if (c.L && fromZone){
      if (toZone || !(E_.PZ[to]||[]).includes(from)) return {err:'Desembarque só numa província costeira vizinha à zona.'};
      path = [from, to]; mode = hostile ? 'amph' : 'unload';
      if (c.A) return {err:'Aeronaves não desembarcam junto.'};
    } else if (c.L && c.capAirL){
      if (c.L > c.capAirL) return {err:`Transporte aéreo leva só ${c.capAirL} terrestres.`};
      if (toZone) return {err:'Paraquedistas precisam de uma província.'};
      if (E_.pdist(from,to) > c.mv.A) return {err:`Fora do alcance aéreo (${Math.round(E_.pdist(from,to))}° > ${c.mv.A}°).`};
      path = [from, to]; mode = hostile ? 'para' : 'airlift';
    } else if (c.L){
      if (toZone) return {err:'Tropas terrestres precisam de transportes para ir ao mar.'};
      path = landPath(aid, from, to, max || c.mv.L);
      if (!path) return {err: opt.order ? 'Sem caminho terrestre por território amigo.' : `Sem caminho terrestre em ${c.mv.L} passo(s) por território amigo.`};
      if (c.A && E_.pdist(from,to) > c.mv.A) return {err:'Aeronaves de apoio fora de alcance.'};
      mode = 'land';
    } else {
      const d = E_.pdist(from,to);
      if (d > c.mv.A) return {err:`Fora do alcance aéreo (${Math.round(d)}° > ${c.mv.A}°).`};
      if (!hostile){ if (toZone){ const cg = cargoAt(aid, to); if (cg.air + c.A > cg.capA) return {err:'Sem porta-aviões suficientes nessa zona.'}; } }
      path = [from, to]; mode = hostile ? 'air' : 'rebase';
    }
    const steps = path.c !== undefined ? path.c : path.length-1;
    const lim = c.S ? c.mv.S : (mode==='land' ? c.mv.L : 1);
    return {mode, hostile, list, c, path, steps, turns: Math.max(1, Math.ceil(steps/Math.max(1,lim)))};
  }
  function moveTargets(aid, from, list){
    const out = {}; const E_ = Game;
    if (!list || !list.length) return out;
    const c = comp(aid, list);
    let cand = new Set();
    if (c.S){ const q=[from], seen={[from]:0}; for (let i=0;i<q.length;i++){ const p=q[i]; if (seen[p]>=Math.max(c.mv.S*4,12)) continue; for (const n of seaN(p)){ if (n in seen) continue; seen[n]=seen[p]+1; cand.add(n); if (E_.isZone(n) && !zoneBlocked(aid,n)) q.push(n); } } }
    else if (c.L && E_.isZone(from)) (E_.PZ ? Object.keys(E_.PZ).filter(p => E_.PZ[p].includes(from)) : []).forEach(p => cand.add(p));
    else if (c.L && !c.capAirL){ const q=[from], seen={[from]:0}; for (let i=0;i<q.length;i++){ const p=q[i]; if (seen[p]>=c.mv.L+6) continue; for (const n of E_.PM[p].a){ if (n in seen) continue; seen[n]=seen[p]+1; cand.add(n); if (E_.canEnter(aid,n)&&!E_.isHostile(aid,n)) q.push(n); } } }
    else { const r = c.L ? c.mv.A : c.mv.A; PROVS.forEach(p => { if (E_.pdist(from,p.id) <= r) cand.add(p.id); }); E_.ZIDS.forEach(z => { if (E_.pdist(from,z) <= r) cand.add(z); }); }
    cand.delete(from);
    cand.forEach(id => {
      const pl = planMove(aid, from, list, id);
      if (!pl.err){ out[id] = pl.hostile ? 'attack' : 'move'; }
    });
    return out;
  }

  /* ---------- execução ---------- */
  function moveUnits(aid, from, list, to, opt){
    opt = opt || {};
    const E_ = Game, I_ = I();
    let pl = planMove(aid, from, list, to);
    if (pl.err){
      if (!opt.ai && !opt.fromOrder && !opt.plan) return {ok:false, msg:pl.err};     // o jogador só usa ordens quando confirma (opt.plan)
      const po = planMove(aid, from, list, to, {order:true});
      if (po.err) return {ok:false, msg:pl.err};
      if (!opt.fromOrder){ po.list.forEach(x => tagOrder(aid, from, x, to)); return {ok:true, msg:'Ordem registrada (parte no próximo turno).', order:true}; }
      // execução de uma etapa da ordem (um salto por turno)
      const lim = po.c.S ? po.c.mv.S : po.c.mv.L;
      let k = Math.min(lim, po.path.length-1);
      if (!po.c.S){ k = 0; let cst = 0; while (k < po.path.length-1 && cst + stepCost(po.path[k+1], lim) <= lim){ cst += stepCost(po.path[k+1], lim); k++; } }
      let nxt = po.path[k];
      while (k>0 && (nxt===to || E_.isHostile(aid, nxt))) { k--; nxt = po.path[k]; }
      if (k===0){ po.list.forEach(x => tagOrder(aid, from, x, to)); return {ok:true, msg:'Aguardando caminho livre.', order:true}; }
      po.list.forEach(x => I_.gTake(from, aid, x.t, x.n, true));
      po.list.forEach(x => I_.gAdd(nxt, aid, x.t, x.n, g().turn, to));
      return {ok:true, msg:'etapa de marcha', order:true};
    }
    if (opt.ai){ const c0 = comp(aid, pl.list); if (c0.S) STAT.sea++; else if (c0.L) STAT.land++; else STAT.air++; }
    list = pl.list.map(x => Object.assign({}, x));
    list.forEach(x => I_.gTake(from, aid, x.t, x.n, true));
    if (['naval','amph','dock','shore'].includes(pl.mode) && pl.path) { const lost = mineHit(aid, list, pl.path); if (!list.some(x => x.n>0)) return {ok:true, msg:lost||'A frota inteira foi destruída por minas.'}; }
    list = list.filter(x => x.n > 0);
    if (!pl.hostile){ if (pl.mode==='airlift') noteS(aid, from, to, mapOf(list)); list.forEach(x => I_.gAdd(to, aid, x.t, x.n, g().turn)); return {ok:true, msg: pl.mode==='dock'?'Frota atracada no porto.':pl.mode==='unload'?'Tropas desembarcadas.':pl.mode==='airlift'?'Tropas transportadas pelo ar.':'Unidades movidas.', mode:pl.mode}; }
    if (pl.mode==='air' || pl.mode==='para') noteS(aid, from, to, mapOf(list));
    const res = fight(aid, to, list, pl.mode, from);
    // sobreviventes
    const back = [];
    list.forEach(x => { const s = x.n - (res.attLost[x.t]||0); if (s <= 0) return;
      const U = UNITS[x.t];
      if (pl.mode==='naval'){ if (res.win) I_.gAdd(to, aid, x.t, s, g().turn); else back.push([x.t,s]); return; }
      if (res.captured && U.dom==='L') I_.gAdd(to, aid, x.t, s, g().turn);
      else if (U.dom==='L' && (pl.mode==='amph' || pl.mode==='para') && !res.captured){ if (E_.isZone(from) || pl.mode==='amph' && !E_.isZone(from)) back.push([x.t,s]); else back.push([x.t,s]); }
      else back.push([x.t, s]); });
    back.forEach(([t,s]) => I_.gAdd(from, aid, t, s, g().turn));
    if (pl.mode==='amph' || pl.mode==='naval') fixCargo(aid, from);
    return {ok:true, msg:res.msg, battle:res};
  }
  function mineHit(aid, list, path){
    const E_ = Game, I_ = I(); let msg = null;
    for (const z of path.slice(1)){
      if (!E_.isZone(z)) continue;
      const mines = E_.LOC(z).g.filter(x => x.t==='min' && E_.atWar(aid, x.o)); if (!mines.length) continue;
      const n = mines.reduce((s,x)=>s+x.n,0), f = Math.min(.5, .07*n)*(list.some(x => x.t==='msw') ? .3 : 1); let lostN = 0;
      list.forEach(x => { if (UNITS[x.t].dom!=='S' || UNITS[x.t].mine) return; const k = Math.min(x.n, Math.floor(x.n*f + rnd())); x.n -= k; lostN += k; });
      const cap = comp(aid, list.filter(x => x.n>0));
      if (cap.L > cap.capL){ const fl = cap.capL/Math.max(1,cap.L); list.forEach(x => { if (UNITS[x.t].dom==='L') x.n = Math.floor(x.n*fl); }); }
      if (cap.A > cap.capA){ const fa = cap.capA/Math.max(1,cap.A); list.forEach(x => { if (UNITS[x.t].dom==='A') x.n = Math.floor(x.n*fa); }); }
      let use = Math.max(1, Math.ceil(n*.15)); mines.forEach(x => { const k = Math.min(x.n, use); x.n -= k; use -= k; }); E_.LOC(z).g = E_.LOC(z).g.filter(x => x.n>0);
      msg = `🧲 Minas navais em ${E_.lname(z)}! A frota de ${E_.nm(aid)} perdeu ${lostN} navio(s).`;
      I_.log(msg, 'battle', [aid, mines[0].o], false); noteS(mines[0].o, null, z, {min:Math.max(1, Math.round(n))});
      if (!list.some(x => x.n>0 && UNITS[x.t].dom==='S')) break;
    }
    return msg;
  }
  function tagOrder(aid, loc, x, to){ const L = Game.LOC(loc); let need = x.n; L.g.forEach(gg => { if (need>0 && gg.o===aid && gg.t===x.t && gg.mv!==g().turn){ gg.to = to; need -= gg.n; } }); }
  function fixCargo(aid, loc){ // se transportes afundaram, a carga excedente afunda junto
    if (!Game.isZone(loc)) return;
    const L = Game.LOC(loc), cg = cargoAt(aid, loc);
    if (cg.land > cg.capL){ const f = cg.capL/Math.max(1,cg.land); L.g.forEach(x => { if (x.o===aid && UNITS[x.t].dom==='L') x.n = Math.floor(x.n*f); }); }
    if (cg.air > cg.capA){ const f = cg.capA/Math.max(1,cg.air); L.g.forEach(x => { if (x.o===aid && UNITS[x.t].dom==='A') x.n = Math.floor(x.n*f); }); }
    L.g = L.g.filter(x => x.n>0);
  }

  /* ---------- núcleo do combate (puro) ---------- */
  function simulate(att, def, ctx, rf){
    att = Object.assign({}, att); def = Object.assign({}, def);
    const rounds = [];
    const tot = s => { let n = 0; for (const t in s) n += s[t]; return n; };
    const dmgOf = (side, isDef, onlyStealth) => {
      const dm = [0,0,0]; const S = isDef ? ctx.sd : ctx.sa; const enemy = isDef ? att : def; const en = Math.max(1, tot(enemy));
      for (const t in side){ const n = side[t]; if (n<=0) continue; const st = S[t]; if (onlyStealth && !st.stealth) continue;
        const v = isDef ? st.d : st.a; const U = UNITS[t];
        let mult = (isDef ? ctx.tD : ctx.tA) * (.8 + rf()*.4) * (ctx.tm[t]||1) * ((isDef ? ctx.vD : ctx.vA)[t]||1);
        if (rf() < st.crit) mult *= 1.8;
        const aura = isDef ? ctx.auraD : ctx.auraA;
        if (aura[U.dom]) mult *= 1 + aura[U.dom] + ((aura.t && aura.t[t]) || 0);
        for (let d=0; d<3; d++){ let x = v[d]*n*mult; if (!x) continue;
          if (t==='sub' && d===2) x *= 1.4;
          if (d===0 && isDef) x *= ctx.dbonus;
          if (d===0 && !isDef && !U.amph) x *= ctx.amph;
          if (d===1 && !isDef) x *= ctx.aaMod;
          if (d===2 && isDef) x += 0;
          dm[d] += x; }
        if (U.vs) for (const vt in U.vs){ if (enemy[vt]) dm[0] += U.vs[vt]*n*(enemy[vt]/en)*mult; } }
      if (isDef && ctx.battery) dm[2] += ctx.battery;
      return dm;
    };
    const apply = (side, dm, S) => {
      for (const dom of ['L','A','S']){ const di = dom==='L'?0:dom==='A'?1:2; let hp = 0;
        for (const t in side) if (UNITS[t].dom===dom) hp += side[t]*S[t].hp;
        if (!hp || !dm[di]) continue;
        const dmg = dm[di]*.55;
        for (const t in side){ if (UNITS[t].dom!==dom || side[t]<=0) continue;
          const share = side[t]*S[t].hp/hp; const k = Math.min(side[t], Math.floor(dmg*share/S[t].hp + rf())); side[t] -= k; } }
    };
    // primeiro ataque furtivo
    if (ctx.firstA){ const da = dmgOf(att, false, true); apply(def, da, ctx.sd); rounds.push({att:Object.assign({},att), def:Object.assign({},def), fs:'A'}); }
    if (ctx.firstD){ const dd = dmgOf(def, true, true); apply(att, dd, ctx.sa); rounds.push({att:Object.assign({},att), def:Object.assign({},def), fs:'D'}); }
    const nr = ctx.rounds || 5;
    for (let r=0; r<nr; r++){
      if (!tot(def) || !tot(att)) break;
      const da = dmgOf(att, false), dd = dmgOf(def, true);
      if (!da[0]&&!da[1]&&!da[2]&&!dd[0]&&!dd[1]&&!dd[2]) break;
      apply(def, da, ctx.sd); apply(att, dd, ctx.sa);
      rounds.push({att:Object.assign({},att), def:Object.assign({},def)});
    }
    return {att, def, rounds};
  }
  function buildCtx(aid, loc, attMap, defGroups, mode, from){
    const E_ = Game, GG = g(), A = GG.actors[aid], L = E_.LOC(loc);
    const isP = !E_.isZone(loc);
    const prOwnerHostile = isP && E_.atWar(aid, L.o);
    let dbonus = 1.25;
    const TER = isP ? TERRAIN[L.ter||'plan'] : null;
    if (TER) dbonus += TER.d;
    if (prOwnerHostile){ if (L.b.includes('fortaleza')) dbonus += .5*LVL_MULT(E_.blv(loc,'fortaleza')); if (L.b.includes('quartel')) dbonus += .15*LVL_MULT(E_.blv(loc,'quartel')); if (E_.PM[loc].f&1) dbonus += .2; }
    const entr = defGroups.length ? defGroups.filter(x => x.mv < GG.turn-1).reduce((s,x)=>s+x.n,0)/Math.max(1,defGroups.reduce((s,x)=>s+x.n,0)) : 0;
    dbonus *= 1 + .15*entr;
    let aaMod = 1;
    if (prOwnerHostile){ if (L.b.includes('radar')) aaMod -= .3*Math.min(1.5,LVL_MULT(E_.blv(loc,'radar'))); if (L.b.includes('antiaerea')) aaMod -= .25*Math.min(1.5,LVL_MULT(E_.blv(loc,'antiaerea'))); aaMod = Math.max(.25, aaMod); }
    const defMap = {}; defGroups.forEach(x => defMap[x.t] = (defMap[x.t]||0) + x.n);
    const defOwner = defGroups.length ? defGroups[0].o : (isP ? L.o : null);
    const sa = {}, sd = {};
    for (const t in attMap) sa[t] = us(aid, t);
    defGroups.forEach(x => { sd[x.t] = us(x.o, x.t); });
    const techOf = o => { const X = GG.actors[o]; return X ? (1+.12*(X.tech-1))*(1+((X.bs&&X.bs.mil)||0))*armyCond(X).f : 1; };
    const tD = defGroups.length ? defGroups.reduce((s,x) => s + techOf(x.o)*x.n, 0)/Math.max(1, defGroups.reduce((s,x)=>s+x.n,0)) : 1;
    const tb = (o, k) => { const A = GG.actors[o]; if (!A || !A.techs) return 0; let s = 0; for (const id in A.techs){ const T = TECHBY[id]; if (T && T[k]) s += T[k]; } return s; };
    let tA = techOf(aid)*(hasRecon(attMap) ? 1.1 : 1);
    const sup = (from && !E_.isZone(from) && GG.prov[from] && !E_.isFriendly(aid, GG.prov[from].o) && !E_.atWar(aid, GG.prov[from].o)) ? .92 : (from && !E_.isZone(from) && GG.prov[from] && E_.atWar(aid, GG.prov[from].o) ? .92 : 1);
    tA *= sup*(1 + tb(aid,'atk'));
    if (from && !E_.isZone(from) && GG.actors[aid]){ const dc = E_.pdist(from, GG.actors[aid].capP); { const cvn = E_.LOC(from).g.filter(x => x.o===aid && x.t==='cvy').reduce((s,x)=>s+x.n,0); tA *= 1 - Math.min(.1, Math.max(0, dc-18)*.004)*Math.max(.2, 1-.25*cvn); } }   // linha de suprimento longa
    if (isP && L.prep && L.prep.turn===GG.turn && L.prep.o===aid) tA *= 1 + L.prep.f;
    // (fogo preparatório acima)
    let cerco = false, tD2 = tD;
    if (isP && defGroups.length && prOwnerHostile && E_.PM[loc].a.length && E_.PM[loc].a.every(n => { const o = GG.prov[n].o; return E_.atWar(defGroups[0].o, o); })){ tD2 = tD*.85; cerco = true; }
    tD2 *= 1 + (defGroups.length ? tb(defGroups[0].o,'def') : 0);
    if (isP && L.pr && L.pr.o===aid) tD2 *= 1 - .18*L.pr.v;       // pressão acumulada da frente enfraquece o defensor
    const vA = {}, vD = {}; for (const t in attMap) vA[t] = vet(aid, t);
    { const tot = {}, cnt = {}; defGroups.forEach(x => { tot[x.t] = (tot[x.t]||0) + vet(x.o, x.t)*x.n; cnt[x.t] = (cnt[x.t]||0) + x.n; }); for (const t in tot) vD[t] = tot[t]/cnt[t]; }
    const aura = (m, side) => { const o = {}; let best = 0, bestS = 0, tt = null;
      for (const t in m){ if (!m[t]) continue; const U = UNITS[t]; if (!U.aura) continue;
        if (U.dom==='S') bestS = Math.max(bestS, U.aura); else { if (U.aura > best) best = U.aura; if (U.auraT) tt = U.auraT; } }
      if (best) o.L = best; if (bestS) o.S = bestS; if (tt) o.t = tt; return o; };
    const defEW = defGroups.some(x => UNITS[x.t].ew), attEW = Object.keys(attMap).some(t => UNITS[t].ew);
    const revealA = (hasRecon(attMap) || (isP && L.b.includes('radar') && !prOwnerHostile)) && !defEW;
    const revealD = (hasRecon(defMap) || (prOwnerHostile && L.b.includes('radar'))) && !attEW;
    const amph = mode==='amph' || mode==='unload' ? .8 : mode==='para' ? .75 : 1;
    const battery = prOwnerHostile && L.b.includes('bateria') && Object.keys(attMap).some(t => UNITS[t].dom==='S') ? 25 : 0;
    return {sa, sd, tA, tD: tD2, dbonus, aaMod, amph, battery, tm: TER ? TER.m : {}, vA, vD, ter: TER ? L.ter : null, cerco, sup, auraA:aura(attMap), auraD:aura(defMap),
      firstA: !revealD && Object.keys(attMap).some(t => sa[t].stealth), firstD: !revealA && defGroups.some(x => sd[x.t].stealth), defMap, defOwner, prOwnerHostile};
  }
  function fight(aid, loc, list, mode, from){
    const E_ = Game, I_ = I(), GG = g(), A = GG.actors[aid], L = E_.LOC(loc);
    const isP = !E_.isZone(loc);
    const defG = L.g.filter(x => x.n>0 && E_.atWar(aid, x.o));
    const att = {}; list.forEach(x => att[x.t] = (att[x.t]||0) + x.n);
    const ctx = buildCtx(aid, loc, att, defG, mode, from);
    // navios em porto só combatem por domínio marítimo; tropas sem alvo de seu domínio não causam dano
    const r = simulate(att, ctx.defMap, ctx, rnd);
    const attLost = {}, defLost = {};
    for (const t in att) attLost[t] = att[t] - Math.max(0, r.att[t]||0);
    for (const t in ctx.defMap) defLost[t] = ctx.defMap[t] - Math.max(0, r.def[t]||0);
    for (const t in defLost){ let need = defLost[t]; for (const x of defG){ if (need<=0) break; if (x.t===t){ const k = Math.min(need, x.n); x.n -= k; need -= k; } } }
    L.g = L.g.filter(x => x.n > 0);
    for (const t in att) if (UNITS[t].oneshot) { attLost[t] = att[t]; r.att[t] = 0; }
    { // experiência (veteranos)
      const kA = Object.values(defLost).reduce((s,v)=>s+v,0), kD = Object.values(attLost).reduce((s,v)=>s+v,0);
      const totA = Object.values(att).reduce((s,v)=>s+v,0) || 1; const totD = defG.reduce((s,x)=>s+x.n,0) + kA || 1;
      A.xp = A.xp || {}; for (const t in att) if ((r.att[t]||0) > 0) A.xp[t] = Math.min(600, (A.xp[t]||0) + kA*att[t]/totA);
      defG.forEach(x => { const X = GG.actors[x.o]; if (X){ X.xp = X.xp || {}; X.xp[x.t] = Math.min(600, (X.xp[x.t]||0) + kD*x.n/totD); } });
    }
    const defLand = LT.reduce((s,t) => s + (r.def[t]||0), 0);
    const defAll = Object.values(r.def).reduce((s,v)=>s+Math.max(0,v),0);
    const attLand = LT.reduce((s,t) => s + Math.max(0,(r.att[t]||0)), 0);
    let captured = false, win = defAll<=0;
    const oldOwner = isP ? L.o : null;
    if (isP && attLand > 0 && defLand <= 0 && ctx.prOwnerHostile){ L.g = L.g.filter(x => !E_.atWar(aid, x.o)); captured = true; win = true; }
    if (!E_.isZone(loc) && !captured && defLand<=0 && ctx.prOwnerHostile && mode!=='land' && mode!=='amph' && mode!=='para') win = true;
    if (E_.isZone(loc)) defG.forEach(x => {}); // carga do defensor
    if (E_.isZone(loc)) GG.actors && [...new Set(defG.map(x=>x.o))].forEach(o => fixCargo(o, loc));
    const dnames = [...new Set(defG.map(x => E_.nm(x.o)))].join('/') || (isP ? E_.nm(L.o) : '—');
    const lst = o => Object.entries(o).filter(e=>e[1]>0).map(([t,n])=>n+'[[u:'+t+']]').join(' ') || 'nada';
    let msg = `Batalha em ${E_.lname(loc)}: ${A.name} perdeu ${lst(attLost)}; ${dnames} perdeu ${lst(defLost)}.`;
    const oldName = oldOwner ? E_.nm(oldOwner) : '';
    // dano colateral a prédios
    if (isP){ let coll = 0; for (const t in att) coll += (UNITS[t].coll||0)*Math.max(0,r.att[t]||0); if (L.b.length && rnd() < Math.min(.6, coll/60)){ const dead = L.b.splice(Math.floor(rnd()*L.b.length),1)[0]; msg += ` Prédio destruído: ${BUILDINGS[dead].n}.`; L.gdp *= .99; } }
    if (captured){ I_.transferProv(loc, aid); msg += ` ✔ Província tomada de ${oldName}!`; }
    else if ((mode==='land'||mode==='amph'||mode==='para') && attLand===0) msg += ' ✘ Ataque repelido.';
    else if (mode==='land'||mode==='amph'||mode==='para') msg += ' ⟲ Os atacantes recuaram.';
    else if (mode==='naval') msg += win ? ' ✔ Zona marítima controlada.' : ' ⟲ A frota recuou.';
    const humanIn = (A.human>=0) || defG.some(x => GG.actors[x.o] && GG.actors[x.o].human>=0) || (oldOwner && GG.actors[oldOwner] && GG.actors[oldOwner].human>=0);
    I_.log((captured?'🚩 ':'⚔️ ')+msg, 'battle', [aid, oldOwner||ctx.defOwner], !humanIn && !(captured && isP && (E_.PM[loc].f&1)));
    const rep = {loc, mode, a:aid, d:ctx.defOwner, att0:att, def0:ctx.defMap, att1:r.att, def1:r.def, rounds:r.rounds, captured, win, msg, turn:GG.turn, bonus:{dbonus:ctx.dbonus, amph:ctx.amph, firstA:ctx.firstA, firstD:ctx.firstD, ter:ctx.ter, cerco:ctx.cerco, sup:ctx.sup}};
    if (humanIn){ GG.reports = GG.reports || {}; [aid, ctx.defOwner, oldOwner].forEach(o => { if (o && GG.actors[o] && GG.actors[o].human>=0) GG.reports[o] = rep; }); }
    { const top = m => Object.keys(m).sort((x,y) => m[y]-m[x])[0] || 'inf', sm = m => Object.values(m).reduce((s,v)=>s+v,0);
      const aLs = sm(attLost), dLs = sm(defLost);
      noteB(loc, aLs, dLs, 'b', captured, {ao:aid, do:oldOwner || ctx.defOwner, from:from || null, a0:sm(att), d0:sm(ctx.defMap), at:top(att), dt:top(ctx.defMap), am:Object.assign({}, att), dm:Object.assign({}, ctx.defMap), al:Object.assign({}, attLost), dl:Object.assign({}, defLost), rec:!!(captured && PM_c(loc)===aid), md:mode, sc:(aLs || dLs) ? 1 : 0}); }
    if (captured) L.pr = null;
    else if (isP && ctx.prOwnerHostile && (mode==='land' || mode==='amph' || mode==='para') && from && !E_.isZone(from)){
      const dT = Object.values(ctx.defMap).reduce((s,v)=>s+v,0) || 1, kT = Object.values(defLost).reduce((s,v)=>s+v,0), aT = Object.values(att).reduce((s,v)=>s+v,0) || 1, aL = Object.values(attLost).reduce((s,v)=>s+v,0);
      const w = kT/dT - aL/aT*.7; if (!L.pr || L.pr.o!==aid) L.pr = {o:aid, from, v:0}; L.pr.from = from;
      L.pr.v = Math.max(0, Math.min(.95, L.pr.v + .15 + w*.6 - (w < -.2 ? .3 : 0))); if (L.pr.v < .03) L.pr = null; }
    I_.setAdjDirty();
    return {captured, win, attLost, defLost, msg, rep};
  }
  /* previsão de batalha (Monte Carlo, não altera o jogo) */
  function predict(aid, from, list, to, n){
    const E_ = Game; const pl = planMove(aid, from, list, to); if (pl.err || !pl.hostile) return null;
    const L = E_.LOC(to); const defG = L.g.filter(x => x.n>0 && E_.atWar(aid, x.o));
    const att = {}; pl.list.forEach(x => att[x.t] = (att[x.t]||0)+x.n);
    const ctx = buildCtx(aid, to, att, defG, pl.mode, from);
    let wins = 0, la = 0, ld = 0; n = n||40;
    const isP = !E_.isZone(to);
    for (let i=0;i<n;i++){ const r = simulate(att, ctx.defMap, ctx, Math.random);
      const dl = LT.reduce((s,t)=>s+(r.def[t]||0),0), al = LT.reduce((s,t)=>s+Math.max(0,r.att[t]||0),0), dall = Object.values(r.def).reduce((s,v)=>s+v,0);
      if (isP ? (pl.mode==='land'||pl.mode==='amph'||pl.mode==='para' ? (al>0 && dl<=0) : dl<=0) : dall<=0) wins++;
      for (const t in att) la += att[t]-Math.max(0,r.att[t]||0); for (const t in ctx.defMap) ld += ctx.defMap[t]-Math.max(0,r.def[t]||0); }
    const da = Object.values(ctx.defMap).reduce((s,v)=>s+v,0);
    return {win: wins/n, lossA: la/n, lossD: ld/n, defN: da, stealthHidden: ctx.firstD, mode: pl.mode};
  }

  /* ---------- ataque combinado ---------- */
  function combinedSources(aid, target){
    const E_ = Game, out = [];
    E_.PM[target].a.forEach(p => {
      if (!E_.canEnter(aid,p) || E_.isHostile(aid,p)) return;
      const lst = LT.map(t => ({t, n:E_.gCount(p, aid, t, true)})).filter(x => x.n>0);
      if (lst.length) out.push({from:p, list:lst});
    });
    // aeronaves no alcance
    for (const id of E_.allLocs()){ const L = E_.LOC(id); if (!L.g.some(x => x.o===aid && UNITS[x.t].dom==='A' && x.mv!==g().turn)) continue;
      const lst = AIRT.map(t => ({t, n:E_.gCount(id, aid, t, true)})).filter(x => x.n>0 && E_.pdist(id,target) <= us(aid,x.t).mv);
      if (lst.length){ const ex = out.find(o => o.from===id); if (ex) ex.list = ex.list.concat(lst); else out.push({from:id, list:lst}); } }
    return out;
  }
  function combinedAttack(aid, target){
    const E_ = Game, I_ = I();
    if (!E_.isHostile(aid, target)) return {ok:false, msg:'O alvo não é hostil.'};
    const src = combinedSources(aid, target); if (!src.length) return {ok:false, msg:'Nenhuma tropa sua pode alcançar esta província.'};
    const tot = {}; src.forEach(s => s.list.forEach(x => { tot[x.t] = (tot[x.t]||0) + x.n; I_.gTake(s.from, aid, x.t, x.n, true); }));
    const list = Object.entries(tot).map(([t,n]) => ({t,n}));
    const res = fight(aid, target, list, 'land', src[0].from);
    // distribuir sobreviventes
    const surv = {}; list.forEach(x => surv[x.t] = x.n - (res.attLost[x.t]||0));
    src.forEach(s => s.list.forEach(x => { const share = Math.round(x.n/tot[x.t]*surv[x.t]); if (share<=0) return;
      if (res.captured && UNITS[x.t].dom==='L') I_.gAdd(target, aid, x.t, share, g().turn); else I_.gAdd(s.from, aid, x.t, share, g().turn); }));
    return {ok:true, msg:'Ataque combinado! '+res.msg, battle:res};
  }

  /* ---------- bombardeio (artilharia com alcance real, munição, contrabateria e fogo preparatório) ---------- */
  const ARTT = ['art','spg','mlrs'];
  function bombardSources(aid, target, fromLoc){
    const E_ = Game, out = [];
    if (E_.isZone(target)) return out;
    const locs = fromLoc ? [fromLoc] : E_.allLocs().filter(id => !E_.isZone(id));
    locs.forEach(p => { if (p===target || E_.isZone(p) || E_.isHostile(aid,p)) return; const L = E_.LOC(p); if (!L.g.some(x => x.o===aid && ARTT.includes(x.t))) return;
      const d = E_.pdist(p, target);
      const fo = L.g.some(x => x.o===aid && x.t==='fo'), bonus = fo ? 1.5 : 0;
      const lst = ARTT.map(t => ({t, n:E_.gCount(p, aid, t, true)})).filter(x => x.n && d <= UNITS[x.t].rng + bonus);
      if (lst.length) out.push({from:p, list:lst, fo}); });
    if (!fromLoc) (E_.PZ[target]||[]).forEach(z => { if (zoneBlocked(aid,z)) return; const lst = ['cru','bsh','des'].map(t=>({t,n:E_.gCount(z,aid,t,true)})).filter(x=>x.n); if (lst.length) out.push({from:z, list:lst}); });
    return out;
  }
  function batteries(aid){
    const E_ = Game, out = [];
    E_.allLocs().forEach(p => { if (E_.isZone(p)) return; const L = E_.LOC(p); if (!L.g.some(x => x.o===aid && ARTT.includes(x.t))) return;
      const list = ARTT.map(t => ({t, n:L.g.filter(x => x.o===aid && x.t===t).reduce((s,x)=>s+x.n,0), left:E_.gCount(p, aid, t, true)})).filter(x => x.n);
      const fo = L.g.some(x => x.o===aid && x.t==='fo'), rmax = Math.max(...list.filter(x => x.left).map(x => UNITS[x.t].rng), 0) + (fo ? 1.5 : 0);
      const targets = rmax ? PROVS.filter(q => q.id!==p && E_.isHostile(aid, q.id) && E_.pdist(p, q.id) <= rmax && E_.LOC(q.id).g.some(x => E_.atWar(aid, x.o))).map(q => ({id:q.id, d:E_.pdist(p,q.id), str:defStrength(aid, q.id)})).sort((x,y)=>x.d-y.d).slice(0,8) : [];
      out.push({loc:p, list, rmax, targets}); });
    return out;
  }
  function bombard(aid, target, opt){
    opt = opt || {};
    const E_ = Game, I_ = I(), GG = g(), A = GG.actors[aid];
    if (!E_.isHostile(aid, target)) return {ok:false, msg:'Alvo não é hostil.'};
    const src = bombardSources(aid, target, opt.from); if (!src.length) return {ok:false, msg:opt.from ? 'Esta bateria não alcança o alvo (alcance em graus) ou já disparou.' : 'Sem artilharia ao alcance ou navios de bombardeio.'};
    // munição
    const ammoNeed = lst => { const nd = {}; lst.forEach(s => s.list.forEach(x => { const am = AMMO[x.t]; if (am) for (const r in am) nd[r] = (nd[r]||0) + am[r]*x.n; })); return nd; };
    let nd = ammoNeed(src), f = 1; for (const r in nd) f = Math.min(f, (A.res[r]||0)/nd[r]);
    if (f < .2) return {ok:false, msg:'Munição insuficiente: faltam '+Object.keys(nd).filter(r => (A.res[r]||0) < nd[r]*.2).join(', ')+' (aço/combustível). Produza ou compre no mercado.'};
    if (f < 1) src.forEach(s => { s.list = s.list.map(x => AMMO[x.t] ? {t:x.t, n:Math.floor(x.n*f)} : x).filter(x => x.n > 0); });
    const srcOk = src.filter(s => s.list.length); nd = ammoNeed(srcOk); ECO.consume(A, nd);
    srcOk.forEach(s => noteS(aid, s.from, target, mapOf(s.list)));
    const L = E_.LOC(target); const defG = L.g.filter(x => x.n>0 && E_.atWar(aid, x.o));
    const att = {}; srcOk.forEach(s => s.list.forEach(x => att[x.t] = (att[x.t]||0)+x.n));
    const counter = defG.filter(x => UNITS[x.t].bomb);
    const ctx = buildCtx(aid, target, att, counter, 'land'); ctx.rounds = 2; ctx.firstA = false; ctx.firstD = false;
    const defMapAll = {}; defG.forEach(x => defMapAll[x.t] = (defMapAll[x.t]||0)+x.n);
    const sdAll = {}; defG.forEach(x => sdAll[x.t] = us(x.o, x.t));
    const fake = Object.assign({}, ctx, {sd: Object.assign({}, sdAll, ctx.sd)});
    const r = simulate(att, defMapAll, Object.assign(fake, {dbonus: ctx.dbonus*.8}), rnd);
    const counterN = counter.reduce((s,x)=>s+x.n,0);
    const foOn = srcOk.some(s => s.fo), lossF = (foOn ? .3 : .5), attLost = {};
    for (const t in att){ const raw = counterN ? att[t]-Math.max(0,r.att[t]||0) : 0; attLost[t] = Math.min(Math.round(raw*lossF), Math.ceil(att[t]*.3)); }   // no máximo 30% por bombardeio
    let nAtt = 0, shS = 0; for (const t in att){ nAtt += att[t]; shS += att[t]*(UNITS[t].sh||1); } const shAvg = nAtt ? shS/nAtt : 1;
    const defLost = {}; for (const t in defMapAll) defLost[t] = Math.min(defMapAll[t], Math.round((defMapAll[t] - Math.max(0, r.def[t]||0))*shAvg*(opt.cb ? .6 : 1)));
    for (const t in defLost){ let need = defLost[t]; for (const x of defG){ if (need<=0) break; if (x.t===t){ const k = Math.min(need, x.n); x.n -= k; need -= k; } } }
    L.g = L.g.filter(x => x.n>0);
    srcOk.forEach(s => s.list.forEach(x => { const lost = Math.round(x.n/att[x.t]*(attLost[x.t]||0)); I_.gTake(s.from, aid, x.t, x.n, true); I_.gAdd(s.from, aid, x.t, x.n-lost, GG.turn); }));
    // danos colaterais (MLRS e navios): prédios e economia da província
    let coll = 0; for (const t in att) coll += (UNITS[t].coll||0)*att[t];
    if (L.b.length && rnd() < Math.min(.7, .12 + coll*.03)){ const dead = L.b.splice(Math.floor(rnd()*L.b.length),1)[0]; if (L.bl) delete L.bl[dead]; }
    if (coll && L.gdp) L.gdp *= 1 - Math.min(.02, coll*.0008);
    // fogo preparatório: ataque por terra no mesmo turno ganha bônus
    const dTot = Object.values(defMapAll).reduce((s,v)=>s+v,0) || 1, kTot = Object.values(defLost).reduce((s,v)=>s+v,0);
    const prep = Math.min(.3, .06 + kTot/dTot*.4); L.prep = {o:aid, turn:GG.turn, f:prep};
    // contrabateria: o defensor tenta localizar a origem do tiro e revidar no próximo turno
    let cbMsg = '';
    const dOwner = defG.length ? defG[0].o : L.o, DO = GG.actors[dOwner];
    if (!opt.cb && DO && (counterN || L.b.includes('radar'))){
      const chance = Math.max(.03, .12 + (L.b.includes('radar') ? .3 : 0) + (counterN ? .1 : 0) - (foOn ? .25 : 0));
      const o = srcOk.find(s => !E_.isZone(s.from));
      if (o && rnd() < chance){ GG.cbq = GG.cbq || []; GG.cbq.push({by:dOwner, tg:o.from, vs:aid, turn:GG.turn}); cbMsg = ' 📡 O inimigo localizou suas baterias e deve revidar.'; }
    }
    const lst = o => Object.entries(o).filter(e=>e[1]>0).map(([t,n])=>n+'[[u:'+t+']]').join(' ') || 'nada';
    const msg = `${opt.cb ? '📡 Contrabateria' : '💥 Bombardeio'} em ${E_.lname(target)}: inimigo perdeu ${lst(defLost)}; você perdeu ${lst(attLost)}.${f<1?' (munição limitou os disparos)':''} 🔥 Ataque por terra neste turno: +${Math.round(prep*100)}%.${foOn?' 🔭 Observador avançado reduziu as baixas.':''}${cbMsg}`;
    I_.log(msg, 'battle', [aid, L.o], GG.actors[aid].human<0 && !(GG.actors[L.o]&&GG.actors[L.o].human>=0));
    { const sm = m => Object.values(m).reduce((s,v)=>s+v,0), top = m => Object.keys(m).sort((x,y) => m[y]-m[x])[0] || 'inf', aLs2 = sm(attLost), fs = srcOk.find(s => !E_.isZone(s.from)) || srcOk[0];
      noteB(target, aLs2, kTot, 'a', false, {ao:aid, do:dOwner, from:fs ? fs.from : null, a0:sm(att), d0:sm(defMapAll), am:Object.assign({}, att), dm:Object.assign({}, defMapAll), al:Object.assign({}, attLost), dl:Object.assign({}, defLost), at:top(att), dt:top(defMapAll), md:'bombard', sc:(kTot || aLs2) ? 1 : 0}); }
    return {ok:true, msg};
  }
  const PM_c = id => Game.PM[id] ? Game.PM[id].c : null;
  const mapOf = list => { const m = {}; list.forEach(x => m[x.t] = (m[x.t]||0) + x.n); return m; };
  function noteS(aid, from, to, ty){ noteB(to, 0, 0, 's', false, {ao:aid, from, ty, do:(g().prov[to]||{}).o}); }   // evento só visual: animação do ataque por tipo
  function noteB(loc, aL, dL, kind, cap, extra){
    const GG = g(); GG.bq = GG.bq || []; GG.bseq = (GG.bseq||0) + 1;
    GG.bq.push(Object.assign({id:GG.bseq, loc, a:aL||0, d:dL||0, k:kind||'b', cap:!!cap}, extra || {})); if (GG.bq.length > 40) GG.bq.shift();
  }
  function sweepStep(){
    const E_ = Game;
    for (const id of E_.allLocs()){ if (!E_.isZone(id)) continue; const L = E_.LOC(id), sw = {};
      L.g.forEach(x => { if (x.t==='msw') sw[x.o] = (sw[x.o]||0) + x.n; });
      for (const o in sw){ let k = sw[o]*3, cleared = 0; L.g.forEach(x => { if (x.t==='min' && x.o!==o && !E_.isFriendly(o, x.o) && k > 0){ const r = Math.min(x.n, k); x.n -= r; k -= r; cleared += r; } }); if (cleared > 0) noteS(o, null, id, {msw:sw[o]}); }
      if (L.g.some(x => x.n<=0)) L.g = L.g.filter(x => x.n>0); }
  }
  const ewCount = (loc, aid) => { const L = Game.LOC(loc); return L ? L.g.filter(x => UNITS[x.t].ew && x.o!==aid && Game.atWar(aid, x.o)).reduce((s,x)=>s+x.n,0) : 0; };
  function cbStep(){
    const GG = g(), E_ = Game; const q = GG.cbq || []; GG.cbq = [];
    q.forEach(e => { if (e.turn >= GG.turn) { GG.cbq.push(e); return; } if (!GG.actors[e.by] || !GG.actors[e.vs] || !E_.atWar(e.by, e.vs)) return;
      if (!E_.LOC(e.tg).g.some(x => x.o===e.vs)) return; bombard(e.by, e.tg, {cb:true}); });
  }
  /* condição do exército: fome, combustível e desgaste de campanha */
  function armyCond(X){
    const parts = []; let f = 1; const GG = g();
    const fd = (X.short && X.short.alimentos) || 0; if (fd > 0){ const k = 1 - .3*Math.min(1,fd); f *= k; parts.push(['Falta de rações', k-1]); }
    if (X.short && X.short.combustivel){ f *= .85; parts.push(['Falta de combustível', -.15]); }
    if (Game.warsOf(X.id).length){ const idle = GG.turn - (X.lastTrain||0); if (idle > 6){ const k = 1 - Math.min(.2, (idle-6)*.01); f *= k; parts.push(['Desgaste da campanha ('+idle+' meses sem reforços)', k-1]); } }
    return {f, parts};
  }

  /* ---------- mísseis ---------- */
  function launchers(aid){
    const E_ = Game, GG = g(), A = GG.actors[aid], out = [];
    for (const id of E_.allLocs()){ const L = E_.LOC(id);
      L.g.forEach(x => { if (x.o===aid && UNITS[x.t].launcher){ const k = aid+'|'+id+'|'+x.t; const used = GG.fired[k]||0; const tot = E_.gCount(id, aid, x.t, false); if (!out.some(o=>o.k===k)) out.push({k, loc:id, t:x.t, n:tot, left:Math.max(0,tot-used)}); } }); }
    A.prov.forEach(p => ['silo','bateria'].forEach(b => { if (GG.prov[p].b.includes(b)){ const k = aid+'|'+p+'|'+b; const used = GG.fired[k]||0; out.push({k, loc:p, t:b, n:b==='silo'?2:1, left:Math.max(0,(b==='silo'?2:1)-used)}); } }));
    return out;
  }
  function canLaunch(aid, m, la, target){
    const E_ = Game, GG = g(), A = GG.actors[aid], M = MISSILES[m];
    if (!M.lau.includes(la.t)) return 'Este lançador não dispara este míssil.';
    if ((A.mis[m]||0) < 1) return 'Sem mísseis deste tipo no estoque.';
    if (la.left < 1) return 'Lançador já disparou neste turno.';
    const d = E_.pdist(la.loc, target); if (d > M.rng) return `Fora de alcance (${Math.round(d)}° > ${M.rng}°).`;
    const L = E_.LOC(target);
    if (!M.nuke && !E_.isHostile(aid, target)) return 'O alvo precisa ser inimigo (em guerra).';
    if (M.nuke && !E_.isZone(target) && E_.isFriendly(aid, L.o)) return 'Alvo amigo.';
    if (M.dom[2] && !M.dom[0] && !E_.isZone(target) && !L.g.some(x => UNITS[x.t].dom==='S' && E_.atWar(aid,x.o))) return 'Míssil antinavio precisa de navios inimigos no alvo.';
    return null;
  }
  function launchTargets(aid, m, la){
    const E_ = Game, out = {};
    const M = MISSILES[m];
    E_.allLocs().forEach(id => { if (E_.pdist(la.loc,id) > M.rng) return; if (!canLaunch(aid, m, la, id)) out[id] = 'attack'; });
    return out;
  }
  function interceptChance(aid, m, target){
    const E_ = Game, M = MISSILES[m], L = E_.LOC(target);
    if (M.noint) return 0;
    let p = 0;
    if (!E_.isZone(target)){ if (L.b.includes('antiaerea')) p += .35; if (L.b.includes('radar')) p += .10; }
    const aa = L.g.filter(x => E_.atWar(aid, x.o) && (x.t==='aa' || x.t==='des' || x.t==='cru')).reduce((s,x)=>s+x.n,0);
    p += Math.min(.3, aa*.012);
    const adm = L.g.filter(x => E_.atWar(aid, x.o) && x.t==='adm').reduce((s,x)=>s+x.n,0); p += Math.min(.6, adm*.14);
    if (M.nuke) p *= .5;
    return Math.min(.85, p);
  }
  function launch(aid, m, laKey, target){
    const E_ = Game, I_ = I(), GG = g(), A = GG.actors[aid], M = MISSILES[m];
    const la = launchers(aid).find(x => x.k===laKey); if (!la) return {ok:false, msg:'Lançador não encontrado.'};
    const err = canLaunch(aid, m, la, target); if (err) return {ok:false, msg:err};
    A.mis[m]--; GG.fired[la.k] = (GG.fired[la.k]||0) + 1;
    const L = E_.LOC(target); const owner = E_.isZone(target) ? null : L.o;
    if (M.nuke && owner && !E_.atWar(aid, owner) && E_.G.actors[owner]) I_.declareWar(aid, owner);
    if (la.t!=='silo' && la.t!=='bateria'){ const lg = E_.LOC(la.loc).g.find(x => x.o===aid && x.t===la.t); if (lg && !UNITS[la.t].dom!=='A') {} }
    const mdef = {}; L.g.forEach(x => { if (E_.atWar(aid, x.o)) mdef[x.t] = (mdef[x.t]||0) + x.n; });
    const mex = (kills, ic) => ({ao:aid, do:owner, from:la.loc, a0:0, d0:Object.values(mdef).reduce((s,v)=>s+v,0), am:{}, dm:Object.assign({}, mdef), al:{}, dl:kills || {}, mt:m, ic:!!ic, md:'missile', sc:1, at:'inf', dt:Object.keys(mdef)[0] || 'inf'});
    if (rnd() < interceptChance(aid, m, target)){ noteB(target, 0, 0, 'm', false, mex({}, true)); const msg = `🛡️ ${M.n} de ${A.name} foi interceptado sobre ${E_.lname(target)}.`; I_.log(msg, 'battle', [aid, owner], A.human<0 && !(owner && GG.actors[owner].human>=0)); return {ok:true, msg}; }
    let msg;
    if (M.nuke){
      const nk = {}; L.g.forEach(x => { const k0 = x.n; x.n = Math.floor(x.n*.25); if (E_.atWar(aid, x.o) || true) nk[x.t] = (nk[x.t]||0) + (k0 - x.n); }); L.g = L.g.filter(x => x.n>0); noteB(target, 0, Object.values(nk).reduce((s,v)=>s+v,0), 'm', false, Object.assign(mex(nk), {dm:Object.assign({}, nk), d0:Object.values(nk).reduce((s,v)=>s+v,0), dl:nk}));
      if (!E_.isZone(target)){ L.gdp *= .55; L.pop *= .8; L.b = L.b.filter(() => rnd()>.6);
        E_.PM[target].a.forEach(p => { GG.prov[p].gdp *= .92; GG.prov[p].pop *= .97; });
        const T = GG.actors[owner]; if (T){ T.stab -= 15; } }
      A.infamy += 40; for (const id in GG.actors){ if (id!==aid) I_.addOp(id, aid, -50); GG.actors[id].stab -= .8; }
      msg = `☢️ ATAQUE NUCLEAR! ${A.name} destruiu ${E_.lname(target)}!`;
      I_.log(msg, 'nuke', [aid, owner]);
      const T = owner && GG.actors[owner];
      if (T && T.human<0 && (T.mis.nuclear||0)>0 && rnd()<.75) setTimeout0(() => aiNuke(T, aid));
    } else {
      const tm = (1+.08*(A.tech-1));
      const defG = L.g.filter(x => E_.atWar(aid, x.o) && M.dom[{L:0,A:1,S:2}[UNITS[x.t].dom]]);
      let hp = 0; defG.forEach(x => hp += x.n*UNITS[x.t].hp);
      const dmg = M.dmg*tm*(.8+rnd()*.4)*(1 - Math.min(.36, .12*ewCount(target, aid))); const kills = {};
      if (hp) defG.forEach(x => { const share = x.n*UNITS[x.t].hp/hp; const k = Math.min(x.n, Math.floor(dmg*share/UNITS[x.t].hp + rnd())); x.n -= k; kills[x.t] = (kills[x.t]||0)+k; });
      L.g = L.g.filter(x => x.n>0);
      let extra = '';
      if (!E_.isZone(target)){ if (M.bld && L.b.length && rnd() < M.bld){ const d = L.b.splice(Math.floor(rnd()*L.b.length),1)[0]; extra += ` Prédio destruído: ${BUILDINGS[d].n}.`; }
        if (M.gdp) L.gdp *= 1-M.gdp; }
      const lst = Object.entries(kills).filter(e=>e[1]>0).map(([t,n])=>n+'[[u:'+t+']]').join(' ') || 'nenhuma unidade';
      msg = `${M.emo} ${M.n} de ${A.name} atingiu ${E_.lname(target)}: destruiu ${lst}.${extra}`;
      I_.log(msg, 'battle', [aid, owner], A.human<0 && !(owner && GG.actors[owner] && GG.actors[owner].human>=0));
      noteB(target, 0, Object.values(kills).reduce((s,v)=>s+v,0), 'm', false, mex(kills));
    }
    I_.setAdjDirty();
    return {ok:true, msg};
  }
  const deferred = [];
  function setTimeout0(f){ deferred.push(f); }
  function flush(){ while (deferred.length) deferred.shift()(); }
  function aiNuke(a, foe){
    const E_ = Game, F = g().actors[foe]; if (!a || !F) return {ok:false, msg:'—'};
    const tgt = F.capP;
    const la = launchers(a.id).find(l => !canLaunch(a.id, 'nuclear', l, tgt));
    if (!la) return {ok:false, msg:'Sem lançador nuclear ao alcance (silo, submarino lançador ou bombardeiro).'};
    const r = launch(a.id, 'nuclear', la.k, tgt); flush(); return r;
  }
  function aiMissiles(a){
    const E_ = Game, GG = g();
    if (!MIS_ORDER.some(m => m!=='nuclear' && (a.mis[m]||0)>0)) return;
    if (rnd() > .5) return;
    const las = launchers(a.id).filter(l => l.left>0);
    let shots = 2;
    for (const la of las){ if (shots<=0) break;
      for (const m of MIS_ORDER){ if (m==='nuclear' || !(a.mis[m]>0) || !MISSILES[m].lau.includes(la.t)) continue;
        let best = null, bv = 0;
        E_.allLocs().forEach(id => { if (E_.pdist(la.loc,id) > MISSILES[m].rng) return; const L = E_.LOC(id);
          const v = L.g.reduce((s,x) => s + (E_.atWar(a.id,x.o) ? x.n*UNITS[x.t].pts : 0), 0); if (v > bv && !canLaunch(a.id, m, la, id)){ bv = v; best = id; } });
        if (best && bv >= 4){ launch(a.id, m, la.k, best); shots--; break; } } }
    flush();
  }

  /* ---------- ordens de marcha ---------- */
  function ordersStep(){
    const E_ = Game, GG = g(); cbStep(); sweepStep();
    for (const pid in GG.prov){ const Pp = GG.prov[pid]; if (Pp.pr){ Pp.pr.v *= .75; if (Pp.pr.v < .05 || !Game.atWar(Pp.pr.o, Pp.o)) Pp.pr = null; } }
    for (const id of E_.allLocs()){ const L = E_.LOC(id);
      const keys = {}; L.g.forEach(x => { if (x.to && x.mv!==GG.turn) { const k = x.o+'>'+x.to; (keys[k] = keys[k] || {o:x.o, to:x.to, list:[]}).list.push({t:x.t, n:x.n}); } });
      for (const k in keys){ const o = keys[k]; if (!GG.actors[o.o]) continue;
        if (o.to===id){ L.g.forEach(x => { if (x.o===o.o && x.to===o.to) delete x.to; }); continue; }
        // agrega e remove a marca antes de mover
        L.g.forEach(x => { if (x.o===o.o && x.to===o.to) delete x.to; });
        const merged = {}; o.list.forEach(x => merged[x.t] = (merged[x.t]||0)+x.n);
        const list = Object.entries(merged).map(([t,n]) => ({t,n}));
        const r = moveUnits(o.o, id, list, o.to, {fromOrder:true});
        if (!r.ok && GG.actors[o.o].human>=0) I().log(`🧭 Ordem para ${E_.lname(o.to)} cancelada: ${r.msg}`, 'battle', [o.o]);
      } }
  }
  function retreatStep(){
    const E_ = Game, GG = g();
    for (const id of E_.allLocs()){ const L = E_.LOC(id);
      const mine = L.g.filter(x => x.ret && x.mv!==GG.turn); if (!mine.length) continue;
      mine.forEach(x => {
        const A = GG.actors[x.o]; if (!A){ return; }
        const here = !E_.isZone(id) && (E_.isFriendly(x.o, GG.prov[id].o) || E_.atWar(x.o, GG.prov[id].o));
        if (E_.isZone(id) || here){ delete x.ret; return; }
        // BFS até o território amigo mais próximo (ignora permissões: é uma retirada)
        const q = [id], par = {[id]:null};
        let goal = null;
        for (let i=0;i<q.length && !goal;i++){ const p = q[i]; for (const n of E_.PM[p].a){ if (n in par) continue; par[n] = p; if (E_.isFriendly(x.o, GG.prov[n].o)){ goal = n; break; } q.push(n); } }
        if (!goal){ const home = A.capP; if (home){ L.g = L.g.filter(y => y!==x); I().gAdd(home, x.o, x.t, x.n, GG.turn); } return; }
        let step = goal; while (par[step] !== id && par[step] !== null) step = par[step];
        L.g = L.g.filter(y => y!==x); I().gAdd(step, x.o, x.t, x.n, GG.turn);
        const dst = E_.LOC(step).g.find(y => y.o===x.o && y.t===x.t && y.mv===GG.turn); if (dst && !(E_.isFriendly(x.o, GG.prov[step].o))) dst.ret = 1;
      });
    }
  }
  function orderArrows(aid){
    const E_ = Game, out = [];
    for (const id of E_.allLocs()){ const L = E_.LOC(id); const seen = {}; L.g.forEach(x => { if (x.o===aid && x.to && !seen[x.to]){ seen[x.to] = 1; out.push([id, x.to]); } }); }
    return out;
  }

  /* ---------- IA militar ---------- */
  function defStrength(aid, loc){
    const E_ = Game, L = E_.LOC(loc); let s = 0;
    L.g.forEach(x => { if (E_.atWar(aid, x.o)){ const st = us(x.o, x.t); s += x.n*(Math.max(st.d[0],st.d[1],st.d[2])*.6 + st.hp*.4); } });
    if (!E_.isZone(loc) && E_.atWar(aid, L.o)) s *= 1.25 + (L.b.includes('fortaleza')?.5:0) + (L.b.includes('quartel')?.15:0);
    return s;
  }
  const atkStrength = (aid, list) => list.reduce((s,x) => { const st = us(aid, x.t); return s + x.n*(Math.max(st.a[0],st.a[1],st.a[2])*.6 + st.hp*.4); }, 0);
  function nextStepToFront(aid, from, maxd){
    const E_ = Game; const q = [from], par = {[from]:null}, dep = {[from]:0};
    for (let i=0;i<q.length;i++){ const p = q[i]; if (dep[p] >= maxd) continue;
      for (const n of E_.PM[p].a){ if (n in par) continue; par[n] = p; dep[n] = dep[p]+1;
        if (E_.isHostile(aid,n)){ let cur = p; if (cur===from) return null; while (par[cur] !== from && par[cur] !== null) cur = par[cur]; return cur; }
        if (E_.canEnter(aid,n)) q.push(n); } }
    return null;
  }
  function ai(a, S){
    const E_ = Game, GG = g(), aid = a.id;
    const locs = Array.from(S.loc[aid] || []);
    let budget = 50, fleets = 8, airBudget = 22;
    const mvAI = (f, l, t) => moveUnits(aid, f, l, t, {ai:true});
    const hostN = pid => E_.PM[pid].a.filter(n => E_.isHostile(aid, n));
    
    for (const id of locs){
      if (budget <= 0) break;
      const L = E_.LOC(id); if (!L) continue;
      const land = LT.map(t => ({t, n:E_.gCount(id, aid, t, true)})).filter(x => x.n>0);
      let air = AIRT.map(t => ({t, n:E_.gCount(id, aid, t, true)})).filter(x => x.n>0);
      const ships = SHIPT.map(t => ({t, n:E_.gCount(id, aid, t, true)})).filter(x => x.n>0);
      // ---------- marinha ----------
      if (ships.length && fleets > 0 && (E_.isZone(id) || E_.isCoast(id))){
        const myF = atkStrength(aid, ships);
        const zoneOf = E_.isZone(id) ? id : null;
        const nbZones = E_.isZone(id) ? seaN(id).filter(n => E_.isZone(n)) : (E_.PZ[id]||[]);
        // 1) caçar frota inimiga adjacente
        let tgt = null, tr = 0;
        nbZones.forEach(z => { if (!zoneBlocked(aid, z)) return; const r = myF/Math.max(.5, defStrength(aid, z)); if (r > tr){ tr = r; tgt = z; } });
        if (tgt && tr >= 1.3){ mvAI(id, ships.filter(x => x.t!=='trn'), tgt); fleets--; budget--; continue; }
        // 2) bombardear a costa inimiga a partir da zona
        if (zoneOf){ const coast = (E_.ZM[zoneOf].p||[]).filter(p => E_.atWar(aid, GG.prov[p].o) && GG.prov[p].g.some(g2 => E_.atWar(aid, g2.o)));
          if (coast.length && ships.some(x => ['cru','bsh','des','cor'].includes(x.t))){ bombard(aid, coast[0]); fleets--; budget--; continue; } }
        // 3) navegar rumo à costa inimiga mais próxima (zona vizinha a província inimiga), só com frota forte
        if (myF >= 4 && warsOfAny(aid)){
          const goal = nearestEnemyCoastZone(aid, zoneOf || nbZones[0], 14);
          if (goal && goal !== id){ const esc = ships.filter(x => x.t!=='trn' && x.t!=='car'); if (esc.length){ mvAI(id, esc, goal); fleets--; budget--; continue; } }
        }
      }
      if (!land.length && !air.length) continue;
      if (E_.isZone(id)){
        // tropas embarcadas: desembarcar em costa inimiga fraca ou amiga
        if (land.length){ const coasts = (E_.ZM[id].p||[]); let best = null, bs = 1e9;
          coasts.forEach(p => { if (E_.isHostile(aid,p)){ const d = defStrength(aid,p); if (d < bs){ bs = d; best = p; } } });
          if (best && atkStrength(aid, land) > bs*1.2){ mvAI(id, land, best); budget--; continue; }
          const fr = coasts.find(p => E_.canEnter(aid,p) && !E_.isHostile(aid,p)); if (fr && !L.g.some(x=>x.o===aid&&x.to)){ mvAI(id, land, fr); budget--; continue; } }
        continue;
      }
      const tg = hostN(id);
      // ---------- ar: ataca qualquer alvo no alcance; senão se desloca para uma base mais perto do front ----------
      if (air.length && airBudget > 0 && !E_.isZone(id)){
        const rng = Math.min(...air.map(x => us(aid,x.t).mv));
        let best = null, bs = 1e9;
        E_.allLocs().forEach(n => { if (E_.pdist(id,n) > rng) return; const Ln = E_.LOC(n);
          if (!Ln.g.some(x => E_.atWar(aid, x.o))) return;
          const d = defStrength(aid, n); if (d > 0 && d < bs){ bs = d; best = n; } });
        if (best && atkStrength(aid, air) > bs*.2){ mvAI(id, air, best); airBudget--; budget--; air = []; }
        else if (!best && warsOfAny(aid) && rnd() < .4){
          let nd = 1e9, ne = null; PROVS.forEach(p => { if (E_.atWar(aid, GG.prov[p.id].o)){ const d = E_.pdist(id, p.id); if (d < nd){ nd = d; ne = p.id; } } });
          if (ne && nd > rng*.6){ let bb = null, bd = nd - 2; a.prov.forEach(p => { if (p!==id && GG.prov[p].b.includes('basearea') && E_.pdist(id,p) <= rng){ const d = E_.pdist(p, ne); if (d < bd){ bd = d; bb = p; } } });
            if (bb){ mvAI(id, air, bb); airBudget--; air = []; } }
        }
      }
      // ---------- terra: guarnição + ataque ----------
      if (tg.length && land.length){
        const frontlineStack = tg.some(t => GG.prov[t].g.some(g2 => E_.atWar(aid, g2.o)));
        const keep = frontlineStack ? .35 : .15;
        const atk = land.map(x => ({t:x.t, n: x.n>=2 ? Math.max(1, Math.floor(x.n*(1-keep))) : (frontlineStack ? 0 : x.n)})).filter(x => x.n>0);
        const nAtk = atk.reduce((s,x)=>s+x.n,0);
        const myS = atkStrength(aid, atk);
        let best = null, br = 0;
        tg.forEach(t => { const ds = defStrength(aid, t); const empty = ds <= .01;
          if (empty && GG.prov[t].protUntil > GG.turn && nAtk < 3) return;   // evita vai-e-vem de províncias vazias
          const r = empty ? 99 : myS/Math.max(.5, ds); if (r > br){ br = r; best = t; } });
        const need = best && defStrength(aid, best) <= .01 ? 0 : (1.7 - a.ambition*.2);
        if (best && nAtk > 0 && br >= need){
          const list = atk.slice(); air.forEach(x => { if (E_.pdist(id,best) <= us(aid,x.t).mv) list.push(x); });
          mvAI(id, list, best); budget--;
        } else if (best && br < .5 && frontlineStack && nAtk > 0){
          // perdendo: recua para a província amiga vizinha mais segura (menos inimigos ao redor)
          let rb = null, rs = 1e9; E_.PM[id].a.forEach(n => { if (GG.prov[n].o!==aid && !E_.isFriendly(aid, GG.prov[n].o)) return; const th = E_.PM[n].a.filter(q => E_.isHostile(aid,q)).length; if (th < rs){ rs = th; rb = n; } });
          if (rb && rs < tg.length){ const lst = land.filter(x => x.t!=='gen'); if (lst.length){ mvAI(id, lst, rb); budget--; } }
        } else if (best && L.g.some(x => x.o===aid && (x.t==='art'||x.t==='tel'||x.t==='mlrs') && x.mv!==GG.turn)){ bombard(aid, best); budget--; }
        continue;
      }
      // ---------- terra: avanço rumo à fronteira por território amigo ----------
      if (land.length && !tg.length){
        const dest = nextStepToFront(aid, id, 22);
        if (dest){
          const keep = (id===a.capP) ? .3 : 0;
          const list = land.map(x => ({t:x.t, n:Math.max(0, Math.floor(x.n*(1-keep)))})).filter(x => x.n>0);
          if (list.length){ const r = mvAI(id, list, dest); if (!r.ok) mvAI(id, list.filter(x=>us(aid,x.t).mv===1), dest); budget--; }
        } else if (E_.isCoast(id) && L.g.some(x => x.o===aid && x.t==='trn' && x.mv!==GG.turn) && rnd() < .5){
          const trn = E_.gCount(id, aid, 'trn', true); const cap = trn*10; let used = 0; const take = [];
          land.forEach(x => { const k = Math.min(x.n, cap-used); if (k>0){ take.push({t:x.t,n:k}); used += k; } });
          const enemyCoasts = E_.COAST.filter(c => E_.atWar(aid, GG.prov[c].o));
          let best = null, bd = 1e9; enemyCoasts.forEach(c => { const d = E_.pdist(id,c) + defStrength(aid,c)*.05; if (d < bd){ bd = d; best = c; } });
          if (best && take.length && bd < 60){ const esc = ships.filter(x => x.t!=='trn'); mvAI(id, [{t:'trn',n:trn}].concat(take, esc), best); budget--; }
        }
      }
    }
    flush();
  }
  const warsOfAny = aid => Game.warsOf(aid).length > 0;
  function nearestEnemyCoastZone(aid, start, maxd){
    const E_ = Game; if (!start) return null;
    const q = [start], dep = {[start]:0};
    for (let i=0;i<q.length;i++){ const z = q[i];
      if ((E_.ZM[z].p||[]).some(p => E_.atWar(aid, g().prov[p].o))) return z;
      if (dep[z] >= maxd) continue;
      for (const n of E_.ZM[z].a){ if (n in dep) continue; dep[n] = dep[z]+1; if (!zoneBlocked(aid, n) || dep[n]<=1) q.push(n); } }
    return null;
  }

  return {STAT, retreatStep, us, planMove, moveTargets, moveUnits, fight, simulate, predict, combinedSources, combinedAttack, bombardSources, bombard,
    launchers, canLaunch, launchTargets, launch, interceptChance, rankOf, batteries, armyCond, cbStep, aiNuke, aiMissiles, ordersStep, orderArrows, ai, landPath, seaPath, cargoAt, seaN};
})();
