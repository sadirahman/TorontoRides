const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { protect, restrictTo } = require('../middleware/auth');
const Booking = require('../models/Booking');
const Vehicle = require('../models/Vehicle');

// @route   GET /api/bookings
// @desc    Get all bookings for current user
// @access  Private
router.get('/', protect, async (req, res) => {
    try {
        const { status } = req.query;
        
        const filter = {};
        
        if (req.user.accountType === 'customer') {
            // Customers see their own bookings
            filter.user = req.user._id;
        } else if (req.user.accountType === 'business') {
            // Business users see bookings for their vehicles
            const businessVehicles = await Vehicle.find({ businessOwner: req.user._id });
            const vehicleIds = businessVehicles.map(v => v._id);
            filter.vehicle = { $in: vehicleIds };
        }
        
        if (status) {
            filter.status = status;
        }
        
        const bookings = await Booking.find(filter)
            .populate('vehicle', 'name make model pricePerDay image')
            .populate('user', 'fullname email phone')
            .sort({ bookingDate: -1 });
        
        res.json({
            status: 'success',
            results: bookings.length,
            data: { bookings }
        });
    } catch (error) {
        console.error('Get bookings error:', error);
        res.status(500).json({
            status: 'error',
            message: 'Error fetching bookings'
        });
    }
});

// @route   GET /api/bookings/:id
// @desc    Get single booking by ID
// @access  Private
router.get('/:id', protect, async (req, res) => {
    try {
        const booking = await Booking.findOne({ id: req.params.id })
            .populate('vehicle', 'name make model pricePerDay image')
            .populate('user', 'fullname email phone');
        
        if (!booking) {
            return res.status(404).json({
                status: 'error',
                message: 'Booking not found'
            });
        }
        
        // Check authorization
        const isOwner = booking.user._id.toString() === req.user._id.toString();
        const isVehicleOwner = booking.vehicle.businessOwner && 
                               booking.vehicle.businessOwner.toString() === req.user._id.toString();
        
        if (!isOwner && !isVehicleOwner) {
            return res.status(403).json({
                status: 'error',
                message: 'Not authorized to view this booking'
            });
        }
        
        res.json({
            status: 'success',
            data: { booking }
        });
    } catch (error) {
        console.error('Get booking error:', error);
        res.status(500).json({
            status: 'error',
            message: 'Error fetching booking'
        });
    }
});

// @route   POST /api/bookings
// @desc    Create new booking
// @access  Private
router.post('/', [
    protect,
    body('vehicleId').notEmpty().withMessage('Vehicle ID is required'),
    body('pickupDate').isISO8601().withMessage('Valid pickup date is required'),
    body('pickupTime').notEmpty().withMessage('Pickup time is required'),
    body('pickupLocation').notEmpty().withMessage('Pickup location is required'),
    body('returnDate').isISO8601().withMessage('Valid return date is required'),
    body('returnTime').notEmpty().withMessage('Return time is required'),
    body('returnLocation').notEmpty().withMessage('Return location is required'),
    body('firstName').trim().notEmpty().withMessage('First name is required'),
    body('lastName').trim().notEmpty().withMessage('Last name is required'),
    body('email').isEmail().withMessage('Valid email is required'),
    body('phone').notEmpty().withMessage('Phone is required'),
    body('licenseNumber').notEmpty().withMessage('License number is required'),
    body('pricing.total').isFloat({ min: 0 }).withMessage('Valid total is required')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                status: 'error',
                errors: errors.array()
            });
        }
        
        const { vehicleId, pickupDate, returnDate, ...bookingData } = req.body;
        
        // Find vehicle
        const vehicle = await Vehicle.findOne({ id: vehicleId });
        if (!vehicle) {
            return res.status(404).json({
                status: 'error',
                message: 'Vehicle not found'
            });
        }
        
        if (!vehicle.isAvailable) {
            return res.status(400).json({
                status: 'error',
                message: 'Vehicle is not available'
            });
        }
        
        // Check availability for dates
        const isAvailable = await Booking.checkAvailability(
            vehicle._id,
            new Date(pickupDate),
            new Date(returnDate)
        );
        
        if (!isAvailable) {
            return res.status(400).json({
                status: 'error',
                message: 'Vehicle is not available for the selected dates'
            });
        }
        
        // Validate return date is after pickup date
        if (new Date(returnDate) <= new Date(pickupDate)) {
            return res.status(400).json({
                status: 'error',
                message: 'Return date must be after pickup date'
            });
        }
        
        // Create booking
        const booking = await Booking.create({
            id: `booking_${Date.now()}`,
            user: req.user._id,
            vehicle: vehicle._id,
            vehicleDetails: {
                id: vehicle.id,
                name: vehicle.name,
                make: vehicle.make,
                model: vehicle.model,
                pricePerDay: vehicle.pricePerDay
            },
            pickupDate: new Date(pickupDate),
            returnDate: new Date(returnDate),
            ...bookingData
        });
        
        await booking.populate('vehicle', 'name make model pricePerDay image');
        
        res.status(201).json({
            status: 'success',
            message: 'Booking created successfully',
            data: { booking }
        });
    } catch (error) {
        console.error('Create booking error:', error);
        res.status(500).json({
            status: 'error',
            message: 'Error creating booking'
        });
    }
});

// @route   PUT /api/bookings/:id/status
// @desc    Update booking status
// @access  Private (Business or booking owner)
router.put('/:id/status', protect, [
    body('status').isIn(['pending', 'confirmed', 'active', 'completed', 'cancelled'])
        .withMessage('Invalid status')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                status: 'error',
                errors: errors.array()
            });
        }
        
        const booking = await Booking.findOne({ id: req.params.id }).populate('vehicle');
        
        if (!booking) {
            return res.status(404).json({
                status: 'error',
                message: 'Booking not found'
            });
        }
        
        // Check authorization
        const isOwner = booking.user.toString() === req.user._id.toString();
        const isVehicleOwner = booking.vehicle.businessOwner && 
                               booking.vehicle.businessOwner.toString() === req.user._id.toString();
        
        if (!isOwner && !isVehicleOwner) {
            return res.status(403).json({
                status: 'error',
                message: 'Not authorized to update this booking'
            });
        }
        
        booking.status = req.body.status;
        await booking.save();
        
        res.json({
            status: 'success',
            message: 'Booking status updated successfully',
            data: { booking }
        });
    } catch (error) {
        console.error('Update booking status error:', error);
        res.status(500).json({
            status: 'error',
            message: 'Error updating booking status'
        });
    }
});

// @route   DELETE /api/bookings/:id
// @desc    Cancel/delete booking
// @access  Private
router.delete('/:id', protect, async (req, res) => {
    try {
        const booking = await Booking.findOne({ id: req.params.id });
        
        if (!booking) {
            return res.status(404).json({
                status: 'error',
                message: 'Booking not found'
            });
        }
        
        // Check authorization - only booking owner can delete
        if (booking.user.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                status: 'error',
                message: 'Not authorized to delete this booking'
            });
        }
        
        // Check if booking can be cancelled (e.g., not already completed)
        if (booking.status === 'completed') {
            return res.status(400).json({
                status: 'error',
                message: 'Cannot cancel completed booking'
            });
        }
        
        await Booking.findOneAndDelete({ id: req.params.id });
        
        res.json({
            status: 'success',
            message: 'Booking cancelled successfully'
        });
    } catch (error) {
        console.error('Delete booking error:', error);
        res.status(500).json({
            status: 'error',
            message: 'Error cancelling booking'
        });
    }
});

// @route   POST /api/bookings/check-availability
// @desc    Check if vehicle is available for dates
// @access  Public
router.post('/check-availability', [
    body('vehicleId').notEmpty().withMessage('Vehicle ID is required'),
    body('pickupDate').isISO8601().withMessage('Valid pickup date is required'),
    body('returnDate').isISO8601().withMessage('Valid return date is required')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                status: 'error',
                errors: errors.array()
            });
        }
        
        const { vehicleId, pickupDate, returnDate } = req.body;
        
        const vehicle = await Vehicle.findOne({ id: vehicleId });
        if (!vehicle) {
            return res.status(404).json({
                status: 'error',
                message: 'Vehicle not found'
            });
        }
        
        const isAvailable = await Booking.checkAvailability(
            vehicle._id,
            new Date(pickupDate),
            new Date(returnDate)
        );
        
        res.json({
            status: 'success',
            data: {
                available: isAvailable,
                vehicleId,
                pickupDate,
                returnDate
            }
        });
    } catch (error) {
        console.error('Check availability error:', error);
        res.status(500).json({
            status: 'error',
            message: 'Error checking availability'
        });
    }
});

module.exports = router;
