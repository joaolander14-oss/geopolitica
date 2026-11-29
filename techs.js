'use strict';
/* ===== Pesquisa (v4.6): 3 trilhas, tecnologias nomeadas por era, doutrinas excludentes =====
   era = nível de tecnologia mínimo do país · req = pré-requisitos · grp = grupo excludente (escolha uma) · atk/def = bônus em combate */
const TRACKS = [
  {id:'mil', n:'Militar',            ico:'⚔️'},
  {id:'eco', n:'Economia',           ico:'💰'},
  {id:'sci', n:'Diplomacia e Ciência', ico:'🔭'}
];
const TECHS = [
  /* --- militar --- */
  {id:'m1',  trk:'mil', era:1, n:'Infantaria moderna',        ico:'🪖', fx:{mil:.03}, d:'+3% de poder militar.'},
  {id:'m2',  trk:'mil', era:2, n:'Logística motorizada',      ico:'🚚', req:['m1'], fx:{mil:.04}, d:'+4% de poder militar.'},
  {id:'m3a', trk:'mil', era:3, n:'Doutrina: Guerra relâmpago',     ico:'⚡', req:['m2'], grp:'d3', atk:.06, d:'DOUTRINA — +6% de ataque.'},
  {id:'m3b', trk:'mil', era:3, n:'Doutrina: Defesa em profundidade', ico:'🛡️', req:['m2'], grp:'d3', def:.08, d:'DOUTRINA — +8% de defesa.'},
  {id:'m3c', trk:'mil', era:3, n:'Doutrina: Guerra assimétrica',   ico:'🌿', req:['m2'], grp:'d3', def:.04, fx:{est:1, spydef:.05}, d:'DOUTRINA — +4% de defesa, +1 estabilidade, contraespionagem.'},
  {id:'m4',  trk:'mil', era:4, n:'Artilharia coordenada',     ico:'💥', req:['m2'], atk:.03, d:'+3% de ataque.'},
  {id:'m5a', trk:'mil', era:5, n:'Doutrina: Operações conjuntas',  ico:'🤝', req:['m4'], grp:'d5', atk:.05, fx:{mil:.03}, d:'DOUTRINA — +5% de ataque, +3% de poder.'},
  {id:'m5b', trk:'mil', era:5, n:'Doutrina: Fortificação total',   ico:'🏰', req:['m4'], grp:'d5', def:.07, d:'DOUTRINA — +7% de defesa.'},
  {id:'m5c', trk:'mil', era:5, n:'Doutrina: Insurgência em rede',  ico:'🕸️', req:['m4'], grp:'d5', def:.04, fx:{spydef:.1, est:1}, d:'DOUTRINA — +4% de defesa, contraespionagem, +1 estabilidade.'},
  {id:'m6',  trk:'mil', era:6, n:'Guerra em rede',            ico:'📶', req:['m4'], fx:{mil:.06}, d:'+6% de poder militar.'},
  {id:'m7a', trk:'mil', era:7, n:'Doutrina: Ataque de precisão',   ico:'🎯', req:['m6'], grp:'d7', atk:.06, d:'DOUTRINA — +6% de ataque.'},
  {id:'m7b', trk:'mil', era:7, n:'Doutrina: Escudo integrado',     ico:'🔰', req:['m6'], grp:'d7', def:.07, d:'DOUTRINA — +7% de defesa.'},
  {id:'m7c', trk:'mil', era:7, n:'Doutrina: Guerra híbrida',       ico:'🧬', req:['m6'], grp:'d7', atk:.03, def:.03, fx:{spydef:.1}, d:'DOUTRINA — +3% de ataque e defesa, contraespionagem.'},
  {id:'m8',  trk:'mil', era:8, n:'Armas de energia dirigida', ico:'🔆', req:['m6'], fx:{mil:.08}, d:'+8% de poder militar.'},
  /* --- economia --- */
  {id:'e1', trk:'eco', era:1, n:'Contabilidade padronizada', ico:'🧾', fx:{inc:.02}, d:'+2% de receita.'},
  {id:'e2', trk:'eco', era:2, n:'Mercado de crédito',        ico:'🏦', req:['e1'], fx:{eco:.002, inc:.01}, d:'+0,2% de crescimento, +1% de receita.'},
  {id:'e3', trk:'eco', era:3, n:'Industrialização',          ico:'🏭', req:['e2'], fx:{prod:.06, eco:.002}, d:'+6% de produção, +0,2% de crescimento.'},
  {id:'e4', trk:'eco', era:4, n:'Logística de comércio',     ico:'🚢', req:['e2'], fx:{trade:.1, inc:.02}, d:'Mais comércio, +2% de receita.'},
  {id:'e5', trk:'eco', era:5, n:'Automação',                 ico:'🤖', req:['e3'], fx:{prod:.08}, d:'+8% de produção.'},
  {id:'e6', trk:'eco', era:6, n:'Finanças digitais',         ico:'💳', req:['e4'], fx:{inc:.04, eco:.002}, d:'+4% de receita, +0,2% de crescimento.'},
  {id:'e7', trk:'eco', era:7, n:'Energia limpa',             ico:'🌱', req:['e5'], fx:{eco:.003, est:1}, d:'+0,3% de crescimento, +1 estabilidade.'},
  {id:'e8', trk:'eco', era:8, n:'Economia de dados',         ico:'📊', req:['e6'], fx:{inc:.05, prod:.06}, d:'+5% de receita, +6% de produção.'},
  {id:'e9', trk:'eco', era:9, n:'Pós-escassez',              ico:'♾️', req:['e7','e8'], fx:{eco:.004, prod:.08}, d:'+0,4% de crescimento, +8% de produção.'},
  /* --- diplomacia e ciência --- */
  {id:'s1', trk:'sci', era:1, n:'Educação básica',           ico:'📚', fx:{tech:.05, appr:1}, d:'+5% de pesquisa, +1 aprovação.'},
  {id:'s2', trk:'sci', era:2, n:'Imprensa e diplomacia',     ico:'📰', req:['s1'], fx:{dip:.06}, d:'+6% de diplomacia.'},
  {id:'s3', trk:'sci', era:3, n:'Universidades',             ico:'🎓', req:['s1'], fx:{tech:.08}, d:'+8% de pesquisa.'},
  {id:'s4', trk:'sci', era:4, n:'Serviço diplomático',       ico:'🕊️', req:['s2'], fx:{dip:.08, appr:2}, d:'+8% de diplomacia, +2 aprovação.'},
  {id:'s5', trk:'sci', era:5, n:'Pesquisa aplicada',         ico:'🧪', req:['s3'], fx:{tech:.1}, d:'+10% de pesquisa.'},
  {id:'s6', trk:'sci', era:6, n:'Diplomacia cultural',       ico:'🎭', req:['s4'], fx:{dip:.1, est:1}, d:'+10% de diplomacia, +1 estabilidade.'},
  {id:'s7', trk:'sci', era:7, n:'Computação',                ico:'💻', req:['s5'], fx:{tech:.12, spydef:.05}, d:'+12% de pesquisa, contraespionagem.'},
  {id:'s8', trk:'sci', era:8, n:'Inteligência artificial',   ico:'🧠', req:['s7'], fx:{tech:.15, eco:.002}, d:'+15% de pesquisa, +0,2% de crescimento.'},
  {id:'s9', trk:'sci', era:9, n:'Fronteira científica',      ico:'🚀', req:['s8','s6'], fx:{tech:.2}, d:'+20% de pesquisa.'},
  /* --- eras 10 a 12: o futuro --- */
  {id:'m9',  trk:'mil', era:10, n:'Armas autônomas',          ico:'🤖', req:['m8'], fx:{mil:.08}, d:'+8% de poder militar; aeronaves mais resistentes.'},
  {id:'m10', trk:'mil', era:11, n:'Combate multidomínio',     ico:'🌐', req:['m9'], atk:.05, def:.05, d:'+5% de ataque e defesa.'},
  {id:'m11', trk:'mil', era:12, n:'Guerra de enxame',         ico:'🐝', req:['m10'], fx:{mil:.1}, d:'+10% de poder militar; todas as unidades mais fortes.'},
  {id:'e10', trk:'eco', era:10, n:'Manufatura molecular',     ico:'⚛️', req:['e9'], fx:{prod:.1}, d:'+10% de produção.'},
  {id:'e11', trk:'eco', era:11, n:'Energia abundante',        ico:'☀️', req:['e10'], fx:{eco:.004, prod:.05}, d:'+0,4% de crescimento, +5% de produção.'},
  {id:'e12', trk:'eco', era:12, n:'Economia pós-trabalho',    ico:'🌍', req:['e11'], fx:{inc:.06, eco:.004}, d:'+6% de receita, +0,4% de crescimento.'},
  {id:'s10', trk:'sci', era:10, n:'Computação quântica',      ico:'🧿', req:['s9'], fx:{tech:.25}, d:'+25% de pesquisa.'},
  {id:'s11', trk:'sci', era:11, n:'Consciência sintética',    ico:'🧠', req:['s10'], fx:{tech:.3, dip:.1}, d:'+30% de pesquisa, +10% de diplomacia.'},
  {id:'s12', trk:'sci', era:12, n:'Ciência universal',        ico:'✨', req:['s11'], fx:{tech:.35, appr:3}, d:'+35% de pesquisa, +3 aprovação.'}
];
/* nomes das eras e melhorias que cada tecnologia dá às unidades (mesmo formato das doutrinas) */
const ERAS = ['', 'Era Industrial','Era Mecanizada','Era da Guerra Total','Guerra Fria','Era Nuclear','Era Digital','Era da Informação','Era Autônoma','Era Quântica','Era Sintética','Era Pós-escassez','Era Universal'];
const UB = {
  m1:{inf:{a:1,d:1}, mil:{d:1}}, m2:{tnk:{mv:1}, mec:{mv:1}, apc:{mv:1}}, m3a:{tnk:{a:1}, mec:{a:1}}, m3b:{'*L':{d:1}}, m3c:{mil:{d:1,hp:1}, snp:{a:1}},
  m4:{art:{a:1}, mlrs:{a:1}, spg:{a:1}}, m5a:{'*':{a:1}}, m5b:{'*L':{d:2}}, m5c:{mil:{a:1,d:1}, spc:{a:1}}, m6:{'*A':{a:1}, '*S':{d:1}},
  m7a:{tel:{a:1}, '*A':{a:1}}, m7b:{aa:{d:2}, saa:{d:2}, adm:{d:1}}, m7c:{'*stealth':{a:1,d:1}}, m8:{'*':{a:1,d:1}}, m9:{'*A':{hp:1}}, m11:{'*':{a:1}}
};
TECHS.forEach(t => { if (UB[t.id]) t.ub = UB[t.id]; });
const UB_LBL = {'*':'todas as unidades', '*L':'tropas terrestres', '*A':'aeronaves', '*S':'navios', '*stealth':'unidades furtivas'}, UB_ST = {a:'ataque', d:'defesa', hp:'vida', mv:'movimento'};
const ubText = ub => !ub ? '' : Object.keys(ub).map(k => (UB_LBL[k] || (typeof UNITS !== 'undefined' && UNITS[k] ? UNITS[k].n : k)) + ' ' + Object.keys(ub[k]).map(s => (ub[k][s] > 0 ? '+' : '') + ub[k][s] + ' ' + (UB_ST[s] || s)).join(', ')).join(' · ');
const TECHBY = {}; TECHS.forEach(t => TECHBY[t.id] = t);
const techCost = T => 40 + 25*T.era;   // custo base; o nível científico do país encarece (Game.techCostFor)   // custo base; o nível científico do país encarece (Game.techCostFor)
