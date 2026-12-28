"""Tier S: what stands along a street or a path (`way-furniture`): parked cars, a fingerpost, road signs.

Cars are 4 to 5 m long, seen from a boat 30 m off or more: a body with a
waist, a glazed cabin that narrows upward, wheels set in dark arches, lamps.
Their length runs along X with the nose at +X, wheels on Z=0."""
import cadquery as cq  # noqa: F401
import math

from .core import (  # noqa: F401
    box,
    cyl,
)

CAR_GLASS = "#1C242B"
CAR_TYRE = "#1A1A1A"
CAR_SILL = "#2A2A2A"
CAR_HUB = "#8A9096"
CAR_LAMP = "#F2F2F0"
CAR_TAIL = "#A8201E"

SIGN_POST = "#8A9096"
SIGN_WHITE = "#F2F2F0"
SIGN_BLUE = "#1E4F8A"
SIGN_RED = "#A8201E"
FINGER_WOOD = "#6E5A42"
FINGER_ARM = "#D8C48A"


def _prism(profile, width):
    """The (x, z) outline, `width` wide across Y, centred."""
    return cq.Workplane("XZ").polyline(profile).close().extrude(width / 2, both=True)


def _car(paint, body, cabin, wheels, width, roof_width, nose, tail):
    """`body` and `cabin` are side outlines; the cabin leans in from `width` to `roof_width`."""
    parts = []
    shell = _prism(body, width)
    arches = None
    for x in wheels:
        a = cq.Workplane("XZ").center(x, 330).circle(390).extrude(width, both=True)
        arches = a if arches is None else arches.union(a)
    parts.append((shell.cut(arches), paint))
    parts.append((_prism([(tail + 60, 190), (nose - 60, 190), (nose - 60, 620), (tail + 60, 620)], width - 260), CAR_SILL))
    # The cabin is glass all round with the roof and pillars over it.
    z0 = min(z for _, z in cabin)
    z1 = max(z for _, z in cabin)
    foot = [x for x, z in cabin if z == z0]
    top = [x for x, z in cabin if z == z1]
    wire = lambda xs, w, z: cq.Wire.makePolygon([cq.Vector(min(xs), -w / 2, z), cq.Vector(max(xs), -w / 2, z), cq.Vector(max(xs), w / 2, z), cq.Vector(min(xs), w / 2, z)], close=True)
    parts.append((cq.Solid.makeLoft([wire(foot, width - 90, z0 - 20), wire(top, roof_width, z1 - 45)], True), CAR_GLASS))
    parts.append((cq.Solid.makeLoft([wire(top, roof_width + 30, z1 - 60), wire([min(top) + 90, max(top) - 90], roof_width - 160, z1)], True), paint))
    # One pillar each side, midway, leaning with the glass.
    mid = (min(top) + max(top)) / 2 - 60
    for s in (-1, 1):
        lo = [cq.Vector(mid - 45, s * (width / 2 - 41), z0 - 20), cq.Vector(mid + 45, s * (width / 2 - 41), z0 - 20), cq.Vector(mid + 45, s * (width / 2 - 90), z0 - 20), cq.Vector(mid - 45, s * (width / 2 - 90), z0 - 20)]
        hi = [cq.Vector(mid - 45, s * (roof_width / 2 + 6), z1 - 50), cq.Vector(mid + 45, s * (roof_width / 2 + 6), z1 - 50), cq.Vector(mid + 45, s * (roof_width / 2 - 45), z1 - 50), cq.Vector(mid - 45, s * (roof_width / 2 - 45), z1 - 50)]
        parts.append((cq.Solid.makeLoft([cq.Wire.makePolygon(lo, close=True), cq.Wire.makePolygon(hi, close=True)], True), paint))
    for x in wheels:
        for s in (-1, 1):
            y = s * (width / 2 - 120)
            tyre = cq.Workplane("XZ").center(x, 320).polygon(12, 640).extrude(105, both=True).translate((0, y, 0))
            parts.append((tyre, CAR_TYRE))
            parts.append((cq.Workplane("XZ").center(x, 320).polygon(8, 380).extrude(112, both=True).translate((0, y, 0)), CAR_HUB))
    for s in (-1, 1):
        parts.append((box(40, 330, 130, (nose - 8, s * (width / 2 - 260), 660)), CAR_LAMP))
        parts.append((box(40, 280, 170, (tail + 8, s * (width / 2 - 220), 760)), CAR_TAIL))
    return parts


def _hatch(paint):
    body = [(-1980, 260), (1980, 260), (2000, 620), (1880, 790), (1000, 930), (-1960, 960), (-2000, 620)]
    cabin = [(1080, 920), (330, 1480), (-1500, 1480), (-1930, 920)]
    return _car(paint, body, cabin, (1270, -1230), 1760, 1230, 2000, -2000)


def _estate(paint):
    body = [(-2330, 260), (2330, 260), (2350, 640), (2230, 790), (1230, 930), (-2310, 970), (-2350, 640)]
    cabin = [(1260, 920), (480, 1470), (-1960, 1470), (-2260, 920)]
    return _car(paint, body, cabin, (1450, -1370), 1820, 1270, 2350, -2350)


def _saloon(paint):
    body = [(-2330, 260), (2330, 260), (2350, 630), (2230, 780), (1180, 920), (-1500, 940), (-2300, 910), (-2350, 640)]
    cabin = [(1160, 910), (330, 1440), (-900, 1440), (-1690, 910)]
    return _car(paint, body, cabin, (1450, -1370), 1820, 1240, 2350, -2350)


def s01_hatch_silver():
    return "s", "4000 x 1760 x 1480mm (parked hatchback)", _hatch("#B8BCC0")

def s02_hatch_red():
    return "s", "4000 x 1760 x 1480mm (parked hatchback)", _hatch("#7E2320")

def s03_estate_grey():
    return "s", "4700 x 1820 x 1470mm (parked estate car)", _estate("#4A4E52")

def s04_estate_blue():
    return "s", "4700 x 1820 x 1470mm (parked estate car)", _estate("#27466B")

def s05_saloon_black():
    return "s", "4700 x 1820 x 1440mm (parked saloon)", _saloon("#26282B")

def s06_saloon_white():
    return "s", "4700 x 1820 x 1440mm (parked saloon)", _saloon("#E2E2DE")



def s07_van():
    """A tradesman's van: a high plain box behind a short nose."""
    paint = "#E2E2DE"
    body = [(-2480, 260), (2480, 260), (2500, 700), (2380, 960), (1680, 1130), (980, 1960), (-2450, 1960), (-2500, 700)]
    shell = _prism(body, 1920).edges("|X").chamfer(70)
    arches = None
    for x in (1560, -1500):
        a = cq.Workplane("XZ").center(x, 350).circle(410).extrude(1920, both=True)
        arches = a if arches is None else arches.union(a)
    p = [(shell.cut(arches), paint), (_prism([(-2440, 190), (2440, 190), (2440, 640), (-2440, 640)], 1660), CAR_SILL)]
    # Windscreen and door glass, a little proud of the shell.
    ang = math.degrees(math.atan2(830, 700))
    p.append((box(960, 1560, 30, (0, 0, 0)).rotate((0, 0, 0), (0, 1, 0), ang).translate((1345, 0, 1560)), CAR_GLASS))
    for s in (-1, 1):
        p.append((cq.Workplane("XZ").polyline([(1450, 1180), (960, 1740), (420, 1740), (420, 1180)]).close().extrude(12, both=True).translate((0, s * 958, 0)), CAR_GLASS))
        for x in (1560, -1500):
            p.append((cq.Workplane("XZ").center(x, 340).polygon(12, 680).extrude(110, both=True).translate((0, s * 840, 0)), CAR_TYRE))
            p.append((cq.Workplane("XZ").center(x, 340).polygon(8, 390).extrude(117, both=True).translate((0, s * 840, 0)), CAR_HUB))
        p.append((box(40, 300, 220, (2470, s * 720, 790)), CAR_LAMP))
        p.append((box(40, 150, 420, (-2480, s * 860, 1000)), CAR_TAIL))
    return "s", "5000 x 1920 x 1960mm (parked van)", p


def s08_fingerpost():
    """A walkers' fingerpost: a square oak post, two arms at an angle, cream with a pointed end."""
    p = [(box(110, 110, 2350, (0, 0, 1175)), FINGER_WOOD)]
    arm = cq.Workplane("XZ").polyline([(60, -80), (760, -80), (880, 0), (760, 80), (60, 80)]).close().extrude(20, both=True)
    p.append((arm.translate((0, 0, 2180)), FINGER_ARM))
    p.append((arm.rotate((0, 0, 0), (0, 0, 1), 155).translate((0, 0, 1980)), FINGER_ARM))
    return "s", "1700 x 500 x 2350mm (footpath fingerpost)", p


def _post(h):
    return (cyl(32, h, (0, 0, 0)), SIGN_POST)


def _disc(r, y, colour, z):
    return (cq.Workplane("XZ").polygon(16, 2 * r).extrude(8, both=True).translate((0, y, z)), colour)


def s09_sign_limit():
    """A round limit sign: white in a red ring, facing +Y, on a grey post."""
    return "s", "600 x 90 x 2500mm (round road sign)", [_post(2450), _disc(300, 45, SIGN_RED, 2180), _disc(225, 56, SIGN_WHITE, 2180), (box(60, 30, 40, (0, 20, 2180)), SIGN_POST)]


def s10_sign_parking():
    """A blue parking square with its white P, facing +Y, on a grey post."""
    p = [_post(2500), (box(560, 16, 560, (0, 45, 2200)), SIGN_BLUE)]
    for w, h, x, z in ((70, 380, -85, 2200), (190, 65, 20, 2358), (190, 65, 20, 2190), (65, 190, 95, 2274)):
        p.append((box(w, 12, h, (x, 56, z)), SIGN_WHITE))
    return "s", "560 x 90 x 2500mm (parking sign)", p


def _parasol_set(canopy, valance):
    """A parasol open over a round table and four chairs."""
    p = [(cyl(300, 60, (0, 0, 0)), CAR_SILL), (cyl(24, 2450, (0, 0, 0)), FINGER_WOOD), (cyl(520, 40, (0, 0, 700)), FINGER_WOOD)]
    ring = lambda r, z: cq.Wire.makePolygon([cq.Vector(r * math.cos(k * math.pi / 4), r * math.sin(k * math.pi / 4), z) for k in range(8)], close=True)
    p.append((cq.Solid.makeLoft([ring(1550, 2080), ring(60, 2560)], True), canopy))
    p.append((cq.Solid.makeLoft([ring(1550, 1950), ring(1550, 2080)], True), valance))
    for k in range(4):
        a = k * math.pi / 2 + 0.5
        seat = box(430, 430, 45, (0, 0, 440)).fuse(box(45, 430, 480, (200, 0, 660)))
        for sx in (-1, 1):
            for sy in (-1, 1):
                seat = seat.fuse(box(40, 40, 430, (sx * 190, sy * 190, 215)))
        p.append((seat.translate((900, 0, 0)).rotate((0, 0, 0), (0, 0, 1), math.degrees(a)), FINGER_WOOD))
    return p


def s11_parasol_cream():
    return "s", "3100 x 3100 x 2560mm (parasol, table and chairs)", _parasol_set("#E6DCC0", "#D8C48A")

def s12_parasol_red():
    return "s", "3100 x 3100 x 2560mm (parasol, table and chairs)", _parasol_set("#A8201E", "#7E2320")

def s13_parasol_green():
    return "s", "3100 x 3100 x 2560mm (parasol, table and chairs)", _parasol_set("#3E6B4A", "#2E5A3E")



def s14_terrace_deck():
    """A raised garden terrace, 4 x 3 m, stretched to its house: a stone edge with a pale coping, its deck 0.35 m up."""
    stone, coping, deck = "#8A8272", "#C8BCA4", "#A89E8E"
    p = [(box(3900, 2900, 700, (0, 0, -40)), stone), (box(3640, 2640, 30, (0, 0, 325)), deck)]
    for s in (-1, 1):
        p.append((box(4000, 200, 70, (0, s * 1400, 325)), coping))
        p.append((box(200, 2600, 70, (s * 1900, 0, 325)), coping))
    return "s", "4000 x 3000 x 360mm (raised terrace)", p


def s15_shrub_border():
    """A 3 m run of low rounded shrubs, as planted along the foot of a house wall."""
    greens = ("#3E6B4A", "#2E5A3E", "#5E8A46")
    p = [(box(3000, 900, 120, (0, 0, 20)), CAR_SILL)]
    ring = lambda x, y, r, z, turn: cq.Wire.makePolygon([cq.Vector(x + r * math.cos(k * math.pi * 0.4 + turn), y + r * 0.9 * math.sin(k * math.pi * 0.4 + turn), z) for k in range(5)], close=True)
    for i, (x, y, r, h) in enumerate(((-1180, 20, 380, 720), (-560, -60, 340, 540), (20, 60, 430, 950), (640, -40, 330, 600), (1170, 30, 390, 800))):
        a, b, c = ring(x, y, r * 0.85, 40, i), ring(x, y, r * 1.05, h * 0.55, i), ring(x, y, r * 0.5, h, i)
        for lo, hi in ((a, b), (b, c)):
            p.append((cq.Solid.makeLoft([lo, hi], True), greens[i % 3]))
    return "s", "3000 x 900 x 950mm (shrub border, tiles)", p
