const router = require('express').Router();
const c = require('../controllers/shipmentController');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/authMiddleware');
const s = require('../utils/schemas');

router.param('id', validate.objectId);

router.get('/track/:trackingId', c.trackShipment); // public

router.use(protect);
router.post('/', validate(s.createShipment), c.createShipment);
router.get('/my-shipments', validate(s.myShipmentsQuery, 'query'), c.getMyShipments);
router.patch('/:id/cancel', c.cancelShipment);
router.get('/:id/otp', c.getDeliveryOtp);

module.exports = router;
