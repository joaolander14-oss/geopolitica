'use strict';
/* ===== v4: sistema fiscal — impostos, gastos por área, inflação/deflação e banco central ===== */
/* w = peso na arrecadação (fração do PIB por 100% de alíquota) · d = alíquota padrão · max = teto
   st = efeito na estabilidade por ponto de arrecadação · gr = efeito no crescimento anual · inf = pressão sobre preços */
const TAXES = {
  renda:   {n:'Imposto de renda',          ico:'👤', w:.55, d:.20, max:.60, st:-100, gr:-.10, inf:0,   d_:'Sobre salários. Rende muito, mas irrita o povo.'},
  empresa: {n:'Imposto sobre empresas',    ico:'🏭', w:.30, d:.20, max:.50, st:-25,  gr:-.20, inf:0,   d_:'Sobre lucros. Pouco impacto no humor, mas freia o investimento.'},
  consumo: {n:'Imposto sobre consumo (IVA)', ico:'🛒', w:.60, d:.12, max:.40, st:-80, gr:-.06, inf:.5,  d_:'Embutido nos preços: rende bem e empurra a inflação.'},
  comercio:{n:'Tarifas de importação',     ico:'🚢', w:.20, d:.10, max:.40, st:-20,  gr:-.12, inf:.4,  d_:'Protege a indústria local, mas encarece o que vem de fora.'},
  recursos:{n:'Royalties de recursos',     ico:'⛏️', w:.30, d:.10, max:.50, st:-15,  gr:-.06, inf:.1,  d_:'Cobrança sobre petróleo, minérios e agricultura.'},
  riqueza: {n:'Imposto sobre grandes fortunas', ico:'💎', w:.25, d:.04, max:.30, st:-10, gr:-.15, inf:0, d_:'Quase ninguém reclama, mas o capital foge e a economia sente.'}
};
/* d = fração da receita no padrão · fx por unidade de "atendimento" e (−1 corte total … +0,8 muito acima da necessidade) */
const SPENDS = {
  saude:       {n:'Saúde',                 ico:'🏥', d:.11, max:.30, need:1, fx:{st:5, ap:3, pop:.004, gr:.002}, d_:'Hospitais e vacinação: população saudável e feliz.'},
  educacao:    {n:'Educação',              ico:'🎓', d:.08, max:.25, need:1, fx:{st:1, tech:.08, gr:.004}, d_:'Escolas e universidades: tecnologia e crescimento.'},
  previdencia: {n:'Previdência e assistência', ico:'👵', d:.14, max:.35, need:1, fx:{st:6, ap:5}, d_:'Aposentadorias e auxílios: cortar é politicamente caro.'},
  seguranca:   {n:'Segurança pública',     ico:'👮', d:.06, max:.20, need:1, fx:{st:4, spydef:.05}, d_:'Polícia e prisões: ordem nas ruas.'},
  justica:     {n:'Justiça',               ico:'⚖️', d:.02, max:.10, need:1, fx:{st:1, corr:-.05, gr:.003}, d_:'Tribunais e ministério público: menos corrupção.'},
  cultura:     {n:'Cultura e esportes',    ico:'🎭', d:.01, max:.08, need:1, fx:{st:1, ap:3, dip:.02}, d_:'Soft power e orgulho nacional.'},
  agricultura: {n:'Agricultura',           ico:'🌾', d:.02, max:.12, need:1, fx:{food:.10, gr:.002}, d_:'Crédito rural e extensão: mais alimentos.'},
  energia:     {n:'Energia e transportes', ico:'⚡', d:.02, max:.12, need:1, fx:{prod:.04, gr:.004}, d_:'Rede elétrica, portos e ferrovias.'},
  ambiente:    {n:'Meio ambiente',         ico:'🌳', d:.01, max:.08, need:1, fx:{st:1, ap:2}, d_:'Parques e fiscalização: imagem interna e externa.'},
  habitacao:   {n:'Habitação',             ico:'🏘️', d:.03, max:.15, need:1, fx:{st:3, pop:.002}, d_:'Moradia popular e saneamento.'},
  diplomacia:  {n:'Diplomacia',            ico:'🕊️', d:.01, max:.08, need:1, fx:{dip:.06}, d_:'Embaixadas e missões: melhora a imagem lá fora.'},
  inteligencia:{n:'Inteligência',          ico:'🕵️', d:.01, max:.10, need:1, fx:{spydef:.10}, d_:'Contraespionagem e agências secretas.'},
  defesa_pd:   {n:'P&D militar',           ico:'🛰️', d:.02, max:.12, need:1, fx:{mil:.04, tech:.03}, d_:'Pesquisa de armas e doutrina.'},
  burocracia:  {n:'Burocracia e serviço público', ico:'🗂️', d:.04, max:.15, need:1, fx:{corr:-.05, inc:.03}, d_:'Máquina estatal eficiente arrecada melhor.'},
  subsidios:   {n:'Subsídios e controle de preços', ico:'🏷️', d:0, max:.15, need:0, fx:{st:2, gr:.005}, d_:'Segura os preços e ajuda a indústria. Alivia a inflação, mas pesa no caixa.'},
  ajuda:       {n:'Ajuda externa',         ico:'🤝', d:0, max:.10, need:0, fx:{dip:.04, infdecay:.15}, d_:'Dinheiro para países pobres: reduz sua infâmia e melhora relações.'}
};
const T_ORDER = Object.keys(TAXES), S_ORDER = Object.keys(SPENDS);
const FISC = (() => {
  const clamp = (v,a,b) => Math.max(a, Math.min(b, v));
  const F = {turn:0};
  F.total = a => T_ORDER.reduce((s,k) => s + TAXES[k].w*a.tx[k], 0);
  F.dK = (a,k) => TAXES[k].w*(a.tx[k]-TAXES[k].d);                  // desvio da arrecadação (fração do PIB)
  F.yieldF = a => { const t = F.total(a); return 1 - Math.max(0, t-.36)*1.4 - Math.max(0, a.tx.riqueza-.12)*.8; };   // curva de Laffer + fuga de capital
  F.pubTotal = a => S_ORDER.reduce((s,k) => s + a.sp[k], 0);
  F.need = (a,k) => {
    const U = SPENDS[k]; if (!U.need) return U.d;
    const gpc = a.c ? a.c.gpc : 20000;
    let n = U.d*(.95 + .1*Math.min(1, gpc/40000));
    if (k==='saude' || k==='previdencia') n *= 1 + Math.min(.2, F.turn*.0004);
    if (k==='seguranca' && a.stab < 40) n *= 1.2;
    if (k==='defesa_pd' && a.c && a.c.ws) n *= 1.3;
    return n;
  };
  F.e = (a,k) => { const U = SPENDS[k]; if (!U.need) return a.sp[k]/(U.max||.1); const r = a.sp[k]/Math.max(.001, F.need(a,k)); return r < 1 ? r-1 : Math.min(.8, 1-Math.exp(-(r-1)*1.5)); };
  F.ensure = a => {
    if (!a.tx){ const f = (a.tax||.3)/.302; a.tx = {}; T_ORDER.forEach(k => a.tx[k] = clamp(TAXES[k].d*f, 0, TAXES[k].max)); }
    if (!a.sp){ a.sp = {}; S_ORDER.forEach(k => a.sp[k] = SPENDS[k].d); }
    if (a.infl === undefined) a.infl = .02;
    if (!a.cb) a.cb = {rate:.04, print:0};
    a.tax = F.total(a);
  };
  F.setTotal = (a, t, cap) => {
    cap = cap || .6; t = Math.min(t, cap); let f = t/Math.max(.01, F.total(a));
    for (let i=0; i<4; i++){ T_ORDER.forEach(k => a.tx[k] = clamp(a.tx[k]*f, 0, TAXES[k].max)); const cur = F.total(a); if (Math.abs(cur-t) < .002) break; f = t/Math.max(.01, cur); }
    a.tax = F.total(a);
  };
  F.setRate = (a, k, v, cap) => {
    v = clamp(v, 0, TAXES[k].max); const others = F.total(a) - TAXES[k].w*a.tx[k];
    if (cap && others + TAXES[k].w*v > cap) v = Math.max(0, (cap-others)/TAXES[k].w);
    a.tx[k] = v; a.tax = F.total(a);
  };
  /* efeitos que entram em mods(): tudo menos estabilidade e crescimento (esses são listados à parte) */
  F.addMods = (a, m) => {
    if (!a.sp) return;
    for (const k of S_ORDER){ const U = SPENDS[k], e = F.e(a,k);
      for (const f in U.fx){ if (f==='st' || f==='gr') continue; const key = f==='ap' ? 'appr' : f; m[key] = (m[key]||0) + U.fx[f]*e; } }
    m.infl = (m.infl||0) + T_ORDER.reduce((s,k) => s + TAXES[k].inf*F.dK(a,k), 0);
  };
  F.stabParts = a => {
    const sp = S_ORDER.reduce((s,k) => s + (SPENDS[k].fx.st||0)*F.e(a,k), 0);
    const tx = T_ORDER.reduce((s,k) => s + TAXES[k].st*F.dK(a,k), 0);
    const i = a.infl, inf = -Math.max(0, i-.05)*50 - Math.max(0, i-.4)*60 + (i < -.005 ? i*60 : 0);
    return [['Serviços públicos (saúde, previdência…)', sp], ['Impostos ('+Math.round(a.tax*100)+'% do PIB)', tx], [i < 0 ? 'Deflação' : 'Inflação ('+(i*100).toFixed(1)+'%/ano)', inf]];
  };
  F.growthParts = a => {
    const sp = S_ORDER.reduce((s,k) => s + (SPENDS[k].fx.gr||0)*F.e(a,k), 0);
    const tx = T_ORDER.reduce((s,k) => s + TAXES[k].gr*F.dK(a,k), 0);
    const i = a.infl, r = a.cb.rate;
    return [['Gastos públicos (saúde, educação, energia…)', sp], ['Composição dos impostos', tx], ['Impostos altos', -Math.max(0, a.tax-.35)*.08],
      [i < 0 ? 'Deflação (consumo adiado)' : 'Inflação alta', i < 0 ? i*.3 : -Math.max(0, i-.08)*.15], ['Juros do banco central', r > .04 ? -(r-.04)*.12 : Math.min(.0025, (.04-r)*.05)]];
  };
  F.costF = a => a.infl === undefined ? 1 : clamp(1 + (a.infl-.02)*.8, .96, 1.5);
  F.label = i => i < -.01 ? ['Deflação', 'bad'] : i < .005 ? ['Preços estagnados', ''] : i <= .045 ? ['Estável', 'ok'] : i <= .09 ? ['Alta moderada', ''] : i <= .25 ? ['Inflação alta', 'bad'] : ['Hiperinflação', 'bad'];
  /* inflação mensal: chamada do econStep depois de recalc */
  F.monthly = (a, c) => {
    const inc = c.inc, S = a.short || {};
    let t = .02;
    t += Math.max(0, c.growth-.035)*1.3 + Math.min(0, c.growth)*1.6;                 // superaquecimento ou recessão
    t += a.cb.print*.55;                                                              // dinheiro impresso
    if (a.treasury < 0) t += Math.min(.04, -a.treasury/Math.max(inc,.01)*.004);       // monetização do déficit
    t += (S.alimentos||0)*.015 + (S.bens||0)*.01 + (S.combustivel||0)*.01 + (S.energia||0)*.008;
    t += (c.ws||0)*.004;
    t += (c.m.infl||0);                                                               // IVA e tarifas
    t -= a.sp.subsidios*.25;
    t -= (a.cb.rate-.04)*.5;                                                          // juros altos esfriam os preços
    a.infl = clamp(a.infl + (t-a.infl)*.08, -.1, .9);
    if (a.fin) a.fin.infl = -a.treasury*a.infl/12*.6;
    a.treasury -= a.treasury*a.infl/12*.6;                                            // inflação corrói poupança e dívida
    if (a.human >= 0){ a.ih = a.ih || []; a.ih.push([Math.round(a.infl*1000)/10, Math.round(a.treasury*10)/10, Math.round(a.cb.rate*1000)/10]); if (a.ih.length > 120) a.ih.shift(); }
    if (a.cb.print > 0) a.treasury += a.cb.print*inc;
    a.itarget = t;
  };
  F.interest = a => {   // juros sobre a dívida (tesouro negativo)
    if (a.treasury >= 0) return 0;
    const inc = Math.max(.01, a.inc||.01), risk = clamp(-a.treasury/inc/20, 0, .08);
    const i = -a.treasury*(a.cb.rate*.8 + .03 + risk)/12; a.treasury -= i; return i;
  };
  /* banco central e finanças da IA */
  F.ai = (a, atW) => {
    const inc = Math.max(.01, a.inc||.01), c = a.cb;
    if (a.infl > .05) c.rate += .002; else if (a.infl < .008) c.rate -= .002; else c.rate += (.04-c.rate)*.1;
    c.rate = clamp(c.rate, 0, .25);
    if (a.treasury < -inc*3 && a.stab > 25) c.print = Math.min(.08, c.print+.01); else c.print = Math.max(0, c.print-.01);
    if (a.infl > .12) c.print = 0;
    const disc = ['cultura','ambiente','habitacao','diplomacia','ajuda','subsidios'];
    if (a.treasury < inc*.5){ disc.forEach(k => a.sp[k] = Math.max(0, a.sp[k]*.92)); ['saude','educacao','agricultura'].forEach(k => a.sp[k] = Math.max(F.need(a,k)*.7, a.sp[k]*.99)); }
    else if (a.treasury > inc*5){ S_ORDER.forEach(k => { if (SPENDS[k].need) a.sp[k] = Math.min(F.need(a,k)*1.1, a.sp[k] + SPENDS[k].d*.05); }); }
    else S_ORDER.forEach(k => { if (SPENDS[k].need) a.sp[k] += (F.need(a,k) - a.sp[k])*.1; });
    if (atW){ a.sp.seguranca = Math.max(a.sp.seguranca, SPENDS.seguranca.d*1.1); a.sp.defesa_pd = Math.max(a.sp.defesa_pd, SPENDS.defesa_pd.d*1.5); }
    if (a.infl < -.01) a.sp.subsidios = Math.min(.03, a.sp.subsidios+.005); else if (a.infl > .06 && a.sp.subsidios < .02) a.sp.subsidios += .003; else a.sp.subsidios = Math.max(0, a.sp.subsidios-.002);
    /* impostos: déficit → sobe; estabilidade baixa → desce; mexe na alíquota mais "barata" politicamente */
    const cap = (typeof GOVS!=='undefined' && GOVS[a.gov]) ? GOVS[a.gov].taxmax : .5;
    if (a.treasury < 0 && a.stab > 35 && a.tax < cap) F.setRate(a, a.infl > .08 ? 'riqueza' : 'empresa', a.tx[a.infl > .08 ? 'riqueza' : 'empresa'] + .01, cap);
    if (a.stab < 30) F.setTotal(a, Math.max(.15, a.tax-.01), cap); else if (a.stab > 65 && a.tax < .32) F.setTotal(a, a.tax+.003, cap);
    a.tax = F.total(a);
  };
  F.presets = {
    equilibrado:{n:'⚖️ Equilibrado', d:'Volta ao padrão.', f:a => { T_ORDER.forEach(k => a.tx[k] = TAXES[k].d); S_ORDER.forEach(k => a.sp[k] = SPENDS[k].d); a.cb.rate = .04; a.cb.print = 0; }},
    austeridade:{n:'✂️ Austeridade', d:'Corta serviços e juros altos: sobra caixa, pesa na estabilidade.', f:a => { S_ORDER.forEach(k => a.sp[k] = SPENDS[k].d*(SPENDS[k].need ? .7 : 0)); a.cb.rate = .07; }},
    bemestar:{n:'🤲 Bem-estar', d:'Gasta mais com o povo e cobra dos ricos.', f:a => { ['saude','educacao','previdencia','habitacao','cultura'].forEach(k => a.sp[k] = SPENDS[k].d*1.3); a.tx.riqueza = .10; a.tx.empresa = .24; }},
    guerra:{n:'⚔️ Economia de guerra', d:'Segurança, P&D e arrecadação máximas.', f:a => { a.sp.seguranca = .09; a.sp.defesa_pd = .05; a.sp.inteligencia = .02; a.tx.renda = .26; a.tx.consumo = .15; }},
    crescimento:{n:'📈 Crescimento', d:'Impostos de empresa baixos, mais educação e energia.', f:a => { a.tx.empresa = .12; a.tx.riqueza = .02; a.sp.educacao = .11; a.sp.energia = .04; a.sp.burocracia = .05; a.cb.rate = .03; }}
  };
  F.applyPreset = (a, p, cap) => { const P = F.presets[p]; if (!P) return false; P.f(a); T_ORDER.forEach(k => a.tx[k] = clamp(a.tx[k],0,TAXES[k].max)); S_ORDER.forEach(k => a.sp[k] = clamp(a.sp[k],0,SPENDS[k].max)); a.tax = F.total(a); if (cap && a.tax > cap) F.setTotal(a, cap, cap); return true; };
  return F;
})();
