const Razorpay = require('razorpay');
const crypto = require('crypto');
const mongoose = require('mongoose');
const Product = require('../models/Product');

const getRazorpay = () => {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    throw new Error('Razorpay keys are not configured on the server');
  }

  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET
  });
};

const createOrder = async (req, res) => {
  try {
    const rawItems = Array.isArray(req.body.items) ? req.body.items : [];

    if (rawItems.length === 0) {
      return res.status(400).json({ message: 'Cart is empty' });
    }

    const quantities = new Map();

    for (const item of rawItems) {
      const productId = String(item.productId || '');
      const qty = Number(item.qty);

      if (!mongoose.Types.ObjectId.isValid(productId) || !Number.isInteger(qty) || qty <= 0) {
        return res.status(400).json({ message: 'Invalid product or quantity' });
      }

      quantities.set(productId, (quantities.get(productId) || 0) + qty);
    }

    const products = await Product.find({
      _id: { $in: [...quantities.keys()] }
    }).lean();

    if (products.length !== quantities.size) {
      return res.status(400).json({ message: 'One or more products no longer exist' });
    }

    const items = [];
    let totalAmount = 0;

    for (const product of products) {
      const qty = quantities.get(String(product._id));

      if (product.stock < qty) {
        return res.status(400).json({
          message: `${product.name} has only ${product.stock} item(s) in stock`
        });
      }

      items.push({
        productId: product._id,
        qty,
        price: product.price
      });

      totalAmount += product.price * qty;
    }

    totalAmount = Number(totalAmount.toFixed(2));
    const amountInPaise = Math.round(totalAmount * 100);

    const razorpay = getRazorpay();
    const order = await razorpay.orders.create({
      amount: amountInPaise,
      currency: 'INR',
      receipt: `shopnest_${req.user._id}_${Date.now()}`
    });

    return res.status(201).json({
      id: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: process.env.RAZORPAY_KEY_ID,
      totalAmount,
      items
    });
  } catch (error) {
    console.error('Create Razorpay order error:', error);
    return res.status(500).json({ message: error.message });
  }
};

const verifyPayment = async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ message: 'Incomplete Razorpay payment data' });
    }

    const expectedSign = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    const isValid =
      expectedSign.length === razorpay_signature.length &&
      crypto.timingSafeEqual(
        Buffer.from(expectedSign),
        Buffer.from(razorpay_signature)
      );

    if (!isValid) {
      return res.status(400).json({ message: 'Invalid payment signature' });
    }

    return res.status(200).json({
      verified: true,
      message: 'Payment signature verified successfully'
    });
  } catch (error) {
    console.error('Verify payment error:', error);
    return res.status(500).json({ message: error.message });
  }
};

module.exports = { createOrder, verifyPayment };
