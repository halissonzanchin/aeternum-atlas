# Contrato Operacional E1-R — Controlled Student Preview

| Campo | Valor |
|---|---|
| Contrato | `E1-R — Controlled Student Preview Operational Contract` |
| Diretriz vinculante | [`AEB-GOV-HOMOLOG-001`](AEB-GOV-HOMOLOG-001_PERMANENT_ACADEMIC_HOMOLOGATION_DIRECTIVE.md) |
| Operação de origem | `AA-3D-EXP-001 — GATE 02 E1-R` |
| Status | `ACTIVE_CONTRACT — MIGRATION_NOT_YET_APPLIED_TO_PROD` |
| Conta permanente de referência | `halissonzanchin@aeternumatlas.com` (`role = 'student'`) |
| Custo adicional | `US$ 0,00` |
| Regime comercial | `STOP_GATE_COMERCIAL = ACTIVE` |

---

## 1. Artefatos Normativos do Mecanismo E1-R

- **Migration idempotente:** `supabase/migrations/20261228200000_aa_3d_exp_001_e1r_controlled_student_preview.sql`
- **Endpoint server-side (Vercel Preview only):** `api/preview-catalog.js` (excluído do rewrite SPA em `vercel.json` via `/((?!api/).*)`)
- **Template de concessão/renovação temporária (≤ 48h, MED-02):** `docs/migrations/aa_3d_exp_001_e1r_grant_template.sql`
- **Template de revogação individual não destrutiva:** `docs/migrations/aa_3d_exp_001_e1r_revoke_and_rollback.sql`
- **Verificador SSOT das migrations (MED-03):** `scripts/verify-e1r-migration-ssot.mjs`
- **Política de não-cache de grants temporários (LOW-02):** `src/services/previewCachePolicy.js`
- **Contratos automatizados:** `tests/aa_3d_exp_001_e1r_preview_grants_contracts.test.mjs`
- **Verificação PostgreSQL isolada (Fase D — PG 15 & PG 17):** `tests/sql/verify_aa_3d_exp_001_migrations_and_rls.sql`

## 2. Conta Permanente × Grants Temporários (`AEB-GOV-HOMOLOG-001`)

- A conta `halissonzanchin@aeternumatlas.com` é a **conta pessoal e permanente de estudante institucional** do Diretor do Projeto (`role = 'student'`, ativa, vinculada à sua instituição).
- **Somente** as linhas de `public.model_preview_grants` vinculadas a conteúdos específicos em `draft` (ainda não homologados) são **temporárias**:
  - `expires_at timestamptz NOT NULL`
  - `CHECK (expires_at > created_at AND expires_at <= created_at + interval '48 hours')`
  - `revoked_at` preenchido por `UPDATE` individualizado (proibido `DELETE`), exigindo `revoked_reason` não vazio (`model_preview_grants_revoke_reason_required`).
  - **Trilha imutável e renovação segura (`MED-02`):** trigger `trg_model_preview_grants_audit_immutability` torna imutáveis todas as colunas de auditoria/prazo (`id`, `user_id`, `institution_id`, `model_id`, `granted_reason`, `granted_by`, `created_at`, `expires_at`, `previous_grant_id`) e impõe revogação unidirecional (`NULL -> non-NULL`). A renovação de grants expirados fecha apenas linhas já expiradas com `revoked_reason = 'EXPIRED_SUPERSEDED_BY_RENEWAL'` e insere novas linhas de 48h encadeadas via `previous_grant_id` (idempotente enquanto houver grant ativo).
- Após expiração ou revogação dos grants, a conta permanece **permanentemente ativa** e retorna automaticamente à visão padrão dos demais estudantes institucionais (no ciclo `AA-3D-EXP-001`, apenas os `3` modelos `active` / `20` anotações).

## 3. Garantia de Não Mutação da Conta e do Histórico Acadêmico

Nenhum componente da arquitetura E1-R (migration, endpoint, templates SQL de grant/revogação ou controles de apresentação) pode executar `INSERT`, `UPDATE`, `DELETE` ou `TRUNCATE` sobre:

- `public.users` ou `auth.users` (zero elevação de `role` para `admin`/`super_admin`, zero alteração de status/instituição, zero reset/exclusão/substituição de conta);
- `public.viewer_learning_sessions`, `public.viewer_learning_events`, `public.user_favorites`, `public.study_sessions`, `public.quiz_attempts` ou `public.flashcard_reviews`.

## 4. Separação Server-Side Preview × Production

1. `api/preview-catalog.js` exige simultaneamente **`process.env.VERCEL_ENV === "preview"`** (definido pela plataforma Vercel), trava server-side de branch (**`MED-01`**: `process.env.VERCEL_GIT_COMMIT_REF` deve corresponder exatamente a uma entrada sem wildcard em `ATLAS_PREVIEW_ALLOWED_BRANCHES`), **`ATLAS_PREVIEW_ATTESTATION_SECRET`** (≥ 32 chars, apenas escopo `Preview`) e **`Authorization: Bearer <jwt>`** válido.
2. Encaminha requisições **exclusivamente com `VITE_SUPABASE_ANON_KEY` + JWT do próprio chamador** às RPCs read-only (`get_authorized_preview_models`, `get_authorized_preview_annotations`). Não utiliza chave privilegiada `service_role`.
3. Ignora qualquer header ou query flag controlado pelo cliente (`x-vercel-env`, `x-vercel-git-commit-ref`, `x-preview-grant`, `?env=preview`, etc.) e responde em **todas** as respostas HTTP com headers defensivos: `Cache-Control: no-store, no-cache, must-revalidate, private`, `Pragma: no-cache`, `Vary: Authorization`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex, nofollow` e `Cross-Origin-Resource-Policy: same-origin`.
4. `private.preview_environment_attestation` guarda somente o hash **SHA-256** (expiração ≤ 7 dias; `REVOKE ALL` de `PUBLIC`, `anon`, `authenticated`).
5. As RPCs `SECURITY DEFINER` (`SET search_path = public, auth, private, pg_temp`) validam simultaneamente: usuário `authenticated`, `public.is_current_jwt_session_active()` (First Session Wins + inatividade 60 min), conta ativa com `institution_id`, hash SHA-256 (`pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(...)))`) da attestation ativo, e grant ativo para `(user_id, institution_id, model_id)` com `m.status = 'draft'`.
6. **Revalidação e não-cache (`LOW-02`):** identidades temporárias `source: "preview_grant"` nunca são armazenadas em cache de memória (`src/services/previewCachePolicy.js`), sendo sempre revalidadas no servidor; respostas `401`/`403` do endpoint Preview e eventos `SIGNED_OUT`/`USER_UPDATED`/`TOKEN_REFRESHED` disparam `clearModelIdentityCache()`.
7. `VITE_ENABLE_DRAFT_PREVIEW_GRANTS` é **estritamente controle de apresentação** no frontend, nunca barreira de segurança.
8. As políticas públicas `models_3d_select_by_tenant` e `model_annotations_select_same_institution` **permanecem inalteradas**: mesmo com grant ativo, consultas diretas à API PostgREST retornam exclusivamente modelos `active`.

## 5. Revogação Individual e Rollback Não Destrutivo

- Executar `docs/migrations/aa_3d_exp_001_e1r_revoke_and_rollback.sql` (`ZERO DELETE`).
- Escopo estrito da revogação: `u.email = 'halissonzanchin@aeternumatlas.com'`, `m.slug IN ('esterno-humano-3d', 'vertebra-lombar-l3-3d')`, `g.granted_reason = 'AA-3D-EXP-001-GATE02-E1R'`, `g.revoked_at IS NULL`, mais a revogação da attestation `vercel_preview`.
- Preserva trilha de auditoria completa e jamais afeta grants de outras contas, futuras operações ou o estado permanente da conta.

## 6. Integração ao Fluxo Obrigatório de 7 Etapas

| Etapa (`AEB-GOV-HOMOLOG-001 §3`) | Como o Contrato E1-R Atende |
|---|---|
| 1. Desenvolvimento e implementação | Branch isolada (Draft PR #74), zero alteração em produção ou `main` |
| 2. Testes automatizados | `typecheck`, `lint`, `test:contracts`, `build` + PG 15.20 Fase D no GitHub Actions |
| 3. Auditoria técnica e científica | Verificação RLS/Session Guard, contratos estáticos e rastreabilidade SHA-256 |
| 4. Homologação funcional (Diretor) | Roteiro `S01–S07` na conta permanente `halissonzanchin@aeternumatlas.com` com grants 48h |
| 5. Correção de inconsistências | Ajustes em branch isolada preservando a conta e o histórico acadêmico |
| 6. Certificação funcional | Evidência de telemetria + encerramento `S08` (revogação dos grants temporários) |
| 7. Disponibilização controlada | Promoção `draft -> active` somente após autorização executiva final específica |

## 7. Fronteira Honesta: Catálogo Interno × Ativo Externo Sketchfab

- A arquitetura E1-R protege integralmente o **catálogo, metadados, rotas internas e 27 anotações** no Supabase.
- Os arquivos 3D externos hospedados no Sketchfab (`isProtected=False`, `isDownloadable=False` verificados para Esterno e L3) permanecem acessíveis para quem já possuir o UID direto até que eventual restrição de privacidade ou domínio seja aplicada diretamente na conta Sketchfab.

## 8. Governança, Paridade e Custo

- **Infraestrutura única canônica:** zero contas espelho, zero organização/banco paralelo, zero regras de negócio exclusivas para Halisson que distorçam a experiência acadêmica regular.
- **Segurança preservada:** mantém integralmente **RLS**, **Session Guard** (`First Session Wins`) e **isolamento institucional** (`institution_id`).
- **Frente administrativa independente:** homologação `Super Admin` permanece desacoplada deste contrato.
- **Custo adicional:** **US$ 0,00** (reutiliza projeto Supabase existente, Vercel Serverless Function e variáveis de ambiente do plano atual).

## 9. Protocolo Operacional `S01–S08` (Após Aprovação Executiva Final)

- **S01:** Login `halissonzanchin@aeternumatlas.com` no Preview → `/models` exibe `5` modelos (`3 active` + Esterno e L3) e regressão dos `3` ativos OK.
- **S02:** Esterno (`/viewer/esterno-humano-3d`) — carregamento 3D real, rotação/zoom e `10` marcadores.
- **S03:** Esterno — Simulado Anatômico e Prático + `gotoAnnotation` (2+ marcadores).
- **S04:** Vértebra Lombar L3 (`/viewer/vertebra-lombar-l3-3d`) — carregamento 3D real, rotação/zoom e `17` marcadores.
- **S05:** Vértebra Lombar L3 — Simulado Anatômico e Prático + `gotoAnnotation` (2+ marcadores).
- **S06:** Internacionalização **PT / ES / EN / DE** no Esterno, L3 e Sistema Reprodutor Feminino + compatibilidade tablet/mobile.
- **S07:** Retorno a **PT**, **Sair** + correlação somente leitura (`viewer_ready`, `annotation_list_loaded` `10`/`17`, `annotation_navigation_completed`, `session_status='released'`, `0` Qwen).
- **S08:** Executar `docs/migrations/aa_3d_exp_001_e1r_revoke_and_rollback.sql` e confirmar retorno de `halissonzanchin@aeternumatlas.com` a apenas `3` modelos ativos no Preview e na Produção (conta permanece permanentemente ativa e intacta).

## 10. Procedimento Definitivo de Alinhamento SSOT das Migrations (`MED-03`)

- **Proibições:** nunca executar `supabase db push` global (há divergências legadas pré-existentes documentadas em `SSOT_MIGRATIONS_RECONCILIATION_R1.json`) e nunca editar manualmente `supabase_migrations.schema_migrations`.
- **Sequência obrigatória pós-`apply_migration`:**
  1. Antes de aplicar, registrar `sha256` e `md5_trimmed` executando `node scripts/verify-e1r-migration-ssot.mjs`.
  2. Aplicar a migration exclusivamente via `supabase_mcp:apply_migration`.
  3. Confirmar no banco remoto a paridade de `md5(trim(statements[1]))` e capturar o timestamp de 14 dígitos gravado em `supabase_migrations.schema_migrations`.
  4. Se o timestamp remoto divergir do prefixo local, executar `git mv` preservando os bytes SQL e o `SHA-256` idênticos e atualizar as 4 referências ativas (`scripts/verify-aa-3d-exp-001-migrations-pg15.sh`, `tests/aa_3d_exp_001_e1r_preview_grants_contracts.test.mjs`, `docs/migrations/aa_3d_exp_001_e1r_grant_template.sql` e este contrato).
  5. Executar `node scripts/verify-e1r-migration-ssot.mjs --expected-remote-version <version> --expected-md5 <md5>` exigindo saída `ok: true` (exit code `0`).

## 11. Compatibilidade Comprovada PostgreSQL 15 e PostgreSQL 17

- O ambiente Supabase produtivo (`hyivyrietgjdazgizafp`) executa **PostgreSQL 17.6**.
- A migration E1-R utiliza exclusivamente recursos portáveis e totalmente qualificados (`pg_catalog.encode`, `pg_catalog.sha256`, `pg_catalog.convert_to`, `SET search_path = public, auth, private, pg_temp`), sem dependência do schema de `pgcrypto`.
- O workflow `Aeternum 26 CI` executa a matriz completa de instalação, idempotência (2 passes), RLS, gatilho de imutabilidade, renovação auditável e revogação individual em **ambas** as versões: **`postgres:15`** e **`postgres:17`**.
