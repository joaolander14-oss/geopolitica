'use strict';
/* ===== Motor v2: províncias, construções, tropas (estilo atWar), economia, política, diplomacia, guerra, IA, finais ===== */
const Game = (function(){
  let G = null, ADJ = null;
  const CM = {}; WORLD.forEach(c => { CM[c.id] = c; });
  const IDS = WORLD.map(c => c.id);
  const inPlay = id => !(G && G.out && G.out[id]);
  const playIds = () => IDS.filter(inPlay);
  const okc = x => CM[x] && inPlay(x);
  const liveActors = () => Object.values(G.actors).filter(a => !a.out);
  const PM = {}, BYC = {};
  PROVS.forEach(p => { if (typeof PNAMES!=='undefined' && PNAMES[p.id]) p.n = PNAMES[p.id]; PM[p.id] = p; (BYC[p.c] = BYC[p.c] || []).push(p.id); });
  // zonas marítimas: ids '@n' (evita conflito com províncias como ZAF_0)
  const ZM = {}, PZ = {};
  SEA.zones.forEach(z => { const id = '@'+z.id.slice(1); ZM[id] = {id, n:z.n, cx:z.cx, cy:z.cy, cells:z.cells, a:z.a.map(x=>'@'+x.slice(1)), p:z.p||[]}; });
  for (const k in SEA.pz) PZ[k] = SEA.pz[k].map(x=>'@'+x.slice(1));
  const ZIDS = Object.keys(ZM);
  const ZCELL = new Map(); SEA.zones.forEach(z => { for (let k=0;k<z.cells.length;k+=2) ZCELL.set(z.cells[k] + z.cells[k+1]*SEA.nx, '@'+z.id.slice(1)); });
  function zoneAt(lon, lat){
    const i0 = Math.floor(lon+180), j0 = Math.floor(lat-SEA.lat0);
    for (let r=0;r<=3;r++) for (let dj=-r;dj<=r;dj++) for (let di=-r;di<=r;di++){ if (Math.max(Math.abs(di),Math.abs(dj))!==r) continue; const z = ZCELL.get(((i0+di+SEA.nx)%SEA.nx) + (j0+dj)*SEA.nx); if (z) return z; }
    return null;
  }
  const STR = STRAITS.map(s => Object.assign({zone: zoneAt(s.pt[0], s.pt[1])}, s)).filter(s => s.zone);
  const isZone = id => id && id[0]==='@';
  const isCoast = pid => !!(PZ[pid] && PZ[pid].length);
  const COAST = PROVS.filter(p => isCoast(p.id)).map(p => p.id);
  const lxy = id => isZone(id) ? ZM[id] : PM[id];
  const LOC = id => isZone(id) ? G.sea[id] : G.prov[id];
  const lname = id => isZone(id) ? ZM[id].n : (PM[id] ? PM[id].n : id);
  const clamp = (v,a,b) => Math.max(a, Math.min(b, v));
  const pk = (a,b) => a < b ? a+'|'+b : b+'|'+a;
  function rnd(){
    G.rs = (G.rs + 0x6D2B79F5) | 0; let t = G.rs;
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const ri = (a,b) => a + Math.floor(rnd()*(b-a+1));
  const pick = arr => arr[Math.floor(rnd()*arr.length)];
  const fmt = v => v>=1000 ? (v/1000).toFixed(v>=10000?1:2)+' tri' : v>=1 ? v.toFixed(v>=100?0:1)+' bi' : (v*1000).toFixed(0)+' mi';
  const fmtPop = v => v>=1e9 ? (v/1e9).toFixed(2)+' bi' : v>=1e6 ? (v/1e6).toFixed(v>=1e7?0:1)+' mi' : (v/1e3).toFixed(0)+' mil';
  function hash(s){ let h = 7; for (let i=0;i<s.length;i++) h = (h*31 + s.charCodeAt(i)) % 100003; return h; }
  function pdist(p,q){ const a=lxy(p), b=lxy(q); let dx = Math.abs(a.cx-b.cx); if (dx>180) dx = 360-dx; dx *= Math.cos((a.cy+b.cy)/2*Math.PI/180); return Math.hypot(dx, a.cy-b.cy); }
  function colorOf(id){
    let h = 0; for (let i=0;i<id.length;i++) h = (h*31 + id.charCodeAt(i)*7) % 3600;
    return `hsl(${((h/10)%360).toFixed(0)},${52+(h%5)*6}%,${48+(h%3)*5}%)`;
  }
  const blv = (pid, t) => (G.prov[pid].bl && G.prov[pid].bl[t]) || 1;
  const TECH_K = 1.6, TECH_EXP = 1.1;
  const slotsOf = pid => (PM[pid].f & 1) ? 10 : 4;
  function terrainFor(pid, cid){
    const p = PM[pid], c = CM[cid], h = hash(pid+'t') % 100, lat = Math.abs(p.cy);
    if (lat > 62) return 'art';
    if (p.f & 1) return h < 55 ? 'urb' : h < 70 ? 'plan' : MOUNT_C.includes(cid) ? 'mont' : 'plan';
    if (DESERT_C.includes(cid) && h < 70) return 'dese';
    if (MOUNT_C.includes(cid) && h < 55) return 'mont';
    if (FOREST_C.includes(cid) && h < 60) return 'flor';
    if (c.cont==='Africa' && Math.abs(p.cy) < 8 && h < 40) return 'flor';
    if (lat < 15 && c.cont==='South America' && h < 30) return 'flor';
    if (h > 90) return 'mont'; if (h > 80) return 'flor';
    return 'plan';
  }
  const remFor = (res, pid) => res==='petroleo' ? 4000*(.5+(hash(pid+'r')%100)/100) : res==='terras_raras' ? 1800*(.5+(hash(pid+'r')%100)/100) : MINERALS.includes(res) ? 2500*(.5+(hash(pid+'r')%100)/100) : undefined;
  function resOf(pid, cid){
    const h = hash(pid) % 1000;
    for (const r of ['terras_raras'].concat(Object.keys(RES_AFFINITY).filter(k => k!=='terras_raras'))) if (RES_AFFINITY[r].split(' ').includes(cid) && (hash(pid+r)%100) < 100*((RES_AFF_P[r]&&RES_AFF_P[r][cid])||.3)) return r;
    const table = [['agr',300],['none',120],['petroleo',70],['carvao',80],['ferro',80],['cobre',60],['ouro',35],['aluminio',55],['titanio',30],['tungstenio',25],['cromo',30],['fosfato',45],['uranio',30],['diamante',20],['terras_raras',14]];
    let tot = 0; table.forEach(x => tot += x[1]); let r = h % tot;
    for (const [k,w] of table){ if (r < w) return k; r -= w; }
    return 'none';
  }

  /* ---------- líderes ---------- */
  function genLeader(a, role){
    const pool = NAMEPOOL[poolFor(CM[a.cap])];
    const fem = rnd() < 0.38;
    const nm = pick(fem ? pool.f : pool.m) + ' ' + pick(pool.s);
    const keys = Object.keys(TRAITS);
    const t1 = pick(keys); let t2 = rnd()<0.45 ? pick(keys) : null; if (t2===t1) t2 = null;
    return {name:nm, fem, age:ri(38,72), traits: t2?[t1,t2]:[t1], loyal:ri(30,80), pop:ri(35,80), since:G?G.turn:0, role};
  }
  function titleOf(a, role){
    const l = a.leaders[role]; const fem = l.fem ? 1 : 0;
    if (role==='exec') return GOV_TITLES[a.gov].exec[fem] + (a.cargo==='interino' ? (fem ? ' Interina' : ' Interino') : a.cargo==='forte' ? ' (fortalecido)' : '');
    if (role==='leg') return GOV_TITLES[a.gov].leg;
    if (role==='jud') return GOV_TITLES[a.gov].jud;
    return ROLES[role].title[fem];
  }
  const leaderName = (a, role) => titleOf(a,role)+' '+a.leaders[role].name;

  /* ---------- banco de candidatos e nomeações (v4) ---------- */
  const ROLE_W = {exec:1, defesa:.5, econ:.5, exterior:.5, leg:.3, jud:.3};
  const ROLE_FIT = {
    exec:{carismatico:2, tecnico:1, economista:1, reformista:1, integro:1, diplomata:1, corrupto:-2, incompetente:-2},
    defesa:{militarista:2, belicista:1, tecnico:1, integro:1, autoritario:1, corrupto:-2, incompetente:-2, pacifista:-1},
    econ:{economista:2, tecnico:2, integro:1, reformista:1, corrupto:-2, incompetente:-2, populista:-1},
    exterior:{diplomata:2, pacifista:1, carismatico:1, integro:1, paranoico:-2, belicista:-1, incompetente:-2, corrupto:-1},
    leg:{carismatico:1, integro:2, populista:1, diplomata:1, corrupto:-2, incompetente:-1},
    jud:{integro:2, tecnico:1, autoritario:0, corrupto:-2, incompetente:-1, populista:-1}
  };
  const fitScore = (traits, role) => traits.reduce((s,t) => s + ((ROLE_FIT[role]||{})[t]||0), 0);
  function roleFx(traits, role){
    const m = {}; traits.forEach(t => { const fx = TRAITS[t].fx; for (const k in fx) m[k] = (m[k]||0) + fx[k]*(ROLE_W[role]||.5); }); return m;
  }
  function newCand(a){
    const l = genLeader(a, 'cand'); delete l.role; l.age = ri(34,66); l.loyal = ri(35,75); l.pop = ri(30,85);
    G.cseq = (G.cseq||0) + 1; l.id = G.cseq; return l;
  }
  function ensurePool(a){
    if (!a.pool){ a.pool = []; for (let i=0;i<8;i++) a.pool.push(newCand(a)); a.poolT = G.turn; }
    else if (G.turn - (a.poolT||0) >= 12){ a.poolT = G.turn; a.pool.splice(0, 2); a.pool.push(newCand(a), newCand(a)); }
    return a.pool;
  }
  function refreshPool(aid){
    const a = G.actors[aid]; if (!a) return {ok:false, msg:'Sem nação.'}; ensurePool(a);
    const cost = a.inc*.5; if (a.treasury < cost) return {ok:false, msg:`Custa ${fmt(cost)}.`};
    a.treasury -= cost; a.pool.splice(0, 4); for (let i=0;i<4;i++) a.pool.push(newCand(a)); a.poolT = G.turn;
    return {ok:true, msg:'Caçadores de talentos trouxeram 4 novos nomes.'};
  }
  function appoint(aid, role, candId, free){
    const a = G.actors[aid]; if (!a || !a.leaders[role]) return {ok:false, msg:'Cargo inválido.'};
    ensurePool(a); const gv = GOVS[a.gov];
    if (candId === 'new'){ const c = newCand(a); a.pool.push(c); candId = c.id; }
    const i = a.pool.findIndex(c => c.id === candId); if (i < 0) return {ok:false, msg:'Candidato indisponível.'};
    const cand = a.pool[i];
    if (role === 'exec'){
      if (gv.lib >= .6){ a.endorse = cand; return {ok:true, msg:`${cand.name} terá o seu apoio nas próximas eleições (${Math.max(0, (a.nextElec||0) - G.turn)} meses).`}; }
      const cost = a.inc*3; if (!free && a.treasury < cost) return {ok:false, msg:`Sucessão custa ${fmt(cost)}.`};
      if (!free){ a.treasury -= cost; a.stab -= 6; a.leaders.defesa.loyal = Math.max(0, a.leaders.defesa.loyal-10); }
    } else {
      const indep = role==='leg' || role==='jud', cost = a.inc*(indep ? .8 : .4);
      if (!free && a.treasury < cost) return {ok:false, msg:`Custa ${fmt(cost)}.`};
      if (!free){ a.treasury -= cost; if (indep && gv.lib >= .6) a.stab -= 3; }
    }
    const old = a.leaders[role]; a.pool.splice(i, 1);
    const nl = Object.assign({}, cand, {role, since:G.turn}); delete nl.id; a.leaders[role] = nl;
    if (role !== 'exec'){ const o = Object.assign({}, old); delete o.role; G.cseq = (G.cseq||0)+1; o.id = G.cseq; o.loyal = Math.max(10, Math.round(o.loyal*.6)); a.pool.push(o); if (a.pool.length > 14) a.pool.shift(); }
    recalc(a);
    return {ok:true, msg:`${titleOf(a,role)} ${nl.name} nomeado(a).`};
  }
  function swapRoles(aid, r1, r2){
    const a = G.actors[aid]; if (!a || r1===r2 || r1==='exec' || r2==='exec' || !a.leaders[r1] || !a.leaders[r2]) return {ok:false, msg:'Troca inválida.'};
    const cost = a.inc*.2; if (a.treasury < cost) return {ok:false, msg:`Custa ${fmt(cost)}.`};
    a.treasury -= cost; const t = a.leaders[r1]; a.leaders[r1] = a.leaders[r2]; a.leaders[r2] = t; a.leaders[r1].role = r1; a.leaders[r2].role = r2;
    recalc(a); return {ok:true, msg:'Cargos trocados.'};
  }
  function aiRoster(a){
    if (rnd() > .02) return; ensurePool(a);
    const role = pick(['defesa','econ','exterior','leg','jud']), cur = fitScore(a.leaders[role].traits, role);
    let best = null, bs = cur + 1; a.pool.forEach(c => { const f = fitScore(c.traits, role); if (f > bs){ bs = f; best = c; } });
    if (best) appoint(a.id, role, best.id, true);
  }

  /* ---------- criação ---------- */
  const govOf = {};
  Object.keys(GOV_BY).forEach(g => GOV_BY[g].split(' ').forEach(id => govOf[id] = g));
  const SMALL_DEM = 'GHA SEN BWA MUS CPV NAM BEN SLE LBR LSO MWI KEN ALB MKD MNE BIH MDA GEO ARM HUN BGR ROU UKR LKA NPL TLS FJI PNG SLB VUT WSM TON TUV KIR NRU PLW MHL FSM PHL IDN GUY SUR BLZ TTO BRB ATG DMA GRD LCA VCT KNA PRY HND GTM SLV HTI'.split(' ');
  function initialGov(id){ return govOf[id] || (SMALL_DEM.includes(id) ? 'democracia' : AUTH_DEFAULT); }
  function defaultLaws(g, id){
    const L = {};
    if (g==='democracia'||g==='mon_const'){ L.imprensa_livre = 1; if (['DEU','FR1','ITA','ESP','GB1','SWE','NOR','DN1','FI1','NL1','BEL','AUT','CHE','LUX','IRL','AU1','NZ1','CAN','JPN','KOR','PRT'].includes(id)) L.previdencia = 1; }
    if (g==='socialismo'){ L.previdencia = 1; L.imposto_prog = 1; L.imprensa_livre = 1; }
    if (g==='comunismo'){ L.censura = 1; L.previdencia = 1; L.conscricao = 1; }
    if (g==='fascismo'){ L.censura = 1; L.conscricao = 1; }
    if (g==='junta'){ L.censura = 1; L.conscricao = 1; L.lei_marcial = 1; }
    if (g==='mon_abs'||g==='teocracia') L.censura = 1;
    if (g==='oligarquia'){ L.privatizacao = 1; L.censura = 1; }
    if (['RUS','KOR','IS1','PRK','TUR','TWN','FI1','SWE','NOR','EGY','UKR','IRN','CH1','VNM','CU1','SGP','GRC','SRB','ARM','AZE','PAK','IND','EST','LVA','LTU','POL'].includes(id)) L.conscricao = 1;
    return L;
  }
  const MIL_K = {US1:1300, RUS:1000, CH1:2000, IND:1450, PRK:1200, KOR:550, IRN:600, TUR:480, EGY:440, PAK:640, IS1:170, UKR:260, VNM:450, BRA:340, JPN:250, FR1:205, GB1:150, DEU:180, ITA:165, THA:360, IDN:400, MMR:350, SYR:170, SAU:230, MAR:200, DZA:325, ETH:160, COL:290, TWN:170, MEX:260, POL:150, ESP:120, GRC:140, ARG:75};
  const BASE = {tech:.06, inv:.10};
  const upkeepK = (gpc, tech) => .012*(.35+.65*Math.min(1, gpc/30000))*(1+.08*tech);

  function makeActor(cid){
    const g0 = initialGov(cid);
    const a = {
      id:cid, cap:cid, capP:BYC[cid][0], name:CM[cid].name, color:colorOf(cid), prov:BYC[cid].slice(), gov:g0, laws:defaultLaws(g0,cid),
      leaders:{}, treasury:0, tax: g0==='comunismo'?.42 : g0==='socialismo'?.38 : g0==='democracia'?.30 : .27,
      bud:{mil:0, tech:BASE.tech, inv:BASE.inv}, tech:1, tprog:0, stab:55, appr:55, infamy:0, traitor:0, wear:0,
      nukes:0, nprog:0, human:-1, goal:null, ambition:.25+rnd()*.7, vassalOf:null, tm:[],
      cd:{law:0, spy:0, war:0, reform:0, mob:0, pol:0, doc:0}, nextElec:ri(6,48), calls:[], sinceT:{}, pp0:1, inc0:1, pts0:3, alive:true,
      res:{}, flow:{}, short:{}, mis:{}, unl:{}, pol:{}, doc:'nenhuma', autoTrade:true, parl:null, xp:{}, blk:0
    };
    FISC.ensure(a);
    if (['fascismo','junta'].includes(g0)) a.ambition = Math.min(1, a.ambition+.2);
    if (['mon_const','democracia','tecnocracia'].includes(g0)) a.ambition *= .75;
    ['exec','leg','jud','defesa','econ','exterior'].forEach(r => a.leaders[r] = genLeader(a, r));
    if (GOVS[g0].lib < .3){ a.leaders.leg.loyal = ri(60,95); a.leaders.jud.loyal = ri(55,90); }
    a.stab = clamp(35 + GOVS[g0].est*3.5 + rnd()*14, 15, 90); a.appr = a.stab;
    return a;
  }

  function newGame(opts){
    opts = opts || {};
    G = {v:2, seed:opts.seed||(Date.now()%2147483647), rs:0, turn:0, year:opts.year||2025, month:0,
      actors:{}, prov:{}, wars:[], tr:[], op:{}, stat:{}, news:[], offers:[], events:{}, players:[], cur:0, over:null, wid:1, humanOut:{}};
    G.rs = G.seed; ADJ = null;
    IDS.forEach(id => {
      const c = CM[id];
      const gdp = c.gdp>0 ? c.gdp/1000 : Math.max(0.05, c.pop/1e6*1.4);
      BYC[id].forEach(pid => { const p = PM[pid];
        G.prov[pid] = {o:id, c:id, gdp:gdp*p.w, pop:c.pop*p.w, b:[], cq:null, q:[], g:[], since:0, res:resOf(pid,id), ter:terrainFor(pid,id), bl:{}};
        { const Pn = G.prov[pid]; Pn.rem = remFor(Pn.res, pid); Pn.rem0 = Pn.rem; } });
    });
    G.sea = {}; ZIDS.forEach(z => G.sea[z] = {g:[]});
    G.mkt = {}; G.deals = []; G.fired = {}; G.reports = {};
    ECO.initMarket();
    IDS.forEach(id => { const a = makeActor(id); a.tech = 1; G.actors[id] = a; });
    IDS.forEach(id => seedActor(G.actors[id]));
    IDS.forEach(id => { const a = G.actors[id], KEEP = ['palacio','parlamento','tribunal','silo'];   // deixa espaço livre para construir
      a.prov.forEach(pid => { const P = G.prov[pid], free = pid===a.capP ? 3 : 1;
        while (P.b.length > slotsOf(pid) - free){ let k = -1; for (let i=P.b.length-1;i>=0;i--) if (!KEEP.includes(P.b[i])){ k = i; break; } if (k<0) break; delete P.bl[P.b[k]]; P.b.splice(k,1); } }); });
    G.emb = []; G.cartels = INIT_CARTELS.map((c,i) => ({id:i+1, n:c.n, r:c.r, m:c.m.split(' ').filter(x => G.actors[x])}));
    G.region = opts.region || 'mundo'; G.out = {};
    if (G.region !== 'mundo'){ const rs = regionIds(G.region);
      IDS.forEach(id => { if (!rs.has(id)){ G.out[id] = true; const a = G.actors[id]; a.out = true; a.treasury = 0; BYC[id].forEach(p => { const P = G.prov[p]; P.g = []; P.q = []; P.cq = null; }); } }); }
    G.cartels = G.cartels.map(c => Object.assign(c, {m:c.m.filter(okc)})).filter(c => c.m.length);
    RIVALS.forEach(([a,b]) => { if (okc(a)&&okc(b)) G.stat[pk(a,b)] = -45; });
    INIT_ALLIANCES.forEach(al => {
      const m = al.m.split(' ').filter(okc);
      if (al.nome.startsWith('Pacto do')){ m.forEach(x => { if (x!=='US1' && !hasTr('alliance',x,'US1')) addTreaty('alliance', x, 'US1', true); }); }
      else m.forEach((x,i) => { for (let j=i+1;j<m.length;j++) if (!hasTr('alliance',x,m[j])) addTreaty('alliance', x, m[j], true); });
    });
    INIT_PAIRS.alliance.forEach(([a,b]) => { if (okc(a)&&okc(b)&&!hasTr('alliance',a,b)) addTreaty('alliance',a,b,true); });
    INIT_PAIRS.nap.forEach(([a,b]) => { if (okc(a)&&okc(b)&&!hasTr('nap',a,b)&&!hasTr('alliance',a,b)) addTreaty('nap',a,b,true); });
    INIT_PAIRS.trade.forEach(([a,b]) => { if (okc(a)&&okc(b)&&!hasTr('trade',a,b)) addTreaty('trade',a,b,true); });
    (opts.humans || []).forEach((h,i) => {
      const a = G.actors[h.cid]; a.human = i; a.goal = h.goal || null;
      G.players.push({cid:h.cid, name:h.name || ('Jogador '+(i+1))});
    });
    const nb = opts.botGoals===undefined ? 7 : opts.botGoals;
    const cand = playIds().filter(id => G.actors[id].human<0).sort((x,y)=>cgdp(y)-cgdp(x)).slice(0,30);
    for (let i=cand.length-1;i>0;i--){ const j=Math.floor(rnd()*(i+1)); [cand[i],cand[j]]=[cand[j],cand[i]]; }
    cand.slice(0,nb).forEach(id => { G.actors[id].goal = randomGoalFor(id); });
    log(`Janeiro de ${G.year}. ${G.region==='mundo' ? 'O mundo contém' : (REGIONS[G.region].n+' reúne')} ${playIds().length} nações e ${PROVS.filter(p => inPlay(p.c)).length} províncias. Que a história comece.`, 'info', []);
    recalcAll();
    G.mods = (opts.mods || []).filter(k => MODS[k]); applyMods(); nemesisStep(); recalcAll();
    return G;
  }
  const MODS = {
    escassez:{n:'Recursos escassos', ico:'⛏️', d:'Todas as jazidas começam com metade das reservas.'},
    fogo:{n:'Mundo em chamas', ico:'🔥', d:'Quatro guerras regionais já no início e uma IA mais agressiva.'},
    tecnorace:{n:'Corrida tecnológica', ico:'🧪', d:'A pesquisa de todos é 60% mais rápida.'},
    embaralhado:{n:'Fronteiras embaralhadas', ico:'🧩', d:'Cerca de 6% das províncias começam sob o dono vizinho.'},
    arsenal:{n:'Arsenal limitado', ico:'🎲', d:'Cada nação começa com acesso a um conjunto sorteado de tropas (o kit básico continua garantido; raras e exclusivas seguem suas próprias regras).'},
    fragil:{n:'Economia frágil', ico:'📉', d:'Todos começam com −1,2% de crescimento por 4 anos.'}
  };
  const hasMod = k => !!(G && G.mods && G.mods.includes(k));
  function applyMods(){
    if (hasMod('escassez')) for (const pid in G.prov){ const P = G.prov[pid]; if (P.rem) P.rem *= .5; if (P.rem0) P.rem0 *= .5; }
    if (hasMod('arsenal')){ const pool = LANDT.concat(AIRT, SHIPT), kit = ['gen','mil','inf','tnk','art', AIRT[0], SHIPT[0]].filter(Boolean);
      for (const id in G.actors){ const A = G.actors[id]; if (!A || A.out) continue; A.arsenal = {}; pool.forEach(t => { const U = UNITS[t]; if (U.rare || U.only || kit.includes(t) || rnd() < .55) A.arsenal[t] = 1; }); kit.forEach(t => A.arsenal[t] = 1); } }
    if (hasMod('fragil')) for (const id in G.actors) G.actors[id].tm.push({k:'eco', v:-.012, left:48, why:'Economia frágil'});
    if (hasMod('embaralhado')){ const ids = Object.keys(G.prov); let n = Math.round(ids.length*.06);
      for (let tries = 0; n > 0 && tries < 4000; tries++){ const pid = pick(ids), P = G.prov[pid], A = G.actors[P.o]; if (!A || A.capP === pid || !PM[pid]) continue;
        const nb = (PM[pid].a || []).filter(q => G.prov[q] && G.prov[q].o !== P.o && G.actors[G.prov[q].o] && G.actors[G.prov[q].o].human < 0); if (!nb.length || A.human >= 0 && rnd() < .5) continue;
        transferProv(pid, G.prov[pick(nb)].o, true); n--; } }
    if (hasMod('fogo')){ let made = 0; const bots = Object.values(G.actors).filter(x => !x.out && x.human < 0 && x.prov.length);
      for (let tries = 0; made < 4 && tries < 300; tries++){ const a = pick(bots), adj = getAdj()[a.id]; if (!adj || !adj.land.size) continue; const t = pick(Array.from(adj.land)), T = G.actors[t];
        if (!T || T.human >= 0 || canDeclare(a.id, t) || a.vassalOf) continue; declareWar(a.id, t); made++; }
      G.tension = G.tension || {}; }
  }
  function nemesisStep(){
    G.nem = G.nem || {};
    G.players.forEach((pl, i) => { const me = G.actors[pl.cid]; if (!me) return; let n = G.nem[pl.cid]; const N = n && G.actors[n];
      if (N && !N.out && !N.vassalOf && !hasTr('alliance', n, pl.cid)) return;
      const pm = power(me), c = majors().map(id => G.actors[id]).filter(x => x && x.human < 0 && !x.out && !x.vassalOf && !hasTr('alliance', x.id, pl.cid) && power(x) > pm*.45 && power(x) < pm*3.5);
      if (!c.length) return; const near = x => me.prov.some(p => x.prov.some(q => pdist(p, q) < 25)) ? 2 : 1;
      const w = c.map(x => x.ambition*near(x)); let r = rnd()*w.reduce((s, v) => s + v, 0), pick1 = c[0]; for (let k = 0; k < c.length; k++){ r -= w[k]; if (r <= 0){ pick1 = c[k]; break; } }
      G.nem[pl.cid] = pick1.id; pick1.ambition = Math.max(pick1.ambition, .9); pick1.nemOf = pl.cid;
      log(`🎯 Sua nêmesis: ${pick1.name}. Ela vai persegui-lo, fazer guerras e espionagem contra você.`, 'war', [pl.cid, pick1.id], false); });
  }
  const isNem = (id, tid) => !!(G.nem && G.nem[tid] === id);
  const cgdp = id => BYC[id].reduce((s,p) => s + G.prov[p].gdp, 0);
  const validTerr = e => e.t.split(' ').filter(okc).length >= 2;
  function randomGoalFor(id){
    const list = (ENDINGS[id]||[]).filter(validTerr);
    if (list.length && rnd() < .85) return list[Math.floor(rnd()*list.length)].id;
    return GENERIC_ENDINGS[Math.floor(rnd()*3)].id;
  }
  function endingDef(gid){
    if (!gid) return null;
    for (const k in ENDINGS) for (const e of ENDINGS[k]) if (e.id===gid) return Object.assign({kind:'terr'}, e);
    return GENERIC_ENDINGS.find(e => e.id===gid) || null;
  }
  const endingsFor = (cid, region) => { const rs = region && region!=='mundo' ? regionIds(region) : null;
    const base = (ENDINGS[cid]||[]).map(e => Object.assign({kind:'terr'}, e));
    const terr = rs ? base.filter(e => e.t.split(' ').filter(x => CM[x] && rs.has(x)).length >= 2) : base;
    return terr.concat(GENERIC_ENDINGS); };

  /* ---------- sementes: construções e tropas iniciais ---------- */
  function seedActor(a){
    const pr = a.prov, g = GOVS[a.gov];
    let gdp = 0, pop = 0; pr.forEach(p => { gdp += G.prov[p].gdp; pop += G.prov[p].pop; });
    const gpc = gdp*1e9/Math.max(1,pop);
    a.tech = clamp(1+Math.log10(Math.max(300,gpc)/300)*2.35, 1, 8.5);
    if (NUKES[a.id]) a.tech = Math.max(a.tech, 5);
    grantTechs(a, Math.floor(a.tech));
    const inc = gdp/12*a.tax;
    let k = MIL_K[a.id] ? MIL_K[a.id] : Math.pow(pop/1e6, .72)*10.5*g.mil;
    k = Math.min(k, Math.max(.6, inc*.2/upkeepK(gpc,a.tech)*2.4));
    const V = Math.max(4, k/3.5);
    a.pts0 = V; a.inc0 = Math.max(.01,inc); a.pp0 = Math.max(.002, 4*inc/V);
    a.treasury = inc*4;
    const rich = clamp(gpc/20000, 0, 1);
    const cap = G.prov[a.capP];
    pr.forEach(pid => {
      const P = G.prov[pid], slots = slotsOf(pid);
      const n = (PM[pid].f&1) ? 2 : Math.min(2, Math.floor(rich*2.2 + rnd()*1.2));
      for (let i=0;i<n && P.b.length<slots;i++){ const t = chooseEco(pid, P); if (t) P.b.push(t); }
    });
    // construções civis iniciais: todo país começa com algumas (mais nos ricos); a capital sempre tem hospital e escola
    { const civ = BUILD_ORDER.filter(t => BUILDINGS[t].cat === 'civ'), cntC = {}, w = ['hospital','escola','parque','postosaude','saneamento','biblioteca','creche','moradia','transporte','reciclagem','defesacivil','cultura','acolhimento'];
      const give = (pid, t) => { const Q = G.prov[pid]; if (!BUILDINGS[t] || Q.b.includes(t) || Q.b.length >= slotsOf(pid) || (BUILDINGS[t].lim && (cntC[t]||0) >= BUILDINGS[t].lim)) return false; Q.b.push(t); cntC[t] = (cntC[t]||0) + 1; return true; };
      give(a.capP, 'hospital'); give(a.capP, 'escola');
      const chance = .12 + rich*.5, order = pr.filter(p => p !== a.capP).sort(() => rnd() - .5);
      order.forEach(pid => { if (rnd() < chance){ const t = w[Math.floor(Math.pow(rnd(), 1.6 + (1-rich)*.8) * (4 + Math.round(rich*(w.length-4))))]; give(pid, t) || give(pid, 'postosaude'); } });
      if (rich > .5) give(a.capP, pick(['parque','cultura','biblioteca'])); }
    ['palacio'].concat(g.lib>=.3 ? ['parlamento'] : []).concat(['tribunal']).forEach(t => { if (cap.b.length < slotsOf(a.capP) && !cap.b.includes(t)) cap.b.push(t); });
    const coastal = pr.filter(p => isCoast(p)), r = rich*Math.min(1, a.tech/6);
    const hasC = coastal.length>0;
    const fr = {mil:.08, inf:.36, art:.07, tnk:.06+.10*r, mec:.02+.05*r, mlrs:r>.4?.02:0, aa:.03+.04*r, adm:r>.7?.01:0, gen:.015, mar:hasC?.03*r:0, amc:.02, drn:r>.4?.01:0, heli:.04*r, ftr:.09*r, bmb:.05*r, awc:r>.6?.015:0,
      des:hasC?.04:0, cor:hasC?.02:0, sub:hasC?.03*r:0, cru:hasC?.03*r:0, trn:hasC?.03:0, tel:r>.5&&a.tech>=5?.02:0};
    const w = {}; let wt = 0;
    pr.forEach(pid => { const border = PM[pid].a.some(q => G.prov[q] && G.prov[q].o!==a.id); w[pid] = (PM[pid].f&1 ? 3 : border ? 2 : 1); wt += w[pid]; });
    for (const t of Object.keys(fr)){
      const pts = V*fr[t]; if (!pts) continue;
      const U = UNITS[t]; if (U.tech > a.tech+1) continue;
      const n = Math.floor(pts/U.pts + rnd());
      if (n<=0) continue;
      if (U.dom==='L'){
        if (t==='gen'){ gAdd(a.capP, a.id, t, n, -1); continue; }
        let left = n;
        pr.forEach(pid => { const s2 = Math.min(left, Math.round(n*w[pid]/wt)); if (s2>0){ gAdd(pid, a.id, t, s2, -1); left -= s2; } });
        if (left>0) gAdd(a.capP, a.id, t, left, -1);
      } else if (U.dom==='A'){
        const bases = [a.capP].concat(pr.filter(p=>p!==a.capP).slice(0,1));
        bases.forEach((pid,i) => gAdd(pid, a.id, t, i===0 ? Math.ceil(n*.6) : Math.floor(n*.4), -1));
      } else {
        const ports = coastal.slice(0,2);
        ports.forEach((pid,i) => gAdd(pid, a.id, t, i===0 ? Math.ceil(n*.6) : Math.floor(n*.4), -1));
      }
    }
    if (V >= 3){ gAdd(a.capP, a.id, 'amc', Math.max(1, Math.round(V/60)), -1); if (hasC) gAdd(coastal[0], a.id, 'cor', Math.max(1, Math.round(V/70)), -1); }   // todo país tem ao menos uma força aérea e naval básica
    if (hasC && r>.7 && V>120) gAdd(coastal[0], a.id, 'car', 1, -1);
    if (hasC && NUKES[a.id] && a.tech>=6) gAdd(coastal[0], a.id, 'ssbn', Math.max(1, Math.round(NUKES[a.id]/1500)), -1);
    pr.forEach(pid => { const P = G.prov[pid];
      const need = new Set(); P.g.forEach(gr => { if (UNITS[gr.t].b) need.add(UNITS[gr.t].b); });
      if (NUKES[a.id] && pid===a.capP) need.add('silo');
      need.forEach(b => { if (!P.b.includes(b) && P.b.length < slotsOf(pid) && (b!=='baseNaval' || isCoast(pid))) P.b.push(b); });
    });
    // recursos: deposits produtivos já explorados conforme riqueza
    pr.forEach(pid => { const P = G.prov[pid];
      if (P.b.length >= slotsOf(pid)) return;
      if (MINERALS.includes(P.res) && rnd() < .35+rich*.4 && !P.b.includes('mina')) P.b.push('mina');
      else if (P.res==='petroleo' && rnd() < .7 && !P.b.includes('petroleo')) P.b.push('petroleo'); });
    if (rich>.25 && cap.b.length < slotsOf(a.capP)) cap.b.push(pick(['siderurgica','bensconsumo','eletronica','refinaria']));
    if (NUKES[a.id]) a.mis.nuclear = Math.max(2, Math.round(NUKES[a.id]/250));
    if (a.tech >= 5) a.mis.cruzeiro = Math.round(V/40); if (a.tech>=4) a.mis.tatico = Math.round(V/50);
    a.prov.forEach(pid => { G.prov[pid].gdp /= pmult(pid); });
    ECO.initActor(a);
    POL.initActor(a);
    recalc(a);
  }
  const resOk = (d, P) => !d.res || (d.res==='mineral' ? MINERALS.includes(P.res) : P.res===d.res);
  function chooseEco(pid, P){
    const opts = [];
    BUILD_ORDER.forEach(t => { const d = BUILDINGS[t]; if (d.cat!=='eco' || P.b.includes(t)) return;
      if (!resOk(d, P)) return; if (d.coast && !isCoast(pid)) return;
      let wgt = 1 + (t==='fazenda'&&P.res==='agr'?3:0) + (t==='mina'?3:0) + (t==='petroleo'?3:0) + (t==='fabrica'?1:0);
      if (d.lim) wgt *= .3;
      for (let i=0;i<wgt;i++) opts.push(t); });
    return opts.length ? pick(opts) : null;
  }

  /* ---------- grupos de tropas ---------- */
  function gAdd(loc, o, t, n, mv, to){
    if (n <= 0) return;
    const gs = LOC(loc).g; to = to || null;
    const x = gs.find(g => g.o===o && g.t===t && g.mv===mv && (g.to||null)===to);
    if (x) x.n += n; else gs.push(to ? {o, t, n, mv, to} : {o, t, n, mv});
  }
  function gCount(loc, o, t, movOnly){
    let s = 0; const L = LOC(loc); if (!L) return 0; L.g.forEach(g => { if (g.o===o && g.t===t && (!movOnly || g.mv!==G.turn)) s += g.n; }); return s;
  }
  function gTake(loc, o, t, n, movOnly){
    let need = n; const L = LOC(loc);
    for (const g of L.g){ if (need<=0) break;
      if (g.o===o && g.t===t && (!movOnly || g.mv!==G.turn)){ const k = Math.min(need, g.n); g.n -= k; need -= k; } }
    L.g = L.g.filter(g => g.n > 0);
    return n - need;
  }
  function allLocs(){ return Object.keys(G.prov).concat(Object.keys(G.sea)); }
  function cutArmy(a){
    let need = (a.c ? a.c.pts : 0)*.04; if (need <= 0) return; const cut = {}, gs = [];
    for (const id of allLocs()){ const L = LOC(id); L.g.forEach(g => { if (g.o===a.id && !UNITS[g.t].aura) gs.push([L, g]); }); }
    gs.sort((x,y) => UNITS[y[1].t].pts - UNITS[x[1].t].pts);
    for (const [L, g] of gs){ if (need <= 0) break; const k = Math.min(g.n, Math.ceil(need/UNITS[g.t].pts)); g.n -= k; need -= k*UNITS[g.t].pts; cut[g.t] = (cut[g.t]||0) + k; }
    for (const id of allLocs()){ const L = LOC(id); if (L.g.some(g => g.n<=0)) L.g = L.g.filter(g => g.n>0); }
    if (a.human >= 0){ const s = Object.entries(cut).map(([t,n]) => n+'[[u:'+t+']]').join(' '); if (s) log(`✂️ Falta de dinheiro: ${a.name} dispensou ${s} (as unidades mais caras primeiro).`, 'war', [a.id]); }
  }
  /* empréstimos: aliados ou "FMI" */
  /* modernização, pilhas, rush, especialização, projetos */
  function upgradeUnitCost(a, t, n){ const nt = UPGRADE[t]; return nt ? n*UNITS[nt].pts*ppNow(a)*docCost(a,nt)*FISC.costF(a)*.35 : 0; }
  function upgradeUnits(aid, loc, t, n){
    const a = G.actors[aid], nt = UPGRADE[t]; if (!a || !nt) return {ok:false, msg:'Esta unidade não tem versão mais moderna.'};
    const have = gCount(loc, aid, t, true); n = Math.min(Math.floor(n||have), have); if (n <= 0) return {ok:false, msg:'Nenhuma unidade disponível aqui (já agiram neste turno?).'};
    const err = unitAvail(a, nt); if (err) return {ok:false, msg:`${UNITS[nt].n} ainda não está disponível: ${err}`};
    const cost = upgradeUnitCost(a, t, n); if (a.treasury < cost) return {ok:false, msg:`Custa ${fmt(cost)}.`};
    const mat = matFor(nt, n); const half = {}; if (mat) for (const r in mat) half[r] = mat[r]*.5;
    if (mat && !ECO.has(a, half)) return {ok:false, msg:'Faltam materiais: '+ECO.missing(a, half)};
    a.treasury -= cost; if (mat) ECO.consume(a, half);
    gTake(loc, aid, t, n, true); gAdd(loc, aid, nt, n, G.turn);
    return {ok:true, msg:`${n}× ${UNITS[t].n} modernizados para ${UNITS[nt].n} (${fmt(cost)}).`};
  }
  function mergeStacks(aid, loc){
    const L = LOC(loc); if (!L) return {ok:false, msg:'Local inválido.'}; const seen = {}; let merged = 0;
    L.g.forEach(g => { if (g.o!==aid || g.to || g.ret) return; const k = g.t+'|'+g.mv; if (!seen[k]) seen[k] = g; else { seen[k].n += g.n; g.n = 0; merged++; } });
    L.g = L.g.filter(g => g.n > 0); return {ok:true, msg: merged ? `${merged} pilha(s) mesclada(s).` : 'Nada para mesclar.'};
  }
  function rush(aid, pid, kind, idx){
    const a = G.actors[aid], P = G.prov[pid]; if (!a || !P || P.o!==aid) return {ok:false, msg:'A província não é sua.'};
    if (kind === 'b'){ if (!P.cq || P.cq.left <= 1) return {ok:false, msg:'Nada para acelerar.'}; const cost = buildCost(a, pid, P.cq.t)*.45*(P.cq.left-1)/Math.max(1, BUILDINGS[P.cq.t].time);
      if (a.treasury < cost) return {ok:false, msg:`Acelerar custa ${fmt(cost)}.`}; a.treasury -= cost; P.cq.left = 1; return {ok:true, msg:`Obra acelerada por ${fmt(cost)}: conclui no próximo turno.`}; }
    const q = P.q[idx]; if (!q || q.left <= 1) return {ok:false, msg:'Nada para acelerar.'};
    const base = q.m ? misCost(a, q.m, q.n) : trainCost(a, q.t, q.n), cost = base*.3*(q.left-1);
    if (a.treasury < cost) return {ok:false, msg:`Acelerar custa ${fmt(cost)}.`}; a.treasury -= cost; q.left = 1; return {ok:true, msg:`Produção acelerada por ${fmt(cost)}: pronta no próximo turno.`};
  }
  function setSpec(aid, pid, spec){
    const a = G.actors[aid], P = G.prov[pid]; if (!a || !P || P.o!==aid) return {ok:false, msg:'A província não é sua.'};
    if (spec && !SPEC[spec]) return {ok:false, msg:'Especialização inválida.'}; if ((P.spec||null) === (spec||null)) return {ok:false, msg:'Já é esta.'};
    const cost = Math.max(.05, a.inc*.5); if (a.treasury < cost) return {ok:false, msg:`Custa ${fmt(cost)}.`};
    a.treasury -= cost; P.spec = spec || null; recalc(a); return {ok:true, msg: spec ? `${PM[pid].n} agora é ${SPEC[spec].n}.` : 'Especialização removida.'};
  }
  function setAutoRef(aid, v){ const a = G.actors[aid]; if (a) a.autoRef = !!v; return {ok:true, msg:''}; }
  function startProject(aid, id){
    const a = G.actors[aid], W = WONDERS[id]; if (!a || !W) return {ok:false, msg:'Projeto inválido.'};
    if (a.proj && a.proj[id]) return {ok:false, msg:'Já concluído.'}; if (a.projq) return {ok:false, msg:'Já há um projeto em andamento.'};
    if (!techOK(a, W.tech, 'sci')) return {ok:false, msg:techMsg(W.tech,'sci')};
    const cost = Math.max(.1, a.inc*W.cost); if (a.treasury < cost) return {ok:false, msg:`Custa ${fmt(cost)}.`};
    a.treasury -= cost; a.projq = {id, left:W.time}; log(`🏗️ ${a.name} iniciou o projeto nacional: ${W.ico} ${W.n} (${W.time} meses).`, 'build', [aid], a.human<0);
    return {ok:true, msg:`Projeto iniciado: ${W.n}, conclui em ${W.time} meses.`};
  }
  /* pesquisa: pontos acumulados pelo orçamento de pesquisa; o jogador escolhe a tecnologia-alvo */
  /* pontos de pesquisa: quem está atrás evolui mais fácil (defasagem), quem lidera encontra cada avanço mais caro; difusão e pactos ajudam */
  let _wt = {t:-1, avg:1, cnt:{}};
  function worldTech(){
    if (_wt.t === G.turn) return _wt;
    const mj = majors().map(id => G.actors[id]).filter(x => x && x.techs), cnt = {}; let tot = 0;
    mj.forEach(x => { tot += Object.keys(x.techs).length; Object.keys(x.techs).forEach(id => cnt[id] = (cnt[id]||0) + 1); });
    _wt = {t:G.turn, avg:Math.max(1, tot/Math.max(1, mj.length)), cnt, n:Math.max(1, mj.length)}; return _wt;
  }
  const ownCount = a => Object.keys(a.techs||{}).length;
  function lagFactor(a){ const W = worldTech(), rel = ownCount(a)/W.avg; return Math.max(.7, Math.min(1.6, 1 + (1-rel)*.55)); }
  function pactBonus(a){ let b = 0; (a.rpact||[]).forEach(id => { const P = G.actors[id]; if (P) b += (P.bud.tech||0)*100*GOVS[P.gov].tech*.12; }); return b; }
  const rpBase = a => (a.bud.tech||0)*100*GOVS[a.gov].tech*(hasMod('tecnorace') ? 1.6 : 1);
  const rpGain = a => rpBase(a)*lagFactor(a) + pactBonus(a);
  function rpParts(a){ return {base:rpBase(a), lag:lagFactor(a), pact:pactBonus(a), total:rpGain(a), own:ownCount(a), avg:worldTech().avg}; }
  function techCostFor(a, T){
    const W = worldTech(), share = Math.min(1, ((W.cnt[T.id]||0) - ((a.techs && a.techs[T.id]) ? 1 : 0))/W.n);
    let ally = 0; alliesOf(a.id).forEach(id => { const X = G.actors[id]; if (X && X.techs && X.techs[T.id]) ally += .05; });
    const diff = Math.max(.5, 1 - .4*share - Math.min(.15, ally));                    // quanto mais gente já domina, mais barato
    return Math.round(techCost(T)*(.8 + .08*a.tech)*(1 + .05*ownCount(a))*diff);      // o nível científico e o que você já sabe encarecem
  }
  const techCount = (a, trk) => Object.keys(a.techs||{}).filter(id => TECHBY[id] && TECHBY[id].trk===trk).length;
  const techOK = (a, need, trk) => { need = Math.ceil(need); return need <= 1 || techCount(a, trk||'mil') >= need-1; };
  const techMsg = (need, trk) => `Exige ${Math.ceil(need)-1} tecnologias da árvore ${TRACKS.find(t => t.id===(trk||'mil')).n} (aba Pesquisa).`;
  const catTrk = c => c==='mil' ? 'mil' : c==='gov' ? 'sci' : 'eco';
  function grantTechs(a, lvl){
    a.techs = a.techs || {}; lvl = Math.max(1, lvl-3);      // todos começam só com o básico: o resto é pesquisado na partida
    TRACKS.forEach(tr => { TECHS.filter(t => t.trk===tr.id).sort((x,y) => x.era-y.era).forEach(T => {
      if (T.era > lvl || a.techs[T.id] || (T.req||[]).some(r => !a.techs[r])) return;
      if (T.grp){ const sib = TECHS.filter(o => o.grp===T.grp); if (sib.some(o => a.techs[o.id])) return; a.techs[pick(sib).id] = 1; return; }
      a.techs[T.id] = 1; }); });
  }
  function techErr(a, T){
    if (a.techs && a.techs[T.id]) return 'Já pesquisada.';
    const miss = (T.req||[]).filter(r => !(a.techs && a.techs[r])); if (miss.length) return 'Exige: '+miss.map(r => TECHBY[r].n).join(', ')+'.';
    if (T.grp){ const o = TECHS.find(x => x.grp===T.grp && a.techs && a.techs[x.id]); if (o) return `Excluída pela escolha: ${o.n}.`; }
    return '';
  }
  function setResearch(aid, id){
    const a = G.actors[aid], T = TECHBY[id]; if (!a || !T) return {ok:false, msg:'Tecnologia inválida.'};
    const e = techErr(a, T); if (e) return {ok:false, msg:e};
    a.rtarget = id; return {ok:true, msg:`Pesquisando: ${T.n} (${techCostFor(a,T)} pontos; você tem ${Math.round(a.rp||0)}).`};
  }
  function researchStep(a){
    a.techs = a.techs || {}; { const gn = rpGain(a); a.rp = (a.rp||0) + gn; a.rpTot = (a.rpTot||0) + gn; }
    if (a.rpact && a.rpact.length) a.rpact = a.rpact.filter(id => G.actors[id] && !G.actors[id].out && (hasTr('alliance', a.id, id) || hasTr('trade', a.id, id)));
    if (a.rtarget){ const T = TECHBY[a.rtarget];
      if (!T || techErr(a, T)) a.rtarget = null;
      else if (a.rp >= techCostFor(a,T)){ a.rp -= techCostFor(a,T); a.techs[T.id] = 1; a.rtarget = null;
        log(`🔬 ${a.name} concluiu a pesquisa: ${T.ico} ${T.n}.`, 'build', [a.id], a.human<0); } }
  }

  /* ---------- grandes programas nacionais (como o nuclear: infraestrutura, custo, risco diplomático e um poder único) ---------- */
  const PROGRAMS = {
    space:  {n:'Programa espacial',          ico:'🛰️', time:30, cost:10, trk:'sci', tier:6, bld:'silo',         bn:'Silo de mísseis (base de lançamento)', inf:0,  d:'Satélites de reconhecimento: informação exata sobre todas as nações (névoa de guerra), +5 de aprovação, prestígio (+4 de opinião mundial).'},
    cyber:  {n:'Guerra cibernética',         ico:'💻', time:18, cost:6,  trk:'sci', tier:5, bld:'semicond',     bn:'Fábrica de semicondutores',            inf:3,  d:'Permite ataques cibernéticos silenciosos (sem declarar guerra) que derrubam a economia do alvo — com risco de ser descoberto.'},
    bio:    {n:'Armas biológicas',           ico:'☣️', time:30, cost:8,  trk:'mil', tier:5, bld:'fertilizantes', bn:'Fábrica de fertilizantes (química)',   inf:14, d:'Arma de último recurso: não destrói província, mas enfraquece população e produção do alvo por 1 ano — e pode contaminar você se ele for vizinho.'},
    surv:   {n:'Vigilância em massa',        ico:'👁️', time:12, cost:5,  trk:'sci', tier:4, bld:'radar',        bn:'Rede de radares',                      inf:0,  d:'+estabilidade constante e muito mais captura de espiões inimigos, mas a aprovação cai todo mês (liberdade).'},
    civnuke:{n:'Energia nuclear civil',      ico:'⚛️', time:24, cost:9,  trk:'sci', tier:4, bld:'usinanuclear', bn:'Usina nuclear',                        inf:0,  d:'Crescimento e produção industrial maiores. Excludente com o programa de armas nucleares.'}
  };
  const progErr = (a, id) => {
    const P = PROGRAMS[id]; if (!P) return 'Programa inválido.';
    if (a.prgDone && a.prgDone[id]) return 'Já concluído.'; if (a.prg && a.prg[id]) return 'Já em andamento.';
    if (!techOK(a, P.tier, P.trk)) return techMsg(P.tier, P.trk);
    if (!a.prov.some(p => G.prov[p].b.includes(P.bld))) return `Exige o prédio: ${P.bn}.`;
    if (id==='civnuke' && (a.nprog>0 || (a.mis.nuclear||0)>0)) return 'Incompatível com o programa de armas nucleares.';
    return '';
  };
  function startProgram(aid, id){
    const a = G.actors[aid], P = PROGRAMS[id]; if (!a || !P) return {ok:false, msg:'Inválido.'};
    const e = progErr(a, id); if (e) return {ok:false, msg:e};
    const cost = a.inc*P.cost; if (a.treasury < cost) return {ok:false, msg:`Custa ${fmt(cost)}.`};
    a.treasury -= cost; a.prg = a.prg || {}; a.prg[id] = P.time; a.infamy += P.inf;
    if (P.inf >= 10) for (const x in G.actors) if (x!==aid) addOp(x, aid, -4);
    log(`${P.ico} ${a.name} iniciou o ${P.n.toLowerCase()}.`, id==='bio' ? 'war' : 'build', [aid], a.human<0 && id!=='cyber');
    return {ok:true, msg:`${P.n} iniciado: ${P.time} meses.`};
  }
  function programStep(a){
    if (a.prg){ for (const id in a.prg){ if (--a.prg[id] > 0) continue; delete a.prg[id]; const P = PROGRAMS[id]; a.prgDone = a.prgDone || {}; a.prgDone[id] = 1;
      if (id==='space'){ a.appr += 5; a.tech += .15; for (const x in G.actors) if (x!==a.id) addOp(x, a.id, 4); }
      if (id==='civnuke'){ a.tm.push({k:'eco', v:.006, left:9999, why:'Energia nuclear civil'}); a.appr += 2; }
      log(`${P.ico} ${a.name} concluiu o ${P.n.toLowerCase()}!`, id==='bio' ? 'war' : 'build', [a.id], id==='bio' || id==='space'); } }
    if (a.prgDone && a.prgDone.surv){ a.stab = Math.min(100, a.stab + .25); a.appr = Math.max(0, a.appr - .18); }
  }
  function cyberAttack(aid, tid){
    const a = G.actors[aid], t = G.actors[tid]; if (!a || !t || a===t) return {ok:false, msg:'Alvo inválido.'};
    if (!(a.prgDone && a.prgDone.cyber)) return {ok:false, msg:'Exige o programa de guerra cibernética.'};
    if ((a.cd.cyb||0) > 0) return {ok:false, msg:`Equipe em recesso (${a.cd.cyb} meses).`};
    if (hasTr('alliance', aid, tid)) return {ok:false, msg:'Não ataque aliados.'};
    const cost = a.inc*1.5; if (a.treasury < cost) return {ok:false, msg:`Custa ${fmt(cost)}.`};
    a.treasury -= cost; a.cd.cyb = 6;
    const ok = rnd() < clamp(.7 + (a.tech - t.tech)*.05 - (t.prgDone && t.prgDone.surv ? .1 : 0), .25, .92);
    let msg = '';
    if (ok){ t.tm.push({k:'eco', v:-.02, left:8, why:'Ciberataque'}); t.treasury -= t.inc*1; t.stab -= 1.5; msg = `Ciberataque bem-sucedido: a economia de ${t.name} foi sabotada por 8 meses.`; }
    else msg = 'O ataque foi repelido pelas defesas do alvo.';
    if (rnd() < clamp(.3 + (ok ? 0 : .25) - (a.prgDone && a.prgDone.surv ? .05 : 0), .1, .7)){ a.infamy += 4; addOp(tid, aid, -30); for (const x in G.actors) if (x!==aid && x!==tid) addOp(x, aid, -2);
      log(`💻 ${t.name} atribuiu um ciberataque a ${a.name}!`, 'spy', [aid, tid]); msg += ' ⚠️ Descobertos: escândalo diplomático!'; }
    return {ok:true, msg};
  }
  function bioStrike(aid, tid){
    const a = G.actors[aid], t = G.actors[tid]; if (!a || !t || a===t) return {ok:false, msg:'Alvo inválido.'};
    if (!(a.prgDone && a.prgDone.bio)) return {ok:false, msg:'Exige o programa de armas biológicas.'};
    if ((a.cd.bio||0) > 0) return {ok:false, msg:`Estoque em reposição (${a.cd.bio} meses).`};
    if (!atWar(aid, tid)) return {ok:false, msg:'Só pode ser usada contra uma nação em guerra com você.'};
    const cost = a.inc*2; if (a.treasury < cost) return {ok:false, msg:`Custa ${fmt(cost)}.`};
    a.treasury -= cost; a.cd.bio = 12;
    t.tm.push({k:'eco', v:-.05, left:12, why:'Surto biológico'}); t.stab -= 5; t.appr -= 6;
    let msg = `Agente liberado em ${t.name}: produção e população afetadas por 12 meses.`;
    const near = a.prov.some(p => t.prov.some(q => pdist(p, q) < 10));
    if (near && rnd() < .45){ a.tm.push({k:'eco', v:-.03, left:10, why:'Contaminação'}); a.stab -= 3; msg += ' ☣️ O agente cruzou a fronteira e contaminou o seu próprio território!'; }
    a.infamy += 25; for (const x in G.actors) if (x!==aid && x!==tid) addOp(x, aid, -15); addOp(tid, aid, -40);
    log(`☣️ ${a.name} liberou um agente biológico em ${t.name}!`, 'war', [aid, tid]);
    return {ok:true, msg};
  }
  /* pedido de tecnologia: o aliado mais avançado decide */
  function askTech(aid, to, techId){
    const a = G.actors[aid], b = G.actors[to], T = TECHBY[techId]; if (!a || !b || !T) return {ok:false, msg:'Inválido.'};
    if (!(b.techs && b.techs[techId])) return {ok:false, msg:`${b.name} não domina isso.`};
    const e = techErr(a, T); if (e) return {ok:false, msg:`Você não pode receber: ${e}`};
    if (b.human >= 0) return {ok:false, msg:'Jogadores decidem por conta própria: use o chat.'};
    if (!hasTr('alliance', aid, to) && !hasTr('intel', aid, to) && !(b.rpact||[]).includes(aid)) return {ok:false, msg:'Só aliados ou parceiros de pesquisa/inteligência atendem.'};
    if (opinion(to, aid) < 45 || (b.cd.share||0) > 0){ addOp(to, aid, -1); return {ok:false, msg:`${b.name} recusou o pedido.`}; }
    const r = shareTech(to, aid, techId); if (r.ok) addOp(to, aid, -5); return r.ok ? {ok:true, msg:`${b.name} aceitou e doou ${T.n}.`} : r;
  }
  /* compartilhamento de pesquisa */
  function researchPact(aid, to, on){
    const a = G.actors[aid], b = G.actors[to]; if (!a || !b || a === b) return {ok:false, msg:'Parceiro inválido.'};
    a.rpact = a.rpact || []; b.rpact = b.rpact || [];
    if (!on){ a.rpact = a.rpact.filter(x => x !== to); b.rpact = b.rpact.filter(x => x !== aid); return {ok:true, msg:`Pacto de pesquisa com ${b.name} encerrado.`}; }
    if (a.rpact.includes(to)) return {ok:false, msg:'Já existe um pacto com este país.'};
    if (!hasTr('alliance', aid, to) && !hasTr('trade', aid, to)) return {ok:false, msg:'Exige aliança ou acordo comercial.'};
    if (a.rpact.length >= 3 || b.rpact.length >= 3) return {ok:false, msg:'Cada país pode ter no máximo 3 pactos de pesquisa.'};
    if (opinion(to, aid) < 10) return {ok:false, msg:`${b.name} não confia em você o bastante.`};
    const cost = a.inc*.5; if (a.treasury < cost) return {ok:false, msg:`Custa ${fmt(cost)}.`};
    a.treasury -= cost; a.rpact.push(to); b.rpact.push(aid); addOp(to, aid, 6); addOp(aid, to, 4);
    return {ok:true, msg:`Pacto de pesquisa com ${b.name}: ambos ganham +12% do ritmo do outro.`};
  }
  function shareTech(aid, to, techId){
    const a = G.actors[aid], b = G.actors[to], T = TECHBY[techId]; if (!a || !b || !T) return {ok:false, msg:'Inválido.'};
    if (!(a.techs && a.techs[techId])) return {ok:false, msg:'Você não domina esta tecnologia.'};
    if (!hasTr('alliance', aid, to) && !(a.rpact||[]).includes(to)) return {ok:false, msg:'Exige aliança ou pacto de pesquisa.'};
    if ((a.cd.share||0) > 0) return {ok:false, msg:`Intercâmbio em recesso (${a.cd.share} meses).`};
    const e = techErr(b, T); if (e) return {ok:false, msg:`${b.name} não pode receber: ${e}`};
    b.techs[techId] = 1; if (b.rtarget === techId) b.rtarget = null; a.cd.share = 6; addOp(to, aid, 25);
    log(`🔬 ${a.name} compartilhou ${T.ico} ${T.n} com ${b.name}.`, 'diplo', [aid, to], a.human<0 && b.human<0);
    return {ok:true, msg:`${b.name} recebeu ${T.n}. Relações +25.`};
  }
  /* névoa de guerra: nível de informação que 'vid' tem sobre 'tid' (2 exata, 1 estimativa, 0 nada) */
  let _ic = {}, _icT = -1, _recon = {};
  function reconLocs(vid){
    if (_recon[vid]) return _recon[vid]; const out = [];
    for (const id of allLocs()){ const L = LOC(id); if (L.g.some(g => g.o===vid && g.n>0 && UNITS[g.t].recon)) out.push(id); }
    return _recon[vid] = out;
  }
  function intel(vid, tid){
    if (G.turn !== _icT){ _ic = {}; _recon = {}; _icT = G.turn; }
    const key = vid+'|'+tid; if (key in _ic) return _ic[key];
    const V = G.actors[vid], T = G.actors[tid]; let lv = 0;
    if (!V || !T) lv = 0;
    else if (vid===tid || V.vassalOf===tid || T.vassalOf===vid || hasTr('alliance',vid,tid) || hasTr('intel',vid,tid) || (V.prgDone && V.prgDone.space) || atWar(vid,tid) || (V.intelUntil && V.intelUntil[tid] > G.turn)) lv = 2;
    else if (V.prov.some(p => PM[p].a.some(n => G.prov[n] && G.prov[n].o===tid))) lv = 2;
    else if (reconLocs(vid).some(l => pdist(l, T.capP) <= 35)) lv = 2;
    else if (hasTr('nap',vid,tid) || hasTr('trade',vid,tid) || (V.bs && V.bs.spy >= 1) || CM[V.cap].cont===CM[T.cap].cont || majors().includes(tid)) lv = 1;
    return _ic[key] = lv;
  }
  function destroyBuilding(a, t){ for (const pid of a.prov){ const P = G.prov[pid], i = P.b.indexOf(t); if (i >= 0){ P.b.splice(i,1); if (P.bl) delete P.bl[t]; return pid; } } return null; }
  function takeLoan(aid, src){
    const a = G.actors[aid]; if (!a) return {ok:false, msg:'Sem nação.'};
    if ((a.cd.loan||0) > 0) return {ok:false, msg:`Novo empréstimo só em ${a.cd.loan} mês(es).`};
    a.loans = a.loans || []; if (a.loans.length >= 3) return {ok:false, msg:'Muitos empréstimos em andamento.'};
    const inc = Math.max(.01, a.inc||.01);
    if (src === 'fmi'){
      const amt = inc*6; a.loans.push({from:'fmi', left:24, pay:amt*1.2/24}); a.treasury += amt; a.stab = Math.max(0, a.stab-3); a.cd.loan = 24;
      ['cultura','ambiente','habitacao','diplomacia','ajuda','subsidios'].forEach(k => { if (a.sp) a.sp[k] *= .6; });
      log(`🏦 ${a.name} recebeu ${fmt(amt)} do FMI com condições de austeridade (cortes em gastos discricionários, −3 estabilidade).`, 'politics', [aid], a.human<0);
      return {ok:true, msg:`FMI liberou ${fmt(amt)}. Parcelas de ${fmt(amt*1.2/24)}/mês por 24 meses; austeridade imposta.`};
    }
    const Lr = G.actors[src]; if (!Lr || Lr.out) return {ok:false, msg:'Credor inválido.'};
    if (!hasTr('alliance', aid, src) && opinion(src, aid) < 30) return {ok:false, msg:`${Lr.name} não confia em você o bastante.`};
    const amt = Math.min(inc*5, Math.max(0, Lr.treasury*.25)); if (amt < inc*.5) return {ok:false, msg:`${Lr.name} não tem folga de caixa.`};
    Lr.treasury -= amt; a.treasury += amt; a.loans.push({from:src, left:24, pay:amt*1.1/24}); a.cd.loan = 18; addOp(aid, src, 8); addOp(src, aid, 4);
    log(`🤝 ${Lr.name} emprestou ${fmt(amt)} a ${a.name} (juros de 10%, 24 meses).`, 'diplo', [aid, src], a.human<0 && Lr.human<0);
    return {ok:true, msg:`${Lr.name} emprestou ${fmt(amt)}. Parcelas de ${fmt(amt*1.1/24)}/mês.`};
  }
  function loanStep(a){
    if (!a.loans || !a.loans.length){ if (a.fin) a.fin.loan = 0; return; }
    let paid = 0; a.loans.forEach(l => { a.treasury -= l.pay; paid += l.pay; if (l.from!=='fmi' && G.actors[l.from]) G.actors[l.from].treasury += l.pay; l.left--; });
    a.loans = a.loans.filter(l => l.left > 0); if (a.fin) a.fin.loan = -paid;
  }
  function scaleArmy(a, f){
    for (const id of allLocs()){ const L = LOC(id); L.g.forEach(g => { if (g.o===a.id){ const nn = g.n*f; g.n = Math.floor(nn) + (rnd() < nn-Math.floor(nn) ? 1 : 0); } }); L.g = L.g.filter(g => g.n>0); }
  }
  function scan(){
    const pts = {}, loc = {}, cnt = {}, fuel = {}, upk = {};
    for (const id of allLocs()){ const L = LOC(id), zn = isZone(id), cvy = {};
      for (const g of L.g) if (g.t==='cvy') cvy[g.o] = (cvy[g.o]||0) + g.n;
      for (const g of L.g){ const U = UNITS[g.t]; pts[g.o] = (pts[g.o]||0) + g.n*U.pts;
        { let w = 1; const GA = G.actors[g.o]; if (GA && U.dom!=='A'){ if (zn) w = 1.15; else if (L.o!==g.o && !isFriendly(g.o, L.o)) w = 1 + Math.min(.5, Math.max(0, pdist(id, GA.capP)-10)*.025); w = 1 + (w-1)*Math.max(.2, 1 - .15*(cvy[g.o]||0)); } upk[g.o] = (upk[g.o]||0) + g.n*U.pts*w; } cnt[g.o] = (cnt[g.o]||0) + g.n; fuel[g.o] = (fuel[g.o]||0) + g.n*(U.fuel||0); (loc[g.o] = loc[g.o] || new Set()).add(id); } }
    return {pts, loc, cnt, fuel, upk};
  }

  /* ---------- log / tratados / opiniões ---------- */
  function log(text, type, who, minor){
    who = who || [];
    let imp = 0;
    if (!minor){
      const mj = majors(); const big = who.some(id => mj.includes(id)); const hum = who.some(id => G.actors[id] && G.actors[id].human>=0);
      imp = (type==='ending' || type==='nuke' || type==='crisis') ? 2 : hum ? 2 : (['war','betray'].includes(type) && big) ? 2 : (big || ['war','betray','nuke'].includes(type)) ? 1 : 0;
    }
    G.news.unshift({t:G.turn, y:G.year, m:G.month, text, type:type||'info', who, minor:!!minor, imp});
    while (G.news.length > 400){ let i = -1; for (let k=G.news.length-1;k>=0;k--) if (G.news[k].imp===0){ i = k; break; } if (i>=0) G.news.splice(i,1); else G.news.pop(); }
  }
  function addTreaty(t,a,b,silent){
    G.tr.push({t, a, b, turn:G.turn, exp: t==='nap' ? G.turn+120 : null});
    if (!silent) log(`${nm(a)} e ${nm(b)} assinaram ${t==='alliance'?'uma aliança militar':t==='nap'?'um pacto de não-agressão':t==='trade'?'um acordo comercial':t==='intel'?'um pacto de compartilhamento de inteligência':'sanções'}.`, 'diplo', [a,b], !(G.actors[a].human>=0||G.actors[b].human>=0||t==='alliance'));
  }
  const hasTr = (t,a,b) => G.tr.some(x => x.t===t && ((x.a===a&&x.b===b)||(x.a===b&&x.b===a)));
  function alliesOf(a){ const r=[]; G.tr.forEach(x => { if (x.t==='alliance'){ if (x.a===a) r.push(x.b); else if (x.b===a) r.push(x.a); } }); return r; }
  const nm = id => G.actors[id] ? G.actors[id].name : id;
  const tradeN = a => G.tr.filter(x => x.t==='trade' && (x.a===a||x.b===a)).length;
  const sanctionedBy = a => G.tr.filter(x => x.t==='sanction' && x.b===a).length;
  function addOp(a,b,v){ const k=a+'>'+b; G.op[k] = clamp((G.op[k]||0)+v, -100, 100); }
  const atWar = (a,b) => G.wars.some(w => (w.att.includes(a)&&w.def.includes(b))||(w.att.includes(b)&&w.def.includes(a)));
  const warsOf = a => G.wars.filter(w => w.att.includes(a)||w.def.includes(a));
  function baseOp(a,b){
    const A=G.actors[a], B=G.actors[b];
    let v = 8 + 22*(1-Math.min(1, Math.abs(GOVS[A.gov].lib-GOVS[B.gov].lib)*1.6));
    const adj = getAdj(); if (adj[a] && adj[a].land.has(b)) v -= 6;
    const s = G.stat[pk(a,b)]; if (s) v += s;
    if (hasTr('alliance',a,b)) v += 32; if (hasTr('nap',a,b)) v += 8; if (hasTr('trade',a,b)) v += 9;
    if (G.tr.some(x=>x.t==='sanction'&&x.a===b&&x.b===a)) v -= 18;
    v -= B.infamy*.32 + B.traitor*6;
    if (atWar(a,b)) v -= 70;
    if (B.vassalOf===a) v += 15; if (A.vassalOf===b) v += 10;
    if (CM[A.cap].cont===CM[B.cap].cont) v += 3;
    if (inCoal(a, b)) v -= 20;
    { const q = qualityIndex(B).sub; v += ((q.lib + q.seg)/2 - 50)*.06; }      // prestígio: liberdade e segurança do povo
    return v;
  }
  const opinion = (a,b) => Math.round(clamp(baseOp(a,b) + (G.op[a+'>'+b]||0), -100, 100));

  /* ---------- adjacência de atores (a partir das províncias) ---------- */
  function getAdj(){
    if (ADJ) return ADJ;
    const adj = {}; for (const id in G.actors) adj[id] = {land:new Set(), sea:new Set()};
    for (const pid in G.prov){ const o = G.prov[pid].o; if (!adj[o]) continue;
      if (G.actors[o].out) continue;
      PM[pid].a.forEach(q => { const on = G.prov[q].o; if (on!==o && adj[on] && !G.actors[on].out) adj[o].land.add(on); });
      PM[pid].s.forEach(q => { const on = G.prov[q].o; if (on!==o && adj[on] && !G.actors[on].out) adj[o].sea.add(on); }); }
    ADJ = adj; return adj;
  }
  function reach(a,b){ const adj = getAdj(); if (!adj[a]) return null; if (adj[a].land.has(b)) return 'land'; if (adj[a].sea.has(b)||(adj[b]&&adj[b].sea.has(a))) return 'sea'; return null; }

  /* ---------- construções: agregados ---------- */
  function bsum(a){
    const cnt = {}, eff = {};
    a.prov.forEach(pid => { const P = G.prov[pid]; P.b.forEach(t => { cnt[t] = (cnt[t]||0)+1; eff[t] = (eff[t]||0) + LVL_MULT((P.bl&&P.bl[t])||1); }); });
    const s = {inc:0, tech:0, stab:0, corr:0, law:0, spy:0, dip:0, appr:0, grow:0, mil:0, upk:0, trade:0, cnt, eff};
    for (const t in cnt){ const d = BUILDINGS[t]; const k = Math.min(eff[t], (d.lim||99)*1.6); const f = (1-Math.pow(.7,k))/.3;
      for (const x in d.fx){ if (x==='gdp'||x==='def'||x==='aa') continue; s[x] = (s[x]||0) + d.fx[x]*f; } }
    return s;
  }
  function pmult(pid){
    const P = G.prov[pid]; let m = 1;
    P.b.forEach(t => { const d = BUILDINGS[t]; if (d.fx.gdp){ let v = d.fx.gdp*LVL_MULT((P.bl&&P.bl[t])||1); if (t==='fazenda'&&P.res==='agr') v *= 1.5; m += v; } });
    return m;
  }

  /* ---------- modificadores e cálculo ---------- */
  function mods(a){
    const m = {eco:0, mil:0, est:0, tech:0, inc:0, corr:0, dip:0, lib:0, prod:0, trade:0, food:0, pop:0, spydef:0, infdecay:0, appr:0, infl:0};
    const add = (fx, w) => { for (const k in fx) m[k] += fx[k]*(w||1); };
    for (const l in a.laws) if (a.laws[l] && LAWS[l]) add(LAWS[l].fx, 1);
    const W = {exec:1, defesa:.5, econ:.5, exterior:.5, leg:.3, jud:.3};
    for (const r in a.leaders) a.leaders[r].traits.forEach(t => add(TRAITS[t].fx, W[r]));
    a.tm.forEach(t => { m[t.k] += t.v; });
    if (a.cargo === 'forte'){ m.dip += .06; m.inc += .01; } else if (a.cargo === 'interino'){ m.dip -= .06; m.inc -= .01; }
    const b = a.bs; if (b){ m.inc += b.inc; m.tech += b.tech; m.est += b.stab; m.corr += b.corr; m.eco += b.grow; m.dip += b.dip; m.pop += b.pop||0; }
    if (typeof POL!=='undefined') POL.addMods(a, m);
    FISC.addMods(a, m);
    if (a.proj) for (const w in a.proj) if (WONDERS[w]) add(WONDERS[w].fx, 1);
    if (a.techs) for (const id in a.techs) if (TECHBY[id] && TECHBY[id].fx) add(TECHBY[id].fx, 1);
    return m;
  }
  function recalc(a, S){
    FISC.ensure(a); if (!a.techs) grantTechs(a, Math.floor(a.tech)); FISC.turn = G.turn;
    a.bs = bsum(a);
    const g = GOVS[a.gov], m = mods(a);
    let gdp=0, pop=0;
    a.prov.forEach(pid => { const P = G.prov[pid]; gdp += P.gdp*pmult(pid)*(P.spec==='com' ? 1.05 : 1); pop += P.pop; });
    const gpc = gdp*1e9/Math.max(1,pop);
    const corr = clamp(g.corr + m.corr, 0, .9);
    const ws = warsOf(a.id);
    const gp = [['Regime ('+g.nome+')', g.eco*.72], ['Leis, líderes, políticas e prédios', m.eco], ['Investimento', a.bud.inv*.04], ['Acordos comerciais', Math.min(3, tradeN(a.id))*.0025],
      ['Tecnologia', .0011*(a.tech-1)], ['Sanções sofridas', -sanctionedBy(a.id)*.004], ['Corrupção', -corr*.02], ['Recuperação (países pobres)', (1-Math.min(1, gpc/60000))*.016],
      ['Maturidade (países ricos)', -.03*Math.pow(Math.min(1, gpc/55000), 2)], ['Ciclo econômico', Math.sin(2*Math.PI*G.turn/96 + cycOff(a.id))*.0085*(1 + Math.min(1, gpc/50000))], ['Estação e clima', seasonFx(a)], ['Guerras', -ws.length*.006], ['Instabilidade', a.stab<30 ? -.01 : 0], ['Dívida pública', a.treasury < -(a.inc||0)*6 ? -.01 : 0],       ...FISC.growthParts(a), ['Escassez de recursos', -['aco','eletronicos','combustivel','energia'].reduce((x,r) => x + (a.short && a.short[r] ? .005*a.short[r] : 0), 0)], ['Bloqueio de estreitos', -(a.blk||0)]];
    let growth = gp.reduce((x,p) => x + p[1], 0);
    growth = clamp(growth, -.12, .11 - .06*Math.min(1, gpc/50000));
    const inc = gdp/12*a.tax*FISC.yieldF(a)*(1+m.inc)*(1-.5*corr)*(a.stab<30?.8:1);
    S = S || scan();
    const pts = S.pts[a.id]||0, upts = (S.upk && S.upk[a.id]) || pts;
    const pp = Math.max(.002, a.pp0*Math.pow(Math.max(.2, inc/a.inc0), .8)*(1+.05*(a.tech-1)));
    const upm = Math.max(.5, 1 + (a.bs.upk||0));
    a.c = {gp, gdp, pop, gpc, m, corr, growth, inc, pp, pts, army:pts*3.5, upkeep: upts*pp*.016*upm*(1 + Math.min(.35, Math.max(0, upts*pp*.016*upm/Math.max(.01, gdp/12) - .05)*2.5)), upx: upts-pts, ws:ws.length, fuel:(S.fuel&&S.fuel[a.id])||0,
      power: pts*8*(1+.18*(a.tech-1))*(.7+.3*a.stab/100)*(1+a.bs.mil+m.mil*.5)*(a.short&&a.short.combustivel?.8:1), manCap: pop*.02/3500};
    a.inc = inc; a.army = pts*3.5;
    return a.c;
  }
  function majors(){
    if (G._majT === G.turn && G._maj) return G._maj;
    G._maj = Object.values(G.actors).filter(a => !a.out).sort((x,y) => (y.c?y.c.gdp:0) - (x.c?x.c.gdp:0)).slice(0,14).map(a => a.id); G._majT = G.turn; return G._maj;
  }

  /* ---------- mundo mais vivo: guerras por procuração, crises e histórico ---------- */
  const CRISES = [
    ['CH1','TWN','Crise no Estreito de Taiwan: caças chineses cruzam a linha mediana.'], ['RUS','UKR','Escalada na Ucrânia: artilharia e drones atravessam a fronteira.'],
    ['IRN','IS1','Tensão Irã–Israel: ataques com mísseis e drones.'], ['IND','PAK','Fronteira Índia–Paquistão em chamas.'], ['KOR','PRK','Provocações na península coreana: lançamento de míssil.'],
    ['CH1','PHL','Disputa no Mar do Sul da China: navios colidem perto de Scarborough.'], ['RUS','EST','Tensão no Báltico: incidente aéreo com a OTAN.'], ['GRC','TUR','Crise no Egeu: disputa por águas e ilhas.'],
    ['ARM','AZE','Escalada em Nagorno-Karabakh.'], ['ETH','ERI','Tropas na fronteira etíope-eritreia.'], ['SAU','IRN','Rivalidade no Golfo: petroleiros atacados.'], ['CH1','JPN','Disputa das ilhas Senkaku.'],
    ['US1','RUS','Crise diplomática EUA–Rússia: expulsão de diplomatas e novas sanções.'], ['US1','CH1','Guerra comercial EUA–China: tarifas e controle de chips.'], ['MAR','DZA','Atrito entre Marrocos e Argélia no Saara.'], ['SRB','KOS','Tensão nos Bálcãs: barricadas em Kosovo.'],
    ['EGY','ETH','Crise da barragem do Nilo.'], ['VEN','GUY','Venezuela reivindica o Essequibo.'], ['RWA','COD','Combates na fronteira Ruanda–Congo.'], ['AFG','PAK','Choques na fronteira afegã-paquistanesa.']
  ];
  function crisisStep(){
    G.tension = G.tension || {};
    for (const k in G.tension){ G.tension[k] *= .985; if (G.tension[k] < .3) delete G.tension[k]; }
    if (rnd() > .02) return;
    const list = CRISES.filter(([a,b]) => G.actors[a] && G.actors[b] && !G.actors[a].out && !G.actors[b].out && !atWar(a,b) && !G.actors[a].vassalOf && !G.actors[b].vassalOf);
    if (!list.length) return;
    const [a,b,txt] = pick(list); const k = pk(a,b);
    G.tension[k] = (G.tension[k]||0) + 1;
    addOp(a,b,-10); addOp(b,a,-10);
    log(`🔥 ${txt} (${nm(a)} × ${nm(b)})`, 'crisis', [a,b]);
    if (rnd() < .3 && !hasTr('alliance',a,b) && G.actors[a].human<0) sanction(a,b);
    if (G.tension[k] >= 3){
      const A = G.actors[a], B = G.actors[b]; G.tension[k] = 0;
      const atk = power(A) >= power(B) ? A : B, def = atk===A ? B : A;
      const nukes = (atk.mis.nuclear||0) > 0 && (def.mis.nuclear||0) > 0;
      if (atk.human<0 && !canDeclare(atk.id, def.id) && power(atk) > power(def)*1.1 && !nukes) declareWar(atk.id, def.id);
      else log(`🕊️ A crise entre ${A.name} e ${B.name} foi contida por pressão diplomática.`, 'diplo', [a,b], false);
    }
  }
  function proxyStep(){
    if (!G.wars.length) return;
    const mj = majors();
    for (const w of G.wars){
      if (rnd() > .25) continue;
      const M = pick(mj); const MA = G.actors[M]; if (!MA || MA.human>=0 || atWar(M, w.leadA) || atWar(M, w.leadD) || M===w.leadA || M===w.leadD) continue;
      const oa = opinion(M, w.leadA), od = opinion(M, w.leadD);
      let sup = null, foe = null;
      if (oa >= 20 && od <= oa-25) { sup = w.leadA; foe = w.leadD; } else if (od >= 20 && oa <= od-25) { sup = w.leadD; foe = w.leadA; }
      if (!sup || rnd() > .35) continue;
      const S = G.actors[sup]; if (!S) continue;
      const n = Math.max(2, Math.round(MA.pts0*.012)); { const safe = S.prov.filter(p => !PM[p].a.some(q => isHostile(sup, q))); const Pq = G.prov[safe.length ? (safe.includes(S.capP) ? S.capP : safe.sort((x,y) => G.prov[y].gdp-G.prov[x].gdp)[0]) : S.capP]; Pq.q.push({t:'inf', n, left:3}); Pq.q.push({t:'art', n:Math.ceil(n/3), left:3}); if (MA.tech>=4) Pq.q.push({t:'tnk', n:Math.ceil(n/4), left:3}); }
      const cash = MA.inc*.25; MA.treasury -= cash; S.treasury += cash; addOp(foe, M, -8); addOp(sup, M, 6);
      log(`🛰️ ${MA.name} envia armas e dinheiro a ${S.name} na guerra contra ${nm(foe)}; o carregamento chega em 3 meses (guerra por procuração).`, 'war', [M, sup, foe]);
    }
  }
  function worldStep(){ crisisStep(); proxyStep(); }
  function recordHist(){
    if (G.turn % 3) return;
    G.hist = G.hist || {t:[], s:{}};
    if (!G.track){ G.track = G.players.map(p => p.cid).concat(Object.values(G.actors).sort((x,y)=>actorGdp(y)-actorGdp(x)).slice(0,10).map(a=>a.id)).filter((x,i,arr)=>arr.indexOf(x)===i); }
    G.hist.t.push(+(G.year + G.month/12).toFixed(2));
    G.track.forEach(id => { const s = G.hist.s[id] = G.hist.s[id] || {gdp:[], pw:[], prov:[]}; const a = G.actors[id];
      s.gdp.push(a ? Math.round(actorGdp(a)) : 0); s.pw.push(a ? Math.round(power(a)) : 0); s.prov.push(a ? a.prov.length : 0); });
  }
  function recalcAll(){ const S = scan(); for (const id in G.actors) recalc(G.actors[id], S); return S; }
  const power = a => { if (!a.c) recalc(a); return a.c.power; };
  const actorGdp = a => a.c ? a.c.gdp : recalc(a).gdp;
  function worldTotals(){ let gdp=0, pop=0; for (const pid in G.prov){ if (G.out && G.out[G.prov[pid].c]) continue; gdp += G.prov[pid].gdp; pop += G.prov[pid].pop; } return {gdp, pop}; }

  /* ---------- controle e finais ---------- */
  function ctlProvs(a){
    const out = G.actors[a] ? G.actors[a].prov.slice() : [];
    for (const id in G.actors){ const x = G.actors[id]; if (x.vassalOf===a) x.prov.forEach(p => out.push(p)); }
    return out;
  }
  function ctlCountries(a){
    const w = {}; ctlProvs(a).forEach(p => { w[PM[p].c] = (w[PM[p].c]||0) + PM[p].w; });
    const s = new Set(); for (const c in w) if (w[c] >= .5) s.add(c); return s;
  }
  function endingProgress(a){
    const A = G.actors[a]; const e = endingDef(A.goal); if (!e) return null;
    const ctl = ctlCountries(a);
    const W = worldTotals();
    if (e.kind==='terr'){
      const list = e.t.split(' ').filter(okc);
      const need = Math.max(1, Math.ceil(list.length*e.need - 1e-9));
      const have = list.filter(x => ctl.has(x)).length;
      return {e, have, need, total:list.length, frac:have/need, done:have>=need, list, missing:list.filter(x => !ctl.has(x))};
    }
    if (e.kind==='cont'){
      const cont = CM[A.cap].cont; const all = playIds().filter(x => CM[x].cont===cont);
      const have = all.filter(x => ctl.has(x)).length; const need = Math.ceil(all.length*e.v);
      return {e, have, need, total:all.length, frac:have/need, done:have>=need, list:all, missing:all.filter(x=>!ctl.has(x))};
    }
    if (e.kind==='gdp' || e.kind==='pop' || e.kind==='bloc'){
      const provs = ctlProvs(a);
      if (e.kind==='bloc') alliesOf(a).forEach(x => ctlProvs(x).forEach(p => provs.push(p)));
      let s = 0; provs.forEach(p => { s += e.kind==='pop' ? G.prov[p].pop : G.prov[p].gdp; });
      const tot = e.kind==='pop' ? W.pop : W.gdp;
      return {e, have:s/tot, need:e.v, total:1, frac:(s/tot)/e.v, done:s/tot>=e.v, list:[], missing:[], pct:true};
    }
    if (e.kind==='world'){
      const need = Math.ceil(playIds().length*e.v);
      return {e, have:ctl.size, need, total:playIds().length, frac:ctl.size/need, done:ctl.size>=need, list:[], missing:[]};
    }
    return null;
  }
  function checkEndings(){
    if (G.over) return;
    for (const id in G.actors){
      const a = G.actors[id]; if (!a.goal || a.out) continue;
      const p = endingProgress(id);
      if (p && p.done){ G.over = {kind:'ending', actor:id, ending:p.e, human:a.human>=0, turn:G.turn}; log(`🏆 ${a.name} concluiu seu final: ${p.e.nome}!`, 'ending', [id]); return; }
    }
    if (G.players.length && G.players.every(p => G.humanOut[p.cid])){ G.over = {kind:'allout', turn:G.turn}; return; }
    if (G.year >= 2125){
      let best=null,bs=-1; for (const id in G.actors){ if (G.actors[id].out) continue; const s = actorGdp(G.actors[id]) + power(G.actors[id])*3; if (s>bs){bs=s;best=id;} }
      G.over = {kind:'time', actor:best, turn:G.turn};
    }
  }

  /* ---------- diplomacia ---------- */
  function diploEval(from, to, type){
    const A=G.actors[from], B=G.actors[to];
    const r = {ok:false, score:0, why:[]};
    if (!A||!B||from===to) return r;
    if (A.out || B.out){ r.why.push('Fora do cenário deste mapa.'); return r; }
    if (atWar(from,to)){ r.why.push('Estão em guerra.'); return r; }
    const op = opinion(to, from);
    let need, s = op + (GOVS[B.gov].dip-1)*20 + (A.bs?A.bs.dip*60:0) + (A.cargo==='interino' ? -8 : A.cargo==='forte' ? 6 : 0);
    if (type==='alliance'){
      need = 38 + B.traitor*4;
      if (hasTr('alliance',from,to)){ r.why.push('Já são aliados.'); return r; }
      const pf = power(A), pt = power(B);
      if (pf > pt*1.5) s += 6; if (pt > pf*3) s -= 10;
      if (alliesOf(to).some(x => atWar(x, from))) s -= 60;
      if (A.infamy > 45) s -= 15;
      if (CM[A.cap].cont!==CM[B.cap].cont) s -= 8;
    } else if (type==='nap'){
      if (hasTr('nap',from,to) || hasTr('alliance',from,to)){ r.why.push('Já existe tratado.'); return r; }
      need = -5 + B.traitor*4; if (B.ambition>.75) need += 10;
    } else if (type==='trade'){
      if (hasTr('trade',from,to)){ r.why.push('Já existe acordo.'); return r; }
      need = 5; if (G.tr.some(x=>x.t==='sanction'&&(x.a===to&&x.b===from))) s -= 30;
      if (G.tr.some(x=>x.t==='sanction'&&(x.a===from&&x.b===to))){ r.why.push('Você impôs sanções a eles.'); return r; }
    } else if (type==='intel'){
      if (hasTr('intel',from,to) || hasTr('alliance',from,to)){ r.why.push('Já compartilham inteligência.'); return r; }
      need = 22 + B.traitor*3; if (B.ambition>.8) need += 6;
    } else if (type==='vassal'){
      need = 55; s -= (power(A)>power(B)*2.5 ? -15 : 30);
      if (B.vassalOf){ r.why.push('Já é vassalo.'); return r; }
    } else return r;
    r.score = Math.round(s); r.need = Math.round(need); r.ok = s >= need;
    r.why.push(`Opinião deles de você: ${op}. Necessário: ${Math.round(need)}.`);
    return r;
  }
  function proposeTreaty(from, to, type){
    const e = diploEval(from, to, type);
    const A = G.actors[from], B = G.actors[to];
    if (B.human >= 0){
      if (type==='vassal') return {ok:false, msg:'Jogadores não aceitam vassalagem por proposta.'};
      if (G.offers.some(o=>o.from===from&&o.to===to&&o.type===type)) return {ok:false,msg:'Proposta já enviada.'};
      G.offers.push({type, from, to, exp:G.turn+4}); return {ok:true, msg:`Proposta enviada a ${B.name} (jogador humano).`};
    }
    if (!e.ok){ addOp(to, from, -1); return {ok:false, msg:`${B.name} recusou. ${e.why.join(' ')}`}; }
    if (type==='vassal'){ makeVassal(to, from); log(`${B.name} aceitou tornar-se vassalo de ${A.name}.`, 'diplo', [from,to]); return {ok:true, msg:`${B.name} aceitou a vassalagem.`}; }
    addTreaty(type, from, to); addOp(to, from, 4); addOp(from, to, 4);
    return {ok:true, msg:`${B.name} aceitou o tratado!`};
  }
  function breakTreaty(from, to, type, silent){
    const i = G.tr.findIndex(x => x.t===type && ((x.a===from&&x.b===to)||(x.a===to&&x.b===from)));
    if (i<0) return false;
    G.tr.splice(i,1);
    const A = G.actors[from];
    if (type==='alliance'){ A.infamy += 8; A.traitor += .5; addOp(to,from,-45); for (const id in G.actors) if (id!==from&&id!==to) addOp(id,from,-5); }
    else if (type==='nap'){ A.infamy += 5; A.traitor += .3; addOp(to,from,-30); for (const id in G.actors) if (id!==from&&id!==to) addOp(id,from,-3); }
    else if (type==='trade'){ A.infamy += 1; addOp(to,from,-15); }
    else if (type==='intel'){ addOp(to,from,-12); }
    if (!silent) log(`💔 ${A.name} rompeu ${type==='alliance'?'a aliança':type==='nap'?'o pacto de não-agressão':type==='intel'?'o pacto de inteligência':'o acordo comercial'} com ${nm(to)}.`, 'betray', [from,to]);
    return true;
  }
  function sanction(from, to){
    if (G.tr.some(x=>x.t==='sanction'&&x.a===from&&x.b===to)) return false;
    G.tr.push({t:'sanction', a:from, b:to, turn:G.turn, exp:null}); addOp(to, from, -22);
    log(`${nm(from)} impôs sanções econômicas a ${nm(to)}.`, 'diplo', [from,to]); return true;
  }
  function liftSanction(from,to){ const i = G.tr.findIndex(x=>x.t==='sanction'&&x.a===from&&x.b===to); if (i<0) return false; G.tr.splice(i,1); addOp(to,from,6); return true; }
  function sendAid(from,to,mult){
    const A=G.actors[from]; const cost = Math.max(.05, A.inc*(mult||1));
    if (A.treasury < cost) return {ok:false, msg:'Tesouro insuficiente.'};
    A.treasury -= cost; G.actors[to].treasury += cost; addOp(to,from,25);
    return {ok:true, msg:`Ajuda de ${fmt(cost)} enviada a ${nm(to)}.`};
  }
  function makeVassal(vas, over){
    G.actors[vas].vassalOf = over;
    for (const id in G.actors) if (G.actors[id].vassalOf===vas) G.actors[id].vassalOf = over;
    G.tr = G.tr.filter(x => !((x.a===vas||x.b===vas) && x.t!=='sanction' && x.a!==over && x.b!==over));
    ADJ = null;
  }

  /* ---------- movimentos e combate: ver military.js (MIL) ---------- */
  const isFriendly = (a, o) => o===a || hasTr('alliance',a,o) || (G.actors[o] && G.actors[o].vassalOf===a) || (G.actors[a] && G.actors[a].vassalOf===o);
  function isHostile(aid, loc){ const L = LOC(loc); if (!L) return false; return (!isZone(loc) && atWar(aid, L.o)) || L.g.some(g => atWar(aid, g.o)); }
  const canEnter = (aid, loc) => isZone(loc) ? true : isFriendly(aid, G.prov[loc].o);
  const planMove = (...x) => MIL.planMove(...x), moveTargets = (...x) => MIL.moveTargets(...x), moveUnits = (...x) => MIL.moveUnits(...x);
  function transferProv(pid, newO, quiet){
    const P = G.prov[pid], old = P.o; if (old===newO) return;
    const capturer = newO;
    { const core = P.c;   // libertação: o aliado dono original recebe a província de volta
      if (!quiet && core!==newO && core!==old && G.actors[core] && !G.actors[core].out && hasTr('alliance', newO, core) && G.actors[core].vassalOf!==newO){
        newO = core; log(`🎗️ ${nm(capturer)} libertou ${PM[pid].n} e a devolveu a ${nm(core)}.`, 'war', [capturer, core], false); } }
    const O = G.actors[old], N = G.actors[newO];
    P.prev = old; P.protUntil = G.turn + 2;
    P.o = newO; P.since = G.turn; P.cq = null; P.q = [];
    const scorched = O && DOCTRINES[O.doc] && DOCTRINES[O.doc].scorched;
    P.b = P.b.filter(() => rnd() > (scorched ? .6 : .2));
    if (scorched) P.gdp *= .7;
    // atWar: unidades raras podem aparecer ao capturar
    if (N && rnd() < .07){ const rares = UNIT_ORDER.filter(t => UNITS[t].rare && (!UNITS[t].only || UNITS[t].only.includes(N.cap)) && UNITS[t].dom==='L');
      if (rares.length){ const t = pick(rares); N.unl[t] = 1; gAdd(pid, newO, t, Math.max(1, Math.round(2/UNITS[t].pts*2)), G.turn);
        if (N.human>=0) log(`🎁 Unidade rara encontrada em ${PM[pid].n}: ${UNITS[t].n}! Agora você pode recrutá-la.`, 'build', [newO]); } }
    if (O) O.prov = O.prov.filter(x => x!==pid);
    if (N){ N.prov.push(pid); N.sinceT[pid] = G.turn; }
    G.wars.forEach(w => {
      const nAtt = w.att.includes(capturer), nDef = w.def.includes(capturer), oAtt = w.att.includes(old), oDef = w.def.includes(old);
      if (!((nAtt&&oDef)||(nDef&&oAtt))) return;
      if (nAtt && oDef) w.cA = (w.cA||0) + 1; else w.cD = (w.cD||0) + 1;
      w.n0 = w.n0 || {};
      if (!w.n0[old]) w.n0[old] = (O ? O.prov.length : 0) + 1;
      let d = 100*((PM[pid].f&1)?1.8:1)/(w.n0[old]*.7);
      if (!(old===w.leadA||old===w.leadD)) d *= .4;
      w.score = clamp(w.score + (nAtt ? d : -d), -100, 100);
    });
    if (O){
      if (O.capP===pid && O.prov.length){ { const cores = O.prov.filter(p => PM[p].c===O.id), pool = cores.length ? cores : O.prov; O.capP = pool.slice().sort((x,y) => pdist(x,pid)-pdist(y,pid))[0]; } O.stab -= 12; O.treasury *= .85; log(`🏴 A capital de ${O.name} caiu! A nova sede do governo é ${PM[O.capP].n}.`, 'war', [old,newO]); }
      if (!O.prov.length) removeActor(old, newO);
    }
    ADJ = null;
  }

  /* ---------- guerra ---------- */
  function casusBelli(a,t){
    const A=G.actors[a], T=G.actors[t];
    if ((G.sec && G.sec[t]===a) || T.prov.some(pid => PM[pid].c===a && !G.actors[a].prov.includes(pid))) return 'Reunificação';
    if (T.infamy >= 35) return 'Agressor reconhecido (infâmia alta)';
    if (opinion(a,t) <= -60) return 'Rivalidade declarada';
    if (A.goal){ const p = endingProgress(a); if (p && p.missing && p.missing.some(c => T.prov.some(pid => PM[pid].c===c))) return 'Reivindicação histórica'; }
    if (G.wars.some(w => (w.att.includes(t)&&alliesOf(a).some(x=>w.def.includes(x))))) return 'Defesa de aliado';
    return null;
  }
  function canDeclare(a,t){
    const A=G.actors[a], T=G.actors[t];
    if (!A||!T||a===t) return 'Alvo inválido.';
    if (A.out || T.out) return 'Fora do cenário deste mapa.';
    if (atWar(a,t)) return 'Já estão em guerra.';
    if (A.vassalOf===t || T.vassalOf===a) return 'Relação de vassalagem.';
    if (A.vassalOf) return 'Vassalos não declaram guerra sozinhos.';
    if (!reach(a,t)) return 'Sem fronteira terrestre ou marítima com o alvo.';
    if (A.cd.war>0) return 'Aguarde '+A.cd.war+' mês(es) após a última guerra.';
    return null;
  }
  function declareWar(a,t){
    const err = canDeclare(a,t); if (err) return {ok:false, msg:err};
    const A=G.actors[a], T=G.actors[t];
    const cb = casusBelli(a,t); let msg = '';
    if (A.cargo === 'interino' && A.human >= 0){ A.stab -= 4; msg += '🏛️ Governo interino: a declaração de guerra abala a estabilidade (−4). '; }
    if (hasTr('alliance',a,t)){ breakTreaty(a,t,'alliance',true); A.infamy += 20; A.traitor += 1.5; addOp(t,a,-60); for (const id in G.actors) if (id!==a&&id!==t) addOp(id,a,-14); msg='🗡️ TRAIÇÃO! '; log(`🗡️ TRAIÇÃO: ${A.name} atacou seu próprio aliado ${T.name}!`, 'betray', [a,t]); }
    else if (hasTr('nap',a,t)){ breakTreaty(a,t,'nap',true); A.infamy += 12; A.traitor += 1; addOp(t,a,-45); for (const id in G.actors) if (id!==a&&id!==t) addOp(id,a,-9); msg='🗡️ Pacto quebrado! '; log(`🗡️ ${A.name} quebrou o pacto de não-agressão e atacou ${T.name}!`, 'betray', [a,t]); }
    else if (hasTr('trade',a,t)) breakTreaty(a,t,'trade',true);
    A.infamy += cb==='Reunificação' ? 1 : cb ? 3 : 8;
    if (!cb && GOVS[A.gov].lib>=.7) A.stab -= 3;
    { const adjA = getAdj()[a];
      liveActors().forEach(x => { const id = x.id; if (id===a || id===t) return;
        const opT = opinion(id, t);
        if (alliesOf(t).includes(id)) addOp(id, a, -20); else if (opT > 30) addOp(id, a, -12);
        if (!cb){ addOp(id, a, -3); if (adjA && adjA.land.has(id)) addOp(id, a, -4); }
        if (x.human<0 && opT > 55 && !hasTr('alliance',id,a) && !atWar(id,a) && rnd() < (cb?.1:.3)) sanction(id, a); }); }
    const w = {id:G.wid++, att:[a], def:[t], leadA:a, leadD:t, score:0, start:G.turn, cb:!!cb, n:0};
    for (const id in G.actors){ const x=G.actors[id]; if (x.vassalOf===a && !atWar(id,t)) w.att.push(id); if (x.vassalOf===t) w.def.push(id); }
    G.wars.push(w);
    log(`⚔️ ${A.name} declarou guerra a ${T.name}!${cb?' ('+cb+')':''}`, 'war', [a,t]);
    alliesOf(t).forEach(x => callAlly(x, w, 'def', t));
    if (cb || A.ambition>.5) alliesOf(a).forEach(x => { if (x!==t) callAlly(x, w, 'att', a); });
    ADJ = null;
    return {ok:true, msg: msg+`Guerra declarada a ${T.name}.`, war:w};
  }
  function callAlly(x, w, side, from){
    const X = G.actors[x]; if (!X || w.att.includes(x) || w.def.includes(x)) return;
    const opp = side==='def' ? w.att : w.def;
    if (opp.some(o => hasTr('alliance',x,o))) return;
    if (X.vassalOf) return;
    if (X.human >= 0){ X.calls.push({war:w.id, side, from, turn:G.turn}); return; }
    let p = side==='def' ? .85 : .55;
    if (opinion(x,from) < 25) p -= .3;
    if (side==='att' && opinion(x,from) < 35) p = 0;
    if (power(X) < power(G.actors[opp[0]])*.15) p -= .35;
    if (X.cd.war>0) p -= .1;
    if (rnd() < p) joinWar(x, w, side);
    else if (side==='def'){ breakTreaty(x, from, 'alliance', true); X.infamy += 4; X.traitor += 1; addOp(from,x,-50); log(`🕳️ ${X.name} abandonou ${nm(from)} em plena guerra, rompendo a aliança.`, 'betray', [x,from]); }
  }
  function joinWar(x, w, side){
    const S = side==='def' ? w.def : w.att; if (S.includes(x)) return;
    S.push(x);
    for (const id in G.actors) if (G.actors[id].vassalOf===x){ const O = side==='def'?w.att:w.def; if (!O.includes(id)&&!S.includes(id)) S.push(id); }
    log(`🤝 ${nm(x)} entrou na guerra ao lado de ${nm(side==='def'?w.leadD:w.leadA)}.`, 'war', [x]);
  }
  function answerCall(aid, idx, join){
    const A = G.actors[aid]; const c = A.calls[idx]; if (!c) return;
    A.calls.splice(idx,1);
    const w = G.wars.find(x => x.id===c.war); if (!w) return;
    if (join) joinWar(aid, w, c.side);
    else { addOp(c.from, aid, -25); if (c.side==='def'){ breakTreaty(aid, c.from, 'alliance', true); A.infamy+=4; A.traitor+=1; log(`🕳️ ${A.name} abandonou ${nm(c.from)} em plena guerra.`, 'betray', [aid,c.from]); } }
  }
  function stepWar(w){
    w.att = w.att.filter(x => G.actors[x]); w.def = w.def.filter(x => G.actors[x]);
    if (!w.att.length || !w.def.length){ G.wars = G.wars.filter(x => x!==w); return; }
    if (!G.actors[w.leadA]) w.leadA = w.att[0]; if (!G.actors[w.leadD]) w.leadD = w.def[0];
    w.att = [w.leadA].concat(w.att.filter(x=>x!==w.leadA)); w.def = [w.leadD].concat(w.def.filter(x=>x!==w.leadD));
    w.n++;
    const sc = w.score;
    w.att.forEach(id => { const x=G.actors[id]; x.wear += (.9*GOVS[x.gov].cw)*(sc<0?1.5:1); });
    w.def.forEach(id => { const x=G.actors[id]; x.wear += (.9*GOVS[x.gov].cw)*(sc>0?1.5:1); });
    if (w.score >= 100) resolveWar(w, 'att'); else if (w.score <= -100) resolveWar(w, 'def');
  }
  function resolveWar(w, winner){
    const lead = winner==='att' ? w.leadA : w.leadD, loseLead = winner==='att' ? w.leadD : w.leadA;
    const L = G.actors[lead], V = G.actors[loseLead];
    if (!L || !V){ G.wars = G.wars.filter(x => x!==w); return; }
    if (L.human >= 0 && winner==='att'){
      if (!G.events[lead]) G.events[lead] = [];
      if (!G.events[lead].some(e => e.type==='terms' && e.war===w.id)) G.events[lead].push({type:'terms', war:w.id, target:loseLead, id:'terms'});
      w.pending = true; return;
    }
    if (winner==='att'){
      let term = 'annex';
      if (rnd() < .3 - L.ambition*.2) term = 'vassal'; else if (rnd() < .15) term = 'reparations';
      applyTerms(w, term);
    } else {
      const gain = Math.max(0, V.inc*10);
      V.treasury -= gain*.5; L.treasury += gain*.5; V.stab -= 8; addOp(loseLead,lead,-15); addOp(lead,loseLead,-10);
      log(w.cA>0 ? `🛡️ ${L.name} venceu a guerra contra ${V.name} mesmo perdendo ${w.cA} província(s), e impôs reparações (${fmt(gain*.5)}).` : `🛡️ ${L.name} repeliu a invasão de ${V.name} e impôs reparações (${fmt(gain*.5)}).`, 'peace', [lead,loseLead]);
      endWar(w);
    }
  }
  function applyTerms(w, term){
    const lead = w.leadA, tid = w.leadD;
    const L = G.actors[lead], T = G.actors[tid];
    if (!L || !T){ G.wars = G.wars.filter(x => x!==w); return {ok:false}; }
    if (term==='annex') annex(lead, tid);
    else if (term==='vassal'){ makeVassal(tid, lead); log(`👑 ${T.name} foi reduzida a vassala de ${L.name}.`, 'war', [lead,tid]); L.infamy += 2; }
    else { const gain = T.inc*18; T.treasury -= gain*.6; L.treasury += gain*.6; T.stab -= 10; log(`💰 ${T.name} pagou reparações a ${L.name}.`, 'war', [lead,tid]); }
    if (G.actors[tid]) addOp(tid, lead, -40);
    w.pending = false; endWar(w);
    return {ok:true};
  }
  function returnAllyProvinces(){
    for (const pid in G.prov){ const P = G.prov[pid]; const core = G.actors[P.c];
      if (!core || core.out || P.o===P.c || !G.actors[P.o] || G.actors[P.o].out) continue;
      if (hasTr('alliance', P.o, P.c) && core.vassalOf !== P.o && !atWar(P.o, P.c)){ const was = nm(P.o); transferProv(pid, P.c, true); log(`🎗️ ${was} devolveu ${PM[pid].n} ao aliado ${core.name}.`, 'diplo', [P.c], true); } }
  }
  function endWar(w){
    G.wars = G.wars.filter(x => x!==w);
    { const A = nm(w.leadA), B = nm(w.leadD), ca = w.cA||0, cd = w.cD||0;
      log(`📋 Balanço da guerra ${A} × ${B} (${w.n} meses): atacantes tomaram ${ca} província(s), defensores ${cd}.`, 'peace', [w.leadA, w.leadD], !(ca+cd)); }
    w.att.concat(w.def).forEach(id => { const x=G.actors[id]; if (x){ x.cd.war = 6; x.wear = Math.max(0, x.wear*.4); } });
    expelUnits(); returnAllyProvinces(); ADJ = null;
  }
  function expelUnits(){
    for (const pid in G.prov){ const P = G.prov[pid];
      P.g.forEach(g => { if (isFriendly(g.o, P.o) || atWar(g.o, P.o)) return; const A = G.actors[g.o]; if (!A) return;
        if (UNITS[g.t].dom==='L') g.ret = 1;                       // tropas de terra recuam em marcha, uma província por mês
        }); }
    // aviões e navios voltam direto para casa
    for (const pid in G.prov){ const P = G.prov[pid];
      P.g.slice().forEach(g => { if (g.ret || isFriendly(g.o, P.o) || atWar(g.o, P.o)) return; const A = G.actors[g.o]; if (!A) return; P.g = P.g.filter(x => x!==g);
        if (UNITS[g.t].dom==='S'){ const port = A.prov.find(p => isCoast(p)); if (port) gAdd(port, g.o, g.t, g.n, G.turn); }
        else gAdd(A.capP, g.o, g.t, g.n, G.turn); }); }
  }
  function annex(lead, tid){
    const L=G.actors[lead], T=G.actors[tid];
    log(`🏴 ${T.name} foi anexada por ${L.name}.`, 'war', [lead,tid]);
    for (const id in G.actors) if (G.actors[id].vassalOf===tid) G.actors[id].vassalOf = lead;
    T.prov.slice().forEach(pid => { const P = G.prov[pid]; P.o = lead; P.since = G.turn; P.cq = null; P.q = []; L.prov.push(pid); L.sinceT[pid] = G.turn; });
    T.prov = [];
    for (const lid of allLocs()){ const P = LOC(lid); P.g.forEach(g => { if (g.o===tid){ const nn = g.n*.4; g.n = Math.floor(nn) + (rnd()<nn-Math.floor(nn)?1:0); g.o = lead; } }); P.g = P.g.filter(g=>g.n>0); }
    for (const r in T.res) L.res[r] = (L.res[r]||0) + T.res[r]*.6;
    for (const m in T.mis) L.mis[m] = (L.mis[m]||0) + Math.floor(T.mis[m]*.5);
    L.treasury += Math.max(0,T.treasury)*.5; L.infamy += 4; L.stab -= 2;
    removeActor(tid, lead);
  }
  function removeActor(id, by){
    const T = G.actors[id]; if (!T) return;
    if (T.human >= 0){ const p = G.players[T.human]; if (p) G.humanOut[p.cid] = true; log(`💀 O jogador ${p?p.name:''} (${T.name}) foi eliminado!`, 'war', [id]); }
    G.wars.forEach(w => { w.att = w.att.filter(x=>x!==id); w.def = w.def.filter(x=>x!==id); });
    G.tr = G.tr.filter(x => x.a!==id && x.b!==id);
    G.offers = G.offers.filter(o => o.from!==id && o.to!==id);
    for (const lid of allLocs()){ const L = LOC(lid); L.g = L.g.filter(g => g.o!==id); }
    G.deals = (G.deals||[]).filter(d => d.s!==id && d.b!==id);
    (G.cartels||[]).forEach(c => { c.m = c.m.filter(x => x!==id); }); G.emb = (G.emb||[]).filter(x => x.by!==id && x.to!==id);
    delete G.actors[id]; delete G.events[id];
    for (const k in G.op) if (k.startsWith(id+'>') || k.endsWith('>'+id)) delete G.op[k];
    G.wars = G.wars.filter(w => w.att.length && w.def.length);
    ADJ = null;
  }
  const polN = (a, pid) => G.prov[pid] ? G.prov[pid].g.filter(g => g.o===a.id && g.t==='pol').reduce((s,g)=>s+g.n,0) : 0;
  function polCover(a){ const nc = a.prov.filter(p => PM[p].c!==a.id); if (!nc.length) return 0; return nc.reduce((s,p) => s + Math.min(1, polN(a,p)/2), 0)/nc.length; }
  function secede(from, cid){
    const F = G.actors[from]; if (!F) return null;
    const mine = F.prov.filter(p => PM[p].c===cid);
    if (!mine.length || mine.length >= F.prov.length) return null;
    F.prov = F.prov.filter(p => PM[p].c!==cid);
    if (!F.prov.includes(F.capP)) F.capP = F.prov[0];
    G.sec = G.sec || {}; G.sec[cid] = from;
    const n = makeActor(cid); POL.initActor(n); ECO.initActor(n); n.prov = mine.slice(); n.capP = mine[0]; n.pp0 = F.pp0; n.inc0 = F.inc0;
    mine.forEach(p => { G.prov[p].o = cid; G.prov[p].since = G.turn; G.prov[p].g.forEach(g => { if (g.o===from) g.o = cid; }); });
    n.stab = 45; n.treasury = 5; n.tech = Math.max(1, F.tech-.5); n.pts0 = Math.max(3, F.pts0*.1);
    G.actors[cid] = n;
    if (!mine.some(p => G.prov[p].g.some(g=>g.o===cid))) gAdd(mine[0], cid, 'inf', Math.max(2, Math.round(F.pts0*.08)), -1);
    recalc(n); recalc(F); ADJ = null;
    log(`🏳️ ${CM[cid].name} declarou independência de ${F.name}!`, 'politics', [from,cid]);
    return n;
  }
  function nonCore(a){ const m = {}; a.prov.forEach(p => { if (PM[p].c!==a.id) m[PM[p].c] = (m[PM[p].c]||0) + 1; }); return Object.keys(m); }

  /* ---------- paz ---------- */
  function peaceEval(aiId, otherId, w){
    const ai = G.actors[aiId]; const aiAtt = w.att.includes(aiId);
    const sc = aiAtt ? w.score : -w.score;
    const lead = aiAtt ? w.leadA : w.leadD;
    if (lead!==aiId) return {ok:false, why:'Só o líder do lado decide.'};
    if (sc <= -20) return {ok:true, why:'Está perdendo e aceita.'};
    if (ai.wear > 55) return {ok:true, why:'Cansaço de guerra.'};
    if (w.n > 24 && Math.abs(w.score) < 25 && rnd() < .12) return {ok:true, why:'Guerra estagnada.'};
    if (sc < 15 && ai.wear > 30 && rnd()<.35) return {ok:true, why:'Quer negociar.'};
    if (ai.wear > 25 && sc < 40 && GOVS[ai.gov].lib>.6 && rnd()<.3) return {ok:true, why:'Pressão popular por paz.'};
    return {ok:false, why:'Acredita que pode vencer — recusa.'};
  }
  function manualPeace(aid, wid){
    const w = G.wars.find(x => x.id===wid); if (!w) return {ok:false,msg:'Guerra não encontrada.'};
    const a = G.actors[aid]; const lead = w.att.includes(aid) ? w.leadD : w.leadA;
    if (w.leadA!==aid && w.leadD!==aid) return {ok:false, msg:'Apenas o líder do lado pode pedir paz.'};
    const O = G.actors[lead];
    if (O.human>=0){ G.offers.push({type:'peace', from:aid, to:lead, war:w.id, exp:G.turn+3}); return {ok:true,msg:'Proposta enviada ao jogador.'}; }
    const e = peaceEval(lead, aid, w);
    if (e.ok){ log(`🕊️ Paz entre ${a.name} e ${O.name}.`, 'peace', [aid,lead]); endWar(w); return {ok:true,msg:'Paz aceita.'}; }
    return {ok:false, msg:`${O.name} recusou: ${e.why}`};
  }

  /* ---------- espionagem ---------- */
  const SPY = {
    propaganda:{nome:'Campanha de propaganda', ico:'📢', desc:'Melhora a opinião do alvo sobre você (+15).', cost:.8, risk:.05},
    espionar:   {nome:'Espionar', ico:'🕵️', desc:'Revela relatório do alvo e rouba pesquisas.', cost:.6, risk:.15},
    sabotar:    {nome:'Sabotar economia', ico:'💣', desc:'Destrói 3% do PIB do alvo e parte do tesouro.', cost:1.2, risk:.38},
    protestos:  {nome:'Incitar protestos', ico:'📣', desc:'−10 de estabilidade no alvo.', cost:1.0, risk:.3},
    golpe:      {nome:'Financiar golpe de Estado', ico:'🎭', desc:'Chance de derrubar o governo do alvo.', cost:3, risk:.5},
    rebeldes:   {nome:'Financiar separatistas', ico:'🔥', desc:'Alvo instável com anexações pode perdê-las.', cost:2.2, risk:.45}
  };
  function spyOp(from, to, op){
    const A=G.actors[from], T=G.actors[to], S=SPY[op];
    if (!A||!T||!S) return {ok:false,msg:'Inválido'};
    if (A.cd.spy>0) return {ok:false,msg:`Agências em reorganização: ${A.cd.spy} mês(es).`};
    const cost = Math.max(.08, A.inc*S.cost*.35);
    if (A.treasury < cost) return {ok:false,msg:`Custa ${fmt(cost)}; tesouro insuficiente.`};
    A.treasury -= cost; A.cd.spy = Math.max(1, 3 - Math.floor(A.bs?A.bs.spy:0));
    const skill = .55 + (A.bs?A.bs.spy*.04:0) + (A.leaders.exterior.traits.includes('diplomata')?.05:0) + (A.tech-T.tech)*.03 + (T.leaders.defesa.traits.includes('paranoico')?-.07:0) - (T.prgDone && T.prgDone.surv ? .1 : 0) + (GOVS[T.gov].lib<.3?-.06:.04) - (T.bs?T.bs.spy*.04:0) - (T.c&&T.c.m?T.c.m.spydef:0) + (DOCTRINES[A.doc].spy?.05:0);
    const ok = rnd() < clamp(skill, .15, .9);
    const caught = rnd() < clamp(S.risk + (T.prgDone && T.prgDone.surv ? .15 : 0) + (ok?0:.35) + (GOVS[T.gov].lib<.3?.1:0) - (A.bs?A.bs.spy*.03:0), .02, .9);
    let msg = '';
    if (ok){
      switch(op){
        case 'propaganda': addOp(to,from,15); msg=`Propaganda eficaz: opinião de ${T.name} melhorou.`; break;
        case 'espionar': { A.intelUntil = A.intelUntil || {}; A.intelUntil[to] = G.turn + 12; { A.rp = (A.rp||0) + rpGain(T)*2.5; const cand = TECHS.filter(x => T.techs && T.techs[x.id] && !techErr(A, x)); if (cand.length && rnd() < .3){ const st = pick(cand); A.techs[st.id] = 1; if (A.rtarget === st.id) A.rtarget = null; } } const g = Math.max(0, T.tech-A.tech); A.tech += g>0?.06:0; msg=`(Informações exatas sobre ${T.name} por 12 meses.) Relatório: ${T.name} tem ${Math.round(T.army)}k soldados, tecnologia ${T.tech.toFixed(1)}, tesouro ${fmt(T.treasury)}, estabilidade ${Math.round(T.stab)}.`; break; }
        case 'sabotar': T.prov.forEach(p => G.prov[p].gdp *= .97); T.treasury -= Math.max(0,T.treasury)*.08; msg=`Sabotagem bem-sucedida em ${T.name}: −3% do PIB.`; break;
        case 'protestos': T.stab -= 10; msg=`Protestos eclodem em ${T.name} (−10 estabilidade).`; break;
        case 'golpe': { const p = clamp(.08 + (55-T.stab)/120 + (GOVS[T.gov].lib<.3?.08:0) - (T.leaders.defesa.loyal-50)/400, .03, .6); if (rnd()<p){ coup(to, from); msg=`💥 O golpe derrubou o governo de ${T.name}!`; } else msg=`O golpe contra ${T.name} fracassou.`; break; }
        case 'rebeldes': { const rec = nonCore(T); if (T.stab < 45 && rec.length && rnd()<.45){ secede(to, rec[rec.length-1]); msg=`Separatistas libertaram um território de ${T.name}!`; } else { T.stab -= 4; msg=`Os separatistas abalaram ${T.name} (−4 estabilidade).`; } break; }
      }
    } else msg = `A operação contra ${T.name} falhou.`;
    if (caught){ addOp(to,from,-35); A.infamy += 3; msg += ' ⚠️ Descobertos!'; log(`🕵️ ${T.name} descobriu uma operação secreta de ${A.name}!`, 'spy', [from,to]); }
    else if (ok && op!=='propaganda') log(`Rumores: algo estranho acontece em ${T.name}...`, 'spy', [to], true);
    return {ok, caught, msg};
  }

  /* ---------- política interna ---------- */
  const lawChance = (a, law, enact) => POL.lawChance(a, law, enact);
  function setLaw(aid, law, enact, force){
    const a = G.actors[aid]; const L = LAWS[law];
    if (!L) return {ok:false,msg:'Lei inválida'};
    if (!force && a.cd.law>0) return {ok:false, msg:`O Congresso está em recesso (${a.cd.law} mês(es)).`};
    if (enact && a.laws[law]) return {ok:false,msg:'Lei já em vigor.'};
    if (!enact && !a.laws[law]) return {ok:false,msg:'Lei não está em vigor.'};
    if (!force){
      const c = lawChance(a, law, enact); a.cd.law = 3;
      if (rnd() < c.block){ a.leaders.jud.pop += 3; POL.logVote(a, law, enact, 'bloqueada'); return {ok:false, msg:`⚖️ ${leaderName(a,'jud')} declarou a medida inconstitucional.`}; }
      if (rnd() > c.pass){ a.appr -= 2; POL.logVote(a, law, enact, 'rejeitada'); return {ok:false, msg:`🏛️ O legislativo rejeitou a proposta (${Math.round(c.pass*100)}% de chance).`}; }
    }
    if (!force) POL.logVote(a, law, enact, 'aprovada');
    if (enact){ if (L.excl && a.laws[L.excl]) delete a.laws[L.excl]; a.laws[law] = 1; a.stab += (L.fx.est||0)*.3; } else delete a.laws[law];
    recalc(a);
    return {ok:true, msg: enact ? `Lei aprovada: ${L.nome}.` : `Lei revogada: ${L.nome}.`};
  }
  function changeGov(aid, ngov, mode){
    const a = G.actors[aid]; if (a.gov===ngov) return {ok:false, msg:'Já é este governo.'};
    if (a.cd.reform>0 && mode!=='revolucao') return {ok:false, msg:`Reformas constitucionais em ${a.cd.reform} mês(es).`};
    const og = GOVS[a.gov], ng = GOVS[ngov];
    const cost = mode==='revolucao' ? 0 : a.inc*2.5;
    if (a.treasury < cost) return {ok:false, msg:`Custa ${fmt(cost)}.`};
    if (mode!=='revolucao'){
      if (ng.lib < og.lib-.3 && og.lib>=.6 && rnd() < clamp(.55 - (a.leaders.leg.loyal-50)/200,.2,.85)){ a.stab -= 5; a.cd.reform = 3; return {ok:false, msg:'🏛️ O parlamento e a corte bloquearam a mudança de regime. Protestos eclodem (−5).'}; }
    }
    a.treasury -= cost;
    a.stab -= mode==='revolucao' ? 6 : 8 + Math.abs(og.lib-ng.lib)*18;
    a.gov = ngov; a.cd.reform = 12;
    ['exec','leg','jud'].forEach(r => { a.leaders[r] = genLeader(a, r); if (ng.lib<.3 && r!=='exec') a.leaders[r].loyal = ri(60,95); });
    a.nextElec = G.turn + ri(12,48);
    a.tm.push({k:'eco', v:-.015, left:10, why:'Transição de regime'});
    if (ng.lib>=.7){ delete a.laws.lei_marcial; delete a.laws.censura; }
    recalc(a);
    POL.initParl(a);
    log(`🏛️ ${a.name} agora é uma ${ng.nome}${mode==='revolucao'?' após uma revolução':''}.`, 'politics', [aid]);
    return {ok:true, msg:`Novo regime: ${ng.nome}.`};
  }
  function coup(aid, by){
    const a = G.actors[aid]; const old = leaderName(a,'exec');
    a.leaders.exec = genLeader(a,'exec'); a.leaders.exec.traits[0] = pick(['militarista','autoritario','belicista','carismatico']);
    a.stab = Math.max(15, a.stab-18);
    const ng = rnd()<.55 ? 'junta' : (rnd()<.5 ? 'oligarquia' : a.gov);
    if (ng!==a.gov){ a.gov = ng; a.leaders.leg.loyal = ri(55,90); a.leaders.jud.loyal = ri(50,90); a.cd.reform = 12; }
    scaleArmy(a, .9); a.nextElec = G.turn + ri(24,48);
    log(`💥 GOLPE DE ESTADO em ${a.name}! ${old} foi deposto; nova liderança: ${leaderName(a,'exec')}${ng==='junta'?' (junta militar)':''}.`, 'politics', [aid].concat(by?[by]:[]));
  }
  const coupRisk = a => { const base = {junta:.9, tribal:1.0, mon_abs:.3, fascismo:.4, comunismo:.25, teocracia:.2}[a.gov] || .12; return Math.max(0, base*(45-a.stab)/10*(1.6 - a.leaders.defesa.loyal/80)*(1.35 - (a.cons===undefined?40:a.cons)/100*.7)*riskMult(a)); };

  /* ---------- construção e treinamento ---------- */
  const ppNow = a => (a.c ? a.c.pp : Math.max(.002,a.pp0));
  function buildCost(a, pid, t){
    const P = G.prov[pid], d = BUILDINGS[t];
    const pm = Math.max(.012, P.gdp/12*Math.max(.15, a.tax));
    return d.cost*pm*(1+.08*P.b.length)*FISC.costF(a);
  }
  function canBuild(aid, pid, t){
    const a = G.actors[aid], P = G.prov[pid], d = BUILDINGS[t];
    if (!P || P.o!==aid) return 'A província não é sua.';
    if (!d) return 'Construção inválida.';
    if (P.cq) return 'Já há uma obra em andamento aqui.';
    if (P.b.length >= slotsOf(pid)) return 'Sem espaço: todos os terrenos estão ocupados.';
    if (P.b.includes(t)) return 'Já existe aqui.';
    if (!resOk(d, P)) return d.res==='mineral' ? 'Exige jazida mineral.' : `Exige ${RES_NAMES[d.res]}.`;
    if (d.res && P.rem!==undefined && P.rem <= 0.01) return 'A jazida está esgotada.';
    if (d.coast && !isCoast(pid)) return 'Só em província costeira.';
    if (BMAT[t] && !ECO.has(a, BMAT[t])) return 'Faltam materiais: '+ECO.missing(a, BMAT[t]);
    if (d.lim){ let c = 0; a.prov.forEach(p => { if (G.prov[p].b.includes(t)) c++; if (G.prov[p].cq && G.prov[p].cq.t===t) c++; }); if (c >= d.lim) return `Limite de ${d.lim} por nação.`; }
    if (d.needInd && !P.b.some(x => ['usina','refinaria','fabrica'].includes(x) || (BUILDINGS[x] && BUILDINGS[x].cat==='ind'))) return 'Exige uma fábrica, usina ou refinaria nesta província.';
    if (t==='silo' && !techOK(a,5,'mil')) return techMsg(5,'mil');
    if (d.techreq && !techOK(a, d.techreq, catTrk(d.cat))) return techMsg(d.techreq, catTrk(d.cat));
    return null;
  }
  function buildBuilding(aid, pid, t){
    const err = canBuild(aid, pid, t); if (err) return {ok:false, msg:err};
    const a = G.actors[aid], P = G.prov[pid], cost = buildCost(a,pid,t);
    if (a.treasury < cost) return {ok:false, msg:`Custa ${fmt(cost)}.`};
    a.treasury -= cost; if (BMAT[t]) ECO.consume(a, BMAT[t]); P.cq = {t, left:BUILDINGS[t].time};
    return {ok:true, msg:`${BUILDINGS[t].n} em obras em ${PM[pid].n} (${BUILDINGS[t].time} meses, ${fmt(cost)}).`, cost};
  }
  function canUpgrade(aid, pid, t){
    const a = G.actors[aid], P = G.prov[pid];
    if (!P || P.o!==aid) return 'A província não é sua.';
    if (!P.b.includes(t)) return 'Não existe aqui.';
    if (P.cq) return 'Já há uma obra em andamento aqui.';
    const lv = blv(pid, t); if (lv >= 3) return 'Nível máximo (3).';
    if (!techOK(a, LVL_TECH[lv+1], 'eco')) return `Nível ${lv+1}: ${techMsg(LVL_TECH[lv+1],'eco')}`;
    if (BMAT[t] && !ECO.has(a, BMAT[t])) return 'Faltam materiais: '+ECO.missing(a, BMAT[t]);
    return null;
  }
  const upgradeCost = (a, pid, t) => buildCost(a, pid, t)*(blv(pid,t)*1.3);
  function upgradeBuilding(aid, pid, t){
    const err = canUpgrade(aid, pid, t); if (err) return {ok:false, msg:err};
    const a = G.actors[aid], P = G.prov[pid], cost = upgradeCost(a,pid,t);
    if (a.treasury < cost) return {ok:false, msg:`Custa ${fmt(cost)}.`};
    a.treasury -= cost; if (BMAT[t]) ECO.consume(a, BMAT[t]);
    P.cq = {t, left:Math.ceil(BUILDINGS[t].time*1.5), up:true};
    return {ok:true, msg:`${BUILDINGS[t].n}: melhoria para o nível ${blv(pid,t)+1} em obras (${P.cq.left} meses, ${fmt(cost)}).`, cost};
  }
  function prospect(aid, pid){
    const a = G.actors[aid], P = G.prov[pid];
    if (!P || P.o!==aid) return {ok:false, msg:'A província não é sua.'};
    if (!(P.res==='none' || P.res==='agr' || (P.rem!==undefined && P.rem<=0.01))) return {ok:false, msg:'Esta província ainda tem jazidas.'};
    const cost = a.inc*1.5; if (a.treasury < cost) return {ok:false, msg:`Custa ${fmt(cost)}.`};
    a.treasury -= cost;
    if (rnd() < .3 + .04*a.tech){ const r = ECO.discover(aid, pid, true); return {ok:true, msg:`🔎 Descoberta! ${RES_NAMES[r]} em ${PM[pid].n}.`}; }
    return {ok:false, msg:'A prospecção não encontrou nada desta vez.'};
  }
  function demolish(aid, pid, t){
    const P = G.prov[pid]; if (!P || P.o!==aid) return {ok:false,msg:'Não é sua.'};
    const i = P.b.indexOf(t); if (i<0) return {ok:false,msg:'Não existe.'};
    P.b.splice(i,1); if (P.bl) delete P.bl[t]; return {ok:true, msg:'Prédio demolido.'};
  }
  function unitAvail(a, t){
    const U = UNITS[t];
    if (U.only && !U.only.includes(a.cap) && !a.unl[t]) return 'Exclusiva de '+U.only.map(c=>CM[c]?CM[c].name:c).join(', ')+'.';
    if (U.rare && !a.unl[t]) return 'Rara: desbloqueie (tela de desbloqueios) ou encontre ao capturar províncias.';
    if (a.arsenal && !a.arsenal[t] && !a.unl[t] && !U.rare && !U.only && (U.dom==='L' || U.dom==='A' || U.dom==='S') && !a.arsenal.__ok) return 'Fora do arsenal sorteado nesta partida (modificador Arsenal limitado).';
    if (!techOK(a, U.tech, 'mil')) return techMsg(U.tech,'mil');
    return null;
  }
  const docCost = (a, t) => { const D = DOCTRINES[a.doc]||{}; let m = 1 + (D.cost||0); const u = D.u && D.u[t]; if (u && u.cost) m += u.cost; if (t==='mil' && a.laws.controle_armas) m += .2; return Math.max(.3, m); };
  const trainCost = (a, t, n) => n*UNITS[t].pts*ppNow(a)*docCost(a,t)*FISC.costF(a);
  const matFor = (t, n) => { const m = UNITS[t].mat; if (!m) return null; const o = {}; for (const r in m) o[r] = m[r]*n; return o; };
  function canTrain(aid, pid, t, n){
    const a = G.actors[aid], P = G.prov[pid], U = UNITS[t];
    if (!P || P.o!==aid) return 'A província não é sua.';
    const av = unitAvail(a, t); if (av) return av;
    if (!P.b.includes(U.b)) return `Exige ${BUILDINGS[U.b].n} na província.`;
    if (U.dom==='S' && !isCoast(pid)) return 'Navios só em províncias costeiras.';
    if (P.q.length >= 5) return 'Fila de produção cheia.';
    if (a.c && a.c.pts + n*U.pts > a.c.manCap) return 'Limite de mão de obra da população atingido.';
    const mat = matFor(t, n); if (mat && !ECO.has(a, mat)) return 'Faltam materiais: '+ECO.missing(a, mat);
    return null;
  }
  function trainUnit(aid, pid, t, n){
    n = Math.max(1, Math.floor(n||1));
    const a = G.actors[aid];
    let err = canTrain(aid, pid, t, n);
    if (err && err.startsWith('Faltam') && a.autoTrade){ ECO.buyFor(a, matFor(t,n)); err = canTrain(aid, pid, t, n); }
    if (err) return {ok:false, msg:err};
    const cost = trainCost(a,t,n);
    if (a.treasury < cost) return {ok:false, msg:`Custa ${fmt(cost)}.`};
    a.treasury -= cost; a.lastTrain = G.turn; const mat = matFor(t,n); if (mat) ECO.consume(a, mat);
    G.prov[pid].q.push({t, n, left: UNITS[t].dom==='S' ? 4 : UNITS[t].pts>=4 ? 3 : 2});
    return {ok:true, msg:`${n}× ${UNITS[t].n} em treinamento em ${PM[pid].n} (${fmt(cost)}).`, cost};
  }
  const unlockCost = (a, t) => Math.max(.5, a.inc*(2 + UNITS[t].pts*.8));
  function unlockUnit(aid, t){
    const a = G.actors[aid], U = UNITS[t];
    if (!U.rare || a.unl[t]) return {ok:false, msg:'Já disponível.'};
    if (U.only && !U.only.includes(a.cap)) return {ok:false, msg:'Exclusiva de outros países (só por captura).'};
    if (!techOK(a, U.tech, 'mil')) return {ok:false, msg:techMsg(U.tech,'mil')};
    const cost = unlockCost(a,t); if (a.treasury < cost) return {ok:false, msg:`Custa ${fmt(cost)}.`};
    a.treasury -= cost; a.unl[t] = 1; log(`🔓 ${a.name} desbloqueou ${U.n}.`, 'build', [aid], a.human<0);
    return {ok:true, msg:`${U.n} desbloqueado!`};
  }
  const misAvail = (a, m) => { const M = MISSILES[m]; if (M.rare && !a.unl['m_'+m]) return 'Raro: desbloqueie primeiro.'; if (!techOK(a, M.tech, "mil")) return techMsg(M.tech, "mil"); return null; };
  const misCost = (a, m, n) => n*MISSILES[m].pts*ppNow(a)*1.5*FISC.costF(a);
  function canMakeMissile(aid, pid, m, n){
    const a = G.actors[aid], P = G.prov[pid];
    if (!P || P.o!==aid) return 'A província não é sua.';
    if (!P.b.includes('fabmissil')) return 'Exige Fábrica de mísseis nesta província.';
    const av = misAvail(a, m); if (av) return av;
    if (P.q.length >= 5) return 'Fila de produção cheia.';
    const mat = {}; for (const r in MISSILES[m].mat) mat[r] = MISSILES[m].mat[r]*n;
    if (!ECO.has(a, mat)) return 'Faltam materiais: '+ECO.missing(a, mat);
    return null;
  }
  function makeMissile(aid, pid, m, n){
    n = Math.max(1, Math.floor(n||1)); const a = G.actors[aid];
    const mat = {}; for (const r in MISSILES[m].mat) mat[r] = MISSILES[m].mat[r]*n;
    let err = canMakeMissile(aid, pid, m, n);
    if (err && err.startsWith('Faltam') && a.autoTrade){ ECO.buyFor(a, mat); err = canMakeMissile(aid, pid, m, n); }
    if (err) return {ok:false, msg:err};
    const cost = misCost(a, m, n); if (a.treasury < cost) return {ok:false, msg:`Custa ${fmt(cost)}.`};
    a.treasury -= cost; ECO.consume(a, mat);
    if (m==='nuclear'){ a.infamy += 3; }
    G.prov[pid].q.push({m, n, left: m==='nuclear' ? 6 : 3});
    return {ok:true, msg:`${n}× ${MISSILES[m].n} em produção (${fmt(cost)}).`, cost};
  }
  function unlockMissile(aid, m){
    const a = G.actors[aid], M = MISSILES[m];
    if (!M.rare || a.unl['m_'+m]) return {ok:false, msg:'Já disponível.'};
    if (!techOK(a, M.tech, 'mil')) return {ok:false, msg:techMsg(M.tech,'mil')};
    const cost = a.inc*6; if (a.treasury < cost) return {ok:false, msg:`Custa ${fmt(cost)}.`};
    a.treasury -= cost; a.unl['m_'+m] = 1; return {ok:true, msg:`${M.n} desbloqueado!`};
  }
  function disband(aid, loc, t, n){ const k = gTake(loc, aid, t, n, false); return {ok:k>0, msg:`${k} unidade(s) dispensada(s).`}; }
  function rallyPoint(a, pid){
    let best = null, bd = 1e9;
    a.prov.forEach(p => { if (!PM[p].a.some(n => isHostile(a.id, n))) return; const d = pdist(pid, p); if (d < bd){ bd = d; best = p; } });
    return best;
  }
  function prodStep(){
    for (const pid in G.prov){ const P = G.prov[pid];
      if (P.cq){ if (--P.cq.left <= 0){ P.bl = P.bl || {};
          if (P.cq.up){ P.bl[P.cq.t] = (P.bl[P.cq.t]||1) + 1; } else { if (!P.b.includes(P.cq.t)) P.b.push(P.cq.t); P.bl[P.cq.t] = 1; }
          const a = G.actors[P.o]; if (a && a.human>=0) log(`🏗️ ${BUILDINGS[P.cq.t].n}${P.cq.up?' (nível '+P.bl[P.cq.t]+')':''} concluído em ${PM[pid].n}.`, 'build', [P.o]); P.cq = null; } }
      if (P.q.length){ P.q.forEach(q => q.left--); const done = P.q.filter(q => q.left<=0); P.q = P.q.filter(q => q.left>0);
        done.forEach(q => { const a = G.actors[P.o]; if (!a) return;
          if (q.m){ a.mis[q.m] = (a.mis[q.m]||0) + q.n; if (a.human>=0) log(`🚀 ${q.n}× ${MISSILES[q.m].n} prontos para lançamento.`, 'build', [P.o]); }
          else { const dest = (a.autoRef && UNITS[q.t].dom==='L') ? rallyPoint(a, pid) : null; if (dest && dest!==pid) gAdd(pid, P.o, q.t, q.n, G.turn, dest); else gAdd(pid, P.o, q.t, q.n, G.turn); if (a.human>=0) log(`[[u:${q.t}]] ${q.n}× ${UNITS[q.t].n} prontos em ${PM[pid].n}${dest&&dest!==pid?' — marchando para o front ('+PM[dest].n+')':''}.`, 'build', [P.o]); } }); }
      if (P.b.includes('recrutamento') && !PM[pid].a.some(n => isHostile(P.o, n)) && !isHostile(P.o, pid)){ const a = G.actors[P.o]; if (a && a.c && a.c.pts < a.c.manCap*.5 && a.c.pts < a.pts0*(warsOf(a.id).length?2.5:1.3)){ const dbl = DOCTRINES[a.doc] && DOCTRINES[a.doc].recruit ? 2 : 1; gAdd(pid, P.o, 'mil', Math.max(1, Math.round(a.pts0*.006))*dbl, G.turn); } }
    }
  }

  /* ---------- turno ---------- */
  function simulateMonth(){
    recalcAll();
    G.fired = {};
    for (const id in G.actors){ const x = G.actors[id]; x.t0 = x.treasury; x.tradeNet = 0; }
    for (const id of Object.keys(G.actors)){ const a = G.actors[id]; if (a && !a.out && a.human < 0) aiThink(a); }
    MIL.ordersStep(); MIL.retreatStep();
    for (const id of Object.keys(G.actors)){ const a = G.actors[id]; if (a && !a.out) econStep(a); }
    ECO.marketStep();
    prodStep();
    for (const id in G.actors){ const v = G.actors[id]; if (v.vassalOf && G.actors[v.vassalOf]){ const t = Math.max(0, v.inc*.2); G.actors[v.vassalOf].treasury += t; v.treasury -= t; } }
    const S = scan();
    for (const id of Object.keys(G.actors)){ const a = G.actors[id]; if (a && !a.out && a.human<0 && S.loc[id] && warsOf(id).length) MIL.ai(a, S); }
    G.wars.slice().forEach(w => { if (!w.pending) stepWar(w); });
    for (const id of Object.keys(G.actors)){ const a = G.actors[id]; if (a && !a.out) politicsStep(a); }
    if (G.turn % 3 === 0){ migrationStep(); coalitionStep(); } if (G.turn % 6 === 0) nemesisStep();
    for (const k in G.op){ G.op[k] *= .975; if (Math.abs(G.op[k])<.5) delete G.op[k]; }
    G.tr = G.tr.filter(t => { if (t.exp && t.exp<=G.turn){ log(`O pacto entre ${nm(t.a)} e ${nm(t.b)} expirou.`, 'diplo',[t.a,t.b], true); return false; } return true; });
    G.offers = G.offers.filter(o => o.exp > G.turn);
    for (const id in G.actors){ const a = G.actors[id]; a.calls = a.calls.filter(c => { if (G.turn - c.turn >= 2){ addOp(c.from,id,-20); return false; } return true; }); }
    globalEvents();
    for (const id in G.actors){ const a = G.actors[id]; if (a.human>=0 && !G.humanOut[G.players[a.human].cid]) rollEvent(a); }
    worldStep();
    for (const id in G.actors){ const x = G.actors[id]; x.net = x.treasury - (x.t0===undefined ? x.treasury : x.t0); if (x.fin) x.fin.trade = x.tradeNet||0; }
    G.turn++; G.month++; if (G.month>=12){ G.month=0; G.year++; }
    recordHist();
    for (const id in G.actors){ const a = G.actors[id]; for (const k in a.cd) if (a.cd[k]>0) a.cd[k]--; a.tm = a.tm.filter(t => --t.left>0); }
    recalcAll();
    checkEndings();
    return G;
  }
  function stabParts(a){
    const c = a.c || recalc(a), gov = GOVS[a.gov], m = c.m, inc = c.inc;
    const unm = (gov.unrest||1)*(DOCTRINES[a.doc]&&DOCTRINES[a.doc].imp ? 1-DOCTRINES[a.doc].imp : 1)*Math.max(.3, 1-(a.bs.cnt.policia||0)*.15);
    const unrest = unm*a.prov.reduce((s,pid) => s + (PM[pid].c!==a.id ? Math.max(0, .9 - (G.turn-(a.sinceT[pid]||0))/90)*PM[pid].w*(1 - Math.min(.7, polN(a,pid)*.25)) : 0), 0);
    const debtPen = a.treasury<0 ? Math.min(20, -a.treasury/Math.max(inc,.01)*3) : 0;
    const shortPen = ((a.short.alimentos||0)*6 + (a.short.bens||0)*3)*(a.laws.reserva_estrategica ? .5 : 1);
    return [['Base', 45], ['Consolidação do regime', ((a.cons===undefined?40:a.cons)-50)*.05], ['Regime ('+gov.nome+')', gov.est*3], ['Leis, líderes, políticas e prédios', m.est], ['Aprovação do governo', (a.appr-50)*.12], ['Cansaço de guerra', -a.wear*.4], ['Guerras em andamento', -warsOf(a.id).length*(1.2+gov.lib*3)],
      ['Dívida', -debtPen], ...FISC.stabParts(a), ['Revolta em províncias anexadas', -unrest*3], ['Peso do exército', -Math.min(10, c.pts/Math.max(1,c.manCap)*40)], ['Falta de alimentos/bens', -shortPen]];
  }
  function econStep(a){
    const c = a.c || recalc(a);
    a.prov.forEach(pid => { const P = G.prov[pid]; P.gdp = Math.max(.001, P.gdp*(1+(c.growth + (P.spec==='ind' ? .006 : 0))/12)); P.pop *= 1+ (clamp(.011*(1-c.gpc/70000), -.001, .02) + c.m.pop - (a.short.alimentos?.01*a.short.alimentos:0))/12; });
    ECO.step(a);
    const inc = c.inc;
    const adm = inc*Math.min(.15, .02*Math.sqrt(a.prov.length));
    const spd = {}; S_ORDER.forEach(k => spd[k] = a.sp[k]*inc);
    a.fin = {inc, pub:FISC.pubTotal(a)*inc, tech:a.bud.tech*inc, inv:a.bud.inv*inc, upk:c.upkeep, adm, drain:0, trade:a.fin?a.fin.trade:0, sp:spd, print:a.cb.print*inc, intr:0};
    a.treasury += inc - a.fin.pub - a.fin.tech - a.fin.inv - c.upkeep - adm;
    FISC.monthly(a, c);
    a.fin.intr = FISC.interest(a);
    if (a.treasury > inc*6){ const ex = (a.treasury - inc*6)*.05; a.treasury -= ex; a.fin.drain = ex; }
    if (a.treasury < -inc*6) cutArmy(a); else if (a.human>=0 && a.treasury < -inc*4 && G.turn%3===0) log(`⚠️ Dívida de ${a.name} em espiral: passando de 6 meses de receita, o Estado começará a dispensar as unidades mais caras. Corte gastos, peça um empréstimo ou imprima moeda.`, 'war', [a.id]);
    loanStep(a); researchStep(a);
    if (a.projq && --a.projq.left <= 0){ const W = WONDERS[a.projq.id]; a.proj = a.proj || {}; a.proj[a.projq.id] = 1; log(`🏛️ ${a.name} concluiu o projeto nacional: ${W.ico} ${W.n}!`, 'build', [a.id], a.human<0); a.projq = null; }
    const gov = GOVS[a.gov], m = c.m;
    const eff = clamp(.4 + c.gpc/40000, .4, 1.3);
    a.tech = Math.min(10, a.tech + Math.max(0, a.bud.tech*TECH_K*(gov.tech+m.tech-1)*eff/Math.pow(a.tech,TECH_EXP)));
    if (!c.ws) a.wear = Math.max(0, a.wear - 3);
    a.infamy = Math.max(0, a.infamy - .35*(1+(c.m.infdecay||0))); a.traitor = Math.max(0, a.traitor - .025);
    const target = stabParts(a).reduce((x,p) => x + p[1], 0);
    a.stab += (clamp(target,0,100)-a.stab)*.12;
    { const q = qualityIndex(a).sub; a._qa = ((q.sau + q.edu)/2 - 50)*.18; }
    a.appr += ((a.stab + (a._qa||0) + (c.m.appr||0) + (c.growth>0.02?6:c.growth<0?-8:0) + (a.leaders.exec.traits.includes('carismatico')?4:0) + (a.bs?a.bs.appr:0)) - a.appr)*.1;
    a.stab = clamp(a.stab,0,100); a.appr = clamp(a.appr,0,100);
    programStep(a);
    if (a.nprog>0){ a.nprog--; if (a.nprog===0){ a.mis.nuclear = (a.mis.nuclear||0) + 2; log(`☢️ ${a.name} testou sua primeira arma nuclear!`, 'war', [a.id]); a.infamy += 12; for (const id in G.actors) if (id!==a.id) addOp(id,a.id,-8);
      const cp = G.prov[a.capP]; if (!cp.b.includes('silo')){ if (cp.b.length >= slotsOf(a.capP)) cp.b.pop(); cp.b.push('silo'); } } }
    for (const r in a.leaders) a.leaders[r].age += 1/12;
  }
  function awakenGoals(){
    const all = Object.values(G.actors).filter(x => !x.out), withGoal = all.filter(x => x.goal).length; if (withGoal >= 80) return;
    const cand = all.filter(x => x.human<0 && !x.goal && !x.vassalOf).sort((p,q) => power(q)-power(p)).slice(0, 70);
    cand.forEach((x, i) => { const chance = (i < 6 ? .3 : i < 25 ? .12 : .05)*(.5 + x.ambition); if (rnd() >= chance) return;
      x.goal = (i < 6 && rnd() < .6) ? pick(['g_world','g_gdp','g_bloc','g_cont']) : randomGoalFor(x.id);
      log(`🏆 ${x.name} proclama um novo objetivo nacional: ${(endingDef(x.goal)||{}).nome||'—'}.`, 'politics', [x.id], i >= 6); });
  }
  function driftTrait(a, r){
    const l = a.leaders[r]; if (!l) return; const c = a.c || {}; let add;
    if (warsOf(a.id).length > 1) add = pick(['militarista','nacionalista']); else if (c.growth < 0) add = 'populista'; else if (c.growth > .04 && a.stab > 65) add = pick(['visionario','carismatico','reformista']);
    else if (a.tech > 6) add = 'tecnico'; else if (a.stab < 35) add = pick(['autoritario','paranoico']); else add = pick(Object.keys(TRAITS));
    if (l.traits.includes(add)) return;
    if (l.traits.length >= 2){ const rm = pick(l.traits); l.traits = l.traits.map(t => t===rm ? add : t); } else l.traits.push(add);
    if (a.human >= 0 && r==='exec') log(`🧬 ${leaderName(a,r)} mudou de perfil com o tempo: agora é ${archetypeOf(l.traits)}.`, 'politics', [a.id], true);
  }
  /* índice de qualidade do país (estilo IDH): 6 sub-notas de 0 a 100 */
  function qualityIndex(a){
    if (a._q && a._q.t === G.turn) return a._q.v;
    const v = qualityCalc(a); a._q = {t:G.turn, v}; return v;
  }
  /* o 'bem-estar do povo' (segurança, saúde, educação) e a imagem externa (liberdade, segurança) alimentam golpe, opinião, eleição e migração;
     a nota de economia NÃO entra em nenhum desses efeitos para não criar um ciclo de crescimento */
  const peopleQ = a => { const q = qualityIndex(a).sub; return (q.seg + q.sau + q.edu)/3; };
  const riskMult = a => clamp(1 + (50 - peopleQ(a))*.02, .7, 1.4);
  function qualityCalc(a){
    const c = a.c || recalc(a), cl = (v) => Math.max(0, Math.min(100, v)), gov = GOVS[a.gov], wars = warsOf(a.id).length, e = k => FISC.e(a, k);
    const seg = cl(40 + a.stab*.4 - wars*9 + e('seguranca')*12 + (a.bs.cnt.policia||0)*2);
    const sau = cl(45 + e('saude')*25 + Math.min(30, c.gpc/1800) + (a.short.alimentos ? -15*((a.bs.cnt.saneamento||0) > 0 ? .5 : 1) : 0) + (a.bs.qsau||0));
    const edu = cl(18 + a.tech*6 + e('educacao')*16 + (a.laws.escola_publica ? 6 : 0) + (a.bs.qedu||0));
    const eco = cl((Math.log10(Math.max(300, c.gpc)) - 2.5)/2.1*80 + c.growth*400 - (a.infl > .1 ? 10 : 0) + (a.treasury < 0 ? -8 : 0));
    const lib = cl(gov.lib*75 + 12 + (a.laws.imprensa_livre ? 10 : 0) - (a.laws.censura ? 25 : 0) - (a.laws.lei_marcial ? 15 : 0) + (a.bs.qlib||0));
    const amb = cl(62 + e('ambiente')*22 - wars*4 - Math.min(25, c.gpc/3500) - ((a.bs.cnt.usina||0)+(a.bs.cnt.refinaria||0))*1.5 + (a.bs.qamb||0));
    const sub = {seg, sau, edu, eco, lib, amb};
    return {sub, total:(seg*1.1 + sau + edu + eco*1.2 + lib*.9 + amb*.8)/6};
  }
  /* migração: gente sai de países com povo sofrendo e vai para o vizinho bem melhor (fronteira aberta: sem guerra nem sanção) */
  function migrationStep(){
    const q = {}, net = {}; for (const id in G.actors){ const a = G.actors[id]; if (a && !a.out){ q[id] = peopleQ(a); net[id] = 0; } }
    for (const pid in G.prov){ const P = G.prov[pid], A = P.o; if (!(A in q) || q[A] > 50 || P.pop < 20000) continue;
      const nb = (PM[pid] && PM[pid].a || []).map(n => G.prov[n]).filter(N => N && N.o !== A && (N.o in q) && q[N.o] - q[A] >= 9 && !atWar(A, N.o) && !G.tr.some(x => x.t==='sanction' && ((x.a===A && x.b===N.o) || (x.a===N.o && x.b===A))));
      if (!nb.length) continue;
      const N = nb.reduce((b, x) => q[x.o] > q[b.o] ? x : b), f = .0015*Math.min(2.5, (q[N.o]-q[A])/12), m = P.pop*f, r = 1 - f;
      P.pop -= m; P.gdp *= r; N.pop += m; N.gdp += P.gdp/r*f*.7; net[A] -= m; net[N.o] += m*.95; }
    for (const id in net){ const a = G.actors[id]; a.mig = Math.round(net[id]); if (Math.abs(net[id]) > 150000 && G.turn % 12 === 0) log(`🧳 ${net[id]>0 ? 'Imigrantes chegam a' : 'Êxodo de'} ${a.name}: ${net[id]>0?'+':'−'}${Math.round(Math.abs(net[id])/1000)} mil pessoas.`, 'politics', [id], true); }
  }
  /* ---------- coalizão mundial: quem domina demais vira alvo de todos ---------- */
  function coalitionStep(){
    const live = Object.values(G.actors).filter(x => x && !x.out && !x.vassalOf), pw = {}; let tot = 0;
    live.forEach(x => { pw[x.id] = power(x); tot += pw[x.id]; });
    let top = null; live.forEach(x => { if (!top || pw[x.id] > pw[top.id]) top = x; });
    if (!top) return;
    G.avgGpc = live.reduce((s, x) => s + (x.c ? x.c.gpc : 0), 0)/Math.max(1, live.length);
    const vass = Object.values(G.actors).filter(x => x.vassalOf === top.id).reduce((s, x) => s + power(x)*.5, 0);
    const share = (pw[top.id] + vass)/Math.max(1, tot), land = top.prov.length;
    const dom = share + Math.min(.08, top.infamy/600) + Math.min(.06, (land-30)/600);
    G.heg = {id: top.id, share: dom};
    let C = G.coal;
    if (C && (G.actors[C.target] === undefined || dom < .115 || C.members.length < 2)){ if (C) log(`🌐 A coalizão contra ${nm(C.target)} se desfez.`, 'diplo', [C.target]); G.coal = C = null; }
    if (!C && dom >= .16){ G.coal = C = {target: top.id, since: G.turn, members: []}; }
    if (!C) return;
    if (C.target !== top.id && dom >= .16) { G.coal = C = {target: top.id, since: G.turn, members: []}; }
    const t = G.actors[C.target]; if (!t) return;
    C.members = C.members.filter(id => G.actors[id] && !G.actors[id].out && !G.actors[id].vassalOf && !hasTr('alliance', id, C.target));
    live.forEach(x => { if (x.id === C.target || C.members.includes(x.id) || x.human >= 0 || hasTr('alliance', x.id, C.target) || x.vassalOf) return;
      const p = .12 + (opinion(x.id, C.target) < 0 ? .2 : 0) + (atWar(x.id, C.target) ? .5 : 0) + (pw[x.id] < pw[C.target]*.6 ? .1 : 0);
      const near = x.prov.some(q => t.prov.some(r => pdist(q, r) < 14)) || (G.adjCache && false);
      if (C.members.length < 12 && (pw[x.id] >= tot/live.length*1.4 || atWar(x.id, C.target) || near) && opinion(x.id, C.target) < 30 && rnd() < p) C.members.push(x.id); });
    if (C.members.length >= 3 && !C.on){ C.on = 1; log(`🌐 COALIZÃO MUNDIAL: ${C.members.length} nações se unem contra ${t.name}, que domina demais.`, 'war', [C.target].concat(C.members.slice(0, 4)), false);
      for (const m of C.members) if (!hasTr('nap', m, C.target) && G.actors[m].human < 0) sanction(m, C.target); }
    if (C.on) C.members.forEach((m, i) => C.members.slice(i+1).forEach(n => { if (G.actors[m].human < 0 && G.actors[n].human < 0 && !hasTr('alliance', m, n) && !atWar(m, n) && rnd() < .15) addTreaty('nap', m, n, true); }));
  }
  /* estação do ano por latitude: inverno rigoroso encarece energia e aquecimento; verão e colheita ajudam */
  const seasonW = a => { const cy = a.capP ? lxy(a.capP).cy : 0; return Math.cos(2*Math.PI*((G.month + .5)/12))*(cy >= 0 ? 1 : -1); };
  function seasonFx(a){
    if (!a.capP) return 0; const lat = Math.abs(lxy(a.capP).cy), w = seasonW(a); let v = 0;
    if (lat > 35) v += -.0045*w*Math.min(1.2, (lat-35)/25);
    if (lat > 45 && w > .5 && a.short && a.short.energia) v -= .004;
    if (lat < 28) v += .0012*Math.sin(2*Math.PI*G.month/12);
    return v;
  }
  const cycOff = id => { let h = 0; for (let i = 0; i < id.length; i++) h = (h*31 + id.charCodeAt(i)) % 997; return h/997*Math.PI*1.2; };
  const inCoal = (id, tid) => { const C = G.coal; return !!(C && C.on && C.target === tid && C.members.includes(id)); };
  /* cargo flutuante: governo fraco fica interino (mãos atadas); governo popular e estável é fortalecido */
  function cargoStep(a){
    a.cargo = a.cargo || 'pleno'; a.lowA = a.lowA || 0; a.hiA = a.hiA || 0; a.okA = a.okA || 0;
    a.lowA = a.appr < 25 ? a.lowA + 1 : Math.max(0, a.lowA - 1); a.hiA = a.appr > 75 && a.stab > 55 ? a.hiA + 1 : 0; a.okA = a.appr >= 40 && a.stab >= 45 ? a.okA + 1 : 0;
    const near = coupRisk(a) >= 3, ex = leaderName(a, 'exec');
    if (a.cargo !== 'interino' && (a.lowA >= 4 || near)){
      a.cargo = 'interino'; a.okA = 0; a.stab -= 2;
      log(`📉 Crise de legitimidade em ${a.name}: ${leaderName(a, 'exec')} passa a governar de forma interina (aprovação ${Math.round(a.appr)}%). Declarações de guerra custam estabilidade e a diplomacia fica mais difícil.`, 'politics', [a.id], a.human<0);
      if (a.human >= 0) { G.events[a.id] = G.events[a.id] || []; }
    } else if (a.cargo === 'interino' && a.okA >= 3){
      a.cargo = 'pleno'; log(`🏛️ ${a.name}: o governo recupera a legitimidade e volta ao cargo pleno.`, 'politics', [a.id], a.human<0);
    } else if (a.cargo === 'pleno' && a.hiA >= 12){
      a.cargo = 'forte'; a.appr = Math.min(100, a.appr + 2); log(`🌟 ${a.name}: governo fortalecido pela popularidade sustentada (+diplomacia, +arrecadação).`, 'politics', [a.id], a.human<0);
    } else if (a.cargo === 'forte' && (a.appr < 60 || a.stab < 45)){
      a.cargo = 'pleno'; log(`🏛️ ${a.name} perdeu o status de governo fortalecido.`, 'politics', [a.id], a.human<0);
    }
  }
  function politicsStep(a){
    if (a.cons === undefined) a.cons = 40;
    cargoStep(a);
    { const lim = a.inc*18; if (a.treasury > lim && lim > 0) a.treasury -= (a.treasury - lim)*.01;      // dinheiro parado perde valor
      if (G.avgGpc && a.c && a.c.gpc > G.avgGpc*2.2 && rnd() < .008 && !a.human_noev){
        const k = pick(['fuga','especulacao','sancoes']);
        if (k==='fuga'){ a.treasury -= a.inc*2; a.tm.push({k:'eco', v:-.012, left:6, why:'Fuga de capitais'}); log(`💸 Fuga de capitais em ${a.name}: investidores retiram dinheiro do país rico.`, 'econ', [a.id], a.human<0); }
        else if (k==='especulacao'){ a.tm.push({k:'eco', v:-.02, left:8, why:'Bolha especulativa'}); a.stab -= 2; log(`📉 Bolha especulativa estoura em ${a.name}.`, 'econ', [a.id], a.human<0); }
        else { a.treasury -= a.inc; a.tm.push({k:'eco', v:-.008, left:6, why:'Pressão por sanções'}); log(`🚫 Parceiros comerciais pressionam ${a.name} por sanções e tarifas.`, 'econ', [a.id], a.human<0); } } }
    if (a._gov !== a.gov){ if (a._gov !== undefined) a.cons = Math.min(a.cons, 20); a._gov = a.gov; }
    a.cons = clamp(a.cons + (a.stab-50)/300 + (a.appr-50)/500 - (warsOf(a.id).length > 1 ? .05 : 0), 0, 100);
    ['exec','defesa','econ','exterior','leg','jud'].forEach(r => { if (rnd() < .003) driftTrait(a, r); });
    if (G.turn % 6 === 0 && a.id === Object.keys(G.actors)[0]) awakenGoals();
    const g = GOVS[a.gov];
    ['defesa','econ','exterior'].forEach(r => { if (rnd()<.008 || a.leaders[r].age>74) a.leaders[r] = genLeader(a,r); });
    ['leg','jud'].forEach(r => { if (a.leaders[r].age>76 || rnd()<.004){ a.leaders[r] = genLeader(a,r); if (g.lib<.3) a.leaders[r].loyal = ri(55,90); } });
    if (a.human < 0) aiRoster(a); else ensurePool(a);
    if (g.lib >= .6 && G.turn >= a.nextElec) POL.election(a);
    const ex = a.leaders.exec;
    if (ex.age > 70 && rnd() < .006*(ex.age-69)){
      const old = leaderName(a,'exec'); a.leaders.exec = genLeader(a,'exec'); a.leaders.exec.age = ri(35,55);
      if (g.lib<.6) a.stab -= 6;
      log(`⚰️ ${old} deixou o poder em ${a.name}. Sucessor: ${leaderName(a,'exec')}.`, 'politics', [a.id], a.human<0);
    }
    if (a.stab < 38 && rnd() < coupRisk(a)/100) coup(a.id);
    if (a.stab < 8 && rnd() < .12){
      const rec = nonCore(a);
      if (rec.length){ secede(a.id, rec[rec.length-1]); a.stab += 10; }
      else { a.stab = 30; changeGov(a.id, pick(['junta','republica','oligarquia','tribal','comunismo','fascismo']), 'revolucao'); }
    }
    if (a.stab < 30 && rnd() < .025*(1 - .7*polCover(a))*riskMult(a)){ const rec = nonCore(a); if (rec.length) secede(a.id, rec[rec.length-1]); }
    else if (a.human>=0 && a.stab < 40 && G.turn%4===0 && nonCore(a).length) log(`⚠️ Risco de secessão em ${a.name}: a estabilidade está baixa e há territórios anexados. Estacione polícia de ocupação ou melhore a estabilidade.`, 'politics', [a.id]);
    if (a.vassalOf && G.actors[a.vassalOf]){
      const o = G.actors[a.vassalOf];
      if ((power(a) > power(o)*.55 && rnd()<.01) || (opinion(a.id,o.id) < -40 && rnd()<.01)){ a.vassalOf = null; log(`✊ ${a.name} se libertou da vassalagem de ${o.name}!`, 'politics', [a.id,o.id]); addOp(a.id,o.id,-30); }
    } else if (a.vassalOf) a.vassalOf = null;
  }

  /* ---------- eventos ---------- */
  function globalEvents(){
    if (rnd() < .018){
      const kind = pick(['crise','pandemia','petroleo','armas','seca','apagao']);
      if (kind==='armas'){ for (const id in G.actors){ const A = G.actors[id]; if (A.out) continue; A.treasury -= A.inc*.6; A.tm.push({k:'eco', v:-.008, left:12, why:'Corrida armamentista'}); if (NUKES[id]) A.infamy += 2; } G.tension = G.tension || {}; for (const k in G.tension) G.tension[k] += 1; log('🪖 CORRIDA ARMAMENTISTA GLOBAL: governos desviam orçamento para as forças armadas e a tensão sobe.', 'event', []); }
      if (kind==='seca'){ for (const id in G.actors){ const A = G.actors[id]; if (A.out || !A.capP) continue; const lat = Math.abs(lxy(A.capP).cy); if (lat < 38){ A.tm.push({k:'eco', v:-.025, left:10, why:'Seca prolongada'}); A.stab -= 2; } } log('🌵 SECA GLOBAL: colheitas fracassam nas regiões quentes e secas.', 'event', []); }
      if (kind==='apagao'){ for (const id in G.actors){ const A = G.actors[id]; if (A.out || (A.prgDone && A.prgDone.cyber)) continue; A.tm.push({k:'eco', v:-.02, left:4, why:'Apagão cibernético'}); A.stab -= 1.5; } log('💡 APAGÃO CIBERNÉTICO MUNDIAL: ataques a redes elétricas paralisam países sem defesa digital.', 'event', []); }
      if (kind==='crise'){ for (const id in G.actors) G.actors[id].tm.push({k:'eco', v:-.03, left:10, why:'Crise financeira global'}); log('📉 CRISE FINANCEIRA GLOBAL: a economia mundial encolhe.', 'event', []); }
      if (kind==='pandemia'){ for (const id in G.actors){ G.actors[id].tm.push({k:'eco', v:-.04, left:8, why:'Pandemia'}); G.actors[id].stab -= 3; } log('🦠 PANDEMIA GLOBAL: fronteiras fechadas e economias paralisadas.', 'event', []); }
      if (kind==='petroleo'){ for (const id in G.actors){ const A=G.actors[id]; A.tm.push({k:'eco', v:(['SAU','RUS','IRN','IRQ','KWT','ARE','QAT','NGA','VEN','NOR','CAN','LBY','DZA','AGO','KA1','OMN','BRA'].includes(A.cap)?.02:-.012), left:10, why:'Choque do petróleo'}); } log('🛢️ CHOQUE DO PETRÓLEO: exportadores lucram, importadores sofrem.', 'event', []); }
    }
  }
  const capName = a => CM[a.cap].name;
  const EVENTS = [
    {id:'protesto', w:3, cond:a=>a.stab<62, title:'Protestos em massa', text:a=>`Multidões tomam as ruas de ${capName(a)} exigindo mudanças.`,
      ch:[{t:'Reprimir com a polícia', d:'+7 estabilidade, +3 infâmia; ruim em regimes livres.', f:a=>{a.stab+=7; a.infamy+=3; if(GOVS[a.gov].lib>=.6){a.stab-=7; a.appr-=8;} return 'A repressão calou as ruas.';}},
          {t:'Negociar e conceder', d:'Custa 1,5 mês de receita; +6 estabilidade.', f:a=>{a.treasury-=a.inc*1.5; a.stab+=6; return 'Concessões acalmaram os ânimos.';}},
          {t:'Ignorar', d:'−5 estabilidade.', f:a=>{a.stab-=5; return 'Os protestos crescem.';}}]},
    {id:'escandalo', w:2, cond:a=>a.c.corr>.28, title:'Escândalo de corrupção', text:a=>`A imprensa revela desvios milionários envolvendo ${leaderName(a,'econ')}.`,
      ch:[{t:'Demitir o ministro e investigar', d:'+3 estabilidade; troca o ministro.', f:a=>{a.leaders.econ=genLeader(a,'econ'); a.stab+=3; return 'O ministro caiu.';}},
          {t:'Abafar o caso', d:'−2 estabilidade; corrupção sobe por um tempo.', f:a=>{a.stab-=2; a.tm.push({k:'corr',v:.08,left:18,why:'Impunidade'}); return 'Caso abafado… por enquanto.';}}]},
    {id:'petroleo', w:1.2, cond:a=>true, title:'Grande descoberta de recursos', text:a=>`Geólogos descobriram vastas reservas minerais em ${capName(a)}.`,
      ch:[{t:'Explorar com capital nacional', d:'Custa 3 meses de receita; +1,2% de crescimento por 3 anos.', f:a=>{a.treasury-=a.inc*3; a.tm.push({k:'eco',v:.012,left:36,why:'Mineração'}); return 'A mineração decolou.';}},
          {t:'Vender direitos a estrangeiros', d:'Recebe 5 meses de receita agora.', f:a=>{a.treasury+=a.inc*5; return 'Contratos assinados.';}}]},
    {id:'crise_fin', w:1, cond:a=>a.treasury<0||a.c.growth<0, title:'Crise de crédito', text:a=>'Bancos quebram e o crédito seca.',
      ch:[{t:'Pacote de estímulo', d:'Custa 3 meses de receita; +1,5% de crescimento por 1 ano.', f:a=>{a.treasury-=a.inc*3; a.tm.push({k:'eco',v:.015,left:12,why:'Estímulo'}); return 'Estímulo aplicado.';}},
          {t:'Austeridade', d:'+2 meses de receita, −6 estabilidade.', f:a=>{a.treasury+=a.inc*2; a.stab-=6; return 'Cortes duros.';}}]},
    {id:'acid_nuc', w:.5, cond:a=>(a.bs.cnt.usinanuclear||0)>0, title:'Acidente na usina nuclear', text:a=>'Uma falha no sistema de resfriamento ameaça uma usina nuclear.',
      ch:[{t:'Contenção total', d:'Custa 4 meses de receita; −2 estabilidade.', f:a=>{ a.treasury-=a.inc*4; a.stab-=2; return 'Crise contida a tempo.'; }},
          {t:'Abafar o caso', d:'−8 estabilidade, +6 infâmia; a usina é perdida.', f:a=>{ a.stab-=8; a.infamy+=6; destroyBuilding(a,'usinanuclear'); return 'A usina foi desativada e o caso vazou na imprensa.'; }}]},
    {id:'acid_ref', w:.7, cond:a=>(a.bs.cnt.refinaria||0)>0, title:'Explosão em refinaria', text:a=>'Um incêndio atinge uma refinaria.',
      ch:[{t:'Reconstruir', d:'Custa 2 meses de receita.', f:a=>{ a.treasury-=a.inc*2; return 'A refinaria voltou a operar.'; }},
          {t:'Deixar para lá', d:'A refinaria é perdida; −2 estabilidade.', f:a=>{ a.stab-=2; destroyBuilding(a,'refinaria'); return 'A refinaria foi perdida.'; }}]},
    {id:'acid_mina', w:.7, cond:a=>(a.bs.cnt.mina||0)>0, title:'Desabamento em mina', text:a=>'Uma galeria desabou numa mina e há operários soterrados.',
      ch:[{t:'Resgate e indenização', d:'Custa 1,5 mês de receita; +2 estabilidade.', f:a=>{ a.treasury-=a.inc*1.5; a.stab+=2; return 'Resgate bem-sucedido.'; }},
          {t:'Fechar a mina', d:'A mina é perdida; −3 estabilidade.', f:a=>{ a.stab-=3; destroyBuilding(a,'mina'); return 'A mina foi lacrada.'; }}]},
    {id:'greve', w:1.5, cond:a=>a.tx.renda>.2, title:'Greve geral', text:a=>'Sindicatos paralisam o país contra os impostos altos.',
      ch:[{t:'Reduzir imposto de renda', d:'Imposto de renda −5 pontos; estabilidade +4.', f:a=>{a.tx.renda=Math.max(.08,a.tx.renda-.05); a.tax=FISC.total(a); a.stab+=4; return 'Imposto reduzido.';}},
          {t:'Cortar a greve na força', d:'−3 estabilidade, +2 infâmia.', f:a=>{a.stab-=3; a.infamy+=2; return 'Greve esmagada.';}}]},
    {id:'cientifico', w:1.2, cond:a=>a.bud.tech>=.05, title:'Avanço científico', text:a=>'Cientistas anunciam um grande avanço.',
      ch:[{t:'Aplicar no exército', d:'+0,25 tecnologia.', f:a=>{a.tech=Math.min(10,a.tech+.25); return 'Armas melhoradas.';}},
          {t:'Aplicar na indústria', d:'+0,8% crescimento por 3 anos.', f:a=>{a.tm.push({k:'eco',v:.008,left:36,why:'Inovação'}); return 'A indústria avança.';}}]},
    {id:'desastre', w:1.5, cond:a=>true, title:'Desastre natural', text:a=>`Um desastre devastou regiões de ${capName(a)}.`,
      ch:[{t:'Reconstruir com recursos próprios', d:'Custa 2 meses de receita (1 com Defesa Civil).', f:a=>{a.treasury-=a.inc*((a.bs.cnt.defesacivil||0)>0 ? 1 : 2); return 'Reconstrução em andamento.';}},
          {t:'Apelar por ajuda internacional', d:'−4 estabilidade (−2 com Defesa Civil), mas ganha 1 mês de receita.', f:a=>{a.stab-=((a.bs.cnt.defesacivil||0)>0 ? 2 : 4); a.treasury+=a.inc; return 'Ajuda chegou lentamente.';}}]},
    {id:'ameaca_golpe', w:2.5, cond:a=>a.stab<45 && a.gov!=='democracia', title:'Conspiração militar', text:a=>`Oficiais descontentes conspiram contra ${leaderName(a,'exec')}.`,
      ch:[{t:'Expurgar os conspiradores', d:'−8% do exército, +6 estabilidade.', f:a=>{scaleArmy(a,.92); a.stab+=6; a.leaders.defesa=genLeader(a,'defesa'); a.leaders.defesa.loyal=ri(65,95); return 'Expurgo concluído.';}},
          {t:'Comprar a lealdade dos generais', d:'Custa 2,5 meses de receita; lealdade militar sobe.', f:a=>{a.treasury-=a.inc*2.5; a.leaders.defesa.loyal=Math.min(100,a.leaders.defesa.loyal+25); return 'Os generais foram comprados.';}},
          {t:'Nada fazer', d:'Risco de golpe.', f:a=>{ if(rnd()<.4){ coup(a.id); return 'O golpe aconteceu!'; } return 'A conspiração se dissipou.'; }}]},
    {id:'refugiados', w:1, cond:a=>G.wars.some(w=>{ const adj=getAdj()[a.id]; return adj && (w.att.concat(w.def)).some(x=>adj.land.has(x)); }), title:'Onda de refugiados', text:a=>'Milhares fogem da guerra vizinha rumo à fronteira.',
      ch:[{t:'Acolher', d:'+1,5% pop. e custa 1 mês de receita; −3 estab. (−1 com Centro de acolhimento).', f:a=>{a.treasury-=a.inc; a.prov.forEach(p=>G.prov[p].pop*=1.015); a.stab-=((a.bs.cnt.acolhimento||0)>0 ? 1 : 3); return 'Refugiados acolhidos.';}},
          {t:'Fechar fronteiras', d:'+2 infâmia, +2 estabilidade.', f:a=>{a.infamy+=2; a.stab+=2; return 'Fronteiras fechadas.';}}]},
    {id:'vazamento', w:1, cond:a=>a.infamy>10, title:'Vazamento diplomático', text:a=>'Documentos secretos vazaram, expondo manobras do governo.',
      ch:[{t:'Negar tudo', d:'−1 infâmia mas −3 de aprovação.', f:a=>{a.infamy=Math.max(0,a.infamy-1); a.appr-=3; return 'Negado.';}},
          {t:'Pedir desculpas publicamente', d:'−6 infâmia, −3 estabilidade.', f:a=>{a.infamy=Math.max(0,a.infamy-6); a.stab-=3; return 'Desculpas oficiais.';}}]}
  ];
  function rollEvent(a){
    if (rnd() > .16) return;
    const ok = EVENTS.filter(e => e.cond(a));
    let tot = 0; ok.forEach(e => tot += e.w);
    let r = rnd()*tot, ev = ok[0];
    for (const e of ok){ r -= e.w; if (r<=0){ ev = e; break; } }
    if (!G.events[a.id]) G.events[a.id] = [];
    if (G.events[a.id].length < 3) G.events[a.id].push({type:'event', id:ev.id});
  }
  function resolveEvent(aid, idx, choice){
    const a = G.actors[aid]; const q = G.events[aid] && G.events[aid][idx]; if (!q) return '';
    if (q.type==='terms'){ resolveTerms(aid, idx, choice); return 'Termos de paz aplicados.'; }
    G.events[aid].splice(idx,1);
    const ev = EVENTS.find(e=>e.id===q.id); const res = ev.ch[choice].f(a); recalc(a); log(`${ev.title} em ${a.name}: ${res}`, 'event', [aid]); return res;
  }
  function eventInfo(aid, q){
    const a = G.actors[aid];
    if (q.type==='event'){ const ev = EVENTS.find(e=>e.id===q.id); return {title:ev.title, text:ev.text(a), choices:ev.ch.map(c=>({t:c.t,d:c.d}))}; }
    if (q.type==='terms'){
      const w = G.wars.find(x=>x.id===q.war); const t = G.actors[q.target];
      if (!w || !t) return null;
      return {title:`Vitória sobre ${t.name}!`, text:`Seus exércitos prevaleceram. Que termos de paz você impõe? (As províncias que você já tomou continuam suas.)`,
        choices:[{t:`Anexar o restante de ${t.name}`, d:'Todas as províncias restantes passam para você, junto com 40% das tropas. +4 infâmia.'},
                 {t:`Tornar ${t.name} vassalo`, d:'Mantém o país, que paga 20% da receita e segue você nas guerras.'},
                 {t:'Exigir reparações', d:'Recebe 11 meses de receita deles.'}]};
    }
    return null;
  }
  function resolveTerms(aid, idx, choice){
    const q = G.events[aid] && G.events[aid][idx]; if (!q) return;
    G.events[aid].splice(idx,1);
    const w = G.wars.find(x=>x.id===q.war); if (!w) return;
    applyTerms(w, choice===0 ? 'annex' : choice===1 ? 'vassal' : 'reparations');
  }

  /* ---------- IA ---------- */
  function aiThink(a){
    if (!G.actors[a.id]) return;
    const c = a.c || recalc(a);
    const ws = warsOf(a.id), atW = ws.length>0, threat = threatLevel(a);
    let tech = .06 + (GOVS[a.gov].tech>1.1?.03:0), inv = .12 - (atW?.05:0);
    if (a.treasury < 0){ tech *= .6; inv *= .7; }
    else if (a.treasury > c.inc*10 && a.stab>45) inv += .05;
    FISC.ai(a, atW);
    if (rnd() < .02){ const al = alliesOf(a.id).map(id => G.actors[id]).filter(x => x && !x.out && !(a.rpact||[]).includes(x.id)); if (al.length) researchPact(a.id, pick(al).id, true); }
    if (rnd() < .03 && !(a.cd.share > 0)){ const al = alliesOf(a.id).map(id => G.actors[id]).filter(x => x && !x.out); if (al.length){ const x = pick(al), c = TECHS.filter(T => a.techs && a.techs[T.id] && !techErr(x, T)); if (c.length) shareTech(a.id, x.id, pick(c).id); } }
    if (rnd() < .012 && a.treasury > a.inc*14){ const ids = Object.keys(PROGRAMS).filter(k => k!=='bio' && !progErr(a, k)); if (ids.length) startProgram(a.id, pick(ids)); }
    if (a.prgDone && a.prgDone.cyber && rnd() < .03){ const f = warsOf(a.id).length ? Object.values(G.actors).filter(x => !x.out && atWar(a.id, x.id)) : []; if (f.length) cyberAttack(a.id, pick(f).id); }
    if (!a.rtarget && rnd() < .15){ const ok = TECHS.filter(T => techErr(a,T) === ''); if (ok.length) a.rtarget = pick(ok).id; }
    if (!a.projq && a.treasury > c.inc*30 && rnd() < .02){ const ok = Object.keys(WONDERS).filter(k => !(a.proj && a.proj[k]) && techOK(a, WONDERS[k].tech, 'sci')); if (ok.length) startProject(a.id, pick(ok)); }
    if (a.treasury < -c.inc*3 && !(a.cd.loan>0)) takeLoan(a.id, 'fmi');
    if (!(a.cd.spy>0) && a.treasury > c.inc*2 && rnd() < .06){
      const foes = Object.values(G.actors).filter(x => !x.out && x.id!==a.id && !x.vassalOf && (atWar(a.id,x.id) || opinion(a.id,x.id) < -25 || (G.tension && G.tension[pk(a.id,x.id)])));
      if (foes.length){ const T = pick(foes); spyOp(a.id, T.id, pick(atWar(a.id,T.id) ? ['espionar','sabotar','protestos','rebeldes','espionar'] : ['espionar','propaganda','protestos','espionar'])); } }
    a.bud.mil = 0; a.bud.tech = clamp(tech,.02,.15); a.bud.inv = clamp(inv,.04,.2);
    if (a.cd.law<=0 && rnd()<.03){
      if (atW && !a.laws.conscricao && !a.laws.exercito_prof) setLaw(a.id,'conscricao',true,true);
      else if (atW && !a.laws.economia_guerra && a.ambition>.5) setLaw(a.id,'economia_guerra',true,true);
      else if (!atW && a.laws.economia_guerra) setLaw(a.id,'economia_guerra',false,true);
      else if (!a.laws.livre_comercio && !a.laws.protecionismo && rnd()<.4) setLaw(a.id,'livre_comercio',true,true);
      else if (a.stab<40 && !a.laws.previdencia) setLaw(a.id,'previdencia',true,true);
      else if (!a.laws.pesquisa && a.stab>50 && c.gpc>8000 && rnd()<.3) setLaw(a.id,'pesquisa',true,true);
      a.cd.law = 6;
    }
    if (a.stab<15 && a.cd.reform<=0 && rnd()<.03) changeGov(a.id, pick(['junta','republica','oligarquia','fascismo','comunismo','socialismo']), 'revolucao');
    if (a.treasury > c.inc*30 && a.stab>40 && rnd()<.004 && a.gov==='tribal') changeGov(a.id,'republica','reforma');
    aiBuild(a, atW, threat);
    aiTrain(a, atW, threat);
    ECO.ai(a); POL.ai(a);
    if (atW) MIL.aiMissiles(a);
    if (a.vassalOf) return;
    ws.forEach(w => { if (w.leadA===a.id||w.leadD===a.id){ const other = w.leadA===a.id ? w.leadD : w.leadA; const O = G.actors[other];
      if (O && O.human<0){ const e = peaceEval(a.id, other, w), e2 = peaceEval(other, a.id, w); if (e.ok && e2.ok){ log(`🕊️ ${a.name} e ${O.name} assinaram a paz.`, 'peace', [a.id,other]); endWar(w); } }
      else if (O && O.human>=0){ const e = peaceEval(a.id, other, w); if (e.ok && rnd()<.15 && !G.offers.some(o=>o.type==='peace'&&o.war===w.id)) G.offers.push({type:'peace', from:a.id, to:other, war:w.id, exp:G.turn+3}); } } });
    if (rnd() < .06 + a.ambition*.02) aiDiplomacy(a);
    aiWar(a);
    if (rnd() < .008 && a.cd.spy<=0) aiSpy(a);
    if ((a.mis.nuclear||0)>=1 && ws.length && rnd()<.02){ const w = ws[0]; const att = w.att.includes(a.id); const sc = att?w.score:-w.score; if (sc < -55 && a.ambition>.35){ const foe = att?w.leadD:w.leadA; if (G.actors[foe]) MIL.aiNuke(a, foe); } }
  }
  function aiBuild(a, atW, threat){
    const c = a.c; if (!c) return;
    if (a.treasury < c.inc*5 || rnd() > .35) return;
    const free = a.prov.filter(p => !G.prov[p].cq && G.prov[p].b.length < slotsOf(p));
    if (!free.length) return;
    const pid = pick(free);
    const have = t => a.bs.cnt[t]||0;
    let t = null; const r = rnd();
    if (r < .22 || (atW && r < .4)){
      const mil = [];
      if (have('quartel') < Math.max(2, a.prov.length*.4)) mil.push('quartel','quartel');
      if (a.tech>=3 && have('blindados') < 1+Math.floor(a.prov.length/8)) mil.push('blindados');
      if (a.tech>=4 && have('basearea') < 1+Math.floor(a.prov.length/10) && c.gpc>5000) mil.push('basearea');
      if (isCoast(pid) && a.tech>=3 && have('baseNaval') < 2 && c.gpc>4000) mil.push('baseNaval');
      if (a.tech>=5 && have('fabmissil') < 1 && c.gpc>9000) mil.push('fabmissil');
      if (have('recrutamento') < 2) mil.push('recrutamento');
      if (atW && have('antiaerea') < 2) mil.push('antiaerea');
      if (atW || threat>.5) mil.push('fortaleza','radar');
      if (have('academia') < 2 && c.gpc>8000) mil.push('academia');
      if (mil.length) t = pick(mil);
    } else if (r < .34){
      const gv = ['palacio','parlamento','tribunal','policia','inteligencia','embaixada','receita','propaganda'].filter(x => !canBuild(a.id,pid,x));
      if (gv.length) t = pick(gv);
    }
    if (!t && rnd() < .14){ const q = qualityIndex(a).sub, k = q.sau <= q.edu && q.sau <= q.amb ? 'hospital' : q.edu <= q.amb ? 'escola' : 'parque'; if (!canBuild(a.id,pid,k)) t = k; else if (!canBuild(a.id,pid,'moradia') && rnd() < .3) t = 'moradia'; }
    if (!t && rnd() < .3){ const need = ECO.neededIndustry(a); if (need && !canBuild(a.id,pid,need)) t = need; }
    if (!t){ const opts = BUILD_ORDER.filter(x => BUILDINGS[x].cat==='eco' && !canBuild(a.id,pid,x)); if (opts.length){ const w = []; opts.forEach(x => { const d = BUILDINGS[x]; const n = 1 + Math.round((d.fx.gdp||0)*10) + (d.res?3:0); for (let i=0;i<n;i++) w.push(x); }); t = pick(w); } }
    if (!t || canBuild(a.id,pid,t)) return;
    if (a.treasury - buildCost(a,pid,t) < c.inc*2) return;
    buildBuilding(a.id, pid, t);
  }
  function aiTrain(a, atW, threat){
    const c = a.c; if (!c) return;
    if (c.upkeep > c.inc*(atW?.30:.12)) return;
    const target = a.pts0*(1 + a.ambition*.6 + (atW?1.0:0) + threat*.3);
    if (c.pts >= target || c.pts >= c.manCap) return;
    let budget = (a.treasury - c.inc*(atW?1:3))*(atW?.5:.25);
    if (budget <= 0) return;
    const pref = atW ? ['inf','inf','mil','tnk','art','aa','heli','ftr','bmb','trn','htk','mar','gen','apc','td','spg','int','gdn','amc','cor'] : ['inf','inf','mil','tnk','art','aa','ftr','des','sub','amc','amc','gdn','frg','apc','int','cor','cor','heli'];
    for (let tries=0; tries<5 && budget>0; tries++){
      const t = pick(pref), U = UNITS[t];
      if (unitAvail(a, t)) continue;
      const cand = a.prov.filter(p => !canTrain(a.id,p,t,1));
      if (!cand.length) continue;
      const pid = pick(cand);
      const unit = trainCost(a, t, 1);
      const n = Math.max(1, Math.min(Math.floor(budget/unit), Math.max(1, Math.round(a.pts0*.1/U.pts))));
      if (unit > budget) continue;
      const r = trainUnit(a.id, pid, t, n); if (r.ok) budget -= r.cost;
    }
    // mísseis
    if (a.tech>=4 && a.treasury > c.inc*6 && rnd() < (atW?.3:.05)){
      const fab = a.prov.find(p => G.prov[p].b.includes('fabmissil'));
      if (fab){ const opts = MIS_ORDER.filter(m => m!=='nuclear' && !misAvail(a,m)); if (opts.length) makeMissile(a.id, fab, pick(opts), 1+Math.floor(rnd()*3)); }
    }
    // desbloqueios raros
    if (rnd() < .01 && a.treasury > c.inc*10){ const r = UNIT_ORDER.filter(t => UNITS[t].rare && !a.unl[t] && a.tech>=UNITS[t].tech && (!UNITS[t].only || UNITS[t].only.includes(a.cap))); if (r.length) unlockUnit(a.id, pick(r)); }
  }
  function threatLevel(a){
    const adj = getAdj()[a.id]; if (!adj) return 0;
    let t = 0; adj.land.forEach(n => { const N = G.actors[n]; if (!N) return; if (opinion(a.id,n)<-20 && power(N)>power(a)*.7) t += .5; });
    return Math.min(1.5, t);
  }
  function aiDiplomacy(a){
    const adj = getAdj()[a.id]; if (!adj) return;
    const pool = Array.from(adj.land).concat(Array.from(adj.sea));
    if (rnd()<.35) pool.push(pick(liveActors().map(x => x.id)));
    const t = pick(pool); if (!t || t===a.id || !G.actors[t]) return;
    const T = G.actors[t]; const type = pick(['trade','trade','nap','alliance']);
    if (atWar(a.id,t)) return;
    const e = diploEval(a.id,t,type), e2 = diploEval(t,a.id,type);
    if (!e.ok && !e2.ok) return;
    if (T.human>=0){ if (e.ok && !G.offers.some(o=>o.from===a.id&&o.to===t&&o.type===type)) G.offers.push({type, from:a.id, to:t, exp:G.turn+4}); return; }
    if (e.ok && e2.ok) addTreaty(type, a.id, t);
    if (opinion(a.id,t)<-50 && rnd()<.15 && !atWar(a.id,t)) sanction(a.id,t);
  }
  function aiWar(a){
    if (a.prep){
      if (--a.prep.left > 0) return;
      const t = a.prep.t; a.prep = null; if (!G.actors[t] || a.vassalOf || atWar(a.id, t) || canDeclare(a.id, t)) return; declareWar(a.id, t); return;
    }
    if (a.vassalOf || a.cd.war>0) return;
    const NM = a.nemOf && G.actors[a.nemOf] ? a.nemOf : null;
    const ws = warsOf(a.id), CO = G.coal && G.coal.on && G.coal.members.includes(a.id) ? G.coal : null, maxW = (a.ambition>.75 ? 2 : 1) + (CO ? 1 : 0) + (NM ? 1 : 0) + (hasMod('fogo') ? 1 : 0);
    if (ws.length >= maxW || G.turn < 6) return;
    if (rnd() > .0014 + a.ambition*.0045 + (a.goal ? .004 : 0) + (CO ? .02 : 0) + (NM ? .012 : 0) + (hasMod('fogo') ? .004 : 0)) return;
    const adj = getAdj()[a.id]; if (!adj) return;
    const cands = [], mine = power(a);
    const goalP = a.goal ? endingProgress(a.id) : null;
    const set = new Set(adj.land);
    if (a.ambition>.55 && a.prov.some(p => G.prov[p].g.some(g => g.o===a.id && g.t==='trn'))) adj.sea.forEach(x => set.add(x));
    if (CO && !set.has(CO.target) && G.actors[CO.target]) set.add(CO.target);
    if (NM && G.actors[NM]) set.add(NM);
    set.forEach(t => {
      const T = G.actors[t]; if (!T || t===a.id) return;
      if (canDeclare(a.id,t)) return;
      if (hasTr('alliance',a.id,t) && !(a.ambition>.8 && rnd()<.15)) return;
      if (hasTr('nap',a.id,t) && !(a.ambition>.6 && rnd()<.12)) return;
      let theirs = power(T)*1.18;
      alliesOf(t).forEach(x => { const X=G.actors[x]; if (X && !hasTr('alliance',a.id,x)) theirs += power(X)*.55; });
      for (const id in G.actors) if (G.actors[id].vassalOf===t) theirs += power(G.actors[id])*.5;
      let mine2 = mine; if (CO && t === CO.target) CO.members.forEach(x => { if (x !== a.id && G.actors[x]) mine2 += power(G.actors[x])*.45; });
      alliesOf(a.id).forEach(x => { const X = G.actors[x]; if (X && opinion(x,a.id)>40) mine2 += power(X)*.3; });
      if (reach(a.id,t)==='sea') mine2 *= .6;
      const ratio = mine2/Math.max(.01,theirs);
      if ((T.mis.nuclear||0)>=3 && ratio < 6) return;
      if (ratio < (t === NM ? 1.25 : CO && t === CO.target ? 1.15 : 2.1 - a.ambition*.45 - (G.heg && G.heg.id === t ? .35 : 0))) return;
      let wgt = ratio*(t === NM ? 4 : CO && t === CO.target ? 3 : G.heg && G.heg.id === t ? 1.6 : 1);
      if (goalP && goalP.missing && goalP.missing.some(cc => T.prov.some(pid => PM[pid].c===cc))) wgt *= 2.8;
      if (opinion(a.id,t) < -30) wgt *= 1.4;
      if (casusBelli(a.id,t)) wgt *= 1.5;
      if (T.infamy>25) wgt *= 1.3;
      if (GOVS[a.gov].lib>=.7 && !casusBelli(a.id,t)) wgt *= .3;
      cands.push({t, w:wgt});
    });
    if (!cands.length) return;
    let tot = 0; cands.forEach(c => tot += c.w);
    let r = rnd()*tot, ch = cands[0];
    for (const c of cands){ r -= c.w; if (r<=0){ ch = c; break; } }
    // fase de mobilização: as tropas se concentram alguns meses antes da declaração; aliados da IA coordenam a declaração
    a.prep = {t: ch.t, left: 2 + Math.floor(rnd()*3)};
    if (G.actors[ch.t].human >= 0) log(`⚠️ ${a.name} concentra tropas perto da sua fronteira. Uma declaração de guerra pode vir nos próximos meses.`, 'war', [a.id, ch.t], false);
    alliesOf(a.id).forEach(x => { const X = G.actors[x]; if (X && X.human < 0 && !X.prep && !X.vassalOf && !atWar(x, ch.t) && !hasTr('alliance', x, ch.t) && X.ambition > .4 && rnd() < .5) X.prep = {t: ch.t, left: a.prep.left + 1}; });
  }
  function aiSpy(a){
    const adj = getAdj()[a.id]; if (!adj) return;
    const rivals = Array.from(adj.land).concat(Array.from(adj.sea)).filter(t => G.actors[t] && opinion(a.id,t) < -15 && t!==a.vassalOf);
    if (a.nemOf && G.actors[a.nemOf] && !rivals.includes(a.nemOf)) rivals.push(a.nemOf, a.nemOf);
    if (!rivals.length) return;
    spyOp(a.id, pick(rivals), pick(['sabotar','protestos','espionar','protestos','golpe','rebeldes']));
  }
  const nukeStrike = (from, to) => MIL.aiNuke(G.actors[from], to);

  /* ---------- ações do jogador ---------- */
  const ACT = {
    mobilizar(a){ const cost=a.inc*1.5; if (a.cd.mob>0) return `Aguarde ${a.cd.mob} mês(es).`; if (a.treasury<cost) return `Custa ${fmt(cost)}.`;
      const n = Math.max(2, Math.round(a.c.pts*.08)); if (a.c.pts+n > a.c.manCap) return 'Limite de mão de obra.'; a.treasury-=cost; a.lastTrain=G.turn; { const Pq = G.prov[a.capP]; Pq.q.push({t:'mil', n:Math.round(n*1.5), left:2}); Pq.q.push({t:'inf', n:Math.round(n*.5), left:2}); } a.stab-=3; a.cd.mob=6; return `Mobilização decretada: milícias e infantaria ficam prontas na capital em 2 meses.`; },
    propaganda(a){ const cost=a.inc*1; if (a.treasury<cost) return `Custa ${fmt(cost)}.`; a.treasury-=cost; a.stab+=5; a.appr+=5; return 'Campanha publicitária: +5 estabilidade.'; },
    infra(a){ const cost=a.inc*3; if (a.treasury<cost) return `Custa ${fmt(cost)}.`; if (a.tm.some(t=>t.why==='Infraestrutura')) return 'Programa já em andamento.'; a.treasury-=cost; a.tm.push({k:'eco',v:.007,left:24,why:'Infraestrutura'}); return 'Obras: +0,7% crescimento por 2 anos.'; },
    expurgo(a){ if (a.leaders.defesa.loyal>=95) return 'Já são leais.'; const cost=a.inc*1.5; if (a.treasury<cost) return `Custa ${fmt(cost)}.`; a.treasury-=cost; a.leaders.defesa.loyal=Math.min(100,a.leaders.defesa.loyal+20); a.stab-=2; return 'Lealdade militar +20.'; },
    nuclear(a){ if ((a.mis.nuclear||0)>0 || a.unl.nuc) return 'Produza mísseis nucleares numa Fábrica de mísseis (tela de mísseis).';
      if (a.prgDone && a.prgDone.civnuke) return 'Incompatível com o programa de energia nuclear civil.'; if (a.prg && a.prg.civnuke) return 'Incompatível com o programa civil em andamento.';
      if (a.nprog>0) return `Programa em curso (${a.nprog} meses).`; if (!techOK(a,4,'mil')) return techMsg(4,'mil'); const cost=a.inc*8; if (a.treasury<cost) return `Custa ${fmt(cost)}.`; a.treasury-=cost; a.nprog=24; a.infamy+=6; return 'Programa nuclear iniciado (24 meses). Ao final você recebe 2 mísseis nucleares e um silo.'; },
    eleicao(a){ if (GOVS[a.gov].lib<.6) return 'Seu regime não tem eleições.'; const cost=a.inc*1.5; if (a.treasury<cost) return `Custa ${fmt(cost)}.`; a.treasury-=cost; a.appr+=8; return 'Campanha de popularidade: +8 de aprovação.'; },
    elec_antecip(a){ if (GOVS[a.gov].lib<.6) return 'Seu regime não tem eleições.'; a.nextElec = G.turn; return 'Eleições antecipadas convocadas para o próximo mês.'; },
    demitir(a, r){ if (!a.leaders[r] || r==='exec') return 'Não pode demitir.'; a.leaders[r] = genLeader(a,r); if (r==='leg'||r==='jud'){ if (GOVS[a.gov].lib<.6) a.leaders[r].loyal = ri(60,95); else a.stab -= 3; } return 'Novo titular nomeado.'; },
    subornar(a, r){ const cost=a.inc*1.2; if (a.treasury<cost) return `Custa ${fmt(cost)}.`; a.treasury-=cost; a.leaders[r].loyal=Math.min(100,a.leaders[r].loyal+25); a.tm.push({k:'corr',v:.02,left:12,why:'Suborno'}); return 'Lealdade +25 (corrupção sobe um pouco).'; },
    dissolver(a){ if (a.cd.reform>0) return 'Aguarde.'; const lib = GOVS[a.gov].lib; a.stab -= 4+lib*10; a.appr -= 3+lib*8; a.leaders.leg = genLeader(a,'leg'); a.leaders.leg.loyal = ri(65,95); a.cd.reform=6; return 'Parlamento dissolvido: novo corpo legislativo, mais leal.'; },
    aparelhar(a){ if (a.cd.reform>0) return 'Aguarde.'; const lib = GOVS[a.gov].lib; a.stab -= 2+lib*8; a.tm.push({k:'corr',v:.04,left:24,why:'Aparelhamento'}); a.leaders.jud = genLeader(a,'jud'); a.leaders.jud.loyal=ri(75,98); a.cd.reform=6; return 'Judiciário aparelhado: juiz leal nomeado.'; }
  };
  function doAction(aid, name, arg){ const a = G.actors[aid]; if (!a || !ACT[name]) return 'Ação inválida'; const r = ACT[name](a, arg); recalc(a); return r; }
  function setBudget(aid, key, v){
    const a = G.actors[aid]; if (!a) return; const cap = GOVS[a.gov].taxmax;
    if (key==='tax') FISC.setTotal(a, clamp(v, .05, cap), cap);
    else if (key.startsWith('tx.') && TAXES[key.slice(3)]) FISC.setRate(a, key.slice(3), v, cap);
    else if (key.startsWith('sp.') && SPENDS[key.slice(3)]) a.sp[key.slice(3)] = clamp(v, 0, SPENDS[key.slice(3)].max);
    else if (key==='cb.rate') a.cb.rate = clamp(v, 0, .25);
    else if (key==='cb.print') a.cb.print = clamp(v, 0, .3);
    else a.bud[key] = clamp(v, 0, .45);
    recalc(a);
  }
  function fiscalPreset(aid, p){ const a = G.actors[aid]; if (!a) return false; const ok = FISC.applyPreset(a, p, GOVS[a.gov].taxmax); recalc(a); return ok; }
  function massBuild(aid, t){
    const a = G.actors[aid]; let n = 0, spent = 0, last = '';
    for (const pid of a.prov.slice().sort((x,y)=>G.prov[y].gdp-G.prov[x].gdp)){
      if (canBuild(aid,pid,t)) continue;
      const r = buildBuilding(aid,pid,t);
      if (!r.ok){ last = r.msg; break; } n++; spent += r.cost;
    }
    recalc(a); return {n, spent, last};
  }

  /* ---------- turnos e jogadores ---------- */
  const findPlayerActor = i => { for (const id in G.actors) if (G.actors[id].human===i) return G.actors[id]; return null; };
  const curActor = () => findPlayerActor(G.cur);
  function endTurn(){
    if (G.over) return {done:true};
    let nxt = G.cur+1;
    while (nxt < G.players.length && !findPlayerActor(nxt)) nxt++;
    if (nxt < G.players.length){ G.cur = nxt; return {nextPlayer:true}; }
    simulateMonth();
    let f = 0; while (f < G.players.length && !findPlayerActor(f)) f++;
    G.cur = f < G.players.length ? f : 0;
    return {simulated:true};
  }
  const pendingFor = aid => { const a = G.actors[aid]; if (!a) return 0; return (G.events[aid]||[]).length + a.calls.length + G.offers.filter(o => o.to===aid).length; };
  function acceptOffer(idx){
    const o = G.offers[idx]; if (!o) return;
    G.offers.splice(idx,1);
    if (o.type==='deal'){ if (G.actors[o.from] && G.actors[o.to]){ G.deals.push(o.deal); log(`📦 Acordo de ${RESOURCES[o.deal.r].n} aceito.`, 'diplo', [o.from,o.to]); } return; }
    if (o.type==='peace'){ const w = G.wars.find(x=>x.id===o.war); if (w){ log(`🕊️ ${nm(w.leadA)} e ${nm(w.leadD)} assinaram a paz.`, 'peace', [w.leadA,w.leadD]); endWar(w); } return; }
    if (G.actors[o.from] && G.actors[o.to]) addTreaty(o.type, o.from, o.to);
  }
  function declineOffer(idx){ const o = G.offers[idx]; if (!o) return; G.offers.splice(idx,1); if (o.type!=='peace') addOp(o.from,o.to,-3); }

  const serialize = () => JSON.stringify(G);
  function setGoal(aid, id){ const a = G.actors[aid]; if (!a) return {ok:false, msg:''}; a.goal = id; return {ok:true, msg:'Novo objetivo definido.'}; }
  function setAuto(aid, v){ const a = G.actors[aid]; if (a) a.autoTrade = !!v; return {ok:true, msg:''}; }
  function loadState(str){ return deserialize(str); }
  function applyPatch(p){
    const SEP = '\u0001';
    for (const k in p.set){ const v = JSON.parse(p.set[k]), i = k.indexOf(SEP);
      if (i < 0) G[k] = v;
      else { const t = k.slice(0,i), id = k.slice(i+1); if (!G[t]) G[t] = {}; if (t==='actors' && G.actors[id]){ v.c = G.actors[id].c; v.bs = G.actors[id].bs; } G[t][id] = v; } }
    for (const k of (p.del||[])){ const i = k.indexOf(SEP); if (i < 0) delete G[k]; else if (G[k.slice(0,i)]) delete G[k.slice(0,i)][k.slice(i+1)]; }
  }
  function deserialize(s){ const g = JSON.parse(s); if (!g || !g.sea || !g.prov) return false; G = g; ADJ = null; recalcAll(); return true; }
  function save(){ try { localStorage.setItem('geopolitica_save9', JSON.stringify(G)); return true; } catch(e){ return false; } }
  function load(){ try { const s = localStorage.getItem('geopolitica_save9'); if (!s) return false; G = JSON.parse(s); if (!G.sea) return false; ADJ = null; recalcAll(); return true; } catch(e){ return false; } }
  function hasSave(){ try { return !!localStorage.getItem('geopolitica_save9'); } catch(e){ return false; } }

  const I_ = {EVENTS, destroyBuilding, coup, gAdd, gCount, gTake, scan, scaleArmy, log, transferProv, removeActor, recalc, addOp, declareWar, pick, ri, clamp, setAdjDirty:()=>{ADJ=null;}, rndf:()=>rnd()};
  return {
    _i: I_,
    get G(){ return G; }, CM, IDS, PM, BYC, COAST, newGame, simulateMonth, endTurn, save, load, hasSave,
    fmt, fmtPop, clamp, nm, opinion, baseOp, mods, recalc, recalcAll, power, actorGdp, worldTotals, ctlProvs, ctlCountries, endingProgress, endingsFor, endingDef, checkEndings, randomGoalFor,
    diploEval, proposeTreaty, breakTreaty, sanction, liftSanction, sendAid, makeVassal, hasTr, alliesOf, atWar, warsOf, getAdj, reach,
    casusBelli, canDeclare, declareWar, answerCall, manualPeace, applyTerms, spyOp, SPY, nukeStrike, coupRisk,
    PROGRAMS, progErr, startProgram, cyberAttack, bioStrike, askTech, researchPact, shareTech, rpParts, worldTech, intel, techCostFor, techCount, techOK, qualityIndex, riskMult, peopleQ, inCoal, MODS, hasMod, seasonW, isNem, setResearch, rpGain, techErr, takeLoan, upgradeUnits, upgradeUnitCost, mergeStacks, rush, setSpec, setAutoRef, startProject, lawChance, setLaw, changeGov, doAction, setBudget, fiscalPreset, setGoal, setAuto, loadState, applyPatch, ensurePool, appoint, swapRoles, refreshPool, fitScore, roleFx, ROLE_FIT, leaderName, titleOf, genLeader, eventInfo, resolveEvent, resolveTerms, pendingFor, acceptOffer, declineOffer,
    curActor, findPlayerActor, annex, secede, colorOf, log, tradeN, sanctionedBy, addOp, rnd,
    blv, canUpgrade, upgradeCost, upgradeBuilding, prospect, remFor, slotsOf, pmult, buildCost, canBuild, buildBuilding, demolish, trainCost, canTrain, trainUnit, disband, massBuild, planMove, moveTargets, moveUnits, gCount, isHostile, isFriendly, pdist, scan, transferProv, ppNow,
    unitAvail, unlockUnit, unlockCost, misAvail, misCost, canMakeMissile, makeMissile, unlockMissile, docCost, matFor,
    TECH_K, TECH_EXP, majors, CRISES, serialize, deserialize, liveActors, inPlay, playIds, regionIds, ZM, PZ, ZIDS, STR, zoneAt, stabParts, isZone, isCoast, lxy, LOC, lname, allLocs, canEnter, resOk,
    get ADJ(){ return ADJ; }
  };
})();
Game.I = {get G(){ return Game.G; }};
if (typeof module !== 'undefined') module.exports = Game;
