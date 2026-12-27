require('dotenv').config();

const express = require('express');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const connectDB = require('./db');
const User = require('./models/User');
const Product = require('./models/Product');
const farmerOnly = require('./auth');
const orderRoutes = require('./orders'); // the orders.js file

const app = express();
const PORT = 3000;

app.use(express.static(path.join(__dirname, '../frontend')));
app.use(express.json());

// Register
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password, role } = req.body;

    if (!name || !email || !password || password.length < 8) {
      return res.status(400).json({ message: 'Fill all fields. Password needs 8+ characters.' });
    }
    if (role !== 'farmer' && role !== 'buyer') {
      return res.status(400).json({ message: 'Choose farmer or buyer' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    await User.create({ name, email, passwordHash, role });

    res.status(201).json({ message: 'Registration successful' });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'Email already registered' });
    }
    console.error(error);
    res.status(500).json({ message: 'Something went wrong' });
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ message: 'Enter email and password' });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    const match = user && await bcrypt.compare(password, user.passwordHash);

    if (!match) {
      return res.status(401).json({ message: 'Wrong email or password' });
    }

    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    );

    res.json({ message: `Welcome ${user.name} (${user.role})`, token });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Something went wrong' });
  }
});

// Add product (farmers only)
app.post('/api/products', farmerOnly, async (req, res) => {
  try {
    const { name, price, quantity, unit } = req.body;
    await Product.create({ name, price, quantity, unit, farmer: req.user.id });
    res.status(201).json({ message: 'Product added' });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: 'Check the product details' });
    }
    console.error(error);
    res.status(500).json({ message: 'Something went wrong' });
  }
});

// Show all products
app.get('/api/products', async (req, res) => {
  try {
    const products = await Product.find()
      .populate('farmer', 'name')
      .sort({ createdAt: -1 });
    res.json(products);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Could not load products' });
  }
});

// Orders: all /api/orders requests go to orders.js
app.use('/api/orders', orderRoutes);

connectDB()
  .then(() => {
    app.listen(PORT, (error) => {
      if (error) return console.error('Server did not start:', error.message);
      console.log(`Server started at http://localhost:${PORT}`);
    });
  })
  .catch(error => console.error('MongoDB connection failed:', error.message));