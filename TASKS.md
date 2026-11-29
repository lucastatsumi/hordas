# Quadro de tarefas

Regra: antes de começar, mova a tarefa para **Fazendo** com seu nome e branch, faça commit e push. Uma tarefa só tem UM dono por vez.
Tarefas marcadas com 🤝 mexem num contrato (`shared/src/protocol.ts` ou `server/src/game/types.ts`): combine antes.

## Fazendo

- [x] **Item 32 — Exibir o nível acima dos personagens jogadores** — @Fuzy (master) / Codex — integrado na `main` após revisão do coordenador
  - **Reprodução:** o trabalho anterior (`5e55989`) reservou a tarefa. No código de `0ddd12a`, publicado no [Raspberry Pi](https://github.com/lucastatsumi/hordas-online/actions/runs/46227934505), dois clientes locais receberam os níveis 7 e 13 por Socket.IO e desenharam apenas os nomes nas placas.
  - **C (cliente):** `1e67865fd1d352998b4b3fdcdded17eddbd99da8` mostra o nível acima do nome e atualiza a placa quando muda a vida ou o nível. **A (rede):** o campo `level` já integra os snapshots do próprio jogador e dos aliados. A apresentação usa esse valor autoritativo, com o contrato existente.
  - **Validação:** `npm run typecheck`, `npm run build` e `npx tsx --test server/test/*.test.ts` (6 testes). O teste de rede verifica o nível próprio e remoto no primeiro snapshot e após ganho de XP. Dois clientes Chrome conectados ao mesmo servidor local via WebSocket, em desenvolvimento e no build, confirmaram os níveis 7 e 13 nos snapshots e nas duas placas. Capturas do build mostram [Davi visto por Lia](docs/evidencias/item-32/nivel-remoto.jpg) e [Davi no próprio cliente](docs/evidencias/item-32/nivel-proprio.jpg).
  - **Integração:** revisado e integrado após rebase em `ed09c91`; commits integrados: `a43ff6c` (código) e `4f504af` (evidências). Deploy automático pendente de confirmação.

- [ ] Drops mais raros para chefes de fase — @Fuzy (master) / Codex — branch: lucastatsumi/loot-chefes

- [ ] Sons e música — @Fuzy (master) / Codex — branch: lucastatsumi/audio-completo

- [ ] CI no GitHub Actions (typecheck + build a cada PR e push na main) — @Fuzy / Claude — branch: ci/github-actions
- [ ] **Item 31, arte dos modelos** — @Fuzy / Codex — branch: lucastatsumi/inventario-arte-mobs. Os 25 mobs receberam novos volumes inspirados nas pranchas, animados pelos ossos dos GLBs com um draw adicional por modelo. Elites ganharam marcas douradas segmentadas no chão para distingui-los dos avisos de ataque. A escala e os pontos de apoio continuam definidos pelos GLBs originais.
- [ ] Ataques do mouse (esquerdo rápido / direito forte, sempre saem, com buffer) + inventário com o dobro de slots — @Fuzy (master) / Claude — branch: feat/ataques-mouse
- [ ] Dash: animação (investida + rastro + poeira), nerf do dash base e itens de dash por nível (distância, recarga, cargas, dash que causa dano) — @Fuzy (master) / Claude — branch: feat/dash
- [ ] Chat entre jogadores com abas (Geral / Grupo / Privado / Servidor) + changelog automático do deploy na aba Servidor — @Fuzy (master) / Claude — branch: feat/chat

## A fazer

### A (Herculano) — rede, servidor, jogador
- [ ] Salas com código: criar/entrar numa sala (ex.: `ABCD`) em vez de uma sala só 🤝
- [ ] Reconexão: se cair, voltar pro mesmo personagem
- [ ] Deploy online: servidor (Render/Fly.io/Railway) + cliente (Vercel/Netlify) com `VITE_SERVER_URL`
- [ ] Dash do jogador (tecla espaço, com recarga) 🤝

### B (Leo) — gameplay
- [ ] Escolha de upgrade ao subir de nível: hoje a magia é sorteada (`learnRandomSpell` em progression.ts); trocar por 3 opções pro jogador escolher 🤝 (combinar com C para a tela)
- [ ] Mais itens e magias (ex.: lança de gelo, chuva de meteoros, itens lendários únicos com efeito especial)
- [ ] Inimigos de elite (maiores, brilhando) com chance maior de dropar item raro+
- [ ] Arma nova: orbes girando em volta do jogador
- [ ] Arma nova: aura de dano em área
- [ ] 3 inimigos novos com comportamentos diferentes (rápido, tanque, que atira)
- [ ] Chefe a cada 5 minutos
- [ ] Personagens jogáveis com stats/arma inicial diferentes 🤝
- [ ] Balanceamento das ondas (curva de dificuldade por tempo e nº de jogadores)

### C (Fuzy) — cliente e visual
- [ ] Menu inicial: digitar nome (+ código de sala quando A terminar)
- [ ] Trocar os modelos feitos em código por modelos 3D animados (.glb) com licença livre (ex.: packs CC0 da Quaternius/Kenney) usando GLTFLoader
- [ ] Cenário mais rico: árvores/ruínas dentro da arena, caminhos, variação de terreno
- [ ] Pós-processamento (bloom nos tiros e gemas) e tremida de câmera ao tomar dano
- [ ] Tela de escolha de upgrade (quando B terminar o servidor) 🤝
- [ ] Números de dano flutuando e efeito ao morrer inimigo
- [ ] Tela de fim de rodada com tempo sobrevivido e inimigos mortos
- [ ] Setas apontando para aliados fora da tela

## Pedidos entre áreas

_(ex.: "@B: preciso que o snapshot tenha `kills` por jogador — @C")_

## Feito

- [x] **Remake da zona 3 pela folha v3 (esqueleto guerreiro/ladino/mago, caveira, diabrete, orc, golem, yeti, dragãozinho)** — @Fuzy (master) / Claude — commit direto na main
  - **C (cliente), só visual:** `client/src/render/remake/zona3.ts` e os três esqueletos em `remake/esqueletos.ts`, no mesmo esqueleto/animações de cada GLB. Com isso os 25 monstros usam malha refeita; `mobDetails.ts` ficou sem enfeites ativos. Tamanho, piso e hitbox sem mudança. Imagens em `art/mobs-remake/<tipo>-*.png`.
- [x] **Remake da zona 2 pela folha v3 (goblin, aranha, cogumelo, cobra, esqueleto, slime grande, fantasma)** — @Fuzy (master) / Claude — commit direto na main
  - **C (cliente), só visual:** `client/src/render/remake/zona2.ts` e `remake/esqueletos.ts` (corpo de ossos comum para o rig KayKit, reaproveitado pelos esqueletos da zona 3) com as malhas novas no mesmo esqueleto/animações de cada GLB; os enfeites antigos da zona 2 saíram de `mobDetails.ts`. Tamanho, piso e hitbox sem mudança. Imagens em `art/mobs-remake/<tipo>-*.png`.
- [x] **Remake da zona 1 pela folha v3 (slime, gosma, cogumelinho, rato, vespa)** — @Fuzy (master) / Claude — commit direto na main
  - **C (cliente), só visual:** `client/src/render/remake/zona1.ts` com as cinco malhas novas no mesmo esqueleto/animações de cada GLB (registradas em `remake/index.ts`); os enfeites antigos da zona 1 saíram de `mobDetails.ts`. Tamanho, piso e hitbox sem mudança. Imagens em `art/mobs-remake/<tipo>-*.png`.
- [x] **Remake dos chefes pela folha v3 (Rei Cogumelo, Golem Ancestral, Lorde Demônio, Dragão Ancião v3)** — @Fuzy (master) / Claude — commit direto na main
  - **C (cliente), só visual:** o remake do dragão virou um kit reaproveitável em `client/src/render/remake/` (`kit.ts`: tubos, bolhas, espinhos, membranas, tornos, anéis, blocos e pedras facetadas + pesos de pele automáticos; `index.ts`: registro por tipo). Cada chefe tem seu arquivo (`reiCogumelo.ts`, `golemAncestral.ts`, `lordeDemonio.ts`, `dragaoAnciao.ts`) com a malha nova presa ao mesmo esqueleto e às mesmas animações do GLB. `gltfModels.ts` não aplica mais os enfeites antigos de `mobDetails.ts` em tipo refeito (os dos chefes saíram de lá).
  - Tamanho, piso e hitbox continuam vindo do GLB; servidor/gameplay sem mudança. Imagens antes/depois, no jogo e animações em `art/mobs-remake/<tipo>-*.png`.
- [x] **Remake do chefe Dragão Ancião** — @Fuzy (master) / Claude — commit direto na main
  - **C (cliente), só visual:** `client/src/render/dragonRemake.ts` (novo) esconde a malha do `dragon_evolved.glb` e põe uma malha nova feita em código, presa ao **mesmo esqueleto e às mesmas animações** (pesos de pele automáticos). Segue a prancha de chefes: corpo verde-azulado com barriga creme em placas, asas grandes laranja/vermelho, chifres com anéis, espinhos vermelhos nas costas, olhos brilhando e boca em brasa. 7614 → 8718 triângulos. `gltfModels.ts` chama o remake para `dragao_anciao`; os enfeites antigos desse tipo saíram de `mobDetails.ts`.
  - Tamanho, piso e hitbox continuam vindo do GLB; servidor/gameplay sem mudança. Imagens antes/depois/no jogo/animações em `art/mobs-remake/`.
- [x] **Visual das habilidades e ataques (Guerreiro e Mago)** — @Fuzy (master) / Claude — branch: feat/fx-habilidades
  - **C (cliente), só visual:** `client/src/render/fxPool.ts` (novo) tem os pools reaproveitáveis: partículas em `THREE.Points` (3000 com brilho somado + 1200 de fumaça/poeira, shader próprio, arrays fixos), cubinhos num `InstancedMesh` (700), rastro de arma (arco com shader, uma geometria só), decalques no chão (círculo de runas, queimado, rachadura, gelo, anel de onda) e clarões. Nada é criado por quadro: o que acaba volta para o pool. A quantidade cai com a qualidade (F8: alta 100%, média 70%, baixa 40%) e o brilho usa o bloom que já existia.
  - `render/effects.ts`: `burst`/`ring`/`flash`/`slash` passaram a usar os pools (antes criavam malha e material a cada chamada). Efeitos novos: **Guerreiro** `swing` (golpe **leve** = arco fino e rápido + poucas faíscas; **forte** = arco dourado maior e mais grosso + arco rente ao chão + muitas faíscas + poeira + rachadura + tremida), `whirlwind` (Redemoinho: arco de 360°, faíscas girando, poeira, onda e rachadura), `charge` (Investida: poeira e riscos de vento no caminho + estouro no fim) e `hit` (faisquinhas ao acertar um monstro). **Mago** `cast` (círculo de runas girando no chão + brilho na mão: roxo no orbe, laranja na bola de fogo, azul na nova), `projectileTrail` (rastro de brasas e fumaça na bola de fogo, fagulhas no orbe arcano, risco claro em adaga/flecha), `projectilePop` (estalo do orbe), `explosion` (clarão duplo, onda, brasas quicando, fumaça e chão queimado) e `nova` (onda de gelo, cristais no chão, estilhaços e neve). O raio ganhou faíscas, onda e chão queimado.
  - `game.ts`: liga os efeitos nos eventos `golpe`/`giro`/`investida`/`lancar`/`explosao`/`nova`, tremida de câmera nos golpes fortes, rastro dos projéteis por segundo (não depende do FPS). **Golpe forte** no visual = `anim: "e"` ou alcance ≥ 100 px; o resto é leve. Quando os ataques do mouse (feat/ataques-mouse) entrarem, é só mandar o golpe forte com `anim: "e"` (ou alcance maior) que o visual já acompanha.
  - Vitrine para dev: abra `npm run dev` com `?fxdemo` (bonecos de treino + efeitos em ciclo; `window.__fxPause = true` para pausar). Não liga no build.
  - Desempenho: com 75 efeitos grandes de uma vez (~4000 partículas, no limite dos pools) o `effects.update` levou 1,2 ms em média (pico 3 ms).
  - **A (rede):** `client/src/interp.ts` — correção: com uma amostra só (monstro parado desde que apareceu), `sample()` não preenchia a posição e o modelo era desenhado no lugar da entidade anterior. Nada mais muda. **B (gameplay):** nada muda (servidor e protocolo intactos).

- [x] **Gráfico dos mobs: barra de vida, dano, ataque, morte e contorno** — @Fuzy (master) / Claude — branch: feat/mobs-visual
  - **C (cliente), só visual — nada muda em A e B, nem em `server/`, `shared/` ou `net.ts`.** Fica por cima da arte do item 31 (`mobDetails.ts`), sem mexer nela.
  - `render/enemyFx.ts` (novo): `decorateEnemy(...)` envolve todo monstro (GLB e os feitos em código). **Barra de vida** em cima do monstro (aparece ao tomar dano e some depois de 5 s; verde → amarelo → vermelho, pedaço perdido "escorrendo"; elite em dourado; chefes continuam só com a barra do HUD). **Flash branco que apaga suave** + monstro amassa e balança ao levar dano; **aviso do golpe** (fica avermelhado e dá um bote para a frente); **surge pulando** do chão; **morte** tomba/encolhe quando o GLB não tem animação de morte; **sombra suave** (textura radial) no lugar do disco duro; **contorno de luz (rim)** com a cor da zona (zona 1 clara, 2 âmbar, 3 vermelha/roxa, chefes dourado) para a silhueta destacar na grama. O brilho próprio dos materiais (emissivo) é preservado.
  - `render/gltfModels.ts`: brilho por tipo (fantasma, caveira, esqueleto mago, diabrete, dragões, golens, cogumelos, chefes), fantasma/caveira meio transparentes, anel girando no chão dos chefes, passo da animação acompanha a velocidade e pulinho para quem não tem animação de andar.
  - `Model.setHealth?(hp)` (models.ts) e `game.ts` chama ao criar/atualizar monstro (100% = maior vida já vista; o protocolo não tem `maxHp`).
  - Desempenho: geometria/texturas/materiais de barra, sombra, brilho e anel compartilhados; barra só desenha quando o monstro está machucado; o contorno usa um único programa de shader.
  - **Vitrine** (`?vitrine` na URL, `render/vitrine.ts`): todos os mobs lado a lado, sem servidor, repetindo andar/dano/ataque/morte. Bom para conferir modelo novo.

- [x] **Item 38 — Redesenhar o lobby do Hordas Online** — @Fuzy / Codex
  - **C (cliente):** ilustração original do acampamento central, retratos renderizados dos cinco modelos KayKit do jogo e ícones vetoriais das habilidades. O lobby adaptável preserva a seleção de herói, o carregamento e o acesso à conta.
  - **Código:** `4a8768fa76543732739f3e4f792e41d65d13cb6b` na `main` do repositório canônico e da fork. Capturas do cliente compilado em [desktop](docs/evidencias/item-38/desktop.jpg), [celular](docs/evidencias/item-38/mobile.jpg) e [formulário no celular](docs/evidencias/item-38/mobile-entrada.jpg).
  - **Validação:** `npm run typecheck` e `npm run build` passaram. Chrome com o servidor local confirmou escolha por teclado e toque, carregamento, criação de conta, entrada na partida, persistência da seleção e retorno ao lobby após senha incorreta. Conferido em 1440×900, 480×720, 390×844 e 320×480. O axe não encontrou violações WCAG A/AA nas regras executadas no desktop.
  - **Deploy:** o [encaminhamento canônico](https://github.com/lucastatsumi/hordas/actions/runs/46227277194) e a [publicação no Raspberry Pi](https://github.com/lucastatsumi/hordas-online/actions/runs/46227290814) passaram para o SHA acima. Após reiniciar, o servidor entregou o mesmo identificador do build em `/version.json` (`f0c6431a-ec85-47de-a907-1fd33c9284a8`).

- [x] **Mais alcance no ataque básico do Ladino** — @Fuzy (master) / Codex
  - **B (gameplay):** `server/src/game/heroes.ts` aumenta o alcance das Adagas de 290 para 340 px no kit usado pelo Encapuzado e pela Ladina.

- [x] **Colisão física em pedras e objetos sólidos do cenário** — @Fuzy (master) / Codex
  - **A (servidor):** `server/src/game/players.ts` resolve caminhada e dash contra as bases dos sólidos no plano da arena, inclusive durante o pulo. Nascimento e renascimento escolhem espaço livre.
  - **C (cliente):** `client/src/interp.ts` usa a mesma colisão para predição e correções, e o cenário desenha os sólidos nas posições compartilhadas. Grama, flores, arbustos e pedrinhas permanecem decorativos.
  - **Compartilhado:** `shared/src/scenery.ts` e `shared/src/playerMovement.ts` definem as bases e a varredura. Cobertura com `npx tsx --test server/test/playerMovement.test.ts`.

- [x] **Aviso "Atualizar jogo" de verdade (sem Ctrl+F5)** — @Fuzy (master) / Claude — branch: fix/atualizar-jogo
  - **C (cliente):** `client/src/version.ts` — `/version.json?t=<agora>` com `cache: "no-store"` (nenhum cache do navegador/proxy segura a versão), checa a cada 20 s com a aba visível e também ao focar a janela, voltar para a aba, voltar a internet e `pageshow`. O botão abre `?v=<versão nova>` (endereço novo = HTML novo mesmo com cache no caminho) e o `?v=` some da barra ao carregar; `?nome=` e `?qualidade=` ficam.
  - **A (servidor):** `server/src/index.ts` — HTML e `/version.json` com `no-store, no-cache, must-revalidate`, `CDN-Cache-Control`/`Surrogate-Control: no-store`, `Pragma` e `Expires`; `assets/` (hash no nome) com cache de 1 ano `immutable`. Nada de jogo muda.
  - **Deploy:** `.github/workflows/deploy.yml` — o `rsync --delete` não apaga mais o `client/dist` antes do build (o servidor antigo não fica sem jogo durante o deploy) e um passo novo confere, depois do restart, que o servidor entrega o `version.json` do build novo e os cabeçalhos sem cache.
  - **B (gameplay):** nada muda.

- [x] **Lag / ping alto: snapshot em delta, predição e interpolação** — @Fuzy (master) / Claude — branch: feat/lag-rede (fecha 3 tarefas de A: reduzir snapshot, interpolação, predição)
  - **Medido antes:** snapshot de ~19 KB 20x/s para CADA jogador (~380 KB/s ≈ 3 Mbit/s por jogador; 4 jogadores ≈ 12 Mbit/s de upload do Raspberry). 75% eram os ~150 monstros do mapa inteiro, mandados todo tick mesmo parados/longe. `setInterval` do tick atrasava (~62 ms em vez de 50 no Windows). Movimento do próprio herói esperava ida e volta + tick + suavização.
  - **Depois (mesmo cenário):** ~1,2 KB por mensagem com 1 jogador, ~2–4 KB com 4–8 (≈25–90 KB/s por jogador antes da compressão; com deflate ~13–25 KB/s).
  - **Contrato:** `shared/src/wire.ts` (novo) — o evento `snapshot` agora leva um texto JSON `WireSnapshot` (delta por cliente: `u` = novo/mudou, `m` = só andou `[id,x,y]`, `r` = sumiu; `full` = recomeça; `st` = relógio do servidor). O jogo continua recebendo o `Snapshot` de sempre (decodificado em `net.ts`). `latency` devolve o relógio do servidor no ack.
  - **A (rede):** `server/src/sync.ts` (novo): delta por cliente; monstros/tiros/orbes longe atualizam a cada 3 ticks (>1100 px) ou 10 ticks (>2200 px); outros jogadores sem mochila/equipamento; avisos só os do jogador. `room.ts`: tick com agendador que compensa atraso, pula o snapshot de cliente com fila cheia (em vez de acumular atraso), mede tick/event loop/bytes e loga `[rede]` a cada 30 s; `index.ts`: `GET /stats` com esses números e `perMessageDeflate` (≥1 KB). `world.ts`: vida com 1 casa decimal. `net.ts`: conecta direto por WebSocket (cai para polling se bloquear), `onSnapshot` decodifica, mede atraso real do estado e ritmo dos snapshots.
  - **C (cliente):** `client/src/interp.ts` (novo): outros desenhados ~110 ms no passado entre snapshots; meu herói anda na hora (predição com a mesma conta de `players.ts`) e é corrigido aos poucos. `game.ts` usa isso no lugar da suavização antiga. `hud/ping.ts`: com `?rede` na URL mostra "estado com X ms de atraso · snapshot a cada Y ms (±Z)"; também no título e no console a cada 10 s.
  - **Workflow:** passo de diagnóstico no deploy (carga, temperatura, CPU do processo, túnel/proxy, `/stats`), não derruba o deploy.
  - `bench/tick.ts` (tempo do tick e tamanho, sem rede) e `bench/bots.ts` (N clientes de teste): `npx tsx bench/tick.ts 4`, `npx tsx bench/bots.ts http://localhost:3001 3 15`.
  - **B (gameplay):** nada muda.

- [x] **Medidor de ping (latência em ms no HUD)** — @Fuzy (master) / Claude — branch: feat/ping
  - **A (rede):** `client/src/net.ts` ganhou `trackLatency(socket)`: a cada 2 s manda o evento `latency` com ack (timeout 5 s) e mede o tempo de ida e volta; guarda a última medida e uma média suavizada. Para ao desconectar (zera para "—") e volta ao reconectar. `server/src/index.ts` responde o `latency` na hora (só chama o ack se for função). Nada de jogo, só diagnóstico.
  - **Contrato:** `shared/src/protocol.ts` — evento novo `latency: (clientTime, ack) => void` em `ClientToServer`. Nada mais muda (o nome não é `ping` porque ping/pong são do Engine.io).
  - **C (cliente):** `client/src/hud/ping.ts` + `ping.css` — "📶 42 ms" embaixo do minimapa (verde < 80, amarelo < 150, vermelho acima; "—" sem medida), atualiza 2x/s. No celular em pé vai para a esquerda, embaixo da barra de vida (some quando o painel de status abre). Ligado em `game.ts`.
  - **B (gameplay):** nada muda.

- [x] **Aviso de nova versão no navegador** — @Fuzy / Codex
  - **A (servidor)** disponibiliza `/version.json` somente para leitura, com `Cache-Control: no-store`.
  - **C (cliente)** detecta o build publicado e oferece **Atualizar jogo** para recarregar a aba e os assets.

- [x] **Coordenadores de agentes (Claude Code + Codex)** — @Fuzy (master) / Claude — branch: lucastatsumi/feat-coordenadores-agentes
  - **Claude Code:** `.claude/agents/coordenador.md` (rode `claude --agent coordenador`) + `.claude/agents/executor.md`. Lê o `TASKS.md`, monta um lote de até 3 tarefas sem arquivos em comum, reserva na main, roda um executor por tarefa em worktree isolado, **revisa** e, se aprovado, envia **direto como commit para a `main`** (para B, abre PR).
  - **Codex:** `AGENTS.md` (aponta para o CLAUDE.md), skill `.agents/skills/coordenador/SKILL.md` (digite `$coordenador`), papel `executor` em `.codex/config.toml` + `.codex/agents/executor.toml` (máx. 3 agentes). Cada executor usa um worktree em `.worktrees/` (no `.gitignore`). Precisa de `codex --trust` no projeto.
  - **CLAUDE.md:** passo 5 ganhou a exceção do coordenador (revisão + commit automático na main). Nada muda no código de A, B e C.
- [x] **Mapa no jogo: minimapa + mapa grande (M)** — @Fuzy / Claude — branch: feat/minimapa
  - **C (cliente):** módulo novo `client/src/hud/` (`minimapa.ts`, `minimapa.css`, `mapFeatures.ts`). Minimapa no canto de cima à direita (norte para cima, seta = para onde anda, leque = câmera), zoom com rodinha/+/-; mapa grande com legenda na tecla M (fecha com M/Esc/✕/toque fora); no celular fica menor e abre com toque. Canvas 2D a ~12 quadros/s.
  - `render/stage.ts`: `addMapFeature(...)` registrando lagos, ruínas e bosques, e as trilhas vindas de `terrainTrails()` (mapa/terreno.ts) para o mapa. **Quem mexer no cenário: mantenha essas chamadas** (senão somem do mapa).
  - `game.ts`: cria o `Minimap`, chama `minimap.update(...)` no quadro e a rodinha em cima do mapa não dá zoom na câmera. `NÍVEL` e a lista de jogadores foram para a esquerda do minimapa (embaixo dele no celular em pé).
  - **Faltou no snapshot** (nada mudou no servidor): acampamentos de monstros (o mapa deduz pelos grupos de monstros parados longe dos jogadores) e covis/nomes dos chefes (copiados das regras do servidor: 380 px dos cantos). Se um dia vier `camps` no snapshot, dá para trocar a dedução.
- [x] **Gráfico do mapa: terreno + luz + vegetação + água** — @Fuzy / Claude — branch: feat/mapa-integrado (junta e substitui os PRs #1–#4: feat/mapa-vegetacao, feat/mapa-agua, feat/mapa-luz, feat/mapa-terreno)
  - **C (cliente), só visual — nada muda em A e B, nem em `server/` ou `shared/`.** Módulos em `client/src/mapa/`:
    - `terreno.ts`: chão pintado (grama em manchas, trilhas do acampamento até a vila e os covis, pedra nas zonas longe, chão queimado nos covis, cascalho na borda, morros fora da arena). Exporta `terrainHeight(x, z)` (dentro da arena ≈ plano).
    - `luz.ts` + `posProcesso.ts`: céu em gradiente com sol, neblina da cor do horizonte, sombra estável; bloom + vinheta + ACES. `marcarBrilho` (models/effects) e `brilhoBloom` (chamas, brasas e cristais de `ambiente.ts`) fazem o que brilha pegar o bloom.
    - `vegetacao.ts` + `vento.ts`: grama/flores instanciadas com vento, árvores e arbustos variados, detalhes em ruínas/acampamento/covis — tudo apoiado em `terrainHeight` (os detalhes dos covis que caem fora da arena sobem nos morros).
    - `agua.ts` + `ambiente.ts`: lagos em shader, chama/brasas/brilho no chão das fogueiras, cristais nos covis, vaga-lumes/poeira/folhas.
    - `qualidade.ts` (um só): `baixa`/`media`/`alta` por `?qualidade=` (ou `?q=`), **F8** alterna, salvo no `localStorage`. Bloom/sombra/retina, quantidade de grama e flores, vento, partículas e detalhe da água mudam na hora; a resolução do terreno vale a partir do próximo carregamento.
  - `render/stage.ts`/`scenery.ts`: sem duplicatas — uma luz por fogueira (só `ambiente.ts` faz ela tremer; saíram as chamas de cone e o tremido antigo), a grama/flores/pedrinhas antigas e os cogumelos feitos em código saíram (ficam só no cenário sem `.glb`). `game.ts` desenha pelo `posProcesso`.
- [x] **Espada em chamas do Cavaleiro** — @Herculano (master) / Claude — branch: feat/espada-de-fogo
  - **C (cliente):** `client/src/render/gltfModels.ts` — `flamingSword()`: a lâmina `1H_Sword` ganha material próprio avermelhado e brilhante, um brilho em volta e labaredas (sprites) que nascem na lâmina e sobem. Só visual; nada muda em A e B.
- [x] **Deploy no Render** — @Herculano (master) / Claude — branch: feat/deploy-render
  - **A (rede):** `server/src/index.ts` agora também entrega o cliente compilado (`client/dist`) com tipos e cache; `client/src/net.ts` em produção conecta no mesmo endereço da página (dev continua na porta 3001). `tsx` virou dependência normal do servidor.
  - **Raiz:** `npm run build` (compila o cliente) e `npm start` (sobe o servidor); `render.yaml` com o serviço `hordas-online` (plano grátis, Node 22, deploy automático a cada push na `main`).
  - Nada muda em B e C.
- [x] **Virada para RPG de ação cooperativo — fase 1** (branch `feat/rpg-acao`, em cima de `feat/herois-kits`, decidido e feito pelo Herculano/master com Claude). ⚠️ **Muda o conceito do jogo**: não existem mais hordas infinitas nem "fim de rodada". O `CLAUDE.md` foi atualizado. O que mudou na área de cada um:
  - **Contrato (`shared/src/protocol.ts`)**: `HeroId` agora tem só os **5 heróis KayKit** (Cavaleiro, Maga, Ladina, Bárbaro, Encapuzado), e os Quaternius saíram porque destoavam no visual. `ChestState` e `Snapshot.chests` são novos. `InputState.interact` (F) é novo. `PlayerState.respawnIn` é novo. `FxEvent` ganhou `linha` (aviso de investida) e `bau`, mais os campos `enemyId` e `length`.
  - **A — Herculano** (`room.ts`, `game/world.ts`, `game/players.ts`, `game/types.ts`):
    - o mundo nasce com acampamentos, covis e baús (`createWorld` chama `createCamps` + `createChests`);
    - **quem cai renasce no acampamento do centro em 6 s**, sem perder nada (`respawnT`). O "fim de rodada" (`checkRoundOver`) saiu;
    - o F é guardado como toque (`interactPress`);
    - a barra de chefe só aparece com o chefe lutando;
    - tipos novos `Camp` e `Chest`, e o `Enemy` ganhou os campos de IA (`state`, `homeX/Y`, `campId`...).
  - **B — Leo** (`game/enemies.ts` reescrito, `game/chests.ts` (novo), `progression.ts`):
    - **mapa por zonas**: centro seguro (520 px), zona 1 até 900 px, zona 2 até 1300 px, zona 3 nas pontas. **44 acampamentos** (14/14/12) de 1–5 monstros da zona, às vezes com um líder elite;
    - **IA**: parado/passeando → percebe a 290 px → persegue → **prepara o golpe com aviso no chão** (círculo = golpe/pancada, faixa = investida) → golpeia → fica vulnerável um instante → volta para casa se curando se você fugir para longe (650 px);
    - **não existe mais dano por encostar**: só os golpes avisados e os tiros machucam;
    - cada monstro tem um ataque em `ENEMY_TYPES` (`melee`, `charge`, `slam`, `shoot`);
    - acampamento limpo renasce em 90 s se ninguém estiver perto;
    - **4 covis de chefe** nos cantos (Rei Cogumelo, Golem Ancestral, Dragão Ancião, Lorde Demônio), que renascem 5 min depois de derrotados;
    - **20 baús** (7/7/6): madeira na zona 1 (1 item), reforçado na zona 2 (2 itens, incomum+), dourado na zona 3 (3 itens, raro+), mais gemas e às vezes poção. Fecham de novo com loot novo em 150 s;
    - `dropItem` agora é exportado;
    - **os números são primeiro chute: precisam de balanceamento jogando.**
  - **C — Fuzy** (`game.ts`, `input.ts`, `render/effects.ts`, `render/models.ts`, `render/gltfModels.ts`, `render/scenery.ts`, `render/stage.ts`, `ui/hud.ts`/`.css`, `client/public/models/props/` (novo)):
    - **baú 3D da KayKit com tampa que abre** (`createChestModel`), com brilho pela raridade;
    - **"F · abrir baú"** aparece quando o jogador está perto;
    - aviso de investida no chão (`effects.lineWarning`) e efeito de baú abrindo (`effects.chestOpen`);
    - **monstros tocam a animação de ataque** quando avisam o golpe (`enemyAttack`);
    - os **covis** têm um círculo de tochas e pedras com luz em cada canto;
    - o texto de morte agora diz "voltando ao acampamento em X s";
    - removidos os 5 heróis Quaternius (modelos e créditos).
  - **Próximas fases sugeridas**: barra de vida em cima dos monstros; mais variedade de ataques (área no chão, projéteis em leque); missões simples ("limpe 3 acampamentos de esqueletos"); NPCs no acampamento (mercador); escolha de upgrades ao subir de nível; salvar o progresso (exige contas e banco de dados).

- [x] **Kit próprio por herói + Q/E com mira + animação de ataque + itens 3D** (branch `feat/herois-kits`, em cima de `feat/modelos-medievais`, feito pelo Herculano/master com Claude). Sistema **híbrido**: o ataque básico é automático e cada classe tem 2 habilidades que o jogador aciona e mira. O que mudou na área de cada um:
  - **Contrato (`shared/src/protocol.ts`)**: `HeroClass` (guerreiro/mago/ladino). Cada herói em `HEROES` tem `cls`; há `heroClass()`, `CLASS_INFO` e `HERO_KITS` (nome, ícone e descrição de básico/Q/E). `InputState` ganhou `q`, `e` e `aim` (direção da mira em radianos, opcionais). `PlayerState` ganhou `abilityQ`/`abilityE` (0..1). `ItemState` ganhou `model` (modelo 3D) e `cls` (classe ideal). `DropState.model` é novo. `FxEvent` ganhou os tipos `golpe`/`giro`/`investida`/`rolamento`/`lancar` e os campos `owner`/`angle`/`anim`. `ProjectileState.kind` ganhou `adaga`.
  - **A — Herculano** (`room.ts`, `game/players.ts`, `game/world.ts`, `game/types.ts`): a `Room` valida `q`/`e`/`aim` e **guarda o toque** de Q/E (`qPress`/`ePress`), para um toque rápido entre dois ticks não se perder. `startDash(p, dirX, dirY, tempo, invuln)` é novo e é usado pelo Shift, pela Investida e pelo Rolamento (o dash agora tem direção própria, `dashDirX/Y`). Os heróis **não começam mais com o Míssil Arcano**: o ataque vem do kit. O snapshot manda a recarga de Q/E e o modelo dos drops.
  - **B — Leo** (`game/heroes.ts` (novo), `spells.ts`, `items.ts`, `enemies.ts`): **3 kits** em `heroes.ts`. Para balancear, mexa só nas tabelas no topo do arquivo:
    - **Guerreiro**: Golpe em arco curto (80 px) que empurra; Q Investida (avança ferindo quem estiver no caminho); E Redemoinho (dano em volta e empurrão forte).
    - **Mago**: Orbe Arcano automático; Q Bola de Fogo mirada, que explode também no fim do alcance; E Nova Glacial.
    - **Ladino**: Adagas automáticas (alcance médio); Q Rolamento (invulnerável e solta fumaça que deixa os monstros lentos); E Leque de 12 lâminas.
    - Os outros 7 heróis usam o kit da sua classe.
    - **Itens**: 29 bases, com armas por classe (espadas, machados, martelo e lança para o guerreiro; cajado, varinha e foice para o mago; adaga, besta e arco para o ladino), escudos, grimório, aljava, coroa, 3 armaduras, luva e colar com modelo 3D. **Item da classe do herói vale +25% nos bônus.**
    - **Ritmo mais calmo**: o spawn começa em 1 monstro a cada 1,3 s e chega ao máximo perto de 10 min (antes, em 2 min); a vida dos monstros cresce mais devagar (`/150` em vez de `/90`).
    - `enemiesInRange`/`nearestEnemies` agora são exportados.
  - **C — Fuzy** (`game.ts`, `input.ts`, `render/gltfModels.ts`, `render/models.ts`, `render/effects.ts`, `render/assets.ts`, `render/icons.ts` (novo), `render/scenery.ts`, `render/stage.ts`, `ui/hud.ts`/`.css`, `ui/heroSelect.ts`/`.css`, `client/public/models/items/` (novo)):
    - **Mira**: o mouse no chão (câmera de cima) ou para onde a câmera olha (câmera atrás).
    - **Q/E**: teclas ou **clique esquerdo/direito**, com botões na tela que mostram ícone e recarga. Segurar usa de novo assim que recarregar.
    - **Animação de ataque**: na `ATTACK_CLIPS` em `gltfModels.ts`. O golpe toca **só da cintura para cima enquanto o herói corre** (as pernas continuam correndo), e o herói vira para o lado do golpe.
    - **Efeitos**: corte em arco (`effects.slash`) e fumaça (`effects.smoke`).
    - **Adaga voando** com o modelo 3D.
    - **Itens 3D girando no chão** no lugar do baú, quando têm `model`.
    - **Ícones dos itens no inventário**, renderizados do modelo 3D em `icons.ts`, mais o aviso "Ideal para..." / "⭐ +25%".
    - A tela inicial mostra a classe e o kit de cada herói.
    - **Cenário**: os arbustos antigos viraram `.glb` (arbusto, arbusto com flores, samambaia) e os cristais viraram montinhos de pedra com flores e cogumelos.
  - **Modelos dos itens**: armas da KayKit e itens RPG da Quaternius, todos CC0 (créditos em `client/public/models/CREDITOS.md`). Os KayKit dos heróis foram reprocessados para manter as animações Throw e 1H_Melee_Attack_Stab/Slice.
  - **Câmera (C — `game.ts`)**: **segurar a rodinha do mouse e arrastar gira a câmera nas duas câmeras** (a de cima também gira em volta do herói agora). Na câmera atrás, o mouse preso continua girando. O `yaw` vai sempre no input.
  - **Próximos passos sugeridos**: arma equipada aparecendo na mão do herói; escolha de 3 upgrades ao subir de nível com melhorias do kit (passo 2); balancear os números dos kits jogando; mais habilidades por classe.

- [x] **Modelos medievais .glb (CC0) + tela de escolha de herói + 21 monstros e 4 chefes** (branch `feat/modelos-medievais`, em cima de `feat/camera-3p`, feito pelo Herculano/master com Claude). Modelos da **KayKit** e da **Quaternius**, todos CC0 (lista e fontes em `client/public/models/CREDITOS.md`). Foram otimizados de 116 MB para 31 MB (animações cortadas, texturas WebP 512px, meshopt). O que mudou na área de cada um:
  - **Contrato (`shared/src/protocol.ts`)**: novos `HeroId`, `HEROES` (10 heróis: Cavaleiro, Bárbaro, Maga, Ladina, Encapuzado, Aventureiro, Aventureira, Andarilha, Rei, Camponês), `DEFAULT_HERO` e `isHeroId`. `PlayerState.hero` é novo. `join(name, hero?)` ganhou o herói (opcional). Por enquanto o herói é **só visual**: todos têm os mesmos atributos.
  - **A — Herculano** (`server/src/index.ts`, `room.ts`, `game/players.ts`, `game/world.ts`, `game/types.ts`): `join` valida o herói e o `Player` guarda `hero`. Ele é mantido quando a rodada reinicia e vai no snapshot.
  - **B — Leo** (`server/src/game/enemies.ts`, `progression.ts`): **novo elenco de 21 monstros** (slime, gosma, cogumelinho, rato, vespa, goblin, aranha, cogumelo, cobra, esqueleto, slime_grande, fantasma, esqueleto_guerreiro, esqueleto_ladino, esqueleto_mago, caveira, diabrete, orc, golem, yeti, dragaozinho). `morcego` e `lobo` saíram. A `SPAWN_TABLE` diz quando cada um começa e para de aparecer, então a partida muda com o tempo. Atiradores agora são definidos por `shooter` no `ENEMY_TYPES` (cogumelo, esqueleto_mago, dragaozinho). **4 chefes** em rodízio: Rei Cogumelo (invoca cogumelinhos), Golem Ancestral, Dragão Ancião (anel de pedras) e Lorde Demônio (invoca diabretes). `rei_slime` saiu. O slime_grande agora se divide em 2 gosmas. **Os números dos monstros novos são um primeiro chute: precisam de balanceamento.**
  - **C — Fuzy** (`client/src/main.ts`, `game.ts`, `render/assets.ts` (novo), `render/gltfModels.ts` (novo), `render/scenery.ts` (novo), `render/models.ts`, `render/stage.ts`, `ui/heroSelect.ts` + `.css` (novos), `client/public/models/`): **tela inicial** com escolha de herói e barra de carregamento (o herói fica salvo; `?heroi=maga` na URL também funciona). Os heróis e monstros usam `.glb` com animação de parado/andar/correr/morrer. Os monstros **tocam a animação de morte** antes de sumir. O tamanho de cada monstro vem do `radius` do servidor. Para trocar o modelo de um monstro ou herói, mude só as tabelas `ENEMY_MODELS` / `HERO_MODELS` em `gltfModels.ts`. Se um `.glb` não carregar, aparece o modelo antigo feito em código. **Cenário**: árvores da arena e pedras da borda viraram `.glb` (com `InstancedMesh`, leve), há um **acampamento no centro** (fogueira com luz, poço, barracas, carroça, bonecos de treino, estandartes, barris) e uma **vila medieval fora do mapa** ao norte. A floresta da borda continua com os cones antigos, por desempenho.
  - **Próximos passos sugeridos**: trocar os arbustos, cristais e ruínas antigos por `.glb`; atributos diferentes por herói (B); balancear os 21 monstros (B); otimizar mais os KayKit (~2 MB cada); medir o FPS com 300 monstros na tela.

- [x] **Protótipo de câmera em 3ª pessoa** (branch `feat/camera-3p`, em cima de `feat/inventario`, feito pelo Herculano/master com Claude). A tecla **V** alterna entre a câmera de cima (padrão) e a câmera atrás do personagem. A escolha fica salva no navegador. Na câmera atrás, o **mouse gira a câmera** (o mouse fica preso no jogo; Esc solta e clicar na tela prende de novo). O **scroll dá zoom progressivo** nos dois modos (constantes `BACK_ZOOM_*`, `TOP_ZOOM_*`, `ZOOM_SPEED`). O **WASD passa a andar em relação à câmera**. O que mudou na área de cada um:
  - **Contrato (`shared/src/protocol.ts`)**: `InputState` ganhou `yaw?: number`, o ângulo da câmera em radianos. É opcional, e 0 = movimento de sempre.
  - **A — Herculano** (`server/src/room.ts`, `server/src/game/players.ts`): a `Room` valida o `yaw` (número finito, senão 0) e o movimento WASD é girado pelo `yaw` antes de andar. O dash usa a mesma direção.
  - **C — Fuzy** (`client/src/game.ts`, `client/src/input.ts`, `client/src/ui/hud.ts`): modos de câmera `topo`/`costas` (constantes `BACK_DISTANCE`, `PITCH_MIN/MAX`, `MOUSE_SENS` no topo do `game.ts` para ajustar), o `yaw` vai junto no input (arredondado para não mandar mensagem a cada pixel), as sombras centralizam à frente na 3ª pessoa, `Keyboard.isDown(code)` é novo, abrir o inventário solta o mouse e a dica na tela mostra "V câmera".
  - **Problemas conhecidos do protótipo**: monstros perto da câmera podem tampar a visão (falta deixá-los transparentes ou afastar a câmera ao bater em algo), e no celular ainda não há como girar a câmera.

- [x] **Inventário com slots de equipamento** (branch `feat/inventario`, feito pelo Herculano/master com Claude). O que mudou na área de cada um:
  - **Contrato (`shared/src/protocol.ts`)**: novos `ItemSlot`, `EquipSlot`, `EQUIP_SLOTS`, `SLOT_INFO` e `BAG_SIZE` (12). `ItemState` ganhou `id` e `slot`. `PlayerState.items` foi **trocado** por `equipment` (o que está equipado) + `bag` (mochila). Novas mensagens do cliente: `equip(itemId, slot?)`, `unequip(slot)`, `discard(itemId)`.
  - **A — Herculano** (`server/src/index.ts`, `server/src/room.ts`, `server/src/game/players.ts`, `server/src/game/world.ts`, `server/src/game/types.ts`): o socket recebe `equip`/`unequip`/`discard` e a `Room` valida (id numérico, slot existente) antes de chamar o gameplay. O `Player` trocou `items` por `equipment` + `bag`. O snapshot manda os dois.
  - **B — Leo** (`server/src/game/items.ts`, `server/src/game/progression.ts`): **cada base de item agora tem um `slot`**. Para criar item novo, adicione uma linha em `ITEM_BASES` com o slot. Bases novas: Cajado de Carvalho, Varinha Rúnica, Grimório Veloz, Elmo de Ferro, Manto de Couro, Túnica de Musgo. Renomeados: Olho Afiado → Capuz do Olho Afiado, Ímã Antigo → Anel Ímã. `rollItem(world, minRarity)` agora recebe o `world` (para o id). `applyItem` foi substituído por `pickupItem` / `equipItem` / `unequipItem` / `discardItem`. **Só os itens equipados somam nos atributos**: ao pegar, o item equipa sozinho se o lugar estiver vazio, senão vai para a mochila; com a mochila cheia, ele se perde (com aviso). A vida extra do item cura só quando ele é pego, para ninguém se curar trocando item várias vezes.
  - **C — Fuzy** (`client/src/ui/hud.ts`, `client/src/ui/hud.css`, `client/src/game.ts`): novo **menu de inventário** (tecla **I** ou botão 🎒, fecha com Esc/✕). É um painel lateral à direita, sem pausar o jogo. Ele mostra os 9 slots (arma principal, secundária, cabeça, peito, luvas, botas, amuleto, anel 1 e 2) e a mochila em grade 6×2. Clicar mostra os detalhes, com **comparação ▲/▼** contra o item equipado, e os botões Equipar/Trocar/Desequipar/Descartar. Duplo clique equipa/desequipa. O painel de Status (C) agora mostra "EQUIPADOS (x/9)". O `Hud` recebe um 3º parâmetro `onInventory`, que o `Game` usa para mandar as mensagens pelo socket.
  - **Próximos passos sugeridos**: resistências elementais e afixos (B), sorte afetando a raridade (B), ícones/arte dos itens no lugar dos emojis (C).

- [x] Super magia Chuva de Meteoros (R) com barra de carga, dash (Shift), chefões (Rei Slime, Golem Ancestral) com pancada no chão, monstros novos (lobo, cogumelo, slime grande, golem) e elites, cenário (ruínas, lagos, fogueiras, cristais, árvores, trilhas)

- [x] 5 magias (Míssil Arcano, Bola de Fogo, Raio, Orbes, Nova de Gelo) aprendidas ao subir de nível
- [x] Itens com raridade (comum → lendário) que caem dos monstros + poção de vida
- [x] Atributos do personagem (vida, poder, recarga, velocidade, armadura, crítico, regeneração, coleta) + painel (tecla C)
- [x] Pulo (Espaço / botão na tela) — no ar não toma dano de contato
- [x] Cliente em 3D (Three.js): mago low-poly, slimes, morcegos, floresta, sombras, números de dano, partículas, HUD novo
- [x] Esqueleto: servidor autoritativo, movimento, inimigos perseguindo, tiro automático, gemas de XP, níveis, HUD básico
