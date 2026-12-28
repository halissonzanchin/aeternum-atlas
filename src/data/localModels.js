export const CRANIAL_MODEL_SLUG = "corte-sagital-cranio-humano-superficial";
export const FEMALE_REPRODUCTIVE_MODEL_SLUG = "corte-sagital-sistema-reprodutor-feminino";
export const HEART_MODEL_SLUG = "coracao-humano-superficial";
export const HEART_EDICAO_MORGUE_SLUG = "coracao-edicao-morgue";
export const HEART_CANONICAL_UUID = "abb93126-c9be-4938-8eca-161f56864781";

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

  return normalizeModelIdentifier(slug || title);
}

export function mergeCatalogWithLocalModels(models = [], { includeInactive = false } = {}) {
  const canonicalMap = new Map();

  // 1. Inserir primeiro os modelos locais canônicos padrão (garante integridade completa dos 3 modelos)
  LOCAL_MODELS.forEach((localModel) => {
    const familyKey = getCanonicalModelFamilyKey(localModel);
    canonicalMap.set(familyKey, {
      ...localModel,
      catalogSource: "local_reference"
    });
  });

  // 2. Mesclar registros do Supabase, enriquecendo o modelo canônico correspondente sem duplicar
  (models || []).forEach((remoteModel) => {
    if (!includeInactive && remoteModel.isActive === false) return;

    const familyKey = getCanonicalModelFamilyKey(remoteModel);
    const existing = canonicalMap.get(familyKey);

    if (existing) {
      // Se existing já possui UUID canônico de banco (de models_3d com 36 caracteres),
      // preservar o UUID original de models_3d em id e modelUuid contra sobrescritas secundárias
      const existingHasCanonicalUuid = existing.catalogSource === "supabase" &&
                                      typeof existing.id === "string" &&
                                      existing.id.length === 36 &&
                                      !existing.id.startsWith("local-");

      const chosenId = existingHasCanonicalUuid ? existing.id : (remoteModel.id || existing.id);
      const chosenUuid = existingHasCanonicalUuid ? (existing.modelUuid || existing.id) : (remoteModel.id || existing.modelUuid || null);

      canonicalMap.set(familyKey, {
        ...existing,
        id: chosenId,
        modelUuid: chosenUuid,
        atlasModelId: remoteModel.id !== chosenId ? remoteModel.id : (existing.atlasModelId || null),
        slug: remoteModel.slug || existing.slug,
        institutionId: remoteModel.institutionId || remoteModel.institution_id || existing.institutionId || "",
        institution_id: remoteModel.institution_id || remoteModel.institutionId || existing.institution_id || "",
        embedUrl: remoteModel.embedUrl || remoteModel.sketchfabEmbedUrl || existing.embedUrl,
        sketchfabEmbedUrl: remoteModel.sketchfabEmbedUrl || remoteModel.embedUrl || existing.sketchfabEmbedUrl,
        sketchfabUrl: remoteModel.sketchfabUrl || existing.sketchfabUrl,
        thumbnailUrl: remoteModel.thumbnailUrl || existing.thumbnailUrl,
        coverImageUrl: remoteModel.coverImageUrl || existing.coverImageUrl,
        catalogSource: remoteModel.catalogSource || existing.catalogSource || "supabase"
      });
    } else {
      canonicalMap.set(familyKey, remoteModel);
    }
  });

  return Array.from(canonicalMap.values());
}

export function getLocalModelAnnotations(modelId) {
  return [];
}
