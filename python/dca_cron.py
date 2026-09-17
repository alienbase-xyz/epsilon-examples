#!/usr/bin/env python3
"""Cron DCA trader — buys a fixed USDG amount of a target token on every run.

Schedule it with cron (daily at 09:00):

    0 9 * * *  cd /path/to/epsilon-examples/python && ./dca_cron.py

Epsilon also has NATIVE DCA orders (one signature covers the whole
schedule, keepers execute on-chain — no cron needed); this example uses a
plain limit order per run so the full quote → sign → submit loop is visible
in one file. For native DCA see https://developers.epsilon.exchange/

Env:
    EPSILON_API_KEY      required — https://developers.epsilon.exchange/dashboard
    EPSILON_WALLET_KEY   required — 0x private key of a DEDICATED trading
                         wallet with limited funds (never your main wallet)
    TARGET_TOKEN         token address to buy (default: WETH on Robinhood Chain)
    USD_PER_RUN          how many USDG to spend per run (default: 10)
    EPSILON_REFERRER     optional — your rev-share payout address; the
                         referral leg of each fill is paid there on-chain

One-time setup: the router needs a USDG allowance from the trading wallet.
Approve it once via the app (https://app.epsilon.exchange) or with the
TypeScript SDK's approveRouter helper — see ../typescript/.
"""

import os
import sys
import time

from eth_account import Account
from epsilon_exchange import (
    EpsilonClient,
    USDG_ADDRESS,
    USDG_DECIMALS,
    build_and_sign_order,
    calculate_trigger_price,
    format_units,
    parse_units,
)

WETH = "0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73"

API_KEY = os.environ["EPSILON_API_KEY"]
WALLET_KEY = os.environ["EPSILON_WALLET_KEY"]
TARGET = os.environ.get("TARGET_TOKEN", WETH)
USD_PER_RUN = os.environ.get("USD_PER_RUN", "10")
REFERRER = os.environ.get("EPSILON_REFERRER")  # optional rev-share payout

SLIPPAGE_PPM = 10_000  # 1%


def main() -> int:
    client = EpsilonClient(api_key=API_KEY)
    wallet = Account.from_key(WALLET_KEY).address
    amount_in = parse_units(USD_PER_RUN, USDG_DECIMALS)

    # Resolve the target token's metadata (decimals, symbol) by address.
    tokens = client.search_tokens(TARGET, limit=1)["tokens"]
    if not tokens:
        print(f"unknown token {TARGET}", file=sys.stderr)
        return 1
    target = tokens[0]

    # Route: price + the fee legs the indexer will exact-match on submit.
    route = client.order_route(
        USDG_ADDRESS, TARGET, amount_in,
        slippage_ppm=SLIPPAGE_PPM, wallet=wallet, referrer=REFERRER,
        order_type="limit",  # fees are one order-kind × token-class cell; match the submit
    )
    expected_out = int(route["best"]["amountOut"])
    print(f"route: {USD_PER_RUN} USDG -> {format_units(expected_out, target['decimals'])} {target['symbol']}")

    # Limit price at the current route price: eligible to fill immediately,
    # but never worse than quoted + slippage.
    price_out_per_in = format_units(
        expected_out * 10**USDG_DECIMALS // amount_in, target["decimals"]
    )
    signed = build_and_sign_order(
        WALLET_KEY,
        USDG_ADDRESS,
        TARGET,
        amount_in,
        trigger_price=calculate_trigger_price(price_out_per_in, target["decimals"]),
        token_in_decimals=USDG_DECIMALS,
        deadline=int(time.time()) + 6 * 3600,  # give keepers 6h, then expire
        slippage_ppm=SLIPPAGE_PPM,
        kind="limit",
        fee_legs=route.get("feeLegs"),
    )
    res = client.submit_order(signed, "limit")
    print(f"placed: {res['orderHash']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
