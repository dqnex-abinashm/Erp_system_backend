const express = require('express');
const router = express.Router();
const controller = require('./purchase.controller');

router.post(
    '/',
    controller.createPurchaseOrder
);

// Fixed paths must come BEFORE '/:id'
router.get('/next-number', controller.getNextPurchaseOrderNumber);
router.get('/reel-specifications', controller.getReelSpecifications);

router.get('/', controller.getAllPurchaseOrders);
router.get('/:id', controller.getPurchaseOrderById);

module.exports = router;
