const express = require('express');
const router = express.Router();
const Razorpay = require('razorpay');
const crypto = require('crypto');

const razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID || 'rzp_test_yETozO4vC4d4tQ',
    key_secret: process.env.RAZORPAY_KEY_SECRET || 'S8W2qC7s4I6D2kF6A3e5m4g2'
});

router.get('/key', (req, res) => {
    res.json({ key: process.env.RAZORPAY_KEY_ID || 'rzp_test_yETozO4vC4d4tQ' });
});

router.post('/create-order', async (req, res) => {
    try {
        const { amount, currency } = req.body;
        
        const options = {
            amount: Math.round(amount * 100), // Amount in paise
            currency: currency || "INR",
            receipt: `receipt_order_${Date.now()}`
        };
        
        const order = await razorpay.orders.create(options);
        res.json(order);
    } catch (error) {
        console.error('Razorpay create order error:', error);
        res.status(500).json({ message: "Failed to create order", error });
    }
});

router.post('/verify', async (req, res) => {
    try {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
        
        const sign = razorpay_order_id + "|" + razorpay_payment_id;
        const expectedSign = crypto
            .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET || 'S8W2qC7s4I6D2kF6A3e5m4g2')
            .update(sign.toString())
            .digest("hex");

        if (razorpay_signature === expectedSign) {
            return res.status(200).json({ message: "Payment verified successfully" });
        } else {
            return res.status(400).json({ message: "Invalid signature sent!" });
        }
    } catch (error) {
        console.error('Razorpay verify error:', error);
        res.status(500).json({ message: "Internal Server Error!" });
    }
});

module.exports = router;
