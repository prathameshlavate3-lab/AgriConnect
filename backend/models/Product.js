const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  price: { type: Number, required: true, min: 1 },
  quantity: { type: Number, required: true, min: 1 },
  unit: { type: String, enum: ['kg', 'quintal'], required: true },
  farmer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

module.exports = mongoose.model('Product', productSchema);