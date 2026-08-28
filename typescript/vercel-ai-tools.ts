// Epsilon tools for the Vercel AI SDK (`ai` package). Drop into streamText /
// generateText:
//
//   import { epsilonTools } from './vercel-ai-tools'
//   const result = await streamText({ model, tools: epsilonTools, prompt })
//
// Safety: keep EPSILON_WALLET_KEY on a dedicated wallet with limited funds.
// In production, route place_limit_order through a human-approval step
// (e.g. the AI SDK's tool-approval flow) before execution.

import { tool } from 'ai'
import { z } from 'zod'
import { getQuote, placeLimitOrder } from './epsilon.js'

const addr = z.string().regex(/^0x[0-9a-fA-F]{40}$/, 'ERC-20 token address')

export const epsilonTools = {
  epsilon_get_quote: tool({
    description:
      'Get the best executable quote for swapping one token for another on Epsilon (Robinhood Chain DEX). Read-only.',
    inputSchema: z.object({
      token_in: addr,
      token_out: addr,
      amount_in: z.string().describe('amount of token_in to sell, human units'),
    }),
    execute: ({ token_in, token_out, amount_in }) => getQuote(token_in, token_out, amount_in),
  }),

  epsilon_place_limit_order: tool({
    description:
      'Place a non-custodial limit order on Epsilon. Signs locally; funds stay in the wallet until keepers ' +
      'fill on-chain. MOVES MONEY when filled — confirm with the user first.',
    inputSchema: z.object({
      token_in: addr,
      token_out: addr,
      amount_in: z.string(),
      limit_price: z.string().describe('token_out per 1 token_in, human units'),
    }),
    execute: ({ token_in, token_out, amount_in, limit_price }) =>
      placeLimitOrder({ tokenIn: token_in, tokenOut: token_out, amountIn: amount_in, limitPrice: limit_price }),
  }),
}
