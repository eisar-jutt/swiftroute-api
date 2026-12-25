const router = require('express').Router();
const c = require('../controllers/adminController');
const validate = require('../middleware/validate');
const { protect, authorize } = require('../middleware/authMiddleware');
const s = require('../utils/schemas');

router.param('id', validate.objectId);
router.use(protect, authorize('admin'));

router.get('/stats', c.getStats);
router.get('/shipments', validate(s.allShipmentsQuery, 'query'), c.getAllShipments);
router.patch('/shipments/:id/status', validate(s.updateStatus), c.updateStatus);
router.patch('/shipments/:id/assign-rider', validate(s.assignRider), c.assignRider);
router.patch('/shipments/:id/settle-cod', c.settleCod);
router.delete('/shipments/:id', c.deleteShipment);
router.post('/riders', validate(s.createRider), c.createRider);
router.get('/riders', c.getRiders);

module.exports = router;
