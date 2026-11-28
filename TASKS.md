# Quadro de tarefas

Regra: antes de começar, mova a tarefa para **Fazendo** com seu nome e branch, faça commit e push. Uma tarefa só tem UM dono por vez.
Tarefas marcadas com 🤝 mexem num contrato (`shared/src/protocol.ts` ou `server/src/game/types.ts`): combine antes.

## Fazendo

_(vazio)_

## A fazer

### A (Herculano) — rede, servidor, jogador
- [ ] Salas com código: criar/entrar numa sala (ex.: `ABCD`) em vez de uma sala só 🤝
- [ ] Interpolação de verdade no cliente (buffer de snapshots, ~100 ms de atraso) em `client/src/net.ts`
- [ ] Predição do movimento do próprio jogador (sem atraso ao andar)
- [ ] Reduzir tamanho do snapshot (mandar só o que mudou / só o que está perto)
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
- [ ] Sons e música
- [ ] Tela de fim de rodada com tempo sobrevivido e inimigos mortos
- [ ] Setas apontando para aliados fora da tela

## Pedidos entre áreas

_(ex.: "@B: preciso que o snapshot tenha `kills` por jogador — @C")_

## Feito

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
