const router = require('express').Router();
const { rateLimit } = require('express-rate-limit');
const c = require('../controllers/authController');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/authMiddleware');
const s = require('../utils/schemas');

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  message: { success: false, message: 'Too many attempts, try again later' },
});

router.post('/register', limiter, validate(s.register), c.register);
router.post('/login', limiter, validate(s.login), c.login);
router.get('/me', protect, c.getMe);

module.exports = router;
