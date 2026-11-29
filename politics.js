'use strict';
/* ===== Política v3: políticas nacionais, doutrinas, parlamento com partidos, eleições ===== */
const POL = (function(){
  const g = () => Game.G;
  const rnd = () => Game._i.rndf();
  const clamp = (v,a,b) => Math.max(a, Math.min(b, v));
  const pick = arr => arr[Math.floor(rnd()*arr.length)];

  function defaultPolicies(a){
    const gv = a.gov, rich = a.c ? a.c.gpc > 20000 : false;
    return {
      economia: gv==='comunismo'||gv==='anarquismo' ? 'planificada' : gv==='rep_mercantil' ? 'mercantil' : (gv==='oligarquia'||gv==='tecnocracia') ? 'livre' : 'mista',
      externa: gv==='fascismo'||gv==='imperio' ? 'expansionismo' : 'naoalinhado',
      social: gv==='teocracia'||gv==='califado' ? 'religiosa' : gv==='democracia'||gv==='socialismo' ? 'progressismo' : (gv==='mon_abs'||gv==='junta') ? 'conservadorismo' : 'moderada',
      imigracao: gv==='fascismo'||gv==='ditadura_pessoal' ? 'fechada' : 'seletiva',
      educacao: rich ? 'universitaria' : 'basica',
      saude: rich && GOVS[gv].lib>.5 ? 'universal' : 'mista',
      ambiente: 'equilibrio'
    };
  }
  const AGGR_DOCS = ['blitzkrieg','implacavel','combinador','deserto','hibrida','ceu','naval'];
  const DEF_DOCS = ['perfeita','linha','guerrilha','aerea','contra','logistica','industrial'];
  function initActor(a){
    a.pol = defaultPolicies(a);
    a.doc = ['fascismo','junta','imperio'].includes(a.gov) ? pick(AGGR_DOCS) : rnd() < .5 ? pick(DEF_DOCS) : 'nenhuma';
    initParl(a);
  }
  function addMods(a, m){
    if (!a.pol) return;
    for (const cat in a.pol){ const P = POLICIES[cat]; if (!P) continue; const o = P.o[a.pol[cat]]; if (!o) continue;
      for (const k in o.fx) m[k] = (m[k]||0) + o.fx[k]; }
    const gv = GOVS[a.gov]; if (gv.prod) m.prod += gv.prod; if (gv.trade) m.trade += gv.trade;
    const D = DOCTRINES[a.doc]; if (D && D.imp===1) m.inc += .05;
  }
  function setPolicy(aid, cat, opt){
    const a = g().actors[aid]; const P = POLICIES[cat]; if (!a || !P || !P.o[opt]) return {ok:false, msg:'Inválido.'};
    if (a.pol[cat]===opt) return {ok:false, msg:'Já em vigor.'};
    if (a.cd.pol > 0) return {ok:false, msg:`Aguarde ${a.cd.pol} mês(es) para mudar outra política.`};
    const cost = a.inc*.5; if (a.treasury < cost) return {ok:false, msg:`Custa ${Game.fmt(cost)}.`};
    a.treasury -= cost; a.pol[cat] = opt; a.stab -= 2; a.cd.pol = 4; Game.recalc(a);
    return {ok:true, msg:`Nova política: ${P.o[opt].n}.`};
  }
  function setDoctrine(aid, d){
    const a = g().actors[aid]; if (!a || !DOCTRINES[d]) return {ok:false, msg:'Inválido.'};
    if (a.doc===d) return {ok:false, msg:'Já é a doutrina atual.'};
    if ((a.cd.doc||0) > 0) return {ok:false, msg:`O Estado-Maior ainda se adapta (${a.cd.doc} mês(es)).`};
    const cost = a.inc*1; if (a.treasury < cost) return {ok:false, msg:`Custa ${Game.fmt(cost)}.`};
    a.treasury -= cost; a.doc = d; a.cd.doc = 12; Game.recalc(a);
    return {ok:true, msg:`Doutrina militar: ${DOCTRINES[d].n}.`};
  }
  /* ---------- parlamento ---------- */
  function initParl(a){
    const gv = GOVS[a.gov];
    const size = clamp(Math.round(Math.sqrt((a.c ? a.c.pop : 2e7)/1e6)*30), 60, 600);
    let parties = [];
    if (gv.lib < .3){
      const sp = SINGLE_PARTY[a.gov] || {n:'Partido do Governo', e:.1, s:.7, c:'#7f8c8d'};
      parties = [Object.assign({}, sp, {seat:1})];
    } else {
      const n = gv.lib >= .6 ? 4 + Math.floor(rnd()*3) : 3;
      const pool = PARTY_T.slice(); const pickN = [];
      while (pickN.length < n){ const i = Math.floor(rnd()*pool.length); pickN.push(pool.splice(i,1)[0]); }
      parties = pickN.map(p => {
        let w = .3 + rnd();
        if (a.gov==='socialismo' && p.e < 0) w *= 2; if ((a.gov==='oligarquia'||a.gov==='rep_mercantil') && p.e > 0) w *= 2;
        if (a.gov==='corporativismo' && p.s > .3) w *= 2; if (a.gov==='federacao' && p.s < 0) w *= 1.5;
        return Object.assign({}, p, {seat:w}); });
      if (gv.lib < .6) parties[0].seat *= 3; // partido dominante
    }
    norm(parties);
    a.parl = {p:parties, size, gov:[]};
    formCoalition(a);
  }
  function norm(ps){ const t = ps.reduce((s,p)=>s+p.seat,0)||1; ps.forEach(p => p.seat = p.seat/t); }
  const dist = (p, v) => Math.hypot(p.e - v[0], p.s - v[1]);
  function formCoalition(a){
    const ps = a.parl.p; const order = ps.map((p,i)=>i).sort((x,y)=>ps[y].seat-ps[x].seat);
    const lead = order[0]; const gov = [lead]; let s = ps[lead].seat;
    const rest = order.slice(1).sort((x,y) => dist(ps[x],[ps[lead].e,ps[lead].s]) - dist(ps[y],[ps[lead].e,ps[lead].s]));
    for (const i of rest){ if (s > .5) break; gov.push(i); s += ps[i].seat; }
    a.parl.gov = gov; a.parl.lead = lead;
  }
  function partyOfExec(a){ return a.parl ? a.parl.p[a.parl.lead] : null; }
  function support(a, law, enact){
    if (!a.parl) return .5;
    let v = LAW_IDE[law] || [0,0]; if (!enact) v = [-v[0], -v[1]];
    let s = 0; a.parl.p.forEach((p,i) => { let sp = clamp(1 - dist(p, v)/1.3, 0, 1); if (a.parl.gov.includes(i)) sp = clamp(sp + .25, 0, 1); s += p.seat*sp; });
    return s;
  }
  function lawChance(a, law, enact){
    const gv = GOVS[a.gov];
    let p;
    if (gv.plebiscito) p = clamp(a.appr/100 + .1, .1, .95);
    else if (gv.lib < .3) p = .9 + (a.leaders.leg.loyal-50)/500;
    else { const sup = support(a, law, enact); p = sup*1.15 + (a.leaders.leg.loyal-50)/300 + (a.appr-50)/500 + (a.bs?a.bs.law:0) + (enact?0:.08); if (a.leaders.leg.traits.includes('carismatico')) p += .04; }
    const blk = (gv.lib>=.4) ? clamp(.07 + gv.lib*.08 + (['censura','lei_marcial','economia_guerra','pena_morte','segredo_estado'].includes(law)?.22:0) - (a.leaders.jud.loyal-50)/320, 0, .6) : 0;
    if (a.parl && gv.lib >= .3 && !gv.plebiscito && govShare(a) < .5) p -= .12;
    return {pass:clamp(p,.05,.97), block:blk, sup: a.parl ? support(a, law, enact) : null};
  }
  function logVote(a, law, enact, out){
    if (!a.parl) return; let v = LAW_IDE[law] || [0,0]; if (!enact) v = [-v[0], -v[1]];
    const rows = a.parl.p.map((p,i) => { let sp = clamp(1 - dist(p, v)/1.3, 0, 1); if (a.parl.gov.includes(i)) sp = clamp(sp + .25, 0, 1); return [p.n, p.c, Math.round(p.seat*1000)/10, sp >= .5 ? 1 : 0, a.parl.gov.includes(i) ? 1 : 0]; });
    a.vlog = a.vlog || []; a.vlog.unshift({t:g().turn, law, enact, out, rows}); if (a.vlog.length > 10) a.vlog.pop();
  }
  function govShare(a){ return a.parl ? a.parl.gov.reduce((s,i) => s + a.parl.p[i].seat, 0) : 1; }
  function moveParty(aid, idx, toGov){
    const a = g().actors[aid]; if (!a || !a.parl || !a.parl.p[idx]) return {ok:false, msg:'Sem parlamento.'};
    const P = a.parl, inG = P.gov.includes(idx); if (toGov === inG) return {ok:true, msg:''};
    if ((a.cd.coal||0) > 0) return {ok:false, msg:`Negociação em andamento (${a.cd.coal} meses).`};
    if (inG && idx === P.lead) return {ok:false, msg:'O partido do chefe de governo não pode sair da coalizão.'};
    const cost = a.inc*.4; if (a.treasury < cost) return {ok:false, msg:`Custa ${Game.fmt(cost)}.`};
    a.treasury -= cost; a.cd.coal = 3;
    if (toGov) P.gov.push(idx); else { P.gov = P.gov.filter(i => i !== idx); a.appr = clamp(a.appr-2, 0, 100); }
    const sh = govShare(a), lead = P.p[P.lead], d = dist(P.p[idx], [lead.e, lead.s]);
    return {ok:true, msg:`${P.p[idx].n} ${toGov?'entrou na coalizão':'foi para a oposição'}. Governo com ${Math.round(sh*100)}% das cadeiras${sh<.5?' (MINORIA: leis passam com mais dificuldade)':''}.${toGov && d>1 ? ' Atenção: ideologia distante da sua.' : ''}`};
  }
  function election(a){
    const GG = g(), I = Game._i;
    a.nextElec = GG.turn + 48;
    if (!a.parl || a.parl.p.length < 2){ initParl(a); return; }
    const ps = a.parl.p, oldLead = a.parl.lead, endorsed = a.endorse; a.endorse = null;
    const swing = (a.appr - 50)/100*.35 + (Game.peopleQ(a) - 50)/100*.15;      // povo bem cuidado reelege; povo sofrendo vota na oposição
    ps.forEach((p,i) => { p.seat = Math.max(.02, p.seat*(1 + (a.parl.gov.includes(i) ? swing : -swing*.6) + (rnd()-.5)*.25)); });
    norm(ps); formCoalition(a);
    const winner = ps[a.parl.lead];
    if (a.parl.lead !== oldLead){
      const old = Game.leaderName(a,'exec'); a.leaders.exec = endorsed ? Object.assign({}, endorsed, {role:'exec', since:GG.turn}) : Game.genLeader(a,'exec'); if (endorsed){ delete a.leaders.exec.id; a.pool = (a.pool||[]).filter(c => c.id !== endorsed.id); }
      I.log(`🗳️ Eleições em ${a.name}: ${winner.n} venceu (${Math.round(winner.seat*100)}% das cadeiras). ${Game.leaderName(a,'exec')} assume no lugar de ${old}.`, 'politics', [a.id], a.human<0);
      a.appr = clamp(a.appr+8,0,100);
    } else if (endorsed && endorsed.name !== a.leaders.exec.name){ const old = Game.leaderName(a,'exec'); a.leaders.exec = Object.assign({}, endorsed, {role:'exec', since:GG.turn}); delete a.leaders.exec.id; a.pool = (a.pool||[]).filter(c => c.id !== endorsed.id); I.log(`🗳️ Eleições em ${a.name}: ${winner.n} segue no poder, mas o candidato apoiado ${Game.leaderName(a,'exec')} substitui ${old}.`, 'politics', [a.id], a.human<0); a.appr = clamp(a.appr+4,0,100); }
    else I.log(`🗳️ Eleições em ${a.name}: ${winner.n} segue no poder com ${Math.round(winner.seat*100)}% das cadeiras; ${Game.leaderName(a,'exec')} reeleito(a).`, 'politics', [a.id], a.human<0);
  }
  function ai(a){
    if (rnd() < .01 && a.cd.pol<=0){ const cats = Object.keys(POLICIES); const cat = pick(cats); const opt = pick(Object.keys(POLICIES[cat].o)); if (a.treasury > a.inc*3) setPolicy(a.id, cat, opt); }
    if (Game.warsOf(a.id).length && a.doc==='nenhuma' && rnd() < .05 && a.treasury > a.inc*2) setDoctrine(a.id, pick(AGGR_DOCS.concat(DEF_DOCS)));
  }
  return {logVote, moveParty, govShare, initActor, addMods, setPolicy, setDoctrine, initParl, support, lawChance, election, ai, partyOfExec, formCoalition};
})();
