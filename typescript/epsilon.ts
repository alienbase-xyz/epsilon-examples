// Shared Epsilon wiring for the TypeScript examples: one configured client
// plus a quote helper and a full quote → sign → submit limit-order helper.
//
// Env:
//   EPSILON_API_KEY     required — developers.epsilon.exchange/dashboard
//   EPSILON_WALLET_KEY  required for placing orders — 0x private key of a
//                       DEDICATED trading wallet with limited funds
//   EPSILON_REFERRER    optional — rev-share payout address: the referral
//                       leg of every fill you route is paid there on-chain

import { privateKeyToAccount } from 'viem/accounts'
import {
  apiPost,
  buildAndSignOrder,
  calculateTriggerPrice,
  fetchOrderRoute,
  formatUnits,
  parseUnits,
  tokenMeta,
  makePublicClient,
  DEFAULT_RPC_URL,
  type ApiConfig,
} from '@epsilon-exchange/sdk'

export const cfg: ApiConfig = {
  baseUrl: process.env.EPSILON_API_URL ?? 'https://api.epsilon.exchange',
  apiKey: process.env.EPSILON_API_KEY ?? '',
}

export const pub = makePublicClient(process.env.EPSILON_RPC_URL ?? DEFAULT_RPC_URL)

export const account = process.env.EPSILON_WALLET_KEY
  ? privateKeyToAccount(process.env.EPSILON_WALLET_KEY as `0x${string}`)
  : null

const REFERRER = process.env.EPSILON_REFERRER

export async function getQuote(tokenIn: string, tokenOut: string, amountIn: string) {
  const [inMeta, outMeta] = await Promise.all([
    tokenMeta(pub, tokenIn as `0x${string}`),
    tokenMeta(pub, tokenOut as `0x${string}`),
  ])
  const amountRaw = parseUnits(amountIn, inMeta.decimals)
  const route = await fetchOrderRoute(cfg, {
    tokenIn,
    tokenOut,
    amountIn: amountRaw.toString(),
    slippagePpm: 10_000,
    wallet: account?.address ?? '0x0000000000000000000000000000000000000000',
    referrer: REFERRER,
    orderType: 'limit', // fees are one order-kind × token-class cell; match the submit
  })
  return {
    sell: `${amountIn} ${inMeta.symbol}`,
    expectedOut: `${formatUnits(BigInt(route.best.amountOut), outMeta.decimals)} ${outMeta.symbol}`,
    priceImpactPpm: route.priceImpactPpm ?? null,
  }
}

/**
 * Quote → sign (locally, key never leaves the process) → submit.
 * Requires a prior router allowance on tokenIn (approveRouter in the SDK,
 * or approve once via app.epsilon.exchange).
 */
export async function placeLimitOrder(p: {
  tokenIn: string
  tokenOut: string
  amountIn: string
  limitPrice: string // tokenOut per 1 tokenIn, human units
}) {
  if (!account) throw new Error('EPSILON_WALLET_KEY is not set — read-only mode')
  const [inMeta, outMeta] = await Promise.all([
    tokenMeta(pub, p.tokenIn as `0x${string}`),
    tokenMeta(pub, p.tokenOut as `0x${string}`),
  ])
  const amountRaw = parseUnits(p.amountIn, inMeta.decimals)
  const route = await fetchOrderRoute(cfg, {
    tokenIn: p.tokenIn,
    tokenOut: p.tokenOut,
    amountIn: amountRaw.toString(),
    slippagePpm: 10_000,
    wallet: account.address,
    referrer: REFERRER,
    orderType: 'limit', // must match the submitted orderType — selects the fee cell
  })
  const signed = await buildAndSignOrder({
    account,
    tokenIn: p.tokenIn as `0x${string}`,
    tokenOut: p.tokenOut as `0x${string}`,
    amountIn: amountRaw,
    triggerPrice: calculateTriggerPrice(p.limitPrice, outMeta.decimals),
    tokenInDecimals: inMeta.decimals,
    deadline: Math.floor(Date.now() / 1000) + 24 * 3600,
    slippagePpm: 10_000,
    kind: 'limit',
    feeLegs: route.feeLegs,
  })
  const res = await apiPost<{ orderHash: string }>(cfg, '/v1/orders', { orderType: 'limit', ...signed })
  return { orderHash: res.orderHash, sell: `${p.amountIn} ${inMeta.symbol}`, at: `${p.limitPrice} ${outMeta.symbol}` }
}
