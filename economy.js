'use strict';
/* ===== Economia de recursos (estilo Rise of Nations): extração, indústria, consumo, mercado mundial e acordos ===== */
const ECO = (function(){
  const g = () => Game.G;
  const rnd = () => Game._i.rndf();
  const clamp = (v,a,b) => Math.max(a, Math.min(b, v));
  const T = 3000; // estoque-alvo do mercado mundial
  const ORDER = ['siderurgica','refinaria','eletronica','fertilizantes','pecasf','bensconsumo','metalurgica','semicond','joalheria'];

  function initMarket(){ RES_ORDER.forEach(r => { g().mkt[r] = {p:RESOURCES[r].p, s:T, base:RESOURCES[r].p, vol:0}; }); }
  const PM_name = pid => Game.PM[pid].n;
  const sf = P => clamp(.6 + Math.log10(1+P.gdp)*.8, .6, 3.2);
  function production(a, dry){
    const GG = g(), out = {}, add = (r,v) => out[r] = (out[r]||0)+v;
    const m = a.c ? a.c.m : {prod:0, food:0};
    const mult = (1 + (m.prod||0) + (GOVS[a.gov].prod||0))*(1+.04*(a.tech-1));
    let farms = 0;
    a.prov.forEach(pid => { const P = GG.prov[pid]; const k = sf(P);
      P.b.forEach(b => { const lv = LVL_MULT((P.bl&&P.bl[b])||1);
        const sa = P.spec==='agr' ? 1.25 : P.spec ? .92 : 1, sx = P.spec==='ext' ? 1.2 : P.spec ? .92 : 1;
        if (b==='fazenda'){ farms += lv; add('alimentos', 4*k*lv*sa*(P.res==='agr'?1.5:1)*(1+(m.food||0))*mult); }
        else if ((b==='mina' && MINERALS.includes(P.res)) || (b==='petroleo' && P.res==='petroleo')){
          let amt = (b==='mina'?3:4)*k*lv*mult*sx;
          if (P.rem !== undefined){ const use = Math.min(amt, Math.max(0,P.rem)); if (!dry){ P.rem -= use;
              if (P.rem <= 0.01 && !P.dep){ P.dep = 1; if (a.human>=0) Game._i.log(`⛏️ A jazida de ${RES_NAMES[P.res]} em ${PM_name(pid)} se esgotou! Procure novas jazidas (prospecção).`, 'build', [a.id]); } } amt = use; }
          if (amt > 0) add(P.res, amt); }
      }); });
    return {out, farms, mult};
  }
  function consumption(a){
    const c = a.c || Game.recalc(a); const o = {};
    o.alimentos = c.pop/15e6 + (c.army||0)*1000*2/15e6; o.bens = c.pop/25e6*Math.min(2, c.gpc/10000+.3);
    o.combustivel = (c.fuel||0) + c.gdp/2000; o.eletronicos = c.gdp/3000; o.aco = c.gdp/4000; o.energia = c.gdp/3000;
    const cnt = a.bs && (a.bs.eff || a.bs.cnt) || {};
    for (const b in cnt){ const u = BUP[b]; if (!u) continue; for (const r in u) o[r] = (o[r]||0) + u[r]*cnt[b]; }
    return o;
  }
  function initActor(a){
    a.res = {}; a.flow = {}; a.short = {};
    if (!a.c) Game.recalc(a);
    const need = consumption(a); const pr = production(a, true).out;
    RES_ORDER.forEach(r => { a.res[r] = Math.round(((need[r]||0)*4.5 + (pr[r]||0)*2 + (RESOURCES[r].raw?5:3))*10)/10; });
  }
  function step(a){
    const GG = g();
    const {out, farms, mult} = production(a);
    // fertilizante melhora fazendas
    if (farms && (a.res.fertilizante||0) >= farms*.5){ a.res.fertilizante -= farms*.5; out.alimentos = (out.alimentos||0)*1.3; }
    const flow = {}; RES_ORDER.forEach(r => flow[r] = {p:0, c:0});
    for (const r in out){ a.res[r] = (a.res[r]||0) + out[r]; flow[r].p += out[r]; }
    // energia: rede básica existente (90% do consumo residencial/comercial) + térmicas, nuclear e hidrelétricas
    const cnt = a.bs && a.bs.cnt || {};
    { const base = (a.c ? a.c.gdp : 1)/3000*.9; a.res.energia = (a.res.energia||0) + base; flow.energia.p += base; }
    const effc = a.bs && a.bs.eff || {};
    ['usina','usinanuclear','hidro'].forEach(b => { const n = effc[b]||0; if (!n) return; const pw = BUILDINGS[b].power; let en = 0;
      if (!pw.in.length) en = pw.out*n;
      else { const need = pw.q*n; const src = pw.in.map(r => ({r, have:a.res[r]||0})).sort((x,y)=>y.have-x.have)[0]; const used = Math.min(need, src.have); a.res[src.r] -= used; flow[src.r].c += used; en = pw.out*n*(used/need); }
      a.res.energia = (a.res.energia||0) + en*(1+.03*(a.tech-1)); flow.energia.p += en; });
    // indústria
    ORDER.forEach(b => { const n = effc[b]||0; if (!n) return; const R = RECIPES[b];
      let batches = 3*n*(1+.05*(a.tech-1))*mult*(b==='semicond' && CHIPMAKERS.includes(a.cap) ? 1.5 : 1);
      for (const r in R.in) batches = Math.min(batches, (a.res[r]||0)/R.in[r]);
      if (batches <= 0) return;
      for (const r in R.in){ a.res[r] -= R.in[r]*batches; flow[r].c += R.in[r]*batches; }
      for (const r in R.out){ a.res[r] = (a.res[r]||0) + R.out[r]*batches; flow[r].p += R.out[r]*batches; } });
    // consumo
    const need = consumption(a); a.short = {};
    for (const r in need){ const q = need[r]; flow[r].c += q;
      if ((a.res[r]||0) >= q) a.res[r] -= q;
      else { const def = (q - (a.res[r]||0))/Math.max(.001,q); a.short[r] = Math.round(def*100)/100; a.res[r] = 0; } }
    a.flow = flow;
    if (rnd() < .0012) discover(a.id);
    if (a.autoTrade || a.human<0) autoTrade(a, need);
  }
  /* ---------- novas jazidas ---------- */
  function discover(aid, pid, force){
    const GG = g(), a = GG.actors[aid]; if (!a) return null;
    if (!pid){ const cand = a.prov.filter(p => { const P = GG.prov[p]; return P.res==='none' || (P.rem!==undefined && P.rem<=0.01); }); if (!cand.length) return null; pid = cand[Math.floor(rnd()*cand.length)]; }
    const P = GG.prov[pid];
    const tbl = [['petroleo',70],['carvao',80],['ferro',80],['cobre',60],['ouro',35],['aluminio',55],['titanio',30],['tungstenio',25],['cromo',30],['fosfato',45],['uranio',30],['diamante',20],['terras_raras',22]];
    let tot = 0; tbl.forEach(x => tot += x[1]); let r = rnd()*tot, res = tbl[0][0]; for (const [k,w] of tbl){ if (r < w){ res = k; break; } r -= w; }
    P.res = res; P.rem = Game.remFor(res, pid+Math.floor(rnd()*99)); P.rem0 = P.rem; P.dep = 0;
    Game._i.log(`🔎 Nova jazida de ${RES_NAMES[res]} descoberta em ${PM_name(pid)} (${a.name})!`, 'build', [aid], a.human<0);
    return res;
  }
  /* ---------- embargos e cartéis ---------- */
  const embargoCount = (to, r) => (g().emb||[]).filter(x => x.to===to && x.r===r).length;
  const embargoBetween = (a, b, r) => (g().emb||[]).some(x => x.r===r && ((x.by===a&&x.to===b)||(x.by===b&&x.to===a)));
  function embargo(by, to, r){
    const GG = g(); if (by===to || !GG.actors[to]) return {ok:false, msg:'Inválido.'};
    if (GG.emb.some(x => x.by===by && x.to===to && x.r===r)) return {ok:false, msg:'Embargo já existe.'};
    GG.emb.push({by, to, r}); Game._i.addOp(to, by, -18);
    Game._i.log(`🚫 ${GG.actors[by].name} decretou embargo de ${RESOURCES[r].n} contra ${GG.actors[to].name}.`, 'diplo', [by,to], !(GG.actors[by].human>=0||GG.actors[to].human>=0));
    GG.deals = GG.deals.filter(d => !(d.r===r && ((d.s===by&&d.b===to)||(d.s===to&&d.b===by))));
    return {ok:true, msg:`Embargo de ${RESOURCES[r].n} contra ${GG.actors[to].name} decretado.`};
  }
  function liftEmbargo(by, to, r){ const GG = g(); const n = GG.emb.length; GG.emb = GG.emb.filter(x => !(x.by===by && x.to===to && x.r===r)); if (GG.emb.length < n) Game._i.addOp(to, by, 6); return GG.emb.length < n; }
  const prodOf = (A, r) => (A.flow && A.flow[r] && A.flow[r].p > 0) ? A.flow[r].p : ((production(A, true).out[r])||0);
  function worldProd(r){ let s = 0; for (const id in g().actors){ if (g().actors[id].out) continue; s += prodOf(g().actors[id], r); } return s; }
  function cartelShare(c){ const w = worldProd(c.r) || 1; let s = 0; c.m.forEach(id => { const A = g().actors[id]; if (A) s += prodOf(A, c.r); }); return Math.min(1, s/w); }
  function createCartel(aid, r){
    const GG = g(), A = GG.actors[aid]; if (!RESOURCES[r] || !RESOURCES[r].raw) return {ok:false, msg:'Só recursos brutos formam cartéis.'};
    if (GG.cartels.some(c => c.r===r)) return {ok:false, msg:'Já existe um cartel deste recurso. Peça para entrar.'};
    if (prodOf(A, r) <= 0) return {ok:false, msg:'Você precisa produzir este recurso.'};
    const cost = A.inc*2; if (A.treasury < cost) return {ok:false, msg:`Custa ${Game.fmt(cost)}.`};
    A.treasury -= cost; const n = r==='petroleo' ? 'OPEP' : 'Cartel de '+RESOURCES[r].n;
    GG.cartels.push({id:GG.wid++, n, r, m:[aid]}); Game._i.log(`🛢️ ${A.name} fundou o ${n}.`, 'diplo', [aid]);
    return {ok:true, msg:`${n} fundado!`};
  }
  function joinCartel(aid, cid, asker){
    const GG = g(), c = GG.cartels.find(x => x.id===cid), A = GG.actors[aid]; if (!c || !A) return {ok:false, msg:'Inválido.'};
    if (c.m.includes(aid)) return {ok:false, msg:'Já é membro.'};
    if (prodOf(A, c.r) <= 0) return {ok:false, msg:'Só produtores podem entrar.'};
    if (A.human<0){ c.m = c.m.filter(m => GG.actors[m]); if (!c.m.length) return {ok:false, msg:'O cartel não tem mais membros.'}; const mean = c.m.reduce((s,m) => s + Game.opinion(aid,m), 0)/c.m.length; if (mean < -10 || Game.atWar(aid, c.m[0])) return {ok:false, msg:`${A.name} recusou o convite.`}; }
    c.m.push(aid); Game._i.log(`🛢️ ${A.name} entrou no ${c.n}.`, 'diplo', [aid], A.human<0); return {ok:true, msg:`${A.name} entrou no ${c.n}.`};
  }
  function leaveCartel(aid, cid){ const GG = g(); const c = GG.cartels.find(x => x.id===cid); if (!c) return; c.m = c.m.filter(x => x!==aid); if (!c.m.length) GG.cartels = GG.cartels.filter(x => x!==c); }
  /* ---------- preços e trocas ---------- */
  const tradeBonus = a => { const m = a.c ? a.c.m : {}; return (m.trade||0) + (GOVS[a.gov].trade||0) + ((a.bs && a.bs.trade)||0); };
  function priceSell(a, r){ return g().mkt[r].p*clamp(.8 + tradeBonus(a), .5, 1.15); }
  function priceBuy(a, r){ return g().mkt[r].p*clamp(1.12 - tradeBonus(a)*.6, .9, 1.5)*(1+Math.min(1.2, .3*embargoCount(a.id, r))); }
  function sell(a, r, q){
    q = Math.min(q, a.res[r]||0); if (q <= 0) return {ok:false, msg:'Nada para vender.'};
    const v = q*priceSell(a,r)*(a.laws && a.laws.tarifas_exportacao ? 1.0 : 1);
    a.res[r] -= q; a.treasury += v; a.tradeNet = (a.tradeNet||0) + v; const M = g().mkt[r]; M.s += q; M.vol += q;
    return {ok:true, msg:`Vendidos ${q.toFixed(1)} ${RESOURCES[r].n} por ${Game.fmt(v)}.`, v};
  }
  function buy(a, r, q){
    const M = g().mkt[r]; q = Math.min(q, M.s*.5); if (q <= 0) return {ok:false, msg:'Mercado sem estoque.'};
    const v = q*priceBuy(a,r);
    if (a.treasury < v) return {ok:false, msg:`Custa ${Game.fmt(v)}.`};
    a.treasury -= v; a.tradeNet = (a.tradeNet||0) - v; a.res[r] = (a.res[r]||0) + q; M.s -= q; M.vol += q;
    return {ok:true, msg:`Comprados ${q.toFixed(1)} ${RESOURCES[r].n} por ${Game.fmt(v)}.`, v};
  }
  function autoTrade(a, need){
    for (const r of RES_ORDER){
      const n = (need[r]||0); const stock = a.res[r]||0;
      const reserve = n*12 + 15 + (industrialUse(a, r)*6);
      if (stock > reserve*3) sell(a, r, (stock-reserve)*.08);
      else if (n>0 && stock < n*3 && a.treasury > 0){ const want = n*4 - stock; const cost = want*priceBuy(a,r); if (cost < Math.max(0,a.treasury)*.15) buy(a, r, want); }
    }
  }
  function industrialUse(a, r){ const cnt = a.bs && a.bs.cnt || {}; let s = 0; ORDER.forEach(b => { const R = RECIPES[b]; if (R.in[r]) s += R.in[r]*3*(cnt[b]||0); }); return s; }
  function straitStep(){
    const GG = g(); GG.str = GG.str || {};
    for (const id in GG.actors) GG.actors[id].blk = 0;
    Game.STR.forEach(S => {
      const L = GG.sea[S.zone]; const pts = {};
      L.g.forEach(x => { if (x.t==='trn' || x.t==='min') return; pts[x.o] = (pts[x.o]||0) + x.n*UNITS[x.t].pts; });
      let best = null, bv = 0; for (const o in pts) if (pts[o] > bv){ bv = pts[o]; best = o; }
      const wars = best ? GG.wars.filter(w => w.att.includes(best)||w.def.includes(best)) : [];
      const blocked = !!best && bv >= 3 && wars.length>0;
      const prev = GG.str[S.id] || {};
      if (blocked && !prev.blocked) Game._i.log(`🚧 ${GG.actors[best].name} bloqueou ${S.n}! Os preços do comércio sobem no mundo todo.`, 'war', [best]);
      if (!blocked && prev.blocked) Game._i.log(`✅ ${S.n} foi reaberto.`, 'diplo', []);
      GG.str[S.id] = {blocked, holder:best, pts:bv};
      if (blocked){ const foes = new Set(); wars.forEach(w => (w.att.includes(best)?w.def:w.att).forEach(x => foes.add(x))); foes.forEach(x => { if (GG.actors[x]) GG.actors[x].blk += .003; }); }
    });
  }
  function marketStep(){
    const GG = g();
    straitStep();
    RES_ORDER.forEach(r => { const M = GG.mkt[r];
      M.s += (T - M.s)*.12; // produção/consumo do resto do mundo
      M.p = M.base*clamp(Math.pow(T/(M.s+40), .45), .3, 3.5); M.vol *= .7;
      Game.STR.forEach(S => { if (GG.str[S.id] && GG.str[S.id].blocked) M.p *= r==='petroleo' ? 1+S.oil*4 : (RESOURCES[r].raw ? 1+S.goods*2.5 : 1); }); });
    (GG.cartels||[]).forEach(cr => { cr.m = cr.m.filter(x => GG.actors[x] && GG.actors[x].stab > 15); const sh = cartelShare(cr); cr.share = sh; GG.mkt[cr.r].p *= 1 + Math.min(.9, sh*1.6); });
    GG.cartels = (GG.cartels||[]).filter(cr => cr.m.length > 0);
    GG.emb = (GG.emb||[]).filter(x => GG.actors[x.by] && GG.actors[x.to] && (Game.atWar(x.by,x.to) || rnd() > .03));
    // acordos bilaterais
    GG.deals = (GG.deals||[]).filter(d => {
      const S = GG.actors[d.s], B = GG.actors[d.b];
      if (!S || !B || Game.atWar(d.s, d.b)) return false;
      if ((S.res[d.r]||0) < d.q || B.treasury < d.q*d.p){ Game._i.addOp(d.s===d.by?d.b:d.s, d.by, -4); if (S.human>=0||B.human>=0) Game._i.log(`📦 Acordo de ${RESOURCES[d.r].n} entre ${S.name} e ${B.name} foi rompido (falta de ${(S.res[d.r]||0) < d.q ? 'estoque' : 'dinheiro'}).`, 'diplo', [d.s,d.b]); return false; }
      S.res[d.r] -= d.q; B.res[d.r] = (B.res[d.r]||0) + d.q; B.treasury -= d.q*d.p; S.treasury += d.q*d.p; S.tradeNet = (S.tradeNet||0) + d.q*d.p; B.tradeNet = (B.tradeNet||0) - d.q*d.p;
      if (--d.left <= 0){ if (S.human>=0||B.human>=0) Game._i.log(`📦 Acordo de ${RESOURCES[d.r].n} entre ${S.name} e ${B.name} terminou.`, 'diplo', [d.s,d.b], true); return false; }
      return true; });
  }
  /* ---------- acordos ---------- */
  function needOf(a, r){ const n = consumption(a)[r]||0; return n + industrialUse(a, r) + 1; }
  function dealEval(ai, other, r, q, p, role){
    const A = g().actors[ai]; const op = Game.opinion(ai, other);
    const why = [];
    if (Game.atWar(ai, other)) return {ok:false, why:'Estão em guerra.'};
    if (embargoBetween(ai, other, r)) return {ok:false, why:'Há um embargo deste recurso entre vocês.'};
    if (g().tr.some(x => x.t==='sanction' && ((x.a===ai&&x.b===other)||(x.a===other&&x.b===ai)))) return {ok:false, why:'Há sanções entre vocês.'};
    if (op < -25) return {ok:false, why:`Opinião muito baixa (${op}).`};
    const bonus = Game.hasTr('trade', ai, other) ? .08 : 0;
    if (role==='buyer'){
      const nd = needOf(A, r), st = A.res[r]||0;
      if (st > nd*10) return {ok:false, why:'Não precisa deste recurso.'};
      if (p > priceBuy(A, r)*(1.05+bonus)) return {ok:false, why:`Preço alto demais (aceita até ${Game.fmt(priceBuy(A,r)*(1.05+bonus))}/un).`};
      if (A.treasury < q*p*3) return {ok:false, why:'Sem dinheiro para isso.'};
    } else {
      const nd = needOf(A, r), st = A.res[r]||0;
      if (st - nd*6 < q*3) return {ok:false, why:'Não tem excedente suficiente.'};
      if (p < priceSell(A, r)*(.95-bonus)) return {ok:false, why:`Preço baixo demais (pede ao menos ${Game.fmt(priceSell(A,r)*(.95-bonus))}/un).`};
    }
    return {ok:true, why:'Aceito.'};
  }
  function proposeDeal(from, to, r, q, p, dir, months){
    const GG = g(), A = GG.actors[from], B = GG.actors[to];
    if (!A || !B || from===to) return {ok:false, msg:'Inválido.'};
    if (embargoBetween(from, to, r)) return {ok:false, msg:'Há um embargo deste recurso entre vocês.'};
    q = Math.max(.1, +q); p = Math.max(.001, +p); months = months || 12;
    const d = dir==='sell' ? {s:from, b:to} : {s:to, b:from};
    const deal = Object.assign(d, {r, q, p, left:months, by:from, id:(GG.wid++)});
    if (B.human>=0){ GG.offers.push({type:'deal', from, to, deal, exp:GG.turn+3}); return {ok:true, msg:`Proposta enviada a ${B.name}.`}; }
    const e = dealEval(to, from, r, q, p, dir==='sell' ? 'buyer' : 'seller');
    if (!e.ok) return {ok:false, msg:`${B.name} recusou: ${e.why}`};
    GG.deals.push(deal); Game._i.addOp(to, from, 3);
    Game._i.log(`📦 ${A.name} e ${B.name} fecharam acordo: ${q} ${RESOURCES[r].n}/mês por ${Game.fmt(p)} cada.`, 'diplo', [from,to], A.human<0);
    return {ok:true, msg:'Acordo fechado!'};
  }
  function cancelDeal(aid, id){ const GG = g(); const d = GG.deals.find(x => x.id===id); if (!d) return; GG.deals = GG.deals.filter(x => x!==d); Game._i.addOp(d.s===aid?d.b:d.s, aid, -10); }
  /* ---------- materiais ---------- */
  const has = (a, mat) => { for (const r in mat) if ((a.res[r]||0) < mat[r]-1e-9) return false; return true; };
  const missing = (a, mat) => Object.keys(mat).filter(r => (a.res[r]||0) < mat[r]).map(r => `${RESOURCES[r].emo}${RESOURCES[r].n} ${(mat[r]-(a.res[r]||0)).toFixed(1)}`).join(', ');
  const consume = (a, mat) => { for (const r in mat) a.res[r] = Math.max(0, (a.res[r]||0) - mat[r]); };
  function buyFor(a, mat){ if (!mat) return; for (const r in mat){ const lack = mat[r] - (a.res[r]||0); if (lack > 0) buy(a, r, lack*1.05); } }
  function neededIndustry(a){
    const s = a.short || {}, R = a.res;
    if (s.aco && (R.ferro||0) > 4) return 'siderurgica';
    if (s.combustivel && (R.petroleo||0) > 4) return 'refinaria';
    if (s.eletronicos && (R.cobre||0) > 2) return 'eletronica';
    if (s.bens) return 'bensconsumo';
    if ((R.ferro||0) > 40 && (R.carvao||0) > 20) return 'siderurgica';
    if ((R.petroleo||0) > 40) return 'refinaria';
    if (s.energia){ if ((R.uranio||0) > 6 && a.tech >= 6) return 'usinanuclear'; if ((R.carvao||0) > 10 || (R.combustivel||0) > 10) return 'usina'; return 'hidro'; }
    if (s.alimentos) return 'fazenda';
    if ((R.cromo||0) > 8 && (R.aco||0) > 5) return 'metalurgica';
    if ((R.diamante||0) > 6 && (R.ouro||0) > 3) return 'joalheria';
    return null;
  }
  function ai(a){
    const GG = g();
    if (rnd() < .04){ const ws = Game.warsOf(a.id); if (ws.length){ const w = ws[0]; const foe = (w.att.includes(a.id)?w.def:w.att)[0]; const rs = ['petroleo','ferro','aluminio','titanio','terras_raras','chips','combustivel','aco'].filter(r => (a.flow[r]&&a.flow[r].p > 3)); if (foe && rs.length) embargo(a.id, foe, rs[Math.floor(rnd()*rs.length)]); } }
    if (rnd() < .004){ const cr = g().cartels.find(c => !c.m.includes(a.id) && c.m.length < 16 && a.flow[c.r] && a.flow[c.r].p > 6); if (cr) joinCartel(a.id, cr.id); }
    if (rnd() > .03) return;
    // oferece excedente a quem tem escassez
    const sur = RES_ORDER.filter(r => (a.res[r]||0) > needOf(a,r)*14 + 30);
    if (!sur.length) return;
    const r = sur[Math.floor(rnd()*sur.length)];
    const cands = Object.values(GG.actors).filter(x => !x.out && x.id!==a.id && x.short && x.short[r] && !Game.atWar(a.id,x.id));
    if (!cands.length) return;
    const B = cands[Math.floor(rnd()*cands.length)];
    const q = Math.max(1, Math.round(needOf(B,r)*.6));
    proposeDeal(a.id, B.id, r, q, +(priceSell(a,r)*1.02).toFixed(3), 'sell', 12);
  }
  return {discover, embargo, liftEmbargo, embargoCount, embargoBetween, createCartel, joinCartel, leaveCartel, cartelShare, worldProd, initMarket, initActor, step, marketStep, production, consumption, priceSell, priceBuy, sell, buy, proposeDeal, dealEval, cancelDeal, has, missing, consume, buyFor, neededIndustry, ai, needOf, industrialUse};
})();
