import { useState } from 'react';
import { cn, imageUrl } from '../../lib/utils.js';
import { categoryIcon } from '../../lib/categoryIcon.js';

const GRADIENTS = [
  'from-indigo-500 to-violet-600',
  'from-sky-500 to-indigo-600',
  'from-emerald-500 to-teal-600',
  'from-amber-500 to-orange-600',
  'from-rose-500 to-pink-600',
  'from-fuchsia-500 to-purple-600',
  'from-cyan-500 to-blue-600'
];

function gradientFor(category = '') {
  const hash = [...String(category)].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return GRADIENTS[hash % GRADIENTS.length];
}

export default function ListingImage({ listing, className, iconClass = 'size-12' }) {
  const [failed, setFailed] = useState(false);
  const src = imageUrl(listing?.photoPath);
  const Icon = categoryIcon(listing?.category, listing?.type);

  if (src && !failed) {
    return <img src={src} alt={listing?.title || ''} loading="lazy" onError={() => setFailed(true)} className={cn('object-cover', className)} />;
  }

  return (
    <div className={cn('relative grid place-items-center overflow-hidden bg-linear-to-br text-white', gradientFor(listing?.category), className)}>
      <div className="absolute -top-8 -right-8 size-32 rounded-full bg-white/10" />
      <div className="absolute -bottom-10 -left-6 size-28 rounded-full bg-white/10" />
      <Icon className={cn('relative drop-shadow-sm', iconClass)} strokeWidth={1.6} />
    </div>
  );
}
