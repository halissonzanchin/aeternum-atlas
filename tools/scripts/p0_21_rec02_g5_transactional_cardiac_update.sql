-- =============================================================================
-- AETERNUM ATLAS — P0.21-E6.2-REC.02-G5
-- HARDENED TRANSACTIONAL CARDIAC UPDATE (MORGUE ASSET INTEGRATION)
-- Tabela Alvo: public.models_3d
-- Identificador Canônico (UUID RFC 4122): abb93126-c9be-4938-8eca-161f56864781
-- Slug Preservado: coracao-humano-superficial
-- Regime: Transação Única com Snapshot Físico e Trava Pessimista (SELECT FOR UPDATE)
-- Auditoria de Esquema: Coluna 'updated_at' NÃO EXISTE em models_3d (omissão estrita)
-- =============================================================================

BEGIN;

-- 1. Snapshot Físico Pré-Mutação (Isolado de Acesso Público)
CREATE TABLE IF NOT EXISTS public._snapshot_p0_21_rec02_g5_models_3d AS
SELECT * 
FROM public.models_3d 
WHERE id = 'abb93126-c9be-4938-8eca-161f56864781';

-- Revoga qualquer permissão pública por segurança estrita e ativa RLS (fail-closed)
REVOKE ALL ON public._snapshot_p0_21_rec02_g5_models_3d FROM anon, authenticated, public;
ALTER TABLE public._snapshot_p0_21_rec02_g5_models_3d ENABLE ROW LEVEL SECURITY;

-- 2. Bloco Procedural Atômico com Validação e Execução Unificadas
DO $$
DECLARE
  v_target_id UUID := 'abb93126-c9be-4938-8eca-161f56864781';
  v_expected_slug TEXT := 'coracao-humano-superficial';
  v_expected_old_url TEXT := 'https://sketchfab.com/3d-models/corazon-humano-3d-modelo-fd61a9605f4148a9b5274463f7adbcb5';
  
  v_new_title TEXT := 'Coração Edição II — Morgue';
  v_new_sketchfab_url TEXT := 'https://sketchfab.com/3d-models/coracao-edicao-ii-morgue-d527b406b0dc430e888d0d016c02528a';
  v_new_embed_url TEXT := 'https://sketchfab.com/models/d527b406b0dc430e888d0d016c02528a/embed';
  
  v_current_rec RECORD;
  v_rows_affected INTEGER := 0;
  v_post_check RECORD;
BEGIN
  -- A. Trava Pessimista de Linha (SELECT FOR UPDATE)
  SELECT id, slug, sketchfab_url, embed_url, title
  INTO v_current_rec
  FROM public.models_3d
  WHERE id = v_target_id
  FOR UPDATE;

  -- B. Verificação de Presença
  IF NOT FOUND THEN
    RAISE EXCEPTION '[REC-02-G5-E01] Registro do modelo cardíaco % não encontrado em public.models_3d!', v_target_id;
  END IF;

  -- C. Validação de Slug Canônico
  IF v_current_rec.slug <> v_expected_slug THEN
    RAISE EXCEPTION '[REC-02-G5-E02] Slug inesperado: % (esperado: %)', v_current_rec.slug, v_expected_slug;
  END IF;

  -- D. Validação de Baseline / Idempotência
  IF v_current_rec.sketchfab_url = v_new_sketchfab_url THEN
    RAISE NOTICE '[REC-02-G5-INFO] O modelo já se encontra atualizado para o novo ativo Morgue. Nenhuma mutação necessária.';
    RETURN;
  ELSIF v_current_rec.sketchfab_url <> v_expected_old_url THEN
    RAISE EXCEPTION '[REC-02-G5-E03] sketchfab_url atual diverge do baseline conhecido: % (esperado: %)', v_current_rec.sketchfab_url, v_expected_old_url;
  END IF;

  -- E. Mutação Procedural Estrita (Sem tocar em updated_at inexistente)
  UPDATE public.models_3d
  SET 
    title = v_new_title,
    sketchfab_url = v_new_sketchfab_url,
    embed_url = v_new_embed_url
  WHERE id = v_target_id;

  -- F. Verificação Imediata de Cardinalidade
  GET DIAGNOSTICS v_rows_affected = ROW_COUNT;
  IF v_rows_affected <> 1 THEN
    RAISE EXCEPTION '[REC-02-G5-E04] Falha de atomicidade: % linhas afetadas no UPDATE (esperado exatamente 1)', v_rows_affected;
  END IF;

  -- G. Validação de Integridade Pós-Update
  SELECT title, sketchfab_url, embed_url INTO v_post_check
  FROM public.models_3d
  WHERE id = v_target_id;

  IF v_post_check.sketchfab_url <> v_new_sketchfab_url OR v_post_check.embed_url <> v_new_embed_url THEN
    RAISE EXCEPTION '[REC-02-G5-E05] Verificação pós-mutação falhou! URLs divergentes.';
  END IF;

  RAISE NOTICE '[REC-02-G5-SUCCESS] Modelo cardíaco atualizado com sucesso para d527b406b0dc430e888d0d016c02528a!';
END $$;

COMMIT;
