import {
  BoxGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  RingGeometry,
  Shape,
  SRGBColorSpace,
  TextureLoader,
  type Material,
} from "three";

const COVER_WIDTH = 1.8;
const BEVEL = 0.22;
const RING_STEPS = 72;

/** Side view of a car under a cover, nose at +x, in metres. */
function coverShape(): Shape {
  const s = new Shape();
  s.moveTo(-1.95, 0);
  s.quadraticCurveTo(-2.05, 0.5, -1.7, 0.6);
  s.bezierCurveTo(-1.1, 0.66, -0.9, 0.9, -0.35, 0.9);
  s.bezierCurveTo(0.2, 0.9, 0.45, 0.52, 0.9, 0.48);
  s.quadraticCurveTo(1.8, 0.42, 1.95, 0);
  s.closePath();
  return s;
}

export type StandIn = {
  group: Group;
  /** How much of the car's model has come, 0 to 1: a ring of light fills up. */
  setProgress(ratio: number): void;
  /** No model will come: its photo on a board, when there is one. */
  showPhoto(): void;
};

/** What stands on a car's place until, or instead of, its 3D model. */
export function createStandIns(led: Material, onRedraw: () => void) {
  const cover = new ExtrudeGeometry(coverShape(), {
    depth: COVER_WIDTH - 2 * BEVEL,
    bevelSize: BEVEL,
    bevelThickness: BEVEL,
    bevelSegments: 3,
    curveSegments: 12,
  });
  cover.rotateY(-Math.PI / 2);
  cover.translate(COVER_WIDTH / 2 - BEVEL, BEVEL, 0);
  const cloth = new MeshStandardMaterial({ color: 0x343841, roughness: 0.75 });
  const frame = new MeshStandardMaterial({ color: 0x0c0d10, roughness: 0.5 });

  return function standIn(photo: string | null): StandIn {
    const group = new Group();
    const covered = new Mesh(cover, cloth);
    const ring = new RingGeometry(
      2.32,
      2.4,
      RING_STEPS,
      1,
      Math.PI / 2,
      -Math.PI * 2,
    );
    ring.setDrawRange(0, 0);
    const lit = new Mesh(ring, led);
    // A ring drawn the other way round faces down: turn it up again.
    lit.rotation.x = Math.PI / 2;
    lit.position.y = 0.045;
    group.add(covered, lit);
    let board: Group | null = null;
    return {
      group,
      setProgress(ratio) {
        ring.setDrawRange(0, Math.round(ratio * RING_STEPS) * 6);
      },
      showPhoto() {
        ring.setDrawRange(0, 0);
        if (!photo || board) return;
        const stand = (board = new Group());
        const back = new Mesh(new BoxGeometry(3.7, 2.4, 0.08), frame);
        back.position.y = 1.3;
        stand.add(back);
        new TextureLoader().load(photo, (map) => {
          map.colorSpace = SRGBColorSpace;
          const picture = new Mesh(
            new PlaneGeometry(3.52, 2.22),
            new MeshBasicMaterial({ map }),
          );
          picture.position.set(0, 1.3, 0.045);
          picture.layers.mask = back.layers.mask;
          stand.add(picture);
          covered.visible = false;
          group.add(stand);
          onRedraw();
        });
      },
    };
  };
}
