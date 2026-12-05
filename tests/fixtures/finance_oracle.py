"""Print future-value fixtures from end-of-period cash flows in decimal arithmetic."""
import json
from decimal import Decimal, getcontext

getcontext().prec = 360  # Keep the smallest rate when adding it to one.
# Case, opening balance, rate per period (not percent), periods, payment.
cases = [
    ('tiny deposit', 100, '1e-18', 12, 25),
    ('tiny negative withdrawal', 100, '-1e-18', 12, -25),
    ('small representable increment', 100, '1e-12', 365, -25),
    ('half period at the smallest positive rate', 100, '5e-324', 0.5, 25),
    ('interest on tiny-rate payments', 0, '1e-18', 100000, 100000000),
    ('tiny negative rate on principal', 10000000000000, '-1e-18', 100000, None),
    ('ordinary deposit', 100, '0.05', 12, 25),
    ('ordinary withdrawal', 100, '-0.03', 12, -25),
    ('zero rate', 100, '0', 12, 25),
    ('zero periods', 100, '0.05', 0, -25),
    ('payment omitted', 1000, '0.05', 2, None),
    ('fractional periods', 100, '0.21', 2.5, 25),
    ('fractional periods at zero rate', 100, '0', 2.5, -25),
]

rows = []
for name, pv, rate, periods, pmt in cases:
    growth = 1 + Decimal(rate)
    payment = Decimal(pmt or 0)
    balance = Decimal(pv)
    for _ in range(int(periods)):
        balance = balance * growth + payment
    if periods % 1:
        # Two half steps must equal one whole step, including one payment.
        assert periods % 1 == 0.5
        half = growth.sqrt()
        balance = half * balance + payment / (1 + half)
    args = dict(pv=pv, rate=float(rate), periods=periods)
    if pmt is not None:
        args['pmt'] = pmt
    rows.append(dict(name=name, args=args, expected=str(balance.quantize(Decimal('1e-10')))))
print(json.dumps(rows, indent=2))
