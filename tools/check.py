"""Check the solar model, Java output and all source inputs without editing them."""
import json
import subprocess
from copy import deepcopy
from areas import AREAS
from prepare import ROOT, CLASSES, compile_engine, java, simulate

compile_engine()
subprocess.run([java("javac"), "--release", "21", "-encoding", "UTF-8", "-cp",
                str(CLASSES), "-d", str(CLASSES), str(ROOT / "tests/SunEngineTest.java")],
               check=True)
subprocess.run([java("java"), "-cp", str(CLASSES), "SunEngineTest"], check=True)

for location, area in AREAS.items():
    print("Verifying", location, flush=True)
    actual = json.loads((ROOT / "public" / (area["asset"] + ".json")).read_bytes())
    source = json.loads((ROOT / "data" / (area["source"] + ".json")).read_bytes())
    if actual["defaults"] != {"from": area["pair"][0], "to": area["pair"][1], "step": area.get("step",48)}:
        raise ValueError("Changed example route")
    if any(actual.get(key) != val for key, val in source.items()):
        raise ValueError("Change in map inputs. Rerun tools/prepare.py")
    if actual.get("replay") != simulate(source, "--replay", str(area.get("tail", 20))):
        raise ValueError("Minute-by-minute walking samples differ from the bundled data")
    print("PASS | reproduced minute-by-minute exposure history", flush=True)
    for name, factor in (("baseline", 1), ("lower", .8), ("higher", 1.2)):
        data = deepcopy(source)
        for block in data["buildings"]:
            if block["estimated"]:
                block["h"] = round(factor * block["h"], 2)
        for stored, computed in zip(actual["times"], simulate(data), strict=True):
            if any(stored[k] != computed[k] for k in ("minute", "sun")):
                raise ValueError("Unexpected solar vector")
            if name == "baseline" and stored["lit"] != computed["lit"]:
                raise ValueError("Unexpected bench visibility")
            shaded = [stored.get(name, {}).get(str(i), v) for i, v in enumerate(stored["shade"])]
            if shaded != computed["shade"]:
                raise ValueError(f"Unexpected {name} shade at minute {stored['minute']}")
        print("PASS | reproduced", name, "shadows on Amazon Corretto" if "corretto" in
              subprocess.run([java("java"), "-version"], capture_output=True,
                             text=True).stderr.lower() else "shadows on this JDK", flush=True)
