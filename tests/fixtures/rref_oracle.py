"""Generate reduced row echelon forms from exact minors, without row reduction."""

import json
from fractions import Fraction as F
from itertools import combinations


def determinant(square):
    if not square:
        return F(1)
    return sum((-1)**j * value * determinant([r[:j] + r[j+1:] for r in square[1:]])
               for j, value in enumerate(square[0]))


def exact_rref(a):
    rows, cols = len(a), len(a[0])
    for rank in range(min(rows, cols), 0, -1):
        for pivots in combinations(range(cols), rank):
            for basis in combinations(a, rank):
                square = [[r[j] for j in pivots] for r in basis]
                denominator = determinant(square)
                if not denominator:
                    continue
                # Cramer's rule expresses each column in the first independent column basis.
                return [[determinant([r[:i] + [b[j]] + r[i+1:] for r, b in zip(square, basis)])
                         / denominator for j in range(cols)] for i in range(rank)] + [[0]*cols]*(rows-rank)
    return [[0]*cols for _ in a]


tiny = F(2)**-48
cases = {
    'full rank': [[1, 2], [3, 4]],
    'dependent tall': [[3, 5, 7], [-12, -20, -28], [9, 15, 21], [0, 0, 0]],
    'swapped leading zero column': [[0, 0, 2, 4], [0, 3, 6, 1]],
    'internal zero column': [[3, 0, 1, 2], [7, 0, 2, 5], [10, 0, 3, 7]],
    'all zero': [[0, 0], [0, 0]],
    'mixed magnitudes stable basis': [[F(2)**-60, 1, 2], [1, 1, 3]],
    'small free coefficient': [[1, 0, tiny], [0, 1, -tiny]],
    'small free difference': [[1, 0, 1], [1, 1, 1 + F(2)**-52]],
    'small leading column': [[tiny, 0, 1], [0, 1, 0]],
    'oppositely scaled rows': [[tiny, tiny, 3*tiny], [1/tiny, -1/tiny, 2/tiny]],
}

exponents = [-600, -48, 0, 48, 600]
fixtures = []
for name, matrix in cases.items():
    base = [[F(x) for x in row] for row in matrix]
    expected = exact_rref(base)
    for exponent in exponents:
        scaled = [[x * F(2)**exponent for x in row] for row in base]
        assert all(F(float(x)) == x for row in scaled for x in row)
        assert exact_rref(scaled) == expected
    fixtures.append(dict(name=name, input=[[float(x) for x in row] for row in base],
                         expected=[[float(x) for x in row] for row in expected]))
print('{"exponents": ' + json.dumps(exponents) + ', "cases": [')
print(',\n'.join('  ' + json.dumps(case) for case in fixtures))
print(']}')
