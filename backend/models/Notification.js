const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
    receiverId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    title: {
        type: String,
        required: true
    },
    body: {
        type: String,
        required: true
    },
    type: {
        type: String,
        enum: ['info', 'success', 'warning', 'error'],
        default: 'info'
    },
    read: {
        type: Boolean,
        default: false
    },
    mentorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    mentorName: {
        type: String
    }
}, { timestamps: true });

// Index for fast retrieval of user notifications
notificationSchema.index({ receiverId: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
