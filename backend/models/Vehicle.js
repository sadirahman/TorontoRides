const mongoose = require('mongoose');

const vehicleSchema = new mongoose.Schema({
    id: {
        type: String,
        required: true,
        unique: true
    },
    name: {
        type: String,
        required: [true, 'Vehicle name is required']
    },
    make: {
        type: String,
        required: [true, 'Vehicle make is required']
    },
    model: {
        type: String,
        required: [true, 'Vehicle model is required']
    },
    year: {
        type: Number,
        required: [true, 'Vehicle year is required']
    },
    category: {
        type: String,
        enum: ['sedan', 'suv', 'luxury', 'electric', 'van', 'truck', 'sports'],
        required: true
    },
    transmission: {
        type: String,
        enum: ['automatic', 'manual'],
        default: 'automatic'
    },
    seats: {
        type: Number,
        required: true,
        min: 2,
        max: 15
    },
    pricePerDay: {
        type: Number,
        required: [true, 'Price per day is required'],
        min: 0
    },
    image: {
        type: String,
        required: true
    },
    features: [{
        type: String
    }],
    isAvailable: {
        type: Boolean,
        default: true
    },
    businessOwner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null
    },
    businessEmail: {
        type: String,
        default: null
    },
    location: {
        type: String,
        default: 'downtown'
    },
    mileage: {
        type: Number,
        default: 0
    },
    fuelType: {
        type: String,
        enum: ['gasoline', 'diesel', 'electric', 'hybrid'],
        default: 'gasoline'
    }
}, {
    timestamps: true
});

// Index for efficient queries
vehicleSchema.index({ category: 1, isAvailable: 1 });
vehicleSchema.index({ businessOwner: 1 });
vehicleSchema.index({ pricePerDay: 1 });

module.exports = mongoose.model('Vehicle', vehicleSchema);
