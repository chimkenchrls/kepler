import {
  ArrowLeftRight, BadgePercent, BookOpen, Briefcase, Bus, Car, Clapperboard, Coffee, Droplet, Dumbbell, Gamepad2, Gift,
  GraduationCap, HeartPulse, House, type LucideIcon, Music, Pill, Plane, Receipt, Send, Shapes, Shirt, ShoppingBag,
  ShoppingBasket, Smartphone, Tv, Users, Utensils, Wallet, Wifi, Wrench, Zap,
} from 'lucide-react-native';
import { View } from 'react-native';

import { type IconKey, iconKey } from '../rules/icons';
import { radii } from '../theme';
import { useTheme } from '../prefs';

// Kepler key → drawing. Swapping the icon library only touches this table.
const ICONS: Record<IconKey | 'transfer', LucideIcon> = {
  food: Utensils, coffee: Coffee, basket: ShoppingBasket, bus: Bus, car: Car, plane: Plane, wifi: Wifi, phone: Smartphone,
  receipt: Receipt, electricity: Zap, water: Droplet, home: House, send: Send, family: Users, bag: ShoppingBag, clothes: Shirt,
  health: HeartPulse, medicine: Pill, fitness: Dumbbell, games: Gamepad2, movies: Clapperboard, music: Music, tv: Tv,
  books: BookOpen, school: GraduationCap, gift: Gift, wallet: Wallet, salary: Briefcase, repairs: Wrench, fees: BadgePercent,
  other: Shapes, transfer: ArrowLeftRight,
};

/** A Category's icon from its saved key, or a dot for none or an unknown key. `'transfer'` draws the Transfer arrows. */
export function CategoryIcon({ icon, size = 20, color }: { icon: string | null; size?: number; color?: string }) {
  const t = useTheme();
  color ??= t.colors.text;
  const key = icon === 'transfer' ? 'transfer' : iconKey(icon);
  if (!key) return <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}><View style={{ width: size / 3, height: size / 3, borderRadius: radii.pill, backgroundColor: color }} /></View>;
  const Icon = ICONS[key];
  return <Icon size={size} color={color} strokeWidth={1.75} />;
}
