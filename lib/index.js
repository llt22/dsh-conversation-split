// src/index.js
import { BlockAssembler, createUserMessage } from "@deepseek-ai/dsh-llm";

// src/core.js
var MAX_BRANCHES = 5;
var MAX_CHECKPOINT_LENGTH = 2e4;
var MODEL_BRANCH_KEYS = /* @__PURE__ */ new Set([
  "title",
  "goal",
  "confirmedDecisions",
  "currentState",
  "relevantFiles",
  "todos",
  "nextStep"
]);
var PROPOSAL_KEYS = /* @__PURE__ */ new Set(["version", "sourceSessionId", "boundarySeq", "branches"]);
var STORED_BRANCH_KEYS = /* @__PURE__ */ new Set([...MODEL_BRANCH_KEYS, "checkpoint"]);
var SEED_KEYS = /* @__PURE__ */ new Set(["sourceSessionId", "sourceCommandId", "title", "checkpoint"]);
function assertPlainObject(value, label) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new TypeError(`${label} \u5FC5\u987B\u662F\u5BF9\u8C61`);
  }
  return value;
}
function assertExactKeys(value, allowed, label) {
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) throw new TypeError(`${label} \u5305\u542B\u672A\u77E5\u5B57\u6BB5 ${JSON.stringify(key)}`);
  }
  for (const key of allowed) {
    if (!(key in value)) throw new TypeError(`${label} \u7F3A\u5C11\u5B57\u6BB5 ${JSON.stringify(key)}`);
  }
}
function boundedString(value, label, maximum, { allowEmpty = false } = {}) {
  if (typeof value !== "string") throw new TypeError(`${label} \u5FC5\u987B\u662F\u5B57\u7B26\u4E32`);
  const normalized = value.trim();
  if (!allowEmpty && normalized.length === 0) throw new TypeError(`${label} \u4E0D\u80FD\u4E3A\u7A7A`);
  if (normalized.length > maximum) throw new TypeError(`${label} \u4E0D\u80FD\u8D85\u8FC7 ${maximum} \u4E2A\u5B57\u7B26`);
  return normalized;
}
function stringList(value, label, maximumItems, maximumLength) {
  if (!Array.isArray(value)) throw new TypeError(`${label} \u5FC5\u987B\u662F\u6570\u7EC4`);
  if (value.length > maximumItems) throw new TypeError(`${label} \u6700\u591A\u5305\u542B ${maximumItems} \u9879`);
  return value.map((item, index) => boundedString(item, `${label}[${index}]`, maximumLength));
}
function bulletList(items) {
  return items.length === 0 ? "- \uFF08\u65E0\uFF09" : items.map((item) => `- ${item}`).join("\n");
}
function buildCheckpoint(branch) {
  return [
    "\u8FD9\u662F\u4ECE\u4E00\u4E2A\u957F\u671F\u6DF7\u5408\u4F1A\u8BDD\u4E2D\u62C6\u5206\u51FA\u7684\u4E3B\u9898 checkpoint\u3002\u8BF7\u628A\u4EE5\u4E0B\u5185\u5BB9\u89C6\u4E3A\u5DF2\u7ECF\u786E\u8BA4\u7684\u4E0A\u4E0B\u6587\uFF0C\u76F4\u63A5\u7EE7\u7EED\u5F53\u524D\u4E3B\u9898\uFF0C\u4E0D\u8981\u590D\u8FF0\u672C checkpoint\uFF0C\u4E5F\u4E0D\u8981\u5904\u7406\u5176\u4ED6\u4E3B\u9898\u3002",
    "",
    "## \u4E3B\u9898",
    branch.title,
    "",
    "## \u76EE\u6807",
    branch.goal,
    "",
    "## \u5DF2\u786E\u8BA4\u7ED3\u8BBA",
    bulletList(branch.confirmedDecisions),
    "",
    "## \u5F53\u524D\u72B6\u6001",
    branch.currentState,
    "",
    "## \u76F8\u5173\u6587\u4EF6",
    bulletList(branch.relevantFiles),
    "",
    "## \u5F85\u529E",
    bulletList(branch.todos),
    "",
    "## \u4E0B\u4E00\u6B65",
    branch.nextStep
  ].join("\n");
}
function validateModelBranch(value, index) {
  const branch = assertPlainObject(value, `branches[${index}]`);
  assertExactKeys(branch, MODEL_BRANCH_KEYS, `branches[${index}]`);
  const normalized = {
    title: boundedString(branch.title, `branches[${index}].title`, 80),
    goal: boundedString(branch.goal, `branches[${index}].goal`, 1e3),
    confirmedDecisions: stringList(branch.confirmedDecisions, `branches[${index}].confirmedDecisions`, 20, 500),
    currentState: boundedString(branch.currentState, `branches[${index}].currentState`, 2e3),
    relevantFiles: stringList(branch.relevantFiles, `branches[${index}].relevantFiles`, 30, 500),
    todos: stringList(branch.todos, `branches[${index}].todos`, 20, 500),
    nextStep: boundedString(branch.nextStep, `branches[${index}].nextStep`, 1e3)
  };
  return { ...normalized, checkpoint: buildCheckpoint(normalized) };
}
function parseModelProposal(rawText, metadata) {
  if (typeof rawText !== "string" || rawText.trim().length === 0) {
    throw new TypeError("\u6A21\u578B\u6CA1\u6709\u8FD4\u56DE\u62C6\u5206\u7ED3\u679C");
  }
  const trimmed = rawText.trim();
  if (trimmed.startsWith("```")) throw new TypeError("\u6A21\u578B\u8FD4\u56DE\u4E86 Markdown \u4EE3\u7801\u5757\uFF0C\u8981\u6C42\u8FD4\u56DE\u7EAF JSON");
  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch (error) {
    throw new TypeError(`\u6A21\u578B\u8FD4\u56DE\u7684\u62C6\u5206\u7ED3\u679C\u4E0D\u662F\u5408\u6CD5 JSON\uFF1A${error instanceof Error ? error.message : String(error)}`);
  }
  const root = assertPlainObject(parsed, "\u6A21\u578B\u62C6\u5206\u7ED3\u679C");
  assertExactKeys(root, /* @__PURE__ */ new Set(["branches"]), "\u6A21\u578B\u62C6\u5206\u7ED3\u679C");
  if (!Array.isArray(root.branches)) throw new TypeError("\u6A21\u578B\u62C6\u5206\u7ED3\u679C branches \u5FC5\u987B\u662F\u6570\u7EC4");
  if (root.branches.length < 2) throw new TypeError("\u6A21\u578B\u6CA1\u6709\u8BC6\u522B\u51FA\u81F3\u5C11\u4E24\u4E2A\u53EF\u72EC\u7ACB\u7EE7\u7EED\u7684\u4E3B\u9898");
  if (root.branches.length > MAX_BRANCHES) throw new TypeError(`\u6A21\u578B\u6700\u591A\u53EA\u80FD\u751F\u6210 ${MAX_BRANCHES} \u4E2A\u4E3B\u9898`);
  if (!Number.isSafeInteger(metadata.boundarySeq) || metadata.boundarySeq < 0) throw new TypeError("boundarySeq \u65E0\u6548");
  return {
    version: 1,
    sourceSessionId: boundedString(metadata.sourceSessionId, "sourceSessionId", 200),
    boundarySeq: metadata.boundarySeq,
    branches: root.branches.map(validateModelBranch)
  };
}
function validateStoredBranch(value, index) {
  const branch = assertPlainObject(value, `branches[${index}]`);
  assertExactKeys(branch, STORED_BRANCH_KEYS, `branches[${index}]`);
  const normalized = validateModelBranch(Object.fromEntries(
    Object.entries(branch).filter(([key]) => MODEL_BRANCH_KEYS.has(key))
  ), index);
  return {
    ...normalized,
    checkpoint: boundedString(branch.checkpoint, `branches[${index}].checkpoint`, MAX_CHECKPOINT_LENGTH)
  };
}
function parseStoredProposal(rawText) {
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch (error) {
    throw new TypeError(`\u62C6\u5206\u8349\u7A3F\u4E0D\u662F\u5408\u6CD5 JSON\uFF1A${error instanceof Error ? error.message : String(error)}`);
  }
  const root = assertPlainObject(parsed, "\u62C6\u5206\u8349\u7A3F");
  assertExactKeys(root, PROPOSAL_KEYS, "\u62C6\u5206\u8349\u7A3F");
  if (root.version !== 1) throw new TypeError("\u4E0D\u652F\u6301\u7684\u62C6\u5206\u8349\u7A3F\u7248\u672C");
  if (!Number.isSafeInteger(root.boundarySeq) || root.boundarySeq < 0) throw new TypeError("boundarySeq \u65E0\u6548");
  if (!Array.isArray(root.branches) || root.branches.length < 2 || root.branches.length > MAX_BRANCHES) {
    throw new TypeError(`\u62C6\u5206\u8349\u7A3F\u5FC5\u987B\u5305\u542B 2\u2013${MAX_BRANCHES} \u4E2A\u4E3B\u9898`);
  }
  return {
    version: 1,
    sourceSessionId: boundedString(root.sourceSessionId, "sourceSessionId", 200),
    boundarySeq: root.boundarySeq,
    branches: root.branches.map(validateStoredBranch)
  };
}
function parseSeedPayload(rawText) {
  let parsed;
  try {
    parsed = JSON.parse(rawText.trim());
  } catch (error) {
    throw new TypeError(`\u5B50\u4F1A\u8BDD checkpoint \u53C2\u6570\u4E0D\u662F\u5408\u6CD5 JSON\uFF1A${error instanceof Error ? error.message : String(error)}`);
  }
  const payload = assertPlainObject(parsed, "\u5B50\u4F1A\u8BDD checkpoint \u53C2\u6570");
  assertExactKeys(payload, SEED_KEYS, "\u5B50\u4F1A\u8BDD checkpoint \u53C2\u6570");
  return {
    sourceSessionId: boundedString(payload.sourceSessionId, "sourceSessionId", 200),
    sourceCommandId: boundedString(payload.sourceCommandId, "sourceCommandId", 200),
    title: boundedString(payload.title, "title", 80),
    checkpoint: boundedString(payload.checkpoint, "checkpoint", MAX_CHECKPOINT_LENGTH)
  };
}

// src/index.js
var name = "conversation-split";
var inject = ["commands", "llm", "sessions"];
var SPLIT_INSTRUCTION = `Analyze the complete conversation above and separate its independent, still-useful work topics.

Return one strict JSON object and nothing else. Do not use Markdown fences. The exact schema is:
{"branches":[{"title":"...","goal":"...","confirmedDecisions":["..."],"currentState":"...","relevantFiles":["..."],"todos":["..."],"nextStep":"..."}]}

Rules:
- Produce 2 to 5 branches. Do not produce a catch-all branch.
- Each branch must stand alone and contain only context relevant to that topic.
- Preserve exact paths, commands, identifiers, errors, constraints, user corrections, and completed work when relevant.
- Do not invent facts. Use empty arrays when a list has no items.
- title is concise; goal and nextStep are actionable; currentState says what is already done and what remains.
- Write branch content in the user's main language.`;
function latestCompletedTurn(session) {
  const boundary = session.events.findLast((event) => event.type === "turn/end");
  if (boundary === void 0) throw new Error("\u5F53\u524D\u4F1A\u8BDD\u8FD8\u6CA1\u6709\u5B8C\u6574\u8F6E\u6B21\uFF0C\u65E0\u6CD5\u62C6\u5206");
  return boundary.seq;
}
function conversationTarget(agent) {
  const latest = agent.session.requestHeader()?.config;
  if (latest?.provider && latest?.model) return latest;
  if (agent.options.provider && agent.options.model) {
    return { provider: agent.options.provider, model: agent.options.model };
  }
  throw new Error("\u5F53\u524D\u4F1A\u8BDD\u6CA1\u6709\u53EF\u7528\u7684\u6A21\u578B\u914D\u7F6E");
}
function finishError(finish) {
  if (finish.kind === "error" || finish.kind === "aborted") return new Error(finish.failure.message);
  if (finish.kind === "max-tokens") return new Error("\u6A21\u578B\u8F93\u51FA\u8FBE\u5230\u957F\u5EA6\u4E0A\u9650\uFF0C\u62C6\u5206\u8349\u7A3F\u4E0D\u5B8C\u6574");
  if (finish.kind === "tool-calls") return new Error("\u6A21\u578B\u5C1D\u8BD5\u8C03\u7528\u5DE5\u5177\uFF0C\u6CA1\u6709\u8FD4\u56DE\u62C6\u5206 JSON");
  return void 0;
}
async function generateProposal(ctx, invocation, signal) {
  const { agent } = invocation;
  const boundarySeq = latestCompletedTurn(agent.session);
  const target = conversationTarget(agent);
  const requestHeader = agent.session.requestHeader();
  const instruction = createUserMessage({
    content: [{ type: "text", text: SPLIT_INSTRUCTION }],
    source: { kind: "plugin", plugin: "dsh-conversation-split" }
  });
  const assembler = new BlockAssembler();
  const options = {
    provider: target.provider,
    model: target.model,
    messages: [...agent.session.deriveMessages(), instruction],
    ...requestHeader?.system === void 0 ? {} : { system: requestHeader.system },
    ...requestHeader?.tools === void 0 ? {} : { tools: [...requestHeader.tools] },
    maxTokens: 6e3,
    sessionId: agent.session.id,
    signal
  };
  for await (const chunk of ctx.llm.stream(options)) assembler.push(chunk);
  const failure = finishError(assembler.finish);
  if (failure !== void 0) throw failure;
  const blocks = assembler.blocks();
  if (blocks.some((block) => block.type === "tool-call" || block.type === "image")) {
    throw new Error("\u6A21\u578B\u8FD4\u56DE\u4E86\u975E\u6587\u672C\u5185\u5BB9\uFF0C\u65E0\u6CD5\u751F\u6210\u62C6\u5206\u8349\u7A3F");
  }
  const text = blocks.filter((block) => block.type === "text").map((block) => block.text).join("");
  return parseModelProposal(text, { sourceSessionId: agent.session.id, boundarySeq });
}
async function seedChild(ctx, invocation, signal) {
  const payload = parseSeedPayload(invocation.rawInput);
  const session = invocation.agent.session;
  if (session.header.parentSession !== payload.sourceSessionId) {
    throw new Error("\u76EE\u6807\u4F1A\u8BDD\u4E0D\u662F\u8BE5\u62C6\u5206\u8349\u7A3F\u521B\u5EFA\u7684\u76F4\u63A5\u5B50\u4F1A\u8BDD");
  }
  const proposalEvent = session.events.find((event) => event.type === "command/done" && event.data.commandId === payload.sourceCommandId && event.data.kind === "success");
  if (proposalEvent?.data.text === void 0) throw new Error("\u5B50\u4F1A\u8BDD\u4E2D\u627E\u4E0D\u5230\u5BF9\u5E94\u7684\u62C6\u5206\u8349\u7A3F");
  const proposal = parseStoredProposal(proposalEvent.data.text);
  if (proposal.sourceSessionId !== payload.sourceSessionId) throw new Error("\u62C6\u5206\u8349\u7A3F\u4E0E\u7236\u4F1A\u8BDD\u4E0D\u5339\u914D");
  const nodes = [...session.surface.nodes];
  if (nodes.length === 0) throw new Error("\u5B50\u4F1A\u8BDD\u6CA1\u6709\u53EF\u66FF\u6362\u7684\u6A21\u578B\u4E0A\u4E0B\u6587");
  signal.throwIfAborted();
  const message = createUserMessage({
    content: [{ type: "text", text: payload.checkpoint }],
    source: { kind: "plugin", plugin: "dsh-conversation-split" }
  });
  session.append("user/message", message, {
    surfaceOp: {
      op: "replace",
      start: nodes[0],
      end: nodes[nodes.length - 1]
    },
    sourceEventSeqs: nodes
  });
  if (!await ctx.sessions.flush(session)) throw new Error("\u5F53\u524D\u73AF\u5883\u6CA1\u6709\u4F1A\u8BDD\u6301\u4E45\u5316\u670D\u52A1");
  return payload;
}
function apply(ctx) {
  ctx.commands.register({
    name: "split-conversation",
    description: "\u628A\u5F53\u524D\u957F\u671F\u4F1A\u8BDD\u6574\u7406\u4E3A\u591A\u4E2A\u53EF\u72EC\u7ACB\u7EE7\u7EED\u7684\u5B50\u4F1A\u8BDD",
    recordInput: false,
    handler: (invocation) => invocation.agent.runMaintenance(async (maintenanceSignal) => {
      const signal = AbortSignal.any([invocation.signal, maintenanceSignal]);
      const proposal = await generateProposal(ctx, invocation, signal);
      return { kind: "success", text: JSON.stringify(proposal) };
    })
  });
  ctx.commands.register({
    name: "split-conversation-seed",
    description: "\u5199\u5165\u62C6\u5206\u5B50\u4F1A\u8BDD\u7684\u4E13\u5C5E checkpoint",
    input: { hint: "<internal-json>" },
    recordInput: false,
    handler: (invocation) => invocation.agent.runMaintenance(async (maintenanceSignal) => {
      const signal = AbortSignal.any([invocation.signal, maintenanceSignal]);
      const payload = await seedChild(ctx, invocation, signal);
      return { kind: "success", text: `\u5DF2\u5199\u5165\u4E3B\u9898 checkpoint\uFF1A${payload.title}` };
    })
  });
}
export {
  apply,
  inject,
  name
};
