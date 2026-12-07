'use strict';
/* ===== v3: tropas (base atWar + raras), mísseis, construções, recursos, doutrinas, políticas, partidos ===== */
/* dom: L terra, A ar, S mar · a = ataque [vs terra, vs ar, vs mar] · d = defesa [vs terra, vs ar, vs mar]
   hp = vida · crit = chance de crítico · mv = passos (terra), alcance em graus (ar) ou saltos marítimos (mar)
   pts = valor (custo e manutenção) · b = prédio que treina · cap = carga · vs = bônus de ataque contra tipos
   rare = desbloqueável · only = países que podem ter · mat = materiais por unidade · fuel = combustível/mês */
const UNITS = {
  /* ---- terrestres ---- */
  gen: {n:'Comandante',          ico:'⭐', dom:'L', a:[1,0,0], d:[1,0,0], hp:4,  crit:0,   mv:2, pts:6,   b:'quartel',   tech:2, aura:.20, d_:'General: +20% de ataque e defesa para as tropas terrestres na mesma batalha.'},
  mil: {n:'Milícia',             ico:'🔰', dom:'L', a:[3,0,0], d:[4,0,0], hp:7,  crit:0,   mv:1, pts:.45, b:'quartel',   tech:1, d_:'Barata e numerosa. Boa para defender.'},
  inf: {n:'Infantaria',          ico:'🪖', dom:'L', a:[4,0,0], d:[6,0,0], hp:7,  crit:.05, mv:1, pts:1,   b:'quartel',   tech:1, d_:'A espinha dorsal do exército. Defende bem.'},
  mar: {n:'Fuzileiros navais',   ico:'🥾', dom:'L', a:[7,0,0], d:[3,0,0], hp:7,  crit:.05, mv:1, pts:2.3, b:'quartel',   tech:4, stealth:1, amph:1, vs:{inf:1,mil:1}, mat:{aco:1}, d_:'Invisíveis até a batalha; sem penalidade em desembarques; +1 contra infantaria.'},
  tnk: {n:'Tanque',              ico:'🛡️', dom:'L', a:[8,0,0], d:[4,0,0], hp:7,  crit:.05, mv:2, pts:1.7, b:'blindados', tech:3, coll:2, mat:{aco:1,pecas:1}, fuel:.05, d_:'Ataque forte, anda 2 províncias por turno.'},
  art: {n:'Artilharia',          ico:'💥', dom:'L', a:[6,0,0], d:[2,0,0], hp:5,  crit:.10, mv:1, pts:1.4, b:'quartel',   tech:2, bomb:1, rng:4.5, sh:1, mat:{aco:1}, d_:'Pode bombardear províncias vizinhas sem se mover.'},
  aa:  {n:'Antiaérea',           ico:'🎯', dom:'L', a:[1,8,0], d:[3,11,0],hp:7,  crit:.05, mv:1, pts:2.6, b:'quartel',   tech:3, mat:{aco:1,eletronicos:1}, d_:'+8 de defesa contra aviões; intercepta mísseis.'},
  tel: {n:'Lançador de mísseis', ico:'🚀', dom:'L', a:[2,0,0], d:[1,0,0], hp:5,  crit:0,   mv:1, pts:3,   b:'blindados', tech:5, launcher:1, mat:{aco:1,eletronicos:2}, fuel:.03, d_:'Lança mísseis táticos, de cruzeiro, antinavio e hipersônicos.'},
  htk: {n:'Tanque pesado',       ico:'🦏', dom:'L', a:[11,0,0],d:[7,0,0], hp:10, crit:.05, mv:1, pts:3,   b:'blindados', tech:6, rare:1, coll:3, mat:{aco:2,pecas:1,ligas:1}, fuel:.08, d_:'Raro. Fortaleza sobre esteiras.'},
  spc: {n:'Forças especiais',    ico:'🗡️', dom:'L', a:[6,0,0], d:[4,0,0], hp:7,  crit:.25, mv:2, pts:3,   b:'quartel',   tech:5, rare:1, stealth:1, vs:{gen:12}, d_:'Raro. Caçadores de comandantes, furtivos e letais.'},
  genb:{n:'Comandante blindado', ico:'🎖️', dom:'L', a:[2,0,0], d:[2,0,0], hp:5,  crit:0,   mv:2, pts:8,   b:'blindados', tech:5, rare:1, aura:.15, auraT:{tnk:.35,htk:.35}, d_:'Raro. +35% para tanques, +15% para as demais tropas.'},
  kos: {n:'Cossacos',            ico:'🐎', dom:'L', a:[6,0,0], d:[5,0,0], hp:7,  crit:.10, mv:2, pts:1.6, b:'quartel',   tech:2, rare:1, only:['RUS','UKR','KA1'], d_:'Raro (Rússia, Ucrânia, Cazaquistão). Cavalaria rápida.'},
  gur: {n:'Gurkhas',             ico:'🔪', dom:'L', a:[7,0,0], d:[7,0,0], hp:8,  crit:.15, mv:1, pts:2,   b:'quartel',   tech:3, rare:1, only:['NPL','GB1','IND'], d_:'Raro (Nepal, Reino Unido, Índia). Infantaria de elite.'},
  leg: {n:'Legião Estrangeira',  ico:'🎗️', dom:'L', a:[6,0,0], d:[6,0,0], hp:8,  crit:.10, mv:1, pts:1.8, b:'quartel',   tech:3, rare:1, only:['FR1'], amph:1, d_:'Rara (França). Veteranos que desembarcam sem penalidade.'},
  mec: {n:'Infantaria mecanizada', ico:'🚙', dom:'L', a:[6,0,0], d:[6,0,0], hp:8, crit:.05, mv:2, pts:1.7, b:'blindados', tech:4, mat:{aco:1,pecas:1}, fuel:.03, d_:'Infantaria blindada rápida: anda 2 províncias.'},
  mlrs:{n:'Lança-foguetes (MLRS)', ico:'🎇', dom:'L', a:[7,0,0], d:[1,0,0], hp:5, crit:.10, mv:1, pts:2.2, b:'blindados', tech:5, bomb:1, coll:2, rng:8, sh:1.3, mat:{aco:1,eletronicos:1}, fuel:.03, d_:'Salvas devastadoras; pode bombardear sem avançar.'},
  adm: {n:'Defesa antimísseis',  ico:'🔆', dom:'L', a:[0,6,0], d:[2,10,0], hp:6, crit:0, mv:1, pts:3, b:'blindados', tech:7, mislint:.14, mat:{aco:1,chips:1,eletronicos:1}, fuel:.02, d_:'Cada unidade aumenta em 14% a chance de interceptar mísseis na província (até 60%).'},
  jun: {n:'Guerreiros de Selva', ico:'🌴', dom:'L', a:[6,0,0], d:[6,0,0], hp:8, crit:.10, mv:1, pts:1.6, b:'quartel', tech:2, rare:1, only:['BRA'], d_:'Raro (Brasil). Mestres da floresta: +40% em terreno florestal.'},
  spz: {n:'Spetsnaz',            ico:'🐻', dom:'L', a:[7,0,0], d:[4,0,0], hp:7, crit:.25, mv:2, pts:3, b:'quartel', tech:4, rare:1, only:['RUS'], stealth:1, vs:{gen:12}, d_:'Raro (Rússia). Furtivos, letais contra comandantes.'},
  seal:{n:'SEALs',               ico:'🦭', dom:'L', a:[7,0,0], d:[4,0,0], hp:7, crit:.25, mv:2, pts:3, b:'quartel', tech:5, rare:1, only:['US1'], stealth:1, amph:1, d_:'Raro (EUA). Furtivos e sem penalidade em desembarques.'},
  irgc:{n:'Guarda Revolucionária', ico:'🧿', dom:'L', a:[6,0,0], d:[7,0,0], hp:8, crit:.10, mv:1, pts:2, b:'quartel', tech:3, rare:1, only:['IRN'], d_:'Rara (Irã). Elite ideológica, ótima na defesa.'},
  snp: {n:'Franco-atirador',      ico:'🎯', dom:'L', a:[7,0,0], d:[2,0,0], hp:4, crit:.30, mv:1, pts:1.6, b:'quartel', tech:3, stealth:1, vs:{gen:10,inf:1}, d_:'Furtivo e letal: +10 contra comandantes, crítico alto.'},
  eng: {n:'Engenheiros de combate', ico:'🛠️', dom:'L', a:[2,0,0], d:[4,0,0], hp:6, crit:0, mv:1, pts:1.5, b:'quartel', tech:3, aura:.08, mat:{aco:1}, d_:'+8% de ataque e defesa para as tropas terrestres na batalha.'},
  par: {n:'Paraquedistas',         ico:'🪂', dom:'L', a:[6,0,0], d:[4,0,0], hp:7, crit:.10, mv:1, pts:2.1, b:'quartel', tech:4, amph:1, d_:'Infantaria aerotransportada: sem penalidade em desembarques.'},
  apc: {n:'Transporte blindado (APC)', ico:'🚐', dom:'L', a:[4,0,0], d:[5,0,0], hp:7, crit:.05, mv:3, pts:1.5, b:'blindados', tech:3, mat:{aco:1,pecas:1}, fuel:.03, d_:'Muito móvel: anda 3 províncias por turno.'},
  td:  {n:'Caça-tanques',          ico:'🎯', dom:'L', a:[8,0,0], d:[3,0,0], hp:6, crit:.10, mv:2, pts:2, b:'blindados', tech:4, vs:{tnk:4,htk:4,mec:3,apc:3}, mat:{aco:1,pecas:1}, fuel:.04, d_:'+4 de ataque contra blindados.'},
  spg: {n:'Artilharia autopropulsada', ico:'💢', dom:'L', a:[7,0,0], d:[2,0,0], hp:6, crit:.10, mv:2, pts:2, b:'blindados', tech:4, bomb:1, rng:3.5, sh:1.05, mat:{aco:1,pecas:1}, fuel:.03, d_:'Artilharia móvel: bombardeia e acompanha os blindados.'},
  saa: {n:'Antiaérea móvel',       ico:'🛰️', dom:'L', a:[2,9,0], d:[3,12,0], hp:7, crit:.05, mv:2, pts:3, b:'blindados', tech:5, mat:{aco:1,eletronicos:2}, fuel:.03, d_:'Antiaérea sobre esteiras: +9 contra aviões e anda 2 províncias.'},
  gdn: {n:'Guarda nacional',       ico:'🏛️', dom:'L', a:[2,0,0], d:[6,0,0], hp:7, crit:0, mv:1, pts:.7, b:'quartel', tech:2, d_:'Barata, excelente defensora de território.'},
  fo:  {n:'Observador avançado',  ico:'🔭', dom:'L', a:[1,0,0], d:[2,0,0], hp:4, crit:.05, mv:2, pts:1.2, b:'quartel', tech:3, stealth:1, spot:1, mat:{eletronicos:1}, d_:'Dirige o fogo: a artilharia na mesma província ganha +1,5° de alcance, sofre menos baixas e é menos localizada pela contrabateria.'},
  cvy: {n:'Comboio logístico',    ico:'🚜', dom:'L', a:[0,0,0], d:[1,0,0], hp:4, crit:0, mv:2, pts:.9, b:'quartel', tech:2, logi:1, mat:{aco:1}, fuel:.02, d_:'Sem força de combate: reduz o custo e a perda de eficácia por distância da capital na província onde está.'},
  pol: {n:'Polícia de ocupação',  ico:'👮', dom:'L', a:[1,0,0], d:[2,0,0], hp:5, crit:0, mv:1, pts:.5, b:'quartel', tech:2, police:1, d_:'Barata. Reduz a revolta e o risco de secessão no território onde está estacionada.'},
  ewv: {n:'Guerra eletrônica',    ico:'📡', dom:'L', a:[0,2,0], d:[2,3,0], hp:5, crit:0, mv:2, pts:2.4, b:'blindados', tech:6, ew:1, mat:{aco:1,eletronicos:2,chips:1}, fuel:.03, d_:'Atrapalha mísseis (−12% de dano cada, até 3) e esconde suas unidades furtivas dos radares inimigos.'},
  /* ---- aéreas ---- */
  drn: {n:'Drone de reconhecimento', ico:'🔭', dom:'A', a:[0,0,0], d:[1,1,0], hp:3, crit:0, mv:30, pts:1.2, b:'basearea', tech:5, recon:1, stealth:1, mat:{eletronicos:1,aluminio:1}, fuel:.01, d_:'Revela unidades furtivas e dá +10% de eficácia às batalhas. Barato.'},
  kam: {n:'Drone kamikaze',      ico:'💣', dom:'A', a:[8,3,7], d:[0,0,0], hp:1, crit:.05, mv:18, pts:.9, b:'basearea', tech:6, oneshot:1, mat:{eletronicos:1,aluminio:1}, d_:'Descartável: ataca com força e é consumido na batalha.'},
  amc: {n:'Drone de ataque',     ico:'🛸', dom:'A', a:[5,2,0], d:[7,2,0], hp:7,  crit:.05, mv:10, pts:.7, b:'basearea', tech:2, mat:{aluminio:1}, fuel:.03, d_:'Drone armado barato: bom contra tropas, vulnerável a caças.'},
  heli:{n:'Helicóptero',         ico:'🚁', dom:'A', a:[6,1,0], d:[4,1,0], hp:7,  crit:.05, mv:10, pts:2.4, b:'basearea', tech:4, vs:{inf:3,mil:3,kos:3}, mat:{aluminio:1,pecas:1}, fuel:.05, d_:'Devastador contra infantaria e milícia.'},
  ftr: {n:'Caça',                ico:'✈️', dom:'A', a:[3,8,3], d:[2,9,2], hp:7,  crit:.05, mv:22, pts:3,  b:'basearea', tech:4, mat:{aluminio:2,eletronicos:1,titanio:1}, fuel:.06, d_:'Domina os céus e escolta bombardeiros.'},
  bmb: {n:'Bombardeiro',         ico:'🛩️', dom:'A', a:[9,0,6], d:[6,4,0], hp:7,  crit:.05, mv:32, pts:2.3, b:'basearea', tech:5, coll:4, mat:{aluminio:3,eletronicos:1}, fuel:.08, d_:'Destrói tropas, navios e prédios; lança mísseis de cruzeiro.', launcher:1},
  stl: {n:'Bombardeiro furtivo', ico:'🦇', dom:'A', a:[10,0,7],d:[4,4,0], hp:7,  crit:.10, mv:34, pts:4.3, b:'basearea', tech:7, stealth:1, coll:3, mat:{aluminio:2,eletronicos:2,chips:2,titanio:2,terras_raras:1}, fuel:.08, launcher:1, d_:'Invisível até a batalha; pode lançar armas nucleares.'},
  awc: {n:'Avião sentinela',     ico:'📡', dom:'A', a:[1,1,0], d:[4,4,0], hp:7,  crit:0,   mv:40, pts:5.7, b:'basearea', tech:5, recon:1, mat:{aluminio:2,eletronicos:2,chips:1,terras_raras:1}, fuel:.05, d_:'Revela unidades furtivas e dá +15% às batalhas no alcance.'},
  atr: {n:'Transporte aéreo',    ico:'🛬', dom:'A', a:[1,0,0], d:[2,2,0], hp:7,  crit:0,   mv:26, pts:8.6, b:'basearea', tech:5, cap:{L:3}, mat:{aluminio:3,pecas:1}, fuel:.08, d_:'Leva 3 unidades terrestres pelo ar (paraquedistas).'},
  int: {n:'Interceptador',        ico:'⚡', dom:'A', a:[1,10,2], d:[2,11,2], hp:6, crit:.05, mv:26, pts:3.4, b:'basearea', tech:6, mat:{aluminio:2,eletronicos:2,titanio:1}, fuel:.07, d_:'Rápido caçador de bombardeiros: +10 contra aviões.'},
  stf: {n:'Caça furtivo',         ico:'🥷', dom:'A', a:[5,10,5], d:[3,10,3], hp:7, crit:.10, mv:26, pts:5.5, b:'basearea', tech:8, stealth:1, mat:{aluminio:2,eletronicos:3,chips:2,titanio:2,terras_raras:1}, fuel:.07, d_:'Invisível até a batalha; supremacia aérea.'},
  sbm: {n:'Bombardeiro estratégico', ico:'🛫', dom:'A', a:[12,0,8], d:[6,3,0], hp:9, crit:.05, mv:45, pts:5.5, b:'basearea', tech:7, coll:5, launcher:1, mat:{aluminio:4,eletronicos:2,titanio:1}, fuel:.1, d_:'Alcance enorme e bombas pesadas; lança mísseis.'},
  mal: {n:'Drone MALE',           ico:'🛩️', dom:'A', a:[3,0,2], d:[3,1,0], hp:5, crit:.05, mv:34, pts:1.8, b:'basearea', tech:5, recon:1, mat:{eletronicos:2,aluminio:1}, fuel:.03, d_:'Drone de longa permanência: reconhece e ataca.'},
  atk: {n:'Avião-tanque',        ico:'🛢️', dom:'A', a:[0,0,0], d:[2,2,0], hp:6, crit:0, mv:26, pts:4, b:'basearea', tech:5, tank:1, mat:{aluminio:2,pecas:1}, fuel:.06, d_:'Reabastece em voo: +35% de alcance para os aviões que o acompanham.'},
  mpa: {n:'Patrulha marítima',    ico:'🛩️', dom:'A', a:[0,0,9], d:[2,2,0], hp:6, crit:.05, mv:36, pts:3.2, b:'basearea', tech:4, recon:1, vs:{sub:4}, mat:{aluminio:2,eletronicos:1}, fuel:.05, d_:'Ataca navios e submarinos sem precisar de porta-aviões; detecta submarinos.'},
  ewa: {n:'Avião de guerra eletrônica', ico:'📶', dom:'A', a:[0,0,0], d:[3,3,0], hp:6, crit:0, mv:28, pts:4.5, b:'basearea', tech:6, ew:1, mat:{aluminio:2,eletronicos:3,chips:1}, fuel:.06, d_:'Atrapalha mísseis (−12% de dano por aeronave, até 3) e esconde suas unidades furtivas dos radares inimigos.'},
  gun: {n:'Avião-canhão',          ico:'🛬', dom:'A', a:[10,1,2], d:[3,1,0], hp:8, crit:.05, mv:14, pts:2.8, b:'basearea', tech:5, vs:{inf:3,mil:3,kos:3}, mat:{aluminio:2,pecas:1}, fuel:.06, d_:'Voo lento e muito armado: devastador contra tropas a céu aberto.'},
  htr: {n:'Helicóptero de transporte pesado', ico:'🚁', dom:'A', a:[1,0,0], d:[2,1,0], hp:6, crit:0, mv:16, pts:4, b:'basearea', tech:5, cap:{L:5}, mat:{aluminio:2,pecas:1}, fuel:.06, d_:'Leva 5 unidades terrestres por ar a curta distância.'},
  swm: {n:'Enxame de drones suicidas', ico:'🐝', dom:'A', a:[7,2,6], d:[0,0,0], hp:1, crit:.05, mv:16, pts:1.6, b:'basearea', tech:7, oneshot:1, stealth:1, mat:{eletronicos:2,aluminio:1}, d_:'Dezenas de drones descartáveis: ataque em massa difícil de deter.'},
  /* ---- navais ---- */
  pb:  {n:'Lancha de patrulha costeira', ico:'🚤', dom:'S', a:[1,1,4], d:[1,2,3], hp:3, crit:.05, mv:6, pts:1.2, b:'baseNaval', tech:2, mat:{aco:1}, fuel:.02, d_:'Entrada barata na marinha: rápida, fraca e boa para patrulhar a costa.'},
  usv: {n:'Drone de superfície',  ico:'🛥️', dom:'S', a:[0,0,5], d:[0,0,2], hp:2, crit:.05, mv:6, pts:1, b:'baseNaval', tech:6, recon:1, mat:{eletronicos:1}, fuel:.01, d_:'Barco-robô barato: reconhece e ataca navios.'},
  uuv: {n:'Drone subaquático',    ico:'🐟', dom:'S', a:[0,0,6], d:[0,0,1], hp:2, crit:.1, mv:5, pts:1.4, b:'baseNaval', tech:7, stealth:1, mat:{eletronicos:1,aco:1}, d_:'Torpedo autônomo e furtivo.'},
  rep: {n:'Navio de apoio e reparo', ico:'🩺', dom:'S', a:[0,0,0], d:[0,0,2], hp:8, crit:0, mv:4, pts:3.5, b:'baseNaval', tech:4, aura:.12, mat:{aco:2}, fuel:.04, d_:'+12% para a frota na batalha: reparos e socorro no mar.'},
  ars: {n:'Navio-arsenal',        ico:'🚀', dom:'S', a:[0,0,3], d:[0,0,3], hp:10, crit:0, mv:3, pts:7, b:'baseNaval', tech:7, launcher:1, mat:{aco:4,eletronicos:3,chips:1}, fuel:.07, d_:'Cheio de células de mísseis: lança cruzeiro, antinavio e hipersônicos do mar.'},
  cor: {n:'Corveta',             ico:'🚣', dom:'S', a:[2,3,6], d:[1,3,5], hp:5, crit:.05, mv:5, pts:2, b:'baseNaval', tech:2, launcher:1, mat:{aco:2}, fuel:.03, d_:'Barata e rápida; lança mísseis antinavio.'},
  min: {n:'Minas navais',        ico:'🧲', dom:'S', a:[0,0,0], d:[0,0,1], hp:3, crit:0, mv:3, pts:1.2, b:'baseNaval', tech:3, stealth:1, mine:1, mat:{aco:1}, d_:'Minere uma zona: navios inimigos que entrarem perdem parte da frota.'},
  sub: {n:'Submarino',           ico:'🐋', dom:'S', a:[0,0,8], d:[0,0,5], hp:7,  crit:.10, mv:4, pts:2.9, b:'baseNaval', tech:4, stealth:1, mat:{aco:2}, fuel:.04, launcher:1, d_:'Furtivo: +40% de dano contra navios.'},
  trn: {n:'Transporte',          ico:'⛴️', dom:'S', a:[0,0,1], d:[0,0,2], hp:7,  crit:0,   mv:3, pts:3.6, b:'baseNaval', tech:1, cap:{L:10}, mat:{aco:2}, fuel:.04, d_:'Leva 10 unidades terrestres pelo mar.'},
  des: {n:'Destróier',           ico:'🚤', dom:'S', a:[3,3,9], d:[2,4,7], hp:7,  crit:.05, mv:4, pts:3.6, b:'baseNaval', tech:3, coll:2, launcher:1, mat:{aco:3,eletronicos:1}, fuel:.05, d_:'Escolta versátil; lança mísseis de cruzeiro e antinavio.'},
  cru: {n:'Cruzador',            ico:'🚢', dom:'S', a:[5,5,8], d:[3,6,7], hp:9,  crit:.05, mv:4, pts:5,   b:'baseNaval', tech:4, bomb:1, launcher:1, mat:{aco:4,eletronicos:2}, fuel:.06, d_:'Bombardeia a costa e lança mísseis.'},
  bsh: {n:'Encouraçado',         ico:'🛳️', dom:'S', a:[10,2,10],d:[6,3,9],hp:14, crit:.05, mv:3, pts:8,   b:'baseNaval', tech:5, rare:1, bomb:1, coll:3, mat:{aco:8,ligas:2}, fuel:.08, d_:'Raro. O canhão mais forte dos mares.'},
  car: {n:'Porta-aviões',        ico:'🔱', dom:'S', a:[0,2,2], d:[0,4,3], hp:12, crit:0,   mv:3, pts:12,  b:'baseNaval', tech:6, cap:{A:6}, mat:{aco:8,eletronicos:3,ligas:1}, fuel:.1, d_:'Leva 6 aeronaves pelo oceano.'},
  ssbn:{n:'Submarino lançador',  ico:'🦈', dom:'S', a:[0,0,4], d:[0,0,4], hp:8,  crit:0,   mv:3, pts:9,   b:'baseNaval', tech:7, stealth:1, launcher:1, mat:{aco:3,eletronicos:2,chips:1,titanio:1}, fuel:.06, d_:'Lança mísseis de cruzeiro, balísticos e nucleares do mar.'},
  msw: {n:'Caça-minas',          ico:'🧹', dom:'S', a:[0,0,1], d:[0,0,3], hp:5, crit:0, mv:4, pts:2, b:'baseNaval', tech:3, sweep:1, mat:{aco:2}, fuel:.03, d_:'Limpa minas navais da zona onde está e atravessa campos minados com poucas perdas.'},
  tkr: {n:'Navio-tanque',        ico:'⛽', dom:'S', a:[0,0,0], d:[0,0,2], hp:7, crit:0, mv:4, pts:3, b:'baseNaval', tech:3, tank:1, mat:{aco:2}, fuel:.04, d_:'Reabastece no mar: +2 saltos de alcance para a frota que o acompanha.'},
  frg: {n:'Fragata',              ico:'⚓', dom:'S', a:[2,5,6], d:[2,6,5], hp:6, crit:.05, mv:5, pts:2.8, b:'baseNaval', tech:4, launcher:1, mat:{aco:2,eletronicos:1}, fuel:.04, d_:'Escolta antissubmarino e antiaérea de custo moderado.'},
  lhd: {n:'Navio de assalto anfíbio', ico:'🏝️', dom:'S', a:[1,3,2], d:[1,4,3], hp:11, crit:0, mv:3, pts:9, b:'baseNaval', tech:6, cap:{L:12,A:4}, mat:{aco:6,eletronicos:2,ligas:1}, fuel:.08, d_:'Leva 12 unidades terrestres e 4 aeronaves.'},
  ssn: {n:'Submarino nuclear de ataque', ico:'🌊', dom:'S', a:[0,0,10], d:[0,0,6], hp:8, crit:.10, mv:5, pts:6, b:'baseNaval', tech:7, stealth:1, launcher:1, mat:{aco:3,eletronicos:2,chips:1,titanio:1}, fuel:.05, d_:'Furtivo, rápido e mortal contra navios.'},
  genn:{n:'Almirante',           ico:'🧭', dom:'S', a:[1,1,1], d:[1,1,1], hp:6,  crit:0,   mv:4, pts:8,   b:'baseNaval', tech:5, rare:1, aura:.25, d_:'Raro. +25% para a frota na mesma batalha.'}
};
const UNIT_ORDER = ['gen','mil','inf','mar','mec','tnk','art','mlrs','aa','adm','tel','htk','spc','genb','kos','gur','leg','jun','spz','seal','irgc','snp','eng','par','apc','td','spg','saa','gdn','fo','cvy','pol','ewv','amc','drn','kam','heli','ftr','int','stf','bmb','sbm','stl','mal','awc','atr','atk','mpa','ewa','gun','htr','swm','pb','usv','uuv','rep','ars','cor','msw','tkr','min','sub','trn','frg','des','cru','bsh','car','lhd','ssn','ssbn','genn'];
const LANDT = UNIT_ORDER.filter(t => UNITS[t].dom==='L');
const AIRT = UNIT_ORDER.filter(t => UNITS[t].dom==='A' && !['drn','awc','atr','atk','ewa','htr'].includes(t)), SHIPT = UNIT_ORDER.filter(t => UNITS[t].dom==='S' && !['min','trn','genn','msw','tkr','rep'].includes(t));
/* ---- mísseis ---- */
const MISSILES = {
  tatico:    {n:'Míssil tático',        ico:'🧨', rng:8,   dmg:45,  dom:[1,0,0], tech:4, pts:1.2, mat:{aco:1,eletronicos:1},             lau:['tel','silo'], d:'Curto alcance, destrói tropas terrestres.'},
  cruzeiro:  {n:'Míssil de cruzeiro',   ico:'🛰️', rng:25,  dmg:35,  dom:[1,0,1], tech:5, pts:2,   mat:{eletronicos:2,titanio:1},          lau:['tel','des','cru','sub','ssbn','bmb','stl','sbm','ssn','frg','ars'], bld:.6, d:'Preciso: tropas, navios e 60% de chance de destruir um prédio.'},
  antinavio: {n:'Míssil antinavio',     ico:'🌊', rng:14,  dmg:55,  dom:[0,0,1], tech:4, pts:1.5, mat:{eletronicos:1,aco:1},             lau:['tel','des','cru','bateria','frg','ars','ssn'], d:'Afunda navios em zonas marítimas ou portos.'},
  balistico: {n:'Míssil balístico',     ico:'☄️', rng:50,  dmg:80,  dom:[1,0,0], tech:6, pts:4,   mat:{eletronicos:3,titanio:2,tungstenio:1}, lau:['silo','ssbn'], gdp:.02, bld:.4, d:'Médio alcance; atinge tropas, economia e prédios.'},
  icbm:      {n:'ICBM convencional',    ico:'🌍', rng:400, dmg:100, dom:[1,0,0], tech:8, pts:7,   mat:{eletronicos:2,chips:2,titanio:3,tungstenio:2}, lau:['silo'], gdp:.03, bld:.5, d:'Alcance global.'},
  hiper:     {n:'Míssil hipersônico',   ico:'🌀', rng:35,  dmg:65,  dom:[1,0,1], tech:9, pts:5,   mat:{eletronicos:2,chips:2,titanio:3,terras_raras:1},          lau:['tel','des','cru','silo','ars'], noint:1, rare:1, bld:.5, d:'Raro. Não pode ser interceptado.'},
  scorcher:  {n:'Míssil Scorcher',      ico:'🔥', rng:15,  dmg:220, dom:[1,0,0], tech:6, pts:8,   mat:{eletronicos:3,combustivel:6},      lau:['tel','silo'], rare:1, bld:.8, gdp:.03, d:'Raro (do atWar). Aniquila tudo numa província.'},
  nuclear:   {n:'Míssil nuclear',       ico:'☢️', rng:400, dmg:0,   dom:[1,1,1], tech:5, pts:10,  mat:{uranio:4,eletronicos:2,chips:1,titanio:2}, lau:['silo','ssbn','stl','bmb','sbm'], nuke:1, d:'Devastação total. O mundo inteiro reagirá.'}
};
const MIS_ORDER = Object.keys(MISSILES);
/* modernização: unidade antiga → mais nova do mesmo papel (paga 35% do custo da nova) */
const UPGRADE = {mil:'inf', inf:'mec', tnk:'htk', art:'spg', aa:'saa', cor:'frg', frg:'des', des:'cru', sub:'ssn', ftr:'stf', amc:'mal', bmb:'sbm'};
/* especialização regional de províncias */
const SPEC = {agr:{n:'Agrícola', ico:'🌾', d:'Fazendas rendem +25%; minas e poços −8%.'}, ext:{n:'Extrativista', ico:'⛏️', d:'Minas e poços rendem +20%; fazendas −8%.'}, ind:{n:'Industrial', ico:'🏭', d:'A província cresce +0,6% ao ano a mais; extração −8%.'}, com:{n:'Comercial', ico:'🏪', d:'O PIB da província conta +5% na arrecadação.'}};
/* projetos nacionais ("maravilhas"): sumidouro de dinheiro com bônus permanente */
const WONDERS = {
  monumento:{n:'Monumento nacional', ico:'🗿', cost:10, time:12, tech:1, fx:{est:2, dip:.08, appr:3}, d:'+2 estabilidade, +3 aprovação, +8% diplomacia.'},
  canal:{n:'Canal interoceânico', ico:'🚢', cost:14, time:18, tech:3, fx:{trade:.15, inc:.04}, d:'+4% de receita e mais comércio.'},
  academia:{n:'Academia de ciências', ico:'🔭', cost:16, time:18, tech:4, fx:{tech:.2, dip:.1}, d:'+20% de pesquisa, +10% diplomacia.'},
  megacidade:{n:'Megacidade modelo', ico:'🏙️', cost:18, time:18, tech:5, fx:{est:3, eco:.003, pop:.001}, d:'+3 estabilidade, +0,3% de crescimento.'},
  escudo:{n:'Escudo nacional integrado', ico:'🛡️', cost:22, time:24, tech:7, fx:{mil:.12, spydef:.1}, d:'+12% de poder militar, contraespionagem.'},
  fusao:{n:'Reator de fusão', ico:'☀️', cost:26, time:24, tech:8, fx:{eco:.006, prod:.08}, d:'+0,6% de crescimento, +8% de produção.'},
  elevador:{n:'Elevador espacial', ico:'🛗', cost:30, time:24, tech:8, fx:{tech:.3, eco:.004}, d:'+30% de pesquisa, +0,4% de crescimento.'}
};
/* munição por unidade e disparo (consome estoque do país) */
const AMMO = {art:{aco:.012}, spg:{aco:.012}, mlrs:{aco:.025, combustivel:.01}};
/* ---- recursos (estilo Rise of Nations) ---- */
const RESOURCES = {
  alimentos:{n:'Alimentos', ico:'🌾', p:.4,  raw:1}, petroleo:{n:'Petróleo', ico:'🛢️', p:.8, raw:1}, carvao:{n:'Carvão', ico:'⚫', p:.3, raw:1},
  ferro:{n:'Ferro', ico:'🔩', p:.4, raw:1}, cobre:{n:'Cobre', ico:'🟠', p:.7, raw:1}, ouro:{n:'Ouro', ico:'🥇', p:2.5, raw:1},
  aluminio:{n:'Alumínio', ico:'🥫', p:.8, raw:1}, titanio:{n:'Titânio', ico:'💠', p:2, raw:1}, tungstenio:{n:'Tungstênio', ico:'🔶', p:1.8, raw:1},
  cromo:{n:'Cromo', ico:'🪙', p:1, raw:1}, terras_raras:{n:'Terras raras', ico:'🔮', p:5, raw:1}, fosfato:{n:'Fosfato', ico:'🧂', p:.5, raw:1}, uranio:{n:'Urânio', ico:'🟢', p:3, raw:1}, diamante:{n:'Diamante', ico:'🔷', p:4, raw:1},
  aco:{n:'Aço', ico:'🧱', p:1}, combustivel:{n:'Combustível', ico:'⛽', p:1.2}, eletronicos:{n:'Eletrônicos', ico:'💻', p:3},
  fertilizante:{n:'Fertilizante', ico:'🌱', p:.8}, bens:{n:'Bens de consumo', ico:'🛍️', p:1.5}, pecas:{n:'Peças de motor', ico:'⚙️', p:2},
  energia:{n:'Energia', ico:'💡', p:1}, ligas:{n:'Ligas especiais', ico:'🔗', p:2.5}, chips:{n:'Semicondutores', ico:'🧠', p:6}, luxo:{n:'Joias e luxo', ico:'💍', p:6}
};
const RES_ORDER = Object.keys(RESOURCES);
const MINERALS = ['carvao','ferro','cobre','ouro','aluminio','titanio','tungstenio','cromo','fosfato','uranio','diamante','terras_raras'];
const RES_NAMES = Object.assign({agr:'Terra fértil', none:'Sem jazidas'}, Object.fromEntries(RES_ORDER.map(r => [r, RESOURCES[r].n])));
const RES_AFFINITY = { petroleo:'SAU RUS IRN IRQ KWT ARE QAT NGA VEN NOR LBY DZA AGO KA1 OMN BRA US1 CAN MEX COL ECU AZE TKM GAB COG GNQ SDS SDN BRN', ferro:'AU1 BRA CH1 IND RUS UKR SWE CAN ZAF MRT', cobre:'CHL PER COD ZMB US1 AU1 MNG', ouro:'ZAF GHA AU1 RUS PER MLI TZA CAN', aluminio:'GIN AU1 CH1 BRA JAM IND', titanio:'RUS ZAF AU1 CH1 MOZ', tungstenio:'CH1 RUS VNM BOL', cromo:'ZAF KA1 TUR IND ZWE', fosfato:'MAR SAH CH1 US1 JOR', uranio:'KA1 CAN AU1 NAM NER UZB RUS', diamante:'BWA COD RUS AU1 AGO ZAF CAN', terras_raras:'CH1 US1 AU1 BRA VNM RUS IND MMR GRL', carvao:'CH1 IND US1 AU1 IDN RUS ZAF POL DEU' };
const RES_AFF_P = {terras_raras:{CH1:.72, US1:.3, AU1:.3}};
const CHIPMAKERS = ['TWN','KOR','JPN','NL1','US1'];
/* níveis de construção: multiplicador de efeito e custo; tecnologia mínima por nível */
const LVL_MULT = lv => lv>=3 ? 2.5 : lv===2 ? 1.8 : 1;
const LVL_TECH = [0,0,3,6];
const INIT_CARTELS = [{n:'OPEP', r:'petroleo', m:'SAU IRN IRQ KWT ARE VEN NGA LBY DZA AGO GAB COG GNQ'}];
/* receitas das fábricas (por lote) */
const RECIPES = {
  siderurgica:{in:{ferro:2,carvao:1}, out:{aco:2}}, refinaria:{in:{petroleo:2}, out:{combustivel:2}}, eletronica:{in:{cobre:1,ouro:.5,aluminio:.5}, out:{eletronicos:2}},
  fertilizantes:{in:{fosfato:2}, out:{fertilizante:3}}, bensconsumo:{in:{aco:.5,alimentos:1}, out:{bens:3}}, pecasf:{in:{aco:1,aluminio:1}, out:{pecas:2}},
  metalurgica:{in:{cromo:1,aco:1}, out:{ligas:2}}, semicond:{in:{terras_raras:.6,cobre:1,ouro:.3}, out:{chips:2}}, joalheria:{in:{diamante:1,ouro:.5}, out:{luxo:3}}
};
/* ---- construções ---- */
const BUILDINGS = {
  /* economia (extração + indústria) */
  fazenda:  {n:'Fazenda',            ico:'🧑‍🌾', cat:'eco', cost:2,   time:3, fx:{gdp:.05}, prod:{alimentos:4}, d:'+5% PIB e produz alimentos (+50% em terra fértil).'},
  mina:     {n:'Mina',               ico:'⛏️', cat:'eco', cost:3.5, time:4, fx:{gdp:.06}, res:'mineral', d:'Extrai o minério da província (+6% PIB). Exige jazida mineral.'},
  petroleo: {n:'Poço de petróleo',   ico:'🌋', cat:'eco', cost:6,   time:5, fx:{gdp:.10}, res:'petroleo', prod:{petroleo:4}, d:'+10% PIB e extrai petróleo.'},
  fabrica:  {n:'Fábrica',            ico:'🏭', cat:'eco', cost:5,   time:5, fx:{gdp:.05}, d:'+5% PIB. Consome aço e energia todo mês.'},
  usina:    {n:'Usina térmica',      ico:'⚡', cat:'eco', cost:4,   time:4, fx:{gdp:.03, grow:.0005}, power:{in:['carvao','combustivel'], q:.8, out:6}, d:'Queima carvão ou combustível: +6 energia/mês.'},
  usinanuclear:{n:'Usina nuclear',   ico:'⚛️', cat:'eco', cost:12,  time:9, fx:{gdp:.04, grow:.0008}, power:{in:['uranio'], q:.3, out:16}, lim:3, techreq:6, d:'Queima urânio: +16 energia/mês. Exige tecnologia 6.'},
  hidro:    {n:'Hidrelétrica',       ico:'💧', cat:'eco', cost:8,   time:7, fx:{gdp:.03, grow:.0005}, power:{in:[], q:0, out:5}, lim:6, d:'Energia limpa sem combustível: +5 energia/mês.'},
  porto:    {n:'Porto comercial',    ico:'🚛', cat:'eco', cost:4,   time:4, fx:{gdp:.07, trade:.03}, coast:1, d:'+7% PIB e melhores preços no mercado. Costeira.'},
  banco:    {n:'Banco',              ico:'🏦', cat:'eco', cost:5,   time:5, fx:{gdp:.03, inc:.012, upk:-.03}, lim:3, d:'+1,2% arrecadação e −3% de manutenção das tropas (como no atWar).'},
  universidade:{n:'Universidade',    ico:'🎓', cat:'eco', cost:6,   time:6, fx:{tech:.10}, lim:4, d:'+10% de velocidade de pesquisa.'},
  turismo:  {n:'Complexo turístico', ico:'🏖️', cat:'eco', cost:3,   time:4, fx:{gdp:.05, stab:.4}, d:'+5% PIB e +0,4 de estabilidade.'},
  ferrovia: {n:'Ferrovia',           ico:'🚆', cat:'eco', cost:3,   time:3, fx:{gdp:.04, grow:.0006}, d:'+4% PIB e +0,06% de crescimento nacional.'},
  siderurgica:{n:'Siderúrgica',      ico:'🏗️', cat:'ind', cost:5,   time:5, fx:{gdp:.04}, recipe:'siderurgica', d:'2 ferro + 1 carvão → 2 aço (3 lotes/mês).'},
  refinaria:{n:'Refinaria',          ico:'🛠️', cat:'ind', cost:5,   time:5, fx:{gdp:.04}, recipe:'refinaria', d:'2 petróleo → 2 combustível.'},
  eletronica:{n:'Fábrica de eletrônicos', ico:'🖥️', cat:'ind', cost:7, time:6, fx:{gdp:.06}, recipe:'eletronica', d:'Cobre, ouro e alumínio → eletrônicos.'},
  fertilizantes:{n:'Fábrica de fertilizantes', ico:'🧫', cat:'ind', cost:4, time:4, fx:{gdp:.02}, recipe:'fertilizantes', d:'2 fosfato → 3 fertilizante (fazendas +30%).'},
  bensconsumo:{n:'Fábrica de bens de consumo', ico:'🏬', cat:'ind', cost:4, time:4, fx:{gdp:.05}, recipe:'bensconsumo', d:'Aço + alimentos → bens de consumo.'},
  metalurgica:{n:'Metalurgia de ligas', ico:'⚗️', cat:'ind', cost:6, time:5, fx:{gdp:.04}, recipe:'metalurgica', d:'Cromo + aço → ligas especiais (tanques pesados, encouraçados).'},
  semicond: {n:'Fábrica de semicondutores', ico:'🔬', cat:'ind', cost:10, time:8, fx:{gdp:.07}, recipe:'semicond', techreq:6, d:'Terras raras, cobre e ouro → chips (mísseis avançados, furtivos). Taiwan, Coreia, Japão, Holanda e EUA produzem 50% mais. Exige tecnologia 6.'},
  joalheria:{n:'Joalheria e luxo',   ico:'💎', cat:'ind', cost:5,   time:4, fx:{gdp:.04}, recipe:'joalheria', d:'Diamante + ouro → joias de luxo, muito valiosas.'},
  pecasf:   {n:'Fábrica de peças',   ico:'🛞', cat:'ind', cost:6,   time:5, fx:{gdp:.05}, recipe:'pecasf', d:'Aço + alumínio → peças de motor.'},
  /* militares */
  quartel:  {n:'Quartel',            ico:'🏕️', cat:'mil', cost:2.5, time:3, fx:{def:.15}, d:'Treina tropas terrestres comuns. +15% defesa.'},
  blindados:{n:'Fábrica de blindados',ico:'🔧',cat:'mil', cost:6,   time:5, fx:{def:.05}, d:'Treina tanques e lançadores de mísseis.'},
  basearea: {n:'Base aérea',         ico:'🛫', cat:'mil', cost:6,   time:5, fx:{}, d:'Treina aeronaves.'},
  baseNaval:{n:'Base naval',         ico:'🏝️', cat:'mil', cost:6,   time:5, fx:{}, coast:1, d:'Treina navios (costeira).'},
  fortaleza:{n:'Fortificações',      ico:'🏯', cat:'mil', cost:4,   time:4, fx:{def:.50}, d:'+50% de defesa terrestre na província.'},
  radar:    {n:'Rede de radares',    ico:'📶', cat:'mil', cost:3,   time:3, fx:{aa:.30}, d:'−30% de ataque aéreo inimigo aqui; revela furtivos e +10% de interceptação.'},
  antiaerea:{n:'Defesas antiaéreas', ico:'☂️', cat:'mil', cost:5,   time:4, fx:{aa:.25}, d:'+25% contra aviões e +35% de chance de interceptar mísseis.'},
  bateria:  {n:'Bateria costeira',   ico:'🏰', cat:'mil', cost:4,   time:4, fx:{}, coast:1, d:'+100% de defesa contra navios e lança mísseis antinavio.'},
  recrutamento:{n:'Centro de recrutamento', ico:'📋', cat:'mil', cost:5, time:4, fx:{}, lim:4, d:'Gera reforços de milícia grátis todo mês (como no atWar).'},
  fabmissil:{n:'Fábrica de mísseis', ico:'🧯', cat:'mil', cost:8,   time:6, fx:{}, d:'Produz mísseis para o estoque nacional.'},
  silo:     {n:'Silo de mísseis',    ico:'🕳️', cat:'mil', cost:10,  time:8, fx:{}, d:'Lança mísseis balísticos, ICBMs e nucleares.'},
  academia: {n:'Academia militar',   ico:'🏫', cat:'mil', cost:6,   time:6, fx:{tech:.06, mil:.05}, lim:3, d:'+6% pesquisa e +5% de eficácia das tropas.'},
  /* governo */
  palacio:  {n:'Palácio do governo', ico:'🏛️', cat:'gov', cost:8,   time:6, fx:{stab:2.5, inc:.015}, lim:1, d:'+2,5 estab. e +1,5% arrecadação. 1 por nação.'},
  parlamento:{n:'Parlamento',        ico:'🏤', cat:'gov', cost:5,   time:5, fx:{law:.08, stab:1}, lim:2, d:'+8% de aprovação de leis e +1 estabilidade.'},
  tribunal: {n:'Tribunal superior',  ico:'⚖️', cat:'gov', cost:5,   time:5, fx:{corr:-.05}, lim:3, d:'−5% de corrupção.'},
  policia:  {n:'Quartel de polícia', ico:'👮', cat:'gov', cost:3,   time:3, fx:{stab:1.8}, lim:4, d:'+1,8 estabilidade e menos revolta em anexados.'},
  inteligencia:{n:'Agência de inteligência', ico:'🕵️', cat:'gov', cost:5, time:5, fx:{spy:1}, lim:2, d:'Espionagem mais rápida e eficaz.'},
  embaixada:{n:'Complexo diplomático', ico:'🤝', cat:'gov', cost:4,  time:4, fx:{dip:.04}, lim:3, d:'+4% diplomacia.'},
  receita:  {n:'Receita federal',    ico:'🧾', cat:'gov', cost:4,   time:4, fx:{inc:.02}, lim:3, d:'+2% de arrecadação.'},
  propaganda:{n:'Ministério da propaganda', ico:'📢', cat:'gov', cost:3, time:3, fx:{appr:2, stab:.5}, lim:2, d:'+2 aprovação, +0,5 estabilidade.'},
  hospital: {n:'Hospital',               ico:'🏥', cat:'civ', cost:5, time:5, fx:{qsau:2.2, stab:.15}, lim:8, techreq:2, d:'Sobe a nota de saúde do país (+2,2 por hospital, com retorno decrescente).'},
  escola:   {n:'Escola e universidade pública', ico:'🏫', cat:'civ', cost:4, time:4, fx:{qedu:1.8, tech:.02}, lim:8, d:'Sobe a nota de educação (+1,8) e um pouco a pesquisa.'},
  parque:   {n:'Parque e praça',         ico:'🌳', cat:'civ', cost:3, time:3, fx:{qamb:1.6, stab:.2}, lim:8, d:'Sobe a nota de meio ambiente (+1,6) e a estabilidade.'},
  cultura:  {n:'Centro cultural',        ico:'🎭', cat:'civ', cost:4, time:4, fx:{qlib:1.3, appr:.25}, lim:6, d:'Sobe a nota de liberdade (+1,3) e a aprovação do governo.'},
  moradia:  {n:'Moradia popular',        ico:'🏘️', cat:'civ', cost:4, time:4, fx:{pop:.0008, stab:.3}, lim:8, d:'Aumenta o crescimento da população e a estabilidade.'},
  postosaude:{n:'Posto de saúde rural', ico:'⚕️', cat:'civ', cost:1.5, time:2, fx:{qsau:1.0}, lim:10, d:'Versão barata do hospital: +1,0 na nota de saúde, sem exigir tecnologia.'},
  saneamento:{n:'Saneamento básico',    ico:'🚰', cat:'civ', cost:2, time:3, fx:{qsau:1.4}, lim:6, d:'+1,4 na saúde e, com ao menos um, a escassez de alimentos pesa só metade na nota de saúde.'},
  defesacivil:{n:'Defesa Civil e bombeiros', ico:'🚒', cat:'civ', cost:3, time:3, fx:{stab:.2}, lim:3, d:'Seguro contra desastre: reconstruir custa 1 mês de receita (em vez de 2) e pedir ajuda custa −2 de estabilidade (em vez de −4).'},
  acolhimento:{n:'Centro de acolhimento a refugiados', ico:'⛺', cat:'civ', cost:3, time:3, fx:{stab:.1}, lim:2, d:'Acolher refugiados custa só −1 de estabilidade (em vez de −3).'},
  creche:   {n:'Creche e assistência à família', ico:'🧸', cat:'civ', cost:3, time:3, fx:{qedu:.8, pop:.0005}, lim:8, d:'+0,8 na educação e mais crescimento populacional. Mais barata que a escola.'},
  reciclagem:{n:'Usina de reciclagem',  ico:'♻️', cat:'civ', cost:4, time:4, fx:{qamb:1.8}, lim:6, needInd:1, d:'+1,8 no meio ambiente. Só em província que já tenha fábrica, usina ou refinaria (limpa a poluição).'},
  biblioteca:{n:'Biblioteca pública',   ico:'📚', cat:'civ', cost:2, time:3, fx:{qlib:.6, qedu:.5}, lim:8, d:'Barata: +0,6 em liberdade e +0,5 em educação.'},
  transporte:{n:'Transporte público urbano', ico:'🚇', cat:'civ', cost:5, time:5, fx:{qamb:.8, gdp:.015}, lim:6, techreq:2, d:'+0,8 no meio ambiente e +1,5% do PIB da província: economia e ambiente juntos.'},
  bolsa:    {n:'Bolsa de mercadorias', ico:'📈', cat:'gov', cost:6, time:5, fx:{trade:.05}, lim:1, d:'+5% nos preços de venda e −5% nos de compra.'}
};
const BUILD_ORDER = Object.keys(BUILDINGS);
const BCAT = {eco:'💰 Economia', ind:'🏭 Indústria', mil:'🪖 Militar', gov:'🏛️ Governo', civ:'🏥 Civis'};
/* materiais exigidos por construções */
const BUP = {fabrica:{aco:.3,energia:.5}, siderurgica:{energia:.6}, refinaria:{energia:.4}, eletronica:{energia:.8}, pecasf:{energia:.4}, bensconsumo:{energia:.3}, semicond:{energia:1.2}, metalurgica:{energia:.7}, joalheria:{energia:.2}, fertilizantes:{energia:.3}, fabmissil:{energia:.5,aco:.2}, mina:{energia:.2}, petroleo:{energia:.2}};
const BMAT = {siderurgica:{aco:2}, eletronica:{aco:2}, pecasf:{aco:2}, silo:{aco:6,eletronicos:4}, fabmissil:{aco:4,eletronicos:3}, blindados:{aco:3}, baseNaval:{aco:3}, basearea:{aco:2}, antiaerea:{aco:2,eletronicos:2}, radar:{eletronicos:2}, bateria:{aco:3}};
/* ---- doutrinas militares (estratégias do atWar) ---- */
const DOCTRINES = {
  nenhuma:     {n:'Nenhuma', d:'Sem bônus nem penalidades.', u:{}},
  blitzkrieg:  {n:'Blitzkrieg', d:'Tanques +2 ataque e +1 movimento; infantaria −1 defesa.', u:{tnk:{a:2,mv:1},htk:{a:2},inf:{d:-1}}},
  perfeita:    {n:'Defesa Perfeita', d:'Milícia +1 HP; todos +2 defesa terrestre; tanques −1 HP.', u:{mil:{hp:1},'*L':{d:2},tnk:{hp:-1}}},
  combinador:  {n:'Grande Combinador', d:'Tanques +1 HP +1 ataque −3 defesa; infantaria +1 HP +1 defesa −3 ataque.', u:{tnk:{hp:1,a:1,d:-3},inf:{hp:1,d:1,a:-3}}},
  punho:       {n:'Punho de Ferro', d:'Todas as unidades +3 HP, custo +20%, movimento terrestre −1 (mín. 1).', u:{'*':{hp:3,mv:-1}}, cost:.2},
  implacavel:  {n:'Ataque Implacável', d:'+2 ataque e −2 defesa para todos.', u:{'*':{a:2,d:-2}}},
  linha:       {n:'Segurar a Linha', d:'+3 defesa terrestre, −1 ataque.', u:{'*L':{d:3,a:-1}}},
  naval:       {n:'Comandante Naval', d:'Navios +2 ataque e +2 defesa, +1 salto.', u:{'*S':{a:2,d:2,mv:1}}},
  ceu:         {n:'Ameaça dos Céus', d:'Aeronaves +2 ataque e +20% de alcance.', u:{'*A':{a:2,mvp:.2}}},
  aerea:       {n:'Defensor Aéreo', d:'Antiaérea +4 defesa; caças +2 defesa.', u:{aa:{d:4},ftr:{d:2}}},
  guerrilha:   {n:'Guerrilha', d:'Milícia 40% mais barata e +2 defesa; infantaria furtiva.', u:{mil:{d:2,cost:-.4},inf:{stealth:1}}},
  terra:       {n:'Terra Arrasada', d:'Províncias perdidas para o inimigo perdem 30% do PIB e prédios.', u:{}, scorched:1},
  logistica:   {n:'Mago da Logística', d:'Infantaria e milícia +1 movimento; navios +1 salto.', u:{inf:{mv:1},mil:{mv:1},'*S':{mv:1}}},
  industrial:  {n:'Potência Industrial', d:'Unidades 15% mais baratas.', u:{}, cost:-.15},
  imperialista:{n:'Imperialista', d:'Províncias conquistadas sem revolta e +5% de arrecadação.', u:{}, imp:1},
  encoberta:   {n:'Operação Encoberta', d:'Unidades furtivas +3 ataque; espionagem +1.', u:{'*stealth':{a:3}}, spy:1},
  furtivo:     {n:'Mestre da Furtividade', d:'Fuzileiros, submarinos e furtivos +2 defesa e +2 ataque.', u:{mar:{a:2,d:2},sub:{a:2,d:2},stl:{a:2,d:2}}},
  deserto:     {n:'Tempestade no Deserto', d:'Tanques e bombardeiros +2 ataque.', u:{tnk:{a:2},htk:{a:2},bmb:{a:2}}},
  contra:      {n:'Contrainsurgência', d:'Infantaria e milícia +2 defesa; anexados se revoltam menos.', u:{inf:{d:2},mil:{d:2}}, imp:.5},
  insurreicao: {n:'Insurreição', d:'Centros de recrutamento geram o dobro; milícia +1 ataque.', u:{mil:{a:1}}, recruit:1},
  hibrida:     {n:'Guerra Híbrida', d:'+1 ataque para todos e espionagem +1.', u:{'*':{a:1}}, spy:1},
  sortudo:     {n:'Sortudo', d:'+10% de chance de crítico para todos.', u:{}, crit:.1}
};
/* ---- políticas nacionais ---- */
const POLICIES = {
  economia: {n:'💰 Política econômica', o:{
    mista:{n:'Economia mista', d:'Equilíbrio entre Estado e mercado.', fx:{}},
    livre:{n:'Livre mercado', d:'+0,6% crescimento, −2% arrecadação, +3% corrupção.', fx:{eco:.006, inc:-.02, corr:.03}},
    planificada:{n:'Planificação central', d:'+15% produção de recursos, +5% arrecadação, −0,4% crescimento.', fx:{prod:.15, inc:.05, eco:-.004}},
    mercantil:{n:'Mercantilismo', d:'+10% nos preços de comércio, −5% diplomacia.', fx:{trade:.10, dip:-.05}}}},
  externa: {n:'🌐 Política externa', o:{
    naoalinhado:{n:'Não-alinhamento', d:'+10% diplomacia.', fx:{dip:.10}},
    isolacionismo:{n:'Isolacionismo', d:'+2 estabilidade, −20% diplomacia, −10% preços de comércio.', fx:{est:2, dip:-.2, trade:-.1}},
    intervencionismo:{n:'Intervencionismo', d:'+5% diplomacia, infâmia cai mais rápido.', fx:{dip:.05, infdecay:.2}},
    expansionismo:{n:'Expansionismo', d:'+10% eficácia militar, −15% diplomacia.', fx:{mil:.10, dip:-.15}}}},
  social: {n:'👥 Política social', o:{
    moderada:{n:'Moderada', d:'Sem efeitos.', fx:{}},
    progressismo:{n:'Progressismo', d:'+10% pesquisa, −1 estabilidade.', fx:{tech:.10, est:-1}},
    conservadorismo:{n:'Conservadorismo', d:'+2 estabilidade, −5% pesquisa.', fx:{est:2, tech:-.05}},
    religiosa:{n:'Tradicionalismo religioso', d:'+3 estabilidade, −15% pesquisa.', fx:{est:3, tech:-.15}},
    secular:{n:'Secularismo', d:'+5% pesquisa.', fx:{tech:.05}}}},
  imigracao: {n:'🧳 Imigração', o:{
    seletiva:{n:'Seletiva', d:'+5% pesquisa.', fx:{tech:.05}},
    fechada:{n:'Fechada', d:'+1 estabilidade, população cresce menos.', fx:{est:1, pop:-.004}},
    aberta:{n:'Aberta', d:'População +0,6%/ano, +0,3% crescimento, −2 estabilidade.', fx:{pop:.006, eco:.003, est:-2}}}},
  educacao: {n:'🎓 Educação', o:{
    basica:{n:'Básica', d:'Sem custos extras.', fx:{}},
    tecnica:{n:'Técnica', d:'+10% produção de recursos, −2% arrecadação.', fx:{prod:.10, inc:-.02}},
    universitaria:{n:'Universitária', d:'+20% pesquisa, −3% arrecadação.', fx:{tech:.20, inc:-.03}}}},
  saude: {n:'🏥 Saúde', o:{
    mista:{n:'Mista', d:'Sem efeitos.', fx:{}},
    privada:{n:'Privada', d:'+2% arrecadação, −2 estabilidade.', fx:{inc:.02, est:-2}},
    universal:{n:'Universal', d:'+3 estabilidade, população +0,2%, −4% arrecadação.', fx:{est:3, pop:.002, inc:-.04}}}},
  ambiente: {n:'🌳 Meio ambiente', o:{
    equilibrio:{n:'Equilíbrio', d:'Sem efeitos.', fx:{}},
    extrativismo:{n:'Extrativismo', d:'+15% produção de recursos, −1 estabilidade.', fx:{prod:.15, est:-1}},
    ecologia:{n:'Ecologia', d:'−10% produção, +1 estabilidade, +5% pesquisa.', fx:{prod:-.10, est:1, tech:.05}}}}
};
/* ---- partidos (modelos genéricos) · e: economia (−esquerda/+direita) · s: social (−liberal/+autoritário) ---- */
const PARTY_T = [
  {n:'Partido Comunista', e:-.9, s:.6, c:'#c0392b'}, {n:'Partido dos Trabalhadores', e:-.6, s:-.1, c:'#e74c3c'},
  {n:'Partido Social-Democrata', e:-.3, s:-.4, c:'#e67e9f'}, {n:'Partido Verde', e:-.2, s:-.7, c:'#27ae60'},
  {n:'Partido do Centro', e:.1, s:0, c:'#95a5a6'}, {n:'Partido Liberal', e:.6, s:-.6, c:'#f1c40f'},
  {n:'Partido Conservador', e:.5, s:.5, c:'#2e6fb3'}, {n:'Aliança Religiosa', e:.1, s:.8, c:'#8e6b3e'},
  {n:'Frente Nacionalista', e:.2, s:.9, c:'#34495e'}, {n:'Movimento Populista', e:-.1, s:.3, c:'#d35400'},
  {n:'Partido Pirata', e:0, s:-.9, c:'#7f8c8d'}, {n:'União Agrária', e:-.1, s:.4, c:'#6d8b2f'}
];
const SINGLE_PARTY = {comunismo:{n:'Partido Comunista', e:-.9, s:.7, c:'#c0392b'}, fascismo:{n:'Frente Nacional', e:.3, s:1, c:'#2c3e50'}, junta:{n:'Conselho Militar', e:.3, s:.9, c:'#556b2f'},
  mon_abs:{n:'Conselho Real', e:.4, s:.8, c:'#b8860b'}, teocracia:{n:'Conselho dos Sábios', e:.1, s:.9, c:'#3fa88a'}, califado:{n:'Conselho Consultivo (Shura)', e:.1, s:.9, c:'#1f7a5c'},
  ditadura_pessoal:{n:'Partido do Líder', e:0, s:1, c:'#6c3483'}, imperio:{n:'Corte Imperial', e:.4, s:.8, c:'#8e44ad'}, tribal:{n:'Conselho de Anciãos', e:0, s:.5, c:'#a07a55'}};
/* ideologia das leis [economia, social] para o apoio dos partidos */
const LAW_IDE = {conscricao:[0,.6], exercito_prof:[.2,-.1], economia_guerra:[-.3,.6], livre_comercio:[.7,-.3], protecionismo:[-.4,.4], censura:[0,.9], imprensa_livre:[.1,-.8],
  previdencia:[-.7,-.2], privatizacao:[.9,0], pesquisa:[-.1,-.4], anticorrupcao:[0,-.3], lei_marcial:[0,1], imposto_prog:[-.8,-.2], reforma_agraria:[-.8,0],
  salario_minimo:[-.6,-.2], sindicatos:[-.7,-.5], pena_morte:[.2,.9], controle_armas:[-.2,-.5], nacionalizacao:[-.9,.3], subsidio_agricola:[-.3,.3],
  segredo_estado:[0,.7], reserva_estrategica:[0,.3], tarifas_exportacao:[-.2,.3], servico_civil:[-.4,.2]};
/* ---- governos extras ---- */
Object.assign(GOVS, {
  federacao:       {nome:'Federação Democrática', ico:'🗺️', eco:.019, mil:.85, est:7, taxmax:.45, tech:1.1, dip:1.1, cw:1.5, lib:.95, corr:.18, unrest:.5, desc:'Estados autônomos unidos: anexações se revoltam bem menos.'},
  democracia_direta:{nome:'Democracia Direta',   ico:'✋', eco:.016, mil:.8, est:6, taxmax:.5, tech:1.05, dip:1.05, cw:1.9, lib:1.0, corr:.10, plebiscito:1, desc:'Leis decididas por plebiscito: passam se o povo aprova o governo.'},
  imperio:         {nome:'Império',               ico:'🦁', eco:.013, mil:1.2, est:5, taxmax:.55, tech:.9, dip:.8, cw:.6, lib:.15, corr:.40, unrest:.6, desc:'Um imperador e muitas províncias: conquistas se integram rápido.'},
  califado:        {nome:'Califado',              ico:'☪️', eco:.011, mil:1.15, est:7, taxmax:.45, tech:.7, dip:.7, cw:.5, lib:.05, corr:.35, desc:'Autoridade religiosa e política unidas. Povo coeso e combativo.'},
  corporativismo:  {nome:'Estado Corporativista', ico:'🏢', eco:.018, mil:1.05, est:4, taxmax:.5, tech:1.0, dip:.85, cw:.8, lib:.3, corr:.40, prod:.10, desc:'Estado e grandes empresas fundidos: +10% de produção de recursos.'},
  ditadura_pessoal:{nome:'Culto à Personalidade', ico:'🗿', eco:.010, mil:1.15, est:3, taxmax:.6, tech:.75, dip:.6, cw:.4, lib:0, corr:.55, desc:'Tudo gira em torno do líder. Obediência total, sucessão perigosa.'},
  rep_mercantil:   {nome:'República Mercantil',   ico:'⚖️', eco:.022, mil:.8, est:5, taxmax:.35, tech:1.1, dip:1.2, cw:1.3, lib:.6, corr:.25, trade:.10, desc:'Comerciantes governam: +10% nos preços do comércio.'},
  anarquismo:      {nome:'Comuna Anarcossindicalista', ico:'🏴', eco:.009, mil:.9, est:2, taxmax:.2, tech:.9, dip:.7, cw:.9, lib:.9, corr:.10, desc:'Sindicatos e comunas autogeridas. Livre, mas difícil de coordenar.'}
});
Object.assign(GOV_TITLES, {
  federacao:{exec:['Presidente Federal','Presidente Federal'], leg:'Presidente do Congresso Federal', jud:'Presidente da Corte Federal'},
  democracia_direta:{exec:['Coordenador do Conselho','Coordenadora do Conselho'], leg:'Moderador das Assembleias Populares', jud:'Presidente do Tribunal Popular'},
  imperio:{exec:['Imperador','Imperatriz'], leg:'Grão-Vizir do Senado Imperial', jud:'Juiz Imperial'},
  califado:{exec:['Califa','Califa'], leg:'Presidente da Shura', jud:'Grande Cádi'},
  corporativismo:{exec:['Chanceler','Chanceler'], leg:'Presidente da Câmara das Corporações', jud:'Presidente do Tribunal Econômico'},
  ditadura_pessoal:{exec:['Grande Líder','Grande Líder'], leg:'Presidente da Assembleia Leal', jud:'Juiz do Povo'},
  rep_mercantil:{exec:['Doge','Doge'], leg:'Presidente do Grande Conselho', jud:'Avogador Geral'},
  anarquismo:{exec:['Secretário da Federação','Secretária da Federação'], leg:'Delegado do Congresso Sindical', jud:'Árbitro das Comunas'}
});
/* ---- leis extras ---- */
Object.assign(LAWS, {
  salario_minimo:{nome:'Salário mínimo alto', ico:'💵', desc:'+2 estabilidade, −0,3% crescimento.', fx:{est:2, eco:-.003}},
  sindicatos:    {nome:'Sindicatos livres', ico:'✊', desc:'+2 estabilidade e menos greves; −0,2% crescimento.', fx:{est:2, eco:-.002}},
  pena_morte:    {nome:'Pena de morte', ico:'⚰️', desc:'−5% corrupção, +1 estabilidade, −2 de imagem (infâmia).', fx:{corr:-.05, est:1}},
  controle_armas:{nome:'Controle de armas', ico:'🚫', desc:'+1 estabilidade, milícias 20% mais caras.', fx:{est:1}},
  nacionalizacao:{nome:'Nacionalização dos recursos', ico:'🏭', desc:'+25% produção de recursos, −0,5% crescimento.', fx:{prod:.25, eco:-.005}},
  subsidio_agricola:{nome:'Subsídio agrícola', ico:'🚜', desc:'+30% de alimentos, −2% arrecadação.', fx:{food:.30, inc:-.02}},
  segredo_estado:{nome:'Lei de segredo de Estado', ico:'🔒', desc:'Espiões inimigos têm −10% de sucesso.', fx:{spydef:.10, lib:-.1}},
  reserva_estrategica:{nome:'Reserva estratégica', ico:'📦', desc:'Escassez de recursos causa metade dos danos.', fx:{inc:-.01}},
  tarifas_exportacao:{nome:'Tarifas de exportação', ico:'🧾', desc:'+8% nas vendas de recursos, −3 de opinião dos parceiros.', fx:{trade:.08}},
  servico_civil: {nome:'Serviço civil obrigatório', ico:'🦺', desc:'+1 estabilidade, +5% produção.', fx:{est:1, prod:.05}}
});

/* ---- terrenos (afetam defesa e a força de cada tipo de tropa; m = multiplicador por unidade) ---- */
const TERRAIN = {
  plan:{n:'Planície',  ico:'🟩', d:0,   m:{tnk:1.15, mec:1.1, htk:1.1}, desc:'Terreno aberto: blindados rendem mais.'},
  mont:{n:'Montanha',  ico:'⛰️', d:.35, m:{tnk:.6, htk:.5, mec:.7, art:.85, mlrs:.9, mil:1.15, inf:1.1, gur:1.3, spc:1.2, seal:1.1}, desc:'+35% de defesa; blindados sofrem muito, infantaria leve se sai bem.'},
  flor:{n:'Floresta',  ico:'🌲', d:.15, m:{tnk:.75, htk:.7, mec:.85, art:.9, heli:.9, jun:1.4, inf:1.05, mil:1.1, spc:1.15}, desc:'+15% de defesa; atrapalha blindados e artilharia.'},
  dese:{n:'Deserto',   ico:'🏜️', d:0,   m:{inf:.9, mil:.9, tnk:1.05, bmb:1.1, ftr:1.05, heli:.95}, desc:'Sem cobertura; infantaria rende menos.'},
  urb: {n:'Área urbana', ico:'🏙️', d:.25, m:{tnk:.7, htk:.6, mec:.8, art:1.1, mlrs:1.1, mil:1.15, inf:1.1, spc:1.2, irgc:1.1}, desc:'+25% de defesa; combate casa a casa derruba blindados.'},
  art: {n:'Ártico',    ico:'❄️', d:.1,  m:{inf:.9, mil:.9, tnk:.9, htk:.85, seal:1.1, spc:1.1, bmb:.95, heli:.85}, desc:'Frio extremo: quase todo mundo rende menos.'}
};
const DESERT_C = 'SAU EGY LBY DZA MRT NER TCD MLI SDN IRQ KWT QAT ARE OMN YEM JOR SYR NAM BWA TKM UZB MNG ISR IS1 SAH ERI DJI SOM'.split(' ');
const MOUNT_C = 'CHE AUT NPL BTN AFG TJK KGZ GEO ARM AZE CHL PER BOL ECU NOR ITA ESP TUR IRN PAK AND LIE SVN ALB MKD MNE BIH COL LSO RWA BDI ETH YEM TWN KOS SVK ROU BGR'.split(' ');
const FOREST_C = 'BRA COD COG GAB CAF SUR GUY VEN MYS IDN PNG BRN LAO KHM MMR VNM CMR GNQ LBR SLE CIV GIN FI1 SWE NOR EST LVA LTU BLR CAN RUS COL PER ECU SGP PHL THA'.split(' ');
/* ---- estreitos estratégicos: pt = [lon, lat]; oil/goods = fração do comércio que passa por ele ---- */
const STRAITS = [
  {id:'ormuz',  n:'Estreito de Ormuz',     pt:[56.4,26.5],  oil:.28, goods:.03, d:'Cerca de 1/4 do petróleo do mundo.'},
  {id:'malaca', n:'Estreito de Malaca',    pt:[101.0,2.8],  oil:.12, goods:.12, d:'Rota Ásia–Oriente Médio: bens e petróleo.'},
  {id:'suez',   n:'Canal de Suez',         pt:[32.5,30.5],  oil:.08, goods:.10, d:'Liga o Mediterrâneo ao Índico.'},
  {id:'panama', n:'Canal do Panamá',       pt:[-79.8,9.3],  oil:.02, goods:.06, d:'Liga o Atlântico ao Pacífico.'},
  {id:'bosforo',n:'Estreitos Turcos',      pt:[29.0,41.1],  oil:.05, goods:.02, d:'Única saída do Mar Negro.'},
  {id:'gibraltar',n:'Estreito de Gibraltar', pt:[-5.6,35.95], oil:.04, goods:.05, d:'Porta do Mediterrâneo.'},
  {id:'babelmandeb',n:'Bab el-Mandeb',     pt:[43.4,12.6],  oil:.07, goods:.07, d:'Entrada do Mar Vermelho.'},
  {id:'dinamarca',n:'Estreitos Dinamarqueses', pt:[11.0,55.7], oil:.03, goods:.02, d:'Saída do Mar Báltico.'}
];

/* ---- mapas regionais: só os países da região entram no jogo; o resto fica "fora do cenário" ---- */
const REGIONS = {
  mundo:        {n:'🌍 Mundo inteiro',            d:'Todos os 198 países. A experiência completa.', f:c => true},
  europa:       {n:'🏰 Europa',                    d:'Europa inteira, incluindo a Rússia europeia. Muitas fronteiras, OTAN e Pacto Eurasiano.', f:c => c.cont==='Europe'},
  asia:         {n:'🐉 Ásia',                      d:'Do Oriente Médio ao Japão, incluindo China, Índia e Turquia.', f:c => c.cont==='Asia'},
  asia_leste:   {n:'🌸 Leste e Sudeste Asiático',  d:'China, Japão, Coreias, Taiwan, Vietnã, Indonésia, Filipinas e vizinhos.', f:c => ['Eastern Asia','South-Eastern Asia'].includes(c.sub)},
  oriente_medio:{n:'🕌 Oriente Médio e Norte da África', d:'Golfo, Levante, Turquia, Irã, Egito e o Magreb. Petróleo e Ormuz.', f:c => ['Western Asia','Northern Africa'].includes(c.sub)},
  africa:       {n:'🦁 África',                    d:'Todo o continente africano.', f:c => c.cont==='Africa'},
  americas:     {n:'🌎 Américas',                  d:'América do Norte, Central, Caribe e América do Sul.', f:c => c.cont==='North America' || c.cont==='South America'},
  america_norte:{n:'🦅 América do Norte e Central', d:'EUA, Canadá, México, América Central e Caribe.', f:c => c.cont==='North America'},
  america_sul:  {n:'🌴 América do Sul',            d:'Brasil, Argentina, Colômbia e todo o continente sul-americano.', f:c => c.cont==='South America'},
  oceania:      {n:'🏝️ Oceania',                   d:'Austrália, Nova Zelândia e as ilhas do Pacífico: guerra naval.', f:c => c.cont==='Oceania'},
  eurasia:      {n:'🗺️ Eurásia',                   d:'Europa e Ásia juntas: o maior tabuleiro terrestre.', f:c => c.cont==='Europe' || c.cont==='Asia'},
  atlantico:    {n:'🌊 Atlântico Norte',            d:'Europa e América do Norte: OTAN contra o resto.', f:c => c.cont==='Europe' || c.cont==='North America'}
};
const regionIds = rid => { const R = REGIONS[rid] || REGIONS.mundo; return new Set(WORLD.filter(c => R.f(c)).map(c => c.id)); };
