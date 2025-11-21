import express from 'express';
import { signup, login } from '../controllers/User.js';
import { body, validationResult } from 'express-validator';

const router = express.Router();

const runValidation = (req, res, next) => {
	const errors = validationResult(req);
	if (!errors.isEmpty()) {
		return res.status(400).json({ success: false, errors: errors.array() });
	}
	next();
};

router.post(
	'/signup',
	[
		body('name').exists().withMessage('name is required').bail().isString().trim().notEmpty(),
		body('email').exists().withMessage('email is required').bail().isEmail().normalizeEmail(),
		body('password').exists().withMessage('password is required').bail().isLength({ min: 6 }).withMessage('password must be at least 6 chars'),
		body('role').optional().isIn(['user', 'admin']).withMessage('invalid role'),
	],
	runValidation,
	signup
);

router.post(
	'/login',
	[
		body('email').exists().withMessage('email is required').bail().isEmail().normalizeEmail(),
		body('password').exists().withMessage('password is required'),
	],
	runValidation,
	login
);

export default router;
