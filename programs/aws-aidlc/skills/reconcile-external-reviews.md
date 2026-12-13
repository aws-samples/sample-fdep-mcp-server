---
id: reconcile-external-reviews
name: Reconcile External Security and Operations Reviews
description: Runs AWS Security Agent (code review) and AWS DevOps Agent (Ops Agent investigation) against the built and deployed workload, then reconciles every finding against the engagement's own record. Each finding is classified as an accepted PoC gap already on the production-readiness list, a new defect, already mitigated, or a false positive. Produces `aidlc-docs/operations/external-review.md` and an FDE artifact under `artifacts/aws-aidlc/`, and appends an `aidlc-external-review-reconciled` decision. Optional sub-stage 7 of `/aidlc-operations`.
trigger:
  kind: command
  phrase: "/aidlc-external-review"
inputs:
  - name: security-review-report
    description: AWS Security Agent code-review output for the workload (the generated report, or the Findings tab contents). Optional; the skill asks for it if absent.
  - name: ops-investigation
    description: AWS DevOps Agent investigation summary and improvements list for the deployed stack. Optional; skipped with a recorded deferral if the workload was never deployed.
outputs:
  - name: aidlc-external-review
    path: aidlc-docs/operations/external-review.md
    kind: document
  - name: external-review-reconciliation
    path: artifacts/aws-aidlc/external-review-{timestamp}.md
    kind: document
---

## Objective

Close the loop that the other Operations sub-stages leave open. Deployment, observability, incident response, resilience and the RAI review are all authored by the people who built the system. An external reviewer that has never seen the design finds a different class of problem. Two AWS services do that review in minutes:

- **AWS Security Agent** (part of AWS Continuum) runs a full static code review of a source archive and returns findings with severity, confidence, code location, evidence chain and a suggested fix.
- **AWS DevOps Agent** (Ops Agent) maps the deployed resources, investigates incidents from logs, traces and metrics, and lists observability, resilience and IAM improvements.

Neither service knows which gaps the engagement already accepted. A PoC that deliberately runs without authentication will be reported as "no authentication". Without reconciliation the FDE either re-litigates every accepted gap or dismisses the whole report and misses the genuine defects inside it. This skill does the reconciliation and records it.

Evidence from the engagement this skill was written against (KYC prototype, 29 Security Agent findings, 5 of them High): 4 of the 5 Highs were already rows in `production-readiness.md` (authentication, authorisation, role separation, encryption at rest); the fifth was a new logic defect that the RAI review, the unit tests and the live evaluation had all missed; the DevOps Agent found the day's one production incident unprompted plus two defects nobody had listed. The reconciliation is the deliverable, not the raw report.

## Pre-flight

1. **Construction is complete.** `aidlc-docs/construction/build-and-test/` exists. If not: "Construction is not complete. Run `/aidlc-construction` first."
2. **Production-readiness list exists.** `aidlc-docs/operations/production-readiness.md` exists (sub-stage 5 of `/aidlc-operations`). It is the record the findings are reconciled against. If it does not exist, run sub-stage 5 first; do not reconcile against nothing.
3. **Account and region.** Confirm with the FDE which AWS account will host the review (the engagement's sandbox, never a customer production account) and that the operator has rights to create S3 buckets, IAM roles and the two agent spaces. Both services bill the account they run in; say so before creating anything.
4. **Data classification.** Read `state.intake.dataCeiling`. The source archive and the Ops Agent investigation leave the engagement account. If the ceiling is anything other than synthetic or de-identified, stop and get the customer's written approval first, and opt the Ops Agent space out of content collection via its self-service portal before use.

## Procedure

### Step 1: Security Agent code review

**1a. Package the source.** From the engagement root, create a ZIP of the workload source only. Exclude everything that is not code: virtual environments, `node_modules`, caches, build output, local secrets and `.env*` files, proof screenshots, large fixtures.

```
zip -r -q poc.zip . \
  -x '*/node_modules/*' -x '.git/*' -x '*/.venv/*' -x '*/__pycache__/*' \
  -x '*/.pytest_cache/*' -x '*/.mypy_cache/*' -x '.ruff_cache/*' \
  -x '*/dist/*' -x '*/build/*' -x '.env*' -x 'artifacts/proof/*'
ls -lh poc.zip        # expect single-digit MB, not hundreds
```

If the archive is larger than roughly 50 MB, the exclude list is incomplete. Fix it before uploading.

**1b. Upload.** At an AWS-hosted event the bucket and a pre-created code review exist; the upload URI is the `PocUploadTarget` output on the event dashboard. Self-paced, create them:

```
aws s3 mb s3://<unique-name>-security-agent-codescan --region us-east-1
aws s3 cp poc.zip s3://<unique-name>-security-agent-codescan/poc.zip
```

**1c. Create the Agent Space (self-paced only, once).** Console: AWS Security Agent, us-east-1. Set up: test target **Source code**; Agent Space name `<customer>-<workload>`; **IAM-only access**; Source repositories: skip (S3 is attached at review time); Additional configuration: add the bucket under **S3 buckets** so the service role can read it; complete setup. Then **Enable code review**, keep the bucket, choose **Security requirements and vulnerability findings**, save.

**1d. Run the review.** Open the Agent Space with admin access, **Code reviews**, **Create code review**: title `<customer>-<workload>-<appLevel>`, source **S3** with the `poc.zip` URI, the service role created above, automatic remediation **off**, sandbox validation **off** for the first run (it tries to deploy the archive and rarely succeeds for a multi-package workload). **Start test**. A few-MB archive takes 1–2 hours.

**1e. Collect.** When the run is complete, **Generate report** and download the PDF, or copy the Findings tab. Record the run ID.

### Step 2: DevOps Agent investigation

Skip this step, with a recorded deferral, if the workload was never deployed to AWS. The agent reasons over live resources only.

**2a. Create the Agent Space (self-paced only, once).** Console: AWS DevOps Agent, us-east-1. Name `<customer>-<workload>`; no specialists; auto-create the web-app role; account scope **Individual accounts** with an auto-created read role; **actions disabled**; defaults for the rest. The space scans the whole account, so resources in other regions are covered.

**2b. Map.** Open the web app (**Launch via IAM**) and ask, naming the resources so the first answer is not empty:

> Map the resources I just deployed for my agent app and explain how they connect. It is an Amazon Bedrock AgentCore runtime named `<runtime>` in `<region>` (ARN `<arn>`), with its execution role `<role>`, CloudWatch logs, and the S3 bucket `<bucket>`.

If the agent reports permissions it lacks (typically `bedrock-agentcore:Get*/List*` and `s3:ListBucket`), decide with the FDE whether to grant them to the read role. The mapping is useful without them.

**2c. Investigate.** Ask for a tracked investigation, not an in-chat scan:

> Investigate the health of my AgentCore deployment `<runtime>` in `<region>` using its log group and give me a root-cause summary of anything wrong.

Choose **Open an investigation** when offered. It appears under **Incidents** when complete.

**2d. Improvements.** In a separate message:

> What should I improve about this deployment's observability or resilience before handing it to a customer? Include alarms, metric filters and log retention.

**2e. Collect.** Copy the investigation summary (impact, root causes, key findings, mitigation plan, code change specification) and the improvements list.

### Step 3: Reconcile

Build one table with a row per finding from both sources. For each row decide a **disposition**, citing the evidence:

| Disposition | Meaning | What to cite |
|---|---|---|
| `accepted-gap` | The finding describes a control the engagement knowingly deferred. | The `production-readiness.md` row id (`R4`), or the `[MVP]`/`[Production]` requirement line. |
| `new-defect` | Real, not on any list. Must be fixed or explicitly deferred with an owner. | The code location; add a new row to `production-readiness.md` (or a bug in the Construction backlog if it is a PoC-scope defect). |
| `mitigated` | The finding is already addressed in code or configuration the reviewer could not see. | The commit, test or configuration that addresses it. "We think it's fine" is not evidence. |
| `false-positive` | The reviewer's evidence chain is wrong. | The specific step in the chain that does not hold. Mark it false-positive in the Security Agent UI as well so the next run does not repeat it. |
| `out-of-scope` | Build or developer tooling only, not reachable from the running workload, and not relevant at this appLevel. | Why it is unreachable. Use sparingly. |

Rules:

- Work Critical, then High, then Medium, then Low. Every Critical and High gets a disposition; Medium and Low may be grouped by risk type when the disposition and evidence are identical.
- A `new-defect` at Critical or High severity blocks the `/aidlc-operations` completion unless the FDE records an explicit deferral with an owner and a date. Record that deferral as a decision, never silently.
- Do not re-rate the reviewer's severity. If you disagree, say so in the disposition note and leave the original number in the table.
- DevOps Agent findings that match something already fixed (for example an incident whose fix was deployed later the same day) are `mitigated`, with the deploy time as evidence. The agent cannot see source, so it cannot tell.
- Count the results. The summary line is `N findings: a accepted-gap, b new-defect, c mitigated, d false-positive, e out-of-scope`.

### Step 4: Write the two documents

**`aidlc-docs/operations/external-review.md`** (short, link-first, like the other Operations documents):

```markdown
# Operations — External security and operations review

**Security Agent run:** <run id>, <date>, <Critical/High/Medium/Low counts>
**DevOps Agent investigation:** <investigation title or "deferred: not deployed">
**Reconciliation:** artifacts/aws-aidlc/external-review-<ts>.md
**Summary:** <N> findings: <a> accepted-gap, <b> new-defect, <c> mitigated, <d> false-positive, <e> out-of-scope

## New defects
| Finding | Severity | Location | Disposition owner | Target |
|---|---|---|---|---|

## Changes to production-readiness.md
- Added R<n>: ...

## Deferred Critical/High (explicit)
| Finding | Owner | Date | Decision evidence |
```

**`artifacts/aws-aidlc/external-review-{timestamp}.md`** holds the full reconciliation table (every finding, disposition, evidence) plus the DevOps Agent investigation summary and improvements list verbatim. Include the archive's exclude list and the run IDs so the review is reproducible.

### Step 5: Update the record

- Add new rows to `aidlc-docs/operations/production-readiness.md` for every `new-defect` that is MVP or Production scope. PoC-scope defects go to the Construction backlog with a reference to the finding.
- Append a row `External review | external-review.md | aws-aidlc (Security Agent + DevOps Agent) | complete | <ts>` to the sub-stage table in `aidlc-docs/operations/operations-plan.md`.
- Append a decision to `state/history.jsonl`:

```json
{"actor":"fde","kind":"aidlc-external-review-reconciled",
 "detail":{"securityRunId":"...","findings":29,"accepted":17,"newDefects":3,"mitigated":4,"falsePositive":1,"outOfScope":4,
           "deferredHigh":[],"artifact":"artifacts/aws-aidlc/external-review-<ts>.md",
           "evidence":{"source":"aidlc-audit","timestamp":"<iso of the FDE's acknowledgement>"}}}
```

- Log the FDE's verbatim acknowledgement of the dispositions in `aidlc-docs/audit.md`.

### Step 6: Re-run (optional, recommended before MVP)

Fix the `new-defect` rows, re-zip, re-upload to the same key, **Re-run** the code review, and re-reconcile. The second table should show the fixed rows as `mitigated` with the commit as evidence. Keep both artifacts; the delta is the evidence of remediation.

## Done when

- `aidlc-docs/operations/external-review.md` exists with a summary line whose counts add up to the total number of findings.
- Every Critical and High finding has a disposition with cited evidence; every `new-defect` has an owner or an explicit deferral decision.
- `aidlc-docs/operations/operations-plan.md` has the External review row.
- `state/history.jsonl` has an `aidlc-external-review-reconciled` decision.

## What this skill does NOT do

- **Does not fix the findings.** It produces the disposition table; fixes happen in Construction or the MVP backlog.
- **Does not replace the RAI review or the resilience review.** It is a third, independent pass; its value is that the reviewer had no part in the design.
- **Does not leave resources running.** When the engagement ends, delete the two Agent Spaces and the code-scan bucket and remove `poc.zip` from the repository (add it to `.gitignore`). The runtime cleanup belongs to the deployment sub-stage.

## Anti-patterns this skill rejects

- **Dismissing the report because "it's a PoC".** The accepted gaps are the point of the `accepted-gap` disposition; the new defects hide among them.
- **Marking a finding `mitigated` without a commit, test or configuration to cite.**
- **Re-rating severities downward in the table.** Disagree in the note; keep the reviewer's number.
- **Uploading an archive that contains `.env*`, credentials, or real customer data.** Check the exclude list and `dataCeiling` first.
- **Running the Security Agent on a repository the customer has not approved for upload to an AWS account they do not own.**
