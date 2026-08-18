const { User, Student, Mentor } = require('../models/User');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');

const otpStore = new Map();

exports.sendOtp = async (req, res) => {
    try {
        const { email } = req.body;
        if (!email) return res.status(400).json({ message: 'Email required' });

        // Check if user already exists
        const existingUser = await User.findOne({
            email: { $regex: new RegExp(`^${email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
        });
        if (existingUser) {
            return res.status(400).json({ message: 'Email is already registered. Please log in instead.' });
        }

        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        otpStore.set(email, { otp, expiresAt: Date.now() + 10 * 60 * 1000 });

        console.log(`[DEV OTP] OTP for ${email} is ${otp}`);

        if (process.env.EMAIL_USER && process.env.EMAIL_USER !== 'dummy@gmail.com') {
            const transporter = nodemailer.createTransport({
                host: 'smtp.gmail.com',
                port: 465,
                secure: true,
                auth: {
                    user: process.env.EMAIL_USER.trim(),
                    pass: process.env.EMAIL_PASS.trim()
                }
            });
            try {
                await transporter.sendMail({
                    from: `"Project Pilot" <${process.env.EMAIL_USER}>`,
                    to: email,
                    subject: 'Project Pilot - Registration OTP',
                    text: `Your OTP for registration is: ${otp}`
                });
                return res.status(200).json({ message: 'OTP sent successfully to your email' });
            } catch (mailError) {
                console.error('\n[EMAIL_ERROR] Nodemailer failed to send the email:');
                console.error(mailError.message);
                return res.status(500).json({
                    message: `Failed to send email. Error: ${mailError.message}`
                });
            }
        } else {
            console.log("No real EMAIL_USER configured. Generating a test email account...");
            try {
                const testAccount = await nodemailer.createTestAccount();
                const transporter = nodemailer.createTransport({
                    host: "smtp.ethereal.email",
                    port: 587,
                    secure: false,
                    auth: {
                        user: testAccount.user,
                        pass: testAccount.pass,
                    },
                });

                const info = await transporter.sendMail({
                    from: '"Project Pilot" <projectpilot@example.com>',
                    to: email,
                    subject: 'Project Pilot - Registration OTP',
                    text: `Your OTP for registration is: ${otp}`
                });

                const previewUrl = nodemailer.getTestMessageUrl(info);
                console.log("\n=========================================");
                console.log(`✉️  EMAIL SENT TO: ${email}`);
                console.log(`🔗 VIEW EMAIL HERE: ${previewUrl}`);
                console.log("=========================================\n");

                res.status(200).json({
                    message: 'OTP test email generated!',
                    devOtp: otp
                });
            } catch (etherealError) {
                console.error('Error with Ethereal email:', etherealError);
                return res.status(500).json({ message: 'Failed to generate test email account.' });
            }
        }
    } catch (err) {
        console.error('Error sending OTP:', err);
        const errorMsg = mongoose.connection.readyState !== 1 ? 'Database not connected.' : 'Failed to send OTP';
        res.status(500).json({ message: errorMsg, details: err.message });
    }
};

exports.verifyOtp = async (req, res) => {
    try {
        const { email, otp } = req.body;
        if (!email || !otp) return res.status(400).json({ message: 'Email and OTP required' });

        const record = otpStore.get(email);
        if (!record) return res.status(400).json({ message: 'No OTP requested or OTP has expired' });

        if (record.otp !== otp) return res.status(400).json({ message: 'Invalid OTP' });

        if (Date.now() > record.expiresAt) {
            otpStore.delete(email);
            return res.status(400).json({ message: 'OTP expired' });
        }

        res.status(200).json({ message: 'OTP verified successfully' });
    } catch (err) {
        console.error('Error verifying OTP:', err);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.register = async (req, res) => {
    try {
        const { email, password, role, name, ...otherData } = req.body;

        // Check if user exists (case-insensitive)
        let user = await User.findOne({
            email: { $regex: new RegExp(`^${email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
        });
        if (user) {
            return res.status(400).json({ message: 'User already exists' });
        }

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Create user based on role
        if (role === 'student') {
            if (!otherData.usn || !otherData.domain) {
                return res.status(400).json({
                    message: 'USN and domain are required for students'
                });
            }
            user = new Student({
                email,
                password: hashedPassword,
                role,
                name,
                usn: otherData.usn,
                domain: otherData.domain,
                specialization: otherData.specialization,
                year: otherData.year
            });
        } else if (role === 'mentor') {
            user = new Mentor({
                email,
                password: hashedPassword,
                role,
                name,
                maxStudents: otherData.maxStudents,
                summary: otherData.summary,
                shortDescription: otherData.shortDescription,
                projectsDone: otherData.projectsDone,
                expertise: otherData.expertise
            });
        } else {
            return res.status(400).json({ message: 'Invalid role' });
        }

        await user.save();

        // Create JWT
        const token = jwt.sign(
            { id: user._id, role: user.role },
            process.env.JWT_SECRET || 'Vishal@123',
            { expiresIn: '1d' }
        );

        res.status(201).json({
            token,
            user: {
                _id: user._id,
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                maxStudents: user.role === 'mentor' ? user.maxStudents : undefined
            }
        });

    } catch (err) {
        // Handle Duplicate Key Error (E11000)
        if (err.code === 11000) {
            const field = Object.keys(err.keyValue)[0];
            const value = err.keyValue[field];
            // Format the field name for better readability
            const formattedField = field === 'usn' ? 'USN' : field.charAt(0).toUpperCase() + field.slice(1);
            return res.status(400).json({
                message: `${formattedField} '${value}' already exists.`
            });
        }

        // Handle Mongoose Validation Errors
        if (err.name === 'ValidationError') {
            const messages = Object.values(err.errors).map(val => val.message);
            return res.status(400).json({ message: messages.join(', ') });
        }

        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.login = async (req, res) => {
    try {
        const { email, usn, password, role } = req.body;

        let user;
        if (role === 'student' && usn) {
            user = await User.findOne({
                usn: { $regex: new RegExp(`^${usn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
                role: 'student'
            });
        } else if (email) {
            user = await User.findOne({
                email: { $regex: new RegExp(`^${email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
            });
        } else {
            return res.status(400).json({ message: 'Email or USN is required' });
        }

        if (!user) {
            return res.status(400).json({ message: 'User not registered' });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(400).json({ message: 'Invalid credentials' });
        }

        // Role validation
        if (role && user.role !== role) {
            return res.status(403).json({
                message: `Access denied. You are trying to log in as a ${role}, but this account is registered as a ${user.role}.`
            });
        }

        const token = jwt.sign(
            { id: user._id, role: user.role },
            process.env.JWT_SECRET || 'Vishal@123',
            { expiresIn: '1d' }
        );

        res.json({
            token,
            user: {
                _id: user._id,
                id: user._id,
                name: user.name,
                email: user.email,
                usn: user.usn,
                role: user.role,
                maxStudents: user.role === 'mentor' ? user.maxStudents : undefined
            }
        });

    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.getMentors = async (req, res) => {
    try {
        const Project = require('../models/Project'); // Import project model dynamically
        const mentors = await Mentor.find({}, '-password').lean();

        // Compute active mentees for each mentor
        for (let mentor of mentors) {
            const activeCount = await Project.countDocuments({
                mentor: mentor._id,
                status: { $in: ['approved', 'in_progress'] }
            });
            mentor.currentStudents = activeCount;
            mentor.menteeCount = activeCount;
        }

        res.json(mentors);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.getUserById = async (req, res) => {
    try {
        const user = await User.findById(req.params.id, '-password');
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        res.json(user);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.updateMentorProfile = async (req, res) => {
    try {
        const { institution, department, experience, jobDescription, email, guidanceMode, feeAmount } = req.body;
        const mentor = await Mentor.findByIdAndUpdate(
            req.params.id,
            { institution, department, experience, jobDescription, email, guidanceMode, feeAmount },
            { new: true }
        );
        if (!mentor) {
            return res.status(404).json({ message: 'Mentor not found' });
        }
        res.json({ message: 'Profile updated successfully', mentor });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.updateStudentProfile = async (req, res) => {
    try {
        const { name, email, usn, domain, specialization, year } = req.body;
        const student = await Student.findByIdAndUpdate(
            req.params.id,
            { name, email, usn, domain, specialization, year },
            { new: true }
        );
        if (!student) {
            return res.status(404).json({ message: 'Student not found' });
        }
        res.json({ message: 'Profile updated successfully', student });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};
