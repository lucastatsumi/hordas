# Quadro de tarefas

Regra: antes de começar, mova a tarefa para **Fazendo** com seu nome e branch, faça commit e push. Uma tarefa só tem UM dono por vez.
Tarefas marcadas com 🤝 mexem num contrato (`shared/src/protocol.ts` ou `server/src/game/types.ts`): combine antes.

## Fazendo

- [ ] **Virada para RPG de ação coop** (fase 1): acampamentos de monstros com IA e ataques avisados, baús, covis de chefe, renascer no acampamento, só heróis KayKit 🤝 — @Herculano (master) / Claude — branch: feat/rpg-acao (em cima de feat/herois-kits) — mexe em A, B e C
- [ ] Kit próprio por herói (Cavaleiro corpo a corpo, Maga, Ladina) com ataque automático + habilidades Q/E miradas, animação de ataque, itens 3D (armas KayKit) caindo no mapa e com imagem no inventário, troca de arbustos/cristais 🤝 — @Herculano (master) / Claude — branch: feat/herois-kits (em cima de feat/modelos-medievais) — mexe em A, B e C
- [ ] Modelos medievais .glb (CC0): 10 heróis com tela de escolha, 21 monstros + 4 chefes com animação, cenário 🤝 — @Herculano (master) / Claude — branch: feat/modelos-medievais (em cima de feat/camera-3p) — mexe em A, B e C
- [ ] Protótipo de câmera em 3ª pessoa (tecla V alterna com a câmera de cima; andar em relação à câmera) 🤝 — @Herculano (master) / Claude — branch: feat/camera-3p (em cima de feat/inventario) — mexe em A e C
- [ ] Inventário com slots de equipamento (arma principal, secundária, cabeça, peito, luvas, botas, amuleto, 2 anéis) + mochila + menu (tecla I) 🤝 — @Herculano (master) / Claude — branch: feat/inventario — mexe em A, B e C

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

- [x] Super magia Chuva de Meteoros (R) com barra de carga, dash (Shift), chefões (Rei Slime, Golem Ancestral) com pancada no chão, monstros novos (lobo, cogumelo, slime grande, golem) e elites, cenário (ruínas, lagos, fogueiras, cristais, árvores, trilhas)

- [x] 5 magias (Míssil Arcano, Bola de Fogo, Raio, Orbes, Nova de Gelo) aprendidas ao subir de nível
- [x] Itens com raridade (comum → lendário) que caem dos monstros + poção de vida
- [x] Atributos do personagem (vida, poder, recarga, velocidade, armadura, crítico, regeneração, coleta) + painel (tecla C)
- [x] Pulo (Espaço / botão na tela) — no ar não toma dano de contato
- [x] Cliente em 3D (Three.js): mago low-poly, slimes, morcegos, floresta, sombras, números de dano, partículas, HUD novo
- [x] Esqueleto: servidor autoritativo, movimento, inimigos perseguindo, tiro automático, gemas de XP, níveis, HUD básico
