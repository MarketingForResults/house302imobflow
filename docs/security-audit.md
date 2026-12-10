# Auditoria de segurança — House302 ImobFlow

Auditoria estática do repositório `MarketingForResults/house302imobflow`, baseline `main` no commit `88a457e223294d735f2d8e9ee1340791f069920e` (10/12/2026).

## Escopo e limites

Revisão do código versionado, funções server-side, configuração CI/CD, migrations localizadas e testes existentes. Não houve acesso ao painel Supabase de produção, secrets do GitHub, logs, dados reais ou configuração do hosting. Os achados são de código/configuração, não evidência de exploração.

## Achados e correções

### SEC-001 — Escalonamento de privilégio na gestão de usuários
- Severidade: Crítica.
- Arquivos: `src/lib/users-admin.functions.ts`, `supabase/migrations/20261210000000_harden_user_roles_mutations.sql`.
- Criar/alterar papéis aceitava `master` de qualquer ator `admin`; resetar senha e excluir usuários não protegiam contas master. Além disso, a policy antiga `roles admin manage` permitia que clientes autenticados com papel admin escrevessem diretamente em `user_roles`, contornando a camada server-side.
- Correção nesta branch: somente master pode criar/promover master ou alterar/resetar/excluir conta com papel master. A policy ampla foi removida e escrita direta por `authenticated` foi revogada; mutações de papéis passam pelas funções server-side confiáveis.
- Também foi identificado que funções `SECURITY DEFINER` (`has_role`, `is_staff`, `has_any_role` e auxiliares) estavam com execução concedida a `anon` em migrations anteriores ou herdavam execução de `PUBLIC`. Migration adicional revoga execução anônima e preserva `authenticated` para as policies RLS.
- Testes: `tests/admin-role-guard.test.ts`, `tests/user-roles-migration.test.ts` e `tests/role-helper-grants.test.ts` cobrem as regras e migrations. O teste de integração RLS real ainda precisa ser executado em Supabase de homologação.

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

### SEC-004 — Autenticidade do webhook Autentique
- Severidade: Alta.
- Arquivo: `src/server.ts`.
- O endpoint processava payloads sem validar a assinatura HMAC.
- Correção nesta branch: valida `X-Autentique-Signature` com HMAC-SHA256 sobre o corpo HTTP bruto antes do JSON parse e do processamento; falha fechada com 503 se `AUTENTIQUE_WEBHOOK_SECRET` não estiver configurado e 401 para assinatura ausente/inválida.
- Testes: `tests/autentique-webhook-security.test.ts` cobre assinatura válida, corpo alterado, segredo errado e cabeçalhos ausentes/malformados.
- Configuração necessária: cadastrar o segredo disponibilizado no painel de webhook da Autentique como secret `AUTENTIQUE_WEBHOOK_SECRET` no ambiente de execução. Até configurar, os webhooks serão rejeitados (503).

## Riscos para próximas rodadas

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
- `tests/user-roles-migration.test.ts`
- `tests/role-helper-grants.test.ts`
- `supabase/migrations/20261210000000_harden_user_roles_mutations.sql`
- `supabase/migrations/20261210000100_restrict_role_helper_execution.sql`
- `src/lib/autentique/webhook-security.ts`
- `src/server.ts`
- `tests/autentique-webhook-security.test.ts`
- `.github/workflows/security-tests.yml`
- `package.json`
- remoção de `.github/workflows/supabase-migrations.yml`
- remoção de `.env` e atualização de `.gitignore`

## Validação pendente

- CI do GitHub Actions deve executar `bun test` após o workflow estar disponível na branch base.
- Executar build/lint e testes de integração com Supabase de homologação.
- Confirmar project ref e backup antes de aplicar a migration SEC-001.
- Revisar policies efetivas e testar cada perfil.
- Fazer secret scanning do histórico Git e auditoria de dependências.
