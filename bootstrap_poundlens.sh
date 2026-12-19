        raise ValueError("Invalid decimal amount") from exc

    if not value.is_finite():
        raise ValueError("Amount must be finite")

    # Work directly with Decimal's integer coefficient to avoid context
    # precision rounding for large values. Normalise signed zero.
    sign, digits, exponent = value.as_tuple()
    coefficient = int("".join(str(digit) for digit in digits))
    if coefficient == 0:
        return 0
    scaled_exponent = exponent + 2
    if scaled_exponent >= 0:
        pennies = coefficient * 10**scaled_exponent
    else:
        divisor = 10 ** (-scaled_exponent)
        pennies, remainder = divmod(coefficient, divisor)
        if remainder:
            raise ValueError("Amount has fractions of a penny")
    return -pennies if sign else pennies
EOF

write_new tests/unit/test_money.py <<'EOF'
from decimal import Decimal
from unittest import TestCase

from poundlens.money import pounds_to_pennies


class MoneyTests(TestCase):
    def test_positive_amount(self):
        self.assertEqual(pounds_to_pennies("123.45"), 12345)

    def test_refund(self):
        self.assertEqual(pounds_to_pennies("-10.07"), -1007)

    def test_zero(self):
        self.assertEqual(pounds_to_pennies(Decimal("-0.00")), 0)

    def test_whole_pounds(self):
        self.assertEqual(pounds_to_pennies("42"), 4200)

    def test_trailing_decimal_zero(self):
        self.assertEqual(pounds_to_pennies("1.2300"), 123)

    def test_sub_penny_rejected(self):
        with self.assertRaises(ValueError):
            pounds_to_pennies("0.001")

    def test_nonfinite_rejected(self):
        for value in ("NaN", "Infinity", "-Infinity"):
            with self.subTest(value=value), self.assertRaises(ValueError):
                pounds_to_pennies(value)

    def test_invalid_string_rejected(self):
        with self.assertRaises(ValueError):
            pounds_to_pennies("not an amount")

    def test_float_rejected(self):
        with self.assertRaises(TypeError):
            pounds_to_pennies(1.2)

    def test_large_value_without_rounding(self):
        self.assertEqual(
            pounds_to_pennies("123456789012345678901234567890.12"),
            12345678901234567890123456789012,
        )
EOF

write_new .github/workflows/ci.yml <<'EOF'
name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read

jobs:
  backend-tests:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-python@v7
        with:
          python-version: "3.12"
      - name: Run unit tests
        run: make test
EOF

for folder in apps/web data/manifests data/reference docs/decisions tests/integration scripts; do
  write_new "$folder/.gitkeep" </dev/null
done

printf '\nRepository status (nothing committed or pushed):\n'
git status --short
printf '\nNext: run make test, inspect changes, and commit when ready.\n'

