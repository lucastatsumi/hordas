# Hordas Online

RPG de ação cooperativo em 3D, multiplayer online no navegador. O desenvolvimento acontece neste repositório, [`lucastatsumi/hordas`](https://github.com/lucastatsumi/hordas).

## Rodar

```bash
npm install
npm run dev
```

Abra http://localhost:5173 (dá pra abrir em várias abas para testar o multiplayer).
Escolher nome: http://localhost:5173/?nome=Fulano

Na mesma rede Wi-Fi, os amigos podem abrir `http://SEU-IP:5173`.

## Atualizar o jogo no navegador

Em produção, a aba consulta `/version.json` ao abrir, ao focar ou voltar para a página e a cada 20 segundos enquanto está visível (sem cache, com `?t=` na consulta). Quando a hospedagem passa a servir outro build, aparece **Atualizar jogo**. O botão recarrega a aba com os arquivos da versão publicada e sai da partida atual. Abas abertas antes do primeiro deploy com esse recurso precisam ser recarregadas uma vez.

O [workflow da `main`](.github/workflows/deploy-public.yml) envia o commit ao Raspberry Pi por meio da branch `deploy/public-main` na fork privada, onde o runner de produção executa o deploy. A consulta de versão só lê o identificador do build servido pelo mesmo endereço da página. Se hospedar o cliente separadamente, publique também o `version.json` do build e sirva esse arquivo e o HTML com `Cache-Control: no-store`. O aviso fica desativado no servidor de desenvolvimento do Vite.

## Como os 3 trabalham juntos

Leia `CLAUDE.md` (regras) e `TASKS.md` (quem está fazendo o quê).

### Clonar o projeto

```bash
git clone https://github.com/lucastatsumi/hordas.git
cd hordas
npm install
```

Em uma cópia usada antes da migração, atualize a origem com `git remote set-url origin https://github.com/lucastatsumi/hordas.git` e rode `git fetch origin --prune`.

### 3 Claudes por pessoa sem um atrapalhar o outro

Cada Claude trabalha numa cópia separada da pasta (worktree), cada um na sua branch:

```bash
git worktree add ../hordas-claude2 -b feat/minha-tarefa-2
git worktree add ../hordas-claude3 -b feat/minha-tarefa-3
```

Abra um Claude em cada pasta (e rode `npm install` em cada uma).
Para testar duas cópias ao mesmo tempo, mude a porta: `PORT=3002` no servidor e `VITE_SERVER_URL=http://localhost:3002` no cliente.
