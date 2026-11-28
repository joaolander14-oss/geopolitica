# 🌍 Soberania Mundial

Jogo de **geopolítica e militarismo** por turnos (1 turno = 1 mês) feito só com HTML, CSS e JavaScript — sem instalação, sem build.

- 198 nações, 743 províncias, zonas marítimas, tropas no estilo *atWar* (55 tipos), mísseis, recursos e comércio
- Política: 3 poderes, partidos e coalizões, leis, políticas, doutrinas, eleições e golpes
- **Economia (v4):** 6 impostos, 16 áreas de gasto, inflação/deflação e banco central
- **Gabinete com arrastar-e-soltar (v4):** banco de candidatos, troca de cargos, coalizão arrastando partidos
- **Modo online (v4):** até 4 jogadores, turnos simultâneos, sala por código (PeerJS)
- Finais históricos, mapas regionais, tutorial, gráficos, 5 slots de save

## Como jogar

Abra `index.html` por um servidor estático (o navegador bloqueia alguns recursos em `file://`):

```
python -m http.server 8390
```

e acesse <http://localhost:8390>. Ou use a versão publicada no GitHub Pages.

## Modo online

1. **🌐 Jogar online → Criar sala** (anfitrião). Escolha mapa, bots e seu país.
2. Passe o **código de 5 letras** (ou o link `?sala=CODIGO`) aos amigos; eles escolhem “Entrar”.
3. O anfitrião inicia. Todos jogam ao mesmo tempo; o mês avança quando todos clicam em **Fim do turno** (o anfitrião pode “Avançar mesmo assim”). Quem cair é substituído pela IA e pode voltar.

A simulação roda no navegador do anfitrião; os demais enviam comandos e recebem as diferenças do estado. A conexão usa o servidor de intermediação gratuito do PeerJS (WebRTC); em redes muito restritas (sem TURN) pode falhar. Para testar sem internet, marque **Teste local** e use duas abas do mesmo navegador.

## Créditos

Ícones de [game-icons.net](https://game-icons.net) (CC BY 3.0 — Lorc, Delapouite, Skoll, Cathelineau, Sbed, Willdabeast, Quoting e outros), bandeiras de [flag-icons](https://github.com/lipis/flag-icons) (MIT), fonte Rajdhani (OFL), dados geográficos do Natural Earth (domínio público), [PeerJS](https://peerjs.com) (MIT).
