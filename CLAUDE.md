# Hordas Online — regras para TODOS os Claudes

Jogo **original**: **RPG de ação cooperativo** em 3D, **multiplayer online** no navegador. O mapa tem um acampamento seguro no centro, acampamentos de monstros em zonas (mais perigosas quanto mais longe), baús, covis de chefe, heróis com kit próprio (ataque básico automático + habilidades Q/E miradas), loot e inventário.
(Mudou em 2026-11-28: antes era um survivors-like de hordas infinitas. Visual: só modelos **KayKit** (estilo chibi) para heróis.)
Não copie nomes, personagens, arte, sons ou fases de jogos existentes.

São 3 pessoas — **A = Herculano**, **B = Leo**, **C = Fuzy** — cada uma com até 3 Claudes rodando em paralelo. Estas regras existem para ninguém fazer a mesma coisa duas vezes.

## Antes de escrever qualquer código (OBRIGATÓRIO)

Use `lucastatsumi/hordas` como `origin` para reservas, branches, pushes e PRs.

1. Leia `TASKS.md`.
2. Pegue **uma** tarefa da seção "A fazer" que seja da área do seu dono (pergunte ao humano quem ele é: A, B ou C, se não souber).
3. Mova a tarefa para "Fazendo" com `@Dono / ClaudeN — branch: feat/nome-curto`, faça commit **só dessa mudança** e `git push` na `main` antes de começar. Assim os outros 8 Claudes veem que ela está ocupada.
   - Se o push der conflito no TASKS.md, faça `git pull`, veja se alguém pegou a mesma tarefa e, se pegou, escolha outra.
4. Crie a branch `feat/nome-curto` e trabalhe nela (de preferência num `git worktree` próprio).
5. Ao terminar: `npm run typecheck`, teste com `npm run dev`, abra Pull Request, e mova a tarefa para "Feito" no PR.
   - **Exceção — coordenador de agentes** (`claude --agent coordenador` no Claude Code, `$coordenador` no Codex): quando o humano é A ou C, cada tarefa dos executores é **revisada pelo coordenador** e, se aprovada e com typecheck passando, vai **direto como commit para a `main`** (rebase + push, nunca `--force`), sem PR. Para B continua com PR.

## Quem é dono de quê

| Dono | Área | Arquivos/pastas |
|---|---|---|
| **A — Herculano** | Rede, servidor, salas, jogador (movimento) | `server/src/index.ts`, `server/src/room.ts`, `server/src/game/world.ts`, `server/src/game/players.ts`, `client/src/net.ts` |
| **B — Leo** | Gameplay: inimigos, ondas, armas, XP, upgrades, balanceamento | `server/src/game/enemies.ts`, `server/src/game/weapons.ts`, `server/src/game/progression.ts` (e novos arquivos em `server/src/game/` sobre gameplay) |
| **C — Fuzy** | Cliente 3D: modelos, cenário, efeitos, câmera, HUD, menus, som | `client/src/main.ts`, `client/src/game.ts`, `client/src/input.ts`, `client/src/render/`, `client/src/ui/`, `client/public/` |

**Não edite arquivos de outro dono.** Se precisar de algo dele, escreva no `TASKS.md` (seção "Pedidos entre áreas") e avise o humano.

**Exceção — acesso total:** **A — Herculano** (GitHub `Mherculanottk`) e **C — Fuzy** (GitHub `lucastatsumi`) são usuários master: podem mexer em qualquer área, nos contratos e fazer merge na `main`, mesmo que isso sobrescreva um pedido anterior do outro. Ao mexer na área de outra pessoa, registre no `TASKS.md` ("Feito") o que mudou em cada área, para o dono saber.

## Contratos (mudam só com acordo)

- `shared/src/protocol.ts` — formato das mensagens servidor ↔ cliente. Precisa de acordo dos 3 (A decide em caso de dúvida).
- `server/src/game/types.ts` — estado interno do mundo. Precisa de acordo entre A e B.

Ao mudar um contrato: o PR deve atualizar servidor **e** cliente juntos, e campos novos devem ter valor padrão para não quebrar o código dos outros.

## Arquitetura (não mude sem combinar)

- **Servidor autoritativo**: toda a simulação (movimento, inimigos, dano, XP) roda no servidor (`server/`), num loop de `TICK_RATE` vezes por segundo.
- O **cliente** (`client/`) só manda input (`input`) e desenha o `snapshot` que recebe. Nada de lógica de jogo no cliente.
- Ordem do tick em `room.ts`: jogadores (e renascer) → acampamentos → inimigos (IA) → tiros dos inimigos → heróis/magias → projéteis → coleta → baús.

## Stack e comandos

- TypeScript em tudo. Cliente: **Three.js (3D)** + Vite, HUD em HTML/CSS. Servidor: Node + Socket.io (rodando com `tsx`).
- O servidor trabalha em pixels 2D (x, y de 0 a 3000). O cliente converte para 3D: `x * S -> x`, `y * S -> z`, com `S = 1/20` (`client/src/render/stage.ts`).
- Inimigo novo do Amigo B precisa de um modelo em `client/src/render/models.ts` (`createEnemyModel`) — sem isso aparece uma bola laranja genérica.
- `npm install` — instala tudo (rodar na raiz)
- `npm run dev` — sobe servidor (porta 3001) e cliente (porta 5173)
- `npm run typecheck` — precisa passar antes de qualquer PR

## Estilo

- Comentários e textos do jogo em português; nomes de variáveis/funções em inglês.
- PRs pequenos (uma tarefa = um PR).
- Código de gameplay usa `dt` (segundos) para tudo que depende de tempo.
