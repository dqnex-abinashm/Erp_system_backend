const pool = require('../../../config/database');
const repository = require('./bill.repository');

// Use camelCase if present, otherwise snake_case
const pick = (obj, camel, snake) => obj?.[camel] ?? obj?.[snake];

function normalizeItem(item) {
    return {
        reelId: pick(item, 'reelId', 'reel_id'),
        reelSpec: pick(item, 'reelSpec', 'reel_spec'),
        reelDescription: pick(item, 'reelDescription', 'reel_description'),
        quantity: pick(item, 'quantity', 'quantity'),
        unitRate: pick(item, 'unitRate', 'unit_rate'),
        totalAmount: pick(item, 'totalAmount', 'total_amount'),
        remarks: pick(item, 'remarks', 'remarks')
    };
}

function normalizeBill(data) {
    const items = Array.isArray(data.items) ? data.items : [];

    return {
        // The final number is generated in createBill() when missing or already used
        billNumber: pick(data, 'billNumber', 'bill_number') || null,
        purchaseOrderId: pick(data, 'purchaseOrderId', 'purchase_order_id'),
        vendorId: pick(data, 'vendorId', 'vendor_id'),
        vendorCode: pick(data, 'vendorCode', 'vendor_code'),
        billingAddress: pick(data, 'billingAddress', 'billing_address'),
        shippingAddress: pick(data, 'shippingAddress', 'shipping_address'),
        billDate: pick(data, 'billDate', 'bill_date'),
        dueDate: pick(data, 'dueDate', 'due_date'),
        deliveryStatus: pick(data, 'deliveryStatus', 'delivery_status'),
        grnStatus: pick(data, 'grnStatus', 'grn_status'),
        itemCount: pick(data, 'itemCount', 'item_count') ?? items.length,
        itemTotal: pick(data, 'itemTotal', 'item_total'),
        gstRate: pick(data, 'gstRate', 'gst_rate'),
        gstAmount: pick(data, 'gstAmount', 'gst_amount'),
        discountRate: pick(data, 'discountRate', 'discount_rate'),
        discountAmount: pick(data, 'discountAmount', 'discount_amount'),
        totalAmount: pick(data, 'totalAmount', 'total_amount'),
        remarks: pick(data, 'remarks', 'remarks'),
        createdBy: pick(data, 'createdBy', 'created_by'),
        items: items.map(normalizeItem)
    };
}

const BILL_NO_RE = /^BILL-\d{6}$/;

const isDuplicateError = (e) =>
    Boolean(e) && (e.code === 'ER_DUP_ENTRY' || e.errno === 1062 || /duplicate/i.test(e.message || ''));

async function getNextBillNumber() {
    return await repository.getNextBillNumber();
}

async function getAllBills() {
    return await repository.getAllBills();
}

async function getBillById(billId) {
    return await repository.getBillById(billId);
}

async function createBill(rawData) {
    const billData = normalizeBill(rawData);
    const client = await pool.connect();

    // Turns an address object into readable text for the TEXT column
    const addressToText = (a) => {
        if (!a || typeof a !== 'object') return a || null;
        return [a.attention, a.street1, a.street2, a.city, a.state,
        a.country, a.zipCode, a.phone ? `Phone: ${a.phone}` : null]
            .filter(Boolean).join('\n');
    };

    try {
        // Fill missing fields from the purchase order
        const po = await repository.getPurchaseOrderById(
            billData.purchaseOrderId,
            client
        );

        if (po) {
            billData.vendorCode = billData.vendorCode || po.vendor_code;
            billData.billingAddress = addressToText(
                billData.billingAddress || po.billing_address
            );
            billData.shippingAddress = addressToText(
                billData.shippingAddress || po.shipping_address
            );
        }
        // Up to 5 attempts: if two bills are created at the same moment and
        // the number is already taken, the next free number is used.
        for (let attempt = 0; attempt < 5; attempt++) {
            try {
                await client.query('BEGIN');

                // Use the number shown on the form on the first try (if valid);
                // otherwise generate the next free number.
                if (!(attempt === 0 && BILL_NO_RE.test(String(billData.billNumber || '')))) {
                    billData.billNumber = await repository.getNextBillNumber(client);
                }

                const bill = await repository.createBill(billData, client);

                const items = [];
                for (const item of billData.items) {
                    const createdItem = await repository.createBillItem(
                        {
                            ...item,
                            billId: bill.bill_id,
                            createdBy: billData.createdBy
                        },
                        client
                    );
                    items.push(createdItem);
                }

                await client.query('COMMIT');

                return { ...bill, items };

            } catch (innerError) {
                await client.query('ROLLBACK');

                if (isDuplicateError(innerError) && attempt < 4) {
                    continue;
                }
                throw innerError;
            }
        }

    } catch (error) {
        console.error('Create Bill Service Error:', error);
        throw error;

    } finally {
        client.release();
    }
}

module.exports = {
    getNextBillNumber,
    getAllBills,
    getBillById,
    createBill
};