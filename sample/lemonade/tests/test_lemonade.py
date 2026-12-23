import json
import unittest

from lemonade.orders import count_sizes, find_codes, match_customers, price_orders, read_log
from lemonade.recipes import ways_to_pour
from lemonade.stand import refill, wait_for_order

ORDERS = [{"id": 1, "customer": 7, "size": "small", "cups": 2}, {"id": 2, "customer": 8, "size": "large", "cups": 1}]


class Pitcher:
    def __init__(self, misses):
        self.misses = misses

    def refill(self):
        self.misses -= 1
        return self.misses < 0


class TestLemonade(unittest.TestCase):
    def test_wait(self):
        left = [False, True]
        self.assertTrue(wait_for_order(lambda: left.pop(0)))

    def test_wait_gives_up(self):
        self.assertFalse(wait_for_order(lambda: False, give_up_after=0.02))

    def test_refill(self):
        self.assertTrue(refill(Pitcher(2)))
        self.assertFalse(refill(Pitcher(9)))

    def test_price(self):
        menu = json.dumps({"prices": {"small": 2, "large": 4}})
        self.assertEqual([o["price"] for o in price_orders(ORDERS, menu)], [4, 4])

    def test_codes(self):
        self.assertEqual(find_codes(["Use LEMON-20 or ICE-05", "none"]), ["LEMON-20", "ICE-05"])

    def test_match(self):
        self.assertEqual(match_customers(ORDERS, [{"id": 8, "name": "Bo"}, {"id": 7, "name": "Al"}]), [(1, "Al"), (2, "Bo")])

    def test_sizes(self):
        self.assertEqual(count_sizes(ORDERS), {"small": 1, "large": 1})

    def test_log(self):
        self.assertEqual(read_log(['{"ok": true, "n": 1}', '{"ok": false}']), [{"ok": True, "n": 1}])

    def test_ways(self):
        self.assertEqual([ways_to_pour(n) for n in range(6)], [1, 1, 2, 3, 5, 8])


if __name__ == "__main__":
    unittest.main()
