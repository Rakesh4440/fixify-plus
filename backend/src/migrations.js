import Listing from './models/Listing.js';
import User, { ROLES } from './models/User.js';

/**
 * Idempotent data migrations that run on boot.
 * 1. Role-based access was introduced: only providers can post listings.
 *    Existing customers who already own listings are promoted to "provider"
 *    so nobody loses access to their own listings.
 */
export async function runMigrations() {
  try {
    const ownerIds = await Listing.distinct('postedBy');
    if (ownerIds.length) {
      const result = await User.updateMany({ _id: { $in: ownerIds }, role: ROLES.USER }, { $set: { role: ROLES.PROVIDER } });
      if (result.modifiedCount) {
        console.log(`[migrations] Promoted ${result.modifiedCount} listing owner(s) to provider`);
      }
    }
  } catch (err) {
    console.error('[migrations] Failed', err.message);
  }
}
