/**
 * Skeletal formulas for the site's background drawing: common medicines, drawn the way a
 * chemist would (carbons are corners, only N and O are labelled). Coordinates are in bond
 * lengths, with 120° angles, centred on (0, 0). Pure data and maths, no DOM.
 *
 * Paracetamol uses the same layout as css/molecule.svg (the still drawing shown without
 * JavaScript), so the animated version starts from the familiar picture.
 */

const H = Math.sqrt(3) / 2;
const RING = [[0, -1], [H, -0.5], [H, 0.5], [0, 1], [-H, 0.5], [-H, -0.5]];
const BENZENE_ATOMS = RING.map(([x, y]) => ({ el: 'C', x, y }));
// Alternating single and double bonds (one Kekulé form), as in css/molecule.svg.
const BENZENE_BONDS = [[0, 1, 2], [1, 2, 1], [2, 3, 2], [3, 4, 1], [4, 5, 2], [5, 0, 1]];

function molecule(name, atoms, bonds, rings = []) {
  const xs = atoms.map((a) => a.x);
  const ys = atoms.map((a) => a.y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  return Object.freeze({
    name,
    atoms: Object.freeze(atoms.map((a) => Object.freeze({ ...a, x: a.x - cx, y: a.y - cy }))),
    bonds: Object.freeze(bonds.map((b) => Object.freeze(b))),
    rings: Object.freeze(rings.map((r) => Object.freeze(r))),
  });
}

export const MOLECULES = Object.freeze([
  // Paracetamol (acetaminophen), C8H9NO2: the salt in Crocin.
  molecule(
    'Paracetamol',
    [...BENZENE_ATOMS,
      { el: 'O', label: 'OH', x: 0, y: -2 },
      { el: 'N', label: 'HN', x: 0, y: 2 },
      { el: 'C', x: H, y: 2.5 },
      { el: 'O', label: 'O', x: H, y: 3.5 },
      { el: 'C', x: 2 * H, y: 2 }],
    [...BENZENE_BONDS, [0, 6, 1], [3, 7, 1], [7, 8, 1], [8, 9, 2], [8, 10, 1]],
    [[0, 1, 2, 3, 4, 5]],
  ),
  // Aspirin (acetylsalicylic acid), C9H8O4.
  molecule(
    'Aspirin',
    [...BENZENE_ATOMS,
      { el: 'C', x: 0, y: -2 },
      { el: 'O', label: 'O', x: -H, y: -2.5 },
      { el: 'O', label: 'OH', x: H, y: -2.5 },
      { el: 'O', label: 'O', x: 2 * H, y: -1 },
      { el: 'C', x: 3 * H, y: -0.5 },
      { el: 'O', label: 'O', x: 3 * H, y: 0.5 },
      { el: 'C', x: 4 * H, y: -1 }],
    [...BENZENE_BONDS, [0, 6, 1], [6, 7, 2], [6, 8, 1], [1, 9, 1], [9, 10, 1], [10, 11, 2], [10, 12, 1]],
    [[0, 1, 2, 3, 4, 5]],
  ),
  // Metformin, C4H11N5: (CH3)2N–C(=NH)–NH–C(=NH)–NH2.
  molecule(
    'Metformin',
    [{ el: 'N', label: 'N', x: 0, y: 0 },
      { el: 'C', x: H, y: 0.5 },
      { el: 'N', label: 'NH', x: H, y: 1.5 },
      { el: 'N', label: 'NH', x: 2 * H, y: 0 },
      { el: 'C', x: 3 * H, y: 0.5 },
      { el: 'N', label: 'NH', x: 3 * H, y: 1.5 },
      { el: 'N', label: 'NH₂', x: 4 * H, y: 0 },
      { el: 'C', x: -H, y: 0.5 },
      { el: 'C', x: 0, y: -1 }],
    [[0, 1, 1], [1, 2, 2], [1, 3, 1], [3, 4, 1], [4, 5, 2], [4, 6, 1], [0, 7, 1], [0, 8, 1]],
  ),
  // Ibuprofen, C13H18O2.
  molecule(
    'Ibuprofen',
    [...BENZENE_ATOMS,
      { el: 'C', x: 2 * H, y: -1 },
      { el: 'C', x: 2 * H, y: -2 },
      { el: 'C', x: 3 * H, y: -0.5 },
      { el: 'O', label: 'O', x: 3 * H, y: 0.5 },
      { el: 'O', label: 'OH', x: 4 * H, y: -1 },
      { el: 'C', x: -2 * H, y: 1 },
      { el: 'C', x: -3 * H, y: 0.5 },
      { el: 'C', x: -4 * H, y: 1 },
      { el: 'C', x: -3 * H, y: -0.5 }],
    [...BENZENE_BONDS, [1, 6, 1], [6, 7, 1], [6, 8, 1], [8, 9, 2], [8, 10, 1], [4, 11, 1], [11, 12, 1], [12, 13, 1], [12, 14, 1]],
    [[0, 1, 2, 3, 4, 5]],
  ),
]);

/** The bounding box of a molecule's atoms, in bond lengths. */
export function moleculeExtent(m) {
  const xs = m.atoms.map((a) => a.x);
  const ys = m.atoms.map((a) => a.y);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}

/**
 * For a morph from one molecule to another: for each atom of `to`, the index of the nearest
 * atom of `from`. The new atom starts there and glides to its own place.
 */
export function morphSources(from, to) {
  return to.atoms.map((t) => {
    let best = 0;
    let bestD = Infinity;
    from.atoms.forEach((f, i) => {
      const d = (f.x - t.x) ** 2 + (f.y - t.y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  });
}

/**
 * Wraps a vertical position into [-half, span - half), so a molecule that scrolls off the top
 * comes back in below the screen: the drawing never runs out, however long the page.
 */
export function wrapOffset(y, half, span) {
  return ((((y + half) % span) + span) % span) - half;
}
