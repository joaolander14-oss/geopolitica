'use strict';
/* ===== Interface do modo online: sala, lobby, barra de turno e chat ===== */
const NETUI = (function(){
  const $ = (s, r) => (r||document).querySelector(s);
  const ov = document.createElement('div'); ov.id = 'netov'; document.body.appendChild(ov);
  const bar = document.createElement('div'); bar.id = 'netbar'; document.body.appendChild(bar);
  const chatBox = document.createElement('div'); chatBox.id = 'netchat'; document.body.appendChild(chatBox);
  const N = {screen:'menu', local:false, name:localStorage.getItem('sm_name') || '', code:'', err:'', busy:false, chatOpen:false, unread:0};
  const CM = Game.CM, esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const ST = NET.S;

  function open(code){
    N.screen = 'menu'; N.err = ''; if (code) N.code = code; render(); ov.classList.add('show');
  }
  function close(){ ov.classList.remove('show'); ov.innerHTML = ''; }
  function countries(region){ const ids = [...Game.regionIds(region)]; return ids.filter(id => CM[id]).sort((a,b) => CM[a].name.localeCompare(CM[b].name,'pt')); }

  function render(){
    if (N.screen === 'menu') return renderMenu();
    renderLobby();
  }
  function renderMenu(){
    ov.innerHTML = `<div class="modal netm"><h2>🌐 Jogar online</h2>
      <p class="muted small">Um jogador cria a sala e passa o <b>código</b> aos amigos (até 4 jogadores). Todos jogam ao mesmo tempo: o mês avança quando todos terminam o turno. Quem desconectar é substituído pela IA.</p>
      <div class="row"><label>Seu nome:</label><input id="nName" class="grow" maxlength="18" value="${esc(N.name)}" placeholder="Jogador"></div>
      <div class="row"><label><input type="checkbox" id="nLocal" ${N.local?'checked':''}> Teste local (duas abas deste navegador, sem internet)</label></div>
      <button class="choice primary" id="nHost">🏠 Criar sala<small>Você é o anfitrião: a simulação roda no seu navegador.</small></button>
      <div class="row"><input id="nCode" class="grow" maxlength="5" placeholder="CÓDIGO" value="${esc(N.code)}" style="text-transform:uppercase;letter-spacing:4px;font-weight:700"><button class="choice" id="nJoin" style="flex:0 0 auto">🚪 Entrar</button></div>
      ${N.err ? `<div class="bad small">${esc(N.err)}</div>` : ''}${N.busy ? '<div class="muted small">⏳ Conectando…</div>' : ''}
      <button class="choice" id="nBack">⬅ Voltar</button></div>`;
    $('#nBack').onclick = () => { close(); showMainMenu(); };
    $('#nHost').onclick = async () => { grab(); N.busy = true; N.err = ''; renderMenu(); try { await NET.host({name:N.name, local:N.local}); N.screen = 'lobby'; N.busy = false; render(); } catch(e){ N.busy = false; N.err = e.message || String(e); renderMenu(); } };
    $('#nJoin').onclick = async () => { grab(); if (N.code.length < 4){ N.err = 'Digite o código da sala.'; return renderMenu(); } N.busy = true; N.err = ''; renderMenu();
      try { await NET.join({name:N.name, code:N.code, local:N.local}); N.screen = 'lobby'; N.busy = false; render(); } catch(e){ N.busy = false; N.err = e.message || String(e); renderMenu(); } };
  }
  function grab(){ const n = $('#nName'), c = $('#nCode'), l = $('#nLocal'); if (n){ N.name = n.value.trim() || 'Jogador'; localStorage.setItem('sm_name', N.name); } if (c) N.code = c.value.trim().toUpperCase(); if (l) N.local = l.checked; }
  function showMainMenu(){ const b = document.querySelector('#bMenu'); if (b) b.click(); }

  function renderLobby(){
    const host = NET.role() === 'host', L = ST.lobby, ps = ST.players, mine = ps[ST.idx] || ps[0] || {};
    const taken = new Set(ps.filter(p => p !== mine).map(p => p.cid).filter(Boolean));
    const list = countries(L.region);
    const gl = mine.cid ? Game.endingsFor(mine.cid, L.region) : [];
    const link = location.origin + location.pathname + '?sala=' + ST.code + (N.local ? '&local=1' : '');
    ov.innerHTML = `<div class="modal netm"><h2>🌐 Sala <span class="gold" style="letter-spacing:4px">${ST.code}</span></h2>
      <div class="small muted">${host ? 'Passe o código (ou o link) aos amigos. ' : 'Aguardando o anfitrião iniciar. '}${N.local?'<b>Modo teste local</b>: abra outra aba e escolha “Entrar”.':''}</div>
      ${host ? `<div class="row"><input class="grow" readonly value="${link}" id="nLink" style="font-size:11px"><button class="small" id="nCopy">Copiar link</button></div>` : ''}
      <div class="row"><label>🗺️ Mapa:</label>${host ? `<select id="lReg" class="grow">${Object.keys(REGIONS).map(k=>`<option value="${k}" ${k===L.region?'selected':''}>${REGIONS[k].n} (${Game.regionIds(k).size})</option>`).join('')}</select>` : `<b>${REGIONS[L.region] ? REGIONS[L.region].n : L.region}</b>`}</div>
      <div class="row"><label>🤖 Bots com objetivo:</label>${host ? `<select id="lBot">${[0,3,5,7,10,15].map(n=>`<option ${n===L.nBot?'selected':''}>${n}</option>`).join('')}</select>` : `<b>${L.nBot}</b>`}</div>
      <h3>Jogadores (${ps.length}/4)</h3>
      ${ps.map((p,i) => `<div class="pl"><b>${esc(p.name)}</b> ${p.host?'<span class="gold small">· anfitrião</span>':''}${i===ST.idx||(host&&i===0)?' <span class="small ok">· você</span>':''} <span class="small ${p.connected?'ok':'bad'}">${p.connected?'●':'○ desconectado'}</span>
        <div class="small">${p.cid ? '🏳️ '+esc(CM[p.cid].name) : '<span class="muted">escolhendo país…</span>'}${p.goal ? ' · 🏆 '+esc((Game.endingDef(p.goal)||{}).nome||'') : ''}</div></div>`).join('')}
      <h3>Sua nação</h3>
      <select id="lCid" class="grow" style="width:100%"><option value="">— escolha um país —</option>${list.map(id => `<option value="${id}" ${id===mine.cid?'selected':''} ${taken.has(id)?'disabled':''}>${CM[id].name}${taken.has(id)?' (ocupado)':''}</option>`).join('')}</select>
      ${gl.length ? `<select id="lGoal" style="width:100%;margin-top:6px">${gl.map(e => `<option value="${e.id}" ${e.id===mine.goal?'selected':''}>🏆 ${e.nome}</option>`).join('')}</select>` : ''}
      <div class="row" style="margin-top:12px">${host ? `<button class="primary" id="lGo">▶ Iniciar partida</button>` : '<span class="muted small">O anfitrião inicia a partida.</span>'}<button id="lLeave">Sair da sala</button></div>
      <div class="bad small" id="lErr">${esc(N.err||'')}</div>
      <div class="chatmini"><div id="lChat">${ST.chat.slice(-8).map(m => `<div><b>${esc(m.from)}:</b> ${esc(m.text)}</div>`).join('')}</div><div class="row"><input id="lChatIn" class="grow" maxlength="200" placeholder="Conversar…"><button class="small" id="lChatSend">Enviar</button></div></div></div>`;
    const sel = $('#lCid'), g = $('#lGoal');
    sel.onchange = () => { N.err = ''; NET.setPick(sel.value || null, null); };
    if (g) g.onchange = () => NET.setPick(sel.value || null, g.value);
    if (mine.cid && !mine.goal && gl.length) NET.setPick(mine.cid, gl[0].id);
    if (host){ $('#lReg').onchange = e => { ps.forEach(p => { p.cid = null; p.goal = null; }); NET.setLobby({region:e.target.value}); };
      $('#lBot').onchange = e => NET.setLobby({nBot:+e.target.value});
      $('#lGo').onclick = () => { const r = NET.hostStart(); if (!r.ok){ N.err = r.msg; $('#lErr').textContent = r.msg; } };
      $('#nCopy').onclick = () => { const i = $('#nLink'); i.select(); try { navigator.clipboard.writeText(i.value); } catch(e){ document.execCommand('copy'); } $('#nCopy').textContent = 'Copiado!'; }; }
    $('#lLeave').onclick = () => { NET.leave(true); close(); bar.style.display = 'none'; showMainMenu(); };
    const send = () => { const i = $('#lChatIn'); NET.chat(i.value); i.value = ''; };
    $('#lChatSend').onclick = send; $('#lChatIn').onkeydown = e => { if (e.key === 'Enter') send(); };
  }

  /* ----- barra durante a partida ----- */
  function renderBar(){
    if (!NET.isOn()){ bar.style.display = 'none'; chatBox.style.display = 'none'; return; }
    const w = NET.role()==='host' ? NET.waiting() : (ST.waitList || []), host = NET.role()==='host', mine = host ? !!ST.ready.H : !!ST.me.ready;
    bar.style.display = 'flex';
    const chips = (ST.players||[]).map(p => `<span title="${p.connected===false?'desconectado: controlado pela IA':'online'}" class="${p.connected===false?'bad':'ok'}">${p.connected===false?'🤖':'🟢'} ${esc(p.name)}${p.cid&&CM[p.cid]?' ('+esc(CM[p.cid].name)+')':''}</span>`).join(' ');
    bar.innerHTML = `<span>🌐 <b>${ST.code}</b></span><span style="display:flex;gap:8px;flex-wrap:wrap">${chips}</span><span class="${w.length?'muted':'ok'}">${w.length ? '⏳ aguardando: '+w.map(esc).join(', ') : '✔ todos prontos'}</span>
      ${host && w.length && mine ? '<button class="small" id="nbForce" title="Avança o mês mesmo sem os demais">Avançar mesmo assim</button>' : ''}
      <button class="small" id="nbChat">💬${N.unread?' <b class="bad">'+N.unread+'</b>':''}</button><button class="small" id="nbLeave">Sair</button>`;
    const f = $('#nbForce'); if (f) f.onclick = () => NET.forceAdvance();
    $('#nbChat').onclick = () => { N.chatOpen = !N.chatOpen; N.unread = 0; renderChat(); renderBar(); };
    $('#nbLeave').onclick = () => { if (confirm('Sair da partida online?')){ NET.leave(true); bar.style.display = 'none'; chatBox.style.display = 'none'; location.reload(); } };
  }
  function renderChat(){
    chatBox.style.display = N.chatOpen && NET.isOn() ? 'block' : 'none'; if (!N.chatOpen) return;
    chatBox.innerHTML = `<div class="cl">${ST.chat.slice(-30).map(m => `<div><b>${esc(m.from)}:</b> ${esc(m.text)}</div>`).join('')}</div><div class="row"><input id="cIn" class="grow" maxlength="200" placeholder="Mensagem…"><button class="small" id="cSend">➤</button></div>`;
    const cl = chatBox.querySelector('.cl'); cl.scrollTop = cl.scrollHeight;
    const send = () => { const i = $('#cIn'); NET.chat(i.value); i.value = ''; i.focus(); };
    $('#cSend').onclick = send; $('#cIn').onkeydown = e => { if (e.key === 'Enter') send(); };
  }

  NET.hooks.onLobby = () => { if (ov.classList.contains('show') && N.screen === 'lobby') renderLobby(); };
  NET.hooks.onStart = idx => { close(); UI.enterOnline(idx); renderBar(); };
  NET.hooks.onChange = o => { UI.onNetChange(o); renderBar(); };
  NET.hooks.onRemote = (fn, res) => { UI.onRemote(fn, res); if (fn === 'lobby'){ N.err = res.msg; if (N.screen==='lobby' && ov.classList.contains('show')) renderLobby(); } };
  NET.hooks.onChat = m => { if (ov.classList.contains('show') && N.screen==='lobby'){ const c = $('#lChat'); if (c){ c.insertAdjacentHTML('beforeend', `<div><b>${esc(m.from)}:</b> ${esc(m.text)}</div>`); c.scrollTop = c.scrollHeight; } }
    if (NET.isOn()){ if (!N.chatOpen) N.unread++; UI.toast('💬 '+m.from+': '+m.text, 3000); renderChat(); renderBar(); } };
  NET.hooks.onClose = msg => { if (msg){ N.err = msg; UI.toast(msg, 6000); } if (NET.isOn()){ alert((msg||'Conexão encerrada.')+'\nA página será recarregada.'); location.reload(); } else { N.screen = 'menu'; open(); } };

  /* link ?sala=CODE */
  const q = new URLSearchParams(location.search);
  if (q.get('sala')){ N.code = q.get('sala').toUpperCase(); N.local = q.get('local') === '1'; setTimeout(() => open(N.code), 400); }
  return {open, close};
})();
