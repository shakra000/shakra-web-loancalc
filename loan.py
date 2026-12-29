#!/usr/bin/env python3
"""Shakra loan calculator, command line version.

Same maths as the page in docs/: a fixed-rate loan, one payment a month,
optional extra on top, in cents so nothing drifts.

    python3 loan.py --amount 18500 --rate 7.9 --years 5
    python3 loan.py --amount 18500 --rate 7.9 --years 5 --extra 50 --currency '$'
"""

import argparse
import sys

MONTHS = ["January", "February", "March", "April", "May", "June",
          "July", "August", "September", "October", "November", "December"]


def to_cents(value):
    return int(round(float(value) * 100))


def monthly_payment_cents(principal_cents, annual_rate_pct, months):
    if principal_cents <= 0:
        raise ValueError("The amount has to be more than zero.")
    if months <= 0:
        raise ValueError("The number of months has to be at least one.")
    rate = float(annual_rate_pct) / 100 / 12
    if rate < 0:
        raise ValueError("The interest rate cannot be negative.")
    if rate == 0:
        return int(round(principal_cents / months))
    pay = principal_cents * rate / (1 - (1 + rate) ** (-months))
    return int(round(pay))


def build_schedule(principal_cents, annual_rate_pct, months, extra_cents=0):
    rate = float(annual_rate_pct) / 100 / 12
    base = monthly_payment_cents(principal_cents, annual_rate_pct, months)
    balance = principal_cents
    rows = []
    total_paid = 0
    total_interest = 0

    for n in range(1, months + 1):
        interest = int(round(balance * rate))
        principal_part = base - interest + extra_cents
        if principal_part <= 0:
            raise ValueError("The payment is too small to cover the interest.")
        if principal_part >= balance:
            principal_part = balance
        balance -= principal_part
        payment = principal_part + interest
        rows.append({
            "n": n, "payment": payment, "interest": interest,
            "principal": principal_part, "balance": balance,
        })
        total_paid += payment
        total_interest += interest
        if balance == 0:
            break

    if balance > 0:
        # rounding can leave a few cents: they belong on the last payment
        last = rows[-1]
        last["principal"] += balance
        last["payment"] += balance
        last["balance"] = 0
        total_paid += balance
        balance = 0

    return {
        "rows": rows,
        "months_used": len(rows),
        "monthly": base,
        "total_paid": total_paid,
        "total_interest": total_interest,
    }


def yearly(rows):
    out = []
    for row in rows:
        y = (row["n"] - 1) // 12 + 1
        if not out or out[-1]["year"] != y:
            out.append({"year": y, "payment": 0, "interest": 0,
                        "principal": 0, "balance": row["balance"], "count": 0})
        year = out[-1]
        year["payment"] += row["payment"]
        year["interest"] += row["interest"]
        year["principal"] += row["principal"]
        year["balance"] = row["balance"]
        year["count"] += 1
    return out


def payoff_label(start, months_used):
    if not start:
        return ""
    try:
        year_s, month_s = start.split("-")[:2]
        year = int(year_s)
        month = int(month_s) - 1
    except (ValueError, AttributeError):
        return ""
    total = month + months_used
    return "%s %d" % (MONTHS[total % 12], year + total // 12)


def money(cents, symbol=""):
    sign = "-" if cents < 0 else ""
    value = abs(int(round(cents)))
    whole = "{:,}".format(value // 100)
    return "%s%s%s.%02d" % (sign, symbol, whole, value % 100)


def main(argv=None):
    ap = argparse.ArgumentParser(description="Loan and installment calculator.")
    ap.add_argument("--amount", type=float, required=True, help="how much you borrow, for example 18500")
    ap.add_argument("--rate", type=float, default=0.0, help="yearly interest percent, for example 7.9")
    ap.add_argument("--years", type=int, default=0, help="how many years you will pay")
    ap.add_argument("--months", type=int, default=0, help="extra months on top of the years")
    ap.add_argument("--extra", type=float, default=0.0, help="extra paid every month")
    ap.add_argument("--currency", default="", help="symbol shown in front of the numbers, for example $")
    ap.add_argument("--start", default="", help="first payment month, YYYY-MM")
    ap.add_argument("--monthly-table", action="store_true", help="print every month instead of every year")
    args = ap.parse_args(argv)

    months = args.years * 12 + args.months
    try:
        plain = build_schedule(to_cents(args.amount), args.rate, months, 0)
        plan = build_schedule(to_cents(args.amount), args.rate, months, to_cents(args.extra))
    except ValueError as err:
        print("Cannot work this out: %s" % err)
        return 2

    symbol = args.currency
    end = payoff_label(args.start, plan["months_used"])

    print("Amount borrowed:  %s" % money(to_cents(args.amount), symbol))
    print("Interest a year:  %s%%" % args.rate)
    print("Payment:          %s a month%s" % (
        money(plan["monthly"], symbol),
        " plus %s extra" % money(to_cents(args.extra), symbol) if args.extra else ""))
    print("Payments:         %d%s" % (plan["months_used"], " ending in " + end if end else ""))
    print("Total paid:       %s" % money(plan["total_paid"], symbol))
    print("Of which interest:%s" % money(plan["total_interest"], symbol))

    if args.extra:
        saved = plain["total_interest"] - plan["total_interest"]
        shorter = plain["months_used"] - plan["months_used"]
        print("Extra %s a month: %d months earlier, %s less interest" % (
            money(to_cents(args.extra), symbol), shorter, money(saved, symbol)))

    print("")
    if args.monthly_table:
        print("Month   Paid            Interest        Off the loan    Still owed")
        for row in plan["rows"]:
            print("%5d   %-15s %-15s %-15s %s" % (
                row["n"], money(row["payment"], symbol), money(row["interest"], symbol),
                money(row["principal"], symbol), money(row["balance"], symbol)))
    else:
        print("Year    Paid            Interest        Off the loan    Still owed")
        for year in yearly(plan["rows"]):
            print("%5d   %-15s %-15s %-15s %s" % (
                year["year"], money(year["payment"], symbol), money(year["interest"], symbol),
                money(year["principal"], symbol), money(year["balance"], symbol)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
