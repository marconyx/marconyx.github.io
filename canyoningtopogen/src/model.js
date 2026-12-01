/**
 * Datenmodell des Canyoning-Topos.
 *
 * Das In-Memory-Modell ist identisch zum Canyon-Explore-JSON, damit Import/Export
 * verlustfrei bleiben. Importer und AI-Erkennung übergeben Rohdaten zuerst
 * `normalizeTopo`; UI, Layout und Renderer arbeiten danach mit diesem
 * einheitlichen Modell statt mit formatabhängigen Varianten.
 *
 * Unbekannte Felder werden auf jeder Ebene in `_extra` konserviert und von
 * Serialisierern wieder ausgegeben. Unbekannte Typen bleiben ebenfalls
 * erhalten, damit spätere Versionen Daten nicht beim blossen Öffnen zerstören.
 * WEIR ist die Ausnahme: Dieser entfernte Typ wird beim Topo-Import explizit
 * abgewiesen, weil ihn still als einen anderen Typ zu deuten Daten verfälschen
 * würde.
 *
 * Datenfluss: Die drei Importformate liefern zunächst Rohobjekte; die
 * Normalisierung erzeugt daraus ein Topo mit `segments[]`, deren Einträge
 * wiederum `elements[]` besitzen. Segment- und Elementpositionen sind Meter,
 * Winkel sind Grad. `validateTopo` prüft anschliessend fachliche Regeln, ohne
 * selbst Werte zu reparieren. Ein normalisiertes Objekt ist daher nicht
 * automatisch ein fachlich gültiges Topo.
 *
 * `_extra` ist ein interner Sammelbehälter für unbekannte Eingabefelder;
 * JSON und XML schreiben ihn auf ihrer jeweiligen Ebene wieder aus. Vor einem
 * erneuten Normalisieren eines bereits normalisierten Objekts sollte es über
 * den JSON-Serialisierer in die externe Form zurückgeführt werden.
 */

/** Unterstützte Segmenttypen, die das Modell normalisiert und die UI anbietet. */
export const SEGMENT_TYPES = [
  'WALK',
  'POOL',
  'RAPPEL',
  'RAPPEL_DRY',
  'RAPPEL_WET',
  'JUMP',
  'SLIDE',
  'CLIMB',
];

/**
 * Kanonische Eingabe- und Exportkürzel. Historische Aliase gehören nicht in
 * diese Rückwärtsabbildung, damit Exporte stets genau ein stabiles Kürzel haben.
 */
export const SEGMENT_SHORTCUTS = {
  W: 'WALK',
  P: 'POOL',
  R: 'RAPPEL',
  RD: 'RAPPEL_DRY',
  RW: 'RAPPEL_WET',
  J: 'JUMP',
  S: 'SLIDE',
  C: 'CLIMB',
};

/**
 * Parst ein einzelnes Segmentkürzel mit positiver Länge.
 *
 * Die Funktion validiert vor der Normalisierung: Ein ungültiger oder fehlender
 * Wert darf nicht durch einen Segment-Standardwert ersetzt werden. `WA` bleibt
 * als historischer WALK-Alias lesbar; `W` ist das kanonische Kürzel.
 *
 * @param {unknown} value Eingabetext, z. B. `W20` oder `RD12,5`.
 * @returns {{type: string, length_in_meters: number} | {error: string}}
 */
export function parseSegmentShortcut(value) {
  const match = /^([a-z]+)\s*(.*)$/i.exec(String(value).trim());
  if (!match) return { error: 'shortcut.format' };
  const code = match[1].toUpperCase();
  if (code === 'WE') return { error: 'shortcut.removed_weir' };
  const type = code === 'WA'
    ? 'WALK'
    : Object.hasOwn(SEGMENT_SHORTCUTS, code) ? SEGMENT_SHORTCUTS[code] : null;
  if (!type) return { error: 'shortcut.unknown' };
  const number = match[2];
  if (!/^\d+(?:[.,]\d+)?$/.test(number)) return { error: 'shortcut.length' };
  const length = Number(number.replace(',', '.'));
  if (!Number.isFinite(length) || length <= 0) return { error: 'shortcut.length' };
  return { type, length_in_meters: length };
}

/**
 * Zerlegt und prüft einen interaktiven Stapel, ohne Modellzustand zu ändern.
 * Nur ein Komma vor einem Buchstaben beginnt einen neuen Eintrag; `R12,5`
 * bleibt daher eine Dezimalzahl, `R12,5,P3` wird zu zwei Segmenten. Der erste
 * Fehler beendet die Prüfung und enthält den betroffenen Eingabetext.
 *
 * @param {unknown} value Eingabetext; wird in eine Zeichenkette umgewandelt
 * @returns {{segments: Array<{type: string, length_in_meters: number}>} |
 *   {error: string, entry: string}} entweder alle Einträge oder ein Fehler
 */
export function parseSegmentShortcutList(value) {
  const entries = String(value).split(/,(?=\s*[a-z])/i);
  const segments = [];
  for (const entry of entries) {
    const parsed = parseSegmentShortcut(entry);
    if (parsed.error) return { error: parsed.error, entry: entry.trim() };
    segments.push(parsed);
  }
  return { segments };
}

/** Kurzlabel im Topo, z. B. R_d10 / J6 / S6. */
export const SEGMENT_LABELS = {
  RAPPEL: { base: 'R', sub: '' },
  RAPPEL_DRY: { base: 'R', sub: 'd' },
  RAPPEL_WET: { base: 'R', sub: 'w' },
  JUMP: { base: 'J', sub: '' },
  SLIDE: { base: 'S', sub: '' },
  CLIMB: { base: 'C', sub: '' },
};

/** Unterstützte Symboltypen; ein Teil der Typen ist ein Streckenobjekt. */
export const ELEMENT_TYPES = [
  'BOLT',
  'BOLT_LEFT',
  'BOLT_RIGHT',
  'STONE',
  'TRAPPED_STONE',
  'SHARP_EDGE',
  'LADDER',
  'TRUNK',
  'BUSH',
  'LEAF_TREE',
  'CONIFER_TREE',
  'CAVE',
  'ROCK_ARCH',
  'BACKWATER',
  'STONE_BRIDGE',
  'WOODEN_BRIDGE',
  'STONE_HOUSE',
  'WOODEN_BARN',
  'VILLAGE',
  'CHURCH',
  'WOODEN_BENCH',
  'RADIO_MAST',
  'LIFT_MAST',
  'HELICOPTER',
  'SQUARE_CONCRETE_BASE',
  'STEEL_BEAM',
  'INLET_LEFT',
  'INLET_RIGHT',
  'ESCAPE_EXIT_LEFT',
  'ESCAPE_EXIT_RIGHT',
  'ROPE_RAILING_LEFT',
  'ROPE_RAILING_RIGHT',
  'RAPPEL_GUIDE',
  'ELEMENT_NUMBER',
  'CUSTOM_TEXT',
  'WARNING_AND_TEXT',
  'DEATH_HAZARD',
  'TREE_JAM',
  'BOULDER_JAM',
  'ROCKFALL',
  'UNDERCUT',
  'DANGEROUS_CURRENT',
  'SIPHON',
  'WATER_DIVERSION',
  'PATH',
  'ROAD',
  'BYPASS',
  'ENTRY_POINT',
  'EXIT_POINT',
];

/** Elemente mit Start- UND Endpunkt (Strecken statt Punkte). */
export const RANGE_ELEMENT_TYPES = new Set([
  'ROPE_RAILING_LEFT',
  'ROPE_RAILING_RIGHT',
  'RAPPEL_GUIDE',
  'PATH',
  'ROAD',
]);

/**
 * Elemente, die den Zustand "abgestorben" kennen. Bei allen anderen wäre das
 * Feld bedeutungslos und landete nur als toter Ballast in der Datei.
 */
export const DEAD_CAPABLE_ELEMENT_TYPES = new Set(['LEAF_TREE', 'CONIFER_TREE']);

/** Segmenttypen, die Wasser am Grund zeigen. */
export const WATER_SEGMENT_TYPES = new Set(['POOL']);
export const DEPTH_SEGMENT_TYPES = new Set(['POOL']);

/**
 * Segmenttypen mit Gehzeit. Nur bei der Gehstrecke ist die Angabe sinnvoll –
 * abgeseilt, gesprungen oder geschwommen wird nicht gegangen.
 * Das Datenfeld bleibt bei allen Typen erhalten, es wird nur nicht angeboten.
 */
export const WALK_TIME_SEGMENT_TYPES = new Set(['WALK']);

/**
 * Elementtypen mit Gehzeit: Fluchtwege. Dort ist die Angabe die wichtigste
 * Information überhaupt – wie lange dauert der Ausstieg.
 */
export const WALK_TIME_ELEMENT_TYPES = new Set([
  'ESCAPE_EXIT_LEFT',
  'ESCAPE_EXIT_RIGHT',
]);

/**
 * Segmenttypen mit Wanddistanz. Nur beim Abseilen hängt das Seil frei vor der
 * Wand; bei allen anderen Typen wäre das Feld bedeutungslos.
 */
export const WALL_DISTANCE_SEGMENT_TYPES = new Set([
  'RAPPEL',
  'RAPPEL_DRY',
  'RAPPEL_WET',
]);

const ROOT_KNOWN_KEYS = new Set([
  'canyon_name',
  'author',
  'duration',
  'recommended_rope_length',
  'date',
  'maximum_walk_length',
  'distance_of_single_line',
  'legend_offset_top',
  'legend_offset_left',
  'length_shortening_threshold_meters',
  'segments',
]);

const SEGMENT_KNOWN_KEYS = new Set([
  'type',
  'length_in_meters',
  'angle_in_degrees',
  'duration_to_walk_in_min',
  'wall_distance_in_meters',
  'depth_in_meters',
  'do_not_cut_row_after_this_segment',
  'force_cut_row_after_this_segment',
  'elements',
]);

const ELEMENT_KNOWN_KEYS = new Set([
  'type',
  'horizontal_start_rel_to_segment_start',
  'vertical_start_rel_to_segment_start',
  'horizontal_end_rel_to_segment_start',
  'vertical_end_rel_to_segment_start',
  'size',
  'text',
  'dead',
  'duration_to_walk_in_min',
]);

function collectExtra(obj, knownKeys) {
  // Auch "__proto__" ist ein Dateifeld, kein Setter auf dem Sammelobjekt.
  const entries = Object.entries(obj || {}).filter(([key]) => !knownKeys.has(key));
  return entries.length ? Object.fromEntries(entries) : undefined;
}

function num(value, fallback) {
  const parsed = typeof value === 'string' ? Number(value) : value;
  return Number.isFinite(parsed) ? parsed : fallback;
}

function nullableNum(value) {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/** Wie nullableNum, aber negative Werte gelten als "nicht gesetzt". */
function nonNegativeOrNull(value) {
  const parsed = nullableNum(value);
  return parsed === null || parsed < 0 ? null : parsed;
}

function bool(value, fallback = false) {
  if (typeof value === 'boolean') return value;
  if (value === 'true') return true;
  if (value === 'false') return false;
  return fallback;
}

/** Liefert das heutige Datum im date-only ISO-Format `YYYY-MM-DD`. */
export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

/** Erzeugt ein Element mit denselben Defaults und Regeln wie ein Import. */
export function createElement(type, overrides = {}) {
  return normalizeElement({ type, ...overrides });
}

/**
 * Ergänzt Element-Rohdaten um Modell-Defaults und begrenzt typabhängige Felder.
 * `_extra` erhält dabei Eigenschaften, die diese Version noch nicht kennt.
 */
export function normalizeElement(raw) {
  const type = String(raw?.type ?? 'STONE');
  const element = {
    type,
    horizontal_start_rel_to_segment_start: num(
      raw?.horizontal_start_rel_to_segment_start,
      0,
    ),
    vertical_start_rel_to_segment_start: num(
      raw?.vertical_start_rel_to_segment_start,
      0,
    ),
    horizontal_end_rel_to_segment_start: nullableNum(
      raw?.horizontal_end_rel_to_segment_start,
    ),
    vertical_end_rel_to_segment_start: nullableNum(
      raw?.vertical_end_rel_to_segment_start,
    ),
    size: num(raw?.size, 1),
    text: raw?.text == null ? '' : String(raw.text),
    // Abgestorbener Baum – eine Erweiterung gegenüber dem Canyon-Explore-Format.
    // Nur bei Bäumen zulässig und nur geschrieben, wenn gesetzt (siehe io-json.js).
    dead: DEAD_CAPABLE_ELEMENT_TYPES.has(type) && bool(raw?.dead),
    // Gehzeit des Fluchtwegs. Ebenfalls eine Erweiterung: nur bei den beiden
    // ESCAPE_EXIT_*-Symbolen zulässig, nie negativ und nur geschrieben, wenn
    // gesetzt – sonst wären bestehende Dateien nicht mehr byte-identisch.
    duration_to_walk_in_min: WALK_TIME_ELEMENT_TYPES.has(type)
      ? nonNegativeOrNull(raw?.duration_to_walk_in_min)
      : null,
  };
  const extra = collectExtra(raw, ELEMENT_KNOWN_KEYS);
  if (extra) element._extra = extra;
  return element;
}

/** Erzeugt ein Segment, ohne einen zweiten Pfad für UI-Defaults einzuführen. */
export function createSegment(type = 'WALK', overrides = {}) {
  return normalizeSegment({ type, ...overrides });
}

export class InvalidPoolGravelError extends TypeError {
  constructor() {
    super('POOL: gravel_filled must be true or false.');
  }
}

/**
 * Vereinheitlicht Segment-Rohdaten. Die Gehzeit bleibt auch bei anderen
 * Segmenttypen für einen späteren Typwechsel erhalten. Wandabstand und Tiefe
 * werden nur bei dafür vorgesehenen Typen übernommen; unbekannte Felder
 * bleiben über `_extra` verfügbar.
 *
 * @param {object} raw Rohdaten eines Segments
 * @returns {object} neues Segment mit normalisierten Elementen
 */
export function normalizeSegment(raw) {
  const type = String(raw?.type ?? 'WALK');
  if (type === 'POOL' && raw?.gravel_filled !== undefined &&
      ![true, false, 'true', 'false'].includes(raw.gravel_filled)) {
    throw new InvalidPoolGravelError();
  }
  const segment = {
    type,
    length_in_meters: num(raw?.length_in_meters, defaultLengthFor(type)),
    angle_in_degrees: num(raw?.angle_in_degrees, defaultAngleFor(type)),
    duration_to_walk_in_min: nullableNum(raw?.duration_to_walk_in_min),
    // Abstand der Wand zum frei hängenden Seil. Nur beim Abseilen sinnvoll und
    // nie negativ; 0 heisst "Seil liegt an der Wand" (siehe io-json.js).
    wall_distance_in_meters: WALL_DISTANCE_SEGMENT_TYPES.has(type)
      ? Math.max(0, num(raw?.wall_distance_in_meters, 0))
      : 0,
    depth_in_meters:
      DEPTH_SEGMENT_TYPES.has(type) &&
      (typeof raw?.depth_in_meters === 'number' ||
        (typeof raw?.depth_in_meters === 'string' &&
          raw.depth_in_meters.trim() !== ''))
        ? nonNegativeOrNull(raw.depth_in_meters)
        : null,
    ...(type === 'POOL' ? { gravel_filled: bool(raw?.gravel_filled) } : {}),
    do_not_cut_row_after_this_segment: bool(
      raw?.do_not_cut_row_after_this_segment,
    ),
    force_cut_row_after_this_segment: bool(
      raw?.force_cut_row_after_this_segment,
    ),
    elements: Array.isArray(raw?.elements)
      ? raw.elements.map(normalizeElement)
      : [],
  };
  const extra = collectExtra(raw, SEGMENT_KNOWN_KEYS);
  if (type === 'POOL' && extra) delete extra.gravel_filled;
  if (extra && Object.keys(extra).length) segment._extra = extra;
  return segment;
}

/** Standardneigung in Grad für einen neu angelegten Segmenttyp. */
export function defaultAngleFor(type) {
  if (type === 'RAPPEL' || type === 'RAPPEL_DRY' || type === 'RAPPEL_WET') {
    return 90;
  }
  if (type === 'JUMP') return 90;
  if (type === 'SLIDE') return 45;
  if (type === 'CLIMB') return 70;
  return 0;
}

/** Standardlänge in Metern für einen neu angelegten Segmenttyp. */
export function defaultLengthFor(type) {
  if (type === 'WALK') return 20;
  if (type === 'POOL') return 8;
  return 10;
}

export class RemovedSegmentError extends Error {
  constructor(index) {
    super(`Segment ${index}: WEIR is no longer supported; the file was not imported.`);
    this.index = index;
  }
}

/**
 * Normalisiert ein vollständiges Topo aus JSON-/XML-/AI-Rohdaten.
 *
 * Die Funktion ist der gemeinsame Eintrittspunkt für geladene Daten. Sie
 * bewahrt unbekannte Felder und Typen, setzt fehlende Werte auf Editor-Defaults
 * und wirft `RemovedSegmentError`, bevor WEIR stillschweigend verändert werden
 * könnte.
 *
 * @param {object} raw untrusted Rohdaten; fehlende Felder erhalten Defaults
 * @returns {object} neues Topo mit normalisierten Segmenten
 * @throws {RemovedSegmentError} bei einem WEIR-Segment (Index ist einsbasiert)
 */
export function normalizeTopo(raw) {
  const removedIndex = Array.isArray(raw?.segments)
    ? raw.segments.findIndex((segment) => String(segment?.type ?? '').trim().toUpperCase() === 'WEIR')
    : -1;
  if (removedIndex !== -1) throw new RemovedSegmentError(removedIndex + 1);
  const topo = {
    canyon_name: String(raw?.canyon_name ?? 'My Canyon'),
    author: raw?.author == null ? '' : String(raw.author),
    duration: raw?.duration == null ? '' : String(raw.duration),
    recommended_rope_length: raw?.recommended_rope_length == null ? '' : String(raw.recommended_rope_length),
    date: String(raw?.date ?? todayIso()),
    maximum_walk_length: num(raw?.maximum_walk_length, 30),
    distance_of_single_line: num(raw?.distance_of_single_line, 60),
    legend_offset_top: num(raw?.legend_offset_top, 0),
    // Nur bei frei verschobener Legende vorhanden; sonst automatische Spalte.
    ...(Number.isFinite(nullableNum(raw?.legend_offset_left))
      ? { legend_offset_left: nullableNum(raw.legend_offset_left) }
      : {}),
    length_shortening_threshold_meters: nonNegativeOrNull(
      raw?.length_shortening_threshold_meters,
    ),
    segments: Array.isArray(raw?.segments)
      ? raw.segments.map(normalizeSegment)
      : [],
  };
  const extra = collectExtra(raw, ROOT_KNOWN_KEYS);
  if (extra) topo._extra = extra;
  return topo;
}

/** Erstellt das Startbeispiel, das beim ersten Öffnen des Editors erscheint. */
export function createEmptyTopo() {
  return normalizeTopo({
    canyon_name: 'My Canyon',
    author: '',
    duration: '',
    date: todayIso(),
    maximum_walk_length: 30,
    distance_of_single_line: 60,
    legend_offset_top: 0,
    segments: [
      createSegment('WALK', { length_in_meters: 15 }),
      createSegment('RAPPEL_DRY', { length_in_meters: 12 }),
      createSegment('POOL', { length_in_meters: 8 }),
    ],
  });
}

/** Tiefe Kopie eines bereits normalisierten Topos für UI-Zustandsvergleiche. */
export function cloneTopo(topo) {
  return JSON.parse(JSON.stringify(topo));
}

/**
 * Prüft Modellregeln, ohne das Topo zu verändern.
 *
 * Unbekannte Typen sind Warnungen statt Fehler, weil das Modell ihre Daten
 * erhalten kann; ungültige Längen und fehlende Pflichtwerte sind Fehler.
 * Ergebnisobjekte enthalten stabile `key`/`params` für lokalisierte Meldungen.
 *
 * @param {object} topo zu prüfendes Modell
 * @returns {Array<{level: string, message: string, key: string, params?: object}>}
 *   Fehler und Warnungen in Anzeigereihenfolge
 */
export function validateTopo(topo) {
  const issues = [];
  if (!topo || typeof topo !== 'object') {
    return [{ level: 'error', message: 'Kein gültiges Topo-Objekt.', key: 'validation.not_object' }];
  }
  if (!Array.isArray(topo.segments) || topo.segments.length === 0) {
    issues.push({ level: 'warning', message: 'Topo enthält keine Segmente.', key: 'validation.no_segments' });
  }
  if (topo.distance_of_single_line <= 0) {
    issues.push({
      level: 'error',
      message: 'distance_of_single_line muss größer als 0 sein.',
      key: 'validation.distance_invalid',
    });
  }
  if (topo.maximum_walk_length <= 0) {
    issues.push({
      level: 'error',
      message: 'maximum_walk_length muss größer als 0 sein.',
      key: 'validation.max_walk_invalid',
    });
  }
  (topo.segments || []).forEach((segment, index) => {
    if (!SEGMENT_TYPES.includes(segment.type)) {
      issues.push({
        level: 'warning',
        message: `Segment ${index + 1}: unbekannter Typ "${segment.type}" (wird unverändert erhalten).`,
        key: 'validation.unknown_segment_type',
        params: { index: index + 1, type: segment.type },
      });
    }
    if (!(segment.length_in_meters > 0)) {
      issues.push({
        level: 'error',
        message: `Segment ${index + 1}: Länge muss größer als 0 sein.`,
        key: 'validation.segment_length_invalid',
        params: { index: index + 1 },
      });
    }
    (segment.elements || []).forEach((element, elementIndex) => {
      if (!ELEMENT_TYPES.includes(element.type)) {
        issues.push({
          level: 'warning',
          message: `Segment ${index + 1}, Element ${elementIndex + 1}: unbekannter Typ "${element.type}".`,
          key: 'validation.unknown_element_type',
          params: { index: index + 1, elementIndex: elementIndex + 1, type: element.type },
        });
      }
      if (
        RANGE_ELEMENT_TYPES.has(element.type) &&
        element.horizontal_end_rel_to_segment_start == null
      ) {
        issues.push({
          level: 'warning',
          message: `Segment ${index + 1}, Element ${elementIndex + 1}: Streckenelement ohne Endpunkt.`,
          key: 'validation.range_element_no_end',
          params: { index: index + 1, elementIndex: elementIndex + 1 },
        });
      }
    });
  });
  return issues;
}

/**
 * Nummeriert alle `ELEMENT_NUMBER`-Marker rückwärts zur Zeichenreihenfolge:
 * Das letzte Element erhält 1 und der erste Marker die höchste Zahl.
 */
export function renumberElements(topo) {
  const markers = [];
  topo.segments.forEach((segment) => {
    segment.elements.forEach((element) => {
      if (element.type === 'ELEMENT_NUMBER') markers.push(element);
    });
  });
  markers.forEach((element, index) => {
    element.text = String(markers.length - index);
  });
  return topo;
}
