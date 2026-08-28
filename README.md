# Epsilon examples

Working examples for building on [Epsilon](https://developers.epsilon.exchange)
— the limit-order DEX on Robinhood Chain (chain id 4663). Non-custodial by
construction: orders are EIP-712 messages signed locally; funds stay in the
maker's wallet until keepers fill on-chain.

| Example | Stack | What it shows |
|---|---|---|
| [`python/dca_cron.py`](python/dca_cron.py) | Python + `epsilon-exchange` | Cron-scheduled trader: quote → sign → submit in one file |
| [`typescript/langchain-tools.ts`](typescript/langchain-tools.ts) | LangChain | Quote + limit-order tools for any LangChain agent |
| [`typescript/vercel-ai-tools.ts`](typescript/vercel-ai-tools.ts) | Vercel AI SDK | Same two tools for `streamText`/`generateText` |
| [`typescript/telegram-bot.ts`](typescript/telegram-bot.ts) | grammY | Telegram trading bot with two-step confirm |

No code at all? Use the [MCP server](https://developers.epsilon.exchange/mcp.html)
(`npx -y @epsilon-exchange/mcp`) from Cursor, Claude, or any MCP client, or the
[skills bundle](https://github.com/alienbase-xyz/epsilon-plugin)
(`npx skills add alienbase-xyz/epsilon-plugin`).

## Setup

1. **API key** (free, self-serve): [developers.epsilon.exchange/dashboard](https://developers.epsilon.exchange/dashboard) → `EPSILON_API_KEY`
2. **Trading wallet**: a **dedicated** wallet with limited funds — never your
   main wallet → `EPSILON_WALLET_KEY`
3. **Router allowance** (one-time per token you sell): approve via
   [app.epsilon.exchange](https://app.epsilon.exchange) or the SDK's
   `approveRouter` helper.

```bash
# TypeScript
cd typescript && npm install && npx tsx telegram-bot.ts

# Python
cd python && pip install -r requirements.txt && ./dca_cron.py
```

## Earn rev-share on the flow you route

Set `EPSILON_REFERRER=0xYourAddress` (all examples pass it through) and the
referral leg of every fill you route is paid to that address **on-chain, from
your first fill — no registration**. It never changes what your users pay:
the fee rate is policy-set server-side; only the destination is yours.
Building a real product? Apply for builder-tier rate limits (5×) on the
[dashboard](https://developers.epsilon.exchange/dashboard).

## Reference

- Agent index (ground truth + codegen rules): [developers.epsilon.exchange/AGENTS.md](https://developers.epsilon.exchange/AGENTS.md)
- API reference: [developers.epsilon.exchange/api](https://developers.epsilon.exchange/api/)
- SDKs: [`@epsilon-exchange/sdk`](https://www.npmjs.com/package/@epsilon-exchange/sdk) (TS) · `epsilon-exchange` (Python)
- Full LLM context: [llms-full.txt](https://developers.epsilon.exchange/llms-full.txt)

## Risk disclosure

Trading is at your own risk. These examples are MIT-licensed starting points,
not financial advice. Always use a dedicated wallet, start with small
amounts, and keep human confirmation on anything that moves money.
