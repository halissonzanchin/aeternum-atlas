# AEB-GOV-CATALOG-THUMBNAIL-001 — Padrão Permanente de Miniaturas Reais do Catálogo 3D

| Campo | Valor |
|---|---|
| Identificador | `AEB-GOV-CATALOG-THUMBNAIL-001` |
| Status | `PERMANENT_EXECUTIVE_STANDARD` |
| Vigência | `2026-12-28` (permanente) |
| Caminho canônico (SSOT) | `docs/governance/AEB-GOV-CATALOG-THUMBNAIL-001_REAL_CADAVERIC_THUMBNAIL_STANDARD.md` |
| Espelho operacional no host | `C:\AeternumEngineering\Reports\AEB-GOV-CATALOG-THUMBNAIL-001_REAL_CADAVERIC_THUMBNAIL_STANDARD.md` |
| Migration de referência | `supabase/migrations/20261228222014_aa_3d_catalog_real_thumbnails_standard.sql` |
| Regime comercial | `STOP_GATE_COMERCIAL = ACTIVE` |

---

## 1. Requisito Obrigatório

Para a homologação e disponibilização de qualquer modelo anatômico tridimensional futuro na plataforma **Aeternum Atlas**, é obrigatória a existência de uma **miniatura real representativa da própria peça cadavérica digitalizada**. Placeholders tipográficos ou genéricos não atendem ao padrão de homologação do catálogo.

## 2. Padrão Preferencial de Imagem

- **Resolução:** `1024 × 576` pixels.
- **Proporção:** `16:9`.
- **Formato:** `JPEG` ou `WebP`.
- **Fundo:** fundo neutro escuro.
- **Correspondência anatômica:** correspondência exata com o modelo 3D original (extraída preferencialmente do UID oficial do Sketchfab via API v3 `thumbnails.images`).
- **Validação obrigatória pré-implantação:**
  - HTTP `200` com `Content-Type` `image/jpeg` ou `image/webp`.
  - Integridade verificada por hash `SHA-256` e inspeção visual da correspondência anatômica.

## 3. Fonte Única da Verdade e Preservação de Layout

- O campo `public.models_3d.thumbnail_url` no **Supabase** permanece como **SSOT** canônica.
- Metadados em `src/data/localModels.js` devem permanecer reconciliados apenas como enriquecimento de apresentação (`remoteModel.thumbnailUrl || localMeta.thumbnailUrl`), nunca como autorização fail-open.
- O layout existente de `ModelCard.jsx` (dimensões, bordas, identidade visual, botões, badges de disponibilidade e informações acadêmicas) deve ser integralmente preservado.

## 4. Registro de Padronização Aplicada (5/5 Modelos)

| Modelo (`slug`) | Sketchfab UID | Status | Padrão |
|---|---|---|---|
| `corte-sagital-cranio-humano-superficial` | `0145e302fd94453c8f7fb2817e45060e` | `active` | `1024×576`, `image/jpeg`, HTTP `200` |
| `corte-sagital-sistema-reprodutor-feminino` | `1c8dbfa7ba8846afa3b4ef058df36753` | `active` | `1024×576`, `image/jpeg`, HTTP `200` |
| `coracao-humano-superficial` | `d527b406b0dc430e888d0d016c02528a` | `active` | `1024×576`, `image/jpeg`, HTTP `200` |
| `esterno-humano-3d` | `b2f053a9437946fe9b9acaa142cb3ab7` | `draft` | `1024×576`, `image/jpeg`, HTTP `200` |
| `vertebra-lombar-l3-3d` | `3e8712091868448999a63b288aa218b8` | `draft` | `1024×576`, `image/jpeg`, HTTP `200` |

## 5. Reversão Não Destrutiva

O rollback oficial em `docs/migrations/aa_3d_catalog_real_thumbnails_rollback.sql` executa exclusivamente `UPDATE` condicionado à URL exata gravada pela migration `20261228222014`, sem `DELETE` e sem sobrescrever atualizações legítimas posteriores.
