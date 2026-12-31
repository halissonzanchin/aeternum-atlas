export const CRANIAL_MODEL_SLUG = "corte-sagital-cranio-humano-superficial";
export const FEMALE_REPRODUCTIVE_MODEL_SLUG = "corte-sagital-sistema-reprodutor-feminino";
export const HEART_MODEL_SLUG = "coracao-humano-superficial";
export const HEART_EDICAO_MORGUE_SLUG = "coracao-edicao-morgue";
export const HEART_CANONICAL_UUID = "abb93126-c9be-4938-8eca-161f56864781";
export const STERNUM_MODEL_SLUG = "esterno-humano-3d";
export const LUMBAR_L3_MODEL_SLUG = "vertebra-lombar-l3-3d";

const cranialKeywords = [
  "corte sagital",
  "crânio",
  "humano",
  "encéfalo",
  "cérebro",
  "anatomia da cabeça",
  "neuroanatomia",
  "sistema nervoso central",
  "meninges"
];

const femaleStructures = [];
const femaleKeywords = [
  "corte sagital feminino",
  "sistema reprodutor feminino",
  "útero",
  "vagina",
  "cérvix",
  "pelvis feminina",
  "aparelho reprodutor feminino",
  "ginecologia",
  "anatomia pélvica",
  "pelvis",
  "útero em corte sagital",
  "Douglas",
  "vejiga",
  "recto"
];

const heartKeywords = [
  "coração",
  "heart",
  "sistema cardiovascular",
  "morgue",
  "peça cadavérica",
  "ventrículo",
  "átrio",
  "vasos da base",
  "aorta",
  "anatomia cardíaca"
];

const sternumKeywords = [
  "esterno",
  "esternón",
  "sternum",
  "brustbein",
  "osteologia",
  "esqueleto axial",
  "osso plano",
  "tórax",
  "manúbrio esternal",
  "ângulo esternal",
  "ângulo de louis",
  "incisura jugular",
  "processo xifoide"
];

const lumbarL3Keywords = [
  "terceira vértebra lombar (l3)",
  "tercera vértebra lumbar (l3)",
  "third lumbar vertebra (l3)",
  "dritter lendenwirbel (l3)",
  "vertebra lumbalis iii",
  "vértebra lombar l3",
  "osteologia",
  "esqueleto axial",
  "osso irregular",
  "coluna vertebral lombar"
];

export const LOCAL_MODELS = [
  {
    id: CRANIAL_MODEL_SLUG,
    slug: CRANIAL_MODEL_SLUG,
    institutionId: "",
    institution_id: "",
    title: "Corte Sagital do Crânio Humano — Modelo Superficial 3D",
    shortTitle: "Crânio Humano",
    description: "Modelo anatômico em corte sagital do crânio humano focando no encéfalo e estruturas superficiais, desenvolvido para o estudo de neuroanatomia.",
    overview: "O modelo de Corte Sagital do Crânio Humano exibe as relações anatômicas entre a calvária, o encéfalo e as meninges em visão sagital.",
    category: "Cabeça e Pescoço",
    region: "Cabeça",
    system: "Sistema Nervoso",
    anatomical_system: "Sistema Nervoso Central",
    anatomical_region: "Cabeça",
    level: "Institucional",
    type: "MODELO 3D INTERATIVO",
    viewerType: "sketchfab",
    viewerEngine: "sketchfab",
    defaultViewerEngine: "sketchfab",
    embedProvider: "sketchfab",
    embedUrl: "https://sketchfab.com/models/0145e302fd94453c8f7fb2817e45060e/embed",
    externalViewerLabel: "Sketchfab Embed",
    coverImageUrl: "https://media.sketchfab.com/models/0145e302fd94453c8f7fb2817e45060e/thumbnails/daf83b082a614aa3835e086f886e8c94/1ee2158708314f0387bd4651f22c003c.jpeg",
    thumbnailUrl: "https://media.sketchfab.com/models/0145e302fd94453c8f7fb2817e45060e/thumbnails/daf83b082a614aa3835e086f886e8c94/1ee2158708314f0387bd4651f22c003c.jpeg",
    sketchfabUrl: "https://sketchfab.com/models/0145e302fd94453c8f7fb2817e45060e",
    sketchfabEmbedUrl: "https://sketchfab.com/models/0145e302fd94453c8f7fb2817e45060e/embed",
    sketchfabUid: "0145e302fd94453c8f7fb2817e45060e",
    externalUrl: "",
    estimatedStudyTime: "30 min",
    author: "Aeternum Atlas",
    provider: "sketchfab",
    status: "active",
    isActive: true,
    accessCount: 0,
    progressPercent: 0,
    objectives: [
      "Identificar o encéfalo em corte mediano.",
      "Compreender a disposição das meninges.",
      "Analisar o tronco encefálico e o cerebelo."
    ],
    structures: [],
    relatedStructures: [],
    clinicalCorrelations: [
      "Traumatismo cranioencefálico",
      "Hemorragias intracranianas",
      "Tumores cerebrais"
    ],
    studyGuide: [
      "Observe o telencéfalo e seus sulcos.",
      "Localize o corpo caloso.",
      "Identifique o diencéfalo e o tronco encefálico."
    ],
    reference: "Aeternum Atlas",
    references: ["Netter Atlas de Anatomia Humana"],
    tags: ["Sistema Nervoso", "Crânio", "Cérebro", ...cranialKeywords],
    keywords: cranialKeywords,
    anatomicalQuizTitle: "Simulado Anatômico - Crânio",
    anatomicalQuizDescription: "Prática interativa de neuroanatomia.",
    anatomicalQuizTimeLimitSeconds: 600,
    theoreticalQuizKey: "cranio-sagital",
    createdAt: "2026-05-25T00:00:00.000Z"
  },
  {
    id: FEMALE_REPRODUCTIVE_MODEL_SLUG,
    slug: FEMALE_REPRODUCTIVE_MODEL_SLUG,
    institutionId: "",
    institution_id: "",
    title: "Corte Sagital do Sistema Reprodutor Feminino — Modelo 3D",
    shortTitle: "Sistema Reprodutor Feminino",
    description: "Modelo anatômico tridimensional em corte sagital do sistema reprodutor feminino, voltado ao estudo das relações pélvicas, órgãos internos, estruturas de suporte e organização topográfica em plano mediano.",
    overview: "O modelo Corte Sagital do Sistema Reprodutor Feminino permite observar as principais estruturas da pelve feminina e suas relações topográficas em uma perspectiva anatômica profunda.",
    category: "Sistema Reprodutor Feminino",
    region: "Pelve e Períneo",
    system: "Sistema Reprodutor Feminino",
    anatomical_system: "Sistema Reprodutor Feminino",
    anatomical_region: "Pelve e Períneo",
    level: "Institucional",
    type: "MODELO 3D INTERATIVO",
    viewerType: "sketchfab",
    viewerEngine: "sketchfab",
    defaultViewerEngine: "sketchfab",
    embedProvider: "sketchfab",
    externalViewerLabel: "Sketchfab Embed",
    coverImageUrl: "https://media.sketchfab.com/models/1c8dbfa7ba8846afa3b4ef058df36753/thumbnails/1677621c535a4d69843214a14e289e07/3503764b1250475189fd9742266a7589.jpeg",
    thumbnailUrl: "https://media.sketchfab.com/models/1c8dbfa7ba8846afa3b4ef058df36753/thumbnails/1677621c535a4d69843214a14e289e07/3503764b1250475189fd9742266a7589.jpeg",
    sketchfabUrl: "https://sketchfab.com/3d-models/corte-sagital-sistema-reprodutor-femenino-1c8dbfa7ba8846afa3b4ef058df36753",
    sketchfabEmbedUrl: "https://sketchfab.com/models/1c8dbfa7ba8846afa3b4ef058df36753/embed",
    embedUrl: "https://sketchfab.com/models/1c8dbfa7ba8846afa3b4ef058df36753/embed",
    externalUrl: "https://sketchfab.com/3d-models/corte-sagital-sistema-reprodutor-femenino-1c8dbfa7ba8846afa3b4ef058df36753",
    sketchfabTitle: "Corte Sagital Sistema Reprodutor Femenino",
    sketchfabUid: "1c8dbfa7ba8846afa3b4ef058df36753",
    estimatedStudyTime: "35 min",
    author: "Aeternum Atlas - Ecossistema SAAS Educacional",
    provider: "sketchfab",
    status: "active",
    isActive: true,
    accessCount: 0,
    progressPercent: 0,
    objectives: [
      "Identificar as principais estruturas anatômicas do sistema reprodutor feminino em corte sagital.",
      "Compreender a relação topográfica entre útero, bexiga urinária e reto.",
      "Reconhecer as porções anatômicas do útero e do canal vaginal.",
      "Analisar a disposição dos órgãos pélvicos femininos.",
      "Relacionar a anatomia descritiva com aplicações clínicas ginecológicas e obstétricas.",
      "Favorecer o raciocínio espacial tridimensional."
    ],
    structures: [],
    relatedStructures: [],
    clinicalCorrelations: [
      "Exploração ginecológica",
      "Anatomia obstétrica",
      "Fundo de saco de Douglas",
      "Relação útero-bexiga-reto",
      "Suporte do assoalho pélvico"
    ],
    studyGuide: [
      "Observe primeiro a relação anteroposterior entre púbis, bexiga, útero, vagina, reto e sacro.",
      "Localize o útero e diferencie fundo, corpo, cavidade uterina, cérvix e canal cervical.",
      "Compare a posição da bexiga urinária com a parede anterior do útero e a uretra feminina.",
      "Identifique a vagina e sua relação com a uretra pela frente e o reto por trás.",
      "Reconheça os fundos de saco vesicouterino e retouterino como recessos peritoneais chaves.",
      "Integre as referências ósseas púbis, sacro e cóccix para compreender a orientação pélvica."
    ],
    reference: "Modelo anatômico 3D. Autoria: Aeternum Atlas - Ecossistema SAAS Educacional.",
    references: [
      "Netter Atlas de Anatomia Humana",
      "Schünke - Prometheus Atlas de Anatomia",
      "Gray's Anatomy",
      "Guanabara Koogan"
    ],
    tags: ["Sistema Reprodutor Feminino", "Pelve Feminina", "Corte Sagital", ...femaleKeywords],
    keywords: femaleKeywords,
    anatomicalQuizTitle: "Simulado Anatômico - Corte Sagital Sistema Reprodutor Feminino",
    anatomicalQuizDescription: "Prática interativa para identificar estruturas anatômicas.",
    anatomicalQuizTimeLimitSeconds: 600,
    theoreticalQuizKey: "female-reproductive-sagittal",
    createdAt: "2026-05-25T00:00:00.000Z"
  },
  {
    id: HEART_CANONICAL_UUID,
    modelUuid: HEART_CANONICAL_UUID,
    slug: HEART_MODEL_SLUG,
    aliases: [HEART_MODEL_SLUG, HEART_EDICAO_MORGUE_SLUG, HEART_CANONICAL_UUID],
    institutionId: "",
    institution_id: "",
    title: "Coração Edição II — Morgue",
    shortTitle: "Coração Edição II",
    description: "Modelo anatômico tridimensional do coração humano baseado em peça cadavérica real (Morgue Edição II), escaneado com fotogrametria RealityScan em alta resolução, voltado ao estudo topográfico das câmaras cardíacas, vasos da base e sulcos coronários.",
    overview: "Modelo cadavérico de alta fidelidade morfológica externa para estudo cardiovascular avançado.",
    category: "Sistema Cardiovascular",
    region: "Tórax",
    system: "Sistema Cardiovascular",
    anatomical_system: "Sistema Cardiovascular",
    anatomical_region: "Tórax",
    level: "Institucional",
    type: "MODELO 3D INTERATIVO",
    viewerType: "sketchfab",
    viewerEngine: "sketchfab",
    defaultViewerEngine: "sketchfab",
    embedProvider: "sketchfab",
    externalViewerLabel: "Sketchfab Embed",
    coverImageUrl: "https://media.sketchfab.com/models/d527b406b0dc430e888d0d016c02528a/thumbnails/5a3a00e718e047ff977adc5527e11f51/343dc24869f743d4856de634a71ceaa1.jpeg",
    thumbnailUrl: "https://media.sketchfab.com/models/d527b406b0dc430e888d0d016c02528a/thumbnails/5a3a00e718e047ff977adc5527e11f51/343dc24869f743d4856de634a71ceaa1.jpeg",
    sketchfabUrl: "https://sketchfab.com/3d-models/coracao-edicao-ii-morgue-d527b406b0dc430e888d0d016c02528a",
    sketchfabEmbedUrl: "https://sketchfab.com/models/d527b406b0dc430e888d0d016c02528a/embed",
    embedUrl: "https://sketchfab.com/models/d527b406b0dc430e888d0d016c02528a/embed",
    externalUrl: "https://sketchfab.com/3d-models/coracao-edicao-ii-morgue-d527b406b0dc430e888d0d016c02528a",
    sketchfabTitle: "Coração Edição II — Morgue",
    sketchfabUid: "d527b406b0dc430e888d0d016c02528a",
    estimatedStudyTime: "30 min",
    author: "Aeternum Atlas - Ecossistema SAAS Educacional",
    provider: "sketchfab",
    status: "active",
    isActive: true,
    accessCount: 0,
    progressPercent: 0,
    objectives: [
      "Identificar o ápice e a base do coração.",
      "Diferenciar as faces esternocostal, diafragmática e pulmonar.",
      "Localizar os principais vasos da base (Aorta, Tronco Pulmonar, Veias Cavas).",
      "Compreender a topografia das artérias coronárias e veias cardíacas nos sulcos principais."
    ],
    structures: [],
    relatedStructures: [],
    clinicalCorrelations: [
      "Ausculta cardíaca",
      "Infarto agudo do miocárdio",
      "Insuficiência cardíaca",
      "Cardiomegalias",
      "Correlação radiográfica e ecocardiográfica"
    ],
    studyGuide: [
      "Inicie localizando o ápice e a base para orientar o coração no espaço.",
      "Observe a face esternocostal e identifique o ventrículo direito.",
      "Rotacione para a face diafragmática e visualize a predominância do ventrículo esquerdo.",
      "Analise os grandes vasos emergindo da base superiormente.",
      "Siga os sulcos coronário e interventricular para localizar os trajetos vasculares principais."
    ],
    reference: "Modelo anatômico 3D de peça cadavérica real. Autoria: Aeternum Atlas - Ecossistema SAAS Educacional.",
    references: [
      "Netter Atlas de Anatomia Humana",
      "Gray's Anatomy"
    ],
    tags: ["Sistema Cardiovascular", "Coração", "Tórax", ...heartKeywords],
    keywords: heartKeywords,
    anatomicalQuizTitle: "Simulado Anatômico - Coração Humano",
    anatomicalQuizDescription: "Prática interativa de morfologia cardíaca.",
    anatomicalQuizTimeLimitSeconds: 600,
    theoreticalQuizKey: "heart-morgue",
    createdAt: "2026-05-25T00:00:00.000Z"
  },
  {
    id: STERNUM_MODEL_SLUG,
    slug: STERNUM_MODEL_SLUG,
    aliases: [STERNUM_MODEL_SLUG, "hueso-del-esternon"],
    institutionId: "",
    institution_id: "",
    title: "Esterno — Modelo 3D",
    shortTitle: "Esterno",
    latinName: "Sternum",
    description: "Ativo anatômico tridimensional do esterno humano hospedado no Sketchfab (10 marcadores nativos originais em espanhol). Metadados editoriais de catalogação — não constitui revisão médica homologada.",
    overview: "Peça cadavérica digitalizada do esterno humano (esqueleto axial, osso plano, região do tórax). Anotações originais preservadas em espanhol conforme proveniência do ativo.",
    catalogingNote: "Tradução editorial de catalogação (PT/ES/EN/DE); conteúdo científico sujeito a revisão médica formal.",
    category: "Osteologia",
    region: "Tórax",
    system: "Sistema esquelético",
    anatomical_system: "Sistema esquelético",
    anatomical_region: "Tórax",
    anatomical_classification: "Esqueleto axial",
    bone_type: "Osso plano",
    level: "Básico",
    type: "MODELO 3D INTERATIVO",
    viewerType: "sketchfab",
    viewerEngine: "sketchfab",
    defaultViewerEngine: "sketchfab",
    embedProvider: "sketchfab",
    externalViewerLabel: "Sketchfab Embed",
    coverImageUrl: "https://media.sketchfab.com/models/b2f053a9437946fe9b9acaa142cb3ab7/thumbnails/f524312df4b94b148023c9fc195da590/c4d939e6f8ea4907a3916d30d352c074.jpeg",
    thumbnailUrl: "https://media.sketchfab.com/models/b2f053a9437946fe9b9acaa142cb3ab7/thumbnails/f524312df4b94b148023c9fc195da590/c4d939e6f8ea4907a3916d30d352c074.jpeg",
    sketchfabUrl: "https://sketchfab.com/3d-models/hueso-del-esternon-b2f053a9437946fe9b9acaa142cb3ab7",
    sketchfabEmbedUrl: "https://sketchfab.com/models/b2f053a9437946fe9b9acaa142cb3ab7/embed",
    embedUrl: "https://sketchfab.com/models/b2f053a9437946fe9b9acaa142cb3ab7/embed",
    externalUrl: "https://sketchfab.com/3d-models/hueso-del-esternon-b2f053a9437946fe9b9acaa142cb3ab7",
    sketchfabTitle: "Hueso del esternón",
    sketchfabUid: "b2f053a9437946fe9b9acaa142cb3ab7",
    estimatedStudyTime: "20 min",
    author: "Aeternum Atlas",
    provider: "sketchfab",
    status: "draft",
    isActive: false,
    accessCount: 0,
    progressPercent: 0,
    objectives: [],
    structures: [],
    relatedStructures: [],
    clinicalCorrelations: [],
    studyGuide: [],
    reference: "Catalogação factual do ativo Sketchfab UID b2f053a9437946fe9b9acaa142cb3ab7 (proveniência original em espanhol).",
    references: [],
    tags: ["Sistema esquelético", "Osteologia", "Esqueleto axial", "Osso plano", "Tórax", ...sternumKeywords],
    keywords: sternumKeywords,
    createdAt: "2026-12-24T00:00:00.000Z"
  },
  {
    id: LUMBAR_L3_MODEL_SLUG,
    slug: LUMBAR_L3_MODEL_SLUG,
    aliases: [LUMBAR_L3_MODEL_SLUG, "hueso-vertebra-lumbar-l3"],
    institutionId: "",
    institution_id: "",
    title: "Terceira vértebra lombar (L3) — Modelo 3D",
    shortTitle: "Vértebra Lombar L3",
    latinName: "Vertebra lumbalis III",
    description: "Ativo anatômico tridimensional da terceira vértebra lombar (L3) hospedado no Sketchfab (17 marcadores nativos originais em espanhol). Metadados editoriais de catalogação — não constitui revisão médica homologada.",
    overview: "Peça cadavérica digitalizada da terceira vértebra lombar (L3) (esqueleto axial, osso irregular, coluna vertebral lombar). Anotações originais preservadas em espanhol conforme proveniência do ativo.",
    catalogingNote: "Tradução editorial de catalogação (PT/ES/EN/DE); conteúdo científico sujeito a revisão médica formal.",
    category: "Osteologia",
    region: "Coluna vertebral lombar",
    system: "Sistema esquelético",
    anatomical_system: "Sistema esquelético",
    anatomical_region: "Coluna vertebral lombar",
    anatomical_classification: "Esqueleto axial",
    bone_type: "Osso irregular",
    level: "Intermediário",
    type: "MODELO 3D INTERATIVO",
    viewerType: "sketchfab",
    viewerEngine: "sketchfab",
    defaultViewerEngine: "sketchfab",
    embedProvider: "sketchfab",
    externalViewerLabel: "Sketchfab Embed",
    coverImageUrl: "https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/thumbnails/e043d81c873143f1b8fb8b29a5755cae/47cbd8fbae8240a38eeffd0281a83519.jpeg",
    thumbnailUrl: "https://media.sketchfab.com/models/3e8712091868448999a63b288aa218b8/thumbnails/e043d81c873143f1b8fb8b29a5755cae/47cbd8fbae8240a38eeffd0281a83519.jpeg",
    sketchfabUrl: "https://sketchfab.com/3d-models/hueso-vertebra-lumbar-l3-3e8712091868448999a63b288aa218b8",
    sketchfabEmbedUrl: "https://sketchfab.com/models/3e8712091868448999a63b288aa218b8/embed",
    embedUrl: "https://sketchfab.com/models/3e8712091868448999a63b288aa218b8/embed",
    externalUrl: "https://sketchfab.com/3d-models/hueso-vertebra-lumbar-l3-3e8712091868448999a63b288aa218b8",
    sketchfabTitle: "Hueso Vertebra Lumbar L3",
    sketchfabUid: "3e8712091868448999a63b288aa218b8",
    estimatedStudyTime: "25 min",
    author: "Aeternum Atlas",
    provider: "sketchfab",
    status: "draft",
    isActive: false,
    accessCount: 0,
    progressPercent: 0,
    objectives: [],
    structures: [],
    relatedStructures: [],
    clinicalCorrelations: [],
    studyGuide: [],
    reference: "Catalogação factual do ativo Sketchfab UID 3e8712091868448999a63b288aa218b8 (proveniência original em espanhol).",
    references: [],
    tags: ["Sistema esquelético", "Osteologia", "Esqueleto axial", "Osso irregular", "Coluna vertebral lombar", "L3", ...lumbarL3Keywords],
    keywords: lumbarL3Keywords,
    createdAt: "2026-12-24T00:00:00.000Z"
  }
];

export function normalizeModelIdentifier(value) {
  const cleanValue = String(value || "").split("?")[0].split("#")[0];
  return cleanValue
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function findLocalModel(id) {
  if (!id) return null;
  const normalizedId = normalizeModelIdentifier(id);
  const cleanRawId = String(id).trim().toLowerCase();
  
  return LOCAL_MODELS.find((model) => {
    if (normalizeModelIdentifier(model.id) === normalizedId) return true;
    if (normalizeModelIdentifier(model.slug) === normalizedId) return true;
    if (model.modelUuid && model.modelUuid.toLowerCase() === cleanRawId) return true;
    if (Array.isArray(model.aliases) && model.aliases.some(a => normalizeModelIdentifier(a) === normalizedId || a.toLowerCase() === cleanRawId)) return true;
    return false;
  }) || null;
}

export function getCanonicalModelFamilyKey(model) {
  if (!model) return "unknown";
  const title = String(model.title || model.shortTitle || "").toLowerCase();
  const slug = String(model.slug || model.id || "").toLowerCase();

  if (
    title.includes("crânio") ||
    title.includes("cranio") ||
    slug.includes("cranio") ||
    slug.includes("cranial")
  ) {
    return CRANIAL_MODEL_SLUG;
  }

  if (
    title.includes("reprodutor feminino") ||
    title.includes("ginecologia") ||
    slug.includes("reprodutor-feminino") ||
    slug.includes("female-reproductive")
  ) {
    return FEMALE_REPRODUCTIVE_MODEL_SLUG;
  }

  if (
    title.includes("coração") ||
    title.includes("coracao") ||
    slug.includes("coracao") ||
    slug.includes("heart") ||
    slug.includes("morgue") ||
    (typeof model.id === "string" && model.id.toLowerCase() === HEART_CANONICAL_UUID.toLowerCase())
  ) {
    return HEART_MODEL_SLUG;
  }

  if (
    slug === STERNUM_MODEL_SLUG ||
    slug.includes("estern") ||
    slug.includes("sternum") ||
    title.includes("esterno") ||
    title.includes("esternón") ||
    title.includes("esternon") ||
    title.includes("sternum") ||
    title.includes("brustbein")
  ) {
    return STERNUM_MODEL_SLUG;
  }

  if (
    slug === LUMBAR_L3_MODEL_SLUG ||
    slug.includes("vertebra-lombar-l3") ||
    slug.includes("vertebra-lumbar-l3") ||
    ((title.includes("l3") || title.includes("lumbalis iii")) &&
      (title.includes("vértebra") || title.includes("vertebra") || title.includes("lendenwirbel")))
  ) {
    return LUMBAR_L3_MODEL_SLUG;
  }

  return normalizeModelIdentifier(slug || title);
}

/**
 * COR-02 FAIL-CLOSED:
 * Mescla e enriquece EXCLUSIVAMENTE os modelos autorizados retornados pelo Supabase/RLS.
 * `LOCAL_MODELS` NUNCA é injetado como fallback de autorização nem pré-popula o catálogo.
 * Quando `models` está vazio (`[]`), retorna rigorosamente `[]`.
 */
export function mergeCatalogWithLocalModels(models = [], { includeInactive = false } = {}) {
  if (!Array.isArray(models) || models.length === 0) {
    return [];
  }

  const canonicalMap = new Map();

  models.forEach((remoteModel) => {
    if (!remoteModel || typeof remoteModel !== "object") return;
    if (!includeInactive && remoteModel.isActive === false) return;

    const familyKey = getCanonicalModelFamilyKey(remoteModel);
    const localMeta = findLocalModel(remoteModel.slug) || findLocalModel(remoteModel.id);
    const existing = canonicalMap.get(familyKey);

    // Enriquecer apenas metadados descritivos/apresentação a partir de localMeta,
    // preservando sempre id, status, isActive e institutionId autorizados pelo banco.
    const enrichedRemote = localMeta
      ? {
          ...localMeta,
          ...remoteModel,
          title: remoteModel.title || localMeta.title,
          shortTitle: localMeta.shortTitle || remoteModel.shortTitle || remoteModel.title,
          latinName: remoteModel.latinName || localMeta.latinName || "",
          description: remoteModel.description || localMeta.description || "",
          overview: remoteModel.overview || localMeta.overview || remoteModel.description || "",
          catalogingNote: remoteModel.catalogingNote || localMeta.catalogingNote || "",
          category: localMeta.category || remoteModel.category,
          region: remoteModel.region || localMeta.region,
          system: remoteModel.system || localMeta.system,
          anatomical_classification: remoteModel.anatomical_classification || localMeta.anatomical_classification || "",
          bone_type: remoteModel.bone_type || localMeta.bone_type || "",
          thumbnailUrl: remoteModel.thumbnailUrl || localMeta.thumbnailUrl || "",
          coverImageUrl: remoteModel.coverImageUrl || localMeta.coverImageUrl || remoteModel.thumbnailUrl || localMeta.thumbnailUrl || "",
          embedUrl: remoteModel.embedUrl || remoteModel.sketchfabEmbedUrl || localMeta.embedUrl || "",
          sketchfabEmbedUrl: remoteModel.sketchfabEmbedUrl || remoteModel.embedUrl || localMeta.sketchfabEmbedUrl || "",
          sketchfabUrl: remoteModel.sketchfabUrl || localMeta.sketchfabUrl || "",
          externalUrl: remoteModel.externalUrl || remoteModel.sketchfabUrl || localMeta.externalUrl || "",
          sketchfabUid: remoteModel.sketchfabUid || localMeta.sketchfabUid || "",
          estimatedStudyTime: remoteModel.estimatedStudyTime || localMeta.estimatedStudyTime || "",
          objectives: remoteModel.objectives?.length ? remoteModel.objectives : (localMeta.objectives || []),
          studyGuide: remoteModel.studyGuide?.length ? remoteModel.studyGuide : (localMeta.studyGuide || []),
          clinicalCorrelations: remoteModel.clinicalCorrelations?.length ? remoteModel.clinicalCorrelations : (localMeta.clinicalCorrelations || []),
          references: remoteModel.references?.length ? remoteModel.references : (localMeta.references || []),
          aliases: Array.from(new Set([...(localMeta.aliases || []), ...(remoteModel.aliases || [])])),
          status: remoteModel.status,
          isActive: remoteModel.isActive,
          institutionId: remoteModel.institutionId || remoteModel.institution_id || "",
          institution_id: remoteModel.institution_id || remoteModel.institutionId || "",
          catalogSource: remoteModel.catalogSource || "supabase"
        }
      : {
          ...remoteModel,
          catalogSource: remoteModel.catalogSource || "supabase"
        };

    if (existing) {
      // Preserva UUID canônico de models_3d (36 chars) contra sobrescritas secundárias de atlas_models
      const existingIsLegacyCanonical =
        (existing.catalogSource === "supabase" || existing.catalogSource === "supabase_legacy") &&
        typeof existing.id === "string" &&
        existing.id.length === 36 &&
        !existing.id.startsWith("local-");

      const chosenId = existingIsLegacyCanonical ? existing.id : (enrichedRemote.id || existing.id);
      const chosenUuid = existingIsLegacyCanonical ? (existing.modelUuid || existing.id) : (enrichedRemote.id || existing.modelUuid || null);

      canonicalMap.set(familyKey, {
        ...existing,
        id: chosenId,
        modelUuid: chosenUuid,
        atlasModelId: enrichedRemote.id !== chosenId ? enrichedRemote.id : (existing.atlasModelId || null),
        slug: existing.slug || enrichedRemote.slug,
        institutionId: existing.institutionId || enrichedRemote.institutionId || "",
        institution_id: existing.institution_id || enrichedRemote.institution_id || "",
        embedUrl: existing.embedUrl || enrichedRemote.embedUrl,
        sketchfabEmbedUrl: existing.sketchfabEmbedUrl || enrichedRemote.sketchfabEmbedUrl,
        sketchfabUrl: existing.sketchfabUrl || enrichedRemote.sketchfabUrl,
        thumbnailUrl: existing.thumbnailUrl || enrichedRemote.thumbnailUrl,
        coverImageUrl: existing.coverImageUrl || enrichedRemote.coverImageUrl,
        catalogSource: existing.catalogSource || enrichedRemote.catalogSource || "supabase"
      });
    } else {
      const hasUuid = typeof enrichedRemote.id === "string" && enrichedRemote.id.length === 36 && !enrichedRemote.id.startsWith("local-");
      canonicalMap.set(familyKey, {
        ...enrichedRemote,
        modelUuid: enrichedRemote.modelUuid || (hasUuid ? enrichedRemote.id : null)
      });
    }
  });

  return Array.from(canonicalMap.values());
}

export function getLocalModelAnnotations(modelId) {
  return [];
}
