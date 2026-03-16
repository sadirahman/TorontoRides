const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
    id: {
        type: String,
        required: true,
        unique: true
    },
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    vehicle: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Vehicle',
        required: true
    },
    vehicleDetails: {
        id: String,
        name: String,
        make: String,
        model: String,
        pricePerDay: Number
    },
    pickupDate: {
        type: Date,
        required: [true, 'Pickup date is required']
    },
    pickupTime: {
        type: String,
        required: [true, 'Pickup time is required']
    },
    pickupLocation: {
        type: String,
        required: [true, 'Pickup location is required']
    },
    returnDate: {
        type: Date,
        required: [true, 'Return date is required']
    },
    returnTime: {
        type: String,
        required: [true, 'Return time is required']
    },
    returnLocation: {
        type: String,
        required: [true, 'Return location is required']
    },
    firstName: {
        type: String,
        required: [true, 'First name is required']
    },
    lastName: {
        type: String,
        required: [true, 'Last name is required']
    },
    email: {
        type: String,
        required: [true, 'Email is required'],
        match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email']
    },
    phone: {
        type: String,
        required: [true, 'Phone number is required']
    },
    licenseNumber: {
        type: String,
        required: [true, 'License number is required']
    },
    addOns: {
        gps: {
            type: Boolean,
            default: false
        },
        insurance: {
            type: Boolean,
            default: false
        },
        childSeat: {
            type: Boolean,
            default: false
        },
        extraDriver: {
            type: Boolean,
            default: false
        }
    },
    pricing: {
        subtotal: {
            type: Number,
            required: true
        },
        addOnsTotal: {
            type: Number,
            default: 0
        },
        taxes: {
            type: Number,
            required: true
        },
        total: {
            type: Number,
            required: true
        }
    },
    status: {
        type: String,
        enum: ['pending', 'confirmed', 'active', 'completed', 'cancelled'],
        default: 'confirmed'
    },
    specialRequests: {
        type: String,
        maxlength: 500
    },
    bookingDate: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: true
});

// Indexes for efficient queries
bookingSchema.index({ user: 1, bookingDate: -1 });
bookingSchema.index({ vehicle: 1, pickupDate: 1, returnDate: 1 });
bookingSchema.index({ status: 1 });
bookingSchema.index({ email: 1 });

// Check for booking conflicts
bookingSchema.statics.checkAvailability = async function(vehicleId, pickupDate, returnDate, excludeBookingId = null) {
    const query = {
        vehicle: vehicleId,
        status: { $in: ['pending', 'confirmed', 'active'] },
        $or: [
            {
                pickupDate: { $lte: returnDate },
                returnDate: { $gte: pickupDate }
            }
        ]
    };
    
    if (excludeBookingId) {
        query._id = { $ne: excludeBookingId };
    }
    
    const conflictingBooking = await this.findOne(query);
    return !conflictingBooking;
};

module.exports = mongoose.model('Booking', bookingSchema);
