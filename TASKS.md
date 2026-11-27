# Quadro de tarefas

Regra: antes de começar, mova a tarefa para **Fazendo** com seu nome e branch, faça commit e push. Uma tarefa só tem UM dono por vez.
Tarefas marcadas com 🤝 mexem num contrato (`shared/src/protocol.ts` ou `server/src/game/types.ts`): combine antes.

## Fazendo

_(vazio)_

## A fazer

### Amigo A — rede, servidor, jogador
- [ ] Salas com código: criar/entrar numa sala (ex.: `ABCD`) em vez de uma sala só 🤝
- [ ] Interpolação de verdade no cliente (buffer de snapshots, ~100 ms de atraso) em `client/src/net.ts`
- [ ] Predição do movimento do próprio jogador (sem atraso ao andar)
- [ ] Reduzir tamanho do snapshot (mandar só o que mudou / só o que está perto)
- [ ] Reconexão: se cair, voltar pro mesmo personagem
- [ ] Deploy online: servidor (Render/Fly.io/Railway) + cliente (Vercel/Netlify) com `VITE_SERVER_URL`
- [ ] Dash do jogador (tecla espaço, com recarga) 🤝

### Amigo B — gameplay
- [ ] Escolha de upgrade ao subir de nível (servidor sorteia 3 opções, jogador escolhe) 🤝 (combinar com C para a tela)
- [ ] Arma nova: orbes girando em volta do jogador
- [ ] Arma nova: aura de dano em área
- [ ] 3 inimigos novos com comportamentos diferentes (rápido, tanque, que atira)
- [ ] Chefe a cada 5 minutos
- [ ] Personagens jogáveis com stats/arma inicial diferentes 🤝
- [ ] Balanceamento das ondas (curva de dificuldade por tempo e nº de jogadores)

### Amigo C — cliente e visual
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

- [x] Cliente em 3D (Three.js): mago low-poly, slimes, morcegos, floresta, sombras, números de dano, partículas, HUD novo
- [x] Esqueleto: servidor autoritativo, movimento, inimigos perseguindo, tiro automático, gemas de XP, níveis, HUD básico
