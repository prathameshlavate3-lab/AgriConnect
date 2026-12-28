const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const Product = require('./models/Product');
const Order = require('./models/Order');
const farmerOnly = require('./auth');

const router = express.Router(); // must come before any router.something
// Farmer: undo an accepted or rejected order
router.patch('/:id/undo', farmerOnly, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid request' });
    }

    // 1. Set it back to pending (this returns the order as it was before)
    const productIds = await Product.find({ farmer: req.user.id }).distinct('_id');
    const order = await Order.findOneAndUpdate(
      { _id: req.params.id, product: { $in: productIds }, status: { $in: ['accepted', 'rejected'] } },
      { status: 'pending' }
    );
    if (!order) return res.status(404).json({ message: 'Order not found' });

    // 2. Only a rejected order had returned its stock, so take it out again
    if (order.status === 'rejected') {
      const product = await Product.findOneAndUpdate(
        { _id: order.product, quantity: { $gte: order.quantity } },
        { $inc: { quantity: -order.quantity } }
      );
      if (!product) {
        await Order.findByIdAndUpdate(order._id, { status: 'rejected' });
        return res.status(400).json({ message: 'Not enough stock to undo' });
      }
    }

    res.json({ message: 'Order is pending again' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Something went wrong' });
  }
});

// Reads the token; returns null if not logged in
function getUser(req) {
  try {
    return jwt.verify(req.headers.authorization?.split(' ')[1], process.env.JWT_SECRET);
  } catch {
    return null;
  }
}

// Buyer: place an order
router.post('/', async (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ message: 'Please login first' });
  if (user.role !== 'buyer') return res.status(403).json({ message: 'Only buyers can order' });

  try {
    const { productId, quantity } = req.body;
    if (!mongoose.isValidObjectId(productId) || !Number.isInteger(quantity) || quantity < 1) {
      return res.status(400).json({ message: 'Enter a valid quantity' });
    }
    const product = await Product.findOneAndUpdate(
      { _id: productId, quantity: { $gte: quantity } },
      { $inc: { quantity: -quantity } }
    );
    if (!product) return res.status(400).json({ message: 'Not enough stock' });

    await Order.create({ product: productId, buyer: user.id, quantity, totalPrice: product.price * quantity });
    res.status(201).json({ message: 'Order placed' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Something went wrong' });
  }
});

// Buyer: my orders
router.get('/my', async (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ message: 'Please login first' });

  try {
    const orders = await Order.find({ buyer: user.id })
      .populate('product', 'name unit')
      .sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Could not load orders' });
  }
});

// Farmer: orders for my crops
router.get('/farmer', farmerOnly, async (req, res) => {
  try {
    const productIds = await Product.find({ farmer: req.user.id }).distinct('_id');
    const orders = await Order.find({ product: { $in: productIds } })
      .populate('product', 'name unit')
      .populate('buyer', 'name')
      .sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Could not load orders' });
  }
});

// Farmer: accept or reject
router.patch('/:id', farmerOnly, async (req, res) => {
  try {
    const { status } = req.body;
    if (!['accepted', 'rejected'].includes(status) || !mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid request' });
    }
    const productIds = await Product.find({ farmer: req.user.id }).distinct('_id');
    const order = await Order.findOneAndUpdate(
      { _id: req.params.id, product: { $in: productIds }, status: 'pending' },
      { status }
    );
    if (!order) return res.status(404).json({ message: 'Pending order not found' });

    if (status === 'rejected') {
      await Product.findByIdAndUpdate(order.product, { $inc: { quantity: order.quantity } });
    }
    res.json({ message: `Order ${status}` });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Something went wrong' });
  }
});

module.exports = router;