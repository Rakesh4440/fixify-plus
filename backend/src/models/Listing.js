import mongoose from 'mongoose';
const { Schema } = mongoose;

const reviewSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    rating: { type: Number, min: 1, max: 5, required: true },
    comment: { type: String, trim: true },
    isHidden: { type: Boolean, default: false }
  },
  { timestamps: true }
);

const listingSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    category: { type: String, required: true, trim: true },
    postedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    contactNumber: { type: String, required: true, trim: true },

    // flags
    isCommunityPosted: { type: Boolean, default: false },
    isVerified: { type: Boolean, default: false },

    // legacy freeform
    location: { type: String, trim: true },

    // explicit address fields (for filtering)
    state: { type: String, trim: true },
    city: { type: String, trim: true },
    area: { type: String, trim: true },
    pincode: { type: String, trim: true },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    coordinates: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point'
      },
      coordinates: {
        type: [Number],
        default: undefined
      }
    },

    // pricing / type
    price: { type: Number },
    type: { type: String, enum: ['service', 'rental'], required: true },

    // Service-specific
    serviceType: { type: String, trim: true },
    availability: { type: String, trim: true },

    // Rental-specific
    rentalDurationUnit: { type: String, enum: ['hour', 'day', 'week', 'month'] },
    itemCondition: { type: String, trim: true },

    // Reviews
    reviews: [reviewSchema],

    // Community endorsements (optional)
    endorsements: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    favoritesCount: { type: Number, default: 0 },
    viewsCount: { type: Number, default: 0 },
    reportsCount: { type: Number, default: 0 },

    // Cloudinary image fields
    photoPath: { type: String, trim: true },       // https URL to the image
    photoPublicId: { type: String, trim: true },    // cloudinary public_id (for future delete/replace)

    // Cached AI review summary (regenerated when the review count changes)
    aiSummary: {
      text: { type: String, default: '' },
      pros: [{ type: String }],
      cons: [{ type: String }],
      sentiment: { type: String, default: '' },
      reviewCount: { type: Number, default: 0 },
      generatedAt: { type: Date, default: null }
    }
  },
  { timestamps: true }
);

listingSchema.index({ coordinates: '2dsphere' });
listingSchema.index({ postedBy: 1, createdAt: -1 });
listingSchema.index({ type: 1, category: 1, createdAt: -1 });

function hasValidPointCoordinates(value) {
  return (
    value &&
    Array.isArray(value.coordinates) &&
    value.coordinates.length === 2 &&
    value.coordinates.every((item) => Number.isFinite(item))
  );
}

// Old production documents can contain `coordinates: { type: 'Point' }` with no
// numeric coordinate pair. That breaks any later save, including review updates.
// We auto-strip invalid geo data so reviews and other listing edits still work.
listingSchema.pre('save', function normalizeBrokenGeoFields(next) {
  const hasValidLatLng =
    Number.isFinite(this.latitude) &&
    Number.isFinite(this.longitude);

  if (hasValidLatLng) {
    this.coordinates = {
      type: 'Point',
      coordinates: [this.longitude, this.latitude]
    };
    return next();
  }

  if (!hasValidPointCoordinates(this.coordinates)) {
    this.latitude = null;
    this.longitude = null;
    this.coordinates = undefined;
  }

  next();
});

export default mongoose.model('Listing', listingSchema);
