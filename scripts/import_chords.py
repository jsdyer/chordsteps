"""Import published shape facts and validate them before replacing the reference."""
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request, urlopen
import json
import re

SOURCES = ("https://openguitarchords.com/data/chords.json",
           "https://openguitarchords.com/data/fretboard-explorer.json")
DEST = Path(__file__).resolve().parents[1] / "web" / "shapes.json"
# Our alternate fingerings avoid a reach behind the index or an open string with a finger.
ALTERNATIVES = {
    ("Dm", "xx0231", "000132"): [0, 0, 0, 2, 3, 1],
    ("Daug", "xx0332", "000132"): [0, 0, 0, 2, 3, 1],
    ("Abm", "xx1104", "002314"): [0, 0, 1, 2, 0, 4]
}


def pc(note):
    return ("C D EF G A B".index(note[0]) + note.count("#") - note.count("b")) % 12


def parse(record, entry):
    frets = entry["frets"]
    fingers = entry["fingers"]
    key = (record["symbol"], "".join(map(str, frets)), "".join(map(str, fingers)))
    fingers = ALTERNATIVES.get(key, fingers)
    if len(frets) != 6 or len(fingers) != 6:
        raise ValueError(key)
    for fret, finger in zip(frets, fingers):
        if (fret != "x" and fret not in range(25)) or finger not in range(5) or bool(finger) != (fret not in ("x", 0)):
            raise ValueError(key)
    for n in range(1, 5):
        span = [i for i, k in enumerate(fingers) if k == n]
        if len(set(frets[i] for i in span)) > 1:
            raise ValueError(key)
        if span and any(f != "x" and f < frets[span[0]] for f in frets[span[0]:span[-1]+1]):
            raise ValueError(key)
    pcs = {pc(note): note for note in record["notes"]}
    notes = [None if f == "x" else pcs[(base + f) % 12]
             for f, base in zip(frets, [4, 9, 2, 7, 11, 4])]
    if record["quality"] == "slash" and next(x for x in notes if x) != record["symbol"].split("/")[1]:
        raise ValueError(key)
    return dict(frets=frets, fingers=fingers, notes=notes, adjusted=key in ALTERNATIVES)


def collect(records, positions):
    if positions["version"] != 1 or len(records["chords"]) != records["chordCount"]:
        raise ValueError("Unexpected source schema")
    by_symbol = {entry["symbol"]: entry["voicings"] for entry in positions["chords"].values()}
    result = {}
    for row in records["chords"]:
        sym = row["symbol"]
        if sym in result or not re.fullmatch(r"[A-G][A-Za-z0-9#\/]*", sym) or not row["url"].startswith("https://openguitarchords.com/chords/"):
            raise ValueError(sym)
        shapes = [parse(row, entry) for entry in by_symbol.pop(sym, [row])]
        if not shapes:
            raise ValueError(sym)
        result[sym] = dict(root=row["root"], name=row["name"], url=row["url"], shapes=shapes)
    if by_symbol:
        raise ValueError("Unmatched explorer positions")
    return result


def get(url):
    with urlopen(Request(url, headers={"User-Agent": "CoolCode.ca/ChordSteps (+https://coolcode.ca/chordsteps/)"}), timeout=25) as r:
        return json.load(r)


if __name__ == "__main__":
    chords = collect(*map(get, SOURCES))
    if DEST.exists():
        old = json.loads(DEST.read_text())["chords"]
        if any(symbol not in chords or len(record["shapes"]) > len(chords[symbol]["shapes"]) for symbol, record in old.items()):
            raise SystemExit("A chord or a position disappeared. Review before replacing the catalogue.")
    payload = {"retrieved": datetime.now(timezone.utc).date().isoformat(), "chords": chords}
    temp = DEST.with_suffix(".tmp")
    temp.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")).replace(']},"', ']},\n"') + "\n")
    temp.replace(DEST)
    print(len(chords), "chords and", sum(len(row["shapes"]) for row in chords.values()), "positions")
