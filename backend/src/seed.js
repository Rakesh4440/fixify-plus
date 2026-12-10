import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'url';
import { connectDB } from './config/db.js';
import User from './models/User.js';
import Listing from './models/Listing.js';

/**
 * Demo data for local development and recruiter demos.
 * In production the admin account is created with SEED_ADMIN_PASSWORD instead of the
 * public default, because the demo passwords are published in the README.
 */
export const DEMO_ACCOUNTS = [
  { key: 'admin', name: 'Fixify Admin', email: 'admin@fixify.local', password: 'Admin@1234', phone: '9999999999', role: 'admin' },
  { key: 'ravi', name: 'Ravi Kumar', email: 'provider@fixify.local', password: 'Provider@1234', phone: '9876543210', role: 'provider', city: 'Bengaluru', bio: 'Licensed plumber & electrician with 8 years of experience.' },
  { key: 'anita', name: 'Anita Sharma', email: 'anita@fixify.local', password: 'Provider@1234', phone: '9876501234', role: 'provider', city: 'Bengaluru', bio: 'Home cleaning and cooking services you can trust.' },
  { key: 'priya', name: 'Priya Nair', email: 'user@fixify.local', password: 'User@1234', phone: '9811112233', role: 'user', city: 'Bengaluru' },
  { key: 'arjun', name: 'Arjun Mehta', email: 'arjun@fixify.local', password: 'User@1234', phone: '9811115566', role: 'user', city: 'Bengaluru' }
];

const geo = (lat, lng) => ({ latitude: lat, longitude: lng, coordinates: { type: 'Point', coordinates: [lng, lat] } });

function sampleListings(u) {
  const review = (user, rating, comment) => ({ user: u[user]._id, rating, comment });
  return [
    {
      title: 'Emergency Plumber — leaks, taps & drains',
      description: 'Same-day plumbing visits for leaking taps, blocked drains, flush tanks, RO fitting and bathroom fittings. I carry common spare parts so most jobs are fixed in one visit.',
      category: 'plumber', type: 'service', contactNumber: '+919876543210', price: 299, serviceType: 'repair',
      availability: 'Every day, 8 AM – 9 PM', isVerified: true, postedBy: u.ravi._id,
      state: 'Karnataka', city: 'Bengaluru', area: 'Marathahalli', pincode: '560037', ...geo(12.9591, 77.6974),
      reviews: [review('priya', 5, 'Fixed our kitchen leak in 20 minutes. Very professional and fair price.'), review('arjun', 4, 'Came on time, good work. Slightly expensive for spare parts.')]
    },
    {
      title: 'Certified Electrician — wiring, fans & MCB',
      description: 'Fan and light installation, switchboard repairs, MCB/fuse issues, inverter wiring and full-house wiring checks. Safety-first work with a 30-day service warranty.',
      category: 'electrician', type: 'service', contactNumber: '+919876543210', price: 249, serviceType: 'repair',
      availability: 'Mon – Sat, 9 AM – 7 PM', isVerified: true, postedBy: u.ravi._id,
      state: 'Karnataka', city: 'Bengaluru', area: 'Whitefield', pincode: '560066', ...geo(12.9698, 77.7499),
      reviews: [review('priya', 5, 'Installed 3 ceiling fans quickly and cleaned up after. Highly recommend.'), review('arjun', 5, 'Found the short circuit that two others missed!')]
    },
    {
      title: 'Deep Home Cleaning (1–3 BHK)',
      description: 'Complete deep cleaning of kitchen, bathrooms, floors, windows and fans with eco-friendly products. Team of 2–3 trained cleaners, all equipment included.',
      category: 'cleaning', type: 'service', contactNumber: '+919876501234', price: 1999, serviceType: 'cleaning',
      availability: 'Weekends & weekdays by appointment', isVerified: true, postedBy: u.anita._id,
      state: 'Karnataka', city: 'Bengaluru', area: 'HSR Layout', pincode: '560102', ...geo(12.9116, 77.6474),
      reviews: [review('priya', 4, 'House looked brand new. They took longer than estimated though.'), review('arjun', 5, 'Spotless bathrooms and kitchen. Will book again.')]
    },
    {
      title: 'Home Cook — South & North Indian meals',
      description: 'Experienced home cook for daily breakfast and dinner. Veg and non-veg, hygienic cooking, weekly menu planning and tiffin options.',
      category: 'cook', type: 'service', contactNumber: '+919876501234', price: 6000, serviceType: 'monthly',
      availability: 'Daily, 6–9 AM & 6–9 PM', postedBy: u.anita._id,
      state: 'Karnataka', city: 'Bengaluru', area: 'Indiranagar', pincode: '560038', ...geo(12.9784, 77.6408),
      reviews: [review('arjun', 4, 'Tasty food and very hygienic. Price is per month.')]
    },
    {
      title: 'AC Service & Gas Refill',
      description: 'Split and window AC servicing, jet cleaning, gas top-up and cooling issue diagnosis. Transparent pricing with no hidden charges.',
      category: 'ac repair', type: 'service', contactNumber: '+919876543210', price: 499,
      availability: 'Every day, 9 AM – 8 PM', postedBy: u.ravi._id,
      state: 'Karnataka', city: 'Bengaluru', area: 'Koramangala', pincode: '560034', ...geo(12.9352, 77.6245)
    },
    {
      title: 'Royal Enfield Classic 350 for rent',
      description: 'Well-maintained Classic 350 with two helmets. Perfect for weekend trips to Nandi Hills or Coorg. Documents and insurance included.',
      category: 'bike rental', type: 'rental', contactNumber: '+919876501234', price: 1200, rentalDurationUnit: 'day',
      itemCondition: 'Excellent', postedBy: u.anita._id,
      state: 'Karnataka', city: 'Bengaluru', area: 'Koramangala', pincode: '560034', ...geo(12.9279, 77.6271),
      reviews: [review('priya', 5, 'Smooth ride and very easy pickup. Great for a weekend trip.'), review('arjun', 4, 'Bike was in great condition.')]
    },
    {
      title: 'Canon DSLR (EOS 200D) with 2 lenses',
      description: 'Canon EOS 200D with 18-55mm and 50mm f/1.8 lenses, 64GB card and spare battery. Ideal for events, travel and portraits.',
      category: 'camera rental', type: 'rental', contactNumber: '+919811112233', price: 800, rentalDurationUnit: 'day',
      itemCondition: 'Like new', postedBy: u.ravi._id,
      state: 'Karnataka', city: 'Bengaluru', area: 'Jayanagar', pincode: '560041', ...geo(12.925, 77.5938)
    },
    {
      title: 'Maths & Science Tutor (Class 6–10)',
      description: 'CBSE/ICSE maths and science tuition at home or online. Weekly tests, doubt sessions and exam preparation.',
      category: 'tutor', type: 'service', contactNumber: '+919876501234', price: 3500, serviceType: 'monthly',
      availability: 'Weekdays 5 – 8 PM', postedBy: u.anita._id,
      state: 'Maharashtra', city: 'Pune', area: 'Kothrud', pincode: '411038', ...geo(18.5074, 73.8077)
    },
    {
      title: 'Power Drill & Tool Kit for rent',
      description: 'Bosch impact drill with full bit set, screwdriver kit and a 6 ft ladder. Great for weekend DIY projects.',
      category: 'tools rental', type: 'rental', contactNumber: '+919876543210', price: 250, rentalDurationUnit: 'day',
      itemCondition: 'Good', postedBy: u.ravi._id,
      state: 'Karnataka', city: 'Bengaluru', area: 'BTM Layout', pincode: '560076', ...geo(12.9166, 77.6101)
    },
    {
      title: 'Pest Control — cockroach & termite treatment',
      description: 'Odourless gel treatment for cockroaches and anti-termite drilling. Safe for kids and pets, with a 3-month warranty.',
      category: 'pest control', type: 'service', contactNumber: '+919876501234', price: 899, postedBy: u.anita._id,
      state: 'Maharashtra', city: 'Mumbai', area: 'Andheri West', pincode: '400058', ...geo(19.1364, 72.8296)
    }
  ];
}

function seedPasswordFor(account) {
  if (account.role !== 'admin' || process.env.NODE_ENV !== 'production') return account.password;
  const custom = process.env.SEED_ADMIN_PASSWORD || '';
  if (custom.length < 12) {
    throw new Error('Refusing to create the demo admin in production with the public default password. Set SEED_ADMIN_PASSWORD (12+ characters).');
  }
  return custom;
}

export async function seedDemoData({ log = console.log } = {}) {
  const users = {};
  for (const account of DEMO_ACCOUNTS) {
    const { key, password: _defaultPassword, ...data } = account;
    let user = await User.findOne({ email: data.email });
    if (!user) {
      const password = seedPasswordFor(account);
      const shown = password === account.password ? password : '<SEED_ADMIN_PASSWORD>';
      user = await User.create({ ...data, password: await bcrypt.hash(password, 10) });
      log(`✔ Created ${data.role}: ${data.email} (password: ${shown})`);
    }
    users[key] = user;
  }

  const count = await Listing.countDocuments();
  if (count === 0) {
    const listings = sampleListings(users);
    for (const listing of listings) await new Listing(listing).save();
    log(`✔ Inserted ${listings.length} sample listings`);
  } else {
    log(`• ${count} listings already exist — skipping sample listings`);
  }
  return users;
}

// Run directly: `npm run seed`
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  (async () => {
    const connected = await connectDB(process.env.MONGO_URI, { maxRetries: 1 });
    if (!connected) process.exit(1);
    await seedDemoData();
    console.log('✅ Seed complete.');
    process.exit(0);
  })().catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  });
}
