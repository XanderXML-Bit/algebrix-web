"""Generate exact determinants from decimal text using rational arithmetic."""

from fractions import Fraction
import json


def det(rows):
    if len(rows) == 1:
        return rows[0][0]
    return sum((-1)**j * x * det([r[:j] + r[j+1:] for r in rows[1:]])
               for j, x in enumerate(rows[0]))


def case(name, text):
    rows = [[Fraction(x.strip()) for x in row.split(',')] for row in text.split(';')]
    assert all(len(row) == len(rows) for row in rows)
    value = det(rows)
    return dict(name=name, input=text, exact=str(value), expected=float(value))


tiny = '1e-6, 2e-6; 3e-6, 5e-6'
dense = '2e-5, -1e-5, 3e-5; 4e-5, 2e-5, 1e-5; -1e-5, 3e-5, 2e-5'
tri = '2, -1, 3; 0, 4, 5; 0, 0, -6'
inputs = [
    ('scaled identity', '1e-6, 0; 0, 1e-6'),
    ('negative dense pair', tiny),
    ('swapped pair', ';'.join(reversed(tiny.split('; ')))),
    ('above the old zero cutoff', '1.234567891234e-5, 0; 0, 1e-5'),
    ('dense triple', dense),
    ('swapped triple', '; '.join([dense.split('; ')[1], dense.split('; ')[0], dense.split('; ')[2]])),
    ('triangular', tri),
    ('scaled triangular', '2e-8, -1e-8, 3e-8; 0, 4e-8, 5e-8; 0, 0, -6e-8'),
    ('ordinary fraction', '0.5, 0; 2, 0.25'),
    ('ordinary integer', '1, 2; 3, 4'),
    ('large integer proportional rows', '1000000000000000128, 1; 2000000000000000256, 2'),
    ('large integer cancellation', '1000000000000000128, 1000000000000000000; 1, 1'),
    ('large integer cancellation with fractions', '1000000000000000128, 0.125; 1000000000000000000, 0.125'),
    ('large exponent proportional rows', '1e23, 1; 3e23, 3'),
    ('large exponent typed in full', '100000000000000000000000, 1; 300000000000000000000000, 3'),
    ('smaller exponent proportional rows', '1e22, 1; 7e22, 7'),
    ('dependent rows', '1, 2, 3; 4, 5, 6; 1, 2, 3'),
    ('repeated decimal row', '0.1, 0.2, 0.3; 0.4, 0.5, 0.6; 0.1, 0.2, 0.3'),
    ('signed zero product', '-1, 0; 0, 0'),
    ('scaled four-row off-diagonal',
     '2e-14, 3e-14, 0, 0; 5e-14, 7e-14, 0, 0; 0, 0, 11e-14, 13e-14; 0, 0, 17e-14, 19e-14'),
    ('scaled four-row odd permutation',
     '0, 0, 0, 2e-13; 3e-14, 0, 0, 0; 0, 5e-15, 0, 0; 0, 0, 7e-14, 0'),
    ('scaled four-row dependent row',
     '5e-14, 7e-14, 0, 0; 3e-14, 4e-14, 0, 0; 0, 0, 2, 3; 11e-14, 15e-14, 0, 0'),
]
print(json.dumps([case(name, text) for name, text in inputs], indent=2))
