const pool = require('../../../config/database');

const repository = require('./purchase.repository');


// =====================================================
// CREATE PURCHASE ORDER
// =====================================================

const PO_NO_RE = /^PO-\d{6}$/;

const isDuplicateError = (e) =>
    Boolean(e) && (e.code === 'ER_DUP_ENTRY' || e.errno === 1062 || /duplicate/i.test(e.message || ''));

async function getNextPurchaseOrderNumber() {
    return await repository.getNextPurchaseOrderNumber();
}

async function createPurchaseOrder(data) {

    const client = await pool.connect();

    try {

        // Up to 5 attempts: if two orders are created at the same moment and the
        // number is already taken, the next free number is used.
        for (let attempt = 0; attempt < 5; attempt++) {

            try {

                await client.query('BEGIN');

                // Use the number shown on the form on the first try (if valid);
                // otherwise generate the next free number.
                const purchaseOrderNumber =
                    attempt === 0 && PO_NO_RE.test(String(data.purchase_order_number || ''))
                        ? data.purchase_order_number
                        : await repository.getNextPurchaseOrderNumber(client);

                const purchaseOrder =
                    await repository.createPurchaseOrder(
                        client,
                        { ...data, purchase_order_number: purchaseOrderNumber }
                    );

                const items = Array.isArray(data.items)
                    ? data.items
                    : [];

                const createdItems = [];

                for (const item of items) {

                    const itemData = {
                        purchase_order_id: purchaseOrder.purchase_order_id,
                        reel_id: item.reel_id ?? null,
                        reel_spec: item.reel_spec ?? null,
                        reel_description: item.reel_description ?? null,
                        paper_type: item.paper_type ?? null,
                        paper_gsm: item.paper_gsm ?? null,
                        reel_width: item.reel_width ?? null,
                        reel_bf: item.reel_bf ?? null,
                        quantity: item.quantity ?? 0,
                        unit_rate: item.unit_rate ?? 0,
                        total_amount: item.total_amount ?? 0,
                        remarks: item.remarks ?? null,
                        created_by: data.created_by ?? null
                    };

                    const createdItem =
                        await repository.createPurchaseOrderItem(
                            client,
                            itemData
                        );

                    createdItems.push(createdItem);
                }

                await client.query('COMMIT');

                return {
                    purchase_order: purchaseOrder,
                    items: createdItems
                };

            } catch (innerError) {

                await client.query('ROLLBACK');

                if (isDuplicateError(innerError) && attempt < 4) {
                    continue;
                }

                throw innerError;
            }
        }

    } catch (error) {

        console.error(
            'Create Purchase Order Service Error:',
            error
        );

        throw error;

    } finally {

        client.release();
    }
}


// =====================================================
// GET ALL PURCHASE ORDERS
// =====================================================

async function getAllPurchaseOrders() {

    return await repository.getAllPurchaseOrders();

}


// =====================================================
// GET PURCHASE ORDER BY ID
// =====================================================

async function getPurchaseOrderById(id) {

    return await repository.getPurchaseOrderById(id);

}

async function getReelSpecifications() {
    return await repository.getReelSpecifications();
}



// =====================================================
// EXPORT
// =====================================================

module.exports = {

    createPurchaseOrder,
    getNextPurchaseOrderNumber,
    getAllPurchaseOrders,
    getPurchaseOrderById,
    getReelSpecifications

};