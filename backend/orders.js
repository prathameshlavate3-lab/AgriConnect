const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const Product = require('./models/Product');
const Order = require('./models/Order');

const router = express.Router();

// Place an order (this is POST /api/orders)
router.post('/', async (req, res) => {
  // 1. Check who is ordering
  let user;
  try {
    const token = req.headers.authorization?.split(' ')[1];
    user = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: 'Please login first' });
  }

  if (user.role !== 'buyer') {
    return res.status(403).json({ message: 'Only buyers can order' });
  }

  try {
    const { productId, quantity } = req.body;

    if (!mongoose.isValidObjectId(productId) || !Number.isInteger(quantity) || quantity < 1) {
      return res.status(400).json({ message: 'Enter a valid quantity' });
    }

    // 2. Reduce the stock, only if there is enough
    const product = await Product.findOneAndUpdate(
      { _id: productId, quantity: { $gte: quantity } },
      { $inc: { quantity: -quantity } }
    );

    if (!product) {
      return res.status(400).json({ message: 'Not enough stock' });
    }

    // 3. Save the order
    await Order.create({
      product: productId,
      buyer: user.id,
      quantity,
      totalPrice: product.price * quantity
    });

    res.status(201).json({ message: 'Order placed' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Something went wrong' });
  }
});

module.exports = router;