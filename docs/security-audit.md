# Auditoria de segurança — House302 ImobFlow

Auditoria estática do repositório `MarketingForResults/house302imobflow`, baseline `main` no commit `88a457e223294d735f2d8e9ee1340791f069920e` (10/12/2026).

## Escopo e limites

Revisão do código versionado, funções server-side, configuração CI/CD, migrations localizadas e testes existentes. Não houve acesso ao painel Supabase de produção, secrets do GitHub, logs, dados reais ou configuração do hosting. Os achados são de código/configuração, não evidência de exploração.

## Achados confirmados

### SEC-001 — Escalonamento de privilégio na gestão de usuários
- Severidade: Crítica.
- Arquivo: `src/lib/users-admin.functions.ts`.
- Criar/alterar papéis aceitava `master` de qualquer ator `admin`; resetar senha e excluir usuários não protegiam contas master.
- Correção nesta branch: somente ator master pode criar/promover master ou alterar/resetar/excluir conta com papel master. Regra isolada em `src/lib/admin-role-guard.ts`.
- Testes: `tests/admin-role-guard.test.ts` cobre admin comum, master, conta master e perfis não administrativos.

### SEC-002 — Workflow de migrations apontava para projeto Supabase divergente
- Severidade: Crítica.
- Arquivos: `.github/workflows/main.yml`, `.github/workflows/supabase-migrations.yml`, `supabase/config.toml`.
- O workflow principal apontava para `aluoavjtxhpsvcddrcwu`, igual ao project ref do config; o workflow duplicado apontava para `vohvzxyvsntjdsdqteah`. Ambos podiam executar em pushes para main.
- Correção nesta branch: removido o workflow duplicado divergente. Confirmar que o projeto restante é o ambiente de produção pretendido antes de executar migrations.

### SEC-003 — Arquivo .env versionado
- Severidade: Média (sem segredo privilegiado confirmado nesta revisão).
- Arquivo: `.env`.
- Continha project ID, URL e publishable/anon key do Supabase, valores públicos destinados ao cliente, não equivalentes à service_role. Mesmo assim, arquivos de ambiente locais não devem ser versionados.
- Correção nesta branch: removido `.env` e adicionado ao `.gitignore`; mantido `.env.example`.

## Riscos para próximas rodadas

### SEC-004 — Autenticidade do webhook Autentique
- Severidade: Alta.
- `src/server.ts` processa o payload sem validar HMAC do cabeçalho `X-Autentique-Signature`.
- A documentação oficial descreve HMAC-SHA256 e comparação segura. Implementar validação com segredo de ambiente e testes de assinatura válida/inválida antes de habilitar produção.

### SEC-005 — Revisão de RLS e Storage
- Severidade: Alta / pendente de validação.
- Existem migrations históricas que criam e alteram policies. É necessário consolidar RLS efetivo por tabela/bucket no projeto Supabase real e testar admin, corretor, proprietário, inquilino e usuário sem vínculo. A leitura do repositório não confirma o estado efetivamente aplicado.

### SEC-006 — Gestão de segredos e privilégios administrativos
- Severidade: Alta / pendente.
- Confirmar rotação de credenciais privilegiadas eventualmente expostas no histórico Git e revisar todas as server functions que usam `supabaseAdmin`. A busca no código atual não encontrou padrões típicos de service_role, tokens JWT ou chaves privadas; isso não substitui secret scanning do histórico completo.

### SEC-007 — CI e dependências
- Severidade: Média / pendente.
- Não havia comando de testes no `package.json` nem workflow dedicado para executá-los em PR. Esta branch adiciona `bun test` e workflow de regressão. Dependências ainda precisam de auditoria SCA/Dependabot e revisão de lockfile.

## Alterações desta rodada

- `src/lib/admin-role-guard.ts`
- `src/lib/users-admin.functions.ts`
- `tests/admin-role-guard.test.ts`
- `.github/workflows/security-tests.yml`
- `package.json`
- remoção de `.github/workflows/supabase-migrations.yml`
- remoção de `.env` e atualização de `.gitignore`

## Validação pendente

- CI do GitHub Actions deve executar `bun test` no Pull Request.
- Executar build/lint e testes de integração com Supabase de homologação.
- Revisar policies efetivas e webhook HMAC na próxima rodada.
- Não aplicar migrations sem confirmar project ref, backup e ambiente.
