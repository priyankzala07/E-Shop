const mongoose = require('mongoose');
const Razorpay = require('razorpay');
const Order = require('../models/Order');
const Product = require('../models/Product');
const sendEmail = require('../utils/sendEmail');

const getRazorpay = () => new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET
});

const normalizeItems = (items) => {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('No order items');
  }

  const quantities = new Map();

  for (const item of items) {
    const productId = String(item.productId || '');
    const qty = Number(item.qty);

    if (!mongoose.Types.ObjectId.isValid(productId) || !Number.isInteger(qty) || qty <= 0) {
      throw new Error('Invalid product or quantity');
    }

    quantities.set(productId, (quantities.get(productId) || 0) + qty);
  }

  return quantities;
};

const addOrderItems = async (req, res) => {
  const session = await mongoose.startSession();

  try {
    const { items, address, paymentId, razorpayOrderId } = req.body;

    if (!address || !address.fullName || !address.street || !address.city ||
        !address.postalCode || !address.country) {
      return res.status(400).json({ message: 'Complete shipping address is required' });
    }

    if (!paymentId || !razorpayOrderId) {
      return res.status(400).json({ message: 'Verified payment information is required' });
    }

    const existingOrder = await Order.findOne({ paymentId });
    if (existingOrder) {
      return res.status(200).json(existingOrder);
    }

    const quantities = normalizeItems(items);

    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
      return res.status(503).json({ message: 'Payment service is not configured' });
    }

    const razorpay = getRazorpay();
    const [razorpayOrder, razorpayPayment] = await Promise.all([
      razorpay.orders.fetch(razorpayOrderId),
      razorpay.payments.fetch(paymentId)
    ]);

    if (!razorpayOrder || razorpayOrder.status === 'failed') {
      return res.status(400).json({ message: 'Invalid Razorpay order' });
    }

    if (razorpayPayment.order_id !== razorpayOrderId) {
      return res.status(400).json({ message: 'Payment does not belong to this order' });
    }

    if (razorpayPayment.status !== 'captured') {
      return res.status(400).json({ message: 'Payment has not been captured' });
    }

    const products = await Product.find({
      _id: { $in: [...quantities.keys()] }
    }).lean();

    if (products.length !== quantities.size) {
      return res.status(400).json({ message: 'One or more products no longer exist' });
    }

    const orderItems = [];
    let totalAmount = 0;

    for (const product of products) {
      const qty = quantities.get(String(product._id));

      if (product.stock < qty) {
        return res.status(400).json({
          message: `${product.name} has only ${product.stock} item(s) in stock`
        });
      }

      orderItems.push({
        productId: product._id,
        qty,
        price: product.price
      });

      totalAmount += product.price * qty;
    }

    totalAmount = Number(totalAmount.toFixed(2));
    const expectedPaise = Math.round(totalAmount * 100);

    if (Number(razorpayOrder.amount) !== expectedPaise ||
        Number(razorpayPayment.amount) !== expectedPaise ||
        razorpayOrder.currency !== 'INR') {
      return res.status(400).json({
        message: 'Payment amount does not match the current cart total'
      });
    }

    session.startTransaction();

    for (const item of orderItems) {
      const updatedProduct = await Product.findOneAndUpdate(
        { _id: item.productId, stock: { $gte: item.qty } },
        { $inc: { stock: -item.qty } },
        { new: true, session }
      );

      if (!updatedProduct) {
        throw new Error('Stock changed while processing the order. Please try again.');
      }
    }

    const [createdOrder] = await Order.create([{
      userId: req.user._id,
      items: orderItems,
      totalAmount,
      address,
      paymentId,
      razorpayOrderId,
      status: 'Pending'
    }], { session });

    await session.commitTransaction();

    const message = `
      <h2>Order Confirmation</h2>
      <p>Hello ${req.user.name},</p>
      <p>Your order has been successfully placed.</p>
      <p>Order ID: <strong>${createdOrder._id}</strong></p>
      <p>Total Amount Paid: ₹${totalAmount.toFixed(2)}</p>
      <p>It will be shipped to: ${address.street}, ${address.city}</p>
      <p>Thank you for shopping with ShopNest!</p>
    `;

    const emailSent = await sendEmail({
      email: req.user.email,
      subject: 'ShopNest - Order Confirmation',
      message
    });

    return res.status(201).json({
      ...createdOrder.toObject(),
      emailSent
    });
  } catch (error) {
    if (session.inTransaction()) {
      await session.abortTransaction();
    }

    console.error('Create order error:', error);
    return res.status(500).json({ message: error.message });
  } finally {
    await session.endSession();
  }
};

const getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ userId: req.user._id }).sort({ createdAt: -1 });
    return res.json(orders);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const getOrders = async (req, res) => {
  try {
    const orders = await Order.find({})
      .populate('userId', 'name email')
      .sort({ createdAt: -1 });

    return res.json(orders);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const updateOrderStatus = async (req, res) => {
  try {
    const allowedStatuses = ['Pending', 'Shipped', 'Delivered'];
    const { status } = req.body;

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid order status' });
    }

    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    order.status = status;
    const updatedOrder = await order.save();

    return res.json(updatedOrder);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

module.exports = {
  addOrderItems,
  getMyOrders,
  getOrders,
  updateOrderStatus
};
