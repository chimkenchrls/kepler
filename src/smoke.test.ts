// Smoke test: proves Jest (via jest-expo) can load the app's TypeScript and React Native code.
import TabLayout from './app/(tabs)/_layout';
import HomeScreen from './app/(tabs)/index';

test('app modules load under Jest', () => {
  expect(typeof TabLayout).toBe('function');
  expect(typeof HomeScreen).toBe('function');
});
