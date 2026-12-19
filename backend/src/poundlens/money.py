"""Exact conversion of normalised decimal pounds to integer pennies."""

from decimal import Decimal, InvalidOperation
from typing import Union


def pounds_to_pennies(amount: Union[str, Decimal]) -> int:
    """Convert finite decimal pounds without rounding; reject floats and sub-pennies."""
    if not isinstance(amount, (str, Decimal)):
        raise TypeError("Amount must be a decimal string or Decimal")

    try:
        value = Decimal(amount)
    except InvalidOperation as exc:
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
