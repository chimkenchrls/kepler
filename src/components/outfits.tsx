import type { ReactElement } from 'react';
import { Circle, G, Path } from 'react-native-svg';

import type { Outfit } from '../rules/streak';

/** The outfits, drawn in Orbi's 200 x 200 space (body centre 100,102, radius 60). Fixed colours in both looks. */
export function OutfitArt({ outfit }: { outfit: Outfit }): ReactElement {
  switch (outfit) {
    case 'party':
      return (
        <G rotation={12} origin="100, 102">
          <Path d="M 74 52 Q 100 62 126 52 L 100 -14 Z" fill="#D4D4D8" stroke="#71717A" strokeWidth={2.5} strokeLinejoin="round" />
          <Path d="M 80.5 35 Q 100 44 119.5 35 L 114 21 Q 100 28 86 21 Z" fill="#52525B" />
          <Path d="M 92 6 Q 100 10 108 6 L 104 -4 Q 100 -2 96 -4 Z" fill="#52525B" />
          <Circle cx={100} cy={-16} r={9} fill="#FAFAFA" stroke="#71717A" strokeWidth={2.5} />
        </G>
      );
    case 'salakot':
      return (
        <>
          <Path d="M 22 66 Q 62 18 100 6 Q 138 18 178 66 Q 100 88 22 66 Z" fill="#B8B8BF" stroke="#71717A" strokeWidth={2.5} strokeLinejoin="round" />
          <Path
            d="M 100 8 Q 66 40 56 74 M 100 8 Q 90 44 88 78 M 100 8 Q 110 44 112 78 M 100 8 Q 134 40 144 74 M 62 34 Q 100 48 138 34 M 42 52 Q 100 72 158 52"
            fill="none"
            stroke="#71717A"
            strokeWidth={2.5}
          />
          <Path d="M 94 10 L 100 -6 L 106 10 Z" fill="#E4E4E7" stroke="#71717A" strokeWidth={2} strokeLinejoin="round" />
        </>
      );
    case 'shades':
      return (
        <>
          <Path d="M 44 93 L 156 93" stroke="#09090B" strokeWidth={5} />
          <Path d="M 68 88 H 97 V 98 Q 97 111 83 111 Q 68 111 68 97 Z M 103 88 H 132 V 97 Q 132 111 117 111 Q 103 111 103 98 Z" fill="#09090B" />
          <Path d="M 74 93 L 82 93 L 75 104 Z M 109 93 L 117 93 L 110 104 Z" fill="#71717A" />
        </>
      );
    case 'helmet':
      return (
        <>
          <Path d="M 100 24 V 4" stroke="#D4D4D8" strokeWidth={5} />
          <Circle cx={100} cy={0} r={7} fill="#F4F4F5" stroke="#71717A" strokeWidth={2} />
          <Circle cx={100} cy={100} r={76} fill="#FFFFFF" fillOpacity={0.14} stroke="#A1A1AA" strokeWidth={6} />
          <Path d="M 46 78 Q 56 46 88 38" fill="none" stroke="#FFFFFF" strokeOpacity={0.75} strokeWidth={7} strokeLinecap="round" />
        </>
      );
    case 'crown':
      return (
        <>
          <Path d="M 62 56 L 56 12 L 80 32 L 100 2 L 120 32 L 144 12 L 138 56 Q 100 68 62 56 Z" fill="#E4E4E7" stroke="#71717A" strokeWidth={2.5} strokeLinejoin="round" />
          <Path d="M 62.5 46 Q 100 58 137.5 46" fill="none" stroke="#A1A1AA" strokeWidth={3} />
          <Circle cx={100} cy={36} r={5.5} fill="#52525B" />
          <Circle cx={78} cy={42} r={4} fill="#71717A" />
          <Circle cx={122} cy={42} r={4} fill="#71717A" />
        </>
      );
  }
}
