'use strict';
/* ===== 75 eventos novos (v4.12): política, economia, militar, diplomacia, social, desastres e espionagem =====
   Cada evento é uma decisão para jogadores humanos, registrada em Game._i.EVENTS (engine.js). */
(function(){
  const I = Game._i, E = I.EVENTS, G = () => Game.G, R = () => I.rndf(), pick = I.pick;
  const ev = (id, w, cond, title, text, ch) => E.push({id, w, cond, title, text: typeof text === 'function' ? text : () => text, ch: ch.map(([t, d, f]) => ({t, d, f}))});
  const pay = (a, n) => { a.treasury -= a.inc*n; };
  const tm = (a, k, v, left, why) => a.tm.push({k, v, left, why});
  const lib = a => GOVS[a.gov].lib;
  const wars = a => Game.warsOf(a.id).length > 0;
  const has = (a, b) => (a.bs.cnt[b]||0) > 0;
  const cl = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const minister = a => pick(['defesa','econ','exterior']);
  const swapMin = a => { const r = minister(a); a.leaders[r] = Game.genLeader(a, r); return r; };
  const rivals = a => Game.liveActors().filter(x => x.id !== a.id && !x.vassalOf && (Game.atWar(a.id, x.id) || Game.opinion(a.id, x.id) < -30));
  const majorsOf = a => Game.majors().map(id => G().actors[id]).filter(x => x && x.id !== a.id && !x.out);
  const neighbors = a => { const adj = Game.getAdj()[a.id]; return adj ? [...adj.land].map(id => G().actors[id]).filter(x => x && !x.out) : []; };
  const nonCoreProvs = a => a.prov.filter(p => Game.PM[p].c !== a.id);
  const renorm = ps => { const t = ps.reduce((s, p) => s + p.seat, 0) || 1; ps.forEach(p => p.seat /= t); };
  const mineralProvs = a => a.prov.filter(p => G().prov[p].res === 'none');
  const dmgProv = (a, f) => { const p = pick(a.prov), P = G().prov[p]; P.gdp *= f; return p; };
  const loseBld = (a, p) => { const P = G().prov[p]; if (P.b.length){ const t = P.b.splice(Math.floor(R()*P.b.length), 1)[0]; if (P.bl) delete P.bl[t]; return t; } return null; };
  const nm = p => Game.PM[p].n;

  /* ---------------- política e governo (15) ---------------- */
  ev('esc_gabinete', 1.2, a => true, 'Escândalo de corrupção no gabinete', a => 'Um ministro foi flagrado desviando verba pública.',
    [['Demitir o ministro', '−3 aprovação, +1 estabilidade; novo ministro sorteado.', a => { a.appr -= 3; a.stab += 1; swapMin(a); return 'O ministro caiu e um substituto assumiu.'; }],
     ['Abafar o caso', 'Custa 1 mês; 50% de vazar (−8 aprovação, +2 infâmia).', a => { pay(a, 1); if (R() < .5){ a.appr -= 8; a.infamy += 2; return 'O caso vazou na imprensa.'; } return 'O escândalo foi abafado.'; }]]);
  ev('golpe_frac', .7, a => a.stab < 55 && lib(a) < .7, 'Tentativa de golpe fracassada', a => 'Oficiais conspiraram para derrubar o governo, mas o plano foi descoberto.',
    [['Purgar os envolvidos', '+3 estabilidade, +2 infâmia; lealdade dos generais −10.', a => { a.stab += 3; a.infamy += 2; a.leaders.defesa.loyal = Math.max(0, a.leaders.defesa.loyal - 10); a.cons = Math.min(100, (a.cons||40) + 4); return 'Os conspiradores foram presos.'; }],
     ['Anistiar os militares', '−2 estabilidade; lealdade dos generais +10.', a => { a.stab -= 2; a.leaders.defesa.loyal = Math.min(100, a.leaders.defesa.loyal + 10); return 'A anistia acalmou os quartéis.'; }]]);
  ev('sucessao', .6, a => lib(a) < .4, 'Crise de sucessão do líder', a => 'A saúde do líder piora e as facções disputam o poder.',
    [['Apoiar o herdeiro escolhido', '−3 estabilidade; novo chefe de governo sorteado.', a => { a.stab -= 3; a.leaders.exec = Game.genLeader(a, 'exec'); return 'Um novo líder assumiu.'; }],
     ['Convocar uma assembleia', 'Custa 1 mês; −1 estabilidade; +2 consolidação.', a => { pay(a, 1); a.stab -= 1; a.cons = Math.min(100, (a.cons||40) + 2); return 'A assembleia confirmou a ordem.'; }]]);
  ev('reforma_const', .8, a => lib(a) >= .4, 'Reforma constitucional em debate', a => 'O parlamento discute uma reforma que amplia as liberdades.',
    [['Apoiar a reforma', '+4 aprovação, −2 estabilidade; +5% de liberdade por 3 anos.', a => { a.appr += 4; a.stab -= 2; tm(a, 'lib', .05, 36, 'Reforma constitucional'); return 'A reforma foi aprovada.'; }],
     ['Arquivar', 'Nada muda.', a => 'A proposta foi arquivada.']]);
  ev('greve_servidores', 1, a => true, 'Greve geral dos servidores públicos', a => 'Os funcionários públicos paralisam serviços exigindo reajuste.',
    [['Negociar o reajuste', 'Custa 1,5 mês de receita; +3 estabilidade.', a => { pay(a, 1.5); a.stab += 3; return 'O acordo encerrou a greve.'; }],
     ['Enfrentar a greve', '−5 estabilidade; −0,2% de crescimento por 6 meses.', a => { a.stab -= 5; tm(a, 'eco', -.002, 6, 'Greve do funcionalismo'); return 'A greve se arrastou.'; }]]);
  ev('pro_democracia', .8, a => lib(a) < .4 && a.stab < 68, 'Manifestações pró-democracia', a => 'Multidões pedem eleições livres.',
    [['Reprimir', '+4 estabilidade, +4 infâmia.', a => { a.stab += 4; a.infamy += 4; return 'Os protestos foram dispersados.'; }],
     ['Abrir o regime', '+6 aprovação, −3 estabilidade; +5% de liberdade por 3 anos.', a => { a.appr += 6; a.stab -= 3; tm(a, 'lib', .05, 36, 'Abertura política'); return 'O governo prometeu abertura.'; }]]);
  ev('anistia', .7, a => lib(a) >= .3, 'Debate sobre anistia política', a => 'Presos políticos de crises anteriores pedem anistia.',
    [['Conceder', '+3 aprovação, +2 estabilidade, −3 infâmia.', a => { a.appr += 3; a.stab += 2; a.infamy = Math.max(0, a.infamy - 3); return 'A anistia foi concedida.'; }],
     ['Recusar', '−2 aprovação.', a => { a.appr -= 2; return 'A anistia foi negada.'; }]]);
  ev('desconfianca', .7, a => !!a.parl && lib(a) >= .6 && a.appr < 52, 'Voto de desconfiança no parlamento', a => 'A oposição pede a queda do governo.',
    [['Ceder cargos ministeriais', 'Custa 1 mês; +4 aprovação; novo ministro.', a => { pay(a, 1); a.appr += 4; swapMin(a); return 'A coalizão foi reforçada.'; }],
     ['Enfrentar o parlamento', '60% de sobreviver; senão o chefe de governo cai (−10 aprovação).', a => { if (R() < .6){ a.stab -= 2; return 'O governo sobreviveu ao voto.'; } a.leaders.exec = Game.genLeader(a, 'exec'); a.appr -= 10; a.stab -= 6; return 'O governo caiu e um novo líder assumiu.'; }]]);
  ev('nepotismo', .8, a => lib(a) < .85, 'Nepotismo revelado', a => 'Um parente do líder foi nomeado para um cargo alto.',
    [['Exonerar o parente', '+1 aprovação, +1 estabilidade.', a => { a.appr += 1; a.stab += 1; return 'O parente foi exonerado.'; }],
     ['Defender a nomeação', '−6 aprovação; +3% de corrupção por 1 ano.', a => { a.appr -= 6; tm(a, 'corr', .03, 12, 'Nepotismo'); return 'A defesa irritou a opinião pública.'; }]]);
  ev('plebiscito', .7, a => lib(a) >= .5, 'Plebiscito popular', a => 'Grupos coletam assinaturas para um plebiscito sobre um tema polêmico.',
    [['Convocar o plebiscito', 'Custa 0,5 mês; 55% de apoio (+8) ou rejeição (−8 aprovação).', a => { pay(a, .5); if (R() < .55){ a.appr += 8; return 'O povo apoiou o governo.'; } a.appr -= 8; return 'O povo rejeitou a proposta.'; }],
     ['Decidir sozinho', '−2 estabilidade.', a => { a.stab -= 2; return 'O governo decidiu por conta própria.'; }]]);
  ev('assassinato', .4, a => true, 'Assassinato de figura política', a => 'Uma figura política de destaque foi assassinada.',
    [['Decretar luto e investigar', 'Custa 1 mês; +3 aprovação.', a => { pay(a, 1); a.appr += 3; return 'A investigação acalmou o país.'; }],
     ['Endurecer a segurança', '+3 estabilidade, +2 infâmia; −3% de liberdade por 2 anos.', a => { a.stab += 3; a.infamy += 2; tm(a, 'lib', -.03, 24, 'Estado de vigilância'); return 'As forças de segurança foram reforçadas.'; }]]);
  ev('partido_banido', .6, a => !!a.parl && a.parl.p.length > 2 && lib(a) < .6, 'Oposição em ascensão', a => 'Um partido de oposição cresce nas pesquisas e ameaça o governo.',
    [['Banir o partido', '+3 estabilidade, +3 infâmia; o partido perde quase todos os assentos.', a => { const ps = a.parl.p, i = ps.findIndex((p, k) => !a.parl.gov.includes(k)); if (i >= 0){ ps[i].seat *= .15; renorm(ps); } a.stab += 3; a.infamy += 3; return 'O partido foi banido.'; }],
     ['Tolerar a oposição', '+2 aprovação.', a => { a.appr += 2; return 'A oposição foi tolerada.'; }]]);
  ev('transparencia', .8, a => true, 'Lei de transparência em votação', a => 'Jornalistas e ONGs pedem uma lei de acesso à informação.',
    [['Aprovar a lei', '+3 aprovação, +1 estabilidade; −4% de corrupção por 3 anos.', a => { a.appr += 3; a.stab += 1; tm(a, 'corr', -.04, 36, 'Lei de transparência'); return 'A lei foi aprovada.'; }],
     ['Engavetar', '−1 aprovação.', a => { a.appr -= 1; return 'A lei ficou na gaveta.'; }]]);
  ev('ministro_demite', 1, a => true, 'Ministro se demite em protesto', a => 'Um ministro pediu demissão criticando o rumo do governo.',
    [['Aceitar e nomear outro', 'Novo ministro sorteado; −1 aprovação.', a => { a.appr -= 1; swapMin(a); return 'Um novo ministro foi nomeado.'; }],
     ['Pedir que reconsidere', 'Custa 0,8 mês; lealdade dele −10.', a => { pay(a, .8); const r = minister(a); a.leaders[r].loyal = Math.max(0, a.leaders[r].loyal - 10); return 'Ele ficou, mas a relação azedou.'; }]]);
  ev('aniversario', 1.5, a => a.stab > 35, 'Aniversário da nação', a => 'Chega o dia nacional, a maior festa cívica do ano.',
    [['Grande desfile', 'Custa 1 mês; +6 aprovação, +3 estabilidade.', a => { pay(a, 1); a.appr += 6; a.stab += 3; return 'O desfile uniu o país.'; }],
     ['Cerimônia simples', '+2 aprovação.', a => { a.appr += 2; return 'Uma cerimônia discreta marcou a data.'; }]]);

  /* ---------------- economia (15) ---------------- */
  ev('novo_recurso', .8, a => mineralProvs(a).length > 0, 'Descoberta de um novo recurso natural', a => 'Geólogos encontram um depósito promissor numa província.',
    [['Explorar', 'Custa 2 meses; a província ganha uma jazida mineral.', a => { pay(a, 2); const p = pick(mineralProvs(a)), P = G().prov[p]; P.res = pick(MINERALS); P.rem = P.rem0 = Game.remFor(P.res, p); return `Uma jazida de ${RES_NAMES[P.res]} foi aberta em ${nm(p)}.`; }],
     ['Reservar para o futuro', '+1 estabilidade.', a => { a.stab += 1; return 'O depósito foi reservado.'; }]]);
  ev('bolha', .7, a => true, 'Bolha especulativa estoura', a => 'O preço de um recurso desabou no mercado mundial.',
    [['Comprar estoque barato', 'Custa 1,5 mês; +8 unidades do recurso.', a => { pay(a, 1.5); const r = pick(Object.keys(G().mkt)); G().mkt[r].p *= .65; a.res[r] = (a.res[r]||0) + 8; return `Você estocou ${RES_NAMES[r] || r} a preço baixo.`; }],
     ['Ignorar', '−0,1% de crescimento por 6 meses.', a => { tm(a, 'eco', -.001, 6, 'Bolha estourou'); return 'O mercado se ajustou sozinho.'; }]]);
  ev('crise_infl', 1, a => a.infl > .06, 'Crise de inflação', a => 'Os preços disparam e o povo reclama do custo de vida.',
    [['Apertar os juros', '+3 pontos nos juros; −0,3% de crescimento por 6 meses.', a => { a.cb.rate = Math.min(.25, a.cb.rate + .03); tm(a, 'eco', -.003, 6, 'Juros altos'); return 'O banco central apertou o crédito.'; }],
     ['Subsidiar preços', 'Custa 1 mês; subsídios +3% da receita.', a => { pay(a, 1); a.sp.subsidios = Math.min(.15, (a.sp.subsidios||0) + .03); return 'Os subsídios seguraram os preços.'; }]]);
  ev('invest_estrangeiro', .8, a => a.stab > 50, 'Investimento estrangeiro maciço', a => 'Empresas estrangeiras oferecem bilhões em investimentos.',
    [['Aceitar com condições', '+4 meses de receita; +3% de produção por 2 anos.', a => { a.treasury += a.inc*4; tm(a, 'prod', .03, 24, 'Investimento estrangeiro'); return 'Os investimentos chegaram.'; }],
     ['Recusar por soberania', '+3 aprovação.', a => { a.appr += 3; return 'O país manteve o controle.'; }]]);
  ev('fuga_capital', .8, a => a.stab < 45, 'Fuga de capital', a => 'A instabilidade política assusta investidores.',
    [['Controle de capitais', '+2 estabilidade, +2 infâmia; −0,2% de crescimento por 1 ano.', a => { a.stab += 2; a.infamy += 2; tm(a, 'eco', -.002, 12, 'Controle de capitais'); return 'O governo trancou as fronteiras do dinheiro.'; }],
     ['Prometer reformas', 'Custa 1 mês; +1 estabilidade.', a => { pay(a, 1); a.stab += 1; return 'As promessas acalmaram o mercado.'; }]]);
  ev('petroleo_uranio', .6, a => mineralProvs(a).length > 0, 'Petróleo ou urânio descoberto', a => 'Prospectores anunciam uma grande descoberta de energia.',
    [['Explorar', 'Custa 3 meses; a província ganha uma jazida de petróleo ou urânio.', a => { pay(a, 3); const p = pick(mineralProvs(a)), P = G().prov[p]; P.res = R() < .6 ? 'petroleo' : 'uranio'; P.rem = P.rem0 = Game.remFor(P.res, p); return `Jazida de ${RES_NAMES[P.res]} em ${nm(p)}!`; }],
     ['Vender os direitos', '+5 meses de receita.', a => { a.treasury += a.inc*5; return 'Os direitos foram vendidos.'; }]]);
  ev('crise_energia', .7, a => true, 'Crise energética', a => 'Falta energia e as fábricas reduzem o ritmo.',
    [['Racionar energia', '−4% de produção por 4 meses; −2 estabilidade.', a => { tm(a, 'prod', -.04, 4, 'Racionamento'); a.stab -= 2; return 'O racionamento começou.'; }],
     ['Importar energia', 'Custa 2 meses de receita.', a => { pay(a, 2); return 'A energia importada cobriu o déficit.'; }]]);
  ev('celebra_maravilha', 1, a => !!a.proj && Object.keys(a.proj).length > 0, 'Celebração por um grande projeto', a => 'O país celebra a conclusão de uma grande obra nacional.',
    [['Festa nacional', 'Custa 1 mês; +8 aprovação, +3 estabilidade.', a => { pay(a, 1); a.appr += 8; a.stab += 3; return 'O povo foi às ruas comemorar.'; }],
     ['Evento discreto', '+2 aprovação.', a => { a.appr += 2; return 'A obra foi inaugurada com discrição.'; }]]);
  ev('ameaca_sancoes', .7, a => majorsOf(a).length > 0, 'Ameaça de sanções econômicas', a => 'Uma grande potência ameaça impor sanções ao país.',
    [['Ceder à pressão', 'Custa 2 meses; relações com a potência +10.', a => { const M = pick(majorsOf(a)); pay(a, 2); I.addOp(M.id, a.id, 10); return `${M.name} recuou da ameaça.`; }],
     ['Resistir', 'Sanções impostas; −0,2% de crescimento por 1 ano; +3 aprovação.', a => { const M = pick(majorsOf(a)); Game.sanction(M.id, a.id); tm(a, 'eco', -.002, 12, 'Sanções'); a.appr += 3; return `${M.name} impôs sanções.`; }]]);
  ev('livre_comercio', .7, a => majorsOf(a).some(x => !Game.hasTr('trade', a.id, x.id)), 'Proposta de livre comércio', a => 'Um parceiro oferece um acordo de livre comércio.',
    [['Assinar o acordo', 'Acordo comercial com o parceiro.', a => { const X = pick(majorsOf(a).filter(x => !Game.hasTr('trade', a.id, x.id))); const r = Game.proposeTreaty(a.id, X.id, 'trade'); return r && r.msg ? r.msg : 'Acordo assinado.'; }],
     ['Recusar', '+1 aprovação.', a => { a.appr += 1; return 'O acordo foi recusado.'; }]]);
  ev('quebra_safra', .9, a => true, 'Quebra de safra', a => 'Seca e pragas destroem parte da colheita.',
    [['Importar alimentos', 'Custa 2 meses de receita.', a => { pay(a, 2); return 'Alimentos foram importados.'; }],
     ['Usar as reservas', 'Estoque de alimentos −5; −1 estabilidade; −10% de alimentos por 6 meses.', a => { a.res.alimentos = Math.max(0, (a.res.alimentos||0) - 5); a.stab -= 1; tm(a, 'food', -.1, 6, 'Quebra de safra'); return 'As reservas seguraram a fome.'; }]]);
  ev('boom_industrial', .7, a => a.c && a.c.gpc > 5000, 'Boom industrial temporário', a => 'Encomendas externas aquecem a indústria.',
    [['Investir o excedente', '+6% de produção por 1 ano.', a => { tm(a, 'prod', .06, 12, 'Boom industrial'); return 'A indústria acelerou.'; }],
     ['Reduzir impostos de renda', 'Imposto de renda −2 pontos; +3 aprovação.', a => { a.tx.renda = Math.max(.05, a.tx.renda - .02); a.tax = FISC.total(a); a.appr += 3; return 'O alívio fiscal agradou o povo.'; }]]);
  ev('divida_reneg', .7, a => a.treasury < 0, 'Renegociação da dívida externa', a => 'Os credores aceitam conversar sobre a dívida.',
    [['Renegociar', 'A dívida cai 40%; +2 infâmia, −2 aprovação.', a => { a.treasury *= .6; a.infamy += 2; a.appr -= 2; return 'Os credores aceitaram um desconto.'; }],
     ['Pagar normalmente', '−2 estabilidade.', a => { a.stab -= 2; return 'O país honrou a dívida.'; }]]);
  ev('contrabando', .7, a => true, 'Contrabando descoberto', a => 'Uma rede de contrabando opera numa região de fronteira.',
    [['Reprimir', 'Custa 1 mês; −2% de corrupção por 1 ano.', a => { pay(a, 1); tm(a, 'corr', -.02, 12, 'Combate ao contrabando'); return 'A rede foi desmantelada.'; }],
     ['Fazer vista grossa', '+0,8 mês de receita; +3% de corrupção por 1 ano.', a => { a.treasury += a.inc*.8; a.infamy += 1; tm(a, 'corr', .03, 12, 'Vista grossa'); return 'O contrabando continuou rendendo propina.'; }]]);
  ev('privatizacao', .8, a => true, 'Privatização de estatal', a => 'Investidores querem comprar uma grande estatal.',
    [['Privatizar', '+5 meses de receita; −4 aprovação; −1% de receita por 2 anos.', a => { a.treasury += a.inc*5; a.appr -= 4; tm(a, 'inc', -.01, 24, 'Privatização'); return 'A estatal foi vendida.'; }],
     ['Manter estatal', '+1 estabilidade.', a => { a.stab += 1; return 'A estatal continua pública.'; }]]);

  /* ---------------- militar e guerra (15) ---------------- */
  ev('motim', .8, a => a.leaders.defesa.loyal < 65 || wars(a), 'Motim nas forças armadas', a => 'Soldados se recusam a obedecer por soldos atrasados.',
    [['Pagar os soldos', 'Custa 2 meses; lealdade dos generais +10.', a => { pay(a, 2); a.leaders.defesa.loyal = Math.min(100, a.leaders.defesa.loyal + 10); return 'O motim terminou.'; }],
     ['Punir os líderes', '−2 estabilidade; −3% do exército; lealdade −5.', a => { a.stab -= 2; I.scaleArmy(a, .97); a.leaders.defesa.loyal = Math.max(0, a.leaders.defesa.loyal - 5); return 'Os líderes do motim foram punidos.'; }]]);
  ev('desercao', .8, a => wars(a) && a.wear > 15, 'Deserção em massa', a => 'Após derrotas humilhantes, soldados abandonam as fileiras.',
    [['Anistia aos desertores', '−4% do exército; −2 aprovação.', a => { I.scaleArmy(a, .96); a.appr -= 2; return 'Muitos desertores voltaram para casa.'; }],
     ['Executar exemplos', '−4 estabilidade, +4 infâmia; −2% do exército.', a => { I.scaleArmy(a, .98); a.stab -= 4; a.infamy += 4; return 'A disciplina foi imposta pelo medo.'; }]]);
  ev('heroi_guerra', .8, a => wars(a), 'Herói de guerra retorna', a => 'Um comandante condecorado volta do front como celebridade.',
    [['Usar na propaganda', 'Custa 0,5 mês; +6 aprovação, +2 estabilidade.', a => { pay(a, .5); a.appr += 6; a.stab += 2; return 'O herói inspirou a nação.'; }],
     ['Promover a general', '+4% de poder militar por 2 anos.', a => { tm(a, 'mil', .04, 24, 'Herói promovido'); return 'O herói assumiu um comando.'; }]]);
  ev('veterano_gen', .8, a => true, 'Veterano promovido a general', a => 'Um sargento veterano se destaca e é cotado para general.',
    [['Promover', 'Custa 0,5 mês; +4% de poder militar por 2 anos.', a => { pay(a, .5); tm(a, 'mil', .04, 24, 'Novo general'); return 'Um novo general assumiu.'; }],
     ['Manter na tropa', '+1 estabilidade.', a => { a.stab += 1; return 'Ele permaneceu com a tropa.'; }]]);
  ev('acidente_base', .6, a => has(a, 'quartel') || has(a, 'blindados') || has(a, 'basearea'), 'Acidente em base militar', a => 'Uma explosão atinge um paiol numa base militar.',
    [['Investigar e reconstruir', 'Custa 2 meses de receita.', a => { pay(a, 2); return 'A base foi reconstruída.'; }],
     ['Encobrir o caso', '+3 infâmia; um prédio militar é perdido; −1% do exército.', a => { const t = ['quartel','blindados','basearea'].find(b => has(a, b)); if (t) I.destroyBuilding(a, t); a.infamy += 3; I.scaleArmy(a, .99); return 'O acidente foi encoberto, mas a base ficou inutilizada.'; }]]);
  ev('tregua', .7, a => wars(a), 'Trégua temporária proposta', a => 'O inimigo propõe uma pausa nos combates.',
    [['Aceitar a trégua', 'Cansaço de guerra −15; +2 estabilidade.', a => { a.wear = Math.max(0, a.wear - 15); a.stab += 2; return 'A trégua aliviou o país.'; }],
     ['Recusar', '+1 aprovação.', a => { a.appr += 1; return 'A guerra continua.'; }]]);
  ev('crime_guerra', .6, a => wars(a) && a.infamy > 5, 'Crime de guerra denunciado', a => 'Organizações internacionais denunciam abusos de suas tropas.',
    [['Abrir inquérito', 'Custa 1 mês; −2 infâmia.', a => { pay(a, 1); a.infamy = Math.max(0, a.infamy - 2); return 'O inquérito reduziu a pressão.'; }],
     ['Ignorar', '+4 infâmia; relações mundiais −3.', a => { a.infamy += 4; Game.liveActors().forEach(x => { if (x.id !== a.id) I.addOp(x.id, a.id, -3); }); return 'O mundo condenou o país.'; }]]);
  ev('guarnicao_rende', .6, a => wars(a), 'Guarnição isolada se rende', a => 'Um destacamento cercado pede para negociar a rendição.',
    [['Negociar a retirada', 'Custa 1 mês; evita perdas.', a => { pay(a, 1); return 'A guarnição foi resgatada.'; }],
     ['Ordenar resistência', '−1% do exército; +2 aprovação.', a => { I.scaleArmy(a, .99); a.appr += 2; return 'A guarnição resistiu e sofreu baixas.'; }]]);
  ev('resist_local', .8, a => nonCoreProvs(a).length > 0, 'Resistência local em território conquistado', a => 'Guerrilheiros atacam seus soldados numa província ocupada.',
    [['Reforçar a guarnição', 'Custa 1 mês; +1 estabilidade.', a => { pay(a, 1); a.stab += 1; return 'A guarnição foi reforçada.'; }],
     ['Terror contra a população', '+4 infâmia, +2 estabilidade; −1% de população na província.', a => { const p = pick(nonCoreProvs(a)); G().prov[p].pop *= .99; a.infamy += 4; a.stab += 2; return `A repressão em ${nm(p)} foi brutal.`; }]]);
  ev('arsenal', .6, a => wars(a) || nonCoreProvs(a).length > 0, 'Arsenal abandonado encontrado', a => 'Suas tropas acham um depósito de armas deixado para trás.',
    [['Incorporar o arsenal', '+3 artilharias e +2 tanques na capital.', a => { I.gAdd(a.capP, a.id, 'art', 3, G().turn); I.gAdd(a.capP, a.id, 'tnk', 2, G().turn); return 'O arsenal reforçou o exército.'; }],
     ['Vender no mercado', '+2 meses de receita.', a => { a.treasury += a.inc*2; return 'O arsenal foi vendido.'; }]]);
  ev('mobiliza_geral', .6, a => wars(a), 'Mobilização geral', a => 'Generais pedem a convocação de todos os reservistas.',
    [['Decretar', 'Novas milícias na capital; −3 estabilidade.', a => { const Pq = G().prov[a.capP]; Pq.q.push({t:'mil', n:Math.max(2, Math.round(a.c.pts*.1)), left:2}); a.stab -= 3; a.lastTrain = G().turn; return 'A mobilização foi decretada.'; }],
     ['Esperar', 'Nada muda.', a => 'A decisão foi adiada.']]);
  ev('objecao', .6, a => !!a.laws.conscricao, 'Objeção de consciência', a => 'Uma onda de objetores recusa o serviço militar.',
    [['Reprimir', '−3 estabilidade, +2 infâmia.', a => { a.stab -= 3; a.infamy += 2; return 'Os objetores foram presos.'; }],
     ['Aceitar serviço civil', '−2% de poder militar por 1 ano; +2 estabilidade.', a => { tm(a, 'mil', -.02, 12, 'Objeção de consciência'); a.stab += 2; return 'O serviço civil foi aceito.'; }]]);
  ev('ataque_surpresa', .5, a => neighbors(a).some(n => Game.power(n) < Game.power(a)*.6 && !Game.atWar(a.id, n.id) && !Game.hasTr('alliance', a.id, n.id)), 'Ataque-surpresa de um vizinho', a => 'Um vizinho menor, por desespero ou ambição, ameaça atacar sua fronteira.',
    [['Resistir', 'O vizinho declara guerra; +2 aprovação.', a => { const n = pick(neighbors(a).filter(x => Game.power(x) < Game.power(a)*.6 && !Game.atWar(a.id, x.id) && !Game.hasTr('alliance', a.id, x.id))); if (n){ I.declareWar(n.id, a.id); a.appr += 2; return `${n.name} atacou, mas você estava preparado.`; } return 'A ameaça se dissipou.'; }],
     ['Oferecer concessões', 'Custa 3 meses de receita; relações +20.', a => { pay(a, 3); const n = pick(neighbors(a)); if (n) I.addOp(n.id, a.id, 20); return 'As concessões evitaram a guerra.'; }]]);
  ev('comando_dividido', .6, a => true, 'Alto comando dividido', a => 'Generais discordam sobre a estratégia e emitem ordens conflitantes.',
    [['Impor uma estratégia', '−1 estabilidade; lealdade dos generais −5.', a => { a.stab -= 1; a.leaders.defesa.loyal = Math.max(0, a.leaders.defesa.loyal - 5); return 'A ordem foi imposta.'; }],
     ['Deixar competir', '−3% de poder militar por 3 meses.', a => { tm(a, 'mil', -.03, 3, 'Comando dividido'); return 'A disputa travou o comando por um tempo.'; }]]);
  ev('pacto_expira', .6, a => G().tr.some(t => t.t === 'nap' && (t.a === a.id || t.b === a.id)), 'Pacto de não agressão prestes a expirar', a => 'Um pacto de não agressão chega ao fim.',
    [['Renovar', 'Custa 0,5 mês; relações +5.', a => { pay(a, .5); const t = G().tr.find(x => x.t === 'nap' && (x.a === a.id || x.b === a.id)); if (t) I.addOp(t.a === a.id ? t.b : t.a, a.id, 5); return 'O pacto foi renovado.'; }],
     ['Deixar expirar', 'O pacto termina; relações −5.', a => { const t = G().tr.find(x => x.t === 'nap' && (x.a === a.id || x.b === a.id)); if (t){ G().tr = G().tr.filter(x => x !== t); I.addOp(t.a === a.id ? t.b : t.a, a.id, -5); } return 'O pacto expirou.'; }]]);

  /* ---------------- diplomacia (10) ---------------- */
  ev('cupula', .7, a => wars(a), 'Cúpula internacional de paz', a => 'Uma cúpula é convocada para mediar o conflito.',
    [['Participar', 'Cansaço de guerra −10; −1 infâmia.', a => { a.wear = Math.max(0, a.wear - 10); a.infamy = Math.max(0, a.infamy - 1); return 'A cúpula reduziu a tensão.'; }],
     ['Boicotar', '+1 infâmia; +2 aprovação.', a => { a.infamy += 1; a.appr += 2; return 'O boicote agradou os nacionalistas.'; }]]);
  ev('embaixador_exp', .7, a => majorsOf(a).length > 0, 'Embaixador expulso', a => 'Seu embaixador foi expulso de uma capital estrangeira.',
    [['Retaliar', 'Relações −8; +2 aprovação.', a => { const X = pick(majorsOf(a)); I.addOp(a.id, X.id, -8); I.addOp(X.id, a.id, -8); a.appr += 2; return `Você expulsou o embaixador de ${X.name}.`; }],
     ['Protesto formal', 'Custa 0,3 mês.', a => { pay(a, .3); return 'O protesto foi registrado.'; }]]);
  ev('asilo', .5, a => rivals(a).length > 0, 'Pedido de asilo político', a => 'Um líder exilado de um país rival pede asilo.',
    [['Conceder asilo', 'Relações com o rival −10; +2 aprovação.', a => { const X = pick(rivals(a)); I.addOp(X.id, a.id, -10); a.appr += 2; return `${X.name} protestou contra o asilo.`; }],
     ['Negar', 'Relações com uma grande potência +4.', a => { const X = pick(majorsOf(a)); if (X) I.addOp(X.id, a.id, 4); return 'O pedido foi negado.'; }]]);
  ev('alianca_prop', .6, a => majorsOf(a).some(x => Game.opinion(x.id, a.id) > 40 && !Game.hasTr('alliance', a.id, x.id)), 'Proposta de aliança militar', a => 'Um país amigo propõe uma aliança formal.',
    [['Aceitar', 'Forma uma aliança militar.', a => { const X = pick(majorsOf(a).filter(x => Game.opinion(x.id, a.id) > 40 && !Game.hasTr('alliance', a.id, x.id))); const r = Game.proposeTreaty(a.id, X.id, 'alliance'); return r && r.msg ? r.msg : 'Aliança formada.'; }],
     ['Recusar', 'Mantém a independência; +1 aprovação.', a => { a.appr += 1; return 'A aliança foi recusada.'; }]]);
  ev('mediacao', .6, a => wars(a), 'Mediação de um terceiro país', a => 'Um país neutro oferece mediar o fim da guerra.',
    [['Aceitar a mediação', 'Tenta encerrar uma guerra em andamento.', a => { const w = Game.warsOf(a.id)[0]; const r = w ? Game.manualPeace(a.id, w.id) : null; if (!r || !r.ok){ a.wear = Math.max(0, a.wear - 8); return 'A mediação não bastou, mas aliviou o cansaço de guerra.'; } return r.msg; }],
     ['Recusar', '+2 aprovação.', a => { a.appr += 2; return 'A mediação foi recusada.'; }]]);
  ev('incidente_front', .8, a => neighbors(a).length > 0, 'Incidente de fronteira', a => 'Soldados trocam tiros numa fronteira, sem declaração de guerra.',
    [['Protesto diplomático', 'Relações com o vizinho −4.', a => { const n = pick(neighbors(a)); I.addOp(n.id, a.id, -4); return `${n.name} negou envolvimento.`; }],
     ['Reforçar a fronteira', 'Custa 1 mês; +1 estabilidade.', a => { pay(a, 1); a.stab += 1; return 'A fronteira foi reforçada.'; }]]);
  ev('visita_estado', .8, a => majorsOf(a).length > 0, 'Visita de Estado', a => 'Um chefe de Estado estrangeiro pede para visitar o país.',
    [['Receber com honras', 'Custa 0,8 mês; relações +12.', a => { pay(a, .8); const X = pick(majorsOf(a)); I.addOp(X.id, a.id, 12); I.addOp(a.id, X.id, 6); return `A visita de ${X.name} aproximou os países.`; }],
     ['Adiar', 'Nada muda.', a => 'A visita foi adiada.']]);
  ev('ultimato', .5, a => neighbors(a).some(n => Game.power(n) > Game.power(a)*1.3), 'Ultimato diplomático', a => 'Um vizinho muito mais forte exige concessões.',
    [['Ceder', 'Custa 4 meses de receita; −5 aprovação; relações +10.', a => { pay(a, 4); a.appr -= 5; const n = pick(neighbors(a).filter(x => Game.power(x) > Game.power(a)*1.3)); if (n) I.addOp(n.id, a.id, 10); return 'O ultimato foi aceito.'; }],
     ['Rejeitar', '+2 estabilidade; relações −20; tensão sobe.', a => { const n = pick(neighbors(a).filter(x => Game.power(x) > Game.power(a)*1.3)); if (n){ I.addOp(n.id, a.id, -20); G().tension = G().tension || {}; const k = [a.id, n.id].sort().join('|'); G().tension[k] = (G().tension[k]||0) + 1; } a.stab += 2; return 'O ultimato foi rejeitado.'; }]]);
  ev('sancao_coletiva', .6, a => a.infamy > 20, 'Sanções coletivas', a => 'Uma organização internacional ameaça sancionar o país por sua conduta.',
    [['Aceitar as condições', '−4 infâmia; −0,3% de crescimento por 1 ano.', a => { a.infamy = Math.max(0, a.infamy - 4); tm(a, 'eco', -.003, 12, 'Sanções coletivas'); return 'O país cedeu às exigências.'; }],
     ['Desafiar', '+2 infâmia, +2 estabilidade; −0,4% de crescimento por 1 ano.', a => { a.infamy += 2; a.stab += 2; tm(a, 'eco', -.004, 12, 'Sanções coletivas'); return 'O país desafiou o mundo.'; }]]);
  ev('ruptura', .5, a => rivals(a).length > 0, 'Ruptura de relações diplomáticas', a => 'Um rival pede o fechamento das embaixadas.',
    [['Romper relações', 'Relações −10 dos dois lados; +3 aprovação.', a => { const X = pick(rivals(a)); I.addOp(a.id, X.id, -10); I.addOp(X.id, a.id, -10); a.appr += 3; return `Relações com ${X.name} rompidas.`; }],
     ['Manter o canal', 'Custa 0,3 mês.', a => { pay(a, .3); return 'O canal diplomático foi mantido.'; }]]);

  /* ---------------- social e civil (10) ---------------- */
  ev('epidemia', .7, a => true, 'Epidemia regional', a => 'Um surto se espalha por uma região e reduz a produtividade.',
    [['Quarentena rígida', '−0,3% de crescimento por 4 meses.', a => { tm(a, 'eco', -.003, 4, 'Epidemia'); return 'A quarentena conteve o surto.'; }],
     ['Investir em saúde', 'Custa 2 meses; +1 estabilidade.', a => { pay(a, 2); a.stab += 1; return 'Hospitais de campanha foram montados.'; }]]);
  ev('emigracao', .7, a => a.stab < 55, 'Onda de emigração', a => 'Moradores de uma província insatisfeita deixam a região.',
    [['Incentivos regionais', 'Custa 1,2 mês; +1 estabilidade.', a => { pay(a, 1.2); a.stab += 1; return 'Os incentivos seguraram a população.'; }],
     ['Ignorar', '−1 estabilidade; −3% de população na província.', a => { const p = pick(a.prov); G().prov[p].pop *= .97; a.stab -= 1; return `${nm(p)} perdeu moradores.`; }]]);
  ev('sep_cultural', .7, a => nonCoreProvs(a).length > 0, 'Movimento separatista cultural', a => 'Um movimento étnico pede mais autonomia numa região anexada.',
    [['Negociar autonomia', '+3 estabilidade; −1% de receita por 2 anos.', a => { a.stab += 3; tm(a, 'inc', -.01, 24, 'Autonomia regional'); return 'A autonomia foi concedida.'; }],
     ['Repressão', '+2 estabilidade, +3 infâmia.', a => { a.stab += 2; a.infamy += 3; return 'O movimento foi reprimido.'; }]]);
  ev('festival', 1, a => true, 'Festival nacional', a => 'Uma grande festa popular toma conta do país.',
    [['Patrocinar', 'Custa 0,8 mês; +5 aprovação, +2 estabilidade.', a => { pay(a, .8); a.appr += 5; a.stab += 2; return 'O festival foi um sucesso.'; }],
     ['Deixar com a iniciativa privada', '+1 aprovação.', a => { a.appr += 1; return 'O festival foi privado.'; }]]);
  ev('crise_habitacao', .7, a => true, 'Crise habitacional', a => 'Aluguéis disparam numa província superpovoada.',
    [['Habitação popular', 'Custa 2 meses; +3 estabilidade.', a => { pay(a, 2); a.stab += 3; return 'Moradias populares foram construídas.'; }],
     ['Ignorar', '−3 estabilidade; −0,1% de crescimento populacional por 1 ano.', a => { a.stab -= 3; tm(a, 'pop', -.001, 12, 'Crise habitacional'); return 'O problema se agravou.'; }]]);
  ev('avanco_educ', .7, a => true, 'Avanço educacional', a => 'Uma região adota um novo método de ensino com ótimos resultados.',
    [['Expandir para o país', 'Custa 1 mês; +10% de pesquisa por 2 anos.', a => { pay(a, 1); tm(a, 'tech', .1, 24, 'Reforma educacional'); return 'O método se espalhou.'; }],
     ['Manter local', '+1 aprovação.', a => { a.appr += 1; return 'O método ficou restrito à região.'; }]]);
  ev('criminalidade', .8, a => a.stab < 72, 'Onda de criminalidade', a => 'A violência urbana preocupa a população.',
    [['Reforçar a polícia', 'Custa 1,5 mês; +3 estabilidade.', a => { pay(a, 1.5); a.stab += 3; return 'A polícia foi reforçada.'; }],
     ['Reabilitação e anistia', 'Custa 1 mês; +1 estabilidade, +2 aprovação.', a => { pay(a, 1); a.stab += 1; a.appr += 2; return 'O programa social reduziu a violência aos poucos.'; }]]);
  ev('ambientalista', .7, a => has(a, 'fabrica') || has(a, 'usina') || has(a, 'refinaria') || has(a, 'mina'), 'Movimento ambientalista', a => 'Ativistas pressionam por regras mais duras para a indústria.',
    [['Aceitar as regras', '−2% de produção por 1 ano; +4 aprovação.', a => { tm(a, 'prod', -.02, 12, 'Regras ambientais'); a.appr += 4; return 'As novas regras entraram em vigor.'; }],
     ['Rejeitar', '−3 aprovação, +1 infâmia.', a => { a.appr -= 3; a.infamy += 1; return 'Os ativistas protestaram.'; }]]);
  ev('desastre_ind', .6, a => has(a, 'fabrica') || has(a, 'siderurgica') || has(a, 'usina'), 'Desastre numa planta industrial', a => 'Um vazamento tóxico atinge uma fábrica.',
    [['Indenizar e reconstruir', 'Custa 2,5 meses de receita.', a => { pay(a, 2.5); return 'A planta foi recuperada.'; }],
     ['Fechar a planta', 'O prédio é perdido; −2 estabilidade.', a => { const t = ['fabrica','siderurgica','usina'].find(b => has(a, b)); if (t) I.destroyBuilding(a, t); a.stab -= 2; return 'A planta foi fechada.'; }]]);
  ev('renascimento', .6, a => a.stab > 50, 'Renascimento cultural', a => 'Artistas e cientistas do país ganham projeção mundial.',
    [['Apoiar os artistas', 'Custa 1 mês; +8% de diplomacia por 2 anos; +3 aprovação.', a => { pay(a, 1); tm(a, 'dip', .08, 24, 'Renascimento cultural'); a.appr += 3; return 'A cultura do país brilhou no exterior.'; }],
     ['Taxar os ingressos', '+1 mês de receita.', a => { a.treasury += a.inc; return 'A bilheteria rendeu um bom dinheiro.'; }]]);

  /* ---------------- desastres naturais (5) ---------------- */
  ev('terremoto', .5, a => true, 'Terremoto', a => 'Um forte terremoto atinge uma província.',
    [['Reconstrução imediata', 'Custa 3 meses; evita a perda de prédios.', a => { pay(a, 3); const p = dmgProv(a, .97); return `${nm(p)} foi reconstruída.`; }],
     ['Reconstrução lenta', 'Perde um prédio; −2 estabilidade.', a => { const p = dmgProv(a, .95), t = loseBld(a, p); a.stab -= 2; return `${nm(p)} perdeu ${t ? BUILDINGS[t].n : 'infraestrutura'}.`; }]]);
  ev('inundacao', .6, a => true, 'Inundação severa', a => 'As chuvas causam enchentes numa região.',
    [['Evacuar e socorrer', 'Custa 2 meses; +1 estabilidade.', a => { pay(a, 2); a.stab += 1; dmgProv(a, .98); return 'O socorro salvou vidas.'; }],
     ['Esperar a água baixar', '−3 estabilidade; −1% de população numa província.', a => { const p = dmgProv(a, .95); G().prov[p].pop *= .99; a.stab -= 3; return `${nm(p)} sofreu muito com a enchente.`; }]]);
  ev('seca', .7, a => true, 'Seca prolongada', a => 'A falta de chuva ameaça as lavouras.',
    [['Irrigação emergencial', 'Custa 3 meses; reduz a perda de alimentos.', a => { pay(a, 3); tm(a, 'food', -.1, 12, 'Seca'); return 'A irrigação salvou parte da safra.'; }],
     ['Importar comida', 'Custa 2 meses; −20% de alimentos por 1 ano.', a => { pay(a, 2); tm(a, 'food', -.2, 12, 'Seca'); return 'A comida importada evitou a fome.'; }]]);
  ev('furacao', .5, a => a.prov.some(p => Game.isCoast(p)), 'Furacão', a => 'Um ciclone atinge uma província costeira e a frota ancorada ali.',
    [['Socorro e reconstrução', 'Custa 2,5 meses.', a => { pay(a, 2.5); const p = pick(a.prov.filter(q => Game.isCoast(q))); const P = G().prov[p]; P.gdp *= .96; P.g.forEach(g => { if (g.o === a.id && UNITS[g.t].dom === 'S') g.n = Math.max(1, Math.floor(g.n*.85)); }); return `${nm(p)} foi atingida; a frota sofreu avarias.`; }],
     ['Reparos básicos', 'Custa 1 mês; −2 estabilidade; a frota sofre mais.', a => { pay(a, 1); const p = pick(a.prov.filter(q => Game.isCoast(q))); const P = G().prov[p]; P.gdp *= .94; P.g.forEach(g => { if (g.o === a.id && UNITS[g.t].dom === 'S') g.n = Math.max(1, Math.floor(g.n*.7)); }); a.stab -= 2; return `${nm(p)} sofreu danos graves.`; }]]);
  ev('vulcao', .2, a => true, 'Erupção vulcânica', a => 'Um vulcão entra em erupção e isola uma província.',
    [['Ajuda emergencial', 'Custa 2 meses.', a => { pay(a, 2); const p = pick(a.prov); G().prov[p].cq = null; return `${nm(p)} foi evacuada.`; }],
     ['Isolar a região', '−1 estabilidade; −10% do PIB numa província.', a => { const p = dmgProv(a, .9); a.stab -= 1; return `${nm(p)} ficou isolada.`; }]]);

  /* ---------------- espionagem e inteligência (5) ---------------- */
  ev('agente_duplo', .7, a => true, 'Agente duplo descoberto', a => 'A contrainteligência descobre um agente duplo no governo.',
    [['Usar para desinformar', '+5% de contraespionagem por 2 anos.', a => { tm(a, 'spydef', .05, 24, 'Agente duplo'); return 'O agente passou informações falsas.'; }],
     ['Prender', '+2 aprovação, +1 estabilidade, +1 infâmia.', a => { a.appr += 2; a.stab += 1; a.infamy += 1; return 'O agente foi preso.'; }]]);
  ev('vazamento_docs', .7, a => true, 'Vazamento de documentos confidenciais', a => 'Documentos sigilosos chegaram às mãos de um país rival.',
    [['Investigar o vazamento', 'Custa 1 mês; +5% de contraespionagem por 1 ano.', a => { pay(a, 1); tm(a, 'spydef', .05, 12, 'Investigação'); return 'O responsável foi identificado.'; }],
     ['Negar', '+3 infâmia, −2 aprovação.', a => { a.infamy += 3; a.appr -= 2; return 'A negativa soou pouco convincente.'; }]]);
  ev('sabotagem_ok', .6, a => rivals(a).length > 0, 'Sabotagem bem-sucedida', a => 'Agentes sabotam uma instalação de um rival.',
    [['Reivindicar a ação', 'O rival perde um prédio e 2% do PIB; +2 infâmia; relações −10.', a => { const X = pick(rivals(a)); const p = pick(X.prov), P = G().prov[p]; P.gdp *= .98; loseBld(X, p); a.infamy += 2; I.addOp(X.id, a.id, -10); return `Uma instalação em ${X.name} foi destruída.`; }],
     ['Negar a autoria', 'O rival perde um prédio e 2% do PIB.', a => { const X = pick(rivals(a)); const p = pick(X.prov), P = G().prov[p]; P.gdp *= .98; loseBld(X, p); return `Uma instalação em ${X.name} foi destruída, sem rastros.`; }]]);
  ev('rede_desmantelada', .6, a => (a.bs.spy || 0) > 0, 'Rede de espionagem desmantelada', a => 'Um país rival descobre e desmonta parte da sua rede de agentes.',
    [['Reconstruir a rede', 'Custa 2 meses; agências prontas de imediato.', a => { pay(a, 2); a.cd.spy = 0; return 'A rede foi reconstruída.'; }],
     ['Desistir por um tempo', 'Agências em reorganização por 6 meses.', a => { a.cd.spy = (a.cd.spy||0) + 6; return 'As operações foram suspensas.'; }]]);
  ev('decodificacao', .6, a => true, 'Decodificação de comunicações inimigas', a => 'Criptógrafos quebram um código de um país rival.',
    [['Explorar a informação', 'Informações exatas sobre um rival por 12 meses; +0,03 de tecnologia.', a => { const X = pick(rivals(a).length ? rivals(a) : majorsOf(a)); if (X){ a.intelUntil = a.intelUntil || {}; a.intelUntil[X.id] = G().turn + 12; } a.tech += .03; return X ? `Você agora lê as comunicações de ${X.name}.` : 'O código foi decifrado.'; }],
     ['Compartilhar com aliados', 'Relações com aliados +5.', a => { Game.alliesOf(a.id).forEach(x => I.addOp(x, a.id, 5)); return 'Os aliados agradeceram a informação.'; }]]);
})();
