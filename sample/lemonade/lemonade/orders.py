"""Reading orders and adding them up."""
import json
import re

SIZES = ("small", "medium", "large")


def price_orders(orders, menu_text):
    """Adds a price to every order. The menu comes as JSON text."""
    out = []
    for order in orders:
        menu = json.loads(menu_text)
        out.append({"id": order["id"], "price": menu["prices"][order["size"]] * order["cups"]})
    return out


def find_codes(lines):
    """Finds coupon codes like LEMON-20 in lines of text."""
    found = []
    for line in lines:
        pattern = re.compile(r"\b[A-Z]{3,8}-\d{2}\b")
        found.extend(pattern.findall(line))
    return found


def match_customers(orders, customers):
    """Puts each order next to the customer who made it."""
    pairs = []
    for order in orders:
        for customer in customers:
            if order["customer"] == customer["id"]:
                pairs.append((order["id"], customer["name"]))
    return pairs


def count_sizes(orders):
    """Counts how many of each size were sold."""
    counts = {}
    for order in orders:
        for size in SIZES:
            if order["size"] == size:
                counts[size] = counts.get(size, 0) + 1
    return counts


def read_log(lines):
    """Each line is its own small piece of JSON."""
    return [entry for entry in (json.loads(line) for line in lines) if entry.get("ok")]
