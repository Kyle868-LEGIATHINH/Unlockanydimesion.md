# AI Provider Compatibility Record

Date checked: 2026-11-09

## Primary model

- OpenCode provider: `agentrouter`
- Exact catalog ID: `agentrouter/gpt-5.6-sol`
- Catalog state: active
- Catalog variants: `none`, `low`, `medium`, `high`, `xhigh`, `max`
- Configured OpenAI-compatible base URL: `https://co.agentrouter.org/v1`
- The current OpenCode session successfully used function/tool calls with this model.
- The provider portal documents OpenAI-compatible configuration and `/v1/models`; it does not document wallet or usage endpoints.
- OpenCode's model catalog currently stores zero pricing for this route. That is not treated as evidence of zero provider charges.
- Raw reasoning fields, raw streaming schema, and provider-side billing metadata were not independently probed with an extra paid request. OpenCode model variants are the supported abstraction used by this session.

## Execution ownership

GPT-5.6 Sol is the sole primary engineering model. No secondary-model handoff is planned. Do not switch to another paid provider without explicit user authorization.

## Naming collision warning

Search results expose a separate product at `api.agentrouter.to` with `/wallet` and `/usage`, authenticated by `aak_...` keys. The configured inference service is `co.agentrouter.org`. No evidence establishes that these hosts share accounts or credentials. The monitoring script therefore does not call the `.to` wallet API by default.
