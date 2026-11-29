'use strict';
/* ===== Tutorial guiado com narração por voz (Web Speech API, pt-BR) =====
   Uma partida de treino (América do Sul, você é o Brasil) com lições passo a passo, tarefas que se completam sozinhas e destaque dos botões. */
const GUIDE = (function(){
  const $ = (s, r) => (r||document).querySelector(s);
  const V = {on: localStorage.getItem('tt_voice') !== '0', rate: +(localStorage.getItem('tt_rate')||1), auto: localStorage.getItem('tt_auto') === '1', voice:null, ok: typeof speechSynthesis !== 'undefined'};
  const box = document.createElement('div'); box.id = 'ttp'; document.body.appendChild(box);
  const st = {on:false, i:0, K:{}, poll:null, spoken:0};
  const me = () => Game.curActor();
  const G = () => Game.G;
  const tab = t => { UI.S.tab = t; UI.renderAll(); };
  const closeScr = () => { UI.closeModal(); UI.renderAll(); };
  const nBuild = a => a.prov.reduce((s,p) => s + G().prov[p].b.length + (G().prov[p].cq ? 1 : 0), 0);
  const ownMoved = a => { for (const id of Game.allLocs()) if (Game.LOC(id).g.some(g => g.o===a.id && g.mv===G().turn)) return true; return false; };

  /* ---------- voz ---------- */
  function pickVoice(){
    if (!V.ok) return; const vs = speechSynthesis.getVoices(); if (!vs.length) return;
    const pt = vs.filter(v => /^pt/i.test(v.lang)), br = pt.filter(v => /pt[-_]BR/i.test(v.lang));
    V.voice = br.find(v => /Francisca|Antonio|Thalita|Google|Natural|Maria|Luciana/i.test(v.name)) || br[0] || pt[0] || null;
  }
  if (V.ok){ pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  const clean = t => String(t).replace(/<[^>]+>/g,'').replace(/[\p{Extended_Pictographic}️‍]/gu,'').replace(/%/g,' por cento').replace(/°/g,' graus').replace(/→/g,' leva a ').replace(/×/g,' vezes ').replace(/&/g,' e ')
    .replace(/\bIA\b/g,'I A').replace(/\bFMI\b/g,'F M I').replace(/\bMLRS\b/g,'M L R S').replace(/\bAPC\b/g,'A P C').replace(/\bICBM\b/g,'I C B M').replace(/\bPIB\b/g,'P I B').replace(/\s+/g,' ').trim();
  function stopVoice(){ if (V.ok){ try { speechSynthesis.cancel(); } catch(e){} } st.spoken++; }
  function speak(text, onEnd){
    stopVoice(); const my = st.spoken;
    if (!V.ok || !V.on){ if (onEnd) onEnd(); return; }
    const s = clean(text), parts = [], re = /[^.!?;]+[.!?;]?/g; let m, cur = '';
    while ((m = re.exec(s))){ const p = m[0].trim(); if (!p) continue; if ((cur+' '+p).length > 170 && cur){ parts.push(cur); cur = p; } else cur = (cur+' '+p).trim(); }
    if (cur) parts.push(cur);
    parts.forEach((p, i) => { const u = new SpeechSynthesisUtterance(p); u.lang = 'pt-BR'; if (V.voice) u.voice = V.voice; u.rate = V.rate; u.pitch = 1;
      if (i === parts.length-1) u.onend = () => { if (my === st.spoken && onEnd) onEnd(); };
      u.onerror = () => {}; speechSynthesis.speak(u); });
  }

  /* ---------- destaque ---------- */
  function hl(sel){
    document.querySelectorAll('.tt-hl').forEach(e => e.classList.remove('tt-hl'));
    if (!sel) return; try { document.querySelectorAll(sel).forEach((e,i) => { if (i < 6) e.classList.add('tt-hl'); }); } catch(e){}
  }

  /* ---------- lições ---------- */
  const L = (lesson, title, say, o) => Object.assign({lesson, title, say}, o || {});
  const STEPS = [
    L('Boas-vindas','Bem-vindo, líder!','Bem-vindo ao GeoPolítica. Neste tutorial você vai governar o Brasil numa partida de treino na América do Sul, e eu vou explicar tudo: mapa, economia, política, tropas, guerra, mísseis, diplomacia e até o modo online. Cada mês do jogo é um turno. Você pode ir no seu ritmo, clicar em continuar, ou ligar o avanço automático. Eu falo com você pela voz; se preferir, desligue o som no botão do painel.', {tab:'nacao'}),
    L('Mapa','O mapa','Este é o mapa. Arraste com o mouse para mover, use a roda para dar zoom, e clique numa província para selecioná-la. Cada país é dividido em províncias, e é nelas que você constrói, recruta e luta. No celular, arraste com um dedo, use a pinça para dar zoom e toque para selecionar. Agora tente: clique ou toque em qualquer província do mapa.', {hl:'#map', task:'Clique em uma província do mapa', init:K => { K.s = UI.S.sel; }, ok:K => UI.S.sel && UI.S.sel !== K.s}),
    L('Mapa','Modos do mapa','Nestes botões você troca o modo do mapa: político mostra as cores dos países, terreno mostra planícies, montanhas e florestas, PIB mostra a riqueza, e há modos para poder militar, tropas, construções, recursos, relações e guerras. Use-os para entender o tabuleiro antes de decidir.', {hl:'#modes'}),
    L('Mapa','A barra superior','No topo você vê os números do seu país: data, tesouro, receita, estabilidade e mais. Passe o mouse sobre qualquer número para ver o detalhamento. À direita ficam os botões das telas grandes: construções, tropas, recursos, mísseis e artilharia, além do botão de fim do turno.', {hl:'#stats, #ctrl'}),

    L('Mapa','Efeitos e animações','O mapa é vivo. As tropas deslizam de uma província para outra quando se movem. Quando uma batalha acontece, a província pisca em vermelho, com um anel e os números de baixas subindo; capturas mostram uma bandeira. Quando uma obra seu termina, a província pulsa em verde. O tesouro e os números do topo contam para cima ou para baixo, com brilho verde ou vermelho quando mudam muito. E nas seleções de movimento, o tracejado das setas anda na direção do deslocamento.'),
    L('Nação','Painel da Nação','A aba Nação resume seu país. O PIB mede a riqueza e cresce todo ano. O tesouro é o dinheiro em caixa, com o saldo mensal logo abaixo. A estabilidade mede o humor do povo: se cair demais, vêm greves, revoltas e golpes. A aprovação é a popularidade do governo. A tecnologia melhora tudo, inclusive as armas. E a infâmia sobe quando você declara guerras injustas ou rompe tratados.', {tab:'nacao', hl:'#tabs [data-t=nacao]'}),
    L('Nação','Ações rápidas','Mais abaixo, nesta mesma aba, ficam as ações rápidas: propaganda para subir a estabilidade, infraestrutura para crescer mais, mobilização para convocar tropas, e outras. Cada uma custa alguns meses de receita, então use com sabedoria.'),

    L('Nação','Projetos nacionais','Mais abaixo na aba Nação ficam os projetos nacionais, as maravilhas do jogo. São sete, do monumento nacional ao elevador espacial e ao reator de fusão. Cada um custa muitos meses de receita, leva de um a dois anos para ficar pronto, e dá um bônus permanente, como mais crescimento, pesquisa ou estabilidade. Só dá para construir um de cada vez, e a inteligência artificial também os constrói. É um ótimo destino para o dinheiro sobrando no fim de jogo.', {tab:'nacao', hl:'[data-a=proj]'}),
    L('Nação','Visão geral estratégica','A aba Visão reúne o que importa num só lugar: saldo, crescimento, poder militar, alertas de problemas, pesquisa e projeto em andamento, guerras, países ameaçadores e o progresso do seu objetivo. No topo há também o índice de qualidade do país, uma nota de zero a cem que junta segurança, saúde, educação, economia, liberdade e meio ambiente, com sua posição no mundo. Abra-a todo turno para saber onde agir.', {tab:'visao', hl:'#tabs [data-t=visao]'}),
    L('Pesquisa','Árvore de pesquisa','A aba Pesquisa é um diagrama que rola para o lado, com as eras avançando para a direita e linhas ligando cada pré-requisito. Ela tem três trilhas: militar, economia, e diplomacia e ciência, com tecnologias nomeadas por era. Os pontos vêm do orçamento de pesquisa. Escolha uma tecnologia para pesquisar: ela libera bônus permanentes. Na trilha militar, a cada poucas eras você escolhe uma doutrina entre duas ou três excludentes, como guerra relâmpago, defesa em profundidade ou guerra assimétrica. Escolha agora uma tecnologia.', {tab:'pesquisa', hl:'.tnode.open', init:K => { K.t = me().rtarget; }, task:'Escolha uma tecnologia para pesquisar', ok:K => !!me().rtarget && me().rtarget !== K.t}),
    L('Economia','Painel de Economia','A aba Economia é o coração da sua política fiscal. No topo estão receita, saldo mensal, inflação e crescimento. Abaixo, você controla os impostos, os gastos públicos e o banco central.', {tab:'economia', hl:'#tabs [data-t=economia]'}),
    L('Economia','Impostos','Existem seis impostos: de renda, sobre empresas, sobre consumo, tarifas de importação, royalties de recursos e imposto sobre grandes fortunas. Cada um rende de um jeito e pesa de um jeito: imposto de renda irrita o povo, o das empresas freia o investimento, o de consumo empurra a inflação. Acima de trinta e seis por cento do PIB aparece evasão fiscal. Agora experimente: mexa no controle do imposto de renda.', {tab:'economia', hl:'[data-sl="tx.renda"]', task:'Mude o imposto de renda', init:K => { K.v = me().tx.renda; }, ok:K => Math.abs(me().tx.renda - K.v) > .004}),
    L('Economia','Gastos públicos','Logo abaixo estão dezesseis áreas de gasto: saúde, educação, previdência, segurança, justiça, cultura, agricultura, energia, meio ambiente, habitação, diplomacia, inteligência, pesquisa militar, burocracia, subsídios e ajuda externa. Cada área tem uma necessidade que cresce com a renda e a idade da população. Se você gasta abaixo do necessário, aparece o aviso vermelho e o país sofre; acima, o retorno é cada vez menor.', {tab:'economia', hl:'[data-sl="sp.saude"], [data-sl="sp.educacao"]'}),
    L('Economia','Pesquisa e investimento','Pesquisa aumenta a tecnologia, que melhora combate, produção e crescimento. Investimento aumenta o crescimento da economia. São os dois controles mais importantes para o longo prazo, mas o dinheiro gasto aqui não vai para o caixa.', {tab:'economia', hl:'[data-sl="tech"], [data-sl="inv"]'}),
    L('Economia','Inflação e banco central','O jogo simula inflação e deflação. Se a economia esquenta, se você imprime dinheiro, ou se faltam bens, os preços sobem. Se a economia afunda, os preços podem cair, e a deflação trava o consumo e encarece as dívidas. O banco central controla os juros: juros altos esfriam a inflação mas freiam o crescimento. Experimente subir a taxa de juros.', {tab:'economia', hl:'[data-sl="cb.rate"], [data-sl="cb.print"]', task:'Mude a taxa de juros', init:K => { K.v = me().cb.rate; }, ok:K => Math.abs(me().cb.rate - K.v) > .003}),
    L('Economia','Dívida e empréstimos','Se o dinheiro acabar, você entra em dívida, que cobra juros e, passando de seis meses de receita, faz o Estado dispensar as unidades mais caras do exército. Para evitar o colapso, peça um empréstimo ao FMI, com austeridade obrigatória, ou a um aliado, com dez por cento de juros. Os botões ficam na aba Economia, no cartão de empréstimos.', {tab:'economia', hl:'[data-a=loan]'}),
    L('Economia','Pacotes rápidos','No topo da aba há pacotes prontos: equilibrado, austeridade, bem-estar, economia de guerra e crescimento. Eles ajustam impostos, gastos e juros de uma vez. Ótimo para mudar de estratégia rapidamente.', {tab:'economia', hl:'[data-a=fpre]'}),

    L('Governo','Sistema de governo','Na aba Governo você vê o regime do país, como democracia, monarquia ou ditadura. Cada regime muda o crescimento, o poder militar, o teto de impostos e a estabilidade. Você pode reformar o regime, mas isso custa caro, derruba a estabilidade e troca todos os líderes.', {tab:'politica', hl:'#tabs [data-t=politica]'}),
    L('Governo','Gabinete com arrastar e soltar','Aqui ficam o chefe de governo, o legislativo, o judiciário e três ministros. Cada líder tem traços que dão bônus ou penalidades, um título de perfil, como o modernizador ou o marechal, e uma nota de adequação ao cargo. Os traços mudam com o tempo e com os acontecimentos. No banco de candidatos, arraste um nome até um cargo para nomeá-lo. Ao passar sobre o cargo, você vê o efeito da troca. Também dá para arrastar um cargo sobre outro para trocá-los. Tente agora: arraste um candidato para um cargo, ou clique no candidato e depois em nomear.', {tab:'politica', hl:'.cand, .slot', task:'Nomeie um candidato para algum cargo', init:K => { const a = me(); K.s = Object.values(a.leaders).map(l => l.name).join('|'); }, ok:K => Object.values(me().leaders).map(l => l.name).join('|') !== K.s}),
    L('Governo','Parlamento e coalizão','Em regimes com parlamento, você vê as cadeiras de cada partido. Arraste os partidos entre as colunas governo e oposição para montar a coalizão. Se o governo ficar com menos de cinquenta por cento das cadeiras, ele é minoritário e as leis passam com mais dificuldade. Também existe o histórico de votações, mostrando como cada partido votou.', {tab:'politica', hl:'.coal'}),
    L('Governo','Leis','Mais abaixo estão as leis: conscrição, censura, livre comércio, previdência e muitas outras. Cada lei dá bônus e custos. O legislativo pode aprovar, rejeitar, ou o judiciário pode bloquear. Depois de uma proposta, há três meses de recesso. Proponha uma lei qualquer, e veja o resultado.', {tab:'politica', hl:'[data-a=law]', task:'Proponha uma lei', init:K => { K.n = (me().vlog||[]).length; K.c = me().cd.law; }, ok:K => (me().vlog||[]).length > K.n || me().cd.law > K.c}),
    L('Governo','Eleições e golpes','Em democracias há eleições a cada quatro anos, e em democracias você pode apoiar um candidato arrastando-o para o cargo de chefe de governo. Em ditaduras, o risco de golpe de Estado depende da estabilidade e da lealdade dos militares. Mantenha os generais leais, ou compre a lealdade deles.'),
    L('Políticas','Políticas e doutrinas','Na aba Políticas você escolhe políticas nacionais, como educação, imigração e energia, e a doutrina militar, que representa as estratégias do jogo atWar, como blitzkrieg, defesa em profundidade ou guerra de guerrilha. Cada escolha custa dinheiro e tem um tempo de espera antes de mudar de novo.', {tab:'politicas', hl:'#tabs [data-t=politicas]'}),

    L('Construir','Construções','Agora vamos construir. Selecione uma das suas províncias e abra a aba Construir. Existem construções de economia, como fazendas, minas, fábricas e usinas; militares, como quartéis, bases e fortalezas; e de governo, como parlamento e tribunais. Cada província tem poucos terrenos, então escolha bem. Construa algo agora.', {tab:'construir', hl:'#tabs [data-t=construir], #bBuild', init:K => { const a = me(); K.n = nBuild(a); UI.S.sel = a.capP; UI.focusOn(a.capP, 2.4); UI.renderAll(); }, task:'Construa um prédio na sua capital', ok:K => nBuild(me()) > K.n}),
    L('Construir','Níveis, terrenos e a tela de construções','Prédios sobem até o nível três, o que multiplica seus efeitos. A tela de construções, no botão do topo, mostra todas as obras e permite construir em massa. Fique de olho nos materiais: algumas obras exigem aço, eletrônicos ou outros recursos.', {open:() => UI.showBuildScreen(), close:true}),

    L('Construir','Acelerar obras','Obras e filas de produção têm um botão de raio. Ele paga um extra proporcional ao tempo que falta e conclui tudo no próximo turno. Use em momentos de crise, quando uma fábrica ou um quartel precisa ficar pronto agora.', {tab:'construir', hl:'[data-a=rushb], [data-a=rushq]'}),
    L('Construir','Especialização regional','Cada província pode ter uma especialização: agrícola, extrativista, industrial ou comercial. A agrícola faz as fazendas renderem vinte e cinco por cento mais; a extrativista aumenta minas e poços em vinte por cento; a industrial acelera o crescimento da província; e a comercial aumenta o peso do P I B dela na arrecadação. Em troca, as outras produções caem um pouco. Escolha de acordo com o terreno e os recursos de cada lugar.', {tab:'construir', hl:'[data-a=spec]'}),
    L('Construir','Riscos dos prédios','Prédios sensíveis têm risco. Usinas nucleares podem sofrer acidentes, refinarias podem explodir e minas podem desabar. Quando acontece, você escolhe entre pagar a contenção ou perder o prédio, e abafar um acidente nuclear gera infâmia. Não existe bônus sem risco.'),
    L('Recursos','Recursos e comércio','Esta é a tela de recursos. O jogo tem dezenove recursos, de alimentos e petróleo a chips e terras raras. Fábricas transformam matéria-prima em produtos industriais. Cada recurso tem preço no mercado mundial, e você pode comprar e vender. O gestor automático compra o que falta e vende o excedente.', {open:() => UI.showResScreen(), close:true, hl:'#bRes'}),
    L('Recursos','Acordos, embargos e cartéis','Nesta mesma tela você fecha acordos de longo prazo com outros países, aplica embargos para sufocar um rival, e participa de cartéis, como a OPEP, que controlam o preço de um recurso. As jazidas se esgotam com o tempo, então use a prospecção para achar novas.', {open:() => UI.showResScreen(), close:true}),

    L('Tropas','Recrutar','Para ter exército, abra a aba Recrutar numa província que tenha o prédio certo: quartel para infantaria, blindados para tanques, base aérea para aviões e base naval para navios. Tropas custam dinheiro e materiais, e depois pagam manutenção todo mês. Recrute algumas unidades agora.', {tab:'recrutar', hl:'#tabs [data-t=recrutar]', init:K => { const a = me(); UI.S.sel = a.capP; UI.renderAll(); K.t = a.lastTrain; }, task:'Recrute uma unidade', ok:K => me().lastTrain === G().turn}),
    L('Tropas','Tipos de unidade','O jogo tem sessenta e um tipos de unidade. Na terra: infantaria, tanques, artilharia, antiaérea, forças especiais e unidades raras de cada país. No ar: caças, bombardeiros, helicópteros e drones. No mar: destróieres, submarinos, porta-aviões e transportes. Cada uma tem ataque e defesa contra terra, ar e mar. A tela de tropas mostra tudo o que você tem.', {open:() => UI.showTroopsScreen(), close:true, hl:'#bTroops'}),
    L('Tropas','Manutenção e sustentabilidade','Na aba Militar você acompanha o medidor de sustentabilidade. Exército grande demais custa mais que a economia aguenta e leva à espiral de dívida. Os soldados também comem: se faltar comida, lutam pior. Tropas longe da capital custam mais e atacam com menos eficácia, e guerra longa sem reforços desgasta a tropa.', {tab:'militar', hl:'#tabs [data-t=militar]'}),
    L('Tropas','Tecnologia e desbloqueios','Algumas unidades e mísseis precisam ser desbloqueados com dinheiro, e a tecnologia do país libera os modelos mais avançados. Unidades raras também podem ser encontradas ao conquistar certas regiões.'),

    L('Tropas','Modernizar unidades','Quando você desbloqueia uma unidade melhor, as antigas não precisam ser descartadas. Na aba Local, cada tipo com versão mais nova ganha o botão modernizar, que troca as unidades pela versão nova pagando trinta e cinco por cento do custo e metade dos materiais. Por exemplo: milícia vira infantaria, tanque vira tanque pesado, destróier vira cruzador e caça vira caça furtivo. Experimente, se tiver tropas elegíveis.', {tab:'prov', hl:'[data-a=uunit]', init:K => { const a = me(); UI.S.sel = a.capP; UI.renderAll(); }}),
    L('Tropas','Patentes e pilhas','As unidades ganham experiência em combate e sobem de patente: recruta, experiente, veterano e elite, com até trinta por cento de bônus. A patente aparece ao lado de cada tipo na aba Local. Se tiver várias pilhas do mesmo tipo na mesma província, o botão mesclar as junta.', {tab:'prov', hl:'[data-a=merge]'}),
    L('Tropas','Unidades de apoio','Há unidades que não lutam, mas resolvem problemas específicos. O observador avançado dirige o fogo da artilharia: mais alcance, menos baixas e menos chance de contrabateria. O comboio logístico reduz o custo e a perda de eficácia por distância da capital. A polícia de ocupação, barata, reduz a revolta e o risco de secessão em território conquistado. O veículo de guerra eletrônica atrapalha mísseis e esconde suas unidades furtivas dos radares. O caça-minas limpa minas navais, o navio-tanque estende o alcance de frotas, e o avião-tanque estende o alcance dos aviões.'),
    L('Tropas','Reforço automático','Na aba Recrutar, ligue o reforço automático e as tropas de terra recém-produzidas marcham sozinhas, um passo por turno, até a província de fronteira mais próxima. Assim você não precisa mover cada lote na mão.', {tab:'recrutar', hl:'[data-a=autoref]'}),
    L('Guerra','Movimento','Para mover tropas, selecione a província onde elas estão, abra a aba Local, escolha as unidades e o destino. Infantaria anda uma província por turno; tanques e veículos andam duas ou três. Montanhas, florestas e gelo custam dois passos, então travam o avanço, e também mudam o combate: montanha favorece o defensor e atrapalha os blindados. Se o destino for longe demais, o jogo oferece marchar em etapas. Mova suas tropas agora.', {tab:'prov', hl:'#tabs [data-t=prov]', init:K => { const a = me(); UI.S.sel = a.capP; UI.renderAll(); }, task:'Mova qualquer unidade para outra província sua', ok:K => ownMoved(me())}),
    L('Guerra','Declarar guerra','Para atacar um país você precisa declarar guerra, na aba Alvo, normalmente a um vizinho por terra ou por mar. Há justificativas, os casus belli, que reduzem o custo político. Guerras injustas geram infâmia, sanções e reação dos aliados do inimigo. Seus aliados podem ser convocados, e o placar da guerra sobe ao tomar províncias; chegando a cem pontos, a guerra se decide.', {tab:'alvo', hl:'#tabs [data-t=alvo]'}),
    L('Guerra','Reunificação e secessão','Territórios anexados podem se revoltar. Com a estabilidade baixa, uma região com identidade própria pode declarar independência, e o jogo avisa quando o risco é alto. Para reaver um território que se separou, ou que um vizinho ocupa e é seu por origem, existe a causa de guerra reunificação, que custa apenas um ponto de infâmia, contra três ou oito de uma guerra comum. Polícia de ocupação ajuda a evitar o problema.', {tab:'alvo', hl:'#tabs [data-t=alvo]'}),
    L('Guerra','Combate','Na batalha, as unidades trocam dano em rodadas. Vencem quem tem mais força, tecnologia, veteranos, bom terreno e comandantes por perto. O ataque combinado reúne todas as tropas vizinhas e a aviação ao alcance. Unidades furtivas, como forças especiais e submarinos, só são reveladas por radares e drones de reconhecimento. Antes de atacar, use a previsão de resultado. Quando uma batalha envolve você, o mapa vira uma cena: a câmera se aproxima, soldadinhos avançam e caem, a linha de choque empurra para o lado de quem perde mais, e se a província for tomada a cor faz uma varredura para o novo dono, dourada numa reconquista. O relatório abre logo depois, e dá para pular a cena. Províncias que mudaram de mãos há pouco ficam listradas com as cores dos dois lados. Ataques que não capturam a província criam pressão na linha de frente: pontos brancos avançam dentro dela e enfraquecem a defesa nos próximos ataques, até 18 por cento, antes de a pressão decair com o tempo.'),
    L('Guerra','Mar e ar','Navios andam entre zonas marítimas e portos. Minas navais tornam uma zona perigosa, mas caça-minas conseguem limpá-las. Transportes levam dez unidades terrestres para desembarques anfíbios, e porta-aviões levam aeronaves. Estreitos estratégicos podem ser bloqueados, afetando o comércio de petróleo. Aviões atacam a distância e voltam para a base; caças dominam o ar, e bombardeiros destroem tropas e prédios.'),
    L('Guerra','Artilharia','Este é o painel de artilharia. Cada bateria tem alcance em graus: a artilharia comum alcança quatro e meio, a autopropulsada três e meio, e o lançador de foguetes M L R S chega a oito. Cada disparo gasta aço. Bombardear antes de um ataque por terra dá o fogo preparatório, mas o inimigo pode localizar sua bateria e revidar no turno seguinte, a contrabateria.', {open:() => UI.showArtScreen(), close:true, hl:'#bArt'}),
    L('Guerra','Mísseis','Mísseis são armas de longo alcance, produzidas em fábricas de mísseis e lançadas por silos, baterias, navios, submarinos e bombardeiros. Há táticos, de cruzeiro, antinavio, balísticos, hipersônicos, que não podem ser interceptados, e os intercontinentais. Defesas antiaéreas e antimísseis interceptam parte dos disparos.', {open:() => UI.showMisScreen(), close:true, hl:'#bMis'}),
    L('Guerra','Armas nucleares','Armas nucleares exigem tecnologia, urânio e um silo. Usá-las causa devastação total, e o mundo inteiro reage com sanções e guerra. Mesmo sem usar, ter a bomba muda a diplomacia: ninguém ataca facilmente uma potência nuclear.'),

    L('Diplomacia','Tratados e relações','Na aba Mundo você vê os outros países e suas relações com você. Dá para propor alianças, pactos de não agressão e acordos comerciais, enviar ajuda, impor sanções ou suspendê-las. Países só entram em guerra por você se gostarem de você. Romper um tratado gera infâmia e fama de traidor.', {tab:'mundo', hl:'#tabs [data-t=mundo]'}),
    L('Diplomacia','Espionagem','Espionagem custa dinheiro e permite espiar, sabotar, incitar revoltas e outras operações secretas contra um país. A inteligência e a contraespionagem, definidas nos gastos públicos, reduzem o risco de ser descoberto.'),
    L('Diplomacia','Eventos e notícias','Todo mês podem acontecer eventos: greves, descobertas de petróleo, crises financeiras, golpes e catástrofes. Alguns pedem uma decisão sua. A aba Notícias lista tudo o que aconteceu no mundo, com filtro de importância. Após cada turno, aparece um resumo com as mudanças mais importantes do seu país.', {tab:'noticias', hl:'#tabs [data-t=noticias]'}),

    L('Vitória','Finais históricos','Na aba Final você vê seu objetivo, por exemplo reconstruir um império histórico, e acompanha o progresso. Um país conta como seu quando você controla ao menos metade das províncias dele. Bots também podem perseguir um final, e se algum concluir antes de você, você perde. Dá para trocar de objetivo durante a partida.', {tab:'objetivo', hl:'#tabs [data-t=objetivo]'}),

    L('Turnos','Fim do turno','Quando terminar suas decisões, clique em fim do turno. O mês avança: a economia roda, a inteligência artificial age, os eventos acontecem. O botão Auto avança vários meses sozinho até algo importante acontecer, e o mais doze avança até um ano. Clique em fim do turno agora.', {tab:'nacao', hl:'#bEnd', init:K => { K.t = G().turn; }, task:'Termine o turno', ok:K => G().turn > K.t}),
    L('Turnos','Salvar e carregar','No menu você tem cinco espaços de salvamento mais o automático, e pode exportar o jogo para um arquivo e importar depois. Salve sempre antes de decisões arriscadas, como declarar uma guerra grande.', {hl:'#bMenu'}),
    L('Online','Modo online','No menu principal, escolha Jogar online. Um jogador cria a sala e passa o código de cinco letras aos amigos, que entram pelo código ou pelo link. Até quatro jogadores jogam ao mesmo tempo, e o mês só avança quando todos terminam o turno. Se alguém cair, a inteligência artificial assume o país, e a pessoa pode voltar depois.', {hl:'#bMenu'}),
    L('Final','Dicas finais','Algumas dicas para começar: mantenha a estabilidade acima de quarenta; invista em pesquisa e economia antes de se meter em guerra; tenha sempre caixa positivo; construa quartéis nas fronteiras; faça alianças fortes; e acompanhe a inflação. Isso é tudo! Você pode continuar jogando esta partida de treino, ou iniciar um novo jogo pelo menu. Boa sorte, líder!', {tab:'nacao'})
  ];

  /* ---------- painel ---------- */
  function render(anim){
    const s = STEPS[st.i]; if (!s){ return; }
    const lessons = [...new Set(STEPS.map(x => x.lesson))], li = lessons.indexOf(s.lesson) + 1, done = st.K.done;
    box.style.display = 'block';
    box.classList.toggle('swap', !!anim);
    box.innerHTML = `<div class="tth"><b>🎓 ${s.lesson}</b> <span class="muted small">lição ${li}/${lessons.length} · passo ${st.i+1}/${STEPS.length}</span><button class="small" data-tt="x" title="Sair do tutorial">✖</button></div>
      <div class="ttt">${s.title}</div><div class="ttx">${s.say}</div>
      ${s.task ? `<div class="ttk ${done?'ok':''}">${done?'✅':'🎯'} ${s.task}${done?' — muito bem!':''}</div>` : ''}
      <div class="row"><button class="small" data-tt="prev" ${st.i===0?'disabled':''}>◀</button><button class="small primary" data-tt="next">${st.i===STEPS.length-1?'Concluir ✔':(s.task&&!done?'Pular ▶':'Continuar ▶')}</button><button class="small" data-tt="rep" title="Repetir a fala">🔁</button>
        <button class="small" data-tt="voice" title="Voz ligada/desligada">${V.on?'🔊':'🔇'}</button>
        <select data-tt="rate" title="Velocidade da voz"><option value="0.85" ${V.rate==.85?'selected':''}>Lenta</option><option value="1" ${V.rate==1?'selected':''}>Normal</option><option value="1.2" ${V.rate==1.2?'selected':''}>Rápida</option></select></div>
      <div class="row small"><label><input type="checkbox" data-tt="auto" ${V.auto?'checked':''}> Avançar sozinho após a fala</label><select data-tt="jump" title="Ir para uma lição"><option value="">Lições…</option>${lessons.map((l,i) => `<option value="${STEPS.findIndex(x=>x.lesson===l)}">${i+1}. ${l}</option>`).join('')}</select></div>
      ${V.ok ? (V.voice ? '' : '<div class="small muted">Nenhuma voz em português encontrada neste navegador; usando a voz padrão.</div>') : '<div class="small muted">Este navegador não tem síntese de voz.</div>'}`;
  }
  function go(i){
    stopVoice(); clearInterval(st.poll); if (STEPS[st.i] && STEPS[st.i].close) UI.closeModal();
    st.i = Math.max(0, Math.min(STEPS.length-1, i)); const s = STEPS[st.i]; st.K = {};
    if (s.tab) tab(s.tab);
    if (s.init) s.init(st.K);
    if (s.open) setTimeout(() => { s.open(); }, 60);
    hl(s.hl); render(true); localStorage.setItem('tt_pos', st.i);
    speak(s.say, () => { if (V.auto && !s.task && st.on) setTimeout(() => { if (st.on && STEPS[st.i] === s) next(); }, 1300); });
    if (s.task) st.poll = setInterval(() => { try { if (!st.K.done && s.ok(st.K)){ st.K.done = true; clearInterval(st.poll); render(); try { SFX.play('build'); } catch(e){} speak('Muito bem!', () => { if (st.on && STEPS[st.i] === s) setTimeout(() => { if (st.on && STEPS[st.i] === s) next(); }, 600); }); } } catch(e){} }, 500);
  }
  function next(){ if (st.i >= STEPS.length-1){ finish(); return; } go(st.i+1); }
  function finish(){ stopVoice(); clearInterval(st.poll); hl(null); UI.closeModal(); box.style.display = 'none'; st.on = false; UI.toast('Tutorial concluído! A partida de treino continua; use o menu para começar um jogo novo.', 6000); localStorage.setItem('tt_done','1'); }
  function exit(){ stopVoice(); clearInterval(st.poll); hl(null); UI.closeModal(); box.style.display = 'none'; st.on = false; }

  box.addEventListener('click', e => { const b = e.target.closest('[data-tt]'); if (!b) return; const k = b.dataset.tt;
    if (k==='x') exit(); else if (k==='next') next(); else if (k==='prev') go(st.i-1); else if (k==='rep') speak(STEPS[st.i].say);
    else if (k==='voice'){ V.on = !V.on; localStorage.setItem('tt_voice', V.on?'1':'0'); if (!V.on) stopVoice(); render(); if (V.on) speak(STEPS[st.i].say); } });
  box.addEventListener('change', e => { const k = e.target.dataset.tt;
    if (k==='rate'){ V.rate = +e.target.value; localStorage.setItem('tt_rate', V.rate); speak(STEPS[st.i].say); }
    else if (k==='auto'){ V.auto = e.target.checked; localStorage.setItem('tt_auto', V.auto?'1':'0'); }
    else if (k==='jump' && e.target.value !== '') go(+e.target.value); });

  function start(){
    stopVoice();
    Game.newGame({humans:[{cid:'BRA', goal:null, name:'Aprendiz'}], botGoals:0, region:'america_sul', seed:20250101});
    const a = Game.G.actors.BRA; a.treasury += 400; Game.G.tut = 1;
    const gl = Game.endingsFor('BRA', 'america_sul'); if (gl.length) a.goal = gl[0].id;
    UI.begin(); st.on = true; go(0);
  }
  window.addEventListener('beforeunload', stopVoice);
  return {start, exit, go, STEPS, V};
})();
