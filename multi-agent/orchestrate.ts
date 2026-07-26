/**
 * Multi-Agent Orchestrator: Implementor → Reviewer (per plan file)
 *
 * Reads plan-v2/toc.md, processes each plan file through implement→review loop,
 * saves progress to memory-v2.txt so it can resume after interruption.
 *
 * Usage: pnpm agent
 */

import { getModel } from "@earendil-works/pi-ai/compat";
import {
  createAgentSession,
  createExtensionRuntime,
  ModelRuntime,
  SessionManager,
  SettingsManager,
  type AgentSession,
  type ResourceLoader,
} from "@earendil-works/pi-coding-agent";
import { mkdirSync, readFileSync, writeFileSync, appendFileSync, existsSync } from "node:fs";
import { join } from "node:path";

// ─── Config ────────────────────────────────────────────────────────────

const MODEL_PROVIDER = "deepseek";
const MODEL_ID = "deepseek-v4-pro";
const SESSION_DIR = join(process.cwd(), "multi-agent", "sessions");
const MEMORY_FILE = join(process.cwd(), "multi-agent", "memory-v2.txt");
const MAX_REVIEW_ROUNDS = 3;
const AGENT_TIMEOUT_MINUTES = 20;

mkdirSync(SESSION_DIR, { recursive: true });

// ─── Tool Icons ────────────────────────────────────────────────────────

const TOOL_ICONS: Record<string, string> = {
  read: "📖", write: "✐", edit: "✎", bash: "⚙", grep: "🔍", find: "🔎", ls: "📂",
};

function formatToolDetail(name: string, args: any): string {
  switch (name) {
    case "read": return `read ${args.path ?? "?"}`;
    case "write": return `write ${args.path ?? "?"}`;
    case "edit": return `edit ${args.path ?? "?"}`;
    case "bash": {
      const cmd = (args.command ?? "").slice(0, 80);
      return `bash ${cmd}`;
    }
    default: return `${name}`;
  }
}

// ─── Memory (resumability) ─────────────────────────────────────────────

interface Memory {
  currentPlan: number;     // index into planFiles
  completedPlans: string[]; // plan file names that passed review
  lastOutput: string;       // stdout since last flush
}

function loadMemory(planFiles: string[]): Memory {
  if (existsSync(MEMORY_FILE)) {
    try {
      const raw = JSON.parse(readFileSync(MEMORY_FILE, "utf-8"));
      if (typeof raw.currentPlan === "number" && Array.isArray(raw.completedPlans)) {
        return { ...raw, lastOutput: "" };
      }
    } catch { /* corrupt, start fresh */ }
  }
  return { currentPlan: 0, completedPlans: [], lastOutput: "" };
}

function saveMemory(mem: Memory) {
  const { lastOutput, ...toSave } = mem;
  writeFileSync(MEMORY_FILE, JSON.stringify(toSave, null, 2));
}

function flushOutput(mem: Memory) {
  if (mem.lastOutput) {
    appendFileSync(MEMORY_FILE + ".log", mem.lastOutput);
    mem.lastOutput = "";
  }
}

function emit(mem: Memory, text: string) {
  mem.lastOutput += text;
  process.stdout.write(text);
}

// ─── Plan file helpers ─────────────────────────────────────────────────

function countUnchecked(planFile: string): number {
  try {
    const content = readFileSync(join(process.cwd(), "plan-v2", planFile), "utf-8");
    return (content.match(/\[ \]/g) || []).length;
  } catch {
    return -1;
  }
}

function countChecked(planFile: string): number {
  try {
    const content = readFileSync(join(process.cwd(), "plan-v2", planFile), "utf-8");
    return (content.match(/\[x\]/gi) || []).length;
  } catch {
    return -1;
  }
}

// ─── Role Prompts ──────────────────────────────────────────────────────

const ROLE_PROMPTS: Record<string, string> = {
  implementor: `You are an IMPLEMENTOR. Your job: implement the given plan file.

CRITICAL RULES — follow these exactly:
1. Read the plan file. Your FIRST edit tool call MUST be to the plan file to tick the very first [ ] item you complete.
2. Work through each [ ] item ONE AT A TIME.
3. IMMEDIATELY after finishing an item, use the edit tool on "plan-v2/FILENAME.md" to change that [ ] to [x]. Do NOT batch them.
4. Write tests alongside the code — after each item, add its test.
5. Run tests with bash after every 3 items — stop everything and fix if they fail.
6. After ALL items are done, run the full test suite and pnpm build one final time.
7. Output: "COMPLETE: ticked X items, Y tests pass, build succeeds"

SHOW YOUR WORK: after each tick, say "Ticked: item description" so I can see progress.`,

  reviewer: `You are a REVIEWER. Your job: audit the implementation.

RULES:
- Read the plan file. Count unchecked [ ] items — if any remain, that's an automatic ❌ NEEDS_FIXES.
- Read every modified/created file.
- Run all tests with bash — they MUST pass.
- Run pnpm build — it MUST succeed.
- Check: bugs, security, performance, edge cases, plan compliance.
- Categorize each finding: 🐛 Bug | 🔒 Security | ⚡ Performance | 📋 Unticked Item | 🧪 Missing Coverage
- End with EXACTLY one of:
  ✅ APPROVED — zero [ ] items, zero bugs, all tests pass, build succeeds
  ❌ NEEDS_FIXES — issues found (list each with file paths and line numbers)`,

  ticker: `You are a TICKER. Your ONLY job: read the plan file and tick every [ ] to [x] for items that are already implemented.

RULES:
- Read the plan file
- For each [ ] item, check if the work is already done (files exist, code is there, tests pass)
- If done, use edit to change [ ] to [x]
- Do NOT write any new code
- Do NOT install packages
- Output: "Ticked X items"`,
};

// ─── Session Factory ───────────────────────────────────────────────────

function createRoleSession(
  role: string, tools: string[], model: any, modelRuntime: any,
): Promise<AgentSession> {
  const resourceLoader: ResourceLoader = {
    getExtensions: () => ({ extensions: [], errors: [], runtime: createExtensionRuntime() }),
    getSkills: () => ({ skills: [], diagnostics: [] }),
    getPrompts: () => ({ prompts: [], diagnostics: [] }),
    getThemes: () => ({ themes: [], diagnostics: [] }),
    getAgentsFiles: () => ({ agentsFiles: [] }),
    getSystemPrompt: () => ROLE_PROMPTS[role] ?? ROLE_PROMPTS.implementor,
    getAppendSystemPrompt: () => [],
    extendResources: () => {},
    reload: async () => {},
  };

  return createAgentSession({
    cwd: process.cwd(),
    model,
    modelRuntime,
    resourceLoader,
    tools,
    sessionManager: SessionManager.create(join(SESSION_DIR, role)),
    settingsManager: SettingsManager.inMemory({
      compaction: { enabled: false },
      retry: { enabled: true, maxRetries: 2 },
    }),
  }).then((r) => r.session);
}

// ─── Prompt Helper ─────────────────────────────────────────────────────

let activeSession: AgentSession | null = null;
let pipelineAborted = false;

process.on("SIGINT", () => {
  if (pipelineAborted) {
    console.log("\n🛑 Forced exit.");
    process.exit(1);
  }
  pipelineAborted = true;
  if (activeSession) {
    console.log("\n\n⏹️  Aborting active agent... (Ctrl+C again to force quit)");
    activeSession.abort();
    activeSession = null;
  } else {
    console.log("\n⏹️  No active agent. Exiting.");
    process.exit(0);
  }
});

function promptAgent(
  session: AgentSession, text: string, label: string, mem: Memory,
): Promise<string> {
  return new Promise((resolve, reject) => {
    let output = "";
    let settled = false;
    activeSession = session;
    let thinkingBuffer = "";
    let toolCount = 0;

    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        activeSession = null;
        flushOutput(mem);
        reject(new Error(`${label} timed out after ${AGENT_TIMEOUT_MINUTES} minutes`));
      }
    }, AGENT_TIMEOUT_MINUTES * 60 * 1000);

    const cleanup = () => {
      settled = true;
      activeSession = null;
      clearTimeout(timeout);
    };

    session.subscribe((event: any) => {
      if (settled) return;

      // ── Thinking (buffered, line-by-line) ─────────────────────────
      if (event.type === "message_update") {
        const delta = event.assistantMessageEvent;
        if (delta.type === "thinking_delta") {
          output += `[thinking] ${delta.delta}`;
          thinkingBuffer += delta.delta;
          while (true) {
            const nl = thinkingBuffer.indexOf("\n");
            if (nl !== -1) {
              const line = thinkingBuffer.slice(0, nl).trim();
              thinkingBuffer = thinkingBuffer.slice(nl + 1);
              if (line) emit(mem, `\x1b[2m… ${line}\x1b[0m\n`);
            } else if (thinkingBuffer.length > 120) {
              emit(mem, `\x1b[2m… ${thinkingBuffer.trim()}\x1b[0m\n`);
              thinkingBuffer = "";
            } else break;
          }
        } else if (delta.type === "text_delta") {
          if (thinkingBuffer.trim()) {
            emit(mem, `\x1b[2m… ${thinkingBuffer.trim()}\x1b[0m\n`);
            thinkingBuffer = "";
          }
          output += delta.delta;
          emit(mem, delta.delta);
        } else if (delta.type === "error" && delta.reason === "aborted") {
          cleanup();
          flushOutput(mem);
          reject(new Error(`${label} was aborted`));
        }
      }

      // ── Tool calls ────────────────────────────────────────────────
      if (event.type === "tool_execution_start") {
        toolCount++;
        const icon = TOOL_ICONS[event.toolName] ?? "⚙";
        emit(mem, `\n  ${icon} ${formatToolDetail(event.toolName, event.args)}`);
      }
      if (event.type === "tool_execution_end") {
        const status = event.isError ? "✗" : "✓";
        emit(mem, ` ${status}`);
        // Flush every few tools
        if (toolCount % 5 === 0) flushOutput(mem);
      }

      // ── Lifecycle ─────────────────────────────────────────────────
      if (event.type === "agent_end") {
        if (event.messages?.length) {
          const last = event.messages[event.messages.length - 1];
          if (last?.role === "assistant" && last.stopReason === "error" && !event.willRetry) {
            cleanup();
            flushOutput(mem);
            reject(new Error(`${label} failed with error`));
          }
        }
      }

      if (event.type === "agent_settled") {
        if (thinkingBuffer.trim()) {
          emit(mem, `\x1b[2m… ${thinkingBuffer.trim()}\x1b[0m\n`);
          thinkingBuffer = "";
        }
        flushOutput(mem);
        cleanup();
        resolve(output);
      }
    });

    session.prompt(text);
  });
}

// ─── Pipeline ──────────────────────────────────────────────────────────

type Ctx = { model: any; modelRuntime: any };

async function implementPlan(planFile: string, ctx: Ctx, mem: Memory): Promise<void> {
  const before = countUnchecked(planFile);
  const session = await createRoleSession("implementor", ["read", "bash", "edit", "write"], ctx.model, ctx.modelRuntime);
  try {
    emit(mem, `\n━━━ 👷 IMPLEMENTOR: ${planFile} ━━━━━━━━━━━━━━━━━━━━━━━\n`);
    emit(mem, `  Unchecked before: ${before}\n🟢 `);
    const task = `Read and implement plan file "plan-v2/${planFile}". Read specs-v2.xml first if you need architecture context.

AFTER EACH ITEM: use the edit tool on "plan-v2/${planFile}" to change [ ] to [x]. Do NOT batch ticks — tick immediately after each item is done.`;
    await promptAgent(session, task, "Implementor", mem);
    emit(mem, "\n");
  } finally {
    session.dispose();
  }

  // Verify: if items still unchecked, run a dedicated ticker
  const after = countUnchecked(planFile);
  const ticked = countChecked(planFile);
  emit(mem, `  Checked: ${ticked} | Unchecked: ${after}\n`);
  if (after > 0) {
    emit(mem, `  ⚠️  ${after} items still unchecked — running ticker...\n`);
    await tickPlan(planFile, ctx, mem);
    const after2 = countUnchecked(planFile);
    emit(mem, `  After ticker: ${countChecked(planFile)} checked, ${after2} unchecked\n`);
  }
}

async function tickPlan(planFile: string, ctx: Ctx, mem: Memory): Promise<void> {
  const session = await createRoleSession("ticker", ["read", "edit"], ctx.model, ctx.modelRuntime);
  try {
    const task = `Read "plan-v2/${planFile}". For every [ ] item whose work is already done (files exist, code is correct), use the edit tool to change [ ] to [x]. Do NOT write any code or install anything. Just tick completed items.`;
    await promptAgent(session, task, "Ticker", mem);
  } finally {
    session.dispose();
  }
}

async function reviewPlan(planFile: string, ctx: Ctx, mem: Memory): Promise<{ approved: boolean }> {
  const session = await createRoleSession("reviewer", ["read", "bash"], ctx.model, ctx.modelRuntime);
  try {
    emit(mem, `\n━━━ 🔍 REVIEWER: ${planFile} ━━━━━━━━━━━━━━━━━━━━━━━━\n🟢 `);
    const task = `Read plan file "plan-v2/${planFile}" and the specs-v2.xml. Audit all implementation. Run tests. Report verdict.`;
    const text = await promptAgent(session, task, "Reviewer", mem);
    emit(mem, "\n");
    const approved = text.includes("✅ APPROVED") && !text.includes("❌ NEEDS_FIXES");
    return { approved };
  } finally {
    session.dispose();
  }
}

async function runPipeline(ctx: Ctx, startFrom?: string) {
  // Parse plan-v2/toc.md for plan file list
  const PLAN_DIR = join(process.cwd(), "plan-v2");
  const tocContent = readFileSync(join(PLAN_DIR, "toc.md"), "utf-8");
  const planFiles: string[] = [];
  for (const line of tocContent.split("\n")) {
    const m = line.match(/- \[.\]\s*\[(\d{3}.+?)\]\((.+?)\)/);
    if (m) planFiles.push(m[2]);
  }

  if (planFiles.length === 0) {
    console.error("No plan files found in plan-v2/toc.md");
    process.exit(1);
  }

  // Resume or start fresh
  const mem = loadMemory(planFiles);

  // --plan flag overrides resume position
  if (startFrom) {
    const idx = planFiles.findIndex(f => f.includes(startFrom));
    if (idx !== -1) {
      mem.currentPlan = idx;
      console.log(`📍 Starting from plan: ${planFiles[idx]}`);
    } else {
      console.error(`Plan "${startFrom}" not found in plan-v2/toc.md`);
      console.error(`Available: ${planFiles.join(", ")}`);
      process.exit(1);
    }
  }

  const completed = new Set(mem.completedPlans);

  console.log(`\n🎯 ORCHESTRATOR — ${planFiles.length} plan files`);
  console.log(`   Completed: ${mem.completedPlans.length}  |  Remaining: ${planFiles.length - mem.currentPlan}`);

  for (let i = mem.currentPlan; i < planFiles.length; i++) {
    if (pipelineAborted) break;

    const planFile = planFiles[i];
    if ((completed).has(planFile)) {
      emit(mem, `⏭  SKIP ${planFile} (already completed)\n`);
      flushOutput(mem);
      continue;
    }

    emit(mem, `\n┌${"─".repeat(58)}┐\n`);
    emit(mem, `│ PLAN ${i + 1}/${planFiles.length}: ${planFile.padEnd(46)} │\n`);
    emit(mem, `│ Items remaining: [ ] to tick off                            │\n`);
    emit(mem, `└${"─".repeat(58)}┘\n`);
    flushOutput(mem);

    // Implement
    await implementPlan(planFile, ctx, mem);

    if (pipelineAborted) break;

    // Review loop
    let approved = false;
    for (let round = 1; round <= MAX_REVIEW_ROUNDS; round++) {
      if (pipelineAborted) break;
      const result = await reviewPlan(planFile, ctx, mem);
      approved = result.approved;
      if (approved) {
        mem.completedPlans.push(planFile);
        mem.currentPlan = i + 1;
        saveMemory(mem);
        emit(mem, `✅ APPROVED: ${planFile} (round ${round})\n`);
        break;
      }
      if (round < MAX_REVIEW_ROUNDS) {
        emit(mem, `\n⚠️  Issues in ${planFile} (round ${round}/${MAX_REVIEW_ROUNDS}), fixing...\n`);
        await implementPlan(planFile, ctx, mem);
      }
    }

    if (!approved) {
      emit(mem, `❌ ISSUES REMAIN in ${planFile} after ${MAX_REVIEW_ROUNDS} rounds\n`);
    }

    mem.currentPlan = i + 1;
    saveMemory(mem);
    flushOutput(mem);
  }

  // ─── Summary ─────────────────────────────────────────────────────
  console.log("\n" + "═".repeat(60));
  console.log("📋 ORCHESTRATOR COMPLETE");
  console.log("═".repeat(60));
  console.log(`Completed: ${mem.completedPlans.length}/${planFiles.length}`);
  console.log(`Sessions:  ${SESSION_DIR}/`);
  console.log(`Memory:    ${MEMORY_FILE}`);
  console.log(`Log:       ${MEMORY_FILE}.log`);
}

// ─── Entry ─────────────────────────────────────────────────────────────

async function main() {
  const modelRuntime = await ModelRuntime.create();
  const model = getModel(MODEL_PROVIDER, MODEL_ID);
  if (!model) {
    console.error(`Model not found: ${MODEL_PROVIDER}/${MODEL_ID}`);
    process.exit(1);
  }

  // Parse --plan <number> flag
  const args = process.argv.slice(2).filter(a => a !== "--");
  let startFrom: string | undefined;
  const planIdx = args.indexOf("--plan");
  if (planIdx !== -1 && args[planIdx + 1]) {
    startFrom = args[planIdx + 1];
  }

  try {
    await runPipeline({ model, modelRuntime }, startFrom);
  } finally {
    modelRuntime.dispose?.();
  }
}

main().catch((err) => {
  console.error("\nPipeline failed:", err.message ?? err);
  process.exitCode = 1;
});
