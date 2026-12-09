// Motion Canvas example: a 1080x1920 hook card for a reel. `npm start`, open the editor, press Render (MP4 via ffmpeg).
import { makeScene2D, Rect, Txt } from '@motion-canvas/2d';
import { all, createRef, easeOutBack, waitFor } from '@motion-canvas/core';
export default makeScene2D(function* (view) {
  const card = createRef<Rect>(), hook = createRef<Txt>(), sub = createRef<Txt>();
  view.add(
    <Rect ref={card} width={900} height={0} radius={40} fill="#1b1f27" stroke="#ffb347" lineWidth={6}>
      <Txt ref={hook} text="3 drills that add speed" fill="#ffffff" fontSize={72} fontWeight={800} opacity={0} y={-60} />
      <Txt ref={sub} text="in 8 weeks" fill="#ffb347" fontSize={56} opacity={0} y={60} />
    </Rect>,
  );
  yield* card().height(420, 0.6, easeOutBack);
  yield* all(hook().opacity(1, 0.4), hook().y(-50, 0.4));
  yield* sub().opacity(1, 0.4);
  yield* waitFor(1.5);
  yield* all(card().scale(1.08, 0.25).to(1, 0.25));
  yield* waitFor(1);
});
