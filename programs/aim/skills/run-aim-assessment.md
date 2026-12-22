---
id: run-aim-assessment
name: "Run AIM Assessment"
description: "Facilitate the 4-hour AIM executive workshop across the six perspectives and produce a tiered assessment artifact."
trigger:
  kind: command
  phrase: "/aim-assess"
outputs:
  - name: assessment
    path: artifacts/assessments/aim-{timestamp}.md
    kind: document
---

## Objective

Facilitate a structured conversation with the customer's executive sponsor and practitioners to determine their current AI Maturity tier across the six AIM perspectives: **Business, People, Governance, Platform, Security, Operations**. Produce a written assessment with cited evidence.

## Procedure

1. Open the `aim-framework` steering file for the tier rubric and 6-perspective model.
2. Confirm the session roster: the executive sponsor (mandatory), one platform / data lead, one business-line leader, and one practitioner (engineer, data scientist, or equivalent). Without all four, the assessment will over-index on strategy or on tooling — not both.
3. Walk each perspective in order: Business → People → Governance → Platform → Security → Operations. Strategy first reframes everything else.
4. For each perspective:
   - Ask the open question from the workshop template (e.g., "Walk me through the last AI use case that shipped" for People, "What happens when an AI system misbehaves in production" for Operations).
   - Capture the customer's answer **verbatim** for evidence.
   - Assign a tier 1–5 using the rubric.
   - Probe for counter-evidence: "Is there a team or business unit where this looks different?"
5. Compute the overall tier as the **minimum** across perspectives (weakest-link) and note which perspective is the bottleneck.
6. Identify the **top 3 capability gaps** — the specific cells in the 31-capability inventory that blocked the bottleneck perspectives.
7. Produce `artifacts/assessments/aim-{timestamp}.md` using the `aim-assessment` template, including tier per perspective, evidence quotes, overall tier, and capability gap summary.
8. **Record the scores and re-route.** Downstream program activation (Responsible AI, AI Operations, AgentPath, etc.) follows from the scores and intake, so:
   - Call `fde_patch_intention` with the tiers and a reason, for example `{ "patch": { "aim": { "business": 3, "people": 2, "governance": 2, "platform": 3, "security": 3, "operations": 2, "overall": 2 } }, "reason": "AIM workshop <date>" }`. `overall` is the weakest-link tier from step 5. Pass `engagementDir` if the engagement was not rendered in this session. This writes `state/intention.json`, sets `aimTier` in `state/current.yaml` and appends an `intention-patched` decision to `state/history.jsonl`.
   - Call `fde_resolve`, then `fde_render`, so newly activated programs' steering and skills are written. Report to the FDE which programs were added.
   - Update `state/current.yaml`: `currentStage: assess`. Append an `aim-complete` decision to `state/history.jsonl` citing the assessment artifact: `{"ts":"<iso>","actor":"fde","kind":"aim-complete","detail":{"overall":<N>,"bottleneck":"<perspective>","evidence":{"source":"artifact","path":"artifacts/assessments/aim-<timestamp>.md"}}}`.

## Done when

- The assessment artifact exists and contains all six perspectives with tier + evidence quotes.
- The overall tier is recorded and the bottleneck perspective is named.
- The top 3 capability gaps are listed with the downstream program(s) each one maps to.
- The engagement state reflects the overall tier and the `assess` stage is marked active.
- The customer has reviewed and acknowledged the rating in writing (email confirmation counts).
