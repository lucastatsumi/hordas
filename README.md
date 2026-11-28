# Hordas Online

Jogo survivors-like multiplayer no navegador (nome provisório, troquem à vontade).

## Rodar

```bash
npm install
npm run dev
```

Abra http://localhost:5173 (dá pra abrir em várias abas para testar o multiplayer).
Escolher nome: http://localhost:5173/?nome=Fulano

Na mesma rede Wi-Fi, os amigos podem abrir `http://SEU-IP:5173`.

## CI

Cada PR para a `main` (e cada push na `main`) roda o GitHub Actions (`.github/workflows/ci.yml`): `npm ci`, `npm run typecheck` e `npm run build` (cliente), em Node 22 (`.nvmrc`, mesma versão do Render). Se o check ficar vermelho, rode os mesmos comandos localmente.

## Como os 3 trabalham juntos

Leia `CLAUDE.md` (regras) e `TASKS.md` (quem está fazendo o quê).

### Configuração inicial (uma vez só, uma pessoa)

1. Instale o Git: `winget install Git.Git` (depois feche e abra o terminal)
2. Na pasta do projeto:
   ```bash
   git init
   git add .
   git commit -m "Esqueleto do jogo"
   ```
3. Crie um repositório no GitHub, conecte e envie:
   ```bash
   git remote add origin https://github.com/USUARIO/hordas-online.git
   git branch -M main
   git push -u origin main
   ```
4. Em Settings → Collaborators, convide os outros dois.

### Os outros dois

```bash
git clone https://github.com/USUARIO/hordas-online.git
cd hordas-online
npm install
```

### 3 Claudes por pessoa sem um atrapalhar o outro

Cada Claude trabalha numa cópia separada da pasta (worktree), cada um na sua branch:

```bash
git worktree add ../hordas-claude2 -b feat/minha-tarefa-2
git worktree add ../hordas-claude3 -b feat/minha-tarefa-3
```

Abra um Claude em cada pasta (e rode `npm install` em cada uma).
Para testar duas cópias ao mesmo tempo, mude a porta: `PORT=3002` no servidor e `VITE_SERVER_URL=http://localhost:3002` no cliente.
