"""Run the Java 21 solar engine against the checked-in OSM extract."""
import hashlib
import json
import os
import subprocess
from copy import deepcopy
from pathlib import Path
from areas import AREAS

ROOT = Path(__file__).resolve().parents[1]
CLASSES = ROOT / ".work/classes"
LOCAL_JAVA = ROOT / ".work/runtime"
JAVA_HOME = os.environ.get("JAVA_HOME")


def java(tool):
    if LOCAL_JAVA.is_dir():
        return str(LOCAL_JAVA / "bin" / tool)
    return str(Path(JAVA_HOME) / "bin" / tool) if JAVA_HOME else tool


def encode(city):
    lines = []

    def emit(*args):
        lines.append(" ".join(map(str, args)))

    emit(*city["center"], city["date"])
    emit(len(city["buildings"]))
    for block in city["buildings"]:
        emit(block["h"], len(block["rings"]))
        for ring in block["rings"]:
            emit(len(ring), *(v for p in ring for v in p))
    emit(len(city["edges"]))
    covered = set(city["covered"])
    for i, (a, b, length) in enumerate(city["edges"]):
        emit(*city["nodes"][a], *city["nodes"][b], length, int(i in covered))
    emit(len(city["benches"]))
    for p in city["benches"]:
        emit(*p)
    return "\n".join(lines) + "\n"


def compile_engine():
    CLASSES.mkdir(parents=True, exist_ok=True)
    subprocess.run([java("javac"), "-encoding", "UTF-8", "--release", "21", "-d",
                    str(CLASSES), str(ROOT / "tools/SunEngine.java")], check=True)


def simulate(city, *args):
    raw = subprocess.run([java("java"), "-Djava.awt.headless=true", "-cp",
                          str(CLASSES), "SunEngine", *args], check=True, text=True,
                         input=encode(city), stdout=subprocess.PIPE)
    return json.loads(raw.stdout)


def generate(area):
    city = json.loads((ROOT / "data" / (area["source"] + ".json")).read_bytes())
    baseline = simulate(city)
    # Keep sparse link differences only. These two runs test the exact
    # paths selected under the baseline assumptions, without rerouting.
    for name, scale in (("lower", .8), ("higher", 1.2)):
        variant = deepcopy(city)
        for block in variant["buildings"]:
            if block["estimated"]:
                block["h"] = round(block["h"] * scale, 2)
        for base, other in zip(baseline, simulate(variant), strict=True):
            base[name] = {i: shade for i, shade in enumerate(other["shade"])
                          if shade != base["shade"][i]}
    city["times"] = baseline
    city["replay"] = simulate(city, "--replay", str(area.get("tail", 20)))
    start, end = area["pair"]
    city["defaults"] = {"from": start, "to": end, "step": area.get("step", 48)}
    target = ROOT / "public" / (area["asset"] + ".json")
    target.parent.mkdir(exist_ok=True)
    target.write_bytes((json.dumps(city, separators=(",", ":")) + "\n").encode("utf8"))
    print(target.name, "SHA-256", hashlib.sha256(target.read_bytes()).hexdigest())


if __name__ == "__main__":
    compile_engine()
    for area in AREAS.values():
        generate(area)
