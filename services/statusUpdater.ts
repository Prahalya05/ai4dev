import { ConvexHttpClient } from "convex/browser";

export class StatusUpdater {
    private client: ConvexHttpClient;

    constructor(convexUrl: string) {
        this.client = new ConvexHttpClient(convexUrl);
    }

    // We use strings for API routes to avoid strict typing errors before `npx convex dev` is run
    async updateStatus(id: string, status: string) {
        await this.client.mutation("requests:updateStatus" as any, { id, status });
        console.log(`[SYS.UPDATE] Request ${id} -> ${status}`);
    }

    async setSpikeResult(id: string, isSpike: boolean, spikeSeverity: string) {
        await this.client.mutation("requests:updateSpikeAnalysis" as any, { id, isSpike, spikeSeverity });
        console.log(`[SPIKE.DETECT] Result: ${isSpike} [${spikeSeverity}]`);
    }
}
