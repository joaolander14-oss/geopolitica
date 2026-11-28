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
  refugiados:'#b9a690', vazamento:'#c0a0e0', terms:'#4fc27a', ending:'#e0b44a', over:'#e5584f', switch:'#7fb8ff', battle:'#ef5b52', nuke:'#ff8a5e'};
const hero = key => GI_FILES.e[key] ? `<div class="hero" style="--g:${EVENT_COL[key]||'#8aa'}">${gi(GI_FILES.e[key], EVENT_COL[key]||'#ddd', 'big')}</div>` : '';
const flagUrl = id => FLAGS[id] ? 'assets/flags/'+FLAGS[id]+'.svg' : null;
const flagImg = (id, w) => flagUrl(id) ? `<img class="fl" src="${flagUrl(id)}" alt="" style="width:${w||20}px;height:${Math.round((w||20)*.75)}px">` : '';
