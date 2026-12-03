# Aeternum Atlas — Controles Permanentes Anti-Regressão da Edge Function `ai-tutor` (`v75`)

**Operação:** `P0.22-AEB-ARCH-009-V75-SECURITY-PR`  
**Governança:** `AEB-GOV-001` / `AEB-ARCH-006`  
**STOP GATE COMERCIAL:** ATIVO  

## 1. Superfícies Protegidas Pelo Repositório

1. **`supabase/functions/ai-tutor/index.ts`** — Contenção server-side `ATLAS_AI_SERVER_STANDBY` executada imediatamente após validação JWT/banimento e **antes** de `adminClient`, Safe Engine, RAG (`retrieveKnowledge`), probes diagnósticos e chamadas ao Gateway/LLM (`HTTP 503 AI_TUTOR_SERVER_STANDBY`, `aiCalls: 0`, `ragInvoked: false`).
2. **`supabase/functions/ai-tutor/standby_guard.test.ts`** — Teste comportamental nativo em Deno 2.x comprovando bloqueio efetivo (`HTTP 503`, `0` chamadas DB/RAG, `0` chamadas Gateway/LLM) quando `ATLAS_AI_SERVER_STANDBY=true`.
3. **`tools/scripts/verify_ai_tutor_standby_guard.mjs`** — Verificação estática estrutural + digest SHA-256 do artefato candidato + bateria negativa contra regressão (`v73` sem standby, comentário morto enganoso, no-op sem enforcement e guarda posicionada após Safe Engine/RAG).
4. **`.github/workflows/aeternum-26-ci.yml` (`edge-function-quality`, check obrigatório na branch protection de `main`)** — Executa `deno check`, `deno test` comportamental e `verify_ai_tutor_standby_guard.mjs --negative-tests` em toda PR.
5. **`.github/workflows/supabase-release.yml`** — Executa o gate comportamental Deno, a bateria negativa e a confirmação de `ATLAS_AI_SERVER_STANDBY` em `supabase secrets list` **antes** de `supabase functions deploy ai-tutor`.
6. **Scripts de publicação versionados (`tools/scripts/p0_12_fase6_deploy_edge_functions.mjs`, `tools/scripts/p0_13_4_gate5_deploy_edge_functions.mjs`)** — Protegidos por pré-verificação fail-closed.
7. **`package.json`** — Script `npm run verify:ai-tutor-standby`.

## 2. Cinco Superfícies Administrativas Externas Fora do Alcance do Repositório

As superfícies abaixo **não podem ser tecnicamente bloqueadas por arquivos ou workflows no GitHub** e requerem governança administrativa/IAM contínua:

1. **Supabase Dashboard Web UI (Editor/Upload de Edge Functions):** Edição ou reversão manual de `ai-tutor` fora do CI.
2. **Supabase Dashboard / CLI Secrets Manager:** Alteração ou remoção do secret `ATLAS_AI_SERVER_STANDBY` diretamente no projeto produtivo.
3. **Supabase Management API Direta (`POST /v1/projects/<ref>/functions/deploy`):** Upload de bundle arbitrário mediante Personal Access Token (`sbp_*`).
4. **Supabase CLI em Estação de Trabalho Arbitrária:** Execução de `supabase functions deploy ai-tutor` em clone local desatualizado ou scripts locais não versionados.
5. **Painéis Cloudflare / Vercel:** Alteração manual de rotas de túnel ou variáveis de ambiente de produção fora de PR auditada.
