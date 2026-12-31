-- =============================================================================
-- AA-3D-EXP-001 — COR-02 & COR-06: Canonical Catalog & 27 Sketchfab Annotations
-- Migration: 20261224020000_aa_3d_exp_001_cor02_cor06_catalog_and_annotations.sql
-- Status: PREPARED_NOT_APPLIED (requires segregated audit & explicit approval)
-- =============================================================================
-- Contents:
--   1. Regularize Model 03 (corte-sagital-sistema-reprodutor-feminino) in
--      public.models_3d preserving exact slug & historical viewer_learning_sessions.
--   2. Insert Model 04 (esterno-humano-3d) in status = 'draft' (clean tags —
--      mistaken Sketchfab tags 'l3', 'spine', 'lumbar', 'vertebra' EXCLUDED).
--   3. Insert Model 05 (vertebra-lombar-l3-3d) in status = 'draft'.
--   4. Idempotently upsert all 27 real Sketchfab annotations verbatim in original
--      Spanish (10 Esterno + 17 L3) with raw_payload, source='sketchfab', synced_at.
--      Known original spellings preserved verbatim for future scientific review:
--        - Esterno [5]: 'Primeira escotadura costal derecha'
--        - L3 [3]:      'Apófisis acessoria izquierda'
-- =============================================================================

BEGIN;

-- 1. Model 03 — Corte Sagital do Sistema Reprodutor Feminino (COR-02 canonicalization)
INSERT INTO public.models_3d (
  institution_id, title, slug, anatomical_system, anatomical_region,
  sketchfab_url, embed_url, difficulty_level, tags, status, thumbnail_url
)
VALUES (
  '11111111-1111-1111-1111-111111111111',
  'Corte Sagital do Sistema Reprodutor Feminino — Modelo 3D',
  'corte-sagital-sistema-reprodutor-feminino',
  'Sistema Reprodutor Feminino',
  'Pelve e Períneo',
  'https://sketchfab.com/3d-models/corte-sagital-sistema-reprodutor-femenino-1c8dbfa7ba8846afa3b4ef058df36753',
  'https://sketchfab.com/models/1c8dbfa7ba8846afa3b4ef058df36753/embed',
  'basic',
  $jdata$["Modelo anatômico tridimensional em corte sagital do sistema reprodutor feminino, voltado ao estudo das relações pélvicas e organização topográfica em plano mediano.","Preserva slug histórico e relacionamentos acadêmicos existentes em viewer_learning_sessions."]$jdata$::jsonb,
  'active',
  NULL
)
ON CONFLICT (institution_id, slug) DO UPDATE SET
  title = EXCLUDED.title,
  anatomical_system = EXCLUDED.anatomical_system,
  anatomical_region = EXCLUDED.anatomical_region,
  sketchfab_url = EXCLUDED.sketchfab_url,
  embed_url = EXCLUDED.embed_url,
  difficulty_level = EXCLUDED.difficulty_level,
  tags = EXCLUDED.tags;

-- 2. Model 04 — Esterno (status = 'draft' until audited promotion)
INSERT INTO public.models_3d (
  institution_id, title, slug, anatomical_system, anatomical_region,
  sketchfab_url, embed_url, difficulty_level, tags, status, thumbnail_url
)
VALUES (
  '11111111-1111-1111-1111-111111111111',
  'Esterno — Modelo 3D',
  'esterno-humano-3d',
  'Sistema esquelético',
  'Tórax',
  'https://sketchfab.com/3d-models/hueso-del-esternon-b2f053a9437946fe9b9acaa142cb3ab7',
  'https://sketchfab.com/models/b2f053a9437946fe9b9acaa142cb3ab7/embed',
  'basic',
  $jdata$["Esterno","Sternum","Osteologia","Esqueleto axial","Osso plano","Tórax","Sistema esquelético","photogrammetry","cadaveric","realityscan","aeternumatlas"]$jdata$::jsonb,
  'draft',
  'https://media.sketchfab.com/models/b2f053a9437946fe9b9acaa142cb3ab7/thumbnails/f524312df4b94b148023c9fc195da590/c4d939e6f8ea4907a3916d30d352c074.jpeg'
)
ON CONFLICT (institution_id, slug) DO UPDATE SET
  title = EXCLUDED.title,
  anatomical_system = EXCLUDED.anatomical_system,
  anatomical_region = EXCLUDED.anatomical_region,
  sketchfab_url = EXCLUDED.sketchfab_url,
  embed_url = EXCLUDED.embed_url,
  difficulty_level = EXCLUDED.difficulty_level,
  tags = EXCLUDED.tags,
  thumbnail_url = EXCLUDED.thumbnail_url;

-- 3. Model 05 — Terceira vértebra lombar (L3) (status = 'draft' until audited promotion)
INSERT INTO public.models_3d (
  institution_id, title, slug, anatomical_system, anatomical_region,
  sketchfab_url, embed_url, difficulty_level, tags, status, thumbnail_url
)
VALUES (
  '11111111-1111-1111-1111-111111111111',
  'Terceira vértebra lombar (L3) — Modelo 3D',
  'vertebra-lombar-l3-3d',
  'Sistema esquelético',
  'Coluna vertebral lombar',
  'https://sketchfab.com/3d-models/hueso-vertebra-lumbar-l3-3e8712091868448999a63b288aa218b8',
  'https://sketchfab.com/models/3e8712091868448999a63b288aa218b8/embed',
  'intermediate',
  $jdata$["Terceira vértebra lombar (L3)","Vertebra lumbalis III","Osteologia","Esqueleto axial","Osso irregular","Coluna vertebral lombar","Sistema esquelético","L3","photogrammetry","cadaveric","realityscan","aeternumatlas"]$jdata$::jsonb,
  'draft',
  'https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/thumbnails/e043d81c873143f1b8fb8b29a5755cae/47cbd8fbae8240a38eeffd0281a83519.jpeg'
)
ON CONFLICT (institution_id, slug) DO UPDATE SET
  title = EXCLUDED.title,
  anatomical_system = EXCLUDED.anatomical_system,
  anatomical_region = EXCLUDED.anatomical_region,
  sketchfab_url = EXCLUDED.sketchfab_url,
  embed_url = EXCLUDED.embed_url,
  difficulty_level = EXCLUDED.difficulty_level,
  tags = EXCLUDED.tags,
  thumbnail_url = EXCLUDED.thumbnail_url;

-- 4. Esterno annotations (10 annotations, verbatim Spanish)
INSERT INTO public.model_annotations (
  model_id, institution_id, sketchfab_uid, annotation_uid, annotation_index,
  title, description, eye, target, position, images, raw_payload, source, synced_at
)
SELECT
  m.id,
  '11111111-1111-1111-1111-111111111111'::uuid,
  'b2f053a9437946fe9b9acaa142cb3ab7',
  'f282e0f79eb04d1aa7b8b661ac93055a',
  0,
  'Ángulo esternal (ángulo de Louis)',
  'Prominencia transversal formada por la unión del manubrio con el cuerpo del esternón. Se encuentra aproximadamente a nivel de T4-T5 y permite localizar el segundo cartílago costal e iniciar el recuento de las costillas.',
  $jdata$[0.9203588695290451,10.92827624698217,20.534815254402844]$jdata$::jsonb,
  $jdata$[1.041089831005995,10.96742684825331,12.455489568872277]$jdata$::jsonb,
  $jdata$[1.0567470356962068,10.892574931659567,15.132048781117767]$jdata$::jsonb,
  $jdata$[{"uid":"504d7bdbfe844e0ea48aef7c7bff034a","url":"https://media.sketchfab.com/models/b2f053a9437946fe9b9acaa142cb3ab7/df595894f5a348eea7ef8f810406e5ec/hotspots/f282e0f79eb04d1aa7b8b661ac93055a/504d7bdbfe844e0ea48aef7c7bff034a.jpeg","width":128,"height":128,"size":8134,"createdAt":"2026-12-22T19:09:04.069240","updatedAt":"2026-12-22T19:09:04.069253"}]$jdata$::jsonb,
  $jdata${"uid":"f282e0f79eb04d1aa7b8b661ac93055a","name":"Ángulo esternal (ángulo de Louis)","content":{"raw":"Prominencia transversal formada por la unión del manubrio con el cuerpo del esternón. Se encuentra aproximadamente a nivel de T4-T5 y permite localizar el segundo cartílago costal e iniciar el recuento de las costillas.","rendered":"<p>Prominencia transversal formada por la unión del manubrio con el cuerpo del esternón. Se encuentra aproximadamente a nivel de T4-T5 y permite localizar el segundo cartílago costal e iniciar el recuento de las costillas.</p>"},"images":[{"uid":"504d7bdbfe844e0ea48aef7c7bff034a","url":"https://media.sketchfab.com/models/b2f053a9437946fe9b9acaa142cb3ab7/df595894f5a348eea7ef8f810406e5ec/hotspots/f282e0f79eb04d1aa7b8b661ac93055a/504d7bdbfe844e0ea48aef7c7bff034a.jpeg","width":128,"height":128,"size":8134,"createdAt":"2026-12-22T19:09:04.069240","updatedAt":"2026-12-22T19:09:04.069253"}],"eye":[0.9203588695290451,10.92827624698217,20.534815254402844],"target":[1.041089831005995,10.96742684825331,12.455489568872277],"position":[1.0567470356962068,10.892574931659567,15.132048781117767],"createdAt":"2026-12-21T03:47:48.609347","updatedAt":"2026-12-22T19:09:04.059107"}$jdata$::jsonb,
  'sketchfab',
  now()
FROM public.models_3d m
WHERE m.institution_id = '11111111-1111-1111-1111-111111111111'::uuid
  AND m.slug = 'esterno-humano-3d'
ON CONFLICT (model_id, annotation_index) DO UPDATE SET
  sketchfab_uid = EXCLUDED.sketchfab_uid,
  annotation_uid = EXCLUDED.annotation_uid,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  eye = EXCLUDED.eye,
  target = EXCLUDED.target,
  position = EXCLUDED.position,
  images = EXCLUDED.images,
  raw_payload = EXCLUDED.raw_payload,
  source = EXCLUDED.source,
  synced_at = EXCLUDED.synced_at,
  updated_at = now();

INSERT INTO public.model_annotations (
  model_id, institution_id, sketchfab_uid, annotation_uid, annotation_index,
  title, description, eye, target, position, images, raw_payload, source, synced_at
)
SELECT
  m.id,
  '11111111-1111-1111-1111-111111111111'::uuid,
  'b2f053a9437946fe9b9acaa142cb3ab7',
  '0554e7e740834139a093cbc72bf51084',
  1,
  'Escotadura clavicular derecha',
  'Superficie articular situada en el extremo superolateral derecho del manubrio. Se articula con el extremo medial de la clavícula derecha, formando la articulación esternoclavicular.',
  $jdata$[9.500241407184271,18.51055045842834,14.99155633591317]$jdata$::jsonb,
  $jdata$[2.91378203583578,13.021506602509541,12.792818308085224]$jdata$::jsonb,
  $jdata$[5.2276783127883615,15.095191816851809,13.12578491826282]$jdata$::jsonb,
  $jdata$[{"uid":"28992af2c66d4bb6a8b9ea283ddc3341","url":"https://media.sketchfab.com/models/b2f053a9437946fe9b9acaa142cb3ab7/df595894f5a348eea7ef8f810406e5ec/hotspots/0554e7e740834139a093cbc72bf51084/28992af2c66d4bb6a8b9ea283ddc3341.jpeg","width":128,"height":128,"size":6459,"createdAt":"2026-12-22T19:09:04.052201","updatedAt":"2026-12-22T19:09:04.052214"}]$jdata$::jsonb,
  $jdata${"uid":"0554e7e740834139a093cbc72bf51084","name":"Escotadura clavicular derecha","content":{"raw":"Superficie articular situada en el extremo superolateral derecho del manubrio. Se articula con el extremo medial de la clavícula derecha, formando la articulación esternoclavicular.","rendered":"<p>Superficie articular situada en el extremo superolateral derecho del manubrio. Se articula con el extremo medial de la clavícula derecha, formando la articulación esternoclavicular.</p>"},"images":[{"uid":"28992af2c66d4bb6a8b9ea283ddc3341","url":"https://media.sketchfab.com/models/b2f053a9437946fe9b9acaa142cb3ab7/df595894f5a348eea7ef8f810406e5ec/hotspots/0554e7e740834139a093cbc72bf51084/28992af2c66d4bb6a8b9ea283ddc3341.jpeg","width":128,"height":128,"size":6459,"createdAt":"2026-12-22T19:09:04.052201","updatedAt":"2026-12-22T19:09:04.052214"}],"eye":[9.500241407184271,18.51055045842834,14.99155633591317],"target":[2.91378203583578,13.021506602509541,12.792818308085224],"position":[5.2276783127883615,15.095191816851809,13.12578491826282],"createdAt":"2026-12-21T03:47:48.568994","updatedAt":"2026-12-22T19:09:04.042399"}$jdata$::jsonb,
  'sketchfab',
  now()
FROM public.models_3d m
WHERE m.institution_id = '11111111-1111-1111-1111-111111111111'::uuid
  AND m.slug = 'esterno-humano-3d'
ON CONFLICT (model_id, annotation_index) DO UPDATE SET
  sketchfab_uid = EXCLUDED.sketchfab_uid,
  annotation_uid = EXCLUDED.annotation_uid,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  eye = EXCLUDED.eye,
  target = EXCLUDED.target,
  position = EXCLUDED.position,
  images = EXCLUDED.images,
  raw_payload = EXCLUDED.raw_payload,
  source = EXCLUDED.source,
  synced_at = EXCLUDED.synced_at,
  updated_at = now();

INSERT INTO public.model_annotations (
  model_id, institution_id, sketchfab_uid, annotation_uid, annotation_index,
  title, description, eye, target, position, images, raw_payload, source, synced_at
)
SELECT
  m.id,
  '11111111-1111-1111-1111-111111111111'::uuid,
  'b2f053a9437946fe9b9acaa142cb3ab7',
  '79ebd6819f2c489c9573cc16e1ecdacd',
  2,
  'Escotadura clavicular izquierda',
  'Superficie articular situada en el extremo superolateral izquierdo del manubrio. Se articula con el extremo medial de la clavícula izquierda, formando la articulación esternoclavicular.',
  $jdata$[11.620298832749288,8.907227001258565,13.413362867930973]$jdata$::jsonb,
  $jdata$[3.8203948051998897,10.92180008944476,12.761904765440084]$jdata$::jsonb,
  $jdata$[6.677089008896233,10.177012990356607,12.711403425389568]$jdata$::jsonb,
  $jdata$[{"uid":"2f49b51325e34da1ac2063137ac2bc9f","url":"https://media.sketchfab.com/models/b2f053a9437946fe9b9acaa142cb3ab7/df595894f5a348eea7ef8f810406e5ec/hotspots/79ebd6819f2c489c9573cc16e1ecdacd/2f49b51325e34da1ac2063137ac2bc9f.jpeg","width":128,"height":128,"size":6182,"createdAt":"2026-12-22T19:09:04.119882","updatedAt":"2026-12-22T19:09:04.119899"}]$jdata$::jsonb,
  $jdata${"uid":"79ebd6819f2c489c9573cc16e1ecdacd","name":"Escotadura clavicular izquierda","content":{"raw":"Superficie articular situada en el extremo superolateral izquierdo del manubrio. Se articula con el extremo medial de la clavícula izquierda, formando la articulación esternoclavicular.","rendered":"<p>Superficie articular situada en el extremo superolateral izquierdo del manubrio. Se articula con el extremo medial de la clavícula izquierda, formando la articulación esternoclavicular.</p>"},"images":[{"uid":"2f49b51325e34da1ac2063137ac2bc9f","url":"https://media.sketchfab.com/models/b2f053a9437946fe9b9acaa142cb3ab7/df595894f5a348eea7ef8f810406e5ec/hotspots/79ebd6819f2c489c9573cc16e1ecdacd/2f49b51325e34da1ac2063137ac2bc9f.jpeg","width":128,"height":128,"size":6182,"createdAt":"2026-12-22T19:09:04.119882","updatedAt":"2026-12-22T19:09:04.119899"}],"eye":[11.620298832749288,8.907227001258565,13.413362867930973],"target":[3.8203948051998897,10.92180008944476,12.761904765440084],"position":[6.677089008896233,10.177012990356607,12.711403425389568],"createdAt":"2026-12-21T03:47:48.594459","updatedAt":"2026-12-22T19:09:04.110430"}$jdata$::jsonb,
  'sketchfab',
  now()
FROM public.models_3d m
WHERE m.institution_id = '11111111-1111-1111-1111-111111111111'::uuid
  AND m.slug = 'esterno-humano-3d'
ON CONFLICT (model_id, annotation_index) DO UPDATE SET
  sketchfab_uid = EXCLUDED.sketchfab_uid,
  annotation_uid = EXCLUDED.annotation_uid,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  eye = EXCLUDED.eye,
  target = EXCLUDED.target,
  position = EXCLUDED.position,
  images = EXCLUDED.images,
  raw_payload = EXCLUDED.raw_payload,
  source = EXCLUDED.source,
  synced_at = EXCLUDED.synced_at,
  updated_at = now();

INSERT INTO public.model_annotations (
  model_id, institution_id, sketchfab_uid, annotation_uid, annotation_index,
  title, description, eye, target, position, images, raw_payload, source, synced_at
)
SELECT
  m.id,
  '11111111-1111-1111-1111-111111111111'::uuid,
  'b2f053a9437946fe9b9acaa142cb3ab7',
  '032970d227dd4a46916fc18c028e959e',
  3,
  'Escotadura yugular del esternón',
  'Depresión situada en el borde superior del manubrio, entre ambas escotaduras claviculares. Es palpable y constituye una referencia anatómica superficial del límite superior del esternón.',
  $jdata$[11.408320176889086,13.742581338423143,13.45958673686847]$jdata$::jsonb,
  $jdata$[4.237452700037724,12.173601519441535,12.731480834643948]$jdata$::jsonb,
  $jdata$[6.898447135206715,12.676301637266898,12.756461869250504]$jdata$::jsonb,
  $jdata$[{"uid":"2fcba37ce4d04eb7b9dbf39b77353e79","url":"https://media.sketchfab.com/models/b2f053a9437946fe9b9acaa142cb3ab7/df595894f5a348eea7ef8f810406e5ec/hotspots/032970d227dd4a46916fc18c028e959e/2fcba37ce4d04eb7b9dbf39b77353e79.jpeg","width":128,"height":128,"size":6259,"createdAt":"2026-12-22T19:09:04.293672","updatedAt":"2026-12-22T19:09:04.293683"}]$jdata$::jsonb,
  $jdata${"uid":"032970d227dd4a46916fc18c028e959e","name":"Escotadura yugular del esternón","content":{"raw":"Depresión situada en el borde superior del manubrio, entre ambas escotaduras claviculares. Es palpable y constituye una referencia anatómica superficial del límite superior del esternón.","rendered":"<p>Depresión situada en el borde superior del manubrio, entre ambas escotaduras claviculares. Es palpable y constituye una referencia anatómica superficial del límite superior del esternón.</p>"},"images":[{"uid":"2fcba37ce4d04eb7b9dbf39b77353e79","url":"https://media.sketchfab.com/models/b2f053a9437946fe9b9acaa142cb3ab7/df595894f5a348eea7ef8f810406e5ec/hotspots/032970d227dd4a46916fc18c028e959e/2fcba37ce4d04eb7b9dbf39b77353e79.jpeg","width":128,"height":128,"size":6259,"createdAt":"2026-12-22T19:09:04.293672","updatedAt":"2026-12-22T19:09:04.293683"}],"eye":[11.408320176889086,13.742581338423143,13.45958673686847],"target":[4.237452700037724,12.173601519441535,12.731480834643948],"position":[6.898447135206715,12.676301637266898,12.756461869250504],"createdAt":"2026-12-21T03:47:48.617675","updatedAt":"2026-12-22T19:09:04.286319"}$jdata$::jsonb,
  'sketchfab',
  now()
FROM public.models_3d m
WHERE m.institution_id = '11111111-1111-1111-1111-111111111111'::uuid
  AND m.slug = 'esterno-humano-3d'
ON CONFLICT (model_id, annotation_index) DO UPDATE SET
  sketchfab_uid = EXCLUDED.sketchfab_uid,
  annotation_uid = EXCLUDED.annotation_uid,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  eye = EXCLUDED.eye,
  target = EXCLUDED.target,
  position = EXCLUDED.position,
  images = EXCLUDED.images,
  raw_payload = EXCLUDED.raw_payload,
  source = EXCLUDED.source,
  synced_at = EXCLUDED.synced_at,
  updated_at = now();

INSERT INTO public.model_annotations (
  model_id, institution_id, sketchfab_uid, annotation_uid, annotation_index,
  title, description, eye, target, position, images, raw_payload, source, synced_at
)
SELECT
  m.id,
  '11111111-1111-1111-1111-111111111111'::uuid,
  'b2f053a9437946fe9b9acaa142cb3ab7',
  'f675c75931824bd38ec302fa1e8b782a',
  4,
  'Líneas transversales del esternón',
  'Relieves transversales de la cara anterior del cuerpo del esternón que corresponden a las líneas de fusión de las cuatro esternebras durante el desarrollo óseo.',
  $jdata$[-4.11691949545305,9.363574834609484,20.9361918586348]$jdata$::jsonb,
  $jdata$[-3.4047626893017657,9.573417707539544,11.387452363659664]$jdata$::jsonb,
  $jdata$[-2.8673785201263833,9.944678313895636,14.825636502782089]$jdata$::jsonb,
  $jdata$[{"uid":"0cdcadd1616f4e1cb68a96bd135498ef","url":"https://media.sketchfab.com/models/b2f053a9437946fe9b9acaa142cb3ab7/df595894f5a348eea7ef8f810406e5ec/hotspots/f675c75931824bd38ec302fa1e8b782a/0cdcadd1616f4e1cb68a96bd135498ef.jpeg","width":128,"height":128,"size":7940,"createdAt":"2026-12-22T19:09:04.098072","updatedAt":"2026-12-22T19:09:04.098087"}]$jdata$::jsonb,
  $jdata${"uid":"f675c75931824bd38ec302fa1e8b782a","name":"Líneas transversales del esternón","content":{"raw":"Relieves transversales de la cara anterior del cuerpo del esternón que corresponden a las líneas de fusión de las cuatro esternebras durante el desarrollo óseo.","rendered":"<p>Relieves transversales de la cara anterior del cuerpo del esternón que corresponden a las líneas de fusión de las cuatro esternebras durante el desarrollo óseo.</p>"},"images":[{"uid":"0cdcadd1616f4e1cb68a96bd135498ef","url":"https://media.sketchfab.com/models/b2f053a9437946fe9b9acaa142cb3ab7/df595894f5a348eea7ef8f810406e5ec/hotspots/f675c75931824bd38ec302fa1e8b782a/0cdcadd1616f4e1cb68a96bd135498ef.jpeg","width":128,"height":128,"size":7940,"createdAt":"2026-12-22T19:09:04.098072","updatedAt":"2026-12-22T19:09:04.098087"}],"eye":[-4.11691949545305,9.363574834609484,20.9361918586348],"target":[-3.4047626893017657,9.573417707539544,11.387452363659664],"position":[-2.8673785201263833,9.944678313895636,14.825636502782089],"createdAt":"2026-12-21T03:47:48.610203","updatedAt":"2026-12-22T19:09:04.089203"}$jdata$::jsonb,
  'sketchfab',
  now()
FROM public.models_3d m
WHERE m.institution_id = '11111111-1111-1111-1111-111111111111'::uuid
  AND m.slug = 'esterno-humano-3d'
ON CONFLICT (model_id, annotation_index) DO UPDATE SET
  sketchfab_uid = EXCLUDED.sketchfab_uid,
  annotation_uid = EXCLUDED.annotation_uid,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  eye = EXCLUDED.eye,
  target = EXCLUDED.target,
  position = EXCLUDED.position,
  images = EXCLUDED.images,
  raw_payload = EXCLUDED.raw_payload,
  source = EXCLUDED.source,
  synced_at = EXCLUDED.synced_at,
  updated_at = now();

INSERT INTO public.model_annotations (
  model_id, institution_id, sketchfab_uid, annotation_uid, annotation_index,
  title, description, eye, target, position, images, raw_payload, source, synced_at
)
SELECT
  m.id,
  '11111111-1111-1111-1111-111111111111'::uuid,
  'b2f053a9437946fe9b9acaa142cb3ab7',
  '5a43d98a0f0948458c9ec6bf9ae9452a',
  5,
  'Primeira escotadura costal derecha',
  'Escotadura localizada en el borde lateral derecho del manubrio, inferior a la escotadura clavicular. Recibe al primer cartílago costal mediante una articulación cartilaginosa primaria (sincondrosis).',
  $jdata$[-1.3140583599123161,21.239930546647024,14.341549170708292]$jdata$::jsonb,
  $jdata$[2.8915969267018253,10.623191660489194,12.263849573488]$jdata$::jsonb,
  $jdata$[3.4252573806092945,15.586567507577985,13.161985122815187]$jdata$::jsonb,
  $jdata$[{"uid":"b3729dc65b1a4e4b83eca1c4651b613c","url":"https://media.sketchfab.com/models/b2f053a9437946fe9b9acaa142cb3ab7/df595894f5a348eea7ef8f810406e5ec/hotspots/5a43d98a0f0948458c9ec6bf9ae9452a/b3729dc65b1a4e4b83eca1c4651b613c.jpeg","width":128,"height":128,"size":5583,"createdAt":"2026-12-22T19:09:04.103692","updatedAt":"2026-12-22T19:09:04.103705"}]$jdata$::jsonb,
  $jdata${"uid":"5a43d98a0f0948458c9ec6bf9ae9452a","name":"Primeira escotadura costal derecha","content":{"raw":"Escotadura localizada en el borde lateral derecho del manubrio, inferior a la escotadura clavicular. Recibe al primer cartílago costal mediante una articulación cartilaginosa primaria (sincondrosis).","rendered":"<p>Escotadura localizada en el borde lateral derecho del manubrio, inferior a la escotadura clavicular. Recibe al primer cartílago costal mediante una articulación cartilaginosa primaria (sincondrosis).</p>"},"images":[{"uid":"b3729dc65b1a4e4b83eca1c4651b613c","url":"https://media.sketchfab.com/models/b2f053a9437946fe9b9acaa142cb3ab7/df595894f5a348eea7ef8f810406e5ec/hotspots/5a43d98a0f0948458c9ec6bf9ae9452a/b3729dc65b1a4e4b83eca1c4651b613c.jpeg","width":128,"height":128,"size":5583,"createdAt":"2026-12-22T19:09:04.103692","updatedAt":"2026-12-22T19:09:04.103705"}],"eye":[-1.3140583599123161,21.239930546647024,14.341549170708292],"target":[2.8915969267018253,10.623191660489194,12.263849573488],"position":[3.4252573806092945,15.586567507577985,13.161985122815187],"createdAt":"2026-12-21T03:47:48.950464","updatedAt":"2026-12-22T19:09:04.095479"}$jdata$::jsonb,
  'sketchfab',
  now()
FROM public.models_3d m
WHERE m.institution_id = '11111111-1111-1111-1111-111111111111'::uuid
  AND m.slug = 'esterno-humano-3d'
ON CONFLICT (model_id, annotation_index) DO UPDATE SET
  sketchfab_uid = EXCLUDED.sketchfab_uid,
  annotation_uid = EXCLUDED.annotation_uid,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  eye = EXCLUDED.eye,
  target = EXCLUDED.target,
  position = EXCLUDED.position,
  images = EXCLUDED.images,
  raw_payload = EXCLUDED.raw_payload,
  source = EXCLUDED.source,
  synced_at = EXCLUDED.synced_at,
  updated_at = now();

INSERT INTO public.model_annotations (
  model_id, institution_id, sketchfab_uid, annotation_uid, annotation_index,
  title, description, eye, target, position, images, raw_payload, source, synced_at
)
SELECT
  m.id,
  '11111111-1111-1111-1111-111111111111'::uuid,
  'b2f053a9437946fe9b9acaa142cb3ab7',
  '18dae5da4ac140d1afe2d4ab06da6fae',
  6,
  'Apófisis xifoides',
  'Porción inferior y más pequeña del esternón, de forma variable y osificación progresiva. Proporciona inserción al diafragma y al músculo recto del abdomen.',
  $jdata$[-9.58102501977383,7.14008114574342,20.451456800370643]$jdata$::jsonb,
  $jdata$[-8.969670762299318,7.35356487202432,9.971009671569195]$jdata$::jsonb,
  $jdata$[-10.007020538140383,7.340162286190475,13.98684124708239]$jdata$::jsonb,
  $jdata$[{"uid":"a5bfaaffaf8941bb8571dc44ab729c42","url":"https://media.sketchfab.com/models/b2f053a9437946fe9b9acaa142cb3ab7/df595894f5a348eea7ef8f810406e5ec/hotspots/18dae5da4ac140d1afe2d4ab06da6fae/a5bfaaffaf8941bb8571dc44ab729c42.jpeg","width":128,"height":128,"size":7352,"createdAt":"2026-12-22T19:09:04.707481","updatedAt":"2026-12-22T19:09:04.707508"}]$jdata$::jsonb,
  $jdata${"uid":"18dae5da4ac140d1afe2d4ab06da6fae","name":"Apófisis xifoides","content":{"raw":"Porción inferior y más pequeña del esternón, de forma variable y osificación progresiva. Proporciona inserción al diafragma y al músculo recto del abdomen.","rendered":"<p>Porción inferior y más pequeña del esternón, de forma variable y osificación progresiva. Proporciona inserción al diafragma y al músculo recto del abdomen.</p>"},"images":[{"uid":"a5bfaaffaf8941bb8571dc44ab729c42","url":"https://media.sketchfab.com/models/b2f053a9437946fe9b9acaa142cb3ab7/df595894f5a348eea7ef8f810406e5ec/hotspots/18dae5da4ac140d1afe2d4ab06da6fae/a5bfaaffaf8941bb8571dc44ab729c42.jpeg","width":128,"height":128,"size":7352,"createdAt":"2026-12-22T19:09:04.707481","updatedAt":"2026-12-22T19:09:04.707508"}],"eye":[-9.58102501977383,7.14008114574342,20.451456800370643],"target":[-8.969670762299318,7.35356487202432,9.971009671569195],"position":[-10.007020538140383,7.340162286190475,13.98684124708239],"createdAt":"2026-12-21T03:47:48.743033","updatedAt":"2026-12-22T19:09:04.697422"}$jdata$::jsonb,
  'sketchfab',
  now()
FROM public.models_3d m
WHERE m.institution_id = '11111111-1111-1111-1111-111111111111'::uuid
  AND m.slug = 'esterno-humano-3d'
ON CONFLICT (model_id, annotation_index) DO UPDATE SET
  sketchfab_uid = EXCLUDED.sketchfab_uid,
  annotation_uid = EXCLUDED.annotation_uid,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  eye = EXCLUDED.eye,
  target = EXCLUDED.target,
  position = EXCLUDED.position,
  images = EXCLUDED.images,
  raw_payload = EXCLUDED.raw_payload,
  source = EXCLUDED.source,
  synced_at = EXCLUDED.synced_at,
  updated_at = now();

INSERT INTO public.model_annotations (
  model_id, institution_id, sketchfab_uid, annotation_uid, annotation_index,
  title, description, eye, target, position, images, raw_payload, source, synced_at
)
SELECT
  m.id,
  '11111111-1111-1111-1111-111111111111'::uuid,
  'b2f053a9437946fe9b9acaa142cb3ab7',
  'e4148e9593af46208ee1cebb4acc6062',
  7,
  'Cuerpo del esternón',
  'Porción media y más larga del esternón, situada entre el manubrio y la apófisis xifoides. Participa en la articulación con los cartílagos costales del segundo al séptimo par y protege las estructuras mediastínicas.',
  $jdata$[-2.823492293559029,10.362267694816875,28.341469516595513]$jdata$::jsonb,
  $jdata$[-2.743796917716889,10.08956618271927,10.256067554740365]$jdata$::jsonb,
  $jdata$[-4.101652290075286,9.48791296219222,14.750523365076221]$jdata$::jsonb,
  $jdata$[{"uid":"fc80d322d6524771a897314e695a9be4","url":"https://media.sketchfab.com/models/b2f053a9437946fe9b9acaa142cb3ab7/df595894f5a348eea7ef8f810406e5ec/hotspots/e4148e9593af46208ee1cebb4acc6062/fc80d322d6524771a897314e695a9be4.jpeg","width":128,"height":128,"size":6861,"createdAt":"2026-12-22T19:09:04.396222","updatedAt":"2026-12-22T19:09:04.396237"}]$jdata$::jsonb,
  $jdata${"uid":"e4148e9593af46208ee1cebb4acc6062","name":"Cuerpo del esternón","content":{"raw":"Porción media y más larga del esternón, situada entre el manubrio y la apófisis xifoides. Participa en la articulación con los cartílagos costales del segundo al séptimo par y protege las estructuras mediastínicas.","rendered":"<p>Porción media y más larga del esternón, situada entre el manubrio y la apófisis xifoides. Participa en la articulación con los cartílagos costales del segundo al séptimo par y protege las estructuras mediastínicas.</p>"},"images":[{"uid":"fc80d322d6524771a897314e695a9be4","url":"https://media.sketchfab.com/models/b2f053a9437946fe9b9acaa142cb3ab7/df595894f5a348eea7ef8f810406e5ec/hotspots/e4148e9593af46208ee1cebb4acc6062/fc80d322d6524771a897314e695a9be4.jpeg","width":128,"height":128,"size":6861,"createdAt":"2026-12-22T19:09:04.396222","updatedAt":"2026-12-22T19:09:04.396237"}],"eye":[-2.823492293559029,10.362267694816875,28.341469516595513],"target":[-2.743796917716889,10.08956618271927,10.256067554740365],"position":[-4.101652290075286,9.48791296219222,14.750523365076221],"createdAt":"2026-12-21T03:47:48.618618","updatedAt":"2026-12-22T19:09:04.383440"}$jdata$::jsonb,
  'sketchfab',
  now()
FROM public.models_3d m
WHERE m.institution_id = '11111111-1111-1111-1111-111111111111'::uuid
  AND m.slug = 'esterno-humano-3d'
ON CONFLICT (model_id, annotation_index) DO UPDATE SET
  sketchfab_uid = EXCLUDED.sketchfab_uid,
  annotation_uid = EXCLUDED.annotation_uid,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  eye = EXCLUDED.eye,
  target = EXCLUDED.target,
  position = EXCLUDED.position,
  images = EXCLUDED.images,
  raw_payload = EXCLUDED.raw_payload,
  source = EXCLUDED.source,
  synced_at = EXCLUDED.synced_at,
  updated_at = now();

INSERT INTO public.model_annotations (
  model_id, institution_id, sketchfab_uid, annotation_uid, annotation_index,
  title, description, eye, target, position, images, raw_payload, source, synced_at
)
SELECT
  m.id,
  '11111111-1111-1111-1111-111111111111'::uuid,
  'b2f053a9437946fe9b9acaa142cb3ab7',
  'ba8886e2b32e4e55a85f3b5a67dd9431',
  8,
  'Manubrio del esternón',
  'Porción superior, más ancha y gruesa del esternón. Se articula con ambas clavículas, los primeros cartílagos costales, parte de los segundos y el cuerpo del esternón.',
  $jdata$[-2.9126324414470117,9.754502526945323,28.744250692484613]$jdata$::jsonb,
  $jdata$[-2.9979952609585587,10.02559691806166,10.651958887761216]$jdata$::jsonb,
  $jdata$[4.2368256080592195,11.87043272332673,14.107341188179547]$jdata$::jsonb,
  $jdata$[{"uid":"61e3ee354b934633a0001d310a9dec17","url":"https://media.sketchfab.com/models/b2f053a9437946fe9b9acaa142cb3ab7/df595894f5a348eea7ef8f810406e5ec/hotspots/ba8886e2b32e4e55a85f3b5a67dd9431/61e3ee354b934633a0001d310a9dec17.jpeg","width":128,"height":128,"size":6686,"createdAt":"2026-12-22T19:09:04.474435","updatedAt":"2026-12-22T19:09:04.474451"}]$jdata$::jsonb,
  $jdata${"uid":"ba8886e2b32e4e55a85f3b5a67dd9431","name":"Manubrio del esternón","content":{"raw":"Porción superior, más ancha y gruesa del esternón. Se articula con ambas clavículas, los primeros cartílagos costales, parte de los segundos y el cuerpo del esternón.","rendered":"<p>Porción superior, más ancha y gruesa del esternón. Se articula con ambas clavículas, los primeros cartílagos costales, parte de los segundos y el cuerpo del esternón.</p>"},"images":[{"uid":"61e3ee354b934633a0001d310a9dec17","url":"https://media.sketchfab.com/models/b2f053a9437946fe9b9acaa142cb3ab7/df595894f5a348eea7ef8f810406e5ec/hotspots/ba8886e2b32e4e55a85f3b5a67dd9431/61e3ee354b934633a0001d310a9dec17.jpeg","width":128,"height":128,"size":6686,"createdAt":"2026-12-22T19:09:04.474435","updatedAt":"2026-12-22T19:09:04.474451"}],"eye":[-2.9126324414470117,9.754502526945323,28.744250692484613],"target":[-2.9979952609585587,10.02559691806166,10.651958887761216],"position":[4.2368256080592195,11.87043272332673,14.107341188179547],"createdAt":"2026-12-21T03:47:48.994617","updatedAt":"2026-12-22T19:09:04.466159"}$jdata$::jsonb,
  'sketchfab',
  now()
FROM public.models_3d m
WHERE m.institution_id = '11111111-1111-1111-1111-111111111111'::uuid
  AND m.slug = 'esterno-humano-3d'
ON CONFLICT (model_id, annotation_index) DO UPDATE SET
  sketchfab_uid = EXCLUDED.sketchfab_uid,
  annotation_uid = EXCLUDED.annotation_uid,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  eye = EXCLUDED.eye,
  target = EXCLUDED.target,
  position = EXCLUDED.position,
  images = EXCLUDED.images,
  raw_payload = EXCLUDED.raw_payload,
  source = EXCLUDED.source,
  synced_at = EXCLUDED.synced_at,
  updated_at = now();

INSERT INTO public.model_annotations (
  model_id, institution_id, sketchfab_uid, annotation_uid, annotation_index,
  title, description, eye, target, position, images, raw_payload, source, synced_at
)
SELECT
  m.id,
  '11111111-1111-1111-1111-111111111111'::uuid,
  'b2f053a9437946fe9b9acaa142cb3ab7',
  '8401838dbfad4d60897974f7e267e713',
  9,
  'Segundo cartílago costal derecho',
  'Estructura de cartílago hialino que une la segunda costilla derecha con el esternón, a nivel de la unión manubrioesternal. Contribuye a la elasticidad de la caja torácica durante la respiración.',
  $jdata$[-6.832765346491954,19.686790891607664,24.200718085021812]$jdata$::jsonb,
  $jdata$[-2.478162806608858,9.964205714797993,11.557795171113606]$jdata$::jsonb,
  $jdata$[0.03759291935069345,13.368898964614747,14.822938689758553]$jdata$::jsonb,
  $jdata$[{"uid":"0526bad4f95c44f0953a9617430633cc","url":"https://media.sketchfab.com/models/b2f053a9437946fe9b9acaa142cb3ab7/df595894f5a348eea7ef8f810406e5ec/hotspots/8401838dbfad4d60897974f7e267e713/0526bad4f95c44f0953a9617430633cc.jpeg","width":128,"height":128,"size":6378,"createdAt":"2026-12-22T19:09:04.173681","updatedAt":"2026-12-22T19:09:04.173697"}]$jdata$::jsonb,
  $jdata${"uid":"8401838dbfad4d60897974f7e267e713","name":"Segundo cartílago costal derecho","content":{"raw":"Estructura de cartílago hialino que une la segunda costilla derecha con el esternón, a nivel de la unión manubrioesternal. Contribuye a la elasticidad de la caja torácica durante la respiración.","rendered":"<p>Estructura de cartílago hialino que une la segunda costilla derecha con el esternón, a nivel de la unión manubrioesternal. Contribuye a la elasticidad de la caja torácica durante la respiración.</p>"},"images":[{"uid":"0526bad4f95c44f0953a9617430633cc","url":"https://media.sketchfab.com/models/b2f053a9437946fe9b9acaa142cb3ab7/df595894f5a348eea7ef8f810406e5ec/hotspots/8401838dbfad4d60897974f7e267e713/0526bad4f95c44f0953a9617430633cc.jpeg","width":128,"height":128,"size":6378,"createdAt":"2026-12-22T19:09:04.173681","updatedAt":"2026-12-22T19:09:04.173697"}],"eye":[-6.832765346491954,19.686790891607664,24.200718085021812],"target":[-2.478162806608858,9.964205714797993,11.557795171113606],"position":[0.03759291935069345,13.368898964614747,14.822938689758553],"createdAt":"2026-12-21T03:47:48.643144","updatedAt":"2026-12-22T19:09:04.165350"}$jdata$::jsonb,
  'sketchfab',
  now()
FROM public.models_3d m
WHERE m.institution_id = '11111111-1111-1111-1111-111111111111'::uuid
  AND m.slug = 'esterno-humano-3d'
ON CONFLICT (model_id, annotation_index) DO UPDATE SET
  sketchfab_uid = EXCLUDED.sketchfab_uid,
  annotation_uid = EXCLUDED.annotation_uid,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  eye = EXCLUDED.eye,
  target = EXCLUDED.target,
  position = EXCLUDED.position,
  images = EXCLUDED.images,
  raw_payload = EXCLUDED.raw_payload,
  source = EXCLUDED.source,
  synced_at = EXCLUDED.synced_at,
  updated_at = now();

-- 5. Vértebra Lombar L3 annotations (17 annotations, verbatim Spanish)
INSERT INTO public.model_annotations (
  model_id, institution_id, sketchfab_uid, annotation_uid, annotation_index,
  title, description, eye, target, position, images, raw_payload, source, synced_at
)
SELECT
  m.id,
  '11111111-1111-1111-1111-111111111111'::uuid,
  '3e8712091868448999a63b288aa218b8',
  '77e21b50ef774479adf133805ce32dd7',
  0,
  'Escotadura vertebral superior derecha',
  'Depresión poco profunda situada en el borde superior del pedículo derecho de L3. Junto con la escotadura vertebral inferior de L2, contribuye a formar el foramen intervertebral L2-L3, por donde emerge el nervio espinal L2.',
  $jdata$[-7.587164303211466,-1.9824513295764046,54.227168473949696]$jdata$::jsonb,
  $jdata$[-5.153600809620563,8.173161123891482,24.240925411220108]$jdata$::jsonb,
  $jdata$[-6.94525688916622,6.139368838112487,33.6594049820888]$jdata$::jsonb,
  $jdata$[{"uid":"5ad807a428624f9b94dbcee45ce430fa","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/77e21b50ef774479adf133805ce32dd7/5ad807a428624f9b94dbcee45ce430fa.jpeg","width":128,"height":128,"size":6948,"createdAt":"2026-12-22T19:25:54.648590","updatedAt":"2026-12-22T19:25:54.648605"}]$jdata$::jsonb,
  $jdata${"uid":"77e21b50ef774479adf133805ce32dd7","name":"Escotadura vertebral superior derecha","content":{"raw":"Depresión poco profunda situada en el borde superior del pedículo derecho de L3. Junto con la escotadura vertebral inferior de L2, contribuye a formar el foramen intervertebral L2-L3, por donde emerge el nervio espinal L2.","rendered":"<p>Depresión poco profunda situada en el borde superior del pedículo derecho de L3. Junto con la escotadura vertebral inferior de L2, contribuye a formar el foramen intervertebral L2-L3, por donde emerge el nervio espinal L2.</p>"},"images":[{"uid":"5ad807a428624f9b94dbcee45ce430fa","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/77e21b50ef774479adf133805ce32dd7/5ad807a428624f9b94dbcee45ce430fa.jpeg","width":128,"height":128,"size":6948,"createdAt":"2026-12-22T19:25:54.648590","updatedAt":"2026-12-22T19:25:54.648605"}],"eye":[-7.587164303211466,-1.9824513295764046,54.227168473949696],"target":[-5.153600809620563,8.173161123891482,24.240925411220108],"position":[-6.94525688916622,6.139368838112487,33.6594049820888],"createdAt":"2026-12-21T04:03:42.568764","updatedAt":"2026-12-22T19:25:54.639217"}$jdata$::jsonb,
  'sketchfab',
  now()
FROM public.models_3d m
WHERE m.institution_id = '11111111-1111-1111-1111-111111111111'::uuid
  AND m.slug = 'vertebra-lombar-l3-3d'
ON CONFLICT (model_id, annotation_index) DO UPDATE SET
  sketchfab_uid = EXCLUDED.sketchfab_uid,
  annotation_uid = EXCLUDED.annotation_uid,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  eye = EXCLUDED.eye,
  target = EXCLUDED.target,
  position = EXCLUDED.position,
  images = EXCLUDED.images,
  raw_payload = EXCLUDED.raw_payload,
  source = EXCLUDED.source,
  synced_at = EXCLUDED.synced_at,
  updated_at = now();

INSERT INTO public.model_annotations (
  model_id, institution_id, sketchfab_uid, annotation_uid, annotation_index,
  title, description, eye, target, position, images, raw_payload, source, synced_at
)
SELECT
  m.id,
  '11111111-1111-1111-1111-111111111111'::uuid,
  '3e8712091868448999a63b288aa218b8',
  '5dea298ab2984e60822f74ca54299db6',
  1,
  'Apófisis mamilar derecha',
  'Pequeña prominencia ósea localizada en la cara posterior de la apófisis articular superior derecha. Proporciona inserción al músculo multífido, que contribuye a la estabilidad de la columna lumbar.',
  $jdata$[-19.994978514829292,-21.36155553156182,40.745899300864394]$jdata$::jsonb,
  $jdata$[-6.998488604789853,4.920163324093478,28.499307027709115]$jdata$::jsonb,
  $jdata$[-15.50139412046919,6.360744427468341,36.16732374246698]$jdata$::jsonb,
  $jdata$[{"uid":"17e0b89ede4a4fc0a85b2569c4e2a143","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/5dea298ab2984e60822f74ca54299db6/17e0b89ede4a4fc0a85b2569c4e2a143.jpeg","width":128,"height":128,"size":6966,"createdAt":"2026-12-22T19:25:54.621511","updatedAt":"2026-12-22T19:25:54.621525"}]$jdata$::jsonb,
  $jdata${"uid":"5dea298ab2984e60822f74ca54299db6","name":"Apófisis mamilar derecha","content":{"raw":"Pequeña prominencia ósea localizada en la cara posterior de la apófisis articular superior derecha. Proporciona inserción al músculo multífido, que contribuye a la estabilidad de la columna lumbar.","rendered":"<p>Pequeña prominencia ósea localizada en la cara posterior de la apófisis articular superior derecha. Proporciona inserción al músculo multífido, que contribuye a la estabilidad de la columna lumbar.</p>"},"images":[{"uid":"17e0b89ede4a4fc0a85b2569c4e2a143","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/5dea298ab2984e60822f74ca54299db6/17e0b89ede4a4fc0a85b2569c4e2a143.jpeg","width":128,"height":128,"size":6966,"createdAt":"2026-12-22T19:25:54.621511","updatedAt":"2026-12-22T19:25:54.621525"}],"eye":[-19.994978514829292,-21.36155553156182,40.745899300864394],"target":[-6.998488604789853,4.920163324093478,28.499307027709115],"position":[-15.50139412046919,6.360744427468341,36.16732374246698],"createdAt":"2026-12-21T04:03:42.767640","updatedAt":"2026-12-22T19:25:54.613736"}$jdata$::jsonb,
  'sketchfab',
  now()
FROM public.models_3d m
WHERE m.institution_id = '11111111-1111-1111-1111-111111111111'::uuid
  AND m.slug = 'vertebra-lombar-l3-3d'
ON CONFLICT (model_id, annotation_index) DO UPDATE SET
  sketchfab_uid = EXCLUDED.sketchfab_uid,
  annotation_uid = EXCLUDED.annotation_uid,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  eye = EXCLUDED.eye,
  target = EXCLUDED.target,
  position = EXCLUDED.position,
  images = EXCLUDED.images,
  raw_payload = EXCLUDED.raw_payload,
  source = EXCLUDED.source,
  synced_at = EXCLUDED.synced_at,
  updated_at = now();

INSERT INTO public.model_annotations (
  model_id, institution_id, sketchfab_uid, annotation_uid, annotation_index,
  title, description, eye, target, position, images, raw_payload, source, synced_at
)
SELECT
  m.id,
  '11111111-1111-1111-1111-111111111111'::uuid,
  '3e8712091868448999a63b288aa218b8',
  'ea9eaf2cbaf24ae78dbf438b83708b71',
  2,
  'Carilla articular superior derecha',
  'Superficie articular cóncava, orientada predominantemente hacia medial. Se articula con la carilla articular inferior derecha de L2, formando una articulación cigapofisaria que guía los movimientos vertebrales.',
  $jdata$[-25.794218625461998,29.498380806396117,39.89069719779051]$jdata$::jsonb,
  $jdata$[-5.939098972890967,3.5678955733804507,28.073215419894545]$jdata$::jsonb,
  $jdata$[-11.954046345303636,8.566100930950796,33.803272776917595]$jdata$::jsonb,
  $jdata$[{"uid":"bffdbfcaa7cf437fabf9f7708bee823c","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/ea9eaf2cbaf24ae78dbf438b83708b71/bffdbfcaa7cf437fabf9f7708bee823c.jpeg","width":128,"height":128,"size":6467,"createdAt":"2026-12-22T19:25:54.641181","updatedAt":"2026-12-22T19:25:54.641193"}]$jdata$::jsonb,
  $jdata${"uid":"ea9eaf2cbaf24ae78dbf438b83708b71","name":"Carilla articular superior derecha","content":{"raw":"Superficie articular cóncava, orientada predominantemente hacia medial. Se articula con la carilla articular inferior derecha de L2, formando una articulación cigapofisaria que guía los movimientos vertebrales.","rendered":"<p>Superficie articular cóncava, orientada predominantemente hacia medial. Se articula con la carilla articular inferior derecha de L2, formando una articulación cigapofisaria que guía los movimientos vertebrales.</p>"},"images":[{"uid":"bffdbfcaa7cf437fabf9f7708bee823c","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/ea9eaf2cbaf24ae78dbf438b83708b71/bffdbfcaa7cf437fabf9f7708bee823c.jpeg","width":128,"height":128,"size":6467,"createdAt":"2026-12-22T19:25:54.641181","updatedAt":"2026-12-22T19:25:54.641193"}],"eye":[-25.794218625461998,29.498380806396117,39.89069719779051],"target":[-5.939098972890967,3.5678955733804507,28.073215419894545],"position":[-11.954046345303636,8.566100930950796,33.803272776917595],"createdAt":"2026-12-21T04:03:42.326740","updatedAt":"2026-12-22T19:25:54.629206"}$jdata$::jsonb,
  'sketchfab',
  now()
FROM public.models_3d m
WHERE m.institution_id = '11111111-1111-1111-1111-111111111111'::uuid
  AND m.slug = 'vertebra-lombar-l3-3d'
ON CONFLICT (model_id, annotation_index) DO UPDATE SET
  sketchfab_uid = EXCLUDED.sketchfab_uid,
  annotation_uid = EXCLUDED.annotation_uid,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  eye = EXCLUDED.eye,
  target = EXCLUDED.target,
  position = EXCLUDED.position,
  images = EXCLUDED.images,
  raw_payload = EXCLUDED.raw_payload,
  source = EXCLUDED.source,
  synced_at = EXCLUDED.synced_at,
  updated_at = now();

INSERT INTO public.model_annotations (
  model_id, institution_id, sketchfab_uid, annotation_uid, annotation_index,
  title, description, eye, target, position, images, raw_payload, source, synced_at
)
SELECT
  m.id,
  '11111111-1111-1111-1111-111111111111'::uuid,
  '3e8712091868448999a63b288aa218b8',
  'bf438ffdfc0148839352a99587b9e8d1',
  3,
  'Apófisis acessoria izquierda',
  'Pequeña prominencia ósea situada en la cara posterior de la base de la apófisis transversa izquierda. Proporciona inserción a músculos profundos del dorso, entre ellos el músculo longísimo.',
  $jdata$[-23.71296844850098,45.51575893415463,29.91773746703184]$jdata$::jsonb,
  $jdata$[-1.8102336289407999,6.01976176427342,23.37846540755498]$jdata$::jsonb,
  $jdata$[-5.9656915825073,25.034078625215674,28.661028489531667]$jdata$::jsonb,
  $jdata$[{"uid":"3f23ca082d884a208d76155cbc508e37","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/bf438ffdfc0148839352a99587b9e8d1/3f23ca082d884a208d76155cbc508e37.jpeg","width":128,"height":128,"size":7377,"createdAt":"2026-12-22T19:25:54.676636","updatedAt":"2026-12-22T19:25:54.676647"}]$jdata$::jsonb,
  $jdata${"uid":"bf438ffdfc0148839352a99587b9e8d1","name":"Apófisis acessoria izquierda","content":{"raw":"Pequeña prominencia ósea situada en la cara posterior de la base de la apófisis transversa izquierda. Proporciona inserción a músculos profundos del dorso, entre ellos el músculo longísimo.","rendered":"<p>Pequeña prominencia ósea situada en la cara posterior de la base de la apófisis transversa izquierda. Proporciona inserción a músculos profundos del dorso, entre ellos el músculo longísimo.</p>"},"images":[{"uid":"3f23ca082d884a208d76155cbc508e37","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/bf438ffdfc0148839352a99587b9e8d1/3f23ca082d884a208d76155cbc508e37.jpeg","width":128,"height":128,"size":7377,"createdAt":"2026-12-22T19:25:54.676636","updatedAt":"2026-12-22T19:25:54.676647"}],"eye":[-23.71296844850098,45.51575893415463,29.91773746703184],"target":[-1.8102336289407999,6.01976176427342,23.37846540755498],"position":[-5.9656915825073,25.034078625215674,28.661028489531667],"createdAt":"2026-12-21T04:03:42.780339","updatedAt":"2026-12-22T19:25:54.668873"}$jdata$::jsonb,
  'sketchfab',
  now()
FROM public.models_3d m
WHERE m.institution_id = '11111111-1111-1111-1111-111111111111'::uuid
  AND m.slug = 'vertebra-lombar-l3-3d'
ON CONFLICT (model_id, annotation_index) DO UPDATE SET
  sketchfab_uid = EXCLUDED.sketchfab_uid,
  annotation_uid = EXCLUDED.annotation_uid,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  eye = EXCLUDED.eye,
  target = EXCLUDED.target,
  position = EXCLUDED.position,
  images = EXCLUDED.images,
  raw_payload = EXCLUDED.raw_payload,
  source = EXCLUDED.source,
  synced_at = EXCLUDED.synced_at,
  updated_at = now();

INSERT INTO public.model_annotations (
  model_id, institution_id, sketchfab_uid, annotation_uid, annotation_index,
  title, description, eye, target, position, images, raw_payload, source, synced_at
)
SELECT
  m.id,
  '11111111-1111-1111-1111-111111111111'::uuid,
  '3e8712091868448999a63b288aa218b8',
  'dd61652131b545958f95b8891e8ba966',
  4,
  'Carilla articular inferior izquierda',
  'Superficie articular convexa, orientada predominantemente hacia lateral. Se articula con la carilla articular superior izquierda de L4, contribuyendo a la movilidad y estabilidad vertebral.',
  $jdata$[-2.095900211271518,46.80792106141855,18.061645773019823]$jdata$::jsonb,
  $jdata$[-10.352855180246678,6.667502524679001,25.237548375201804]$jdata$::jsonb,
  $jdata$[-6.765533134675549,21.31475715674421,19.13241355816944]$jdata$::jsonb,
  $jdata$[{"uid":"f9dfaf02fe1b4d7982ca25a50c96d4d8","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/dd61652131b545958f95b8891e8ba966/f9dfaf02fe1b4d7982ca25a50c96d4d8.jpeg","width":128,"height":128,"size":6494,"createdAt":"2026-12-22T19:25:54.763362","updatedAt":"2026-12-22T19:25:54.763378"}]$jdata$::jsonb,
  $jdata${"uid":"dd61652131b545958f95b8891e8ba966","name":"Carilla articular inferior izquierda","content":{"raw":"Superficie articular convexa, orientada predominantemente hacia lateral. Se articula con la carilla articular superior izquierda de L4, contribuyendo a la movilidad y estabilidad vertebral.","rendered":"<p>Superficie articular convexa, orientada predominantemente hacia lateral. Se articula con la carilla articular superior izquierda de L4, contribuyendo a la movilidad y estabilidad vertebral.</p>"},"images":[{"uid":"f9dfaf02fe1b4d7982ca25a50c96d4d8","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/dd61652131b545958f95b8891e8ba966/f9dfaf02fe1b4d7982ca25a50c96d4d8.jpeg","width":128,"height":128,"size":6494,"createdAt":"2026-12-22T19:25:54.763362","updatedAt":"2026-12-22T19:25:54.763378"}],"eye":[-2.095900211271518,46.80792106141855,18.061645773019823],"target":[-10.352855180246678,6.667502524679001,25.237548375201804],"position":[-6.765533134675549,21.31475715674421,19.13241355816944],"createdAt":"2026-12-21T04:03:42.829472","updatedAt":"2026-12-22T19:25:54.750428"}$jdata$::jsonb,
  'sketchfab',
  now()
FROM public.models_3d m
WHERE m.institution_id = '11111111-1111-1111-1111-111111111111'::uuid
  AND m.slug = 'vertebra-lombar-l3-3d'
ON CONFLICT (model_id, annotation_index) DO UPDATE SET
  sketchfab_uid = EXCLUDED.sketchfab_uid,
  annotation_uid = EXCLUDED.annotation_uid,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  eye = EXCLUDED.eye,
  target = EXCLUDED.target,
  position = EXCLUDED.position,
  images = EXCLUDED.images,
  raw_payload = EXCLUDED.raw_payload,
  source = EXCLUDED.source,
  synced_at = EXCLUDED.synced_at,
  updated_at = now();

INSERT INTO public.model_annotations (
  model_id, institution_id, sketchfab_uid, annotation_uid, annotation_index,
  title, description, eye, target, position, images, raw_payload, source, synced_at
)
SELECT
  m.id,
  '11111111-1111-1111-1111-111111111111'::uuid,
  '3e8712091868448999a63b288aa218b8',
  'df4516bb6d4a48e49937121757f7a491',
  5,
  'Escotadura vertebral inferior izquierda',
  'Depresión profunda localizada en el borde inferior del pedículo izquierdo de L3. Junto con la escotadura superior de L4, contribuye a formar el foramen intervertebral L3-L4, por donde emerge el nervio espinal L3.',
  $jdata$[2.7813635830358674,39.80147228851653,18.250029398277288]$jdata$::jsonb,
  $jdata$[-6.168046982106102,10.247351181458923,32.924750110857815]$jdata$::jsonb,
  $jdata$[-0.7162726829574079,20.991930814713193,26.61105257747662]$jdata$::jsonb,
  $jdata$[{"uid":"30f36161b89f41c4bda281a7786b2383","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/df4516bb6d4a48e49937121757f7a491/30f36161b89f41c4bda281a7786b2383.jpeg","width":128,"height":128,"size":6784,"createdAt":"2026-12-22T19:25:54.621918","updatedAt":"2026-12-22T19:25:54.621928"}]$jdata$::jsonb,
  $jdata${"uid":"df4516bb6d4a48e49937121757f7a491","name":"Escotadura vertebral inferior izquierda","content":{"raw":"Depresión profunda localizada en el borde inferior del pedículo izquierdo de L3. Junto con la escotadura superior de L4, contribuye a formar el foramen intervertebral L3-L4, por donde emerge el nervio espinal L3.","rendered":"<p>Depresión profunda localizada en el borde inferior del pedículo izquierdo de L3. Junto con la escotadura superior de L4, contribuye a formar el foramen intervertebral L3-L4, por donde emerge el nervio espinal L3.</p>"},"images":[{"uid":"30f36161b89f41c4bda281a7786b2383","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/df4516bb6d4a48e49937121757f7a491/30f36161b89f41c4bda281a7786b2383.jpeg","width":128,"height":128,"size":6784,"createdAt":"2026-12-22T19:25:54.621918","updatedAt":"2026-12-22T19:25:54.621928"}],"eye":[2.7813635830358674,39.80147228851653,18.250029398277288],"target":[-6.168046982106102,10.247351181458923,32.924750110857815],"position":[-0.7162726829574079,20.991930814713193,26.61105257747662],"createdAt":"2026-12-21T04:03:42.327674","updatedAt":"2026-12-22T19:25:54.614328"}$jdata$::jsonb,
  'sketchfab',
  now()
FROM public.models_3d m
WHERE m.institution_id = '11111111-1111-1111-1111-111111111111'::uuid
  AND m.slug = 'vertebra-lombar-l3-3d'
ON CONFLICT (model_id, annotation_index) DO UPDATE SET
  sketchfab_uid = EXCLUDED.sketchfab_uid,
  annotation_uid = EXCLUDED.annotation_uid,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  eye = EXCLUDED.eye,
  target = EXCLUDED.target,
  position = EXCLUDED.position,
  images = EXCLUDED.images,
  raw_payload = EXCLUDED.raw_payload,
  source = EXCLUDED.source,
  synced_at = EXCLUDED.synced_at,
  updated_at = now();

INSERT INTO public.model_annotations (
  model_id, institution_id, sketchfab_uid, annotation_uid, annotation_index,
  title, description, eye, target, position, images, raw_payload, source, synced_at
)
SELECT
  m.id,
  '11111111-1111-1111-1111-111111111111'::uuid,
  '3e8712091868448999a63b288aa218b8',
  '0f8592c7f6874029994b9ee38dda12c4',
  6,
  'Cuerpo vertebral de L3',
  'Porción anterior, voluminosa y de contorno reniforme de la vértebra lumbar. Su función principal es soportar y transmitir las cargas axiales de la columna vertebral.',
  $jdata$[17.187690395702937,5.742981644297573,56.50041331286785]$jdata$::jsonb,
  $jdata$[-2.542396485705267,12.895414723936401,24.80471712705738]$jdata$::jsonb,
  $jdata$[-0.7599035521233709,4.852030833090895,34.659588910706624]$jdata$::jsonb,
  $jdata$[{"uid":"b989e424958947b582cfa6ad55688e97","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/0f8592c7f6874029994b9ee38dda12c4/b989e424958947b582cfa6ad55688e97.jpeg","width":128,"height":128,"size":6916,"createdAt":"2026-12-22T19:25:55.247070","updatedAt":"2026-12-22T19:25:55.247082"}]$jdata$::jsonb,
  $jdata${"uid":"0f8592c7f6874029994b9ee38dda12c4","name":"Cuerpo vertebral de L3","content":{"raw":"Porción anterior, voluminosa y de contorno reniforme de la vértebra lumbar. Su función principal es soportar y transmitir las cargas axiales de la columna vertebral.","rendered":"<p>Porción anterior, voluminosa y de contorno reniforme de la vértebra lumbar. Su función principal es soportar y transmitir las cargas axiales de la columna vertebral.</p>"},"images":[{"uid":"b989e424958947b582cfa6ad55688e97","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/0f8592c7f6874029994b9ee38dda12c4/b989e424958947b582cfa6ad55688e97.jpeg","width":128,"height":128,"size":6916,"createdAt":"2026-12-22T19:25:55.247070","updatedAt":"2026-12-22T19:25:55.247082"}],"eye":[17.187690395702937,5.742981644297573,56.50041331286785],"target":[-2.542396485705267,12.895414723936401,24.80471712705738],"position":[-0.7599035521233709,4.852030833090895,34.659588910706624],"createdAt":"2026-12-21T04:03:42.745220","updatedAt":"2026-12-22T19:25:55.240127"}$jdata$::jsonb,
  'sketchfab',
  now()
FROM public.models_3d m
WHERE m.institution_id = '11111111-1111-1111-1111-111111111111'::uuid
  AND m.slug = 'vertebra-lombar-l3-3d'
ON CONFLICT (model_id, annotation_index) DO UPDATE SET
  sketchfab_uid = EXCLUDED.sketchfab_uid,
  annotation_uid = EXCLUDED.annotation_uid,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  eye = EXCLUDED.eye,
  target = EXCLUDED.target,
  position = EXCLUDED.position,
  images = EXCLUDED.images,
  raw_payload = EXCLUDED.raw_payload,
  source = EXCLUDED.source,
  synced_at = EXCLUDED.synced_at,
  updated_at = now();

INSERT INTO public.model_annotations (
  model_id, institution_id, sketchfab_uid, annotation_uid, annotation_index,
  title, description, eye, target, position, images, raw_payload, source, synced_at
)
SELECT
  m.id,
  '11111111-1111-1111-1111-111111111111'::uuid,
  '3e8712091868448999a63b288aa218b8',
  '5b7fb7b5eba2417dbf907b2708a24793',
  7,
  'Lámina de la tercera vértebra lumbar izquierda',
  'Placa ósea ancha y resistente que se extiende desde la región posterolateral del arco vertebral hasta la base de la apófisis espinosa. Constituye parte de la pared posterior del conducto vertebral.',
  $jdata$[-23.921575521820127,45.11676212832254,30.964930795961813]$jdata$::jsonb,
  $jdata$[-4.711747315062404,13.50268570796744,24.724253290957744]$jdata$::jsonb,
  $jdata$[-9.943569313429999,17.816122061457758,25.49119867550861]$jdata$::jsonb,
  $jdata$[{"uid":"0912de1ba2724c96a655ccc637d6a13b","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/5b7fb7b5eba2417dbf907b2708a24793/0912de1ba2724c96a655ccc637d6a13b.jpeg","width":128,"height":128,"size":7530,"createdAt":"2026-12-22T19:25:54.609839","updatedAt":"2026-12-22T19:25:54.609854"}]$jdata$::jsonb,
  $jdata${"uid":"5b7fb7b5eba2417dbf907b2708a24793","name":"Lámina de la tercera vértebra lumbar izquierda","content":{"raw":"Placa ósea ancha y resistente que se extiende desde la región posterolateral del arco vertebral hasta la base de la apófisis espinosa. Constituye parte de la pared posterior del conducto vertebral.","rendered":"<p>Placa ósea ancha y resistente que se extiende desde la región posterolateral del arco vertebral hasta la base de la apófisis espinosa. Constituye parte de la pared posterior del conducto vertebral.</p>"},"images":[{"uid":"0912de1ba2724c96a655ccc637d6a13b","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/5b7fb7b5eba2417dbf907b2708a24793/0912de1ba2724c96a655ccc637d6a13b.jpeg","width":128,"height":128,"size":7530,"createdAt":"2026-12-22T19:25:54.609839","updatedAt":"2026-12-22T19:25:54.609854"}],"eye":[-23.921575521820127,45.11676212832254,30.964930795961813],"target":[-4.711747315062404,13.50268570796744,24.724253290957744],"position":[-9.943569313429999,17.816122061457758,25.49119867550861],"createdAt":"2026-12-21T04:03:42.691654","updatedAt":"2026-12-22T19:25:54.600739"}$jdata$::jsonb,
  'sketchfab',
  now()
FROM public.models_3d m
WHERE m.institution_id = '11111111-1111-1111-1111-111111111111'::uuid
  AND m.slug = 'vertebra-lombar-l3-3d'
ON CONFLICT (model_id, annotation_index) DO UPDATE SET
  sketchfab_uid = EXCLUDED.sketchfab_uid,
  annotation_uid = EXCLUDED.annotation_uid,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  eye = EXCLUDED.eye,
  target = EXCLUDED.target,
  position = EXCLUDED.position,
  images = EXCLUDED.images,
  raw_payload = EXCLUDED.raw_payload,
  source = EXCLUDED.source,
  synced_at = EXCLUDED.synced_at,
  updated_at = now();

INSERT INTO public.model_annotations (
  model_id, institution_id, sketchfab_uid, annotation_uid, annotation_index,
  title, description, eye, target, position, images, raw_payload, source, synced_at
)
SELECT
  m.id,
  '11111111-1111-1111-1111-111111111111'::uuid,
  '3e8712091868448999a63b288aa218b8',
  '3af960f9c6904c80a20b9713c53d9780',
  8,
  'Apófisis espinosa',
  'Proyección ósea posterior, gruesa, corta y de forma cuadrangular, característica de las vértebras lumbares. Proporciona inserción a músculos del dorso y a los ligamentos interespinosos y supraespinoso.',
  $jdata$[-32.70130807337418,37.25713825787912,39.81639396441124]$jdata$::jsonb,
  $jdata$[-12.367432870132241,17.168127151248626,27.164408542151527]$jdata$::jsonb,
  $jdata$[-21.47888377571473,19.501169297466298,26.281334724710273]$jdata$::jsonb,
  $jdata$[{"uid":"80b4dd4476c9403e81691b17014f53ef","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/3af960f9c6904c80a20b9713c53d9780/80b4dd4476c9403e81691b17014f53ef.jpeg","width":128,"height":128,"size":7395,"createdAt":"2026-12-22T19:25:54.668061","updatedAt":"2026-12-22T19:25:54.668071"}]$jdata$::jsonb,
  $jdata${"uid":"3af960f9c6904c80a20b9713c53d9780","name":"Apófisis espinosa","content":{"raw":"Proyección ósea posterior, gruesa, corta y de forma cuadrangular, característica de las vértebras lumbares. Proporciona inserción a músculos del dorso y a los ligamentos interespinosos y supraespinoso.","rendered":"<p>Proyección ósea posterior, gruesa, corta y de forma cuadrangular, característica de las vértebras lumbares. Proporciona inserción a músculos del dorso y a los ligamentos interespinosos y supraespinoso.</p>"},"images":[{"uid":"80b4dd4476c9403e81691b17014f53ef","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/3af960f9c6904c80a20b9713c53d9780/80b4dd4476c9403e81691b17014f53ef.jpeg","width":128,"height":128,"size":7395,"createdAt":"2026-12-22T19:25:54.668061","updatedAt":"2026-12-22T19:25:54.668071"}],"eye":[-32.70130807337418,37.25713825787912,39.81639396441124],"target":[-12.367432870132241,17.168127151248626,27.164408542151527],"position":[-21.47888377571473,19.501169297466298,26.281334724710273],"createdAt":"2026-12-21T04:03:42.840702","updatedAt":"2026-12-22T19:25:54.660236"}$jdata$::jsonb,
  'sketchfab',
  now()
FROM public.models_3d m
WHERE m.institution_id = '11111111-1111-1111-1111-111111111111'::uuid
  AND m.slug = 'vertebra-lombar-l3-3d'
ON CONFLICT (model_id, annotation_index) DO UPDATE SET
  sketchfab_uid = EXCLUDED.sketchfab_uid,
  annotation_uid = EXCLUDED.annotation_uid,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  eye = EXCLUDED.eye,
  target = EXCLUDED.target,
  position = EXCLUDED.position,
  images = EXCLUDED.images,
  raw_payload = EXCLUDED.raw_payload,
  source = EXCLUDED.source,
  synced_at = EXCLUDED.synced_at,
  updated_at = now();

INSERT INTO public.model_annotations (
  model_id, institution_id, sketchfab_uid, annotation_uid, annotation_index,
  title, description, eye, target, position, images, raw_payload, source, synced_at
)
SELECT
  m.id,
  '11111111-1111-1111-1111-111111111111'::uuid,
  '3e8712091868448999a63b288aa218b8',
  '1e699f70f1804553bf53c8a7db88ecc0',
  9,
  'Apófisis articular inferior izquierda',
  'Prolongación ósea que se dirige inferiormente desde el arco vertebral. Presenta una carilla articular que se une con la apófisis articular superior izquierda de L4.',
  $jdata$[-28.668062269928146,41.14665687650153,21.887501757946655]$jdata$::jsonb,
  $jdata$[-1.5962958694505187,9.992431626331225,26.938424382489877]$jdata$::jsonb,
  $jdata$[-9.904625347351807,21.59328262818913,19.657814871325023]$jdata$::jsonb,
  $jdata$[{"uid":"7a4a20efc95f4c7dbb86c1e446a65f65","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/1e699f70f1804553bf53c8a7db88ecc0/7a4a20efc95f4c7dbb86c1e446a65f65.jpeg","width":128,"height":128,"size":7093,"createdAt":"2026-12-22T19:25:54.630642","updatedAt":"2026-12-22T19:25:54.630652"}]$jdata$::jsonb,
  $jdata${"uid":"1e699f70f1804553bf53c8a7db88ecc0","name":"Apófisis articular inferior izquierda","content":{"raw":"Prolongación ósea que se dirige inferiormente desde el arco vertebral. Presenta una carilla articular que se une con la apófisis articular superior izquierda de L4.","rendered":"<p>Prolongación ósea que se dirige inferiormente desde el arco vertebral. Presenta una carilla articular que se une con la apófisis articular superior izquierda de L4.</p>"},"images":[{"uid":"7a4a20efc95f4c7dbb86c1e446a65f65","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/1e699f70f1804553bf53c8a7db88ecc0/7a4a20efc95f4c7dbb86c1e446a65f65.jpeg","width":128,"height":128,"size":7093,"createdAt":"2026-12-22T19:25:54.630642","updatedAt":"2026-12-22T19:25:54.630652"}],"eye":[-28.668062269928146,41.14665687650153,21.887501757946655],"target":[-1.5962958694505187,9.992431626331225,26.938424382489877],"position":[-9.904625347351807,21.59328262818913,19.657814871325023],"createdAt":"2026-12-21T04:03:42.780642","updatedAt":"2026-12-22T19:25:54.623373"}$jdata$::jsonb,
  'sketchfab',
  now()
FROM public.models_3d m
WHERE m.institution_id = '11111111-1111-1111-1111-111111111111'::uuid
  AND m.slug = 'vertebra-lombar-l3-3d'
ON CONFLICT (model_id, annotation_index) DO UPDATE SET
  sketchfab_uid = EXCLUDED.sketchfab_uid,
  annotation_uid = EXCLUDED.annotation_uid,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  eye = EXCLUDED.eye,
  target = EXCLUDED.target,
  position = EXCLUDED.position,
  images = EXCLUDED.images,
  raw_payload = EXCLUDED.raw_payload,
  source = EXCLUDED.source,
  synced_at = EXCLUDED.synced_at,
  updated_at = now();

INSERT INTO public.model_annotations (
  model_id, institution_id, sketchfab_uid, annotation_uid, annotation_index,
  title, description, eye, target, position, images, raw_payload, source, synced_at
)
SELECT
  m.id,
  '11111111-1111-1111-1111-111111111111'::uuid,
  '3e8712091868448999a63b288aa218b8',
  '33c44503b6b34e10a0859cb76dacb759',
  10,
  'Apófisis transversa izquierda (costiforme)',
  'Prolongación ósea lateral del arco vertebral, desarrollada principalmente a partir del elemento costal. Proporciona inserción musculoligamentosa y actúa como brazo de palanca durante los movimientos lumbares.',
  $jdata$[-11.95179177489382,40.77861610339023,33.867293574939445]$jdata$::jsonb,
  $jdata$[0.3445775584326595,5.914260943200462,24.952548387632426]$jdata$::jsonb,
  $jdata$[-3.0383222163842496,27.93241559644619,29.740304912713995]$jdata$::jsonb,
  $jdata$[{"uid":"aaad1c9ed403410c9990dbf252c4439b","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/33c44503b6b34e10a0859cb76dacb759/aaad1c9ed403410c9990dbf252c4439b.jpeg","width":128,"height":128,"size":7673,"createdAt":"2026-12-22T19:25:54.871894","updatedAt":"2026-12-22T19:25:54.871912"}]$jdata$::jsonb,
  $jdata${"uid":"33c44503b6b34e10a0859cb76dacb759","name":"Apófisis transversa izquierda (costiforme)","content":{"raw":"Prolongación ósea lateral del arco vertebral, desarrollada principalmente a partir del elemento costal. Proporciona inserción musculoligamentosa y actúa como brazo de palanca durante los movimientos lumbares.","rendered":"<p>Prolongación ósea lateral del arco vertebral, desarrollada principalmente a partir del elemento costal. Proporciona inserción musculoligamentosa y actúa como brazo de palanca durante los movimientos lumbares.</p>"},"images":[{"uid":"aaad1c9ed403410c9990dbf252c4439b","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/33c44503b6b34e10a0859cb76dacb759/aaad1c9ed403410c9990dbf252c4439b.jpeg","width":128,"height":128,"size":7673,"createdAt":"2026-12-22T19:25:54.871894","updatedAt":"2026-12-22T19:25:54.871912"}],"eye":[-11.95179177489382,40.77861610339023,33.867293574939445],"target":[0.3445775584326595,5.914260943200462,24.952548387632426],"position":[-3.0383222163842496,27.93241559644619,29.740304912713995],"createdAt":"2026-12-21T04:03:42.726358","updatedAt":"2026-12-22T19:25:54.858432"}$jdata$::jsonb,
  'sketchfab',
  now()
FROM public.models_3d m
WHERE m.institution_id = '11111111-1111-1111-1111-111111111111'::uuid
  AND m.slug = 'vertebra-lombar-l3-3d'
ON CONFLICT (model_id, annotation_index) DO UPDATE SET
  sketchfab_uid = EXCLUDED.sketchfab_uid,
  annotation_uid = EXCLUDED.annotation_uid,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  eye = EXCLUDED.eye,
  target = EXCLUDED.target,
  position = EXCLUDED.position,
  images = EXCLUDED.images,
  raw_payload = EXCLUDED.raw_payload,
  source = EXCLUDED.source,
  synced_at = EXCLUDED.synced_at,
  updated_at = now();

INSERT INTO public.model_annotations (
  model_id, institution_id, sketchfab_uid, annotation_uid, annotation_index,
  title, description, eye, target, position, images, raw_payload, source, synced_at
)
SELECT
  m.id,
  '11111111-1111-1111-1111-111111111111'::uuid,
  '3e8712091868448999a63b288aa218b8',
  '059f5e9e5aba42508d0256f1bdf03d1d',
  11,
  'Pedículo derecho',
  'Segmento óseo corto y robusto que une el cuerpo vertebral con los elementos posteriores del arco. Presenta escotaduras superior e inferior que contribuyen a formar los forámenes intervertebrales.',
  $jdata$[-5.509814658490728,-18.395933888428303,34.55856763444554]$jdata$::jsonb,
  $jdata$[-5.170871248839908,4.430288772116907,28.795864074228586]$jdata$::jsonb,
  $jdata$[-6.401161040958576,3.959122099306754,30.587530269542345]$jdata$::jsonb,
  $jdata$[{"uid":"99d42449b97e44ebb57b7f7b48dd877a","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/059f5e9e5aba42508d0256f1bdf03d1d/99d42449b97e44ebb57b7f7b48dd877a.jpeg","width":128,"height":128,"size":6735,"createdAt":"2026-12-22T19:25:54.761923","updatedAt":"2026-12-22T19:25:54.761940"}]$jdata$::jsonb,
  $jdata${"uid":"059f5e9e5aba42508d0256f1bdf03d1d","name":"Pedículo derecho","content":{"raw":"Segmento óseo corto y robusto que une el cuerpo vertebral con los elementos posteriores del arco. Presenta escotaduras superior e inferior que contribuyen a formar los forámenes intervertebrales.","rendered":"<p>Segmento óseo corto y robusto que une el cuerpo vertebral con los elementos posteriores del arco. Presenta escotaduras superior e inferior que contribuyen a formar los forámenes intervertebrales.</p>"},"images":[{"uid":"99d42449b97e44ebb57b7f7b48dd877a","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/059f5e9e5aba42508d0256f1bdf03d1d/99d42449b97e44ebb57b7f7b48dd877a.jpeg","width":128,"height":128,"size":6735,"createdAt":"2026-12-22T19:25:54.761923","updatedAt":"2026-12-22T19:25:54.761940"}],"eye":[-5.509814658490728,-18.395933888428303,34.55856763444554],"target":[-5.170871248839908,4.430288772116907,28.795864074228586],"position":[-6.401161040958576,3.959122099306754,30.587530269542345],"createdAt":"2026-12-21T04:03:42.782952","updatedAt":"2026-12-22T19:25:54.749062"}$jdata$::jsonb,
  'sketchfab',
  now()
FROM public.models_3d m
WHERE m.institution_id = '11111111-1111-1111-1111-111111111111'::uuid
  AND m.slug = 'vertebra-lombar-l3-3d'
ON CONFLICT (model_id, annotation_index) DO UPDATE SET
  sketchfab_uid = EXCLUDED.sketchfab_uid,
  annotation_uid = EXCLUDED.annotation_uid,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  eye = EXCLUDED.eye,
  target = EXCLUDED.target,
  position = EXCLUDED.position,
  images = EXCLUDED.images,
  raw_payload = EXCLUDED.raw_payload,
  source = EXCLUDED.source,
  synced_at = EXCLUDED.synced_at,
  updated_at = now();

INSERT INTO public.model_annotations (
  model_id, institution_id, sketchfab_uid, annotation_uid, annotation_index,
  title, description, eye, target, position, images, raw_payload, source, synced_at
)
SELECT
  m.id,
  '11111111-1111-1111-1111-111111111111'::uuid,
  '3e8712091868448999a63b288aa218b8',
  '7233f6d0d76d4f97a56553bdb737c311',
  12,
  'Foramen vertebral',
  'Abertura de contorno aproximadamente triangular, delimitada por el cuerpo y el arco vertebral. A nivel de L3, forma parte del conducto vertebral, que contiene las raíces nerviosas de la cauda equina y el filum terminale.',
  $jdata$[-5.614429882321775,12.253820971696486,53.48599211642481]$jdata$::jsonb,
  $jdata$[-5.190580553709813,12.09292901377404,24.626629097965797]$jdata$::jsonb,
  $jdata$[-4.31053003173174,14.130623578501151,21.12699025865521]$jdata$::jsonb,
  $jdata$[{"uid":"9fcc6378b7f24007b1f3f6179eebbd05","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/7233f6d0d76d4f97a56553bdb737c311/9fcc6378b7f24007b1f3f6179eebbd05.jpeg","width":128,"height":128,"size":7301,"createdAt":"2026-12-22T19:25:54.744005","updatedAt":"2026-12-22T19:25:54.744016"}]$jdata$::jsonb,
  $jdata${"uid":"7233f6d0d76d4f97a56553bdb737c311","name":"Foramen vertebral","content":{"raw":"Abertura de contorno aproximadamente triangular, delimitada por el cuerpo y el arco vertebral. A nivel de L3, forma parte del conducto vertebral, que contiene las raíces nerviosas de la cauda equina y el filum terminale.","rendered":"<p>Abertura de contorno aproximadamente triangular, delimitada por el cuerpo y el arco vertebral. A nivel de L3, forma parte del conducto vertebral, que contiene las raíces nerviosas de la cauda equina y el filum terminale.</p>"},"images":[{"uid":"9fcc6378b7f24007b1f3f6179eebbd05","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/7233f6d0d76d4f97a56553bdb737c311/9fcc6378b7f24007b1f3f6179eebbd05.jpeg","width":128,"height":128,"size":7301,"createdAt":"2026-12-22T19:25:54.744005","updatedAt":"2026-12-22T19:25:54.744016"}],"eye":[-5.614429882321775,12.253820971696486,53.48599211642481],"target":[-5.190580553709813,12.09292901377404,24.626629097965797],"position":[-4.31053003173174,14.130623578501151,21.12699025865521],"createdAt":"2026-12-21T04:03:42.717893","updatedAt":"2026-12-22T19:25:54.736749"}$jdata$::jsonb,
  'sketchfab',
  now()
FROM public.models_3d m
WHERE m.institution_id = '11111111-1111-1111-1111-111111111111'::uuid
  AND m.slug = 'vertebra-lombar-l3-3d'
ON CONFLICT (model_id, annotation_index) DO UPDATE SET
  sketchfab_uid = EXCLUDED.sketchfab_uid,
  annotation_uid = EXCLUDED.annotation_uid,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  eye = EXCLUDED.eye,
  target = EXCLUDED.target,
  position = EXCLUDED.position,
  images = EXCLUDED.images,
  raw_payload = EXCLUDED.raw_payload,
  source = EXCLUDED.source,
  synced_at = EXCLUDED.synced_at,
  updated_at = now();

INSERT INTO public.model_annotations (
  model_id, institution_id, sketchfab_uid, annotation_uid, annotation_index,
  title, description, eye, target, position, images, raw_payload, source, synced_at
)
SELECT
  m.id,
  '11111111-1111-1111-1111-111111111111'::uuid,
  '3e8712091868448999a63b288aa218b8',
  '2a6c31a19a694be6a98a83dcbf9b2374',
  13,
  'Epífisis anular superior',
  'Reborde óseo periférico de la cara superior del cuerpo vertebral, derivado de un centro secundario de osificación. Proporciona anclaje a las fibras periféricas del anillo fibroso del disco intervertebral L2-L3.',
  $jdata$[27.46173783583093,13.115569210294595,39.58278697198978]$jdata$::jsonb,
  $jdata$[-4.208320824997531,12.318197617091158,25.497630871499222]$jdata$::jsonb,
  $jdata$[11.934536185742783,11.09998078631019,35.05774563834173]$jdata$::jsonb,
  $jdata$[{"uid":"bd040978b9f3440698bc2b6eacc1c4db","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/2a6c31a19a694be6a98a83dcbf9b2374/bd040978b9f3440698bc2b6eacc1c4db.jpeg","width":128,"height":128,"size":6940,"createdAt":"2026-12-22T19:25:54.907705","updatedAt":"2026-12-22T19:25:54.907720"}]$jdata$::jsonb,
  $jdata${"uid":"2a6c31a19a694be6a98a83dcbf9b2374","name":"Epífisis anular superior","content":{"raw":"Reborde óseo periférico de la cara superior del cuerpo vertebral, derivado de un centro secundario de osificación. Proporciona anclaje a las fibras periféricas del anillo fibroso del disco intervertebral L2-L3.","rendered":"<p>Reborde óseo periférico de la cara superior del cuerpo vertebral, derivado de un centro secundario de osificación. Proporciona anclaje a las fibras periféricas del anillo fibroso del disco intervertebral L2-L3.</p>"},"images":[{"uid":"bd040978b9f3440698bc2b6eacc1c4db","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/2a6c31a19a694be6a98a83dcbf9b2374/bd040978b9f3440698bc2b6eacc1c4db.jpeg","width":128,"height":128,"size":6940,"createdAt":"2026-12-22T19:25:54.907705","updatedAt":"2026-12-22T19:25:54.907720"}],"eye":[27.46173783583093,13.115569210294595,39.58278697198978],"target":[-4.208320824997531,12.318197617091158,25.497630871499222],"position":[11.934536185742783,11.09998078631019,35.05774563834173],"createdAt":"2026-12-21T04:03:42.752255","updatedAt":"2026-12-22T19:25:54.901899"}$jdata$::jsonb,
  'sketchfab',
  now()
FROM public.models_3d m
WHERE m.institution_id = '11111111-1111-1111-1111-111111111111'::uuid
  AND m.slug = 'vertebra-lombar-l3-3d'
ON CONFLICT (model_id, annotation_index) DO UPDATE SET
  sketchfab_uid = EXCLUDED.sketchfab_uid,
  annotation_uid = EXCLUDED.annotation_uid,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  eye = EXCLUDED.eye,
  target = EXCLUDED.target,
  position = EXCLUDED.position,
  images = EXCLUDED.images,
  raw_payload = EXCLUDED.raw_payload,
  source = EXCLUDED.source,
  synced_at = EXCLUDED.synced_at,
  updated_at = now();

INSERT INTO public.model_annotations (
  model_id, institution_id, sketchfab_uid, annotation_uid, annotation_index,
  title, description, eye, target, position, images, raw_payload, source, synced_at
)
SELECT
  m.id,
  '11111111-1111-1111-1111-111111111111'::uuid,
  '3e8712091868448999a63b288aa218b8',
  '372079195bd641a49b25ccd21fa1e8dc',
  14,
  'Epífisis anular inferior',
  'Reborde óseo periférico de la cara inferior del cuerpo vertebral, derivado de un centro secundario de osificación. Proporciona anclaje a las fibras periféricas del anillo fibroso del disco intervertebral L3-L4.',
  $jdata$[31.267519778966165,15.588740622049189,25.796569660992965]$jdata$::jsonb,
  $jdata$[-0.19728199010274355,12.596760878688155,28.169163557504653]$jdata$::jsonb,
  $jdata$[13.941794202658503,11.728678200296184,22.369422455359665]$jdata$::jsonb,
  $jdata$[{"uid":"eeeec222592949fea426da64c943ba44","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/372079195bd641a49b25ccd21fa1e8dc/eeeec222592949fea426da64c943ba44.jpeg","width":128,"height":128,"size":7014,"createdAt":"2026-12-22T19:25:54.769072","updatedAt":"2026-12-22T19:25:54.769085"}]$jdata$::jsonb,
  $jdata${"uid":"372079195bd641a49b25ccd21fa1e8dc","name":"Epífisis anular inferior","content":{"raw":"Reborde óseo periférico de la cara inferior del cuerpo vertebral, derivado de un centro secundario de osificación. Proporciona anclaje a las fibras periféricas del anillo fibroso del disco intervertebral L3-L4.","rendered":"<p>Reborde óseo periférico de la cara inferior del cuerpo vertebral, derivado de un centro secundario de osificación. Proporciona anclaje a las fibras periféricas del anillo fibroso del disco intervertebral L3-L4.</p>"},"images":[{"uid":"eeeec222592949fea426da64c943ba44","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/372079195bd641a49b25ccd21fa1e8dc/eeeec222592949fea426da64c943ba44.jpeg","width":128,"height":128,"size":7014,"createdAt":"2026-12-22T19:25:54.769072","updatedAt":"2026-12-22T19:25:54.769085"}],"eye":[31.267519778966165,15.588740622049189,25.796569660992965],"target":[-0.19728199010274355,12.596760878688155,28.169163557504653],"position":[13.941794202658503,11.728678200296184,22.369422455359665],"createdAt":"2026-12-21T04:03:42.730627","updatedAt":"2026-12-22T19:25:54.760738"}$jdata$::jsonb,
  'sketchfab',
  now()
FROM public.models_3d m
WHERE m.institution_id = '11111111-1111-1111-1111-111111111111'::uuid
  AND m.slug = 'vertebra-lombar-l3-3d'
ON CONFLICT (model_id, annotation_index) DO UPDATE SET
  sketchfab_uid = EXCLUDED.sketchfab_uid,
  annotation_uid = EXCLUDED.annotation_uid,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  eye = EXCLUDED.eye,
  target = EXCLUDED.target,
  position = EXCLUDED.position,
  images = EXCLUDED.images,
  raw_payload = EXCLUDED.raw_payload,
  source = EXCLUDED.source,
  synced_at = EXCLUDED.synced_at,
  updated_at = now();

INSERT INTO public.model_annotations (
  model_id, institution_id, sketchfab_uid, annotation_uid, annotation_index,
  title, description, eye, target, position, images, raw_payload, source, synced_at
)
SELECT
  m.id,
  '11111111-1111-1111-1111-111111111111'::uuid,
  '3e8712091868448999a63b288aa218b8',
  'f8f0e79ab77c466fb25b4ebb23d089fc',
  15,
  'Cara intervertebral superior',
  'Superficie superior del cuerpo vertebral de L3, relacionada con el disco intervertebral L2-L3 mediante la placa terminal cartilaginosa. Participa en la transmisión y distribución de las cargas vertebrales.',
  $jdata$[16.075055299642266,7.062924006761445,49.36192321735352]$jdata$::jsonb,
  $jdata$[-2.4480072089659353,13.046022556049207,20.687661667015714]$jdata$::jsonb,
  $jdata$[6.2419327481174385,8.301519895081373,35.05902728401023]$jdata$::jsonb,
  $jdata$[{"uid":"ddfcf10bc99e47cf9268eac00c469fe7","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/f8f0e79ab77c466fb25b4ebb23d089fc/ddfcf10bc99e47cf9268eac00c469fe7.jpeg","width":128,"height":128,"size":6437,"createdAt":"2026-12-22T19:25:54.643082","updatedAt":"2026-12-22T19:25:54.643092"}]$jdata$::jsonb,
  $jdata${"uid":"f8f0e79ab77c466fb25b4ebb23d089fc","name":"Cara intervertebral superior","content":{"raw":"Superficie superior del cuerpo vertebral de L3, relacionada con el disco intervertebral L2-L3 mediante la placa terminal cartilaginosa. Participa en la transmisión y distribución de las cargas vertebrales.","rendered":"<p>Superficie superior del cuerpo vertebral de L3, relacionada con el disco intervertebral L2-L3 mediante la placa terminal cartilaginosa. Participa en la transmisión y distribución de las cargas vertebrales.</p>"},"images":[{"uid":"ddfcf10bc99e47cf9268eac00c469fe7","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/f8f0e79ab77c466fb25b4ebb23d089fc/ddfcf10bc99e47cf9268eac00c469fe7.jpeg","width":128,"height":128,"size":6437,"createdAt":"2026-12-22T19:25:54.643082","updatedAt":"2026-12-22T19:25:54.643092"}],"eye":[16.075055299642266,7.062924006761445,49.36192321735352],"target":[-2.4480072089659353,13.046022556049207,20.687661667015714],"position":[6.2419327481174385,8.301519895081373,35.05902728401023],"createdAt":"2026-12-21T04:03:42.702499","updatedAt":"2026-12-22T19:25:54.635127"}$jdata$::jsonb,
  'sketchfab',
  now()
FROM public.models_3d m
WHERE m.institution_id = '11111111-1111-1111-1111-111111111111'::uuid
  AND m.slug = 'vertebra-lombar-l3-3d'
ON CONFLICT (model_id, annotation_index) DO UPDATE SET
  sketchfab_uid = EXCLUDED.sketchfab_uid,
  annotation_uid = EXCLUDED.annotation_uid,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  eye = EXCLUDED.eye,
  target = EXCLUDED.target,
  position = EXCLUDED.position,
  images = EXCLUDED.images,
  raw_payload = EXCLUDED.raw_payload,
  source = EXCLUDED.source,
  synced_at = EXCLUDED.synced_at,
  updated_at = now();

INSERT INTO public.model_annotations (
  model_id, institution_id, sketchfab_uid, annotation_uid, annotation_index,
  title, description, eye, target, position, images, raw_payload, source, synced_at
)
SELECT
  m.id,
  '11111111-1111-1111-1111-111111111111'::uuid,
  '3e8712091868448999a63b288aa218b8',
  '6fd99dc560fd428f9747a51b79b88a61',
  16,
  'Arco vertebral de la tercera vértebra lumbar',
  'Estructura ósea posterior formada por dos pedículos y dos láminas. Junto con el cuerpo vertebral, delimita el foramen vertebral y proporciona soporte a las apófisis vertebrales.',
  $jdata$[-18.26611959102295,19.303421021930653,45.746324058013556]$jdata$::jsonb,
  $jdata$[1.138005317967847,9.98129162235783,22.629175103089082]$jdata$::jsonb,
  $jdata$[-6.445483481235572,17.066585651510927,30.758860170099517]$jdata$::jsonb,
  $jdata$[{"uid":"9af1d023c9424075a88e6fdea5c06fff","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/6fd99dc560fd428f9747a51b79b88a61/9af1d023c9424075a88e6fdea5c06fff.jpeg","width":128,"height":128,"size":7530,"createdAt":"2026-12-22T19:25:54.673826","updatedAt":"2026-12-22T19:25:54.673836"}]$jdata$::jsonb,
  $jdata${"uid":"6fd99dc560fd428f9747a51b79b88a61","name":"Arco vertebral de la tercera vértebra lumbar","content":{"raw":"Estructura ósea posterior formada por dos pedículos y dos láminas. Junto con el cuerpo vertebral, delimita el foramen vertebral y proporciona soporte a las apófisis vertebrales.","rendered":"<p>Estructura ósea posterior formada por dos pedículos y dos láminas. Junto con el cuerpo vertebral, delimita el foramen vertebral y proporciona soporte a las apófisis vertebrales.</p>"},"images":[{"uid":"9af1d023c9424075a88e6fdea5c06fff","url":"https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/46238579cd014e688af91dfd0ff38dcb/hotspots/6fd99dc560fd428f9747a51b79b88a61/9af1d023c9424075a88e6fdea5c06fff.jpeg","width":128,"height":128,"size":7530,"createdAt":"2026-12-22T19:25:54.673826","updatedAt":"2026-12-22T19:25:54.673836"}],"eye":[-18.26611959102295,19.303421021930653,45.746324058013556],"target":[1.138005317967847,9.98129162235783,22.629175103089082],"position":[-6.445483481235572,17.066585651510927,30.758860170099517],"createdAt":"2026-12-21T04:03:42.799203","updatedAt":"2026-12-22T19:25:54.666275"}$jdata$::jsonb,
  'sketchfab',
  now()
FROM public.models_3d m
WHERE m.institution_id = '11111111-1111-1111-1111-111111111111'::uuid
  AND m.slug = 'vertebra-lombar-l3-3d'
ON CONFLICT (model_id, annotation_index) DO UPDATE SET
  sketchfab_uid = EXCLUDED.sketchfab_uid,
  annotation_uid = EXCLUDED.annotation_uid,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  eye = EXCLUDED.eye,
  target = EXCLUDED.target,
  position = EXCLUDED.position,
  images = EXCLUDED.images,
  raw_payload = EXCLUDED.raw_payload,
  source = EXCLUDED.source,
  synced_at = EXCLUDED.synced_at,
  updated_at = now();

COMMIT;
