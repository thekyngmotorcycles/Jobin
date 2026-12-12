"""Rasterize the untouched engraving geometry once for the offline CanvasKit renderer."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import copy
import json
from pathlib import Path
import re
import subprocess
import xml.etree.ElementTree as ET

CATALOG = Path(__file__).resolve().parents[1] / "assets/jcard/engravings/catalog.svg"
NS = "http://www.w3.org/2000/svg"
ET.register_namespace("", NS)
WIDTH, HEIGHT = 864, 544


def tag(name):
    return f"{{{NS}}}{name}"


def shape_only(svg):
    # Opaque shapes encode pixel coverage. Their original tones and
    # translucent details are exported separately to drive the depth field.
    for element in svg.iter():
        for paint in ("fill", "stroke", "stop-color"):
            if re.fullmatch(r"#[0-9A-Fa-f]{6}", element.get(paint, "")):
                element.set(paint, "#FFFFFF")
        for attr in ("opacity", "fill-opacity", "stroke-opacity", "stop-opacity"):
            if attr in element.attrib and float(element.attrib[attr]) != 0:
                del element.attrib[attr]


def rasterize(job):
    directory, catalog, shape = job
    key = shape.attrib["id"]
    artwork = ET.Element(tag("svg"), {
        "viewBox": catalog.attrib["viewBox"], "width": str(WIDTH), "height": str(HEIGHT)
    })
    artwork.append(copy.deepcopy(catalog.find(tag("defs"))))
    artwork.append(copy.deepcopy(shape))
    source = directory / f"{key}.svg"
    for kind in ("details", "coverage"):
        if kind == "coverage":
            shape_only(artwork)
        source.write_bytes(ET.tostring(artwork, encoding="utf-8"))
        subprocess.run(["inkscape", str(source), "--export-type=png",
                        f"--export-filename={directory / f'{key}-{kind}.png'}"], check=True,
                       stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    source.unlink()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("directory", type=Path)
    parser.add_argument("--engraving")
    args = parser.parse_args()
    catalog = ET.parse(CATALOG).getroot()
    unique = {}
    groups = {}
    hive_cells = {}
    for shape in catalog.findall(tag("g")):
        key = shape.attrib["id"]
        if args.engraving and key.rsplit("-", 1)[0] != args.engraving:
            continue
        signature = b"".join(ET.tostring(child) for child in shape)
        canonical = unique.setdefault(signature, shape)
        groups[key] = canonical.attrib["id"]
        if key.startswith("g-") and canonical is shape:
            hive_cells[key] = [
                [list(map(float, point.split(","))) for point in cell.attrib["points"].split()]
                for cell in shape.findall(tag("polygon"))
                if cell.get("fill") == "url(#hiveEtch)"
            ]
    if not groups:
        parser.error("Unknown engraving")
    with ThreadPoolExecutor(max_workers=4) as workers:
        list(workers.map(rasterize, ((args.directory, catalog, shape) for shape in unique.values())))
    (args.directory / "masks.json").write_text(json.dumps({
        "groups": groups, "width": WIDTH, "height": HEIGHT,
        "viewBox": list(map(float, catalog.attrib["viewBox"].split())),
        "hiveCells": hive_cells,
    }))


if __name__ == "__main__":
    main()
