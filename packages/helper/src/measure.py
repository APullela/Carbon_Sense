"""Runs one command and says how much processor time and energy it used. Part of CarbonSense's helper.

macOS keeps count of the energy each of your own programs used (proc_pid_rusage, version 6, ri_energy_nj). A program that has
finished but hasn't been collected yet can still be read, so the main program is exact. Programs it started are looked at many
times a second, and `covered` says how much of the total processor time those looks caught.
Usage: measure.py SECONDS LOGFILE COMMAND    A log file of - shows the command's words on the error stream.
"""
import ctypes, ctypes.util, json, os, resource, signal, subprocess, sys, time

limit, log, command = float(sys.argv[1]), sys.argv[2], sys.argv[3]
FIELDS = 53  # u64 fields after the 16-byte id in rusage_info_v6, with its reserve
USER, SYSTEM, ENERGY = 0, 1, 40


class Info(ctypes.Structure):
    _fields_ = [("uuid", ctypes.c_uint8 * 16), ("v", ctypes.c_uint64 * (FIELDS + 16))]


class Base(ctypes.Structure):
    _fields_ = [("numer", ctypes.c_uint32), ("denom", ctypes.c_uint32)]


mac = sys.platform == "darwin"
if mac:
    lib = ctypes.CDLL("/usr/lib/libproc.dylib", use_errno=True)
    base = Base()
    ctypes.CDLL("/usr/lib/libSystem.B.dylib").mach_timebase_info(ctypes.byref(base))
    tick = base.numer / base.denom / 1e9


def look(pid):
    """Processor seconds and joules so far, or None."""
    i = Info()
    if lib.proc_pid_rusage(pid, 6, ctypes.byref(i)) != 0:
        return None
    return (i.v[USER] + i.v[SYSTEM]) * tick, i.v[ENERGY] / 1e9


def family(group):
    buf = (ctypes.c_int * 4096)()
    n = lib.proc_listpgrppids(group, buf, ctypes.sizeof(buf))
    return [p for p in buf[: max(0, n)] if p > 0]


seen, late = {}, False
with (os.fdopen(os.dup(2), "wb") if log == "-" else open(log, "wb")) as out:
    t0 = time.monotonic()
    child = subprocess.Popen(["/bin/sh", "-c", command], stdin=subprocess.DEVNULL, stdout=out, stderr=out, start_new_session=True)

    def stop(*_):
        try:
            os.killpg(child.pid, signal.SIGKILL)
        except (ProcessLookupError, PermissionError):  # macOS says "not permitted" when everything in the group has already ended
            pass

    for s in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP):
        signal.signal(s, lambda *_: (stop(), os._exit(143)))
    wait = 0.002
    while True:
        done = os.waitid(os.P_PID, child.pid, os.WEXITED | os.WNOWAIT | os.WNOHANG) if hasattr(os, "waitid") else None
        if mac:
            for p in {child.pid, *family(child.pid)}:
                r = look(p)
                if r and r[0] >= seen.get(p, (0, 0))[0]:
                    seen[p] = r
        if done is not None or (not hasattr(os, "waitid") and child.poll() is not None):
            break
        if time.monotonic() - t0 > limit:
            late = True
            stop()
        time.sleep(wait)
    wall = time.monotonic() - t0
    stop()  # anything it left running ends too, while its number still belongs to us
    code = child.wait()

use = resource.getrusage(resource.RUSAGE_CHILDREN)
cpu = use.ru_utime + use.ru_stime
caught = sum(c for c, _ in seen.values())
print(json.dumps({"code": code, "late": late, "wall": wall, "cpu": cpu, "joules": sum(j for _, j in seen.values()) if mac else None, "covered": min(1.0, caught / cpu) if cpu > 0 else 1.0, "programs": len(seen)}))
