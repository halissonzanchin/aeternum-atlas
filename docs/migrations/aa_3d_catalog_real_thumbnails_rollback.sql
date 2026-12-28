-- =============================================================================
-- AEB-GOV-CATALOG-THUMBNAIL-001 — Conditioned Non-Destructive Rollback
-- Migration reversed: 20261228222014_aa_3d_catalog_real_thumbnails_standard.sql
-- Guarantees:
--   - ZERO DELETE statements.
--   - Restores thumbnail_url = NULL ONLY when the row still holds the exact URL
--     written by migration 20261228222014, never overwriting later updates.
--   - Never touches Esterno, Vértebra L3, annotations, RLS, or user records.
-- =============================================================================

BEGIN;

UPDATE public.models_3d
SET thumbnail_url = NULL
WHERE id = '035701b7-a49f-4f3f-a0fc-b335675745be'
  AND slug = 'corte-sagital-cranio-humano-superficial'
  AND institution_id = '11111111-1111-1111-1111-111111111111'
  AND status = 'active'
  AND thumbnail_url = 'https://media.sketchfab.com/models/0145e302fd94453c8f7fb2817e45060e/thumbnails/daf83b082a614aa3835e086f886e8c94/1ee2158708314f0387bd4651f22c003c.jpeg';

UPDATE public.models_3d
SET thumbnail_url = NULL
WHERE id = 'd999c13c-94e1-4166-a24f-90012b275df3'
  AND slug = 'corte-sagital-sistema-reprodutor-feminino'
  AND institution_id = '11111111-1111-1111-1111-111111111111'
  AND status = 'active'
  AND thumbnail_url = 'https://media.sketchfab.com/models/1c8dbfa7ba8846afa3b4ef058df36753/thumbnails/1677621c535a4d69843214a14e289e07/3503764b1250475189fd9742266a7589.jpeg';

UPDATE public.models_3d
SET thumbnail_url = NULL
WHERE id = 'abb93126-c9be-4938-8eca-161f56864781'
  AND slug = 'coracao-humano-superficial'
  AND institution_id = '11111111-1111-1111-1111-111111111111'
  AND status = 'active'
  AND thumbnail_url = 'https://media.sketchfab.com/models/d527b406b0dc430e888d0d016c02528a/thumbnails/5a3a00e718e047ff977adc5527e11f51/343dc24869f743d4856de634a71ceaa1.jpeg';

COMMIT;
