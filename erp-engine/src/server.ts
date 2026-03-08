import * as dotenv from "dotenv";
dotenv.config();

import { ConvexHttpClient } from "convex/browser";
import { anyApi } from "convex/server";
import { spawn } from "child_process";
import path from "path";

const api = anyApi as any;
const CONVEX_URL = process.env.CONVEX_URL || "https://expert-kangaroo-753.convex.cloud";
const client = new ConvexHttpClient(CONVEX_URL);

// ── Guard: track IDs currently being processed to prevent double-processing ──
const inFlight = new Set<string>();
const inFlightQA = new Set<string>();

console.log(`[BOOT] CONVEX_URL = ${CONVEX_URL}`);
console.log(`[BOOT] GEMINI_API_KEY = ${process.env.GEMINI_API_KEY ? "SET (" + process.env.GEMINI_API_KEY.slice(0, 8) + "...)" : "NOT SET"}`);
console.log(`[BOOT] Using Python pipeline for AI agent execution.\n`);

const PIPELINE_DIR = path.join(__dirname, "python_pipeline");
const PIPELINE_SCRIPT = path.join(PIPELINE_DIR, "pipeline.py");
const QA_SCRIPT = path.join(PIPELINE_DIR, "qa_pipeline.py");
const PYTHON_BIN = process.env.PYTHON_BIN || "python3";

function runPythonPipeline(req: any): Promise<void> {
    return new Promise((resolve, reject) => {
        const payload = JSON.stringify({
            requestId: req._id,
            clientId: req.clientId,
            productName: req.productName,
            productType: req.productType || "Unknown Type",
            quantity: req.quantity,
            threshold: req.threshold ?? null
        });

        const py = spawn(PYTHON_BIN, [PIPELINE_SCRIPT, payload], {
            env: { ...process.env },
            cwd: PIPELINE_DIR
        });

        py.stdout.on("data", (data: Buffer) => process.stdout.write(data));
        py.stderr.on("data", (data: Buffer) => process.stderr.write(data));

        py.on("close", (code: number) => {
            if (code === 0) {
                resolve();
            } else {
                reject(new Error(`Python pipeline exited with code ${code}`));
            }
        });

        py.on("error", (err: Error) => {
            reject(new Error(`Failed to spawn Python: ${err.message}. Is python3 installed?`));
        });
    });
}

function runPythonQAPipeline(req: any): Promise<void> {
    return new Promise((resolve, reject) => {
        const payload = JSON.stringify({
            requestId: req._id,
            qualityFeedback: req.qualityFeedback,
        });

        const py = spawn(PYTHON_BIN, [QA_SCRIPT, payload], {
            env: { ...process.env },
            cwd: PIPELINE_DIR
        });

        py.stdout.on("data", (data: Buffer) => process.stdout.write(data));
        py.stderr.on("data", (data: Buffer) => process.stderr.write(data));

        py.on("close", (code: number) => {
            if (code === 0) resolve();
            else reject(new Error(`QA Python pipeline exited with code ${code}`));
        });

        py.on("error", (err: Error) => {
            reject(new Error(`Failed to spawn QA Python script: ${err.message}`));
        });
    });
}

async function sleep(ms: number) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function loop() {
    console.log("[SERVER] Autonomous ERP Engine Started.");
    console.log("[SERVER] Polling for requests with status = 'pending'...\n");

    while (true) {
        try {
            const pending: any[] = await client.query(api.requests.getPendingRequests, { status: "pending" });

            // Filter out any already in-flight to prevent double-processing
            const toProcess = pending.filter(req => !inFlight.has(req._id));

            if (toProcess.length > 0) {
                console.log(`[POLL] Found ${toProcess.length} pending request(s)! Processing concurrently...`);
                toProcess.forEach(req => inFlight.add(req._id));
                await Promise.allSettled(toProcess.map(req =>
                    runPythonPipeline(req)
                        .catch((e: any) => {
                            console.error(`[PIPELINE ERR] ${req._id}: ${e.message}`);
                        })
                        .finally(() => {
                            inFlight.delete(req._id);
                        })
                ));
            }

            const pendingQA: any[] = await client.query(api.requests.getPendingQA);
            const qaToProcess = pendingQA.filter(req => !inFlightQA.has(req._id));
            if (qaToProcess.length > 0) {
                console.log(`[POLL QA] Found ${qaToProcess.length} QA request(s)! Processing concurrently...`);
                qaToProcess.forEach(req => inFlightQA.add(req._id));
                await Promise.allSettled(qaToProcess.map(req =>
                    runPythonQAPipeline(req)
                        .catch((e: any) => {
                            console.error(`[QA PIPELINE ERR] ${req._id}: ${e.message}`);
                        })
                        .finally(() => {
                            inFlightQA.delete(req._id);
                        })
                ));
            }
        } catch (e: any) {
            if (e?.data) console.error("[POLL ERR] data:", JSON.stringify(e.data));
            console.error("[POLL ERR]", e?.message || e);
        }

        await sleep(5000);
    }
}

loop();
