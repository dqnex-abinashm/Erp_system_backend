const express = require('express');
const router = express.Router();
const authController = require('./auth.controller');

router.post('/login', authController.login);
router.post('/verify-otp', authController.verifyOtp);
router.post('/resend-otp', authController.resendOtp);
router.post('/logout', authController.logout);
router.get('/me', authController.getMe);
router.get('/setup-password/verify', authController.verifySetupToken);
router.post('/setup-password', authController.setupPassword);

module.exports = router;
