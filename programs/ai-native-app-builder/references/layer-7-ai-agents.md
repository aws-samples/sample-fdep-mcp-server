# Layer 7 — AI Agents

## Purpose

Multi-agentic autonomous execution. This is the intelligence layer — where AI agents are built, configured with tools, connected to knowledge, and orchestrated together. **Strongest layer at 95% coverage.**

## Coverage: 95% (Excellent — 30+ samples across both catalogs)

## Deep-dive: Deploying agents on AWS

**Reference material in this engagement** (no Docker, no repository required):

- `deployment-agentcore-overview.md` — decision guide: AgentCore CLI vs Starter Toolkit, deployment modes (direct code deploy, container via CodeBuild), 10 production gotchas, troubleshooting, security checklist
- `deployment-agentcore-cli.md` — `agentcore create / dev / deploy / invoke` workflow with framework selection, hot reload, project templates
- `deployment-agentcore-services.md` — full inventory of AgentCore services: Runtime, Memory, Gateway, Code Interpreter, Browser, Observability, Evaluation, Identity, Policy — with selection criteria
- `deployment-agentcore-starter-toolkit.md` — Python `bedrock-agentcore-starter-toolkit` walkthrough including IaC generation (CDK/Terraform), local testing, programmatic invocation

## Capabilities

### 1. AI Agent Builder

**Coverage:** ✅ Both (Accel #12 + Agentic #7, #8, #40, #50)

| Resource | Link |
|----------|------|
| Bedrock Agent Samples | https://github.com/awslabs/amazon-bedrock-agent-samples |
| AgentCore Samples (13) | https://github.com/awslabs/amazon-bedrock-agentcore-samples |
| Bedrock Engineer | https://github.com/aws-samples/bedrock-engineer |
| Strands Agents SDK | https://github.com/strands-agents/sdk-python |
| Strands Agents Samples | https://github.com/strands-agents/samples |

**Three agent approaches:**

| Approach | Framework | Best For | Deployment |
|----------|-----------|----------|------------|
| Strands Agents | Python SDK | Custom agents, full control, any model | AgentCore Runtime or Lambda |
| Bedrock Agents | Managed | Quick setup, action groups, managed orchestration | Bedrock service |
| Multi-framework | LangGraph, CrewAI | Team already uses these | AgentCore Runtime |

**Strands Agent pattern:**

```python
from strands import Agent, tool
from strands.models.bedrock import BedrockModel

@tool
def my_tool(param: str) -> dict:
    """Tool description for the agent."""
    # Implementation
    return {"result": "..."}

# Resolve <current-inference-profile-id> live via the AWS MCP server — see
# bedrock-model-selection.md. Do not hardcode a dated model ID.
model = BedrockModel(model_id="<current-inference-profile-id>")
agent = Agent(model=model, system_prompt="...", tools=[my_tool])
response = agent("User message")
```

**Bedrock Agent pattern:**

```python
# CDK
agent = bedrock.CfnAgent(self, "MyAgent",
    agent_name="claims-agent",
    foundation_model="<current-inference-profile-id>",  # resolve live — see bedrock-model-selection.md
    instruction="You are a claims processing agent...",
    action_groups=[...],
    knowledge_bases=[...],
)
```

### 2. Enterprise Search (RAG)

**Coverage:** ✅ Both (Accel #1, #3 + Agentic #9, #37)

| Resource | Link |
|----------|------|
| Amazon Bedrock RAG | https://github.com/aws-samples/amazon-bedrock-rag |
| Deep Researcher | https://github.com/aws-samples/sample-bedrock-deep-researcher |
| Semantic Search | https://github.com/aws-samples/amazon-bedrock-samples |

### 3. Team of Agents (Multi-Agent)

**Coverage:** ✅ Both (Accel #11 + Agentic #10, #13, #34, #86)

| Resource | Link |
|----------|------|
| Agent Squad (Multi-Agent Orchestrator) | https://github.com/awslabs/multi-agent-orchestrator |
| Multi-Agent Workshop | https://github.com/aws-samples/bedrock-multi-agents-collaboration-workshop |
| Multi-Agent Orchestration Guidance | https://aws.amazon.com/solutions/guidance/multi-agent-orchestration-on-aws/ |
| Bedrock Multi-Agent Collaboration | https://docs.aws.amazon.com/bedrock/latest/userguide/agents-multi-agent-collaboration.html |

**Multi-agent patterns:**

| Pattern | When | How |
|---------|------|-----|
| Supervisor + Collaborators | Complex tasks needing specialization | Bedrock Multi-Agent Collaboration |
| Classifier + Specialists | Intent routing to domain experts | Agent Squad |
| Peer Collaboration | Agents negotiate/debate | Custom with A2A protocol |
| Pipeline | Sequential processing stages | Step Functions + multiple agents |

### 4. Multi-turn Chatbot

**Coverage:** 🔵 Accel #6

| Resource | Link |
|----------|------|
| Bedrock Chat | https://github.com/aws-samples/bedrock-chat |
| AWS GenAI LLM Chatbot | https://github.com/aws-samples/aws-genai-llm-chatbot |

### 5. Intent Recognition & Routing

**Coverage:** 🔵 Accel #7

| Resource | Link |
|----------|------|
| Agent Squad (classifier) | https://github.com/awslabs/multi-agent-orchestrator |
| Amazon Lex V2 | https://docs.aws.amazon.com/lexv2/latest/dg/what-is.html |

### 6. Voice AI

**Coverage:** 🔵 Accel #8

| Resource | Link |
|----------|------|
| Amazon Transcribe | https://docs.aws.amazon.com/transcribe/latest/dg/what-is.html |
| Amazon Polly | https://docs.aws.amazon.com/polly/latest/dg/what-is.html |
| Amazon Nova Sonic (speech-to-speech) | https://aws.amazon.com/blogs/aws/introducing-amazon-nova-2-sonic/ |

### 7. Multi-language Support

**Coverage:** 🔵 Accel #9

| Resource | Link |
|----------|------|
| Connect Chat Translate | https://github.com/aws-samples/amazon-connect-chat-translate |
| Bedrock Translation | https://aws-samples.github.io/amazon-bedrock-samples/genai-use-cases/text-generation/how_to_work_with_text_translation_w_bedrock/ |

### 8. LLM Agnostic / Multi-Framework

**Coverage:** 🟢 Agentic #49, #66-73

| Resource | Link |
|----------|------|
| Agentic Frameworks on AWS | https://github.com/aws-samples/sample-agentic-frameworks-on-aws |
| Strands TypeScript SDK | https://github.com/strands-agents/sdk-typescript |
| Agent SOP | https://github.com/strands-agents/agent-sop |

Supports: Strands, LangGraph, CrewAI, AutoGen — all deployable on AgentCore Runtime.

### 9. Contact Center Agent

**Coverage:** 🟢 Agentic #14

| Resource | Link |
|----------|------|
| Contact Center GenAI Agent | https://github.com/aws-samples/contact-center-genai-agent |

Amazon Connect + Lex + Bedrock KB integration.

### 10. Guardrails

**Coverage:** ✅ Both (Accel #14 + Agentic #33)

| Resource | Link |
|----------|------|
| Guardrails API | https://aws-samples.github.io/amazon-bedrock-samples/introduction-to-bedrock/bedrock_apis/02_guardrails_api/ |
| CfnGuardrail CDK | https://docs.aws.amazon.com/cdk/api/v2/docs/aws-cdk-lib.aws_bedrock.CfnGuardrail.html |

**Always add guardrails:**

```python
guardrail = bedrock.CfnGuardrail(self, "AppGuardrail",
    name="app-guardrail",
    blocked_input_messaging="I cannot process that request.",
    blocked_output_messaging="I cannot provide that information.",
    content_policy_config=bedrock.CfnGuardrail.ContentPolicyConfigProperty(
        filters_config=[
            {"type": "HATE", "input_strength": "HIGH", "output_strength": "HIGH"},
            {"type": "VIOLENCE", "input_strength": "HIGH", "output_strength": "HIGH"},
        ]
    ),
    sensitive_information_policy_config=bedrock.CfnGuardrail.SensitiveInformationPolicyConfigProperty(
        pii_entities_config=[
            {"type": "EMAIL", "action": "ANONYMIZE"},
            {"type": "PHONE", "action": "ANONYMIZE"},
            {"type": "US_SOCIAL_SECURITY_NUMBER", "action": "BLOCK"},
        ]
    ),
)
```

## Agent Design Principles

1. **Single responsibility** — Each agent should do one thing well
2. **Clear tool descriptions** — LLM selects tools based on docstrings; be precise
3. **Fail gracefully** — Tools should return error dicts, not raise exceptions
4. **Human escalation** — Always have an escape hatch for edge cases
5. **Guardrails always on** — Never deploy without content filtering
6. **Session management** — Use AgentCore Memory for multi-turn context
7. **Evaluation before production** — Test with diverse inputs, measure quality

## Advanced Agent Patterns (from Agentic Catalog)

### Reflection Pattern (Agentic #22)

Agent reviews and self-corrects its own output before returning:

```python
# Agent generates response → reviews it → corrects if needed
REFLECTION_PROMPT = """Review your previous response for:
1. Factual accuracy (grounded in retrieved data)
2. Completeness (all user questions answered)
3. Tone (professional, empathetic)
If issues found, provide a corrected response. If acceptable, return as-is."""
```

Reference: https://builder.aws.com/content/2zo16pNcEvQHtHpwSa...

### Agent-to-Agent (A2A) Protocol (Agentic #24)

Standard protocol for agents to communicate with each other across systems:

```python
# Agent A calls Agent B via A2A protocol on AgentCore Runtime
# Enables cross-team, cross-framework agent collaboration
```

### Computer Use / Browser Automation (Agentic #30)

Agent controls a browser to interact with web applications:

```python
# Bedrock Agents Computer Use — automate web-based workflows
# Use case: Fill forms, extract data from legacy web apps, test UIs
```

### Dynamic Inline Agents (Agentic #31)

Configure agent behavior at runtime without redeployment:

```python
# Create agent configuration dynamically based on user role/context
# Useful for multi-tenant apps where each tenant has different rules
```

### Custom Orchestrator (Agentic #32)

Build custom routing logic instead of using default orchestration:

```python
# Override default ReAct loop with custom decision logic
# Useful when you need deterministic routing for certain inputs
```

### Agent SOP — Standard Operating Procedures (Agentic #46)

Structure agent behavior around documented SOPs:

```python
# Agent follows step-by-step procedures from SOP documents
# Combines RAG (retrieve SOP) + structured execution
```

Reference: https://github.com/strands-agents/agent-sop

### Durable Agent Workflows — Temporal + Strands (Agentic #113)

Agent workflows that survive failures and can resume:

```python
# Temporal provides durable execution guarantees
# Agent state persists across crashes, timeouts, deployments
# Use for long-running multi-step processes (claims, onboarding)
```

Reference: https://github.com/temporal-community/bedrock-agen...

## Field-Tested Patterns (from engagements)

These two came out of a multi-agent KYC prototype on AgentCore Runtime with Strands. Both failed in a live run and were found by AWS DevOps Agent afterwards; neither is covered by the samples above.

### Normalise images before a Bedrock Converse call

`ConverseStream` checks the image's base64-encoded size and rejects anything over 5 MB (5,242,880 bytes), so the largest raw file that passes is about 3.9 MB (3,932,160 bytes). Observed: a 4,277,396-byte PNG became 5,703,196 bytes once encoded (`ValidationException: image exceeds 5 MB maximum: 5703196 bytes > 5242880 bytes`). Some model families enforce lower limits and smaller long edges. A scanned identity document or a phone photo can easily exceed this, so an agent that forwards uploads unchanged fails on ordinary input, and the failure is deterministic: retrying the same bytes fails the same way.

```python
# agents/.../normalize.py — shrink until it fits, log what you sent, fail with a named error
from io import BytesIO
from PIL import Image

MAX_BYTES = 3_500_000      # raw bytes; about 4.7 MB once base64-encoded, under the 5 MB limit
MAX_EDGE = 2048            # long edge; smaller is fine for OCR-style extraction

class ImageTooLarge(ValueError): ...

def normalize_image(data: bytes, media_type: str) -> tuple[bytes, str, dict]:
    if len(data) <= MAX_BYTES and media_type in ("image/jpeg", "image/png", "image/webp"):
        return data, media_type, {"original_bytes": len(data), "sent_bytes": len(data), "resized": False}
    img = Image.open(BytesIO(data)); img.thumbnail((MAX_EDGE, MAX_EDGE))
    for quality in (90, 80, 70, 60):
        out = BytesIO(); img.convert("RGB").save(out, "JPEG", quality=quality, optimize=True)
        if out.tell() <= MAX_BYTES:
            return out.getvalue(), "image/jpeg", {"original_bytes": len(data), "sent_bytes": out.tell(), "resized": True}
    raise ImageTooLarge(f"could not reduce {len(data)} bytes under {MAX_BYTES}")
```

Rules: do it in the agent, not only in the UI upload cap (the agent is callable without the UI); log `original_bytes` and `sent_bytes` with the case/session id; treat `ImageTooLarge` as a terminal input error, never as something to retry; and make `ValidationException` non-retryable in your specialist retry loop while keeping retries for throttling and 5xx.

### Make in-stream failures visible on AgentCore Runtime

With `BedrockAgentCoreApp` and a streaming entrypoint, the HTTP 200 and the `AgentCore.Runtime.Invoke` span are committed when the stream starts. A specialist that fails *after* that point (model `ValidationException`, tool error, guard halt) is reported to the caller as an event inside a successful response. Observed on a real incident: the runtime `Errors`/`SystemErrors` metrics stayed at 0, every invoke span was `OK`, no alarm fired, and the only trace of the failure was a structured log line. An operator watching dashboards would not know the case failed.

Do all three:

1. **Terminal error event.** End the stream with an explicit `{"type": "error", "step": ..., "error": ...}` event the caller can detect, and have the caller treat its absence of a final result as failure.
2. **Mark the span.** In the entrypoint's exception path and on guard halt, set the current span's status before returning:
   ```python
   from opentelemetry import trace
   from opentelemetry.trace import Status, StatusCode
   span = trace.get_current_span()
   span.set_status(Status(StatusCode.ERROR, f"{step} failed: {reason}"))
   span.record_exception(exc)   # when there is one
   ```
   The span then shows `ERROR` in `aws/spans` and Transaction Search, which is what DevOps Agent and dashboards key on.
3. **Metric filter + alarm on the log line.** Log every specialist outcome as structured JSON with a stable key (`"msg": "specialist failed"`), add a CloudWatch Logs metric filter on the runtime log group for it, and alarm on `>= 1` per period. Manage the filter and alarm with the runtime's deployment so they are not forgotten on redeploy.

Also set a retention period on the runtime log group (`/aws/bedrock-agentcore/runtimes/<id>-DEFAULT` is created with none) and, for workloads that touch personal data, a data protection policy.

## Build Checklist

- [ ] Choose agent framework (Strands, Bedrock Agents, or multi-framework)
- [ ] Define system prompt with clear role, capabilities, and rules
- [ ] Implement tools with proper type hints and docstrings
- [ ] Add guardrails (content filtering + PII protection)
- [ ] Set up Knowledge Base for RAG (if needed)
- [ ] Implement session/memory management
- [ ] Add human escalation path for edge cases
- [ ] Test with diverse inputs and edge cases
- [ ] Set up evaluation metrics
- [ ] Normalise image inputs before Converse (size and long edge) and make ValidationException non-retryable
- [ ] On streaming runtimes, emit a terminal error event, set the span status to ERROR, and alarm on the failure log line

## Common Mistakes

1. **Vague system prompts** — Be specific about what the agent can/cannot do
2. **Tools without error handling** — Every tool should catch exceptions and return error dicts
3. **No token limits** — Set max_tokens to prevent runaway responses
4. **Missing guardrails** — Always deploy with content filtering enabled
5. **No evaluation** — Test with adversarial inputs before production
6. **Monolithic agent** — Split into specialized agents if handling >5 distinct tasks
7. **Forwarding uploads to the model unchanged** — Converse rejects images whose base64 encoding is over 5 MB (a raw file over about 3.9 MB); downscale and re-encode first, and do not retry a ValidationException
8. **Trusting HTTP 200 on a streaming runtime** — a failure after the stream opens leaves Errors=0 and an OK span; mark the span and alarm on the log line
