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
- **Template de concessão temporária (≤ 48h):** `docs/migrations/aa_3d_exp_001_e1r_grant_template.sql`
- **Template de revogação individual não destrutiva:** `docs/migrations/aa_3d_exp_001_e1r_revoke_and_rollback.sql`
- **Contratos automatizados:** `tests/aa_3d_exp_001_e1r_preview_grants_contracts.test.mjs`
- **Verificação PostgreSQL isolada (Fase D):** `tests/sql/verify_aa_3d_exp_001_migrations_and_rls.sql`

## 2. Conta Permanente × Grants Temporários (`AEB-GOV-HOMOLOG-001`)

- A conta `halissonzanchin@aeternumatlas.com` é a **conta pessoal e permanente de estudante institucional** do Diretor do Projeto (`role = 'student'`, ativa, vinculada à sua instituição).
- **Somente** as linhas de `public.model_preview_grants` vinculadas a conteúdos específicos em `draft` (ainda não homologados) são **temporárias**:
  - `expires_at timestamptz NOT NULL`
  - `CHECK (expires_at > created_at AND expires_at <= created_at + interval '48 hours')`
  - `revoked_at` preenchido por `UPDATE` individualizado (proibido `DELETE`).
- Após expiração ou revogação dos grants, a conta permanece **permanentemente ativa** e retorna automaticamente à visão padrão dos demais estudantes institucionais (no ciclo `AA-3D-EXP-001`, apenas os `3` modelos `active` / `20` anotações).

## 3. Garantia de Não Mutação da Conta e do Histórico Acadêmico

Nenhum componente da arquitetura E1-R (migration, endpoint, templates SQL de grant/revogação ou controles de apresentação) pode executar `INSERT`, `UPDATE`, `DELETE` ou `TRUNCATE` sobre:

- `public.users` ou `auth.users` (zero elevação de `role` para `admin`/`super_admin`, zero alteração de status/instituição, zero reset/exclusão/substituição de conta);
- `public.viewer_learning_sessions`, `public.viewer_learning_events`, `public.user_favorites`, `public.study_sessions`, `public.quiz_attempts` ou `public.flashcard_reviews`.

## 4. Separação Server-Side Preview × Production

1. `api/preview-catalog.js` exige **`process.env.VERCEL_ENV === "preview"`** (definido pela plataforma Vercel), **`ATLAS_PREVIEW_ATTESTATION_SECRET`** (≥ 32 chars, presente apenas no escopo `Preview`) e **`Authorization: Bearer <jwt>`** válido.
2. Encaminha requisições **exclusivamente com `VITE_SUPABASE_ANON_KEY` + JWT do próprio chamador** às RPCs read-only (`get_authorized_preview_models`, `get_authorized_preview_annotations`). Não utiliza chave privilegiada `service_role`.
3. Ignora qualquer header ou query flag controlado pelo cliente (`x-vercel-env`, `x-preview-grant`, `?env=preview`, etc.) e responde com `Cache-Control: no-store, private`.
4. `private.preview_environment_attestation` guarda somente o hash **SHA-256** (expiração ≤ 7 dias; `REVOKE ALL` de `PUBLIC`, `anon`, `authenticated`).
5. As RPCs `SECURITY DEFINER` (`SET search_path = public, auth, private, pg_temp`) validam simultaneamente: usuário `authenticated`, `public.is_current_jwt_session_active()` (First Session Wins + inatividade 60 min), conta ativa com `institution_id`, hash SHA-256 da attestation ativo, e grant ativo para `(user_id, institution_id, model_id)` com `m.status = 'draft'`.
6. `VITE_ENABLE_DRAFT_PREVIEW_GRANTS` é **estritamente controle de apresentação** no frontend, nunca barreira de segurança.
7. As políticas públicas `models_3d_select_by_tenant` e `model_annotations_select_same_institution` **permanecem inalteradas**: mesmo com grant ativo, consultas diretas à API PostgREST retornam exclusivamente modelos `active`.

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
