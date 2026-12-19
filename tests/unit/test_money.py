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
