"""
The puppet crew: a jointed figure in a properly shaped single scull.

One rig, three ways to make a genderless figure (`--style`):

    wood    an artist's lay figure: turned limbs, darker ball joints, cloth kit
            (`--head A|B|C`: how much of a face its head has, see `build_lay_head`)
    felt    a stuffed felt doll: soft limbs with no visible joints, stitched seams
    vinyl   a smooth moulded figure: slim limbs, coloured joints, a visor band

and three carved and painted ones that look more like a person:

    neutral, male, female
            a face with ears, brows and a mouth, hands with fingers, hair to
            choose (`Hair_*`, picker: hair and hairstyle), limbs without balls. They
            differ in build, jaw and brows only; the kit is the same.

Every style has the same skeleton, the same clothes and the same node names, so
the engine poses and paints them alike (`puppetRig.ts`, `crewPalette.ts`):

    *_Wood   the body's own material      (picker: body)
    *_Joint  the balls between the limbs  (picker: joints)
    *_Trim   collar, bands, socks, sheer  (picker: trim)
    Torso_Spine, *Arm_Upper_Sleeve        (picker: top)
    Pelvis, *Thigh                        (picker: shorts)

Metres, up +Y, beam +X. The figure faces +Z (the stern); the export turns the
scull half a turn about Y so the shipped bow is +Z, as `build_crew.py` does.
It is authored upright with its hands at mid-drive; `puppetRig.ts` mirrors the
joints of `skeleton()` below and `puppetRig.test.ts` holds the two together.

    python3 scripts/build_puppet.py <out-dir> [--style wood|felt|vinyl|neutral|male|female|all]
    node scripts/compress-scenery.mjs      # then as for every kit GLB
"""
import argparse
import math
from pathlib import Path

import cadquery as cq
import numpy as np

import crew_body as cb
from crew_body import col, ellipsoid, path_loft, premesh, section_loft, sphere, two_bone

# --- rig: mirrored in src/lib/renderer/plan/puppetRig.ts ---------------------
GATE = (0.80, 0.34, 0.50)
OAR_DROOP_DEG = 10.0
GRIP_RADIUS = 0.70            # gate to the middle of the fist, horizontally
OAR_INBOARD = 0.79            # handles end short of each other: hands never cross
OAR_OUTBOARD = 1.98
WRIST = np.array([0.0, 0.016, -0.062])   # from the grip, oar square off
HIP_Y = 0.275
WAIST_Y = 0.395
NECK_Y = 0.765
SHOULDER = (0.170, 0.700)
HIP_HALF = 0.082
ANKLE = (0.095, 0.17, 0.78)
UPPER_ARM, FOREARM = 0.300, 0.268
THIGH, SHIN = 0.455, 0.430
HEAD_Y = 0.888

BLADE_LENGTH = 0.48
BLADE_TOP = ((0, .018), (.12, .042), (.30, .056), (.455, .058), (.48, .036))
BLADE_BOTTOM = ((0, -.016), (.06, -.06), (.15, -.12), (.26, -.16), (.40, -.17), (.462, -.160), (.48, -.128))

STYLES = {
    "wood": dict(body="#D9B07C", joint="#7A4E2D", eyes="#1A1A1A", arm=1.0, leg=1.0, joint_k=1.0, head=(.98, 1, .98),
                 lay_head="B", jaw=.93, neck=.80, fitted=1.12),
    "felt": dict(body="#C9C3B4", joint="#C9C3B4", eyes="#1A1A1A", arm=1.22, leg=1.16, joint_k=0.98, head=(1.16, 1.02, 1.16)),
    "vinyl": dict(body="#F2F2F0", joint="#E07A3F", eyes="#1E2A33", arm=0.94, leg=0.96, joint_k=1.06, head=(1.04, 1.0, 1.12)),
    # The carved people. `waist`, `hip`, `chest` scale the trunk; `cap` the shoulder of the shirt.
    # `fitted`: a sleeve that follows the arm, and how much stronger the arm in it is; without it the sleeve stands off.
    "neutral": dict(human=True, body="#D9B07C", joint="#D9B07C", eyes="#1A1A1A", arm=.98, leg=1.0, joint_k=.90, head=(.99, 1, .99),
                    jaw=.93, brow=.0031, lips=1.06, neck=.93, hip=1.0, waist=.91, chest=.96, cap=.91, bust=0, fitted=1.20),
    "male": dict(human=True, body="#D9B07C", joint="#D9B07C", eyes="#1A1A1A", arm=1.16, leg=1.08, joint_k=.90, head=(1.02, 1, 1.01),
                 jaw=1.16, brow=.0048, lips=.92, neck=1.14, hip=.95, waist=.97, chest=1.09, cap=1.02, bust=0, fitted=1.24),
    "female": dict(human=True, body="#D9B07C", joint="#D9B07C", eyes="#1A1A1A", arm=.90, leg=1.0, joint_k=.90, head=(.97, 1, .98),
                   jaw=.88, brow=.0028, lips=1.12, neck=.86, hip=1.06, waist=.84, chest=.92, cap=.88, bust=1),
}
TOP, SHORTS, TRIM, SHOE, SOLE = "#1E3A5F", "#1E3A5F", "#F2F2F0", "#2A2A28", "#D8D8D4"
HULL, UNDER, DECK = "#E8E4D8", "#1E2A33", "#A97B4E"
METAL, BLACK, SEAT, LOOM, BLADE, GRIP = "#C8CCD0", "#1A1A1A", "#3E4348", "#2B2D30", "#C8102E", "#2E6B4A"
X = (1.0, 0.0, 0.0)
SIDES = (("Left", -1.0), ("Right", 1.0))


def v(*p):
    return np.array(p, float)


def skeleton():
    """Rest joints per side, metres, rig space."""
    out = {}
    for side, s in SIDES:
        grip = v(s * (GATE[0] - GRIP_RADIUS), GATE[1] + GRIP_RADIUS * math.tan(math.radians(OAR_DROOP_DEG)), GATE[2])
        shoulder = v(s * SHOULDER[0], SHOULDER[1], 0)
        wrist = grip + WRIST
        hip = v(s * HIP_HALF, HIP_Y, 0)
        ankle = v(s * ANKLE[0], ANKLE[1], ANKLE[2])
        out[side] = dict(
            s=s, shoulder=shoulder, elbow=two_bone(shoulder, wrist, UPPER_ARM, FOREARM, (s * 0.8, -0.5, -0.4)),
            wrist=wrist, grip=grip, hip=hip, ankle=ankle,
            knee=two_bone(hip, ankle, THIGH, SHIN, (s * 0.25, 1.0, 0.0)))
    return out


def upright(sections):
    """A loft up the Y axis: (y, half width, half depth[, z of its middle])."""
    y0, y1 = sections[0][0], sections[-1][0]
    return section_loft(v(0, y0, 0), v(0, y1, 0),
                        [((q[0] - y0) / (y1 - y0), q[1], q[2], 0.0, -(q[3] if len(q) > 3 else 0.0)) for q in sections], X)


def bone(a, b, t0, t1, radii, s=1.0):
    """A turned limb along a->b between t0 and t1; radii as (t, r) over the limb."""
    p, q = a + (b - a) * t0, a + (b - a) * t1
    return section_loft(p, q, [((t - t0) / (t1 - t0), r, r) for t, r in radii], (s, 0, 0))


def add(parent, shape, name, colour, coarse=False):
    parent.add(premesh(shape, coarse=coarse), name=name, color=col(colour))


TORSO = [(0.335, .146, .106), (0.40, .134, .098), (0.50, .143, .106, .006), (0.60, .157, .112, .008),
         (0.68, .160, .100, .002), (0.725, .128, .074, -.004), (0.752, .064, .056, -.002)]


def stretched(shape, kx, ky, kz):
    from OCP.gp import gp_GTrsf
    from OCP.BRepBuilderAPI import BRepBuilderAPI_GTransform
    gt = gp_GTrsf()
    for i, k in enumerate((kx, ky, kz)):
        gt.SetValue(i + 1, i + 1, k)
    return cq.Shape.cast(BRepBuilderAPI_GTransform(shape.wrapped, gt, True).Shape())


def torso_of(st):
    """The shirt's profile: the shared one, or a person's with their own shoulders, ribs and waist."""
    if st.get("lay_head"):
        # Closed up to the neck, so the collar lies round it and not on the shoulders.
        return [*TORSO[:-2], (0.722, .122, .072, -.004), (0.744, .070, .054, -.002), (0.757, .041, .040, 0)]
    if not st.get("human"):
        return TORSO
    w, c = st["waist"], st["chest"]
    if st["bust"]:
        return [(0.335, .144 * (w + st["hip"]) / 2, .103), (0.40, .130 * w, .092), (0.50, .143 * (w + c) / 2, .094, .004), (0.56, .152 * c, .104, .012),
                (0.62, .160 * c, .118, .024), (0.675, .162 * c, .104, .012), (0.722, .130 * c, .074, -.004), (0.752, .060 * st["neck"], .055, -.004)]
    return [(0.335, .144 * (w + st["hip"]) / 2, .103), (0.40, .130 * w, .094 * w), (0.50, .143 * (w + c) / 2, .101, .006), (0.60, .160 * c, .110, .010),
            (0.67, .166 * c, .102, .005), (0.722, .130 * c, .074, -.004), (0.752, .060 * st["neck"], .055, -.004)]


def torso_band(profile, y0, y1, k):
    """A slice of the shirt itself, a little larger, so it cannot dip under it."""
    slab = cq.Workplane("XY").box(1, y1 - y0, 1).val().translate((0, (y0 + y1) / 2, 0))
    return stretched(upright(profile).intersect(slab), k, 1, k)


EGG = [(-.112, .012), (-.100, .040), (-.066, .063), (-.012, .078), (.035, .081), (.078, .067), (.102, .040), (.112, .010)]


def head_r(y):
    return float(np.interp(y, [q[0] for q in EGG], [q[1] for q in EGG]))


def build_head(st, name):
    kx, ky, kz = st["head"]
    c = v(0, HEAD_Y, 0.012)
    wp = cq.Workplane("XY").moveTo(0, -.114)
    prof = wp.spline([(r, y) for y, r in EGG] + [(0, .114)], includeCurrent=True).close()
    egg = prof.revolve(360, (0, 0, 0), (0, 1, 0)).val()
    egg = stretched(egg, kx, ky, kz).translate(cq.Vector(*c))

    def face(x, y, proud=0.0):
        r = head_r(y / ky)
        return c + v(x, y, kz * math.sqrt(max(r * r - (x / kx) ** 2, 0)) + proud)

    parts = [("Head_Wood", egg, st["body"])]
    if name == "vinyl":
        # No eyes: a dark wrap-round visor, like a helmeted designer toy.
        pts, radii = [], []
        for a in np.linspace(-68, 68, 13):
            r = head_r(0.012) * 1.0
            pts.append(c + v(kx * r * math.sin(math.radians(a)), 0.012, kz * r * math.cos(math.radians(a))))
            radii.append((0.024 * math.cos(math.radians(a) * 0.9) + .002, 0.006))
        parts.append(("Head_Eyes", path_loft(pts, radii, (0, 1, 0)), st["eyes"]))
    else:
        r = .0095 if name == "wood" else .0125
        eyes = [ellipsoid(r, r * 1.15, .005, face(sx * .031 * kx, .010)) for sx in (-1, 1)]
        parts.append(("Head_Eyes", cb.compound(eyes), st["eyes"]))
        nose = ellipsoid(.0105, .017, .012, face(0, -.016)) if name == "wood" else ellipsoid(.014, .012, .011, face(0, -.018))
        parts.append(("Head_Nose_Wood", nose, st["body"]))
    if name == "felt":
        smile = [face(x, -.052 + 14 * x * x, .001) for x in np.linspace(-.022, .022, 7)]
        parts.append(("Head_Mouth", path_loft(smile, [(.0022, .0022)] * 7, (0, 1, 0)), st["eyes"]))
        seam = [c + v(kx * head_r(y) * .0, y * ky, -kz * (head_r(y) + .001)) for y in np.linspace(-.085, .070, 9)]
        parts.append(("Head_Seam", path_loft(seam, [(.003, .002)] * 9, X), "#C9A184"))
    # The sweatband, worn when there is no hat.
    band = [(HEAD_Y + y, (head_r(y / ky) + .0045) * kx, (head_r(y / ky) + .0045) * kz, .012) for y in (.040, .052, .064, .074)]
    parts.append(("Headband_Trim", upright(band), TRIM))
    return parts


# The carved head, chin to crown: (y, half width, half depth, z of its middle), from its centre.
SKULL = [(-.112, .017, .016, .050), (-.101, .034, .034, .040), (-.077, .050, .055, .026), (-.045, .061, .071, .014), (-.010, .0695, .085, .006),
         (.025, .0735, .091, .002), (.055, .068, .084, 0), (.080, .047, .058, 0), (.093, .017, .021, 0)]
FACE_C = v(0, HEAD_Y - .002, .006)
HAIRSTYLES = ("Short", "Long", "Buzz", "Bun")


def build_face(st):
    """A carved head: jaw, nose, ears, painted eyes, brows and mouth, and every hairstyle."""
    kx, _, kz = st["head"]
    # The jaw's width is the figure's; it fades out by the cheekbones.
    jaw = lambda y: 1 + (st["jaw"] - 1) * float(np.interp(y, [-.101, -.030], [1, 0]))
    skull = [(y, w * kx * jaw(y), d * kz, z) for y, w, d, z in SKULL]
    c = FACE_C

    def face(x, y, proud=0.0):
        w, d, z = (float(np.interp(y, [q[0] for q in skull], [q[i] for q in skull])) for i in (1, 2, 3))
        return c + v(x, y, z + d * math.sqrt(max(1 - (x / w) ** 2, 0)) + proud)

    head = [upright([(c[1] + y, w, d, c[2] + z) for y, w, d, z in skull])]
    bridge, tip = face(0, .006, -.006), face(0, -.030, .010)
    head.append(section_loft(bridge, tip, [(0, .0065, .007), (.6, .0085, .010), (1, .0105, .009)], X))
    head.append(ellipsoid(.0125, .0085, .0095, tip - v(0, .001, .003)))
    head += [ellipsoid(.0085, .0215, .0140, c + v(sx * .0715 * kx, -.012, -.004)) for sx in (-1, 1)]
    parts = [("Head_Wood", cb.compound(head), st["body"])]
    parts.append(("Head_Eyes", cb.compound([ellipsoid(.0088, .0072, .0045, face(sx * .0285, -.002)) for sx in (-1, 1)]), st["eyes"]))
    brows = []
    for sx in (-1, 1):
        line = [face(sx * (.0165 + .026 * t), .0185 + .0048 * math.sin(math.pi * (.25 + .6 * t)), .0005) for t in np.linspace(0, 1, 6)]
        brows.append(path_loft(line, [(st["brow"] * k, .0028) for k in (.9, 1.1, 1.1, 1, .8, .45)], (0, 1, 0)))
    parts.append(("Hair_Brows", cb.compound(brows), "#2A2320"))
    smile = [face(x, -.0615 + 7 * x * x, -.0005) for x in np.linspace(-.019, .019, 7)]
    parts.append(("Head_Mouth", path_loft(smile, [(.0030 * st["lips"] * k, .0030) for k in (.35, .8, 1, 1.1, 1, .8, .35)], (0, 1, 0)), "#8E4A3C"))
    for style in HAIRSTYLES:
        parts.append((f"Hair_{style}_Carved", build_hair(style, skull), "#2A2320"))
    return parts


LAY_HEADS = ("A", "B", "C")
# Bald, so with a round crown, and a blunter chin than the carved people's.
LAY_SKULL = [(-.113, .020, .018, .046), (-.103, .038, .036, .038), (-.077, .0525, .057, .025), *SKULL[3:6],
             (.055, .069, .085, 0), (.078, .056, .069, 0), (.094, .037, .046, 0), (.102, .020, .025, 0), (.105, .006, .008, 0)]


def build_lay_head(st, variant):
    """
    The lay figure's head: a person's skull and jaw, turned smooth, no hair.

        A   a hint of brow and nose, and no more
        B   A with small ears and two dots for eyes
        C   B with hollows for the eyes and a faint mouth
    """
    kx, _, kz = st["head"]
    jaw = lambda y: 1 + (st["jaw"] - 1) * float(np.interp(y, [-.101, -.030], [1, 0]))
    skull = [(y, w * kx * jaw(y), d * kz, z) for y, w, d, z in LAY_SKULL]
    c = FACE_C

    def at(y):
        return (float(np.interp(y, [q[0] for q in skull], [q[i] for q in skull])) for i in (1, 2, 3))

    def face(x, y, proud=0.0):
        w, d, z = at(y)
        return c + v(x, y, z + d * math.sqrt(max(1 - (x / w) ** 2, 0)) + proud)

    head = upright([(c[1] + y, w, d, c[2] + z) for y, w, d, z in skull])
    if variant == "C":
        for sx in (-1, 1):
            head = head.cut(ellipsoid(.0175, .0120, .0055, face(sx * .0290, .000, .0015)))
    carved = [head]
    # A light arch over each eye: one straight ridge across both reads as a frown.
    for sx in (-1, 1):
        arch = [face(sx * (.0150 + .029 * t), .0170 + .0065 * math.sin(math.pi * (.15 + .7 * t)), -.0012 - .0016 * abs(2 * t - 1)) for t in np.linspace(0, 1, 8)]
        carved.append(path_loft(arch, [(.0036 * k, .0034) for k in (.5, .8, 1, 1, 1, .9, .75, .4)], (0, 1, 0)))
    carved.append(section_loft(face(0, .018, -.0065), face(0, -.029, .003), [(0, .0062, .0065), (.55, .0070, .0080), (1, .0086, .0075)], X))
    carved.append(ellipsoid(.0094, .0072, .0080, face(0, -.0295, .0012)))
    if variant != "A":
        carved += [ellipsoid(.0075, .0190, .0125, c + v(sx * .0715 * kx, -.012, -.004)) for sx in (-1, 1)]
    parts = [("Head_Wood", cb.compound(carved), st["body"])]
    if variant != "A":
        flat, proud = (.0024, -.0036) if variant == "C" else (.0045, 0)
        parts.append(("Head_Eyes", cb.compound([ellipsoid(*((.0070, .0076) if variant == "C" else (.0078, .0086)), flat, face(sx * .0290, -.001, proud)) for sx in (-1, 1)]), st["eyes"]))
    if variant == "C":
        line = [face(x, -.0615 + 5 * x * x, -.0010) for x in np.linspace(-.016, .016, 7)]
        parts.append(("Head_Mouth_Joint", path_loft(line, [(.0019 * k, .0024) for k in (.4, .8, 1, 1, 1, .8, .4)], (0, 1, 0)), st["joint"]))
    # The sweatband, worn when there is no hat.
    band = []
    for y in (.034, .043, .052, .060):
        w, d, z = at(y)
        band.append((c[1] + y, w + .0035, d + .0035, c[2] + z))
    parts.append(("Headband_Trim", upright(band), TRIM))
    return parts


# The hairline seen from the side, (z, y) from the head's centre: forehead, temple, sideburn, over the ear, nape.
HAIRLINE = [(.2, .050), (.066, .053), (.034, .036), (.027, -.010), (.017, -.012), (.014, .009), (-.004, .015), (-.022, .007), (-.030, -.030), (-.048, -.078), (-.2, -.084)]


def build_hair(style, skull):
    """Hair carved in one piece over the skull, cut back to the hairline."""
    c = FACE_C
    lift, top = {"Short": (.0085, .016), "Long": (.0095, .013), "Buzz": (.0035, .0035), "Bun": (.0065, .009)}[style]
    # Fuller toward the crown; a flat cap end instead of the skull's point.
    over = [(c[1] + y + (top if y > .05 else 0) * min(1, (y - .05) / .03 if y > .05 else 0), w + lift, d + lift, c[2] + z) for y, w, d, z in skull if y > -.09]
    crown = over[-1]
    over.append((crown[0] + .004, crown[1] * .45, crown[2] * .45, crown[3]))
    rows = [(cq.Vector(0, c[1] + y, c[2] + z)) for z, y in HAIRLINE + [(-.2, .3), (.2, .3)]]
    keep = cq.Solid.extrudeLinear(cq.Wire.makePolygon(rows + [rows[0]]), [], cq.Vector(.4, 0, 0)).translate(cq.Vector(-.2, 0, 0))
    out = [upright(over).intersect(keep)]
    if style == "Short":
        # Swept to one side over a parting.
        out.append(section_loft(c + v(.044, .078, .038), c + v(-.056, .050, .046), [(0, .012, .008), (.3, .036, .026), (.7, .034, .026), (1, .012, .010)], (0, 0, 1)))
    elif style == "Long":
        knot = c + v(0, .012, -.098)
        out += [ellipsoid(.021, .019, .015, knot),
                path_loft([knot, knot + v(0, -.020, -.034), knot + v(0, -.080, -.044), knot + v(0, -.150, -.030)], [(.015, .013), (.027, .022), (.025, .019), (.006, .005)], X)]
    elif style == "Bun":
        out.append(ellipsoid(.034, .032, .031, c + v(0, .064, -.088)))
    return cb.compound(out)


def build_hats(st):
    kx, ky, kz = st["head"]
    j = dict(head=v(0, HEAD_Y + .012, 0.012), head_up=v(0, 1, 0))
    d = dict(head_k=0.95 * max(kx, 0.97))
    if st.get("human") or st.get("lay_head"):
        # Over the hair, or where it would be.
        j, d = dict(head=FACE_C + v(0, .004, 0), head_up=v(0, 1, 0)), dict(head_k=.99 * max(kx, kz))
    out = []
    for hat, names in (("Cap", ("Crown", "Brim", "Button")), ("Visor", ("Band", "Brim")), ("Beanie", ("Dome", "Cuff"))):
        sub = cq.Assembly(name=f"Hat_{hat}")
        for shape, nm in zip(cb.build_hat(hat, d, j), names):
            sub.add(shape, name=f"Hat_{hat}_{nm}", color=col("#1A1A1A"))
        out.append(sub)
    return out


def build_shoe(ankle, s):
    """A shoe on the foot plate: heel low, toes up toward the stern."""
    up = v(0, .66, .75)
    heel, toe = ankle + v(0, -.050, -.022), ankle + v(0, -.050, -.022) + up / np.linalg.norm(up) * .245
    z = (toe - heel) / np.linalg.norm(toe - heel)
    n = np.cross(z, v(1, 0, 0))          # out of the sole, toward the shin
    n = n if n[1] > 0 else -n
    sign = float(np.sign(np.dot(np.cross(z, v(s, 0, 0)), n)))
    upper = section_loft(heel, toe, [
        (0, .030, .034, 0, sign * .012), (.18, .036, .044, 0, sign * .018), (.5, .042, .032, 0, sign * .008),
        (.82, .042, .023, 0, sign * .001), (1, .026, .013, 0, -sign * .004)], (s, 0, 0))
    collar = section_loft(ankle + v(0, -.030, .004), ankle + v(0, .020, -.008), [(0, .036, .040), (1, .035, .038)], (s, 0, 0))
    sole = section_loft(heel - n * .026 - z * .006, toe - n * .018 + z * .004, [(0, .031, .007), (.5, .045, .007), (1, .027, .006)], (s, 0, 0))
    strap = section_loft(heel + z * .100 + n * .004, heel + z * .132 + n * .003, [(0, .0455, .0400), (1, .0460, .0360)], (s, 0, 0))
    return cb.compound([upper, collar]), sole, strap


def figure(name):
    st = STYLES[name]
    j = skeleton()
    ak, lk, jk = st["arm"], st["leg"], st["joint_k"]
    human = bool(st.get("human"))
    hk, ck, nk = st.get("hip", 1), st.get("cap", 1), st.get("neck", 1)
    profile = torso_of(st)
    rower = cq.Assembly(name="Rower")

    torso = cq.Assembly(name="Rower_Torso")
    add(torso, upright([(.198, .100 * hk, .072), (.235, .142 * hk, .102), (.30, .150 * hk, .108), (.365, .138 * (hk + st.get("waist", 1)) / 2, .100), (.41, .118 * st.get("waist", 1), .086)]), "Pelvis", SHORTS)
    add(torso, upright(profile), "Torso_Spine", TOP)
    yoke = section_loft(v(-SHOULDER[0], SHOULDER[1], 0), v(SHOULDER[0], SHOULDER[1], 0),
                        [(0, .054 * ck, .056 * ck), (.22, .050 * ck, .066 * ck), (.5, .046, .068), (.78, .050 * ck, .066 * ck), (1, .054 * ck, .056 * ck)], (0, 1, 0))
    add(torso, yoke, "Torso_Shoulders", TOP)
    add(torso, torso_band(profile, *((.505, .550) if human else (.555, .605)), 1.025), "Torso_Band_Trim", TRIM, coarse=True)
    # The lay figure's collar stands round its neck, clear of the shoulders; the others' lies on the shirt.
    collar = upright([(.742, .060, .053, -.003), (.755, .049, .046, -.001), (.768, .040, .039, .001)]) if st.get("lay_head") else torso_band(profile, *(.728, .7518, 1.10) if human else (.736, .7515, 1.05))
    add(torso, collar, "Torso_Collar_Trim", TRIM, coarse=not st.get("lay_head"))
    if human:
        add(torso, upright([(.735, .056 * nk, .052, -.004), (.775, .043 * nk, .042, -.002), (.835, .041 * nk, .044, .002)]), "Neck_Wood", st["body"])
    else:
        add(torso, cb.compound([sphere(.036 * jk, v(0, NECK_Y, 0)), upright([(.74, .030, .030), (.80, .028, .028, .006)])]), "Neck_Joint", st["joint"])
    for nm, shape, colour in build_face(st) if human else build_lay_head(st, st["lay_head"]) if st.get("lay_head") else build_head(st, name):
        add(torso, shape, nm, colour)
    hats = cq.Assembly(name="Hat")
    for sub in build_hats(st):
        hats.add(sub)
    torso.add(hats)
    rower.add(torso)

    for side, _ in SIDES:
        q, s = j[side], j[side]["s"]
        arm = cq.Assembly(name=f"Rower_{side}Arm")
        sh, el, wr, gr = q["shoulder"], q["elbow"], q["wrist"], q["grip"]
        axis = (el - sh) / np.linalg.norm(el - sh)
        fit = st.get("fitted")
        # The bare upper arm; a strong one swells at the shoulder and the biceps and is the same at the elbow.
        ub = [(.0, .043), (.30, .0425), (.50, .0425), (.68, .0385), (.85, .0340)] if fit else None
        upper = [(t, r * ak * (1 + (fit - 1) * (1 - t))) for t, r in ub] if fit else None
        # Cloth lies 5 mm off the arm it covers.
        arm_r = (lambda t: float(np.interp(t, [q[0] for q in upper], [q[1] for q in upper])) + .005) if fit else None
        cap = sphere((.0555 if fit else .060) * ck, sh)
        sleeve = section_loft(sh - axis * .012, sh + (el - sh) * .50, [(0, .058 * ck, .060 * ck), (.35, .058 * ck, .059 * ck), (.8, .054 * ck, .055 * ck), (1, .057 * ck, .058 * ck)], (s, 0, 0))
        if fit:
            sleeve = section_loft(sh - axis * .012, sh + (el - sh) * .50, [(0, .0545 * ck, .0555 * ck), (.30, max(.0525 * ck, arm_r(.15)), max(.0535 * ck, arm_r(.15))), (.65, arm_r(.32) + .001, arm_r(.32) + .001), (1, arm_r(.5), arm_r(.5))], (s, 0, 0))
        add(arm, cb.compound([cap, sleeve]), f"{side}Arm_Upper_Sleeve", TOP)
        cuff = section_loft(sh + (el - sh) * .465, sh + (el - sh) * .515, [(0, .0585 * ck, .0595 * ck), (1, .0595 * ck, .0605 * ck)], (s, 0, 0))
        if fit:
            cuff = section_loft(sh + (el - sh) * .468, sh + (el - sh) * .508, [(0, arm_r(.468) + .0032, arm_r(.468) + .0032), (1, arm_r(.508) + .0032, arm_r(.508) + .0032)], (s, 0, 0))
        add(arm, cuff, f"{side}Arm_Upper_Trim", TRIM, coarse=not fit)
        add(arm, bone(sh, el, .30, .985 if human else .96, [*((t, r) for t, r in upper if t >= .30), (.985, .031 * ak) if human else (.96, .026 * ak)] if fit else [(.30, .037 * ak), (.55, .038 * ak), (.8, .034 * ak), (.985, .031 * ak)] if human else [(.30, .037 * ak), (.55, .036 * ak), (.8, .031 * ak), (.96, .026 * ak)], s), f"{side}Arm_Upper_Wood", st["body"])
        if not human:
            add(arm, sphere(.0345 * ak * jk, el), f"{side}Arm_Fore_Joint", st["joint"])
            add(arm, sphere(.0245 * ak * jk, wr), f"{side}Hand_Joint", st["joint"])
        # A person's elbow, wrist and knee are carved in one with the limb below.
        fused = lambda shape, *balls: cb.compound([shape, *(sphere(q, at) for q, at in balls)]) if human else shape
        add(arm, fused(bone(el, wr, *(.02, .99) if human else (.06, .95), [(.02, .031 * ak), (.25, .0365 * ak), (.65, .0285 * ak), (.99, .0215 * ak)] if human else [(.06, .026 * ak), (.30, .034 * ak), (.65, .028 * ak), (.95, .020 * ak)], s), (.0312 * ak, el), (.0216 * ak, wr)), f"{side}Arm_Fore_Wood", st["body"])
        # A mitten folded over the handle, and a thumb under it.
        def around(deg, r):
            t = math.radians(deg)
            return gr + v(0, math.sin(t), -math.cos(t)) * r
        if human:
            # A palm, and four fingers closed round the handle.
            palm = path_loft([wr + v(0, 0, -.004), wr + v(0, .004, .014), around(52, .034), around(84, .031)],
                             [(.021 * ck, .017), (.031 * ck, .016), (.037 * ck, .0135), (.036 * ck, .010)], X)
            fingers = [path_loft([around(66, .030) + v(x, 0, 0), around(100, .0325) + v(x, 0, 0), around(150, .031) + v(x, 0, 0), around(205, .030) + v(x, 0, 0), around(262 - 10 * abs(i - 1.4), .029) + v(x, 0, 0)],
                                 [(.0090 * ck, .008), (.0094 * ck, .0088), (.0092 * ck, .0085), (.0088 * ck, .008), (.0066 * ck, .005)], X)
                       for i, x in enumerate(np.array([-.0285, -.0095, .0095, .0285]) * ck)]
        mitt = cb.compound([palm, *fingers]) if human else path_loft([wr + v(0, 0, .010), around(48, .036), around(92, .034), around(140, .033), around(190, .032), around(238, .031), around(262, .030)],
                         [(.022, .018), (.036, .017), (.040, .015), (.040, .014), (.038, .013), (.034, .011), (.026, .006)], X)
        thumb = path_loft([wr + v(-s * .018, -.004, .012), around(-14, .034) + v(-s * .030, 0, 0), around(-55, .031) + v(-s * .028, 0, 0), around(-86, .030) + v(-s * .024, 0, 0)],
                          [(.013, .012), (.013, .011), (.012, .010), (.007, .005)], X)
        add(arm, cb.compound([mitt, thumb]), f"{side}Hand_Wood", st["body"])
        rower.add(arm)

        leg = cq.Assembly(name=f"Rower_{side}Leg")
        hip, kn, an = q["hip"], q["knee"], q["ankle"]
        thigh_axis = (kn - hip) / np.linalg.norm(kn - hip)
        short = section_loft(hip - thigh_axis * .03, hip + (kn - hip) * .58, [(0, .066 * hk, .074), (.2, .078 * hk, .084), (.6, .074 * lk, .078 * lk), (.92, .064 * lk, .067 * lk), (1, .0635 * lk, .0665 * lk)] if human else [(0, .066, .074), (.2, .078, .084), (.6, .074, .078), (.92, .070, .073), (1, .073, .076)], (s, 0, 0))
        add(leg, short, f"{side}Thigh", SHORTS)
        add(leg, bone(hip, kn, *(.35, .985) if human else (.35, .95), [(.35, .060 * lk), (.6, .057 * lk), (.8, .050 * lk), (.985, .044 * lk)] if human else [(.35, .056 * lk), (.6, .053 * lk), (.8, .045 * lk), (.95, .036 * lk)], s), f"{side}Thigh_Wood", st["body"])
        if not human:
            add(leg, sphere(.0475 * lk * jk, kn), f"{side}Knee_Joint", st["joint"])
        add(leg, fused(bone(kn, an, *(.015, .97) if human else (.07, .97), [(.015, .043 * lk), (.28, .049 * lk), (.55, .041 * lk), (.8, .031 * lk), (.97, .027 * lk)] if human else [(.07, .035 * lk), (.30, .047 * lk), (.55, .041 * lk), (.8, .031 * lk), (.97, .026 * lk)], s), (.0445 * lk, kn)), f"{side}Shin_Wood", st["body"])
        add(leg, bone(kn, an, .74, .97, [(.74, .0375 * lk), (.80, .0350 * lk), (.97, .0315 * lk)], s), f"{side}Shin_Trim", TRIM, coarse=True)
        shoe, sole, strap = build_shoe(an, s)
        add(leg, shoe, f"{side}Foot", SHOE)
        add(leg, sole, f"{side}Foot_Sole", SOLE, coarse=True)
        add(leg, strap, f"{side}Foot_Trim", TRIM, coarse=True)
        rower.add(leg)
    return rower


# --- the scull ---------------------------------------------------------------
HALF_LENGTH = 4.10
SHEER_Y = 0.085


def half_beam(z):
    return max(.140 * (1 - abs(z / HALF_LENGTH) ** 2.3) ** .85, .006)


def keel_y(z):
    # The last half metre sweeps up to a fine stem, clear of the water.
    t = min(max((abs(z) - 3.5) / .6, 0), 1)
    return -.112 + .080 * abs(z / HALF_LENGTH) ** 2.6 + .066 * t * t * (3 - 2 * t)


def loft_wires(make):
    zs = [-4.10, -4.0, -3.9, -3.7, -3.2, -2.5, -1.7, -.85, 0, .85, 1.7, 2.5, 3.2, 3.7, 3.9, 4.0, 4.10]
    return cq.Solid.makeLoft([make(z) for z in zs], False)


def hull_wire(z):
    b, k = half_beam(z), keel_y(z)
    side = [(b * .985, SHEER_Y), (b, SHEER_Y * .45), (b * .93, k * .18), (b * .62, k * .74), (0, k)]
    pts = [cq.Vector(x, y, z) for x, y in side] + [cq.Vector(-x, y, z) for x, y in reversed(side[:-1])]
    return cq.Wire.assembleEdges([cq.Edge.makeSpline(pts), cq.Edge.makeLine(pts[-1], pts[0])])


def deck_wire(z):
    b = half_beam(z) * .985
    crown = SHEER_Y + .004 + .026 * b / .14
    a, m, c = cq.Vector(b, SHEER_Y, z), cq.Vector(0, crown, z), cq.Vector(-b, SHEER_Y, z)
    return cq.Wire.assembleEdges([cq.Edge.makeThreePointArc(a, m, c), cq.Edge.makeLine(c, a)])


def slab(y0, y1):
    return cq.Workplane("XY").box(1, y1 - y0, 9).val().translate((0, (y0 + y1) / 2, 0))


def well(hw, z0, z1, y0, y1, r):
    """A cockpit-shaped prism: square at the stern, drawn to a point toward the bow."""
    return (cq.Workplane("XZ", origin=(0, y1, 0)).moveTo(-hw, z1).lineTo(hw, z1).lineTo(hw, z0 + .18).lineTo(.02, z0)
            .lineTo(-.02, z0).lineTo(-hw, z0 + .18).close().extrude(y1 - y0).edges("|Y").fillet(r).val())


def box(w, h, d, c):
    return cq.Workplane("XY").box(w, h, d).val().translate(tuple(float(q) for q in c))


def strut(a, b, r):
    a, b = np.asarray(a, float), np.asarray(b, float)
    length = float(np.linalg.norm(b - a))
    return cq.Solid.makeCylinder(r, length, cq.Vector(*a), cq.Vector(*((b - a) / length)))


def blade(s):
    """The spoon: the hatchet outline, bent toward the drive face (the stern)."""
    wires = []
    for u in (0, .03, .06, .12, .18, .26, .34, .41, .455, .472, .48):
        top = float(np.interp(u, *zip(*BLADE_TOP)))
        low = float(np.interp(u, *zip(*BLADE_BOTTOM)))
        x = s * (OAR_OUTBOARD - BLADE_LENGTH + u)
        t = .0065 - .003 * u / BLADE_LENGTH
        z = .050 * (u / BLADE_LENGTH) ** 2
        # The edges reach further toward the drive face than the middle: a spoon, not a plate.
        mid, cup = (top + low) / 2, .016 * min(1, u / .2)
        rows = [(top, cup), (mid, 0), (low, cup)]
        pts = [cq.Vector(x, y, z + c + t) for y, c in rows] + [cq.Vector(x, y, z + c - t) for y, c in reversed(rows)]
        wires.append(cq.Wire.makePolygon(pts + [pts[0]]))
    return cq.Solid.makeLoft(wires, True)


def oar(side, s):
    a = cq.Assembly(name=f"{side}Oar")
    ax = lambda x: v(s * x, 0, 0)
    add(a, section_loft(ax(-.66), ax(OAR_OUTBOARD - BLADE_LENGTH * .72), [(0, .0175, .0175), (.35, .0185, .0185), (.8, .0150, .0150), (1, .0105, .0105)], (0, 1, 0)), f"{side}Oar_Shaft", LOOM)
    add(a, section_loft(ax(-OAR_INBOARD), ax(-.65), [(0, .0180, .0180), (.5, .0190, .0190), (1, .0185, .0185)], (0, 1, 0)), f"{side}Oar_Grip", GRIP)
    a.add(blade(s), name=f"{side}Oar_Blade", color=col(BLADE))
    a.add(cb.compound([strut(ax(-.10), ax(.16), .0225), strut(ax(-.040), ax(-.026), .036)]), name=f"{side}Oar_Collar", color=col(BLACK))
    # The gate turns with the oar but does not feather with it.
    parts = [box(.045, .010, .058, (0, -.030, 0)), box(.045, .010, .058, (0, .032, 0)), box(.045, .066, .009, (0, .001, .027)), box(.045, .066, .009, (0, .001, -.027))]
    a.add(cb.compound(parts), name=f"{side}Oar_Gate", color=col(BLACK))
    return a


def scull():
    a = cq.Assembly(name="scull")
    hull = loft_wires(hull_wire)
    opening = well(.108, -.86, 1.17, .012, .20, .012)
    flank = hull.intersect(slab(-.045, .2)).cut(opening)
    a.add(flank, name="Hull", color=col(HULL))
    a.add(hull.intersect(slab(-.3, -.045)), name="Hull_Underside", color=col(UNDER))
    band = hull.intersect(slab(.050, .064)).cut(opening)
    a.add(stretched(band, 1.02, 1, 1), name="Sheer_Trim", color=col(TRIM))
    a.add(loft_wires(deck_wire).cut(opening), name="Deck", color=col(DECK))
    a.add(well(.107, -.85, 1.165, .006, .018, .010), name="Cockpit", color=col("#7A4E2D"))
    # The slide deck, its tracks, and the rolling seat.
    a.add(box(.17, .100, .98, (0, .064, .07)), name="SlideDeck", color=col(DECK))
    for side, sx in (("L", -.075), ("R", .075)):
        a.add(box(.016, .012, .90, (sx, .120, .09)), name=f"Track_{side}", color=col(METAL))
    seat = cq.Assembly(name="Seat")
    pan = cq.Workplane("XZ", origin=(0, .196, 0)).rect(.27, .22).extrude(.024).edges("|Y").fillet(.05).edges("<Y or >Y").fillet(.007).val()
    for sx in (-1, 1):
        pan = pan.cut(ellipsoid(.042, .009, .046, (sx * .058, .197, -.012)))
    add(seat, pan, "Seat_Pan", SEAT)
    seat.add(cb.compound([box(.19, .012, .020, (0, .160, z)) for z in (-.07, .07)] + [strut((sx - .006, .139, z), (sx + .006, .139, z), .014) for sx in (-.075, .075) for z in (-.07, .07)]),
             name="Seat_Carriage", color=col(BLACK))
    a.add(seat)
    # The foot plate under the shoes, on two bars.
    d = v(0, .66, .75) / math.hypot(.66, .75)
    n = v(0, .75, -.66) / math.hypot(.66, .75)
    c = v(0, ANKLE[1] - .050, ANKLE[2] - .022) + d * .115 - n * .037
    a.add(box(.235, .010, .270, (0, 0, 0)).rotate((0, 0, 0), (1, 0, 0), -math.degrees(math.atan2(.66, .75))).translate(tuple(c)), name="FootStretcher", color=col(BLACK))
    a.add(cb.compound([strut((sx, .088, .80), (sx, .190, .925), .006) for sx in (-.112, .112)]), name="Stretcher_Bars", color=col(METAL))
    # The splashboard, a V on the bow deck ahead of the cockpit.
    wings = []
    for s in (-1, 1):
        wings.append(section_loft(v(0, .130, -1.02), v(s * .124, .110, -.66), [(0, .004, .030), (1, .004, .016)], (0, 0, 1)))
    a.add(cb.compound(wings), name="Splashboard_Trim", color=col(TRIM))
    a.add(cq.Workplane("XY").sphere(.024).val().translate((0, .060, -4.11)), name="BowBall", color=col("#F2F2F0"))
    a.add(box(.004, .10, .14, (0, -.135, 2.6)), name="Fin", color=col(BLACK))

    gx, gy, gz = GATE
    for side, s in SIDES:
        rig = cq.Assembly(name=f"{side}Rigger")
        wing = [v(s * gx, gy - .062, gz), v(s * .74, gy - .070, gz - .13), v(s * .58, gy - .086, gz - .42), v(s * .34, gy - .112, -.32), v(s * .14, gy - .124, -.435), v(0, gy - .126, -.45)]
        add(rig, path_loft(wing, [(.014, .010), (.018, .011), (.022, .011), (.024, .011), (.026, .012), (.026, .012)], (0, 0, 1)), f"{side}Rig_Stay1", METAL)
        feet = [strut(v(s * .100, .205, -.43), v(s * .124, .088, -.47), .009), strut(v(s * .16, .212, -.41), v(s * .128, .088, -.33), .009)]
        rig.add(cb.compound(feet), name=f"{side}Rig_Stay2", color=col(METAL))
        rig.add(strut(v(s * gx, gy - .064, gz), v(s * .128, .090, .74), .007), name=f"{side}Rig_Stay3", color=col(METAL))
        rig.add(cb.compound([strut(v(s * gx, gy - .075, gz), v(s * gx, gy - .034, gz), .013), strut(v(s * (gx + .030), gy - .045, gz), v(s * (gx + .030), gy + .055, gz), .006)]), name=f"{side}Gate", color=col(METAL))
        a.add(rig)
        o = oar(side, s)
        o.loc = cq.Location(cq.Vector(s * gx, gy, gz), cq.Vector(0, 0, 1), -s * OAR_DROOP_DEG)
        a.add(o)
    return a


def export(style, out):
    boat = scull()
    boat.add(figure(style))
    root = cq.Assembly(name="scull_root")
    root.add(boat, loc=cq.Location(cq.Vector(0, 0, 0), cq.Vector(1, 0, 0), 90) * cq.Location(cq.Vector(0, 0, 0), cq.Vector(0, 1, 0), 180))
    glb = out / f"scull-puppet-{style}.glb"
    root.export(str(glb), tolerance=.02, angularTolerance=.35)
    print(f"{glb}: {glb.stat().st_size / 1024:.0f} KB")


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[1])
    parser.add_argument("out")
    parser.add_argument("--style", choices=(*STYLES, "all"), default="all")
    parser.add_argument("--head", choices=LAY_HEADS, help="the wooden figure's head, in place of its own")
    parser.add_argument("--joints", action="store_true", help="print the rest joints puppetRig.ts mirrors, and stop")
    args = parser.parse_args()
    if args.joints:
        for side, q in skeleton().items():
            print(side, {k: [round(float(x), 5) for x in p] for k, p in q.items() if k != "s"})
        return
    if args.head:
        STYLES["wood"]["lay_head"] = args.head
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    for style in STYLES if args.style == "all" else (args.style,):
        export(style, out)


if __name__ == "__main__":
    main()
