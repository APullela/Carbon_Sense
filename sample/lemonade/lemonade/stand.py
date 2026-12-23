"""Waiting for orders at the stand."""
import time


def wait_for_order(is_ready, give_up_after=5.0):
    """Waits until an order is ready. Says False if nobody orders in time."""
    end = time.monotonic() + give_up_after
    while not is_ready():
        if time.monotonic() > end:
            return False
        time.sleep(0.01)
    return True


def refill(pitcher, tries=3):
    """Tries to refill a few times, and waits longer after each miss."""
    wait = 0.01
    while tries > 0:
        if pitcher.refill():
            return True
        time.sleep(wait)
        wait = wait * 2
        tries -= 1
    return False
