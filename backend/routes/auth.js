const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const { generateToken } = require('../middleware/auth');

// @route   POST /api/auth/signup
// @desc    Register a new user
// @access  Public
router.post('/signup', [
    body('fullname').trim().notEmpty().withMessage('Full name is required'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('phone').trim().notEmpty().withMessage('Phone number is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('accountType').isIn(['customer', 'business']).withMessage('Invalid account type'),
    body('businessname').if(body('accountType').equals('business')).notEmpty().withMessage('Business name is required for business accounts')
], async (req, res) => {
    try {
        // Validate request
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                status: 'error',
                errors: errors.array()
            });
        }
        
        const { fullname, email, phone, password, accountType, businessname } = req.body;
        
        // Check if user already exists
        const existingUser = await User.findOne({ email: email.toLowerCase() });
        if (existingUser) {
            return res.status(400).json({
                status: 'error',
                message: 'An account with this email already exists'
            });
        }
        
        // Create new user
        const user = await User.create({
            fullname,
            email: email.toLowerCase(),
            phone,
            password,
            accountType,
            businessname: accountType === 'business' ? businessname : null
        });
        
        // Generate token
        const token = generateToken(user._id);
        
        res.status(201).json({
            status: 'success',
            message: 'Account created successfully',
            data: {
                token,
                user: {
                    id: user._id,
                    fullname: user.fullname,
                    email: user.email,
                    accountType: user.accountType,
                    businessname: user.businessname
                }
            }
        });
    } catch (error) {
        console.error('Signup error:', error);
        res.status(500).json({
            status: 'error',
            message: 'Error creating account'
        });
    }
});

// @route   POST /api/auth/signin
// @desc    Sign in user
// @access  Public
router.post('/signin', [
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required')
], async (req, res) => {
    try {
        // Validate request
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                status: 'error',
                errors: errors.array()
            });
        }
        
        const { email, password } = req.body;
        
        // Check if user exists
        const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
        if (!user) {
            return res.status(401).json({
                status: 'error',
                message: 'Invalid email or password'
            });
        }
        
        // Check if user is active
        if (!user.isActive) {
            return res.status(401).json({
                status: 'error',
                message: 'Account is inactive'
            });
        }
        
        // Verify password
        const isPasswordValid = await user.comparePassword(password);
        if (!isPasswordValid) {
            return res.status(401).json({
                status: 'error',
                message: 'Invalid email or password'
            });
        }
        
        // Update last login
        user.lastLogin = new Date();
        await user.save();
        
        // Generate token
        const token = generateToken(user._id);
        
        res.json({
            status: 'success',
            message: 'Sign in successful',
            data: {
                token,
                user: {
                    id: user._id,
                    fullname: user.fullname,
                    email: user.email,
                    accountType: user.accountType,
                    businessname: user.businessname,
                    lastLogin: user.lastLogin
                }
            }
        });
    } catch (error) {
        console.error('Signin error:', error);
        res.status(500).json({
            status: 'error',
            message: 'Error signing in'
        });
    }
});

module.exports = router;
