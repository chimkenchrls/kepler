import { parseMessages } from './messages';

const saved = (over: object = {}) => JSON.stringify({ left: 12, of: 30, month: '2026-12', ...over });

describe('parseMessages', () => {
  it('reads this month', () => expect(parseMessages(saved(), '2026-12')).toEqual({ left: 12, of: 30 }));
  it('reads zero left', () => expect(parseMessages(saved({ left: 0 }), '2026-12')).toEqual({ left: 0, of: 30 }));
  it('ignores another month', () => expect(parseMessages(saved(), '2027-01')).toBeNull());
  it.each([null, '', 'nope', '5', 'null', '{}', saved({ left: '12' }), saved({ left: 1.5 }), saved({ left: -1 }), saved({ of: 0 }), saved({ of: null }), saved({ month: 5 })])(
    'ignores %p', (raw) => expect(parseMessages(raw, '2026-12')).toBeNull(),
  );
});
