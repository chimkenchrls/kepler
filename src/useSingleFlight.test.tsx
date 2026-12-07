import { act, useEffect } from 'react';
import { createRoot } from 'test-renderer';

import { useSingleFlight, type Run } from './useSingleFlight';

function Probe({ onRun }: { onRun: (run: Run) => void }) {
  const run = useSingleFlight();
  useEffect(() => onRun(run));
  return null;
}
let run: Run;
beforeEach(async () => {
  await act(async () => createRoot().render(<Probe onRun={(r) => (run = r)} />));
});

test('a second call while one is running is ignored, even in the same frame', async () => {
  let n = 0;
  const work = async () => {
    await Promise.resolve();
    n++;
  };
  await Promise.all([run(work), run(work)]);
  expect(n).toBe(1);
});

test('works again after a failure (thrown or false), even when asked to stay blocked', async () => {
  let n = 0;
  await run(async () => { throw new Error('x'); }, true).catch(() => {});
  await run(async () => false, true);
  await run(async () => { n++; });
  expect(n).toBe(1);
});

test('stays blocked after success when asked to', async () => {
  let n = 0;
  await run(async () => { n++; }, true);
  await run(async () => { n++; });
  expect(n).toBe(1);
});

test('works again after success otherwise', async () => {
  let n = 0;
  await run(async () => { n++; });
  await run(async () => { n++; });
  expect(n).toBe(2);
});
