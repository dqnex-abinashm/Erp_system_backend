const pool = require('../../../config/database');


// =====================================================
// CREATE PURCHASE ORDER
// =====================================================

async function createPurchaseOrder(client, values) {

    const query = `
        INSERT INTO purchase_order (
            purchase_order_number,
            pr_id,
            pr_number,
            vendor_id,
            vendor_code,
            billing_address,
            shipping_address,
            po_date,
            expected_delivery_date,
            actual_delivery_date,
            delivery_status,
            item_count,
            item_total,
            gst_rate,
            gst_amount,
            discount_rate,
            discount_amount,
            estimated_total,
            remarks,
            created_by
        )
        VALUES (
            $1,
            $2,
            $3,
            $4,
            $5,
            $6,
            $7,
            $8,
            $9,
            $10,
            $11,
            $12,
            $13,
            $14,
            $15,
            $16,
            $17,
            $18,
            $19,
            $20
        )
        RETURNING *;
    `;

    const result = await client.query(query, [
        values.purchase_order_number,
        values.pr_id,
        values.pr_number,
        values.vendor_id,
        values.vendor_code,
        values.billing_address,
        values.shipping_address,
        values.po_date,
        values.expected_delivery_date,
        values.actual_delivery_date,
        values.delivery_status,
        values.item_count,
        values.item_total,
        values.gst_rate,
        values.gst_amount,
        values.discount_rate,
        values.discount_amount,
        values.estimated_total,
        values.remarks,
        values.created_by
    ]);

    return result.rows[0];
}


// =====================================================
// CREATE PURCHASE ORDER ITEM
// =====================================================

async function createPurchaseOrderItem(client, values) {

    const query = `
        INSERT INTO purchase_order_item (
            purchase_order_id,
            reel_id,
            reel_spec,
            reel_description,
            paper_type,
            paper_gsm,
            reel_width,
            reel_bf,
            quantity,
            unit_rate,
            total_amount,
            remarks,
            created_by
        )
        VALUES (
            $1,
            $2,
            $3,
            $4,
            $5,
            $6,
            $7,
            $8,
            $9,
            $10,
            $11,
            $12,
            $13
        )
        RETURNING *;
    `;

    const result = await client.query(query, [
        values.purchase_order_id,
        values.reel_id,
        values.reel_spec,
        values.reel_description,
        values.paper_type,
        values.paper_gsm,
        values.reel_width,
        values.reel_bf,
        values.quantity,
        values.unit_rate,
        values.total_amount,
        values.remarks,
        values.created_by
    ]);

    return result.rows[0];
}


// =====================================================
// NEXT PURCHASE ORDER NUMBER  (PO-000001, PO-000002, ...)
// Highest PO-NNNNNN in the table + 1.
// =====================================================

async function getNextPurchaseOrderNumber(client = pool) {

    const result = await client.query(`
        SELECT COALESCE(
            MAX(CAST(SUBSTRING(purchase_order_number, 4) AS UNSIGNED)),
            0
        ) AS max_no
        FROM purchase_order
        WHERE purchase_order_number REGEXP '^PO-[0-9]{6}\$'
    `);

    const next = Number(result.rows[0].max_no || 0) + 1;

    return `PO-${String(next).padStart(6, '0')}`;
}


// =====================================================
// GET ALL PURCHASE ORDERS
// =====================================================

async function getAllPurchaseOrders() {

    const query = `
        SELECT
            po.purchase_order_id,
            po.purchase_order_number,
            po.po_date,
            po.delivery_status,
            po.estimated_total,
            po.pr_number,
            v.display_name AS vendor_name,
            v.vendor_code
        FROM purchase_order po
        LEFT JOIN vendor v
            ON po.vendor_id = v.vendor_id
        ORDER BY po.purchase_order_id DESC
    `;

    const { rows } = await pool.query(query);

    return rows;
}


// =====================================================
// GET PURCHASE ORDER BY ID
// =====================================================

async function getPurchaseOrderById(id) {

    const poQuery = `
        SELECT
            po.*,
            v.display_name AS vendor_name,
            v.vendor_code
        FROM purchase_order po
        LEFT JOIN vendor v
            ON po.vendor_id = v.vendor_id
        WHERE po.purchase_order_id = $1
    `;

    const poResult = await pool.query(
        poQuery,
        [id]
    );

    if (poResult.rows.length === 0) {
        return null;
    }

    const itemsQuery = `
        SELECT *
        FROM purchase_order_item
        WHERE purchase_order_id = $1
        ORDER BY po_item_id ASC
    `;

    const itemsResult = await pool.query(
        itemsQuery,
        [id]
    );

    return {
        purchase_order: poResult.rows[0],
        items: itemsResult.rows
    };
}
// =====================================================
// GET REEL / GLUE OPTIONS FROM INVENTORY
// =====================================================
//
// 
const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v));

async function getReelSpecifications() {

    const reelResult = await pool.query(`
        SELECT
            i.item_code,
            i.item_name,
            r.reel_type,
            r.reel_size,
            r.reel_gsm,
            r.reel_bf
        FROM inventory_item_reel r
        INNER JOIN inventory_item i
            ON i.inv_item_id = r.inv_item_id
        ORDER BY i.item_name ASC
    `);

    const glueResult = await pool.query(`
        SELECT
            i.item_code,
            i.item_name
        FROM inventory_item_glue g
        INNER JOIN inventory_item i
            ON i.inv_item_id = g.inv_item_id
        ORDER BY i.item_name ASC
    `);

    const reels = reelResult.rows.map((r) => ({
        reel_id: null,
        item_code: r.item_code,
        reel_spec: r.item_name,
        reel_description: r.item_name,
        paper_type: r.reel_type,
        paper_gsm: num(r.reel_gsm),
        reel_width: num(r.reel_size),
        reel_bf: num(r.reel_bf)
    }));

    const glues = glueResult.rows.map((g) => ({
        reel_id: null,
        item_code: g.item_code,
        reel_spec: g.item_name,
        reel_description: g.item_name,
        paper_type: 'Glue',
        paper_gsm: null,
        reel_width: null,
        reel_bf: null
    }));

    return [...reels, ...glues];
}


// =====================================================
// EXPORT
// =====================================================

module.exports = {

    createPurchaseOrder,
    createPurchaseOrderItem,
    getNextPurchaseOrderNumber,

    getAllPurchaseOrders,
    getPurchaseOrderById,
    getReelSpecifications

};