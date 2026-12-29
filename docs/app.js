/* Shakra loan calculator - the page around the maths. */
(function () {
  "use strict";

  var amountEl = document.getElementById("amount");
  var currencyEl = document.getElementById("currency");
  var rateEl = document.getElementById("rate");
  var yearsEl = document.getElementById("years");
  var monthsEl = document.getElementById("months");
  var startEl = document.getElementById("start");
  var extraEl = document.getElementById("extra");
  var statusEl = document.getElementById("status");
  var summaryEl = document.getElementById("summary");
  var monthlyEl = document.getElementById("monthly");
  var monthlyNoteEl = document.getElementById("monthly-note");
  var kpisEl = document.getElementById("kpis");
  var savedEl = document.getElementById("saved");
  var tbody = document.querySelector("#schedule tbody");
  var headRow = document.querySelector("#schedule thead tr");
  var toggleEl = document.getElementById("toggle-months");

  var showMonths = false;
  var last = null;

  function currentMonth() {
    var now = new Date();
    var m = now.getMonth() + 1;
    return now.getFullYear() + "-" + (m < 10 ? "0" + m : m);
  }

  function say(text) {
    statusEl.textContent = text || "";
    statusEl.className = text ? "status warn" : "status";
  }

  function clearResult(message) {
    last = null;
    monthlyEl.textContent = "\u2014";
    monthlyNoteEl.textContent = "a month";
    summaryEl.textContent = message || "Type an amount to see the numbers.";
    kpisEl.textContent = "";
    savedEl.hidden = true;
    tbody.textContent = "";
    say("");
  }

  function kpi(label, value, hint) {
    var box = document.createElement("div");
    box.className = "kpi";
    var l = document.createElement("span");
    l.className = "k-label";
    l.textContent = label;
    var v = document.createElement("span");
    v.className = "k-value";
    v.textContent = value;
    box.appendChild(l);
    box.appendChild(v);
    if (hint) {
      var h = document.createElement("span");
      h.className = "k-hint";
      h.textContent = hint;
      box.appendChild(h);
    }
    return box;
  }

  function cell(text, className) {
    var td = document.createElement("td");
    td.textContent = text;
    if (className) td.className = className;
    return td;
  }

  function renderTable(result) {
    var symbol = currencyEl.value;
    tbody.textContent = "";
    if (showMonths) {
      headRow.children[0].textContent = "Month";
      var rows = result.rows;
      for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        var tr = document.createElement("tr");
        tr.appendChild(cell(String(row.n)));
        tr.appendChild(cell(Loan.money(row.payment, symbol)));
        tr.appendChild(cell(Loan.money(row.interest, symbol), "muted-cell"));
        tr.appendChild(cell(Loan.money(row.principal, symbol)));
        tr.appendChild(cell(Loan.money(row.balance, symbol), "muted-cell"));
        tbody.appendChild(tr);
      }
    } else {
      headRow.children[0].textContent = "Year";
      var years = Loan.yearly(result.rows);
      for (var j = 0; j < years.length; j++) {
        var y = years[j];
        var tr2 = document.createElement("tr");
        tr2.appendChild(cell(y.count === 12 ? String(y.year) : y.year + " (last " + y.count + ")"));
        tr2.appendChild(cell(Loan.money(y.payment, symbol)));
        tr2.appendChild(cell(Loan.money(y.interest, symbol), "muted-cell"));
        tr2.appendChild(cell(Loan.money(y.principal, symbol)));
        tr2.appendChild(cell(Loan.money(y.balance, symbol), "muted-cell"));
        tbody.appendChild(tr2);
      }
    }
  }

  function compute() {
    var symbol = currencyEl.value;
    var amount = Loan.parseAmount(amountEl.value);
    var rate = Loan.parseRate(rateEl.value);
    var years = Loan.parseAmount(yearsEl.value) || 0;
    var months = Loan.parseAmount(monthsEl.value) || 0;
    var extra = Loan.parseAmount(extraEl.value) || 0;
    var totalMonths = Loan.monthsFromTerm(years, months);

    if (amountEl.value.trim() === "" || isNaN(amount)) {
      clearResult("Type the amount you are borrowing.");
      return;
    }
    if (amount <= 0) {
      clearResult("The amount has to be more than zero.");
      return;
    }
    if (isNaN(rate)) {
      clearResult("The interest rate is not a number. Type something like 7.9, or 0 if there is no interest.");
      return;
    }
    if (rate < 0) {
      clearResult("The interest rate cannot be negative.");
      return;
    }
    if (totalMonths <= 0) {
      clearResult("Give it a length: type the years, the months, or both.");
      return;
    }
    if (totalMonths > 600) {
      clearResult("That is more than 50 years. Check the length.");
      return;
    }
    if (isNaN(extra) || extra < 0) {
      clearResult("The extra payment has to be a number, or empty for none.");
      return;
    }

    var result;
    try {
      result = Loan.summarize({
        principalCents: Loan.toCents(amount),
        annualRatePct: rate,
        months: totalMonths,
        extraCents: Loan.toCents(extra)
      });
    } catch (e) {
      clearResult(e.message);
      return;
    }
    if (!result.ok) {
      clearResult(result.reason);
      return;
    }

    last = result;
    say("");
    monthlyEl.textContent = Loan.money(result.monthlyCents, symbol);
    monthlyNoteEl.textContent = "a month" + (result.extraCents ? " plus " + Loan.money(result.extraCents, symbol) + " extra" : "");

    var endLabel = Loan.payoffLabel(startEl.value, result.monthsUsed);
    summaryEl.textContent = "Borrowing " + Loan.money(Loan.toCents(amount), symbol) +
      " at " + rate + "% a year, paid over " + result.monthsUsed +
      (result.monthsUsed === 1 ? " payment" : " payments") +
      (endLabel ? ", the last one in " + endLabel : "") + ".";

    kpisEl.textContent = "";
    kpisEl.appendChild(kpi("Total you pay", Loan.money(result.totalPaid, symbol)));
    kpisEl.appendChild(kpi("Of which interest", Loan.money(result.totalInterest, symbol),
      Math.round((result.totalInterest / result.totalPaid) * 100) + "% of the total"));
    kpisEl.appendChild(kpi("Payments", String(result.monthsUsed),
      result.monthsUsed === 1 ? "one payment" : "one a month"));
    kpisEl.appendChild(kpi("Loan ends", endLabel || "\u2014"));

    if (result.extraCents > 0) {
      var parts = [];
      if (result.monthsSaved > 0) {
        parts.push("Paying " + Loan.money(result.extraCents, symbol) + " extra a month finishes " +
          result.monthsSaved + (result.monthsSaved === 1 ? " month" : " months") + " earlier");
      } else {
        parts.push("Paying " + Loan.money(result.extraCents, symbol) + " extra a month");
      }
      if (result.interestSaved > 0) {
        parts.push("and saves " + Loan.money(result.interestSaved, symbol) + " in interest");
      }
      savedEl.textContent = parts.join(" ") + ".";
      savedEl.hidden = false;
    } else {
      savedEl.hidden = true;
    }

    renderTable(result);
  }

  var timer = null;
  function schedule() {
    if (timer) clearTimeout(timer);
    timer = setTimeout(compute, 120);
  }

  [amountEl, rateEl, yearsEl, monthsEl, extraEl].forEach(function (el) {
    el.addEventListener("input", schedule);
  });
  currencyEl.addEventListener("change", schedule);
  startEl.addEventListener("change", schedule);

  toggleEl.addEventListener("click", function () {
    showMonths = !showMonths;
    toggleEl.textContent = showMonths ? "Show year by year" : "Show every month";
    if (last) renderTable(last);
  });

  document.getElementById("sample").addEventListener("click", function () {
    amountEl.value = "18,500";
    currencyEl.value = "$";
    rateEl.value = "7.9";
    yearsEl.value = "5";
    monthsEl.value = "0";
    extraEl.value = "0";
    startEl.value = currentMonth();
    showMonths = false;
    toggleEl.textContent = "Show every month";
    compute();
    say("That is a 18,500 car at 7.9% a year over five years. Change any box and the numbers follow.");
  });

  document.getElementById("clear").addEventListener("click", function () {
    amountEl.value = "";
    rateEl.value = "";
    yearsEl.value = "";
    monthsEl.value = "";
    extraEl.value = "0";
    clearResult("Type an amount to see the numbers.");
    amountEl.focus();
  });

  /* The printed page is always the year-by-year table, so it stays one page. */
  window.addEventListener("beforeprint", function () {
    if (showMonths) {
      showMonths = false;
      toggleEl.textContent = "Show every month";
      if (last) renderTable(last);
    }
  });

  if (!startEl.value) startEl.value = currentMonth();
  compute();
})();
