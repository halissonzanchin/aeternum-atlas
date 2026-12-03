// P0.22-AEB-ARCH-009-V75-SECURITY-PR — Behavioral Deno Test for Server-Side Standby Containment
// Runs natively in Deno 2.x (GitHub Actions CI & pre-deploy release gate) with zero external network calls.
// Proves that when ATLAS_AI_SERVER_STANDBY="true", handleAiTutorRequest blocks BEFORE adminClient,
// Safe Engine, RAG (retrieveKnowledge), diagnostic probes, and Gateway/LLM calls.

import { handleAiTutorRequest, type AiTutorDependencies } from "./index.ts";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

function createSpyDeps(standbyValue: string | undefined) {
  const spy = {
    authGetUserCalls: 0,
    adminClientCreated: 0,
    dbTableCalls: 0,
    rpcCalls: 0,
    fetchCalls: 0
  };

  const deps: AiTutorDependencies = {
    env: {
      ATLAS_AI_SERVER_STANDBY: standbyValue,
      SUPABASE_URL: "https://synthetic.local",
      SUPABASE_ANON_KEY: "SYN-ANON-KEY",
      SUPABASE_SERVICE_ROLE_KEY: "SYN-SERVICE-ROLE-KEY",
      ATLAS_LOCAL_GATEWAY_URL: "https://gateway.synthetic.local",
      ATLAS_LOCAL_GATEWAY_TOKEN: "SYN-GW-TOKEN",
      GEMINI_API_KEY: "SYN-GEMINI-KEY"
    },
    createClient: (_url: string, key: string) => {
      if (key === "SYN-SERVICE-ROLE-KEY") {
        spy.adminClientCreated += 1;
      }
      return {
        auth: {
          getUser: async () => {
            spy.authGetUserCalls += 1;
            return {
              data: { user: { id: "00000000-0000-4000-8000-000000000001", email: "syn@synthetic.local" } },
              error: null
            };
          }
        },
        from: () => {
          spy.dbTableCalls += 1;
          throw new Error("TRAP: DB table queried during server standby");
        },
        rpc: async () => {
          spy.rpcCalls += 1;
          throw new Error("TRAP: DB/RAG RPC invoked during server standby");
        }
      };
    },
    fetchFn: async () => {
      spy.fetchCalls += 1;
      throw new Error("TRAP: External Gateway/LLM fetch invoked during server standby");
    }
  };

  return { deps, spy };
}

Deno.test("v75 standby: OPTIONS CORS preflight and unauthenticated 401 guards preserved", async () => {
  const { deps, spy } = createSpyDeps("true");

  const optRes = await handleAiTutorRequest(
    new Request("https://edge.local/ai-tutor", {
      method: "OPTIONS",
      headers: { Origin: "https://www.aeternumatlas.com" }
    }),
    deps
  );
  assert(optRes.status === 204, `Expected 204 for OPTIONS, got ${optRes.status}`);

  const unauthRes = await handleAiTutorRequest(
    new Request("https://edge.local/ai-tutor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: "O que é a escápula?" })
    }),
    deps
  );
  const unauthBody = await unauthRes.json();
  assert(unauthRes.status === 401 && unauthBody.code === "AUTH_REQUIRED", "Expected 401 AUTH_REQUIRED");

  const anonRes = await handleAiTutorRequest(
    new Request("https://edge.local/ai-tutor", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer SYN-ANON-KEY",
        apikey: "SYN-ANON-KEY"
      },
      body: JSON.stringify({ prompt: "O que é a escápula?" })
    }),
    deps
  );
  const anonBody = await anonRes.json();
  assert(anonRes.status === 401 && anonBody.code === "ANON_KEY_AS_BEARER_REJECTED", "Expected 401 ANON_KEY_AS_BEARER_REJECTED");
  assert(spy.adminClientCreated === 0 && spy.dbTableCalls === 0 && spy.rpcCalls === 0 && spy.fetchCalls === 0, "Zero backend calls allowed");
});

Deno.test("v75 standby: blocks Safe Engine, RAG, streaming, tasks, knowledgeGraphPrompt, and probes with HTTP 503 and 0 RAG/LLM calls", async () => {
  const { deps, spy } = createSpyDeps("true");

  const payloads = [
    { name: "safe_engine_scapula", body: { prompt: "O que é a escápula?", stream: false } },
    { name: "streaming_rag_brachial", body: { messages: [{ sender: "user", text: "Descreva o plexo braquial" }], stream: true } },
    { name: "generate_flashcards", body: { task: "generate_flashcards", prompt: "Coração", context: { source: "flashcards" } } },
    { name: "explain_flashcard", body: { task: "explain_flashcard", prompt: "Nervo radial", context: { source: "flashcard-explanation" } } },
    { name: "generate_mind_map", body: { task: "generate_mind_map", prompt: "Crânio", context: { source: "mind-map" } } },
    { name: "knowledge_graph_bypass", body: { prompt: "Aorta", context: { knowledgeGraphPrompt: "FORGED" } } },
    { name: "legacy_gemini_probe", body: { probe: "legacy_gemini_cloud_diagnostic" } },
    { name: "gateway_health_probe", body: { probe: "gateway_health" } },
    { name: "embedding_probe", body: { probe: "embedding" } }
  ];

  for (const tc of payloads) {
    const req = new Request("https://edge.local/ai-tutor", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://www.aeternumatlas.com",
        Authorization: "Bearer SYN-VALID-USER-JWT",
        "x-forwarded-for": `10.0.0.${payloads.indexOf(tc) + 1}`
      },
      body: JSON.stringify(tc.body)
    });

    const res = await handleAiTutorRequest(req, deps);
    const body = await res.json();

    assert(res.status === 503, `[${tc.name}] Expected HTTP 503, got ${res.status}`);
    assert(body.code === "AI_TUTOR_SERVER_STANDBY", `[${tc.name}] Expected code AI_TUTOR_SERVER_STANDBY, got ${body.code}`);
    assert(body.standby === true && body.safeEngineHit === false && body.ragInvoked === false && body.aiCalls === 0, `[${tc.name}] Expected zero RAG/SafeEngine/AI flags`);
    assert(res.headers.get("x-aeternum-server-standby") === "ACTIVE", `[${tc.name}] Missing X-Aeternum-Server-Standby: ACTIVE`);
    assert(res.headers.get("x-aeternum-rag-invoked") === "FALSE", `[${tc.name}] Expected X-Aeternum-RAG-Invoked: FALSE`);
    assert(res.headers.get("x-aeternum-ai-calls") === "0", `[${tc.name}] Expected X-Aeternum-AI-Calls: 0`);
  }

  assert(spy.authGetUserCalls === payloads.length, `Expected ${payloads.length} auth checks`);
  assert(spy.adminClientCreated === 0, `TRAP: adminClient must NEVER be created during standby (got ${spy.adminClientCreated})`);
  assert(spy.dbTableCalls === 0, `TRAP: DB tables must NEVER be queried during standby (got ${spy.dbTableCalls})`);
  assert(spy.rpcCalls === 0, `TRAP: RAG/Session RPCs must NEVER be invoked during standby (got ${spy.rpcCalls})`);
  assert(spy.fetchCalls === 0, `TRAP: Gateway/LLM fetch must NEVER be called during standby (got ${spy.fetchCalls})`);
});
