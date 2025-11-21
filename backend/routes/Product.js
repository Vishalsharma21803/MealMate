import express from "express";
import {
  createProduct,
  deleteProduct,
  getAllProducts,
  getProductById,
  updateProduct,
  getCategories,
} from "../controllers/Product.js";
import { authenticate, authorizeAdmin } from '../middlewares/auth.js';
import multer from 'multer';
import { CloudinaryStorage } from 'multer-storage-cloudinary';
import cloudinary from '../utils/cloudinary.js';
import { body, query, param, validationResult } from 'express-validator';
import ALLOWED_CATEGORIES from '../config/categories.js';

const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'canteen-products',
    allowed_formats: ['jpg', 'png', 'jpeg'],
  },
});
const upload = multer({ storage });

const router = express.Router();

const runValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }
  next();
};

// Allow all users to view products
router.get(
  "/",
  [
    query('page').optional().isInt({ min: 1 }).withMessage('page must be >= 1'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('limit must be between 1 and 100'),
    query('category').optional().isIn(ALLOWED_CATEGORIES).withMessage('invalid category'),
  ],
  runValidation,
  getAllProducts
);
router.get("/:id", [param('id').isMongoId().withMessage('invalid id')], runValidation, getProductById);

// Restrict product write operations to admin only
router.post(
  "/",
  authenticate,
  authorizeAdmin,
  upload.single('image'),
  [
    body('name').exists().withMessage('name is required').bail().isString().trim().notEmpty(),
    body('price').exists().withMessage('price is required').bail().isFloat({ min: 0 }),
    body('stock').exists().withMessage('stock is required').bail().isInt({ min: 0 }),
    body('category').optional().isIn(ALLOWED_CATEGORIES).withMessage('invalid category'),
  ],
  runValidation,
  createProduct
);
router.put(
  "/:id",
  authenticate,
  authorizeAdmin,
  [
    param('id').isMongoId().withMessage('invalid id'),
    body('name').optional().isString().trim().notEmpty(),
    body('price').optional().isFloat({ min: 0 }),
    body('stock').optional().isInt({ min: 0 }),
    body('category').optional().isIn(ALLOWED_CATEGORIES).withMessage('invalid category'),
  ],
  runValidation,
  updateProduct
);
router.delete("/:id", authenticate, authorizeAdmin, deleteProduct);

export default router;
