# Quadro de tarefas

Regra: antes de começar, mova a tarefa para **Fazendo** com seu nome e branch, faça commit e push. Uma tarefa só tem UM dono por vez.
Tarefas marcadas com 🤝 mexem num contrato (`shared/src/protocol.ts` ou `server/src/game/types.ts`): combine antes.

## Fazendo

- [ ] Mapa no jogo: minimapa no HUD + mapa grande (M) — @Fuzy / Claude — branch: feat/minimapa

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

- [x] **Terreno do mapa** — @Fuzy / Claude (swarm do gráfico do mapa) — branch: feat/mapa-terreno
  - **C (cliente):** novo `client/src/mapa/terreno.ts` (chão com grama em manchas + granulado, trilhas de terra do acampamento até a vila e os covis, praça de terra na fogueira, pedra aflorando nas zonas longe, chão queimado nos covis, cascalho sob as pedras da borda, chão de floresta e morros do lado de fora). `terrainHeight(x, z)` exportado para quem põe coisas fora da arena. `client/src/mapa/qualidade.ts` (`QUALIDADE`: `?q=baixa|media|alta`). Em `render/stage.ts`: o plano verde e as manchas de terra antigas saíram, e as árvores da floresta acompanham a altura do terreno.
  - Só visual: dentro da arena o chão continua praticamente plano (no máximo ~5 cm). Nada muda em A e B.
- [x] **Mapa: iluminação, céu e pós-processamento** — @Fuzy / Claude — branch: feat/mapa-luz
  - Novo `client/src/mapa/`: `luz.ts` (céu em gradiente com sol, neblina da cor do horizonte, hemisférica + sol com sombra estável), `posProcesso.ts` (bloom suave + vinheta + ACES) e `qualidade.ts` (`?qualidade=baixa` ou **F8**; "baixa" desliga bloom/vinheta, sombra 1024, sem retina).
  - `stage.ts` e `game.ts` só chamam os módulos; `models.ts`/`effects.ts` marcam com `marcarBrilho` os materiais que brilham no bloom (gema, tiros, fogo, magias, olhos).
- [x] **Espada em chamas do Cavaleiro** — @Herculano (master) / Claude — branch: feat/espada-de-fogo
  - **C (cliente):** `client/src/render/gltfModels.ts` — `flamingSword()`: a lâmina `1H_Sword` ganha material próprio avermelhado e brilhante, um brilho em volta e labaredas (sprites) que nascem na lâmina e sobem. Só visual; nada muda em A e B.
- [x] **Mapa: vegetação e objetos do cenário** — @Fuzy / Claude — branch: feat/mapa-vegetacao. Só cliente (`client/src/mapa/vegetacao.ts`, `vento.ts`, `qualidade.ts`): tufos de grama e flores instanciados com vento no vertex shader, pedrinhas, árvores/arbustos com variação de tipo, tamanho, cor e inclinação, detalhes em ruínas, acampamento e covis. Nada muda em A e B.
- [x] **Mapa: água e efeitos ambientais** — @Fuzy / Claude — branch: feat/mapa-agua
  - Só cliente (C). Módulos novos em `client/src/mapa/`: `agua.ts` (shader dos lagos: cor por profundidade, espuma na borda, ondulação, reflexo do céu), `ambiente.ts` (chama animada + brasas + brilho no chão das fogueiras, luz tremulando, cristais brilhando nos covis, vaga-lumes/poeira/folhas caindo em volta da câmera) e `qualidade.ts` (`QUALIDADE` = baixa/media/alta, por `?qualidade=` ou `localStorage`).
  - `stage.ts`/`scenery.ts`: só marcas `userData` (agua/fogueira/cristal) e a chamada de `criarAmbiente`. Servidor e contrato não mudam.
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
