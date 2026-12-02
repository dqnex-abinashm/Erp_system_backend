const service = require('./purchase.service');


async function createPurchaseOrder(req, res, next) {
    try {

        console.log(
            'Create Purchase Order Request:',
            req.body
        );

        const data =
            await service.createPurchaseOrder(req.body);

        res.status(201).json({
            success: true,
            message: 'Purchase order created successfully',
            data
        });

    } catch (error) {

        console.error(
            'Create Purchase Order Controller Error:',
            error
        );

        next(error);
    }
}


async function getNextPurchaseOrderNumber(req, res, next) {
    try {
        const purchaseOrderNumber = await service.getNextPurchaseOrderNumber();
        res.status(200).json({
            success: true,
            message: 'Next purchase order number generated',
            data: { purchaseOrderNumber }
        });
    } catch (error) {
        next(error);
    }
}

async function getAllPurchaseOrders(req, res, next) {
    try {
        const data = await service.getAllPurchaseOrders();
        res.status(200).json({
            success: true,
            message: 'Purchase orders fetched successfully',
            data
        });
    } catch (error) {
        next(error);
    }
}

async function getPurchaseOrderById(req, res, next) {
    try {
        const { id } = req.params;
        const data = await service.getPurchaseOrderById(id);

        if (!data) {
            return res.status(404).json({
                success: false,
                message: 'Purchase order not found'
            });
        }

        res.status(200).json({
            success: true,
            message: 'Purchase order fetched successfully',
            data
        });
    } catch (error) {
        next(error);
    }
}

async function getReelSpecifications(req, res, next) {
    try {
        const data = await service.getReelSpecifications();
        res.status(200).json({
            success: true,
            message: 'Reel specifications fetched successfully',
            data
        });
    } catch (error) {
        next(error);
    }
}

module.exports = {
    createPurchaseOrder,
    getNextPurchaseOrderNumber,
    getAllPurchaseOrders,
    getPurchaseOrderById,
    getReelSpecifications
};