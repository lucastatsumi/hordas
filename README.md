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

## Atualizar o jogo no navegador

Em produção, a aba consulta `/version.json` ao abrir, ao voltar para a página e a cada 30 segundos enquanto está visível. Quando a hospedagem passa a servir outro build, aparece **Atualizar jogo**. O botão recarrega a aba com os arquivos da versão publicada e sai da partida atual. Abas abertas antes do primeiro deploy com esse recurso precisam ser recarregadas uma vez.

Na fork, a publicação no Raspberry Pi continua a cargo do [workflow da `main`](.github/workflows/deploy.yml). A consulta de versão só lê o identificador do build servido pelo mesmo endereço da página. Se hospedar o cliente separadamente, publique também o `version.json` do build e sirva esse arquivo e o HTML com `Cache-Control: no-store`. O aviso fica desativado no servidor de desenvolvimento do Vite.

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
