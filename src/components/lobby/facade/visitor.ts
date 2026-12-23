import { CatmullRomCurve3, MathUtils, Spherical, Vector3 } from "three";
import type { PerspectiveCamera } from "three";
import { UPRIGHT } from "@/lib/lobby/view";
import type { Pose, Vec3 } from "@/lib/lobby/types";

/** A place to stand and what to look at from there. */
export type Stand = {
  pose: Pose;
  /** At a car, dragging goes around it; elsewhere it turns the head. */
  around: boolean;
  /** Share of the width that is covered on the right. */
  covered: number;
};

type Flight = { way: Vec3[]; seconds: number };

/** Radians per pixel of a drag. */
const TURN = 0.0045;
const TILT = 0.0022;
/** How far around a car, each way: not into the wall behind it. */
const MOST_AROUND = 2.6;
/** Looking up and down, from straight up, while standing and at a car. */
const TILT_LIMITS = { free: [1.05, 2.15], around: [1.45, 2] } as const;
/** Degrees the lens may close or open. */
const ZOOM_IN = 28;
const ZOOM_OUT = 8;

const smoothstep = MathUtils.smoothstep;
const shortest = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Where the camera is, where it looks (angles), and how far away that is. */
type View = {
  at: Vector3;
  yaw: number;
  pitch: number;
  far: number;
  covered: number;
};

function viewOf({ pose, covered }: Stand): View {
  const at = new Vector3(...pose.position);
  const s = new Spherical().setFromVector3(new Vector3(...pose.target).sub(at));
  return { at, yaw: s.theta, pitch: s.phi, far: s.radius, covered };
}

/**
 * The visitor inside the hall: stands somewhere, turns a full circle by
 * dragging, goes around a car, and walks or climbs to the next place. Angles
 * are blended and not the point looked at, so a turn of half a circle is a
 * turn and not a jump through the camera.
 */
export function createVisitor(camera: PerspectiveCamera) {
  let from: View | null = null;
  let to = viewOf({
    pose: { position: [0, 2, 0], target: [0, 2, -1] },
    around: false,
    covered: 0,
  });
  let around = false;
  let curve: CatmullRomCurve3 | null = null;
  let seconds = 0;
  let time = 0;
  /** What dragging and zooming added; `now` follows `aim`. */
  const aim = { yaw: 0, pitch: 0, zoom: 0 };
  const now = { yaw: 0, pitch: 0, zoom: 0 };
  /** The last picture without the mouse's lean: a new flight starts there. */
  let shown: View = to;
  const target = new Vector3();
  const s = new Spherical();

  return {
    flying: () => from !== null,
    /** Goes to `stand`, at once or by a flight. */
    go(stand: Stand, flight: Flight | null) {
      to = viewOf(stand);
      around = stand.around;
      now.yaw = now.pitch = aim.yaw = aim.pitch = 0;
      aim.zoom = 0;
      if (!flight) {
        from = null;
        now.zoom = 0;
        return;
      }
      from = { ...shown, at: shown.at.clone() };
      time = 0;
      seconds = flight.seconds;
      curve = flight.way.length
        ? new CatmullRomCurve3(
            [from.at, ...flight.way.map((p) => new Vector3(...p)), to.at],
            false,
            "centripetal",
          )
        : null;
    },
    /** A drag of so many pixels: the picture follows the hand. */
    turn(dx: number, dy: number) {
      const yaw = aim.yaw + dx * TURN * (around ? -1 : 1);
      aim.yaw = around ? MathUtils.clamp(yaw, -MOST_AROUND, MOST_AROUND) : yaw;
      const [least, most] = TILT_LIMITS[around ? "around" : "free"];
      aim.pitch = MathUtils.clamp(
        aim.pitch - dy * TILT * (around ? -1 : 1),
        Math.min(0, least - to.pitch),
        Math.max(0, most - to.pitch),
      );
    },
    zoom(degrees: number) {
      aim.zoom = MathUtils.clamp(aim.zoom + degrees, -ZOOM_OUT, ZOOM_IN);
    },
    /**
     * Moves on by `dt` seconds (0: nothing glides, everything is there) and
     * puts the camera in place, leaning by `lean` metres.
     */
    place(dt: number, width: number, height: number, lean: [number, number]) {
      const follow = dt > 0 ? 1 - Math.exp(-dt * 14) : 1;
      for (const key of ["yaw", "pitch", "zoom"] as const)
        now[key] += (aim[key] - now[key]) * follow;

      let v = to;
      if (from) {
        time += dt;
        const t = Math.min(1, time / seconds);
        // On the stairs one looks where one goes, and turns round at the top.
        const climbs = curve !== null && seconds > 3;
        const power = curve ? 2 : 3;
        const k =
          t < 0.5
            ? 2 ** (power - 1) * t ** power
            : 1 - (2 - 2 * t) ** power / 2;
        const turned = climbs ? smoothstep(k, 0.45, 1) : k;
        v = {
          at: curve
            ? curve.getPoint(k)
            : new Vector3().lerpVectors(from.at, to.at, k),
          yaw: from.yaw + shortest(to.yaw - from.yaw) * turned,
          pitch: MathUtils.lerp(from.pitch, to.pitch, turned),
          far: MathUtils.lerp(from.far, to.far, turned),
          covered: MathUtils.lerp(from.covered, to.covered, k),
        };
        if (t >= 1) from = curve = null;
      }

      const yaw = v.yaw + now.yaw;
      const pitch = v.pitch + now.pitch;
      s.set(v.far, pitch, yaw);
      const at = v.at.clone();
      if (around && (now.yaw || now.pitch)) {
        const centre = target
          .setFromSphericalCoords(v.far, v.pitch, v.yaw)
          .add(v.at);
        at.copy(centre).sub(new Vector3().setFromSpherical(s));
      }
      shown = { at, yaw, pitch, far: v.far, covered: v.covered };

      target.setFromSpherical(s).add(at);
      camera.position.set(at.x + lean[0], at.y + lean[1], at.z);
      camera.lookAt(target);
      camera.fov = (width / height < UPRIGHT ? 66 : 62) - now.zoom;
      if (v.covered > 0.001)
        camera.setViewOffset(
          width,
          height,
          (width * v.covered) / 2,
          0,
          width,
          height,
        );
      else camera.clearViewOffset();
      camera.updateProjectionMatrix();
    },
  };
}
