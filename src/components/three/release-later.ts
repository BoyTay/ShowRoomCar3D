import type { RootState } from "@react-three/fiber";

/** How often to ask whether the last frames are drawn, and for how long. */
const ASK_MS = 100;
const GIVE_UP_MS = 30_000;

/**
 * For a Canvas's `onCreated`: closing the canvas must not hold up the page.
 *
 * React Three Fiber gives the WebGL context back when a Canvas goes away, and
 * the browser then stops the whole page until every frame still in the queue is
 * drawn. Without a GPU that is seconds of a frozen next page. So wait until the
 * queue is empty, and only then give the context back.
 */
export function releaseLater({ gl: renderer }: Pick<RootState, "gl">) {
  const release = renderer.forceContextLoss.bind(renderer);
  renderer.forceContextLoss = () => {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    // Null once the context is lost, which leaves nothing to wait for.
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!fence) return release();
    gl.flush();
    const until = performance.now() + GIVE_UP_MS;
    const ask = () => {
      const drawn =
        gl.isContextLost() ||
        gl.getSyncParameter(fence, gl.SYNC_STATUS) === gl.SIGNALED;
      if (drawn || performance.now() > until) release();
      else setTimeout(ask, ASK_MS);
    };
    setTimeout(ask, ASK_MS);
  };
}
