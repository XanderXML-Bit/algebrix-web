"""Print regression fixtures using exact pair differences and residuals."""
import json
from fractions import Fraction
from itertools import combinations
from math import copysign, sqrt


def expected_fit(x_values, y_values):
    x = [Fraction(str(value)) for value in x_values]
    y = [Fraction(str(value)) for value in y_values]
    differences = [(x[i] - x[j], y[i] - y[j]) for i, j in combinations(range(len(x)), 2)]
    xx = sum(dx * dx for dx, _ in differences)
    if not xx:
        return None
    xy = sum(dx * dy for dx, dy in differences)
    slope = xy / xx
    intercept = sum(b - slope * a for a, b in zip(x, y)) / len(x)
    total = sum((b - sum(y) / len(y)) ** 2 for b in y)
    residual = sum((b - slope * a - intercept) ** 2 for a, b in zip(x, y))
    r2 = float(1 - residual / total) if total else None
    r = copysign(sqrt(r2), xy) if r2 is not None else None
    return dict(slope=float(slope), intercept=float(intercept), r=r, r2=r2)


cases = [
    ('perfect ascent', [1, 2, 3], [-1, 1, 3]),
    ('perfect descent', [1, 2, 3], [7, 5, 3]),
    ('noisy negative', [1, 2, 3, 4], [9, 4, 6, 1]),
    ('weak negative', [-1, 0, 1], [1, -2, 0.999999]),
    ('zero covariance', [-1, 0, 1], [1, -2, 1]),
    ('constant y', [1, 2, 3], [0.1, 0.1, 0.1]),
    ('constant x', [0.1, 0.1, 0.1], [1, 2, 3]),
]
offset = 2**52
for label, x, y, x_shift, y_shift in [
    ('x shift', [1, 2, 3, 4], [9, 4, 6, 1], offset, 0),
    ('y shift', [0, 1, 2, 3], [6, 5, 3, 0], 0, offset),
    ('both shifts', [1, 2, 3, 4], [9, 4, 6, 1], offset, offset),
    ('half-unit intercept', [0, 1, 2, 3], [6, 5, 3, 0], 0, 0),
    ('translated half-unit intercept', [0, 1, 2, 3], [6, 5, 3, 0], offset, -2 * offset),
]:
    shifted_x = [a + x_shift for a in x]
    shifted_y = [b + y_shift for b in y]
    assert all(float(v) == v for v in shifted_x + shifted_y)
    cases.append((label, shifted_x, shifted_y))

rows = [dict(name=name, x=x, y=y, expected=expected_fit(x, y)) for name, x, y in cases]
print('[\n' + ',\n'.join('  ' + json.dumps(row, allow_nan=False) for row in rows) + '\n]')
