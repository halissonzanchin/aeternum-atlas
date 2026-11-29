-- =============================================================================
-- AETERNUM ATLAS — P0.21-E6.2-REC.02-G5
-- SCRIPT DE ROLLBACK CONDICIONADO VIA SNAPSHOT FÍSICO
-- Tabela Alvo: public.models_3d
-- Identificador Canônico: abb93126-c9be-4938-8eca-161f56864781
-- Restaura o modelo anterior (fd61a9605f4148a9b5274463f7adbcb5) caso necessário
-- =============================================================================

BEGIN;

DO $$
DECLARE
  v_target_id UUID := 'abb93126-c9be-4938-8eca-161f56864781';
  v_snapshot_rec RECORD;
  v_current_rec RECORD;
  v_rows_affected INTEGER := 0;
BEGIN
  -- A. Trava Pessimista de Linha
  SELECT id, sketchfab_url INTO v_current_rec
  FROM public.models_3d
  WHERE id = v_target_id
  FOR UPDATE;

  -- B. Carregamento do Snapshot
  SELECT * INTO v_snapshot_rec
  FROM public._snapshot_p0_21_rec02_g5_models_3d
  WHERE id = v_target_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION '[ROLLBACK-ERR] Tabela de snapshot físico não encontrada para restauração!';
  END IF;

  -- C. Restauração do Estado Anterior
  UPDATE public.models_3d
  SET 
    title = v_snapshot_rec.title,
    sketchfab_url = v_snapshot_rec.sketchfab_url,
    embed_url = v_snapshot_rec.embed_url
  WHERE id = v_target_id;

  GET DIAGNOSTICS v_rows_affected = ROW_COUNT;
  IF v_rows_affected <> 1 THEN
    RAISE EXCEPTION '[ROLLBACK-ERR] Falha de cardinalidade na restauração: % linhas afetadas', v_rows_affected;
  END IF;

  RAISE NOTICE '[ROLLBACK-SUCCESS] Modelo cardíaco restaurado para o snapshot anterior com sucesso!';
END $$;

COMMIT;
