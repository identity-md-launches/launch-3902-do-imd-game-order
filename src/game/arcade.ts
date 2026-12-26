// The arcade that frames this game may put PlayToEarn on the page. Anywhere else it is missing and
// every call below does nothing. A fault on that side must never stop the game.
interface PlayToEarn { start(): void; coin(): void; task(): void; end(): void }
declare global { interface Window { PlayToEarn?: PlayToEarn } }
const guard = (call: () => void) => { try { call(); } catch (error) { console.warn("PlayToEarn", error); } };
export const arcade = {
  start: () => guard(() => window.PlayToEarn?.start()),
  coin: () => guard(() => window.PlayToEarn?.coin()),
  task: () => guard(() => window.PlayToEarn?.task()),
  end: () => guard(() => window.PlayToEarn?.end()),
};
