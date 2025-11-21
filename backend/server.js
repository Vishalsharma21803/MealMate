import dotenv from 'dotenv';
dotenv.config();
import express from 'express';
import connectDB from './utils/db.js';
import cron from 'node-cron';
import Order from './models/Order.js';
import MenuItem from './models/Product.js';
import mongoose from 'mongoose';
import userRoutes from './routes/User.js';
import productRoutes from './routes/Product.js';
import ALLOWED_CATEGORIES from './config/categories.js';

import orderRoutes from './routes/Order.js';

import cors from 'cors';


const app = express();
const PORT = process.env.PORT || 5000;


app.use(express.json());
app.use(cors({
  origin: ['http://localhost:5173'],
  credentials: true,
}));

// Simple request logger for debugging
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.originalUrl}`);
  next();
});

connectDB();

// expose categories at a stable app-level route to avoid route ordering/module reload issues
app.get('/api/product/categories', (req, res) => {
  try {
    console.log('ALLOWED_CATEGORIES value:', ALLOWED_CATEGORIES);
    res.status(200).json({ success: true, categories: ALLOWED_CATEGORIES });
  } catch (err) {
    console.error('Error returning categories:', err);
    console.error(err.stack);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

// quick debug route
app.get('/api/debug/categories', (req, res) => {
  res.status(200).json({ ok: true, categories: ['main','side','other'] });
});

// alternate simple categories route to verify config loading
app.get('/categories-list', (req, res) => {
  try {
    console.log('categories-list handler hit, categories:', ALLOWED_CATEGORIES);
    res.status(200).json({ success: true, categories: ALLOWED_CATEGORIES });
  } catch (err) {
    console.error('Error in /categories-list:', err);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
});


app.use('/api/user', userRoutes);
app.use('/api/product', productRoutes);
app.use('/api/order', orderRoutes);

app.get('/', (req, res) => {
  res.send('Canteen Ordering System API');
});



cron.schedule('* * * * *', async () => {
  const now = new Date();
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const staleOrders = await Order.find({ status: 'pending', expiresAt: { $lt: now } }).session(session);
    for (const order of staleOrders) {
      for (const item of order.items) {
        const menuItem = await MenuItem.findById(item.itemId).session(session);
        if (menuItem) {
          menuItem.stock += item.quantity;
          await menuItem.save({ session });
        }
      }
      order.status = 'cancelled';
      order.cancelledAt = new Date();
      await order.save({ session });
    }
    await session.commitTransaction();
    session.endSession();
    if (staleOrders.length > 0) {
      console.log(`Auto-cancelled ${staleOrders.length} stale orders.`);
    }
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    console.error('Error in auto-cancel cron job:', error);
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
