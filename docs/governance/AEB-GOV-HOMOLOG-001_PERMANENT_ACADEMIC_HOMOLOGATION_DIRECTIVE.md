# AEB-GOV-HOMOLOG-001 — Diretriz Permanente de Homologação Acadêmica

| Campo | Valor |
|---|---|
| Identificador | `AEB-GOV-HOMOLOG-001` |
| Status | `PERMANENT_EXECUTIVE_DIRECTIVE` |
| Vigência | `2026-12-28` (permanente) |
| Caminho canônico (SSOT) | `docs/governance/AEB-GOV-HOMOLOG-001_PERMANENT_ACADEMIC_HOMOLOGATION_DIRECTIVE.md` |
| Espelho operacional no host | `C:\AeternumEngineering\Reports\AEB-GOV-HOMOLOG-001_PERMANENT_ACADEMIC_HOMOLOGATION_DIRECTIVE.md` |
| Referências cruzadas | `AEB-GOV-SSOT-001` · `AEB-ARCH-005` · `docs/governance/E1R_CONTROLLED_STUDENT_PREVIEW_OPERATIONAL_CONTRACT.md` |
| Conta de referência | `halissonzanchin@aeternumatlas.com` |
| Regime comercial | `STOP_GATE_COMERCIAL = ACTIVE` · Custo adicional: `US$ 0,00` |

---

## 1. Natureza Permanente da Conta

A Direção do Projeto estabelece a conta **`halissonzanchin@aeternumatlas.com`** como **conta permanente de estudante institucional** e referência oficial para homologação funcional da plataforma **Aeternum Atlas**.

Esta conta **não** constitui conta temporária, descartável, demonstrativa ou exclusivamente destinada a testes. Trata-se da conta acadêmica pessoal e permanente do Diretor do Projeto, que deverá preservar integralmente:

- Perfil original `student`.
- Status ativo (`active`/`ativo`).
- Vinculação institucional (`institution_id` preservado).
- Histórico acadêmico.
- Preferências pessoais.
- Favoritos.
- Progresso de aprendizagem.
- Histórico de interação com as ferramentas acadêmicas.
- Dados e registros associados à sua utilização regular.

É expressamente **proibido** executar resets, exclusões (`DELETE`/`TRUNCATE`), desativações ou substituições dessa conta em decorrência de operações de homologação, testes, rollbacks ou revogações de autorizações antecipadas.

## 2. Autorização Permanente para Homologação e Separação E1-R

A conta `halissonzanchin@aeternumatlas.com` é oficialmente designada, em caráter permanente, como referência da Direção para a homologação funcional de novas implementações acadêmicas antes de sua disponibilização aos demais estudantes institucionais.

Invariantes obrigatórios dessa designação:

- Não modifica o perfil original `student`.
- Não concede privilégios administrativos (`admin` / `super_admin`).
- Não flexibiliza políticas de segurança, RLS, Session Guard (`First Session Wins`) ou isolamento institucional.
- Na arquitetura **E1-R** (ver `docs/governance/E1R_CONTROLLED_STUDENT_PREVIEW_OPERATIONAL_CONTRACT.md`), **somente os grants vinculados a conteúdos específicos ainda não homologados são temporários**, com expiração obrigatória (≤ 48 horas) e revogação individual controlada e não destrutiva.
- Após a expiração ou revogação desses grants, a conta permanece **permanentemente ativa** e intacta em seu estado acadêmico regular.

## 3. Fluxo Obrigatório de Disponibilização (7 Etapas)

As novas funcionalidades acadêmicas deverão seguir preferencialmente o seguinte fluxo sequencial:

1. **Desenvolvimento e implementação.**
2. **Testes automatizados.**
3. **Auditoria técnica e científica.**
4. **Homologação funcional pela conta pessoal de estudante do Diretor** (`halissonzanchin@aeternumatlas.com`).
5. **Correção de eventuais inconsistências.**
6. **Certificação funcional.**
7. **Disponibilização controlada aos demais estudantes institucionais.**

Nenhuma autorização antecipada de homologação substitui as etapas de auditoria técnica/científica, correção ou certificação funcional antes da liberação ampla.

## 4. Governança e Preservação

- **Infraestrutura única canônica:** manter uma única infraestrutura SSOT (Supabase, Vercel e repositório GitHub).
- **Zero contas espelho ou duplicadas:** não criar contas espelho, paralelas ou descartáveis para substituir a conta de referência.
- **Representatividade acadêmica:** não implementar regras de negócio exclusivas para `halissonzanchin@aeternumatlas.com` que comprometam a representatividade real da experiência do estudante.
- **Paridade de funcionalidades regulares:** não diferenciar as funcionalidades regulares dessa conta em relação às demais contas institucionais equivalentes, exceto pelas autorizações antecipadas de Preview formalmente concedidas.
- **Segurança intacta:** preservar integralmente **RLS**, **Session Guard** (`First Session Wins`) e **isolamento institucional** (`institution_id`).
- **Frente administrativa independente:** manter a homologação administrativa (`Super Admin`) como frente independente, sem bloqueio recíproco com a homologação acadêmica de estudante.
- **Aplicabilidade permanente:** aplicar esta diretriz a todas as futuras expansões e ciclos de entrega da plataforma Aeternum Atlas.

## 5. Síntese Executiva

> **A conta é permanente. As autorizações antecipadas são temporárias. As funcionalidades homologadas serão disponibilizadas posteriormente às demais contas institucionais.**
