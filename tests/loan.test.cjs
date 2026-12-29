/* Checks for the loan maths. Run: node tests/loan.test.cjs */
const Loan = require("../docs/loan.js");

let checks = 0;
let failures = 0;

function ok(name, condition, extra) {
  checks += 1;
  if (!condition) {
    failures += 1;
    console.log("FAIL " + name + (extra === undefined ? "" : "  -> " + extra));
  }
}

function near(name, actual, expected, tolerance) {
  const tol = tolerance === undefined ? 1 : tolerance;
  ok(name, Math.abs(actual - expected) <= tol, actual + " vs " + expected);
}

function throws(name, fn) {
  let threw = false;
  try {
    fn();
  } catch (e) {
    threw = true;
  }
  ok(name, threw);
}

/* 1. A loan with no interest: the payment is just the amount split evenly. */
near("zero rate 12000 over 12 months is 1000.00 a month",
  Loan.monthlyPaymentCents(1200000, 0, 12), 100000, 0);

/* 2. The textbook case: 10,000 at 12% a year for one year. */
near("10000 at 12% over 12 months is 888.49 a month",
  Loan.monthlyPaymentCents(1000000, 12, 12), 88849, 1);

/* 3. A longer term with the same rate has a smaller payment. */
ok("a 5 year loan costs less per month than a 1 year loan",
  Loan.monthlyPaymentCents(1000000, 12, 60) < Loan.monthlyPaymentCents(1000000, 12, 12));

/* 4. The schedule ends at exactly zero. */
const s = Loan.buildSchedule({ principalCents: 1000000, annualRatePct: 12, months: 12, extraCents: 0 });
ok("the schedule reports success", s.ok === true);
ok("the last row leaves nothing owed", s.rows[s.rows.length - 1].balance === 0,
  s.rows[s.rows.length - 1].balance);
ok("one row per month when there is no extra payment", s.rows.length === 12, s.rows.length);

/* 5. Every row is internally consistent, and the totals add up. */
let sumPay = 0;
let sumInt = 0;
let sumPrin = 0;
let broken = 0;
for (const row of s.rows) {
  if (row.payment !== row.interest + row.principal) broken += 1;
  if (row.interest < 0 || row.principal <= 0) broken += 1;
  sumPay += row.payment;
  sumInt += row.interest;
  sumPrin += row.principal;
}
ok("every row is interest + principal, with nothing negative", broken === 0, broken);
ok("the payments sum to the reported total", sumPay === s.totalPaid, sumPay + " vs " + s.totalPaid);
ok("the principal parts sum to the amount borrowed", sumPrin === 1000000, sumPrin);
ok("the interest total is what was paid above the amount borrowed",
  s.totalPaid === 1000000 + s.totalInterest, s.totalPaid + " vs " + (1000000 + s.totalInterest));

/* 6. Paying extra shortens the loan and costs less in interest. */
const withExtra = Loan.summarize({
  principalCents: 1000000, annualRatePct: 12, months: 12, extraCents: 10000
});
ok("paying 100 more a month finishes earlier", withExtra.monthsUsed < 12, withExtra.monthsUsed);
ok("paying 100 more a month costs less interest", withExtra.interestSaved > 0, withExtra.interestSaved);
ok("the saving is counted in whole months", withExtra.monthsSaved >= 1, withExtra.monthsSaved);
ok("the last payment with extra is smaller than the fixed one",
  withExtra.rows[withExtra.rows.length - 1].payment <= withExtra.monthlyCents);

/* 7. A big extra payment clears the loan in one payment. */
const oneShot = Loan.buildSchedule({
  principalCents: 1000000, annualRatePct: 12, months: 12, extraCents: 2000000
});
ok("an extra payment bigger than the balance ends the loan at once",
  oneShot.ok === true && oneShot.rows.length === 1, oneShot.rows && oneShot.rows.length);
ok("that single payment is the balance plus one month of interest",
  oneShot.rows[0].payment === 1000000 + 10000, oneShot.rows[0].payment);

/* 8. Zero interest with extra: the loan still ends early and never charges interest. */
const freeExtra = Loan.buildSchedule({
  principalCents: 120000, annualRatePct: 0, months: 12, extraCents: 5000
});
ok("zero interest with extra still charges no interest", freeExtra.totalInterest === 0);
ok("zero interest with extra ends early", freeExtra.rows.length < 12, freeExtra.rows.length);

/* 9. Bad input is refused with a sentence, not a wrong number. */
throws("a zero amount is refused", () => Loan.monthlyPaymentCents(0, 12, 12));
throws("a zero term is refused", () => Loan.monthlyPaymentCents(100000, 12, 0));
throws("a negative rate is refused", () => Loan.monthlyPaymentCents(100000, -1, 12));

/* 10. Year grouping: 24 months is two years, and the groups add up. */
const twoYears = Loan.buildSchedule({ principalCents: 2000000, annualRatePct: 6, months: 24, extraCents: 0 });
const years = Loan.yearly(twoYears.rows);
ok("24 months is two year rows", years.length === 2, years.length);
ok("the year rows add up to the total paid",
  years[0].payment + years[1].payment === twoYears.totalPaid);
ok("the last year row ends at zero", years[years.length - 1].balance === 0);

/* 11. Money formatting, the way a person writes it. */
ok("money formats with a symbol and two decimals", Loan.money(123456, "$") === "$1,234.56",
  Loan.money(123456, "$"));
ok("money pads the cents", Loan.money(100005, "$") === "$1,000.05", Loan.money(100005, "$"));
ok("money handles millions", Loan.money(123456789, "$") === "$1,234,567.89",
  Loan.money(123456789, "$"));

/* 12. Reading what a person types into the boxes. */
ok("a rate with a percent sign is read", Loan.parseRate("12.5%") === 12.5, Loan.parseRate("12.5%"));
ok("an empty rate is zero", Loan.parseRate("") === 0);
ok("an amount with commas is read", Loan.parseAmount("10,000") === 10000, Loan.parseAmount("10,000"));
ok("years and months add up", Loan.monthsFromTerm(3, 6) === 42, Loan.monthsFromTerm(3, 6));

/* 13. The month the loan ends. */
ok("12 payments from December 2026 ends in December 2027",
  Loan.payoffLabel("2026-12", 12) === "December 2027", Loan.payoffLabel("2026-12", 12));
ok("36 payments from January 2027 ends in January 2030",
  Loan.payoffLabel("2027-01", 36) === "January 2030", Loan.payoffLabel("2027-01", 36));

/* 14. A realistic car loan: the numbers stay sane. */
const car = Loan.summarize({
  principalCents: Loan.toCents(18500), annualRatePct: 7.9, months: 60, extraCents: 0
});
ok("a 18500 car loan at 7.9% over 5 years is between 370 and 380 a month",
  car.monthlyCents > 37000 && car.monthlyCents < 38000, car.monthlyCents);
ok("it costs less than 4000 in interest over the five years",
  car.totalInterest < 400000, car.totalInterest);
ok("it ends after 60 payments", car.monthsUsed === 60, car.monthsUsed);

console.log((failures === 0 ? "ok" : "FAILED") + ": " + (checks - failures) + "/" + checks + " checks pass");
process.exit(failures === 0 ? 0 : 1);
