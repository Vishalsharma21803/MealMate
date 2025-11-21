import mongoose from 'mongoose';
import dotenv from 'dotenv';
import MenuItem from '../models/Product.js';

dotenv.config();

const run = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to DB');
    const res = await MenuItem.updateMany({ category: { $exists: false } }, { $set: { category: 'other' } });
    console.log('Updated documents:', res.modifiedCount || res.nModified || res.modified || res);
    process.exit(0);
  } catch (err) {
    console.error('Migration error:', err);
    process.exit(1);
  }
};

run();
