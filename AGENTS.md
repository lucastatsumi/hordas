# Hordas Online — instruções para o Codex

As regras do projeto ficam no **`CLAUDE.md`** e valem igualmente para o Codex: leia esse arquivo inteiro antes de qualquer trabalho. Isso inclui o fluxo do `TASKS.md` (reservar a tarefa na `main` antes de começar), os donos de cada área, os contratos, a arquitetura e o estilo.

Ao reservar uma tarefa, escreva `Codex` no lugar de `Claude` (ex.: `@Fuzy / Codex — branch: feat/nome-curto`).

## Coordenar vários agentes

- **Codex:** digite `$coordenador` (skill em `.agents/skills/coordenador/SKILL.md`). Ele distribui até 3 tarefas para subagentes `executor` (papel em `.codex/config.toml`), cada um no próprio worktree em `.worktrees/`. O projeto precisa estar marcado como confiável (`codex --trust`) para o Codex ler o `.codex/config.toml`.
- **Claude Code:** `claude --agent coordenador` (em `.claude/agents/`).

Toda tarefa feita pelos executores é revisada pelo coordenador e, se aprovada (com typecheck passando), vai automaticamente como commit direto na `main` de `lucastatsumi/hordas`, sem PR e sem esperar revisão humana. Depois do push, o coordenador confere o encaminhamento no repositório público e o deploy **Deploy to Raspberry Pi** na branch `deploy/public-main` de `lucastatsumi/hordas-online`. Se algum falhar, corrige e repete até ficar verde. Isso vale quando o humano é A ou C. Para B, abre PR.

Coordenadores do Claude e do Codex podem rodar ao mesmo tempo porque os dois reservam as tarefas no `TASKS.md` da `main` antes de distribuir. Se o push da reserva falhar, faça pull e confira se a tarefa ainda está livre.
