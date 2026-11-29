'use strict';
/* ===== Modo online (v4): anfitrião autoritativo, clientes enviam comandos (RPC) e recebem diferenças do estado =====
   Transportes: PeerJS (internet, sala por código) ou BroadcastChannel (duas abas do mesmo navegador — testes). */
const NET = (() => {
  const SEP = '\u0001';
  const MUT = {
    Game:['appoint','swapRoles','refreshPool','setBudget','fiscalPreset','buildBuilding','massBuild','demolish','upgradeBuilding','trainUnit','disband','unlockUnit','unlockMissile','makeMissile','moveUnits',
      'declareWar','proposeTreaty','breakTreaty','sanction','liftSanction','sendAid','spyOp','setLaw','changeGov','doAction','resolveEvent','manualPeace','acceptOffer','declineOffer','answerCall','prospect','setGoal','setAuto','takeLoan','upgradeUnits','mergeStacks','rush','setSpec','setAutoRef','startProject','setResearch','researchPact','shareTech','startProgram','cyberAttack','bioStrike','askTech'],
    MIL:['bombard','combinedAttack','launch'],
    ECO:['buy','sell','cancelDeal','createCartel','embargo','joinCartel','leaveCartel','liftEmbargo','proposeDeal'],
    POL:['moveParty','setDoctrine','setPolicy']
  };
  const PREDICT = {'Game.setBudget':1, 'Game.fiscalPreset':1};
  const STRING_RET = {'Game.doAction':1};
  const DEEP = new Set(['actors','prov','sea','op','stat','events']);
  const SKIP = new Set(['cur','rs','_maj','_majT']);
  const NS = () => ({Game, MIL, ECO, POL});
  const S = {role:null, on:false, code:'', T:null, me:{name:'Jogador', token:null}, players:[], idx:-1, lobby:{region:'mundo', nBot:5}, ready:{}, pending:{}, seq:0, snap:null,
    chat:[], last:new Map(), sendQ:Promise.resolve(), inQ:Promise.resolve(), asm:{}, orig:{}, started:false, localOnly:false, status:''};
  const hooks = {};   // onLobby, onStart, onChange, onRemote, onChat, onStatus, onClose
  const emit = (k, ...a) => { try { hooks[k] && hooks[k](...a); } catch(e){ console.error('NET hook', k, e); } };
  const rid = n => Array.from({length:n}, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random()*32)]).join('');

  /* ---------- compressão ---------- */
  async function gz(str){
    if (typeof CompressionStream === 'undefined') return {z:0, d:str};
    const cs = new CompressionStream('gzip'), w = cs.writable.getWriter(); w.write(new TextEncoder().encode(str)); w.close();
    const buf = new Uint8Array(await new Response(cs.readable).arrayBuffer()); let b = '';
    for (let i=0; i<buf.length; i+=0x8000) b += String.fromCharCode.apply(null, buf.subarray(i, i+0x8000));
    return {z:1, d:btoa(b)};
  }
  async function ungz(o){
    if (!o.z) return o.d;
    const bin = atob(o.d), u = new Uint8Array(bin.length); for (let i=0;i<bin.length;i++) u[i] = bin.charCodeAt(i);
    const ds = new DecompressionStream('gzip'), w = ds.writable.getWriter(); w.write(u); w.close();
    return await new Response(ds.readable).text();
  }

  /* ---------- transportes ---------- */
  const CH = 9000;
  function wireSend(raw, to, msg){           // raw(to, wireObj)
    const s = JSON.stringify(msg);
    if (s.length <= CH){ raw(to, msg); return; }
    const id = Math.random().toString(36).slice(2), n = Math.ceil(s.length/CH);
    for (let i=0;i<n;i++) raw(to, {t:'~', id, i, n, d:s.slice(i*CH, (i+1)*CH)});
  }
  function wireRecv(from, w, deliver){
    if (w.t !== '~'){ deliver(from, w); return; }
    const a = S.asm[w.id] || (S.asm[w.id] = {n:w.n, p:[], c:0}); if (a.p[w.i] === undefined){ a.p[w.i] = w.d; a.c++; }
    if (a.c === a.n){ delete S.asm[w.id]; deliver(from, JSON.parse(a.p.join(''))); }
  }
  function localT(code, host, deliver){
    const bc = new BroadcastChannel('soberania-'+code), id = host ? 'H' : 'c'+rid(6), T = {id, kind:'local'};
    const raw = (to, m) => bc.postMessage({to, from:id, m});
    T.send = (to, m) => wireSend(raw, to, m);
    T.bcast = m => wireSend(raw, '*', m);
    bc.onmessage = e => { const d = e.data; if (d.from === id) return; if (d.to !== '*' && d.to !== id) return;
      if (host && d.m && d.m.t === 'hello' && !T.known) T.known = {};
      if (host && d.m && d.m.t === 'bye'){ hooks._left && hooks._left(d.from); return; }
      wireRecv(d.from, d.m, deliver); };
    T.close = () => { try { if (!host) raw('H', {t:'bye'}); bc.close(); } catch(e){} };
    return T;
  }
  function peerT(code, host, deliver, onOpen, onLeft, onFail){
    const T = {kind:'peer', conns:{}};
    const wrap = c => { T.conns[c.peer] = c; c.on('data', d => wireRecv(c.peer, d, deliver)); c.on('close', () => { delete T.conns[c.peer]; onLeft && onLeft(c.peer); }); c.on('error', () => {}); };
    const peer = host ? new Peer('soberania-'+code) : new Peer();
    T.peer = peer; T.id = host ? 'H' : null;
    peer.on('error', e => { onFail && onFail(e); });
    if (host){
      peer.on('open', () => onOpen && onOpen());
      peer.on('connection', c => { c.on('open', () => { wrap(c); }); });
    } else {
      peer.on('open', () => { const c = peer.connect('soberania-'+code, {reliable:true, serialization:'json'}); c.on('open', () => { wrap(c); T.host = c; T.id = peer.id; onOpen && onOpen(); }); c.on('error', e => onFail && onFail(e)); });
    }
    T.send = (to, m) => { const c = host ? T.conns[to] : T.host; if (c && c.open) wireSend((t,x) => c.send(x), to, m); };
    T.bcast = m => { for (const k in T.conns) T.send(k, m); };
    T.close = () => { try { peer.destroy(); } catch(e){} };
    return T;
  }

  /* ---------- lobby (anfitrião) ---------- */
  const pubPlayers = () => S.players.map(p => ({name:p.name, cid:p.cid, goal:p.goal, host:!!p.host, connected:p.connected!==false}));
  function lobbyBroadcast(){
    if (S.role !== 'host' || S.started) { emit('onLobby'); return; }
    const base = {t:'lobby', code:S.code, region:S.lobby.region, nBot:S.lobby.nBot, players:pubPlayers()};
    S.players.forEach((p, i) => { if (!p.host) S.T.send(p.pid, Object.assign({you:i}, base)); });
    emit('onLobby');
  }
  function addPlayer(pid, name, token){
    let p = S.players.find(x => x.token && x.token === token);
    if (p){ p.pid = pid; p.connected = true; p.name = name || p.name; return p; }
    if (S.started) return null;
    if (S.players.length >= 4) return null;
    p = {pid, name:name || 'Jogador '+(S.players.length+1), cid:null, goal:null, token, connected:true}; S.players.push(p); return p;
  }
  function hostRecv(from, m){
    const p = S.players.find(x => x.pid === from);
    if (m.t === 'hello'){
      const q = addPlayer(from, (m.name||'').slice(0,18), m.token);
      if (!q){ S.T.send(from, {t:'full', started:S.started}); return; }
      if (S.started){ const i = S.players.indexOf(q), a = Game.G.actors[q.cid]; if (a){ a.human = i; }
        S.T.send(from, {t:'rejoin'}); sendFull(from, i); chatSys(q.name+' voltou ao jogo.'); }
      else chatSys(q.name+' entrou na sala.');
      lobbyBroadcast(); return;
    }
    if (!p) return;
    if (m.t === 'pick' && !S.started){ if (m.cid && S.players.some(x => x !== p && x.cid === m.cid)) { S.T.send(from, {t:'err', msg:'País já escolhido por outro jogador.'}); return; } p.cid = m.cid || null; p.goal = m.goal || null; lobbyBroadcast(); return; }
    if (m.t === 'ready' && S.started){ S.ready[from] = !!m.v; broadcastReady(); checkAdvance(); return; }
    if (m.t === 'chat'){ chatAll(p.name, String(m.text||'').slice(0,200)); return; }
    if (m.t === 'rpc'){ hostRpc(p, m); return; }
  }
  function hostLeft(pid){
    const p = S.players.find(x => x.pid === pid); if (!p) return;
    if (!S.started){ S.players = S.players.filter(x => x !== p); chatSys(p.name+' saiu da sala.'); lobbyBroadcast(); return; }
    p.connected = false; delete S.ready[pid]; const a = Game.G.actors[p.cid]; if (a) a.human = -1;   // a IA assume
    chatSys(p.name+' desconectou — a IA assumiu '+(a?a.name:'o país')+'.'); dirty(); broadcastReady(); checkAdvance();
  }
  function chatSys(text){ const m = {from:'🌐', text}; S.chat.push(m); emit('onChat', m); if (S.role==='host') S.T.bcast({t:'chat', from:'🌐', text}); }
  function chatAll(from, text){ if (!text) return; const m = {from, text}; S.chat.push(m); emit('onChat', m); if (S.role==='host') S.T.bcast({t:'chat', from, text}); }

  /* ---------- início ---------- */
  async function sendFull(to, idx){
    const str = Game.serialize(), pk = await gz(str);
    S.T.send(to, {t:'start', p:pk, idx});
  }
  function hostStart(){
    if (S.role !== 'host' || S.started) return {ok:false, msg:'Já iniciado.'};
    const ps = S.players; if (ps.some(p => !p.cid)) return {ok:false, msg:'Todos precisam escolher um país.'};
    if (new Set(ps.map(p => p.cid)).size !== ps.length) return {ok:false, msg:'Países repetidos.'};
    const nb = Math.min(S.lobby.nBot, Math.max(0, Game.regionIds(S.lobby.region).size - ps.length));
    Game.newGame({humans:ps.map((p,i) => ({cid:p.cid, goal:p.goal, name:p.name})), botGoals:nb, region:S.lobby.region});
    S.started = true; S.on = true; Game.G.cur = 0; S.idx = 0; S.ready = {};
    installHost(); S.last = snapshotParts();
    ps.forEach((p,i) => { if (!p.host) sendFull(p.pid, i); });
    emit('onStart', 0); broadcastReady(); return {ok:true};
  }

  /* ---------- diferenças do estado ---------- */
  function snapshotParts(){
    const G = Game.G, out = new Map();
    for (const k of Object.keys(G)){
      if (SKIP.has(k)) continue; const v = G[k];
      if (DEEP.has(k) && v && typeof v === 'object' && !Array.isArray(v)){
        for (const id of Object.keys(v)){ let x = v[id]; if (k==='actors' && x){ const {c, bs, ...r} = x; x = r; } out.set(k+SEP+id, JSON.stringify(x)); }
      } else out.set(k, JSON.stringify(v));
    }
    return out;
  }
  function computeDiff(){
    const cur = snapshotParts(), set = {}, del = []; let n = 0;
    for (const [k, v] of cur){ if (S.last.get(k) !== v){ set[k] = v; n++; } }
    for (const k of S.last.keys()) if (!cur.has(k)) del.push(k);
    S.last = cur; return n || del.length ? {set, del} : null;
  }
  let dirtyT = 0;
  function dirty(){ if (S.role !== 'host' || !S.started) return; clearTimeout(dirtyT); dirtyT = setTimeout(() => flush(false), 150); }
  function flush(sim){
    clearTimeout(dirtyT); if (S.role !== 'host' || !S.started) return Promise.resolve();
    const d = computeDiff(); if (!d && !sim) return S.sendQ;
    const body = JSON.stringify(d || {set:{}, del:[]});
    S.sendQ = S.sendQ.then(async () => { const pk = await gz(body); S.players.forEach(p => { if (!p.host && p.connected !== false) S.T.send(p.pid, {t:'diff', p:pk, sim:!!sim}); }); });
    return S.sendQ;
  }

  /* ---------- turno simultâneo ---------- */
  const humans = () => S.players.filter(p => p.connected !== false);
  function waiting(){ return humans().filter(p => !S.ready[p.host ? 'H' : p.pid]).map(p => p.name); }
  function broadcastReady(){ const w = waiting(); S.T.bcast({t:'rdy', w, pl:pubPlayers()}); emit('onChange', {ready:w}); }
  function checkAdvance(){ if (S.started && waiting().length === 0) advance(); }
  function advance(){
    if (!S.started || Game.G.over) return;
    S.ready = {}; Game.simulateMonth();
    flush(true).then(() => broadcastReady());
    emit('onChange', {sim:true, snap:S.snap}); S.snap = null; broadcastReady();
  }

  /* ---------- RPC ---------- */
  const decode = v => (v && typeof v === 'object' && v.$a) ? Game.G.actors[v.$a] : v;
  function hostRpc(p, m){
    const reply = res => flush(false).then(() => { S.T.send(p.pid, {t:'rpcr', id:m.id, fn:m.fn, res}); });
    const [ns, name] = String(m.fn).split('.');
    if (!MUT[ns] || !MUT[ns].includes(name)) return reply({ok:false, msg:'Comando inválido.'});
    const args = (m.args || []).map(decode), a0 = args[0];
    if (name === 'acceptOffer' || name === 'declineOffer'){ const o = Game.G.offers[+args[0]]; if (!o || o.to !== p.cid) return reply({ok:false, msg:'Proposta indisponível.'}); }
    else { const id = a0 && typeof a0 === 'object' ? a0.id : a0; if (id !== p.cid) return reply({ok:false, msg:'Você só pode agir pela sua nação.'}); }
    let res; try { res = S.orig[m.fn] ? S.orig[m.fn](...args) : NS()[ns][name](...args); } catch(e){ console.error(e); res = {ok:false, msg:'Erro no anfitrião: '+e.message}; }
    try { res = JSON.parse(JSON.stringify(res === undefined ? null : res)); } catch(e){ res = {ok:true}; }
    Game.recalc(Game.G.actors[p.cid]); reply(res);
  }
  const encode = v => (v && typeof v === 'object' && v.id && v.leaders && v.prov) ? {$a:v.id} : v;
  const placeholder = fn => STRING_RET[fn] ? '' : {ok:true, msg:'', pending:true, n:-1, spent:0, last:'', toString(){ return ''; }};
  const budgetBuf = {};
  function sendRpc(fn, args){
    if (fn === 'Game.setBudget'){ const k = args[0]+'|'+args[1]; budgetBuf[k] = args; clearTimeout(sendRpc.bt); sendRpc.bt = setTimeout(() => { for (const q in budgetBuf){ doSend('Game.setBudget', budgetBuf[q]); delete budgetBuf[q]; } }, 200); return; }
    doSend(fn, args);
  }
  function doSend(fn, args){ const id = ++S.seq; S.pending[id] = fn; S.T.send('H', {t:'rpc', id, fn, args:args.map(encode)}); }
  function installClient(){
    const ns = NS();
    for (const n in MUT) MUT[n].forEach(name => {
      const fn = n+'.'+name, o = ns[n][name]; if (!o || S.orig[fn]) return; S.orig[fn] = o;
      ns[n][name] = (...args) => { let local; if (PREDICT[fn]) local = o(...args); sendRpc(fn, args); return PREDICT[fn] ? local : placeholder(fn); };
    });
  }
  function installHost(){
    const ns = NS();
    for (const n in MUT) MUT[n].forEach(name => {
      const fn = n+'.'+name, o = ns[n][name]; if (!o || S.orig[fn]) return; S.orig[fn] = o;
      ns[n][name] = (...args) => { const r = o(...args); dirty(); return r; };
    });
  }
  function uninstall(){ const ns = NS(); for (const fn in S.orig){ const [n, name] = fn.split('.'); ns[n][name] = S.orig[fn]; } S.orig = {}; }

  /* ---------- cliente ---------- */
  async function clientRecv(from, m){
    if (m.t === 'lobby'){ S.code = m.code; S.lobby = {region:m.region, nBot:m.nBot}; S.players = m.players; S.idx = m.you; emit('onLobby'); return; }
    if (m.t === 'start'){
      const str = await ungz(m.p); Game.loadState(str); Game.G.cur = m.idx; S.idx = m.idx; S.started = true; S.on = true; installClient(); S.ready = {}; emit('onStart', m.idx); return; }
    if (m.t === 'rejoin'){ S.started = true; return; }
    if (m.t === 'diff'){
      const d = JSON.parse(await ungz(m.p)); if (m.sim) S.me.ready = false; Game.applyPatch(d); Game.recalcAll(); const snap = S.snap; if (m.sim) S.snap = null; emit('onChange', {sim:!!m.sim, snap}); return; }
    if (m.t === 'rdy'){ const old = S.players; S.players = m.pl || old; (m.pl||[]).forEach((p,i) => { if (old[i] && old[i].connected !== false && p.connected === false) emit('onChat', {from:'🌐', text:p.name+' caiu — a IA assumiu.'}); }); emit('onChange', {ready:m.w}); return; }
    if (m.t === 'rpcr'){ const fn = S.pending[m.id]; delete S.pending[m.id]; emit('onRemote', fn, m.res); return; }
    if (m.t === 'chat'){ const c = {from:m.from, text:m.text}; S.chat.push(c); emit('onChat', c); return; }
    if (m.t === 'err'){ emit('onRemote', 'lobby', {ok:false, msg:m.msg}); return; }
    if (m.t === 'full'){ emit('onClose', m.started ? 'A partida já começou.' : 'Sala cheia (máximo 4 jogadores).'); return; }
  }

  /* ---------- API ---------- */
  const deliver = (from, m) => { S.inQ = S.inQ.then(() => S.role === 'host' ? hostRecv(from, m) : clientRecv(from, m)).catch(e => console.error('NET', e)); };
  function token(){ try { let t = sessionStorage.getItem('sm_token'); if (!t){ t = rid(12); sessionStorage.setItem('sm_token', t); } return t; } catch(e){ return rid(12); } }
  function loadPeer(){
    return new Promise((res, rej) => { if (typeof Peer !== 'undefined') return res();
      const s = document.createElement('script'); s.src = 'assets/peerjs.min.js'; s.onload = () => res(); s.onerror = () => rej(new Error('Não foi possível carregar o PeerJS.')); document.head.appendChild(s); });
  }
  async function host(opts){
    leave(true); S.role = 'host'; S.me.name = (opts.name || 'Anfitrião').slice(0,18); S.me.token = token(); S.code = rid(5); S.players = [{pid:'H', name:S.me.name, cid:null, goal:null, host:true, connected:true, token:S.me.token}];
    S.lobby = {region:'mundo', nBot:5}; S.started = false; S.chat = []; S.idx = 0;
    if (opts.local){ S.T = localT(S.code, true, deliver); S.localOnly = true; hooks._left = hostLeft; emit('onLobby'); return {ok:true, code:S.code}; }
    await loadPeer();
    return new Promise((res, rej) => { S.T = peerT(S.code, true, deliver, () => { emit('onLobby'); res({ok:true, code:S.code}); }, hostLeft, e => rej(e)); });
  }
  async function join(opts){
    leave(true); S.role = 'client'; S.me.name = (opts.name || 'Jogador').slice(0,18); S.me.token = token(); S.code = String(opts.code||'').trim().toUpperCase(); S.started = false; S.chat = [];
    const hello = () => S.T.send(opts.local ? 'H' : 'H', {t:'hello', name:S.me.name, token:S.me.token});
    if (opts.local){ S.T = localT(S.code, false, deliver); S.localOnly = true; hello(); return {ok:true}; }
    await loadPeer();
    return new Promise((res, rej) => { let done = false; const to = setTimeout(() => { if (!done) rej(new Error('Sala não encontrada (tempo esgotado).')); }, 12000);
      S.T = peerT(S.code, false, (f, m) => deliver('H', m), () => { done = true; clearTimeout(to); S.T.send('H', {t:'hello', name:S.me.name, token:S.me.token}); res({ok:true}); },
        () => { if (S.on || S.started) emit('onClose', 'O anfitrião desconectou.'); }, e => { clearTimeout(to); rej(new Error(e && e.type==='peer-unavailable' ? 'Sala não encontrada.' : 'Falha de conexão: '+(e&&e.type||e))); }); });
  }
  function leave(silent){
    try { S.T && S.T.close(); } catch(e){}
    uninstall(); const was = S.on; S.T = null; S.role = null; S.on = false; S.started = false; S.players = []; S.ready = {}; S.pending = {}; S.last = new Map(); S.snap = null; S.idx = -1;
    document.body.classList.remove('online'); if (!silent && was) emit('onClose', '');
  }
  function setPick(cid, goal){
    if (S.role === 'host'){ const p = S.players[0]; if (cid && S.players.some(x => x !== p && x.cid === cid)){ emit('onRemote','lobby',{ok:false,msg:'País já escolhido por outro jogador.'}); return; } p.cid = cid || null; p.goal = goal || null; lobbyBroadcast(); }
    else if (S.T) S.T.send('H', {t:'pick', cid, goal});
  }
  function setLobby(o){ if (S.role !== 'host') return; Object.assign(S.lobby, o); lobbyBroadcast(); }
  function setName(n){ S.me.name = n; if (S.role==='host' && S.players[0]){ S.players[0].name = n; lobbyBroadcast(); } }
  function endTurn(snap){     // alterna "pronto"
    if (!S.started) return;
    const key = S.role === 'host' ? 'H' : S.idx, cur = S.role === 'host' ? !!S.ready.H : !!S.me.ready, v = !cur;
    if (v) S.snap = snap || null;
    if (S.role === 'host'){ S.ready.H = v; broadcastReady(); checkAdvance(); }
    else { S.me.ready = v; S.T.send('H', {t:'ready', v}); emit('onChange', {mine:v}); }
    return v;
  }
  function forceAdvance(){ if (S.role === 'host' && S.started) advance(); }
  function chat(text){ text = String(text||'').trim().slice(0,200); if (!text) return; if (S.role === 'host') chatAll(S.me.name, text); else S.T && S.T.send('H', {t:'chat', text}); }
  return {hooks, S, host, join, leave, setPick, setLobby, setName, hostStart, endTurn, forceAdvance, chat, flush, dirty, waiting, isOn:() => S.on, role:() => S.role, MUT,
    resetReady(){ S.me.ready = false; }};
})();
