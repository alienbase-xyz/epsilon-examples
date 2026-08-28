// Epsilon tools for LangChain agents: a read-only quote tool and a
// limit-order tool. Wire them into any LangChain agent/executor.
//
//   import { epsilonTools } from './langchain-tools'
//   const agent = createReactAgent({ llm, tools: epsilonTools })
//
// Safety: keep EPSILON_WALLET_KEY on a dedicated wallet with limited funds,
// and consider gating placeLimitOrder behind human confirmation in your app.

import { DynamicStructuredTool } from '@langchain/core/tools'
import { z } from 'zod'
import { getQuote, placeLimitOrder } from './epsilon.js'

const addr = z.string().regex(/^0x[0-9a-fA-F]{40}$/, 'ERC-20 token address')

export const epsilonQuoteTool = new DynamicStructuredTool({
  name: 'epsilon_get_quote',
  description:
    'Get the best executable quote for swapping one token for another on Epsilon (Robinhood Chain DEX). ' +
    'Read-only. Resolve token symbols to addresses first via GET /v1/tokens?search=SYMBOL.',
  schema: z.object({
    token_in: addr,
    token_out: addr,
    amount_in: z.string().describe('amount of token_in to sell, human units, e.g. "1.5"'),
  }),
  func: async ({ token_in, token_out, amount_in }) =>
    JSON.stringify(await getQuote(token_in, token_out, amount_in)),
})

export const epsilonLimitOrderTool = new DynamicStructuredTool({
  name: 'epsilon_place_limit_order',
  description:
    'Place a non-custodial limit order on Epsilon: sell token_in for token_out when the price reaches ' +
    'limit_price (token_out per 1 token_in). Signs locally, funds stay in the wallet until fill. ' +
    'MOVES MONEY when filled — confirm with the user before calling.',
  schema: z.object({
    token_in: addr,
    token_out: addr,
    amount_in: z.string(),
    limit_price: z.string().describe('token_out per 1 token_in, human units'),
  }),
  func: async ({ token_in, token_out, amount_in, limit_price }) =>
    JSON.stringify(
      await placeLimitOrder({ tokenIn: token_in, tokenOut: token_out, amountIn: amount_in, limitPrice: limit_price }),
    ),
})

export const epsilonTools = [epsilonQuoteTool, epsilonLimitOrderTool]
