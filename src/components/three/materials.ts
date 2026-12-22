import { Color, type Material, type Mesh, type Object3D } from "three";

type Colored = Material & { color: Color };

/** Visits every material of a model once. */
export function eachMaterial(
  root: Object3D,
  visit: (material: Material) => void,
) {
  const seen = new Set<Material>();
  root.traverse((node) => {
    const { material } = node as Partial<Mesh>;
    if (!material) return;
    for (const m of Array.isArray(material) ? material : [material]) {
      if (seen.has(m)) continue;
      seen.add(m);
      visit(m);
    }
  });
}

/** Names of the materials a model uses, each once: what can be recoloured. */
export function materialNames(root: Object3D): string[] {
  const names = new Set<string>();
  eachMaterial(root, (m) => names.add(m.name));
  return [...names];
}

/** The model's own colours, kept so an option without a colour restores them. */
const ownColors = new WeakMap<Material, Color>();

/**
 * Recolours every material whose name is a key of `colors` (GLTFLoader may
 * make several instances of one). Null gives the model's own colour back.
 */
export function applyColors(
  root: Object3D,
  colors: Record<string, string | null>,
): void {
  eachMaterial(root, (m) => {
    const color = colors[m.name];
    if (color === undefined || !("color" in m)) return;
    const material = m as Colored;
    let own = ownColors.get(m);
    if (!own) {
      own = material.color.clone();
      ownColors.set(m, own);
    }
    if (color === null) material.color.copy(own);
    else material.color.set(color);
  });
}
