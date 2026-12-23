import { describe, expect, it } from "vitest";
import { computeOrderFinancials, formatChargeLabel, formatTaxLabel } from "../orderFinancials";

describe("OwnerWeb orderFinancials", () => {
    it("returns safe defaults for null orders", () => {
        const res = computeOrderFinancials(null);
        expect(res.subtotal).toBe(0);
        expect(res.totalPrice).toBe(0);
        expect(res.displayTaxes).toEqual([]);
        expect(res.getTaxAmount({})).toBe(0);
    });

    it("deduplicates charges, excludes inclusive taxes from display, and splits before/after-tax charges", () => {
        const order = {
            subtotalprice: 100,
            discountAmount: 10,
            totaltax: 8.8,
            totalprice: 104.8,
            additionalCharges: [
                {
                    chargeid: 1,
                    chargename: "Service Charge",
                    chargetype: "percentage",
                    chargevalue: 10,
                    applicationtiming: "before_tax",
                    amount: 10,
                },
                {
                    chargeid: 1,
                    chargename: "Service Charge",
                    chargetype: "percentage",
                    chargevalue: 10,
                    applicationtiming: "before_tax",
                    amount: 10,
                },
                {
                    chargeid: 2,
                    chargename: "Bag Fee",
                    chargetype: "fixed",
                    chargevalue: 6,
                    applicationtiming: "after_tax",
                    amount: 6,
                },
            ],
            taxes: [
                {
                    taxid: 11,
                    taxname: "State Tax",
                    taxtype: "percentage",
                    taxcomputation: "exclusive",
                    price: 8,
                    calculatedAmount: 8.8,
                },
                {
                    taxid: 12,
                    taxname: "Embedded GST",
                    taxtype: "percentage",
                    taxcomputation: "inclusive",
                    price: 5,
                    calculatedAmount: 4.5,
                },
            ],
        };

        const res = computeOrderFinancials(order);
        expect(res.beforeTaxCharges).toHaveLength(1);
        expect(res.afterTaxCharges).toHaveLength(1);
        expect(res.displayTaxes).toHaveLength(1);
        expect(res.displayTaxes[0].taxname).toBe("State Tax");
        expect(res.calculatedTotalTax).toBe(8.8);
        // taxableBase = max(0, 100 - 10) + 10 = 100
        expect(res.taxableBase).toBe(100);
    });

    it("computes reservation deposits, gift card + wallet split tenders, and formatting helpers", () => {
        const order = {
            subtotalprice: 80,
            totalprice: 80,
            linkedReservationId: 501,
            reservationDepositApplied: 20,
            giftCardPaidAmount: 25,
            walletPaidAmount: 10,
            remainingPaymentMethod: "Card",
            roundoff: { status: true, roundedAmount: 0.02 },
        };

        const res = computeOrderFinancials(order);
        expect(res.hasReservationDeposit).toBe(true);
        expect(res.balanceDue).toBe(60);
        expect(res.remainingPaidAmount).toBe(25);
        expect(res.hasRoundoff).toBe(true);
        expect(res.roundoffAmount).toBe(0.02);

        const fmt = (n) => `$${Number(n).toFixed(2)}`;
        expect(formatChargeLabel({ chargename: "Packing", chargetype: "fixed", chargevalue: 2 }, fmt)).toBe(
            "Packing ($2.00)"
        );
        expect(formatTaxLabel({ taxname: "VAT", taxtype: "percentage", price: 18 }, fmt)).toBe("VAT (18%)");
    });
});
