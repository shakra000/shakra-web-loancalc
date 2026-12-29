#!/usr/bin/env python3
"""Checks for the loan maths in loan.py. Run: python3 tests/test_loan.py"""

import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))

import loan  # noqa: E402


class PaymentTest(unittest.TestCase):
    def test_no_interest(self):
        self.assertEqual(loan.monthly_payment_cents(1200000, 0, 12), 100000)

    def test_twelve_percent_one_year(self):
        pay = loan.monthly_payment_cents(1000000, 12, 12)
        self.assertLessEqual(abs(pay - 88849), 1)

    def test_longer_term_costs_less_each_month(self):
        self.assertLess(loan.monthly_payment_cents(1000000, 12, 60),
                        loan.monthly_payment_cents(1000000, 12, 12))

    def test_zero_amount_is_refused(self):
        with self.assertRaises(ValueError):
            loan.monthly_payment_cents(0, 12, 12)

    def test_zero_term_is_refused(self):
        with self.assertRaises(ValueError):
            loan.monthly_payment_cents(100000, 12, 0)

    def test_negative_rate_is_refused(self):
        with self.assertRaises(ValueError):
            loan.monthly_payment_cents(100000, -1, 12)


class ScheduleTest(unittest.TestCase):
    def setUp(self):
        self.plan = loan.build_schedule(1000000, 12, 12)

    def test_ends_at_zero(self):
        self.assertEqual(self.plan["rows"][-1]["balance"], 0)

    def test_one_row_per_month(self):
        self.assertEqual(len(self.plan["rows"]), 12)

    def test_rows_are_interest_plus_principal(self):
        for row in self.plan["rows"]:
            self.assertEqual(row["payment"], row["interest"] + row["principal"])
            self.assertGreaterEqual(row["interest"], 0)
            self.assertGreater(row["principal"], 0)

    def test_principal_sums_to_the_amount(self):
        self.assertEqual(sum(r["principal"] for r in self.plan["rows"]), 1000000)

    def test_total_paid_is_principal_plus_interest(self):
        self.assertEqual(self.plan["total_paid"], 1000000 + self.plan["total_interest"])

    def test_extra_payment_ends_earlier_and_costs_less(self):
        faster = loan.build_schedule(1000000, 12, 12, loan.to_cents(100))
        self.assertLess(faster["months_used"], 12)
        self.assertLess(faster["total_interest"], self.plan["total_interest"])

    def test_extra_bigger_than_balance_ends_at_once(self):
        one = loan.build_schedule(1000000, 12, 12, loan.to_cents(20000))
        self.assertEqual(one["months_used"], 1)
        self.assertEqual(one["rows"][0]["payment"], 1000000 + 10000)

    def test_zero_interest_with_extra(self):
        plan = loan.build_schedule(120000, 0, 12, loan.to_cents(50))
        self.assertEqual(plan["total_interest"], 0)
        self.assertLess(plan["months_used"], 12)


class TableTest(unittest.TestCase):
    def test_two_years_is_two_rows(self):
        plan = loan.build_schedule(2000000, 6, 24)
        years = loan.yearly(plan["rows"])
        self.assertEqual(len(years), 2)
        self.assertEqual(years[0]["payment"] + years[1]["payment"], plan["total_paid"])
        self.assertEqual(years[-1]["balance"], 0)

    def test_payoff_label(self):
        self.assertEqual(loan.payoff_label("2026-12", 12), "December 2027")
        self.assertEqual(loan.payoff_label("2027-01", 36), "January 2030")
        self.assertEqual(loan.payoff_label("", 12), "")

    def test_money(self):
        self.assertEqual(loan.money(123456, "$"), "$1,234.56")
        self.assertEqual(loan.money(100005, "$"), "$1,000.05")
        self.assertEqual(loan.money(123456789, "$"), "$1,234,567.89")

    def test_command_line_prints_a_table(self):
        code = loan.main(["--amount", "18500", "--rate", "7.9", "--years", "5", "--currency", "$"])
        self.assertEqual(code, 0)

    def test_command_line_refuses_a_bad_term(self):
        code = loan.main(["--amount", "18500", "--rate", "7.9"])
        self.assertEqual(code, 2)


if __name__ == "__main__":
    unittest.main(verbosity=2)
