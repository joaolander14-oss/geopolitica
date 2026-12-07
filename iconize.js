'use strict';
/* ===== Ícones SVG (game-icons.net, CC BY 3.0) coloridos por categoria + bandeiras (flag-icons, MIT) ===== */
const gi = (path, color, cls) => `<i class="gi gi-${path.split('/').pop().replace('.svg','')} ${cls||''}" style="--c:${color}"></i>`;
(function(){ // máscaras embutidas (data URI): funcionam em http e em file://
  if (typeof document === 'undefined') return;
  const st = document.createElement('style');
  st.textContent = Object.keys(GI_DATA).map(k => `.gi-${k}{-webkit-mask-image:url(data:image/svg+xml;base64,${GI_DATA[k]});mask-image:url(data:image/svg+xml;base64,${GI_DATA[k]})}`).join(String.fromCharCode(10));
  document.head.appendChild(st);
})();
const GI_COL = {
  unit:{L:'#8fd37a', A:'#7fb8ff', S:'#4aa3d8'}, build:{eco:'#e0b44a', ind:'#e68a3a', mil:'#ef5b52', gov:'#b995e0'},
  missile:'#ff8a5e', raw:'#d9c27a', ind:'#9fc3dd',
  terrain:{plan:'#9acd5a', mont:'#b9a690', flor:'#4fae63', dese:'#e0c26a', urb:'#a3aab8', art:'#cfe9f5'}
};
(function(){
  const set = (obj, grp, col) => { for (const k in obj){ const f = GI_FILES[grp][k]; obj[k].emo = obj[k].ico; if (f) obj[k].ico = gi(f, col(obj[k], k)); } };
  set(UNITS, 'u', u => GI_COL.unit[u.dom]);
  set(BUILDINGS, 'b', b => GI_COL.build[b.cat]);
  set(MISSILES, 'm', () => GI_COL.missile);
  set(RESOURCES, 'r', r => r.raw ? GI_COL.raw : GI_COL.ind);
  set(TERRAIN, 't', (t, k) => GI_COL.terrain[k]);
})();
const EVENT_COL = {protesto:'#e5584f', escandalo:'#e0b44a', petroleo:'#c9a24a', crise_fin:'#e0b44a', greve:'#e5584f', cientifico:'#7fd1ff', desastre:'#9fb0c0', ameaca_golpe:'#d9473f',
  refugiados:'#b9a690', vazamento:'#c0a0e0', terms:'#4fc27a', ending:'#e0b44a', over:'#e5584f', switch:'#7fb8ff', battle:'#ef5b52', nuke:'#ff8a5e', furacao:'#c9a15a', terremoto:'#c9a15a', inundacao:'#c9a15a', vulcao:'#c9a15a', seca:'#c9a15a', quebra_safra:'#c9a15a', epidemia:'#c9a15a', acid_mina:'#c9a15a', acid_ref:'#c9a15a', acid_nuc:'#c9a15a', desastre_ind:'#c9a15a', crise_habitacao:'#c9a15a', cupula:'#7fb8ff', mediacao:'#7fb8ff', tregua:'#7fb8ff', ultimato:'#7fb8ff', alianca_prop:'#7fb8ff', embaixador_exp:'#7fb8ff', visita_estado:'#7fb8ff', asilo:'#7fb8ff', livre_comercio:'#7fb8ff', sancao_coletiva:'#7fb8ff', ameaca_sancoes:'#7fb8ff', pacto_expira:'#7fb8ff', bolha:'#e5584f', crise_infl:'#e5584f', fuga_capital:'#e5584f', divida_reneg:'#e5584f', crise_energia:'#e5584f', privatizacao:'#e5584f', invest_estrangeiro:'#6fcf7f', boom_industrial:'#6fcf7f', novo_recurso:'#6fcf7f', renascimento:'#6fcf7f', ambientalista:'#6fcf7f', avanco_educ:'#6fcf7f', petroleo_uranio:'#6fcf7f', celebra_maravilha:'#6fcf7f', comando_dividido:'#d9473f', crime_guerra:'#d9473f', desercao:'#d9473f', golpe_frac:'#d9473f', ataque_surpresa:'#d9473f', acidente_base:'#d9473f', incidente_front:'#d9473f', mobiliza_geral:'#d9473f', arsenal:'#d9473f', guarnicao_rende:'#d9473f', resist_local:'#d9473f', sabotagem_ok:'#d9473f', motim:'#d9473f', assassinato:'#d9473f', agente_duplo:'#c0a0e0', decodificacao:'#c0a0e0', desconfianca:'#c0a0e0', rede_desmantelada:'#c0a0e0', vazamento_docs:'#c0a0e0', transparencia:'#c0a0e0', contrabando:'#c0a0e0', anistia:'#e0b44a', reforma_const:'#e0b44a', plebiscito:'#e0b44a', sucessao:'#e0b44a', heroi_guerra:'#e0b44a', veterano_gen:'#e0b44a', pro_democracia:'#e0b44a', partido_banido:'#e0b44a', objecao:'#e0b44a', ministro_demite:'#e0b44a', esc_gabinete:'#e0b44a', nepotismo:'#e0b44a', aniversario:'#e08a4f', festival:'#e08a4f', criminalidade:'#e08a4f', emigracao:'#e08a4f', greve_servidores:'#e08a4f', sep_cultural:'#e08a4f', ruptura:'#e08a4f'};
const hero = key => GI_FILES.e[key] ? `<div class="hero" style="--g:${EVENT_COL[key]||'#8aa'}">${gi(GI_FILES.e[key], EVENT_COL[key]||'#ddd', 'big')}</div>` : '';

/* emoji -> ícone SVG (game-icons): troca automática em todo texto exibido (modais, notícias, painéis) */
const EMO_MAP = {"🚫":["cancel","#e5584f"],"⛏":["mining-helmet","#b9a690"],"⚔":["crossed-swords","#e5584f"],"🏛":["greek-temple","#b995e0"],"🪖":["barbute","#8fd37a"],"🎯":["crosshair","#ef5b52"],"🚀":["rocket","#ff8a5e"],"🌐":["earth-america","#7fb8ff"],"🏗":["crane","#e68a3a"],"📦":["cardboard-box","#c9a24a"],"✔":["check-mark","#6fcf7f"],"🔬":["microscope","#7fd1ff"],"🏆":["trophy","#e0b44a"],"✖":["cancel","#e5584f"],"💰":["money-stack","#e0b44a"],"⚖":["scales","#c9d1d9"],"🛡":["shield","#7fb8ff"],"💥":["explosion-rays","#ff8a5e"],"☢":["radioactive","#e0e04a"],"🤝":["shaking-hands","#6fcf7f"],"⭐":["star-medal","#e0b44a"],"🌊":["wave-crest","#4aa3d8"],"🏭":["factory","#9fc3dd"],"🕵":["domino-mask","#c0a0e0"],"🚧":["barricade","#e0b44a"],"🕊":["peace-dove","#cfe9f5"],"🚩":["flying-flag","#e5584f"],"★":["star-formation","#e0b44a"],"🗳":["vote","#7fb8ff"],"🎖":["medal","#e0b44a"],"🚢":["cargo-ship","#4aa3d8"],"🗡":["plain-dagger","#c9d1d9"],"⚡":["power-lightning","#e0e04a"],"🛢":["oil-drum","#c9a24a"],"🧭":["compass","#c9a24a"],"🔥":["flame","#ff8a5e"],"🎓":["graduate-cap","#7fd1ff"],"⏳":["hourglass","#c9d1d9"],"🏥":["hospital-cross","#e5584f"],"🌾":["wheat","#e0c26a"],"🛰":["satellite","#9fc3dd"],"🔭":["telescope","#7fd1ff"],"💻":["laptop","#7fd1ff"],"🏦":["bank","#e0b44a"],"📈":["growth","#6fcf7f"],"📉":["arrow-dunk","#e5584f"],"✘":["cancel","#e5584f"],"❓":["uncertainty","#c9d1d9"],"🏰":["castle","#b9a690"],"👮":["police-officer-head","#7fb8ff"],"⛽":["fuel-tank","#c9a24a"],"🌍":["earth-africa-europe","#7fb8ff"],"🗺":["treasure-map","#c9a24a"],"🏴":["pirate-flag","#c9d1d9"],"🔓":["unlocking","#6fcf7f"],"👑":["crown","#e0b44a"],"📰":["newspaper","#c9d1d9"],"📡":["radar-dish","#9fc3dd"],"✈":["airplane","#7fb8ff"],"🟢":["plain-circle","#6fcf7f"],"🌳":["oak","#4fae63"],"🎭":["duality-mask","#c0a0e0"],"🔎":["magnifying-glass","#c9d1d9"],"✅":["check-mark","#6fcf7f"],"☣":["biohazard","#9acd5a"],"⚠":["exclamation","#e0b44a"],"📊":["chart","#7fd1ff"]};
(function(){
  if (typeof document === 'undefined') return;
  const keys = Object.keys(EMO_MAP), re = new RegExp('(' + keys.map(k => k).join('|') + ')\uFE0F?', 'g');
  const skip = n => { for (let p = n.parentNode; p; p = p.parentNode){ const t = p.nodeName; if (t==='SCRIPT'||t==='STYLE'||t==='TEXTAREA'||t==='INPUT'||t==='OPTION'||t==='TITLE'||t==='CANVAS'||(p.classList && p.classList.contains('noemo'))) return true; } return false; };
  function fix(root){
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = [];
    for (let n; (n = w.nextNode());) if (re.test(n.nodeValue)){ re.lastIndex = 0; if (!skip(n)) list.push(n); } else re.lastIndex = 0;
    list.forEach(n => {
      const frag = document.createDocumentFragment(), s = n.nodeValue; let last = 0, m; re.lastIndex = 0;
      while ((m = re.exec(s))){ if (m.index > last) frag.appendChild(document.createTextNode(s.slice(last, m.index)));
        const e = EMO_MAP[m[1]], i = document.createElement('i'); i.className = 'gi gi-x_' + e[0] + ' sm'; i.style.setProperty('--c', e[1]); frag.appendChild(i); last = m.index + m[0].length; }
      if (last < s.length) frag.appendChild(document.createTextNode(s.slice(last)));
      n.parentNode.replaceChild(frag, n);
    });
  }
  let busy = false;
  const mo = new MutationObserver(ms => { if (busy) return; busy = true; try { ms.forEach(m => m.addedNodes.forEach(nd => { if (nd.nodeType === 1) fix(nd); else if (nd.nodeType === 3 && nd.parentNode) fix(nd.parentNode); })); } finally { busy = false; } });
  const start = () => { fix(document.body); mo.observe(document.body, {childList:true, subtree:true}); };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
const flagUrl = id => FLAGS[id] ? 'assets/flags/'+FLAGS[id]+'.svg' : null;
const flagImg = (id, w) => flagUrl(id) ? `<img class="fl" src="${flagUrl(id)}" alt="" style="width:${w||20}px;height:${Math.round((w||20)*.75)}px">` : '';
