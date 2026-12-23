/**
 * Utilities for Inventory & Low Stock Analysis
 */


/**
 * Identifies low stock and reorder deficit for ingredients.
 */
export const calculateLowStockDeficits = (stockList = []) => {
    let totalTracked = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;
    let totalEstimatedReorderCost = 0;

    const analyzedItems = stockList.map((item) => {
        totalTracked += 1;
        const currentStock = Number(item.currentstock ?? item.currentbalance ?? 0);
        const minAlert = Number(item.alertquantity ?? item.reorderlevel ?? item.minstock ?? item.lowstockthreshold ?? 0);
        const unitCost = Number(item.purchaseprice ?? item.costperunit ?? item.unitcost ?? item.costperbaseunit ?? 0);

        const isOutOfStock = currentStock <= 0;
        const isLowStock = currentStock <= minAlert && !isOutOfStock;

        if (isOutOfStock) outOfStockCount += 1;
        else if (isLowStock) lowStockCount += 1;

        const targetStock = minAlert > 0 ? minAlert * 2 : 10;
        const deficitQty = Math.max(0, targetStock - currentStock);
        const estReorderCost = deficitQty * unitCost;

        if (isOutOfStock || isLowStock) {
            totalEstimatedReorderCost += estReorderCost;
        }

        return {
            ...item,
            currentStock,
            minAlert,
            unitCost,
            deficitQty,
            estReorderCost,
            isOutOfStock,
            isLowStock,
            urgency: isOutOfStock ? 'Critical' : isLowStock ? 'Warning' : 'Healthy'
        };
    });

    return {
        totalTracked,
        lowStockCount,
        outOfStockCount,
        totalEstimatedReorderCost,
        alertItems: analyzedItems.filter((i) => i.isOutOfStock || i.isLowStock),
        allItems: analyzedItems
    };
};
