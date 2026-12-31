/**
 * `regional-roofs` (docs/graphics-roadmap.md) — the two commonest OSM-kit
 * homes (`d-osm-house-small`, `d-osm-residential-small`) under their
 * region's roof forms.
 *
 * The kit had one shape per size, so every small home in the world stood
 * under the same 45-degree gable. The generator now builds four more roofs
 * on the same walls (`HOME_ROOF_VARIANTS`, scripts/scenery_kit/tier_d_osm.py):
 * a hip, a low hip with wide eaves, a steep gable with dormers, a
 * gambrel, and a hip with a front veranda. Each climate weights them, and a building picks by its id hash;
 * an OSM `roof:shape` wins where it names one of them. Pure.
 */
import { hashBuildingId } from './buildingPalette';
import { terraceId } from './osmTerraces';
import { isAlpine, isItaly, type BuildingRegion } from './regionalBuildings';
import type { TreeClimate } from './treeClimate';

export const ROOF_FORMS = ['gable', 'hip', 'low', 'steep', 'gambrel', 'veranda'] as const;
export type RoofForm = (typeof ROOF_FORMS)[number];

const HOME_VARIANTS: Readonly<Partial<Record<RoofForm, string>>> = { hip: 'hip', low: 'low', steep: 'steep', gambrel: 'gambrel', veranda: 'veranda' };
/**
 * Each kit model with roof variants: the suffix of its variant for each
 * form the region picks; a form it has no variant for is the base model.
 * The three-storey block has its own: a flat roof terrace where homes are
 * low, a mansard where they are steep or barn-roofed, a gable; its base is
 * a hip.
 */
const VARIANTS: Readonly<Record<string, Readonly<Partial<Record<RoofForm, string>>>>> = {
  'd-osm-house-small': HOME_VARIANTS,
  'd-osm-residential-small': HOME_VARIANTS,
  'd-osm-residential-medium': { gable: 'gable', low: 'flat', steep: 'mansard', gambrel: 'mansard' },
  // The seven-storey block: a hip with dormers, or a mansard with lucarnes;
  // its base is the flat roof behind a parapet (`largeBlockForm` decides).
  'd-osm-residential-large': { gable: 'hip', hip: 'hip', veranda: 'hip', steep: 'mansard', gambrel: 'mansard' },
};

/** The kit's seven-storey residential block. */
export const LARGE_BLOCK = 'd-osm-residential-large';

/**
 * Where the seven-storey block takes a pitched roof: the perimeter blocks of
 * north and central European cities (Hamburg, Prague, Vienna) stand under
 * hips and mansards, but a share of them are post-war slabs, and North
 * America's, the south's and Asia's large blocks are flat. A tower over
 * `maxHeightM` keeps its flat roof everywhere.
 */
export const LARGE_BLOCK_PITCHED = {
  climates: new Set<TreeClimate>(['oceanic', 'continental', 'boreal']),
  share: 0.6,
  maxHeightM: 32,
} as const;

/**
 * `pitched-blocks` — the share in central Europe under that flag: Prague's
 * embankment, its seven-storey Gründerzeit blocks untagged in OSM and 18-21 m
 * high, stood flat one in two as the course passed (78 flat to 92 pitched
 * within 250 m), where the city's historic blocks are nearly all pitched.
 */
export const PITCHED_BLOCKS_SHARE: Readonly<Partial<Record<TreeClimate, number>>> = { continental: 0.85 };
/**
 * `pitched-blocks` — the share of a row's blocks that take the hip there:
 * every row of them stood under the mansard, so the blocks pitched by the
 * flag piled into one family (effective model count 94.8 -> 87.6).
 */
export const PITCHED_BLOCKS_ROW_HIP = 0.4;

/** OSM `roof:shape` values that name a pitched roof. */
const PITCHED_SHAPES = new Set(['gabled', 'hipped', 'half_hipped', 'pyramidal', 'gambrel', 'mansard']);

/**
 * The roof form the seven-storey block wears, or null for its flat roof.
 * `form` is the region's pick (`roofFormFor`); a tag wins either way; a row
 * of the block (`inRow`) takes the mansard, whose slopes read as one roof,
 * where hips side by side would make a sawtooth.
 */
export const largeBlockForm = (
  climate: TreeClimate,
  form: RoofForm,
  id: number,
  roofShape: string | undefined,
  heightM: number,
  inRow: boolean,
  share: number = LARGE_BLOCK_PITCHED.share,
  /** `pitched-blocks` — the share of a row's blocks under a hip, not the mansard. */
  rowHip = 0,
): RoofForm | null => {
  const shape = roofShape?.toLowerCase();
  if (shape === 'flat') return null;
  const tagged = shape !== undefined && PITCHED_SHAPES.has(shape);
  if (!tagged) {
    if (!LARGE_BLOCK_PITCHED.climates.has(climate) || heightM > LARGE_BLOCK_PITCHED.maxHeightM) return null;
    if ((hashBuildingId(id ^ 0x2c1b3a95) % 1000) / 1000 >= share) return null;
  }
  if (inRow) return (hashBuildingId(id ^ 0x1d8e4e27) % 1000) / 1000 < rowHip ? 'hip' : 'steep';
  return VARIANTS[LARGE_BLOCK]?.[form] ? form : 'hip';
};

/** The kit models that have roof variants. */
export const ROOF_VARIANT_BASES: ReadonlySet<string> = new Set(Object.keys(VARIANTS));
/** The homes whose terrace rows have them too. */
const ROW_VARIANT_BASES: ReadonlySet<string> = new Set(['d-osm-house-small', 'd-osm-residential-small']);

export type RoofWeights = Readonly<Partial<Record<RoofForm, number>>>;
type Weights = RoofWeights;

/** Each climate's roof forms, by weight. */
export const REGIONAL_ROOF_WEIGHTS: Readonly<Record<TreeClimate, Weights>> = {
  oceanic: { gable: 5, hip: 2, steep: 1, gambrel: 1 },
  // Gables and hips first: with the steep form (the blocks' mansard) on top,
  // Prague's three-storey homes were mansards nearly one in two.
  continental: { gable: 4, hip: 3, steep: 3 },
  boreal: { gable: 4, steep: 3, gambrel: 1 },
  mediterranean: { low: 6, hip: 2 },
  'na-east': { gable: 4, gambrel: 2, hip: 2, steep: 1 },
  'na-south': { hip: 4, gable: 3, veranda: 3, low: 1 },
  'na-west': { low: 4, hip: 3, gable: 1 },
  'na-pacific': { gable: 4, hip: 2, steep: 1 },
  tropical: { low: 4, hip: 3, veranda: 3 },
  australia: { hip: 5, veranda: 4, gable: 1, low: 1 },
  'east-asia': { hip: 4, low: 3 },
  'southern-africa': { hip: 3, low: 2, veranda: 2, gable: 1 },
  arid: { low: 5, hip: 1 },
  'south-america': { low: 4, hip: 3 },
  other: { gable: 3, hip: 2, steep: 1, low: 1, gambrel: 1 },
};

/**
 * `regional-architecture` — the climates whose weights the audit corrected:
 * England's homes stand under gables and hips, hardly a barn roof; New
 * England builds fewer gambrels than Long Island; the Pacific Northwest's
 * Craftsman and ranch homes spread their eaves low; Buenos Aires and
 * Montevideo build flat and low, rarely a hip.
 */
const ROOF_WEIGHTS_REGIONAL: Readonly<Partial<Record<TreeClimate, Weights>>> = {
  oceanic: { gable: 5, hip: 3, steep: 1 },
  'na-east': { gable: 4, gambrel: 1, hip: 2, steep: 1 },
  'na-pacific': { gable: 4, low: 2, hip: 2, steep: 1 },
  'south-america': { low: 4, hip: 1 },
};
/** New Zealand's villas and bungalows: hips and gables, verandas, a few low roofs. */
const NEW_ZEALAND_ROOFS: Weights = { hip: 4, gable: 3, veranda: 2, low: 1 };
/** The Alps: the chalet's and the Bauernhaus's low, wide roofs before the gable. */
const ALPINE_ROOFS: Weights = { low: 4, gable: 3, hip: 2 };
/** Italy: low pitched coppi roofs and hips, from the Po to the south. */
const ITALY_ROOFS: Weights = { low: 5, hip: 3 };

/** `regional-architecture` — the roof weights of a region: its sub-area's or place's where it has them, else its climate's. */
export const regionalRoofWeights = (region: BuildingRegion): Weights => {
  if (region.subArea === 'new-zealand') return NEW_ZEALAND_ROOFS;
  if (region.climate === 'continental' && isAlpine(region.midpoint)) return ALPINE_ROOFS;
  if (region.climate === 'mediterranean' && (region.subArea === 'north-italy' || isItaly(region.midpoint))) return ITALY_ROOFS;
  return ROOF_WEIGHTS_REGIONAL[region.climate] ?? REGIONAL_ROOF_WEIGHTS[region.climate];
};

/** OSM `roof:shape` values that name one of the forms. */
const ROOF_SHAPE_FORM: Readonly<Record<string, RoofForm>> = {
  gabled: 'gable',
  hipped: 'hip',
  half_hipped: 'hip',
  pyramidal: 'hip',
  gambrel: 'gambrel',
  mansard: 'gambrel',
};

/**
 * The roof form a home wears: its `roof:shape` tag's, else its region's pick
 * by id, from `weights` (`regional-architecture`: `regionalRoofWeights`), the climate's by default.
 */
export const roofFormFor = (climate: TreeClimate, id: number, roofShape?: string, maxForms = Infinity, weights: Weights = REGIONAL_ROOF_WEIGHTS[climate]): RoofForm => {
  // A tier's cap: only the climate's `maxForms` most-weighted forms (each
  // form is more models to draw), in their weights; a tagged roof outside
  // them takes the hashed pick. Uncapped, a tagged roof is always kept.
  const kept = new Set(
    ROOF_FORMS.map((f) => [f, weights[f] ?? 0] as const)
      .filter(([, w]) => w > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, Math.max(1, maxForms))
      .map(([f]) => f),
  );
  const tagged = roofShape ? ROOF_SHAPE_FORM[roofShape.toLowerCase()] : undefined;
  if (tagged && (maxForms === Infinity || kept.has(tagged))) return tagged;
  const entries = ROOF_FORMS.map((f) => [f, weights[f] ?? 0] as const).filter(([f, w]) => w > 0 && kept.has(f));
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let x = ((hashBuildingId(id ^ 0x68e31da4) % 10007) / 10007) * total;
  for (const [f, w] of entries) {
    x -= w;
    if (x < 0) return f;
  }
  return entries[entries.length - 1]![0];
};

/** The kit model a home of `assetId` draws with under `form`. */
export const roofVariantId = (assetId: string, form: RoofForm): string => {
  const suffix = VARIANTS[assetId]?.[form];
  return suffix ? `${assetId}-${suffix}` : assetId;
};

/**
 * The kit model for `count` of a home in a row, `rows` rows deep, under
 * `form`: a row of one of the homes with variants takes one roof down its
 * length (`terrace` in scripts/scenery_kit/tier_d_osm.py, `-x2-d2-hip`).
 */
export const roofedTerraceId = (kit: string, count: number, rows: number, form: RoofForm): string => {
  if (count * rows === 1) return roofVariantId(kit, form);
  const row = terraceId(kit, count, rows);
  // A row has no veranda (one porch down a terrace is not a row of homes): it takes the hip.
  const rowForm = form === 'veranda' ? 'hip' : form;
  return ROW_VARIANT_BASES.has(kit) && rowForm !== 'gable' ? `${row}-${rowForm}` : row;
};
