"""How many ways are there to pour a pitcher?"""


def ways_to_pour(cups):
    """Counts the ways to fill `cups` using small (1) and large (2) glasses."""
    if cups < 2:
        return 1
    return ways_to_pour(cups - 1) + ways_to_pour(cups - 2)
