"""One busy day at the stand. This is the command CarbonSense runs to measure a fix."""
import json

from lemonade.orders import count_sizes, find_codes, match_customers, price_orders
from lemonade.recipes import ways_to_pour

menu = json.dumps({"prices": {"small": 2, "medium": 3, "large": 4}, "items": [{"id": n, "name": f"Lemonade {n}", "notes": ["cold", "sweet"]} for n in range(400)]})
orders = [{"id": n, "customer": n % 300, "size": ("small", "medium", "large")[n % 3], "cups": 1 + n % 4} for n in range(3000)]
customers = [{"id": n, "name": f"Guest {n}"} for n in range(300)]

print("sold", sum(o["price"] for o in price_orders(orders, menu)))
print("codes", len(find_codes(["Use LEMON-20 today", "nothing here"] * 1500)))
print("matched", len(match_customers(orders, customers)))
print("sizes", count_sizes(orders))
print("ways", ways_to_pour(25))
