# loancalc: loan and installment calculator

حاسبة قرض: اكتب المبلغ والفايدة وكم بدك تدفع، وبتشوف القسط الشهري وكم رح تدفع كله وكم منه فايدة، والزيادة الشهرية قديش بتوفّر لك.

Type the amount, the interest the lender told you, and how long you will pay, and you get the monthly payment, the total you pay, and how much of that total is interest. Add an extra payment per month to see how many months and how much interest it saves. No account, no key, nothing uploaded.

**[Open the calculator](https://shakra000.github.io/shakra-web-loancalc/)** — type and read, nothing leaves the tab.

## Use it

The page is the thing. Open the link, type your numbers, read the result. It works on a phone, and the result prints on one A4 page if you want it on paper.

The same maths is in `loan.py` if you like the terminal:

```bash
curl -O https://raw.githubusercontent.com/shakra000/shakra-web-loancalc/main/loan.py
python3 loan.py --amount 18500 --rate 7.9 --years 5 --currency '$'
python3 loan.py --amount 18500 --rate 7.9 --years 5 --extra 50 --currency '$'
python3 loan.py --amount 18500 --rate 7.9 --years 5 --monthly-table
```

```
Amount borrowed:  $18,500.00
Interest a year:  7.9%
Payment:          $374.23 a month
Payments:         60 ending in December 2031
Total paid:       $22,453.71
Of which interest:$3,953.71
```

## How it works

Fixed rate, one payment a month, interest charged on what is still owed. The maths
runs in cents, so a 30 year schedule ends at exactly zero instead of a few cents
off. Extra payments go straight off the balance and the loan ends when the balance
reaches zero, which is why the last payment is usually smaller.

## What it does not do

- The rate is **fixed**. A loan whose rate moves with the market will not match these numbers after the first change.
- No **fees**: arrangement fees, insurance, stamps and taxes are not in the total. Ask the lender and add them yourself.
- The currency is a **label** only. Nothing is converted.
- It assumes payments **on time**, applied at the end of each month. Late charges are not modelled.
- It is **not an offer** and not advice. The contract is the only thing that counts.

## Tests

```bash
node tests/loan.test.cjs        # 36 checks on the page's maths
python3 tests/test_loan.py      # 19 tests on the command line version
```

MIT licence.
