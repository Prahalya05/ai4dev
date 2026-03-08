import { ConvexHttpClient } from "convex/browser";

export class BomCalculator {
    private client: ConvexHttpClient;

    constructor(convexUrl: string) {
        this.client = new ConvexHttpClient(convexUrl);
    }

    async calculateRequirements(productName: string, quantity: number) {
        // Find product BOM
        const product: any = await this.client.query("requests:getProduct" as any, { productName });

        if (!product) {
            console.warn(`[WARN] Product ${productName} not found. Using generic BOM fallback.`);
            return {
                materialsRequired: [{ materialId: "MAT-GENERIC", quantity: quantity * 2 }],
                laborRequired: quantity * 0.5
            };
        }

        const materialsRequired = product.bom.map((b: any) => ({
            materialId: b.materialId,
            quantity: b.quantityPerUnit * quantity
        }));

        const laborRequired = product.laborPerUnit * quantity;

        return {
            materialsRequired,
            laborRequired
        };
    }
}
