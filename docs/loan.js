/* Shakra loan calculator - the maths, in one place.
   Everything is done in cents (whole numbers) so a 30 year schedule does not
   drift by a few cents the way repeated float rounding does. */
var Loan = (function () {
  "use strict";

  function toCents(value) {
    var n = Number(value);
    if (!isFinite(n)) return NaN;
    return Math.round(n * 100);
  }

  function fromCents(cents) {
    return cents / 100;
  }

  function monthlyRate(annualRatePct) {
    return Number(annualRatePct) / 100 / 12;
  }

  /* The fixed payment for a loan that ends with a balance of exactly zero. */
  function monthlyPaymentCents(principalCents, annualRatePct, months) {
    if (!isFinite(principalCents) || principalCents <= 0) {
      throw new Error("The amount has to be more than zero.");
    }
    if (!isFinite(months) || months <= 0) {
      throw new Error("The number of months has to be at least one.");
    }
    var r = monthlyRate(annualRatePct);
    if (!isFinite(r) || r < 0) {
      throw new Error("The interest rate cannot be negative.");
    }
    if (r === 0) return Math.round(principalCents / months);
    var pay = (principalCents * r) / (1 - Math.pow(1 + r, -months));
    return Math.round(pay);
  }

  /* One row per payment. extraCents is added to the principal every month,
     and the loan ends as soon as the balance is cleared, so the last payment
     is usually smaller than the others. */
  function buildSchedule(options) {
    var principalCents = options.principalCents;
    var months = options.months;
    var extra = options.extraCents || 0;
    var r = monthlyRate(options.annualRatePct);
    var base = monthlyPaymentCents(principalCents, options.annualRatePct, months);
    var rows = [];
    var balance = principalCents;
    var totalPaid = 0;
    var totalInterest = 0;

    for (var i = 1; i <= months; i++) {
      var interest = Math.round(balance * r);
      var principalPart = base - interest + extra;
      if (principalPart <= 0) {
        return {
          ok: false,
          reason: "The payment is too small to cover the interest, so the balance would never go down."
        };
      }
      var payment;
      if (principalPart >= balance) {
        principalPart = balance;
        payment = principalPart + interest;
        balance = 0;
      } else {
        balance -= principalPart;
        payment = principalPart + interest;
      }
      rows.push({
        n: i,
        payment: payment,
        interest: interest,
        principal: principalPart,
        balance: balance
      });
      totalPaid += payment;
      totalInterest += interest;
      if (balance === 0) break;
    }

    /* Rounding the payment to the cent can leave a few cents on a loan that
       should end at zero. They go on the last payment, so the schedule always
       finishes at exactly zero. */
    if (balance > 0 && rows.length) {
      var last = rows[rows.length - 1];
      last.principal += balance;
      last.payment += balance;
      last.balance = 0;
      totalPaid += balance;
      balance = 0;
    }

    return {
      ok: true,
      rows: rows,
      monthsUsed: rows.length,
      monthlyCents: base,
      totalPaid: totalPaid,
      totalInterest: totalInterest
    };
  }

  /* The numbers the page shows at the top, plus what the extra payment saves
     compared with paying only the required amount. */
  function summarize(options) {
    var plain = buildSchedule({
      principalCents: options.principalCents,
      annualRatePct: options.annualRatePct,
      months: options.months,
      extraCents: 0
    });
    var withExtra = buildSchedule({
      principalCents: options.principalCents,
      annualRatePct: options.annualRatePct,
      months: options.months,
      extraCents: options.extraCents || 0
    });
    if (!withExtra.ok) return withExtra;

    return {
      ok: true,
      monthlyCents: withExtra.monthlyCents,
      extraCents: options.extraCents || 0,
      rows: withExtra.rows,
      monthsUsed: withExtra.monthsUsed,
      totalPaid: withExtra.totalPaid,
      totalInterest: withExtra.totalInterest,
      plannedMonths: options.months,
      monthsSaved: plain.monthsUsed - withExtra.monthsUsed,
      interestSaved: plain.totalInterest - withExtra.totalInterest
    };
  }

  /* One row per year for the printed page and the summary table. */
  function yearly(rows) {
    var out = [];
    var year = null;
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var y = Math.ceil(row.n / 12);
      if (!year || year.year !== y) {
        year = { year: y, payment: 0, interest: 0, principal: 0, balance: row.balance, count: 0 };
        out.push(year);
      }
      year.payment += row.payment;
      year.interest += row.interest;
      year.principal += row.principal;
      year.balance = row.balance;
      year.count += 1;
    }
    return out;
  }

  var MONTHS = ["January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"];

  /* The month the last payment is made, counting the first payment as one
     month after the start date. */
  function payoffLabel(startISO, monthsUsed) {
    var start = startISO ? new Date(String(startISO) + "-01T00:00:00Z") : null;
    if (!start || isNaN(start.getTime())) return "";
    var total = start.getUTCMonth() + monthsUsed;
    var year = start.getUTCFullYear() + Math.floor(total / 12);
    var month = total % 12;
    return MONTHS[month] + " " + year;
  }

  function money(cents, symbol) {
    var sign = cents < 0 ? "-" : "";
    var value = Math.abs(Math.round(cents));
    var whole = String(Math.floor(value / 100));
    var frac = value % 100;
    var grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return sign + (symbol || "") + grouped + "." + (frac < 10 ? "0" + frac : String(frac));
  }

  function parseRate(text) {
    var cleaned = String(text == null ? "" : text).replace(/[%\s]/g, "").replace(/,/g, ".");
    if (cleaned === "") return 0;
    var n = Number(cleaned);
    return isFinite(n) ? n : NaN;
  }

  function parseAmount(text) {
    var cleaned = String(text == null ? "" : text).replace(/[\s,]/g, "");
    if (cleaned === "") return NaN;
    var n = Number(cleaned);
    return isFinite(n) ? n : NaN;
  }

  function monthsFromTerm(years, months) {
    var y = Number(years) || 0;
    var m = Number(months) || 0;
    return Math.round(y) * 12 + Math.round(m);
  }

  return {
    toCents: toCents,
    fromCents: fromCents,
    monthlyPaymentCents: monthlyPaymentCents,
    buildSchedule: buildSchedule,
    summarize: summarize,
    yearly: yearly,
    payoffLabel: payoffLabel,
    money: money,
    parseRate: parseRate,
    parseAmount: parseAmount,
    monthsFromTerm: monthsFromTerm
  };
})();

if (typeof module === "object" && module.exports) module.exports = Loan;
if (typeof window !== "undefined") window.Loan = Loan;
