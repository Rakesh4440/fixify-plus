import {
  AirVent,
  Bike,
  Bug,
  Camera,
  Car,
  ChefHat,
  Drill,
  Droplets,
  GraduationCap,
  Hammer,
  House,
  Package,
  Paintbrush,
  PartyPopper,
  Sparkles,
  Truck,
  WashingMachine,
  Wrench,
  Zap
} from 'lucide-react';

const ICONS = [
  [/plumb|leak|pipe|tap/, Droplets],
  [/electric|wiring/, Zap],
  [/clean|maid|housekeep/, Sparkles],
  [/carpent|furniture|wood/, Hammer],
  [/paint/, Paintbrush],
  [/\bac\b|air ?con|cool/, AirVent],
  [/appliance|fridge|washing/, WashingMachine],
  [/pest/, Bug],
  [/cook|chef|food|tiffin/, ChefHat],
  [/tutor|teach|tuition|coach/, GraduationCap],
  [/mover|packer|shift/, Truck],
  [/mechanic|repair/, Wrench],
  [/bike|bicycle|scooter|cycle/, Bike],
  [/car|cab/, Car],
  [/camera|dslr|lens/, Camera],
  [/tool|drill|ladder/, Drill],
  [/event|tent|speaker|party/, PartyPopper],
  [/home|house/, House]
];

/** Picks a lucide icon for a listing category (falls back by listing type). */
export function categoryIcon(category = '', type) {
  const lower = String(category).toLowerCase();
  const match = ICONS.find(([rx]) => rx.test(lower));
  if (match) return match[1];
  return type === 'rental' ? Package : Wrench;
}
