// Minimal Epsilon Telegram bot (grammY): /price and /buy with confirmation.
//
//   TELEGRAM_BOT_TOKEN=... EPSILON_API_KEY=eps_... EPSILON_WALLET_KEY=0x... \
//     npx tsx telegram-bot.ts
//
// This trades ONE wallet (the bot operator's). To build a multi-user bot,
// give each user their own wallet + key server-side, set EPSILON_REFERRER
// to your payout address, and apply for builder-tier rate limits at
// https://developers.epsilon.exchange/dashboard

import { Bot } from 'grammy'
import { apiGet } from '@epsilon-exchange/sdk'
import { cfg, getQuote, placeLimitOrder } from './epsilon.js'

const bot = new Bot(process.env.TELEGRAM_BOT_TOKEN ?? '')
const pending = new Map<number, { tokenIn: string; tokenOut: string; amountIn: string; limitPrice: string }>()

async function resolve(symbol: string): Promise<{ address: string; symbol: string }> {
  const r = await apiGet<{ tokens: { address: string; symbol: string }[] }>(
    cfg,
    `/v1/tokens?search=${encodeURIComponent(symbol)}&limit=1`,
  )
  if (!r.tokens.length) throw new Error(`unknown token: ${symbol}`)
  return r.tokens[0]
}

bot.command('start', (ctx) =>
  ctx.reply('Commands:\n/price 1 WETH USDG — quote\n/buy 10 USDG WETH 3000 — limit order (asks to confirm)'),
)

// /price <amount> <sell> <buy>
bot.command('price', async (ctx) => {
  try {
    const [amount, sellSym, buySym] = (ctx.match ?? '').trim().split(/\s+/)
    const [sell, buy] = await Promise.all([resolve(sellSym), resolve(buySym)])
    const q = await getQuote(sell.address, buy.address, amount)
    await ctx.reply(`${q.sell} → ${q.expectedOut}${q.priceImpactPpm ? ` (impact ${q.priceImpactPpm} ppm)` : ''}`)
  } catch (e) {
    await ctx.reply(`error: ${e instanceof Error ? e.message : e}`)
  }
})

// /buy <amountIn> <sell> <buy> <limitPrice>  → two-step confirm
bot.command('buy', async (ctx) => {
  try {
    const [amountIn, sellSym, buySym, limitPrice] = (ctx.match ?? '').trim().split(/\s+/)
    const [sell, buy] = await Promise.all([resolve(sellSym), resolve(buySym)])
    pending.set(ctx.from!.id, { tokenIn: sell.address, tokenOut: buy.address, amountIn, limitPrice })
    await ctx.reply(
      `Limit order: sell ${amountIn} ${sell.symbol} → ${buy.symbol} @ ${limitPrice}. Send /confirm to place it.`,
    )
  } catch (e) {
    await ctx.reply(`error: ${e instanceof Error ? e.message : e}`)
  }
})

bot.command('confirm', async (ctx) => {
  const p = pending.get(ctx.from!.id)
  if (!p) return ctx.reply('nothing to confirm — use /buy first')
  pending.delete(ctx.from!.id)
  try {
    const res = await placeLimitOrder(p)
    await ctx.reply(`placed ✓ ${res.sell} @ ${res.at}\norder: ${res.orderHash}`)
  } catch (e) {
    await ctx.reply(`error: ${e instanceof Error ? e.message : e}`)
  }
})

bot.start()
console.log('Epsilon Telegram bot running')
