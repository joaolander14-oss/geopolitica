'use strict';
/* ===== Dados estáticos do jogo: governos, leis, traços, finais históricos, blocos ===== */
const GOVS = {
  democracia:  {nome:'Democracia Liberal',   ico:'🗳️', eco:.020, mil:.85, est:8,  taxmax:.45, tech:1.15, dip:1.15, cw:1.6, lib:1.0, corr:.15, desc:'Eleições livres, imprensa livre, poderes independentes. Cresce e inova, mas a guerra desgasta muito.'},
  republica:   {nome:'República Presidencialista', ico:'🏛️', eco:.017, mil:.95, est:5, taxmax:.50, tech:1.05, dip:1.05, cw:1.2, lib:.7, corr:.30, desc:'Presidente forte com legislativo e judiciário. Equilibrada.'},
  mon_const:   {nome:'Monarquia Constitucional', ico:'👑', eco:.018, mil:.9, est:9, taxmax:.45, tech:1.1, dip:1.1, cw:1.3, lib:.9, corr:.15, desc:'Monarca simbólico, parlamento governa. Muito estável.'},
  mon_abs:     {nome:'Monarquia Absoluta',   ico:'🏰', eco:.012, mil:1.05, est:6, taxmax:.60, tech:.85, dip:.9, cw:.6, lib:.1, corr:.45, desc:'O rei decide tudo. Pode taxar pesado e guerrear sem se preocupar com o povo.'},
  comunismo:   {nome:'Estado Comunista',     ico:'☭',  eco:.014, mil:1.15, est:4, taxmax:.70, tech:.95, dip:.8, cw:.5, lib:.1, corr:.35, desc:'Partido único, economia planificada, grandes exércitos e controle total.'},
  socialismo:  {nome:'Socialismo Democrático', ico:'🌹', eco:.015, mil:.9, est:6, taxmax:.60, tech:1.0, dip:1.0, cw:1.2, lib:.8, corr:.25, desc:'Estado forte na economia, com eleições. Impostos altos e povo contente.'},
  fascismo:    {nome:'Estado Fascista',      ico:'🦅', eco:.013, mil:1.3, est:3, taxmax:.65, tech:.95, dip:.6, cw:.4, lib:0, corr:.30, desc:'Militarismo, nacionalismo e líder supremo. Exércitos enormes, poucos amigos.'},
  junta:       {nome:'Ditadura Militar',     ico:'🎖️', eco:.010, mil:1.25, est:2, taxmax:.55, tech:.8, dip:.7, cw:.6, lib:.05, corr:.50, desc:'Generais no poder. Muitas tropas, instabilidade e golpes frequentes.'},
  teocracia:   {nome:'Teocracia',            ico:'🕌', eco:.010, mil:1.05, est:6, taxmax:.50, tech:.7, dip:.7, cw:.7, lib:.05, corr:.35, desc:'Líder religioso governa. Fé mantém o povo unido, mas freia a ciência.'},
  oligarquia:  {nome:'Oligarquia',           ico:'💰', eco:.016, mil:1.0, est:3, taxmax:.40, tech:.9, dip:.85, cw:.8, lib:.25, corr:.65, desc:'Elite econômica controla o Estado. Cresce rápido, mas é muito corrupta.'},
  tecnocracia: {nome:'Tecnocracia',          ico:'🧪', eco:.024, mil:.8, est:5, taxmax:.40, tech:1.4, dip:1.0, cw:1.0, lib:.4, corr:.10, desc:'Especialistas governam. Ciência e economia disparam; militar fraco.'},
  tribal:      {nome:'Governo Tribal / Anarquia', ico:'🛖', eco:.006, mil:.8, est:0, taxmax:.25, tech:.5, dip:.6, cw:.8, lib:.2, corr:.55, desc:'Chefes locais. Fraco e instável, mas difícil de dominar.'}
};
const GOV_TITLES = {
  democracia:  {exec:['Presidente','Presidente'], leg:'Presidente do Parlamento', jud:'Presidente da Suprema Corte'},
  republica:   {exec:['Presidente','Presidente'], leg:'Presidente do Congresso', jud:'Presidente do Supremo Tribunal'},
  mon_const:   {exec:['Primeiro-Ministro','Primeira-Ministra'], leg:'Presidente da Câmara', jud:'Juiz-Presidente da Corte'},
  mon_abs:     {exec:['Rei','Rainha'], leg:'Chanceler do Conselho Real', jud:'Grande Juiz Real'},
  comunismo:   {exec:['Secretário-Geral','Secretária-Geral'], leg:'Presidente do Comitê Central', jud:'Procurador-Geral do Povo'},
  socialismo:  {exec:['Presidente','Presidente'], leg:'Presidente da Assembleia Popular', jud:'Presidente do Tribunal Constitucional'},
  fascismo:    {exec:['Líder Nacional','Líder Nacional'], leg:'Presidente do Grande Conselho', jud:'Juiz do Estado'},
  junta:       {exec:['General-Presidente','General-Presidente'], leg:'Presidente da Junta Legislativa', jud:'Auditor-Chefe Militar'},
  teocracia:   {exec:['Líder Supremo','Líder Suprema'], leg:'Presidente do Conselho dos Sábios', jud:'Grande Juiz Religioso'},
  oligarquia:  {exec:['Presidente','Presidente'], leg:'Presidente do Conselho de Magnatas', jud:'Presidente da Corte Suprema'},
  tecnocracia: {exec:['Diretor-Geral','Diretora-Geral'], leg:'Presidente do Conselho de Peritos', jud:'Presidente da Corte Técnica'},
  tribal:      {exec:['Chefe Supremo','Chefa Suprema'], leg:'Chefe do Conselho de Anciãos', jud:'Juiz dos Anciãos'}
};
/* Efeitos: eco(crescimento/ano), mil(mult. recrutamento), est(estabilidade), tech(mult. pesquisa), inc(mult. arrecadação), corr(corrupção), lib(liberdade) */
const LAWS = {
  conscricao:  {nome:'Serviço Militar Obrigatório', ico:'🪖', desc:'Mais soldados por mês, povo descontente.', fx:{mil:.35, est:-3, eco:-.002}, excl:'exercito_prof'},
  exercito_prof:{nome:'Exército Profissional', ico:'🎯', desc:'Tropas mais treinadas (+tech militar), menos recrutas.', fx:{mil:-.1, est:1, tech:.1}, excl:'conscricao'},
  economia_guerra:{nome:'Economia de Guerra', ico:'⚙️', desc:'Fábricas produzem armas: +recrutamento, −crescimento.', fx:{mil:.3, eco:-.008, est:-2}},
  livre_comercio:{nome:'Livre Comércio', ico:'🚢', desc:'+Crescimento e arrecadação com acordos comerciais.', fx:{eco:.007, inc:.05}, excl:'protecionismo'},
  protecionismo:{nome:'Protecionismo', ico:'🛡️', desc:'Protege a indústria local: estabilidade, menos crescimento.', fx:{eco:-.003, est:2}, excl:'livre_comercio'},
  censura:     {nome:'Censura de Imprensa', ico:'📵', desc:'+Estabilidade e −corrupção visível, −inovação.', fx:{est:3, tech:-.15, lib:-.4}, excl:'imprensa_livre'},
  imprensa_livre:{nome:'Imprensa Livre', ico:'📰', desc:'Reduz corrupção e aumenta pesquisa; críticas ao governo.', fx:{corr:-.1, tech:.1, est:-1, lib:.3}, excl:'censura'},
  previdencia: {nome:'Previdência Social', ico:'🏥', desc:'Custa 8% da arrecadação; povo muito mais feliz.', fx:{est:5, inc:-.08}},
  privatizacao:{nome:'Privatizações', ico:'🏭', desc:'+Crescimento e dinheiro agora; desigualdade.', fx:{eco:.006, est:-2, corr:.05}},
  pesquisa:    {nome:'Fundo Nacional de Pesquisa', ico:'🔬', desc:'Pesquisa 50% mais rápida; custa 5% da arrecadação.', fx:{tech:.5, inc:-.05}},
  anticorrupcao:{nome:'Lei Anticorrupção', ico:'⚖️', desc:'Reduz corrupção e dá mais independência ao judiciário.', fx:{corr:-.25, est:1}},
  lei_marcial: {nome:'Lei Marcial', ico:'🚨', desc:'Exército nas ruas: +estabilidade e +recrutas; −liberdade.', fx:{est:6, mil:.15, lib:-.6, eco:-.006}},
  imposto_prog:{nome:'Imposto Progressivo', ico:'📊', desc:'+10% arrecadação, ricos reclamam (−crescimento).', fx:{inc:.10, eco:-.002, est:1}},
  reforma_agraria:{nome:'Reforma Agrária', ico:'🌾', desc:'+Estabilidade rural, pequena queda no crescimento.', fx:{est:3, eco:-.002}}
};
const TRAITS = {
  carismatico:{nome:'Carismático', fx:{est:3, dip:.1}},
  corrupto:   {nome:'Corrupto', fx:{corr:.2, eco:-.003}},
  belicista:  {nome:'Belicista', fx:{mil:.2, dip:-.15}},
  pacifista:  {nome:'Pacifista', fx:{dip:.15, mil:-.1, est:1}},
  economista: {nome:'Economista', fx:{eco:.006, inc:.04}},
  reformista: {nome:'Reformista', fx:{tech:.2, est:1}},
  autoritario:{nome:'Autoritário', fx:{est:2, lib:-.2, dip:-.05}},
  militarista:{nome:'Militarista', fx:{mil:.25, est:-1}},
  diplomata:  {nome:'Diplomata', fx:{dip:.25}},
  incompetente:{nome:'Incompetente', fx:{eco:-.005, est:-2}},
  populista:  {nome:'Populista', fx:{est:3, eco:-.004}},
  paranoico:  {nome:'Paranoico', fx:{dip:-.2, est:1}},
  tecnico:    {nome:'Tecnocrata', fx:{tech:.25, eco:.003}},
  integro:    {nome:'Íntegro', fx:{corr:-.15, est:1}},
  nacionalista:{nome:'Nacionalista', fx:{est:2, mil:.08, dip:-.08, eco:-.001}},
  isolacionista:{nome:'Isolacionista', fx:{trade:-.15, dip:-.12, est:1, spydef:.1}},
  visionario: {nome:'Visionário', fx:{tech:.15, eco:.003, est:-1}}
};
const ARCH = {militarista:'O Marechal', belicista:'O Falcão', pacifista:'O Pacificador', economista:'O Economista', tecnico:'O Tecnocrata', reformista:'O Modernizador', carismatico:'O Carismático', populista:'O Tribuno', autoritario:'O Linha-dura', diplomata:'O Diplomata', corrupto:'O Oportunista', integro:'O Íntegro', paranoico:'O Paranoico', incompetente:'O Amador', nacionalista:'O Patriota', isolacionista:'O Isolacionista', visionario:'O Visionário'};
const ARCH2 = {'reformista+tecnico':'O Modernizador', 'militarista+autoritario':'O Marechal de Ferro', 'carismatico+populista':'O Líder das Massas', 'economista+tecnico':'O Arquiteto Econômico', 'belicista+nacionalista':'O Conquistador', 'diplomata+pacifista':'O Estadista', 'corrupto+incompetente':'O Pior Cenário', 'autoritario+paranoico':'O Tirano', 'reformista+visionario':'O Reformador Visionário', 'isolacionista+nacionalista':'O Guardião da Pátria', 'carismatico+diplomata':'O Embaixador Nato', 'integro+tecnico':'O Servidor Público', 'militarista+nacionalista':'O General Patriota', 'populista+nacionalista':'O Demagogo', 'economista+visionario':'O Estrategista'};
const archetypeOf = tr => ARCH2[tr.join('+')] || ARCH2[tr.slice().reverse().join('+')] || ARCH[tr[0]] || 'O Líder';
const ROLES = {
  exec:   {nome:'Poder Executivo'},
  leg:    {nome:'Poder Legislativo'},
  jud:    {nome:'Poder Judiciário'},
  defesa: {nome:'Ministro da Defesa', title:['Ministro da Defesa','Ministra da Defesa']},
  econ:   {nome:'Ministro da Economia', title:['Ministro da Economia','Ministra da Economia']},
  exterior:{nome:'Ministro das Relações Exteriores', title:['Ministro das Relações Exteriores','Ministra das Relações Exteriores']}
};
/* Pools de nomes genéricos por região (fictícios) */
const NAMEPOOL = {
  latam: {m:['Carlos','Miguel','Rafael','Joaquín','Andrés','Tomás','Álvaro','Mateo','Diego','Lucas'], f:['Marta','Isabel','Lucía','Camila','Elena','Rosa','Valeria','Sofía','Paula','Inés'], s:['Almeida','Fuentes','Montoya','Vargas','Ríos','Salazar','Cardoso','Barreto','Ortega','Navarro','Pires','Duarte']},
  euro:  {m:['Jan','Pierre','Marco','Lukas','Henrik','Stefan','Anton','Felix','Oliver','Matteo'], f:['Anna','Claire','Greta','Sofia','Elsa','Ingrid','Marta','Helena','Livia','Nora'], s:['Müller','Dubois','Rossi','Lindqvist','Novak','Hoffmann','Bernard','Visser','Keller','Moretti','Larsen','Weber']},
  anglo: {m:['James','William','Henry','Jack','Edward','Thomas','George','Samuel','Daniel','Arthur'], f:['Emma','Olivia','Grace','Alice','Charlotte','Hannah','Clara','Margaret','Eleanor','Ruth'], s:['Hartley','Brooks','Whitmore','Carter','Fletcher','Bennett','Sullivan','Ashford','Kendall','Wallace']},
  slavo: {m:['Ivan','Dmitri','Boris','Viktor','Pavel','Nikolai','Tomasz','Milan','Alexei','Andrei'], f:['Olga','Irina','Natalia','Katya','Marija','Svetlana','Elena','Tatiana','Vera','Zora'], s:['Volkov','Petrov','Kowalski','Horvat','Sokolov','Marković','Orlov','Novakov','Dragić','Lebedev']},
  arabe: {m:['Khalid','Omar','Yusuf','Hassan','Karim','Tariq','Faisal','Nasser','Samir','Idris'], f:['Layla','Amira','Fatima','Noor','Samira','Yasmin','Huda','Rania','Zahra','Mariam'], s:['al-Rashid','al-Farouq','Haddad','Mansour','al-Sayed','Khoury','Nasrallah','al-Amin','Qasim','Darwish']},
  persa: {m:['Reza','Arash','Behrouz','Farid','Kaveh','Murat','Emre','Timur','Rustam','Bahram'], f:['Shirin','Parisa','Leyla','Aylin','Dilnoza','Roya','Mina','Gulnara','Zeynep','Azar'], s:['Karimi','Yilmaz','Rahmani','Kaya','Tashkentov','Hosseini','Demir','Azimov','Nazarov','Aslan']},
  africa:{m:['Kwame','Amadou','Tendai','Emeka','Jomo','Sekou','Chidi','Thabo','Mamadou','Baraka'], f:['Amina','Ngozi','Zuri','Adaeze','Fatou','Thandi','Abena','Nia','Wanjiru','Aissata'], s:['Mensah','Diallo','Okafor','Banda','Kamara','Nkosi','Traoré','Mwangi','Adeyemi','Sow']},
  leste: {m:['Wei','Jun','Hiroshi','Min-jun','Kenji','Tao','Hyun','Daichi','Bao','Jian'], f:['Mei','Yuki','Soo-jin','Lin','Haruka','Hana','Xiu','Ji-woo','Aiko','Ling'], s:['Zhang','Tanaka','Kim','Wang','Sato','Park','Chen','Nakamura','Lee','Liang']},
  sul:   {m:['Arjun','Rahul','Vikram','Imran','Sanjay','Anil','Rohan','Kabir','Tariq','Nimal'], f:['Priya','Anjali','Sunita','Ayesha','Kavya','Meera','Nadia','Lakshmi','Farah','Deepa'], s:['Sharma','Khan','Patel','Reddy','Rahman','Singh','Perera','Gupta','Das','Chowdhury']},
  sudeste:{m:['Somchai','Budi','Minh','Rizal','Anuwat','Ramon','Dara','Bayu','Khoa','Joko'], f:['Siti','Linh','Maria','Nok','Dewi','Mai','Thida','Ayu','Lan','Cristina'], s:['Nguyen','Santoso','Reyes','Chaiyaphum','Wijaya','Tran','Lim','Suryadi','Bautista','Pham']},
  oceania:{m:['Tane','Jack','Sione','Lui','Rangi','Mika','Noel','Tevita','Aroha','Manu'], f:['Moana','Leilani','Aroha','Mere','Tui','Ana','Sina','Kiri','Losa','Mele'], s:['Tuilagi','Ngata','Wilson','Kalani','Taufa','Ranginui','Faleolo','Mahuta','Tamati','Pulu']}
};
/* Grupos regionais para escolher o pool de nomes (via SUBREGION/CONTINENT do Natural Earth) */
function poolFor(c){
  const s=c.sub||'', k=c.cont||'';
  if(['Eastern Europe'].includes(s)) return 'slavo';
  if(['Western Europe','Northern Europe','Southern Europe'].includes(s)) return 'euro';
  if(['Northern America'].includes(s)||c.id==='AU1'||c.id==='NZ1'||c.id==='GB1'||c.id==='IRL') return 'anglo';
  if(['South America','Central America','Caribbean'].includes(s)) return 'latam';
  if(['Northern Africa','Western Asia'].includes(s)) return (['IRN','TUR','CYN','AZE','ARM','GEO'].includes(c.id))?'persa':'arabe';
  if(['Central Asia'].includes(s)) return 'persa';
  if(k==='Africa') return 'africa';
  if(s==='Eastern Asia') return 'leste';
  if(s==='Southern Asia') return 'sul';
  if(s==='South-Eastern Asia') return 'sudeste';
  if(k==='Oceania') return 'oceania';
  return 'euro';
}
/* ===== Governos iniciais ===== */
const GOV_BY = {
  mon_const:'GB1 ESP NL1 BEL DN1 SWE NOR JPN THA MYS LUX LIE MCO AND JAM BHS LSO AU1_X',
  mon_abs:'SAU OMN QAT ARE KWT BHR BRN SWZ JOR BTN MAR',
  comunismo:'CH1 PRK CU1 VNM LAO',
  teocracia:'IRN AFG',
  junta:'MMR MLI BFA NER GIN SDN TCD CAF GNB EGY',
  oligarquia:'RUS BLR AZE KA1 UZB TKM TJK ERI DJI CMR GNQ TGO RWA UGA ZWE BDI SYR DZA NIC',
  socialismo:'VEN BOL',
  tecnocracia:'SGP',
  tribal:'SOM LBY YEM SDS SOL SAH',
  democracia:'US1 CAN AU1 NZ1 DEU FR1 ITA PRT IRL AUT CHE FI1 ISL EST LVA LTU POL CZE SVK SVN HRV GRC CYP MLT IS1 KOR TWN IND ZAF BRA ARG CHL URY CRI PAN MEX COL PER ECU DOM'
};
const AUTH_DEFAULT = 'republica';
/* Armas nucleares (ogivas) */
const NUKES = {US1:5000, RUS:5500, CH1:400, FR1:290, GB1:225, IND:160, PAK:165, IS1:90, PRK:40};
/* Blocos / alianças iniciais */
const INIT_ALLIANCES = [
  {nome:'OTAN', m:'US1 GB1 FR1 DEU ITA ESP PRT NL1 BEL LUX DN1 NOR ISL CAN POL CZE SVK HUN ROU BGR EST LVA LTU SVN HRV ALB MKD MNE GRC TUR FI1 SWE'},
  {nome:'Pacto do Pacífico', m:'US1 JPN KOR AU1 NZ1 PHL'},
  {nome:'Pacto Eurasiano (OTSC)', m:'RUS BLR KA1 KGZ TJK ARM'}
];
const INIT_PAIRS = {
  alliance:[['CH1','PRK'],['IRN','SYR'],['RUS','SYR'],['US1','IS1'],['US1','TWN'],['FR1','SEN'],['IND','BTN'],['SAU','BHR'],['SAU','ARE'],['SAU','KWT'],['SAU','JOR'],['PAK','SAU'],['SRB','RUS'],['CU1','VEN'],['ETH','DJI']],
  nap:[['RUS','CH1'],['CH1','PAK'],['IND','RUS'],['BRA','ARG'],['IRN','IRQ']],
  trade:[['CH1','RUS'],['CH1','BRA'],['DEU','CH1'],['US1','MEX'],['US1','CAN'],['CH1','AU1'],['JPN','AU1'],['IND','US1'],['TUR','DEU'],['CH1','SAU'],['CH1','IRN'],['GB1','IND']]
};
const RIVALS = [['IND','PAK'],['IS1','IRN'],['IS1','SYR'],['IS1','LBN'],['KOR','PRK'],['CH1','TWN'],['CH1','JPN'],['CH1','IND'],['RUS','UKR'],['ARM','AZE'],['GRC','TUR'],['ETH','ERI'],['MAR','DZA'],['SRB','KOS'],['US1','IRN'],['US1','PRK'],['US1','CU1'],['US1','VEN'],['US1','RUS'],['US1','CH1'],['SAU','IRN'],['ETH','SOM'],['RWA','COD'],['SDN','SDS'],['KOR','JPN'],['PRK','JPN'],['AFG','PAK'],['IRQ','KWT'],['CYN','CYP'],['GEO','RUS'],['MDA','RUS'],['EST','RUS'],['LVA','RUS'],['LTU','RUS'],['POL','RUS'],['FI1','RUS'],['ARG','GB1'],['ESP','GB1'],['EGY','ETH'],['CH1','PHL'],['CH1','VNM']];

/* ===== Finais (objetivos históricos). kind: terr (lista de países), cont, gdp, pop ===== */
const ENDINGS = {
  DEU:[
    {id:'reich3', nome:'Grande Alemanha (2ª Guerra, 1942)', desc:'Os territórios que o Terceiro Reich dominou no auge da Segunda Guerra.', t:'DEU AUT CZE SVK POL FR1 BEL NL1 LUX DN1 NOR LTU LVA EST BLR UKR', need:.9},
    {id:'mitteleuropa', nome:'Mitteleuropa', desc:'Um bloco centro-europeu sob liderança alemã.', t:'DEU AUT CZE SVK POL HUN CHE LUX NL1 BEL SVN', need:.9},
    {id:'karl', nome:'Império Carolíngio', desc:'A Europa Ocidental de Carlos Magno.', t:'DEU FR1 BEL NL1 LUX CHE AUT ITA ESP CZE', need:.85}
  ],
  ITA:[
    {id:'roma', nome:'Império Romano (117 d.C.)', desc:'O Mediterrâneo inteiro, mare nostrum, no auge de Trajano.', t:'ITA FR1 ESP PRT GB1 BEL LUX CHE AUT SVN HRV BIH SRB MNE ALB MKD GRC BGR ROU TUR CYP SYR LBN IS1 JOR EGY LBY TUN DZA MAR MLT HUN', need:.85},
    {id:'it_fasc', nome:'Império Italiano', desc:'A Nova Roma de Mussolini: Mediterrâneo e Chifre da África.', t:'ITA ALB LBY ETH ERI SOM GRC HRV SVN MLT TUN', need:.9}
  ],
  FR1:[
    {id:'napo', nome:'Império Napoleônico', desc:'A Europa sob a águia francesa (1812).', t:'FR1 ESP PRT ITA BEL NL1 LUX DEU CHE AUT POL DN1 HRV SVN', need:.85},
    {id:'fr_col', nome:'Império Colonial Francês', desc:'A França e todas as suas colônias.', t:'FR1 DZA TUN MAR SYR LBN VNM LAO KHM MDG SEN MLI NER TCD CIV BFA GIN BEN CMR GAB COG CAF DJI TGO MRT', need:.85}
  ],
  GB1:[
    {id:'brit', nome:'Império Britânico (1920)', desc:'O império onde o sol nunca se punha.', t:'GB1 IRL CAN AU1 NZ1 ZAF IND PAK BGD LKA MMR MYS SGP EGY SDN KEN UGA TZA NGA GHA IRQ JOR IS1 CYP MLT', need:.85},
    {id:'angevin', nome:'Império Angevino', desc:'Inglaterra, França e Irlanda sob uma coroa.', t:'GB1 IRL FR1 BEL NL1', need:1}
  ],
  ESP:[{id:'es_imp', nome:'Império Espanhol', desc:'A América Latina e as Filipinas sob a Coroa.', t:'ESP PRT MEX GTM HND SLV NIC CRI PAN CU1 DOM COL VEN ECU PER BOL CHL ARG URY PRY PHL', need:.85}],
  PRT:[{id:'pt_imp', nome:'Império Português', desc:'Brasil, África lusófona e entrepostos pelo Índico.', t:'PRT BRA AGO MOZ GNB CPV STP TLS', need:.9}],
  RUS:[
    {id:'urss', nome:'União Soviética', desc:'As 15 repúblicas unidas novamente.', t:'RUS UKR BLR EST LVA LTU MDA GEO ARM AZE KA1 UZB TKM KGZ TJK', need:.9},
    {id:'varsovia', nome:'Bloco Soviético + Pacto de Varsóvia', desc:'URSS e satélites do Leste Europeu.', t:'RUS UKR BLR EST LVA LTU MDA GEO ARM AZE KA1 UZB TKM KGZ TJK POL CZE SVK HUN ROU BGR ALB', need:.9},
    {id:'ru_imp', nome:'Império Russo (1900)', desc:'Os domínios dos Czares.', t:'RUS UKR BLR EST LVA LTU MDA FI1 POL GEO ARM AZE KA1 UZB TKM KGZ TJK', need:.9}
  ],
  US1:[
    {id:'destino', nome:'Destino Manifesto', desc:'América do Norte e Central sob a bandeira estrelada.', t:'US1 CAN MEX CU1 GTM BLZ HND SLV NIC CRI PAN', need:.9},
    {id:'pax', nome:'Pax Americana', desc:'A OTAN inteira nas mãos de Washington.', t:'US1 GB1 FR1 DEU ITA ESP CAN JPN KOR AU1 NZ1 PHL', need:.9}
  ],
  CH1:[
    {id:'sino', nome:'Esfera Sinocêntrica', desc:'Os Estados tributários do Império do Meio.', t:'CH1 MNG PRK KOR TWN VNM LAO KHM MMR NPL BTN', need:.85},
    {id:'qing', nome:'Dinastia Qing (apogeu)', desc:'Mongólia, Taiwan, Coreia e o Sudeste Asiático.', t:'CH1 MNG TWN KOR PRK VNM MMR KGZ TJK', need:.85}
  ],
  JPN:[{id:'cop', nome:'Esfera de Co-Prosperidade Asiática', desc:'O império japonês da 2ª Guerra Mundial.', t:'JPN KOR PRK TWN CH1 PHL IDN MYS SGP VNM LAO KHM THA MMR BRN PNG', need:.85}],
  TUR:[
    {id:'otom', nome:'Império Otomano', desc:'Balcãs, Oriente Médio e Norte da África sob o Sultão.', t:'TUR GRC BGR ROU SRB BIH ALB MKD MNE HRV HUN KOS CYP SYR LBN IS1 JOR IRQ SAU YEM KWT EGY LBY TUN DZA', need:.8},
    {id:'turan', nome:'Grande Turan', desc:'União dos povos turcos.', t:'TUR AZE KA1 UZB TKM KGZ CYN', need:1}
  ],
  EGY:[{id:'eg_imp', nome:'Império do Nilo', desc:'Vale do Nilo e Levante sob o Faraó.', t:'EGY SDN SDS LBY IS1 JOR SYR LBN SAU ERI', need:.85}],
  IRN:[{id:'persa', nome:'Império Persa Aquemênida', desc:'De Egito ao Indo, o maior império da Antiguidade.', t:'IRN IRQ SYR LBN IS1 JOR EGY TUR AFG TJK UZB TKM PAK ARM AZE GEO KWT', need:.8}],
  IND:[{id:'maurya', nome:'Império Maurya / Mughal', desc:'O subcontinente indiano unificado.', t:'IND PAK BGD NPL BTN LKA AFG MMR', need:.9}],
  MNG:[{id:'mongol', nome:'Império Mongol', desc:'O maior império contíguo da história.', t:'MNG CH1 RUS KA1 UZB KGZ TJK TKM AFG IRN IRQ TUR UKR KOR PRK', need:.75}],
  GRC:[
    {id:'alex', nome:'Império de Alexandre', desc:'Da Grécia até o Indo.', t:'GRC MKD BGR TUR EGY SYR LBN IS1 JOR IRQ IRN AFG UZB TJK PAK', need:.8},
    {id:'bizan', nome:'Império Bizantino', desc:'O Mediterrâneo Oriental cristão.', t:'GRC TUR BGR ALB MKD CYP EGY SYR LBN IS1 ITA TUN', need:.8}
  ],
  MAR:[{id:'almor', nome:'Califado Almorávida', desc:'Marrocos, Al-Andalus e Saara.', t:'MAR ESP PRT DZA MRT SAH', need:1}],
  SAU:[{id:'califa', nome:'Califado Islâmico', desc:'O mundo árabe unido sob o califa.', t:'SAU YEM OMN ARE QAT KWT BHR IRQ SYR JOR LBN IS1 EGY LBY', need:.85}],
  AUT:[{id:'a_h', nome:'Império Austro-Húngaro', desc:'A monarquia dos Habsburgos.', t:'AUT HUN CZE SVK SVN HRV BIH POL', need:.9}],
  SWE:[{id:'sw_imp', nome:'Império Sueco', desc:'O Báltico como lago sueco.', t:'SWE FI1 NOR DN1 EST LVA LTU', need:.9}],
  POL:[{id:'pl_lt', nome:'Comunidade Polaco-Lituana', desc:'A Primeira República das Duas Nações.', t:'POL LTU BLR UKR LVA EST MDA', need:.85}],
  SRB:[{id:'iugo', nome:'Iugoslávia', desc:'Os eslavos do sul unidos.', t:'SRB HRV SVN BIH MNE MKD KOS', need:1}],
  BRA:[{id:'amsul', nome:'União Sul-Americana', desc:'Um só bloco do Orinoco ao Prata.', t:'BRA ARG URY PRY BOL CHL PER COL VEN GUY SUR ECU', need:.9}],
  MEX:[{id:'azteca', nome:'México Expandido', desc:'América Central sob o México.', t:'MEX GTM BLZ SLV HND NIC', need:1}],
  ETH:[{id:'et_imp', nome:'Império Etíope', desc:'O Chifre da África unificado.', t:'ETH ERI DJI SOM SOL SDN SDS', need:.85}],
  MLI:[{id:'mali', nome:'Império do Mali', desc:'O Sahel medieval de Mansa Musa.', t:'MLI SEN GMB GIN MRT NER BFA', need:.85}],
  ZAF:[{id:'austral', nome:'Domínio Austral', desc:'A África Austral unida.', t:'ZAF NAM BWA ZWE MOZ LSO SWZ', need:1}],
  KOR:[{id:'reun', nome:'Reunificação Coreana', desc:'A península unificada.', t:'KOR PRK', need:1}],
  PRK:[{id:'reun2', nome:'Reunificação Coreana (Juche)', desc:'A península unificada sob o Norte.', t:'PRK KOR', need:1}],
  AU1:[{id:'pacif', nome:'Império do Pacífico', desc:'Oceania sob Canberra.', t:'AU1 NZ1 PNG FJI SLB VUT TLS', need:.85}],
  IS1:[{id:'gr_is', nome:'Grande Israel', desc:'O Levante sob uma só bandeira.', t:'IS1 JOR LBN SYR', need:1}],
  UKR:[{id:'rus_k', nome:"Rus' de Kiev", desc:'Os eslavos orientais sob Kiev.', t:'UKR BLR MDA', need:1}],
  VEN:[{id:'colombia', nome:'Grã-Colômbia', desc:'O sonho de Bolívar.', t:'VEN COL ECU PAN', need:1}],
  COL:[{id:'colombia2', nome:'Grã-Colômbia', desc:'O sonho de Bolívar.', t:'COL VEN ECU PAN', need:1}],
  ARG:[{id:'prata', nome:'Vice-Reino do Prata', desc:'O Cone Sul reunido.', t:'ARG URY PRY BOL', need:1}],
  HUN:[{id:'gr_hu', nome:'Grande Hungria', desc:'O Reino de Santo Estêvão.', t:'HUN SVK ROU SRB HRV SVN', need:.85}],
  ROU:[{id:'gr_ro', nome:'Grande Romênia', desc:'Romênia e Moldávia reunidas.', t:'ROU MDA BGR HUN', need:.75}],
  BGR:[{id:'gr_bg', nome:'Grande Bulgária', desc:'O Império Búlgaro.', t:'BGR MKD SRB ROU GRC', need:.8}],
  ALB:[{id:'gr_al', nome:'Grande Albânia', desc:'Albânia, Kosovo e vizinhos.', t:'ALB KOS MKD MNE', need:1}],
  LTU:[{id:'lt_gd', nome:'Grão-Ducado da Lituânia', desc:'Do Báltico ao Mar Negro.', t:'LTU BLR UKR POL LVA', need:.8}],
  NL1:[{id:'nl_imp', nome:'Império Holandês', desc:'Países Baixos, Indonésia e Suriname.', t:'NL1 BEL LUX IDN SUR ZAF', need:.85}],
  BEL:[{id:'be_imp', nome:'Império Belga', desc:'Benelux e Congo.', t:'BEL LUX NL1 COD RWA BDI', need:1}],
  DN1:[{id:'cnut', nome:'Império do Mar do Norte', desc:'Dinamarca, Noruega, Suécia e Inglaterra.', t:'DN1 NOR SWE GB1', need:1}],
  NOR:[{id:'viking', nome:'Império Viking', desc:'Os nórdicos dominam o Atlântico Norte.', t:'NOR DN1 SWE ISL GB1 IRL', need:1}],
  AFG:[{id:'durrani', nome:'Império Durrani', desc:'Afeganistão, Paquistão e Irã oriental.', t:'AFG PAK TJK UZB TKM IRN', need:.85}],
  THA:[{id:'siao', nome:'Grande Sião', desc:'Influência siamesa na Indochina.', t:'THA LAO KHM MMR MYS', need:.8}],
  VNM:[{id:'indoch', nome:'Indochina Unida', desc:'Vietnã, Laos e Camboja.', t:'VNM LAO KHM', need:1}],
  IDN:[{id:'majap', nome:'Império Majapahit', desc:'O arquipélago malaio unificado.', t:'IDN MYS BRN SGP PHL TLS PNG', need:.85}],
  CAN:[{id:'ca_na', nome:'Domínio do Norte', desc:'América do Norte inteira sob o Canadá.', t:'CAN US1 MEX', need:1}],
  NGA:[{id:'ng_w', nome:'Grande Nigéria', desc:'Liderança da África Ocidental.', t:'NGA BEN TGO GHA CMR NER TCD', need:.85}],
  DZA:[{id:'magreb', nome:'Grande Magreb', desc:'O norte da África unido.', t:'DZA MAR TUN LBY MRT SAH', need:.85}],
  UZB:[{id:'timur', nome:'Império Timúrida', desc:'A Ásia Central de Tamerlão.', t:'UZB TKM TJK KGZ KA1 AFG IRN IRQ', need:.85}],
  KA1:[{id:'steppe', nome:'Grande Estepe', desc:'Cazaquistão e Ásia Central.', t:'KA1 UZB TKM KGZ TJK MNG', need:.85}],
  IRQ:[{id:'mesop', nome:'Mesopotâmia Unida', desc:'Iraque, Síria, Kuwait e Jordânia.', t:'IRQ SYR KWT JOR LBN', need:.85}],
  SYR:[{id:'gr_sy', nome:'Grande Síria', desc:'O Levante sob Damasco.', t:'SYR LBN JOR IS1 CYP', need:.85}],
  PAK:[{id:'pak_g', nome:'Domínio Indo-Islâmico', desc:'Paquistão, Afeganistão e Bangladesh.', t:'PAK AFG BGD', need:1}],
  PHL:[{id:'ph_m', nome:'Grande Filipinas', desc:'Filipinas, Bornéu e Taiwan.', t:'PHL BRN MYS TWN', need:.75}],
  CHL:[{id:'ch_p', nome:'Pacífico Sul', desc:'Chile expandido: Peru, Bolívia e Argentina.', t:'CHL PER BOL ARG', need:1}],
  PER:[{id:'inca', nome:'Império Inca', desc:'O Tawantinsuyu andino.', t:'PER BOL ECU CHL COL ARG', need:.8}],
  CU1:[{id:'cuba_c', nome:'Revolução Caribenha', desc:'O Caribe sob Havana.', t:'CU1 DOM HTI JAM BHS', need:1}]
};
/* Finais genéricos: qualquer país pode escolher */
const GENERIC_ENDINGS = [
  {id:'g_cont', nome:'Hegemonia Continental', desc:'Controlar 70% dos países do seu continente (conta vassalos).', kind:'cont', v:.7},
  {id:'g_gdp', nome:'Superpotência Econômica', desc:'Controlar 40% do PIB mundial (conta vassalos).', kind:'gdp', v:.4},
  {id:'g_pop', nome:'Colosso Demográfico', desc:'Controlar 40% da população mundial (conta vassalos).', kind:'pop', v:.4},
  {id:'g_bloc', nome:'Novo Eixo Mundial', desc:'Sua aliança (aliados diretos + você) reúne 65% do PIB mundial.', kind:'bloc', v:.65},
  {id:'g_world', nome:'Domínio Mundial', desc:'Controlar 60% dos países do planeta.', kind:'world', v:.6}
];
const CONTINENTS_PT = {'Africa':'África','Asia':'Ásia','Europe':'Europa','North America':'América do Norte','South America':'América do Sul','Oceania':'Oceania','Seven seas (open ocean)':'Oceano'};
const MESES = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
