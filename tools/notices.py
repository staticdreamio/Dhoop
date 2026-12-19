"""Ship full copyright and licence texts with the bundled dependencies."""
from pathlib import Path

root = Path(__file__).resolve().parents[1]
parts = [
    "Dhoop\n\nMap data © OpenStreetMap contributors.\n"
    "https://www.openstreetmap.org/copyright\n"
    "The adapted map and sunlight database is available under ODbL 1.0.\n"
    "https://opendatacommons.org/licenses/odbl/1-0/\n"
    "https://github.com/parth171106/Dhoop/tree/main/data\n"
    "https://github.com/parth171106/Dhoop/blob/main/public/city.json"
]
for package in ("react", "react-dom", "scheduler", "lucide-react",
                "@fontsource-variable/manrope", "@fontsource-variable/dm-sans"):
    licence = root / "node_modules" / package / "LICENSE"
    parts.append(package + "\n\n" + licence.read_text(encoding="utf8").strip())
(root / "public/NOTICE.txt").write_bytes(("\n\n" + "-" * 64 + "\n\n")
                                       .join(parts).encode("utf8") + b"\n")
