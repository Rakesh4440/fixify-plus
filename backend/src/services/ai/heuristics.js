/**
 * Rule-based fallbacks so every AI feature still works (in a simpler form)
 * when GEMINI_API_KEY is not set or the AI provider is unavailable.
 */

export const CATEGORY_KEYWORDS = {
  plumber: ['plumb', 'leak', 'pipe', 'tap', 'sink', 'drain', 'toilet', 'flush', 'water tank', 'bathroom fitting', 'clog'],
  electrician: ['electric', 'wiring', 'wire', 'switch', 'fan', 'light', 'socket', 'power cut', 'short circuit', 'mcb', 'inverter', 'fuse'],
  cleaning: ['clean', 'dust', 'maid', 'sofa', 'carpet', 'housekeep', 'sanitiz', 'mop'],
  carpenter: ['carpent', 'wood', 'furniture', 'door', 'cupboard', 'wardrobe', 'bed frame', 'hinge', 'drawer'],
  painter: ['paint', 'wall colour', 'wall color', 'whitewash', 'putty', 'waterproof'],
  'ac repair': ['ac ', 'a/c', 'air condition', 'aircon', 'cooling', 'ac service', 'ac gas'],
  'appliance repair': ['fridge', 'refrigerator', 'washing machine', 'microwave', 'geyser', 'oven', 'ro ', 'purifier', 'tv repair'],
  'pest control': ['pest', 'cockroach', 'termite', 'rat', 'mice', 'bed bug', 'mosquito', 'ants'],
  cook: ['cook', 'chef', 'meal', 'tiffin', 'food', 'kitchen help'],
  tutor: ['tutor', 'tuition', 'teacher', 'homework', 'coaching', 'lessons', 'maths', 'math'],
  movers: ['shift', 'moving', 'packers', 'relocat', 'movers', 'transport goods'],
  mechanic: ['mechanic', 'puncture', 'bike repair', 'car repair', 'service my bike', 'engine'],
  'bike rental': ['bike', 'scooter', 'scooty', 'two wheeler', 'activa', 'bicycle', 'cycle'],
  'car rental': ['car rent', 'self drive', 'rent a car', 'cab'],
  'camera rental': ['camera', 'dslr', 'lens', 'gopro', 'tripod'],
  'tools rental': ['drill', 'ladder', 'tool', 'generator', 'pressure washer'],
  'event rental': ['tent', 'chairs', 'speaker', 'projector', 'decoration', 'sound system']
};

const RENTAL_HINTS = ['rent', 'rental', 'hire', 'borrow', 'lease', 'per day', 'per hour'];
const URGENT_HINTS = ['urgent', 'asap', 'emergency', 'immediately', 'right now', 'tonight', 'today'];
const CHEAP_HINTS = ['cheap', 'affordable', 'budget', 'low cost', 'lowest price'];
const RATED_HINTS = ['best', 'top rated', 'highly rated', 'trusted', 'good reviews', 'reliable'];

const STOP_WORDS = new Set(
  'i me my we our you your a an the is are was were be to of in on at for with and or but need want looking find get some any please help can could would should near me around nearby who someone somebody good best cheap urgent asap today tomorrow my home house flat'.split(' ')
);

export const CATEGORY_TIPS = {
  plumber: 'Turn off the main water valve to limit damage until the plumber arrives.',
  electrician: 'Switch off the MCB for the affected circuit and avoid touching exposed wires.',
  'ac repair': 'Clean or check the AC filter first — a clogged filter is the most common cooling issue.',
  'appliance repair': 'Unplug the appliance and note any error code on the display for the technician.',
  'pest control': 'Store food in sealed containers and keep children and pets away during treatment.',
  cleaning: 'Clear valuables and fragile items before the cleaning team starts.',
  carpenter: 'Measure the space and take a photo so the carpenter can quote accurately.',
  painter: 'Ask for a sample patch before the full job and confirm the paint brand in writing.',
  movers: 'Make an inventory list and photograph fragile items before packing.',
  'bike rental': 'Check brakes, tyres and documents (RC, insurance) before you ride.',
  'car rental': 'Record a walk-around video of the car at pickup to avoid damage disputes.'
};

export function detectCategory(text = '') {
  const lower = ` ${String(text).toLowerCase()} `;
  let best = null;
  let bestScore = 0;
  for (const [category, words] of Object.entries(CATEGORY_KEYWORDS)) {
    const score = words.reduce((sum, word) => sum + (lower.includes(word) ? 1 : 0), 0);
    if (score > bestScore) {
      best = category;
      bestScore = score;
    }
  }
  return best;
}

export function extractKeywords(text = '', max = 6) {
  return [
    ...new Set(
      String(text)
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((word) => word.length > 2 && !STOP_WORDS.has(word))
    )
  ].slice(0, max);
}

function extractLocation(text) {
  const match = String(text).match(/\b(?:in|at|near|around)\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?)/);
  return match ? match[1].trim() : '';
}

function extractPrice(text) {
  const match = String(text).match(/(?:under|below|less than|within|max|upto|up to)\s*(?:rs\.?|₹|inr)?\s*(\d{2,7})/i);
  return match ? Number(match[1]) : undefined;
}

export function heuristicIntent(text = '') {
  const lower = String(text).toLowerCase();
  const category = detectCategory(lower);
  const isRental = RENTAL_HINTS.some((hint) => lower.includes(hint)) || Boolean(category?.includes('rental'));
  const location = extractLocation(text);
  const maxPrice = extractPrice(text);

  let sort = 'newest';
  if (CHEAP_HINTS.some((hint) => lower.includes(hint))) sort = 'price_asc';
  if (RATED_HINTS.some((hint) => lower.includes(hint))) sort = 'rating';

  return {
    category: category || '',
    q: category ? category.replace(' rental', '').replace(' repair', '') : extractKeywords(text, 2).join(' '),
    type: isRental ? 'rental' : category ? 'service' : '',
    city: location,
    maxPrice,
    sort,
    urgency: URGENT_HINTS.some((hint) => lower.includes(hint)) ? 'high' : 'normal'
  };
}

export function heuristicDescription({ title, category, type, keywords, city, price }) {
  const subject = title || category || 'this listing';
  const place = city ? ` in ${city}` : '';
  const extras = keywords ? ` Highlights: ${keywords}.` : '';
  const pricing = price ? ` Transparent pricing starting at ₹${price}.` : ' Contact for transparent, upfront pricing.';

  const description =
    type === 'rental'
      ? `${subject} available for rent${place}. Well-maintained, clean and ready to use, with flexible pickup and return timings.${extras}${pricing} Message or call to check availability and book your slot.`
      : `Reliable ${category || 'home'} service${place}${title ? ` — ${title}` : ''}. Experienced, punctual and careful with your home, with the job done right the first time.${extras}${pricing} Message or call to book a visit at a time that suits you.`;

  return {
    title: title || `${category ? category[0].toUpperCase() + category.slice(1) : 'Local'} ${type === 'rental' ? 'rental' : 'service'}${place}`,
    description,
    tags: [category, type, city].filter(Boolean),
    priceHint: price ? `₹${price}` : ''
  };
}

export function heuristicReviewSummary(reviews = []) {
  const ratings = reviews.map((r) => r.rating);
  const avg = ratings.reduce((sum, value) => sum + value, 0) / (ratings.length || 1);
  const positive = reviews.filter((r) => r.rating >= 4).length;
  const negative = reviews.filter((r) => r.rating <= 2).length;
  const sentiment = avg >= 4 ? 'positive' : avg >= 3 ? 'mixed' : 'negative';

  return {
    summary: `Rated ${avg.toFixed(1)}/5 across ${reviews.length} reviews. ${positive} customer${positive === 1 ? '' : 's'} left a positive rating${
      negative ? ` and ${negative} reported a poor experience` : ''
    }.`,
    pros: positive ? ['Consistently good ratings'] : [],
    cons: negative ? ['Some customers reported issues'] : [],
    sentiment
  };
}

export function heuristicChatReplies(perspective = 'customer') {
  return perspective === 'provider'
    ? ['Thanks for reaching out! When would you like me to come by?', 'Yes, this is available. Could you share your address?', 'Could you share a photo of the issue so I can quote accurately?']
    : ['Is this available tomorrow?', 'What would the total cost be?', 'Can you share your earliest available slot?'];
}
