import express from 'express';
import {
  getAllOrders,
  createOrder,
  confirmPayment,
  confirmPickup,
  cancelOrder
} from '../controllers/Order.js';
import { authenticate } from '../middlewares/auth.js';
import { body, validationResult } from 'express-validator';

const router = express.Router();

const runValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }
  next();
};

router.get('/', authenticate, getAllOrders);

router.post(
  '/',
  authenticate,
  [
    body('userId').exists().withMessage('userId is required').bail().isMongoId().withMessage('invalid userId'),
    body('items').isArray({ min: 1 }).withMessage('items must be a non-empty array'),
    body('items.*.itemId').exists().withMessage('itemId is required').bail().isMongoId().withMessage('invalid itemId'),
    body('items.*.quantity').exists().withMessage('quantity is required').bail().isInt({ min: 1 }).withMessage('quantity must be >= 1'),
    body('items.*.price').exists().withMessage('price is required').bail().isFloat({ min: 0 }).withMessage('price must be >= 0'),
    body('items.*.name').optional().isString(),
  ],
  runValidation,
  createOrder
);

router.post(
  '/confirm-payment',
  authenticate,
  [body('orderId').exists().withMessage('orderId is required').bail().isMongoId().withMessage('invalid orderId')],
  runValidation,
  confirmPayment
);

router.post(
  '/confirm-pickup',
  authenticate,
  [body('orderId').exists().withMessage('orderId is required').bail().isMongoId().withMessage('invalid orderId')],
  runValidation,
  confirmPickup
);

router.post(
  '/cancel',
  authenticate,
  [body('orderId').exists().withMessage('orderId is required').bail().isMongoId().withMessage('invalid orderId')],
  runValidation,
  cancelOrder
);

export default router;
