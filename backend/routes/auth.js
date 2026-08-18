const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');

router.post('/register', authController.register);
router.post('/login', authController.login);
router.post('/send-otp', authController.sendOtp);
router.post('/verify-otp', authController.verifyOtp);
router.get('/mentors', authController.getMentors);
router.get('/:id', authController.getUserById);
router.put('/mentor/:id/profile', authController.updateMentorProfile);
router.put('/student/:id/profile', authController.updateStudentProfile);

module.exports = router;
