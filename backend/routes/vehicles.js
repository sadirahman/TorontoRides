const express = require('express');
const router = express.Router();
const { body, validationResult, query } = require('express-validator');
const { protect, restrictTo } = require('../middleware/auth');
const Vehicle = require('../models/Vehicle');

// @route   GET /api/vehicles
// @desc    Get all vehicles with filters
// @access  Public
router.get('/', [
    query('category').optional().isIn(['sedan', 'suv', 'luxury', 'electric', 'van', 'truck', 'sports']),
    query('transmission').optional().isIn(['automatic', 'manual']),
    query('minPrice').optional().isNumeric(),
    query('maxPrice').optional().isNumeric(),
    query('available').optional().isBoolean()
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                status: 'error',
                errors: errors.array()
            });
        }
        
        const { category, transmission, minPrice, maxPrice, available, search, make } = req.query;
        
        const filter = {};
        if (category) filter.category = category;
        if (transmission) filter.transmission = transmission;
        if (make) filter.make = new RegExp(make, 'i');
        if (available !== undefined) filter.isAvailable = available === 'true';
        if (minPrice || maxPrice) {
            filter.pricePerDay = {};
            if (minPrice) filter.pricePerDay.$gte = Number(minPrice);
            if (maxPrice) filter.pricePerDay.$lte = Number(maxPrice);
        }
        if (search) {
            filter.$or = [
                { name: new RegExp(search, 'i') },
                { make: new RegExp(search, 'i') },
                { model: new RegExp(search, 'i') }
            ];
        }
        
        const vehicles = await Vehicle.find(filter).sort({ pricePerDay: 1 });
        
        res.json({
            status: 'success',
            results: vehicles.length,
            data: { vehicles }
        });
    } catch (error) {
        console.error('Get vehicles error:', error);
        res.status(500).json({
            status: 'error',
            message: 'Error fetching vehicles'
        });
    }
});

// @route   GET /api/vehicles/:id
// @desc    Get single vehicle by ID
// @access  Public
router.get('/:id', async (req, res) => {
    try {
        const vehicle = await Vehicle.findOne({ id: req.params.id });
        
        if (!vehicle) {
            return res.status(404).json({
                status: 'error',
                message: 'Vehicle not found'
            });
        }
        
        res.json({
            status: 'success',
            data: { vehicle }
        });
    } catch (error) {
        console.error('Get vehicle error:', error);
        res.status(500).json({
            status: 'error',
            message: 'Error fetching vehicle'
        });
    }
});

// @route   POST /api/vehicles
// @desc    Create new vehicle (business users only)
// @access  Private (Business)
router.post('/', [
    protect,
    restrictTo('business'),
    body('id').notEmpty().withMessage('Vehicle ID is required'),
    body('name').notEmpty().withMessage('Vehicle name is required'),
    body('make').notEmpty().withMessage('Make is required'),
    body('model').notEmpty().withMessage('Model is required'),
    body('year').isInt({ min: 1900, max: 2030 }).withMessage('Valid year is required'),
    body('category').isIn(['sedan', 'suv', 'luxury', 'electric', 'van', 'truck', 'sports']),
    body('seats').isInt({ min: 2, max: 15 }).withMessage('Seats must be between 2 and 15'),
    body('pricePerDay').isFloat({ min: 0 }).withMessage('Valid price is required'),
    body('image').notEmpty().withMessage('Image URL is required')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                status: 'error',
                errors: errors.array()
            });
        }
        
        // Check if vehicle ID already exists
        const existingVehicle = await Vehicle.findOne({ id: req.body.id });
        if (existingVehicle) {
            return res.status(400).json({
                status: 'error',
                message: 'Vehicle with this ID already exists'
            });
        }
        
        const vehicleData = {
            ...req.body,
            businessOwner: req.user._id,
            businessEmail: req.user.email
        };
        
        const vehicle = await Vehicle.create(vehicleData);
        
        res.status(201).json({
            status: 'success',
            message: 'Vehicle created successfully',
            data: { vehicle }
        });
    } catch (error) {
        console.error('Create vehicle error:', error);
        res.status(500).json({
            status: 'error',
            message: 'Error creating vehicle'
        });
    }
});

// @route   PUT /api/vehicles/:id
// @desc    Update vehicle (business owner only)
// @access  Private (Business)
router.put('/:id', protect, restrictTo('business'), async (req, res) => {
    try {
        const vehicle = await Vehicle.findOne({ id: req.params.id });
        
        if (!vehicle) {
            return res.status(404).json({
                status: 'error',
                message: 'Vehicle not found'
            });
        }
        
        // Check if user owns this vehicle
        if (vehicle.businessOwner && vehicle.businessOwner.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                status: 'error',
                message: 'Not authorized to update this vehicle'
            });
        }
        
        const allowedUpdates = ['name', 'pricePerDay', 'isAvailable', 'features', 'location', 'mileage'];
        const updates = {};
        allowedUpdates.forEach(field => {
            if (req.body[field] !== undefined) {
                updates[field] = req.body[field];
            }
        });
        
        const updatedVehicle = await Vehicle.findOneAndUpdate(
            { id: req.params.id },
            updates,
            { new: true, runValidators: true }
        );
        
        res.json({
            status: 'success',
            message: 'Vehicle updated successfully',
            data: { vehicle: updatedVehicle }
        });
    } catch (error) {
        console.error('Update vehicle error:', error);
        res.status(500).json({
            status: 'error',
            message: 'Error updating vehicle'
        });
    }
});

// @route   DELETE /api/vehicles/:id
// @desc    Delete vehicle (business owner only)
// @access  Private (Business)
router.delete('/:id', protect, restrictTo('business'), async (req, res) => {
    try {
        const vehicle = await Vehicle.findOne({ id: req.params.id });
        
        if (!vehicle) {
            return res.status(404).json({
                status: 'error',
                message: 'Vehicle not found'
            });
        }
        
        // Check if user owns this vehicle
        if (vehicle.businessOwner && vehicle.businessOwner.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                status: 'error',
                message: 'Not authorized to delete this vehicle'
            });
        }
        
        await Vehicle.findOneAndDelete({ id: req.params.id });
        
        res.json({
            status: 'success',
            message: 'Vehicle deleted successfully'
        });
    } catch (error) {
        console.error('Delete vehicle error:', error);
        res.status(500).json({
            status: 'error',
            message: 'Error deleting vehicle'
        });
    }
});

// @route   GET /api/vehicles/business/my-vehicles
// @desc    Get vehicles owned by current business user
// @access  Private (Business)
router.get('/business/my-vehicles', protect, restrictTo('business'), async (req, res) => {
    try {
        const vehicles = await Vehicle.find({ businessOwner: req.user._id });
        
        res.json({
            status: 'success',
            results: vehicles.length,
            data: { vehicles }
        });
    } catch (error) {
        console.error('Get my vehicles error:', error);
        res.status(500).json({
            status: 'error',
            message: 'Error fetching vehicles'
        });
    }
});

module.exports = router;
