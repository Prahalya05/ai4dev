import * as dotenv from "dotenv";
dotenv.config();

import { ConvexHttpClient } from "convex/browser";
import { anyApi } from "convex/server";
import { spawn } from "child_process";
import path from "path";
import fs from "fs";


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

// ── Resolve spawn command: use PYTHON_BIN env var, or auto-detect ──
function getPythonSpawnArgs(scriptPath: string, payload: string): { cmd: string; args: string[] } {
    const envPython = process.env.PYTHON_BIN;
    const isWindows = process.platform === "win32";

    // If PYTHON_BIN is set explicitly, use it directly
    if (envPython) {
        // On Windows, if it's a Unix path inside venv/bin, route through bash
        if (isWindows && !envPython.endsWith(".exe") && envPython.includes("/bin/")) {
            const bashCandidates = [
                "C:/Program Files/Git/bin/bash.exe",
                "C:/Program Files/Git/usr/bin/bash.exe",
                "C:/Git/bin/bash.exe",
            ];
            const bash = bashCandidates.find(b => fs.existsSync(b));
            if (bash) {
                // Escape the payload for shell single-quoting
                const safePayload = payload.replace(/'/g, "'\\'''");
                return {
                    cmd: bash,
                    args: ["-c", `'${envPython}' '${scriptPath}' '${safePayload}'`]
                };
            }
        }
        return { cmd: envPython, args: [scriptPath, payload] };
    }

    // No PYTHON_BIN set — search common locations
    if (isWindows) {
        // Try Windows Scripts venv location
        const winVenvPython = path.join(PIPELINE_DIR, ".venv", "Scripts", "python.exe");
        if (fs.existsSync(winVenvPython)) {
            return { cmd: winVenvPython, args: [scriptPath, payload] };
        }
        // Try Git Bash + Unix venv
        const bashCandidates = [
            "C:/Program Files/Git/bin/bash.exe",
            "C:/Program Files/Git/usr/bin/bash.exe",
        ];
        const bash = bashCandidates.find(b => fs.existsSync(b));
        if (bash) {
            const venvPy = path.join(PIPELINE_DIR, ".venv/bin/python3").replace(/\\/g, "/");
            const scriptPathFwd = scriptPath.replace(/\\/g, "/");
            const safePayload = payload.replace(/'/g, "'\\'''");
            return {
                cmd: bash,
                args: ["-c", `'${venvPy}' '${scriptPathFwd}' '${safePayload}'`]
            };
        }
        // Last resort: system Python
        return { cmd: "python", args: [scriptPath, payload] };
    }

    // Unix: try venv python3 then system
    const unixVenvPython = path.join(PIPELINE_DIR, ".venv", "bin", "python3");
    if (fs.existsSync(unixVenvPython)) {
        return { cmd: unixVenvPython, args: [scriptPath, payload] };
    }
    return { cmd: "python3", args: [scriptPath, payload] };
}


/**
 * Spawns the Python pipeline for a given request and resolves when complete.
 */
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

        const { cmd, args } = getPythonSpawnArgs(PIPELINE_SCRIPT, payload);
        console.log(`[SPAWN] ${cmd} ${args[0]} ...`);

        const py = spawn(cmd, args, {
            env: { ...process.env },
            cwd: PIPELINE_DIR
        });

        // Pipe Python stdout/stderr straight to our terminal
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
            reject(new Error(`Failed to spawn Python (${cmd}): ${err.message}`));
        });
    });
}

function runPythonQAPipeline(req: any): Promise<void> {
    return new Promise((resolve, reject) => {
        const payload = JSON.stringify({
            requestId: req._id,
            qualityFeedback: req.qualityFeedback,
        });

        const { cmd, args } = getPythonSpawnArgs(QA_SCRIPT, payload);

        const py = spawn(cmd, args, {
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
            reject(new Error(`Failed to spawn QA Python (${cmd}): ${err.message}`));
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
                // Mark in-flight BEFORE spawning so next poll skips them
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

            const pendingQA: any[] = await client.query(api.requests.getPendingQA, {});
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
            console.error("[POLL ERR] Connection or Query failed:", e?.message || e);
            if (e?.message?.includes("fetch failed")) {
                console.error("[TIP] High probability of network issue or server down. Verify CONVEX_URL is correct and reachable.");
            }
        }

        await sleep(5000);
    }
}

loop();
