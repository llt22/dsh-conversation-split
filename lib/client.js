window.__ModuleLoader__.load({ id: "dsh-conversation-split", factory: (require) => { var module = { exports: {} }; var exports = module.exports;
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client-entry.js
var client_entry_exports = {};
__export(client_entry_exports, {
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(client_entry_exports);
var import_react = __toESM(require("react"), 1);
var import_react_dom = require("react-dom");

// src/core.js
var MAX_BRANCHES = 5;
var MAX_CHECKPOINT_LENGTH = 2e4;
function latestAssistantMessageId(snapshot) {
  const order = snapshot?.chat?.order;
  const nodes = snapshot?.chat?.nodes;
  if (!Array.isArray(order) || typeof nodes?.get !== "function") return void 0;
  for (let index = order.length - 1; index >= 0; index -= 1) {
    const node = nodes.get(order[index]);
    if (node?.kind !== "turn-tail") continue;
    const messageId = node.data?.closing?.finalNode?.messageId;
    if (typeof messageId === "string" && messageId.length > 0) return messageId;
  }
  return void 0;
}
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

// src/client-entry.js
var inject = ["slots", "sessions"];
var STYLE_ID = "dsh-conversation-split-styles";
var AUTO_OPEN_SESSIONS = /* @__PURE__ */ new Set();
var CSS = `
.dsh-split-card{border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-markdown-code-block);border-radius:12px;margin:4px 0;padding:14px 16px;color:var(--dsw-alias-label-primary);font-size:13px;line-height:1.5}
.dsh-split-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}.dsh-split-title{font-size:14px;font-weight:600}.dsh-split-muted{color:var(--dsw-alias-label-tertiary)}
.dsh-split-workspace{display:grid;grid-template-columns:250px minmax(0,1fr);gap:18px;align-items:start}.dsh-split-topic-list{display:flex;flex-direction:column;gap:6px}.dsh-split-topic{display:flex;align-items:stretch;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:transparent;overflow:hidden}.dsh-split-topic[data-selected=true]{border-color:var(--dsw-alias-state-business-primary);background:var(--dsw-alias-interactive-bg-hover)}.dsh-split-topic-main{min-width:0;flex:1;border:0;background:transparent;color:inherit;text-align:left;padding:10px 11px;cursor:pointer;font:inherit}.dsh-split-topic-title{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.dsh-split-topic-summary{margin-top:3px;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:17px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.dsh-split-topic-remove{width:32px;flex:none;border:0;border-left:1px solid transparent;background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer;font-size:18px}.dsh-split-topic-remove:hover{border-left-color:var(--dsw-alias-border-l1);background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-state-error-primary)}.dsh-split-topic-remove:disabled,.dsh-split-topic-main:disabled{cursor:default;opacity:.45}.dsh-split-detail{min-width:0}.dsh-split-detail-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px}.dsh-split-detail-label{font-size:13px;font-weight:600}.dsh-split-preview{border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-markdown-code-block);border-radius:10px;padding:14px 16px;overflow-wrap:anywhere;font-size:13px;line-height:1.65}.dsh-split-preview-line+.dsh-split-preview-line{margin-top:7px}.dsh-split-preview-heading{font-weight:650;font-size:14px;margin-top:13px}.dsh-split-preview-heading:first-child{margin-top:0}.dsh-split-preview-list{display:flex;gap:8px}.dsh-split-preview-bullet{flex:none;color:var(--dsw-alias-label-tertiary)}.dsh-split-preview-space{height:5px}.dsh-split-edit-toggle{border:0;background:transparent;color:var(--dsw-alias-state-business-primary);cursor:pointer;padding:4px 0;font:inherit}.dsh-split-empty{padding:42px 20px;text-align:center;color:var(--dsw-alias-label-tertiary);border:1px dashed var(--dsw-alias-border-l1);border-radius:10px}
.dsh-split-input,.dsh-split-textarea{box-sizing:border-box;width:100%;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);border-radius:7px;outline:none;padding:7px 9px;font:inherit}.dsh-split-textarea{min-height:320px;resize:vertical;font-family:var(--ds-font-family-code)}
.dsh-split-input:focus,.dsh-split-textarea:focus{border-color:var(--dsw-alias-state-business-primary)}.dsh-split-button{border:0;border-radius:7px;padding:7px 11px;cursor:pointer;background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary);font:inherit}.dsh-split-button[data-primary=true]{background:var(--dsw-alias-state-business-primary);color:white}.dsh-split-button:disabled{opacity:.45;cursor:default}
.dsh-split-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:12px}.dsh-split-results{margin:10px 0 0;padding-left:20px}.dsh-split-error{color:var(--dsw-alias-state-error-primary);white-space:pre-wrap}.dsh-split-success{color:var(--dsw-alias-state-success-primary)}
.dsh-split-running{display:flex;align-items:center;gap:10px;margin-top:7px}.dsh-split-spinner{width:15px;height:15px;box-sizing:border-box;border:2px solid var(--dsw-alias-border-l2);border-top-color:var(--dsw-alias-label-secondary);border-radius:50%;animation:dsh-split-spin .8s linear infinite;flex:none}@keyframes dsh-split-spin{to{transform:rotate(360deg)}}
.dsh-split-action{width:28px;height:28px;color:var(--dsw-alias-label-tertiary);cursor:pointer;background:transparent;border:none;border-radius:28px;display:inline-flex;align-items:center;justify-content:center;padding:6px;order:1}.dsh-split-action:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary)}.dsh-split-action:disabled{cursor:default;opacity:.4}.dsh-split-action[data-running=true] svg{animation:dsh-split-spin .8s linear infinite}.dsh-split-action~span{order:2}
.dsh-split-card-row{display:flex;align-items:center;justify-content:space-between;gap:16px}.dsh-split-card-copy{min-width:0}.dsh-split-card-action{flex:none}
.dsh-split-modal-root{position:fixed;inset:0;z-index:10000;display:grid;place-items:center;padding:24px}.dsh-split-modal-mask{position:absolute;inset:0;background:color-mix(in srgb,var(--dsw-alias-bg-base) 72%,transparent);backdrop-filter:blur(5px)}.dsh-split-modal{position:relative;box-sizing:border-box;width:min(900px,calc(100vw - 48px));max-height:calc(100vh - 48px);background:var(--dsw-alias-bg-base);border:1px solid var(--dsw-alias-border-l1);border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.24);display:flex;flex-direction:column;color:var(--dsw-alias-label-primary);overflow:hidden}.dsh-split-modal-head{padding:18px 20px 14px;border-bottom:1px solid var(--dsw-alias-border-l1);display:flex;align-items:flex-start;justify-content:space-between;gap:16px}.dsh-split-modal-title{font-size:18px;font-weight:600;line-height:26px}.dsh-split-modal-description{margin-top:3px;color:var(--dsw-alias-label-tertiary);font-size:13px}.dsh-split-modal-close{width:28px;height:28px;border:0;border-radius:50%;background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer;font-size:22px;line-height:24px}.dsh-split-modal-close:hover{background:var(--dsw-alias-interactive-bg-hover)}.dsh-split-modal-close:disabled{opacity:.4;cursor:default}.dsh-split-modal-body{padding:16px 20px;overflow:auto;min-height:0}.dsh-split-modal-body[data-running=true]{min-height:240px;display:grid;place-items:center}.dsh-split-modal-footer{padding:12px 20px;border-top:1px solid var(--dsw-alias-border-l1);display:flex;align-items:center;justify-content:flex-end;gap:8px}.dsh-split-running-large{display:flex;flex-direction:column;align-items:center;text-align:center;gap:12px}.dsh-split-running-large .dsh-split-spinner{width:28px;height:28px;border-width:3px}.dsh-split-modal-note{margin-bottom:12px;color:var(--dsw-alias-label-tertiary);font-size:13px}
@media(max-width:700px){.dsh-split-workspace{grid-template-columns:1fr}.dsh-split-topic-summary{display:none}}
`;
function installStyles() {
  if (document.getElementById(STYLE_ID) !== null) return () => {
  };
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.appendChild(style);
  return () => style.remove();
}
function errorText(error) {
  return error instanceof Error ? error.message : String(error);
}
function branchDraft(branch, index) {
  return { id: String(index), title: branch.title, checkpoint: branch.checkpoint };
}
function checkpointSummary(checkpoint) {
  const line = checkpoint.split("\n").map((item) => item.trim()).find((item) => item !== "") ?? "\u6682\u65E0\u5185\u5BB9";
  const plain = line.replace(/^#{1,6}\s+/, "").replace(/^[-*+]\s+/, "");
  return plain.length > 72 ? `${plain.slice(0, 72)}\u2026` : plain;
}
function checkpointPreview(checkpoint) {
  return checkpoint.split("\n").map((line, index) => {
    const key = `${index}-${line}`;
    if (line.trim() === "") return import_react.default.createElement("div", { className: "dsh-split-preview-space", key });
    const heading = line.match(/^#{1,6}\s+(.+)$/);
    if (heading !== null) {
      return import_react.default.createElement("div", { className: "dsh-split-preview-heading", key }, heading[1]);
    }
    const unordered = line.match(/^\s*[-*+]\s+(.+)$/);
    const ordered = line.match(/^\s*(\d+[.)])\s+(.+)$/);
    if (unordered !== null || ordered !== null) {
      return import_react.default.createElement(
        "div",
        { className: "dsh-split-preview-line dsh-split-preview-list", key },
        import_react.default.createElement("span", { className: "dsh-split-preview-bullet" }, ordered?.[1] ?? "\u2022"),
        import_react.default.createElement("span", null, unordered?.[1] ?? ordered[2])
      );
    }
    return import_react.default.createElement("div", { className: "dsh-split-preview-line", key }, line);
  });
}
function StatusCard({ title, children, error = false, actionLabel, onAction, running = false }) {
  return import_react.default.createElement(
    "div",
    { className: "dsh-split-card" },
    import_react.default.createElement(
      "div",
      { className: "dsh-split-card-row" },
      import_react.default.createElement(
        "div",
        { className: "dsh-split-card-copy" },
        import_react.default.createElement("div", { className: "dsh-split-title" }, title),
        import_react.default.createElement("div", { className: error ? "dsh-split-error" : "dsh-split-muted" }, children)
      ),
      actionLabel === void 0 ? null : import_react.default.createElement("button", {
        type: "button",
        className: "dsh-split-button dsh-split-card-action",
        onClick: onAction
      }, actionLabel)
    ),
    running ? import_react.default.createElement(
      "div",
      { className: "dsh-split-running" },
      import_react.default.createElement("span", { className: "dsh-split-spinner", "aria-hidden": true })
    ) : null
  );
}
function useElapsed(active) {
  const [seconds, setSeconds] = import_react.default.useState(0);
  import_react.default.useEffect(() => {
    if (!active) {
      setSeconds(0);
      return void 0;
    }
    const startedAt = Date.now();
    const timer = window.setInterval(() => setSeconds(Math.floor((Date.now() - startedAt) / 1e3)), 1e3);
    return () => window.clearInterval(timer);
  }, [active]);
  return seconds;
}
function RunningIndicator({ seconds, large = false }) {
  return import_react.default.createElement(
    "div",
    {
      className: large ? "dsh-split-running-large" : "dsh-split-running",
      "aria-live": "polite"
    },
    import_react.default.createElement("span", { className: "dsh-split-spinner", "aria-hidden": true }),
    import_react.default.createElement("span", { className: "dsh-split-muted" }, `\u6A21\u578B\u6B63\u5728\u8BC6\u522B\u53EF\u72EC\u7ACB\u7EE7\u7EED\u7684\u4E3B\u9898 \xB7 \u5DF2\u7B49\u5F85 ${seconds} \u79D2`)
  );
}
function SplitModal({ open, onClose, title, description, children, footer, busy = false, running = false }) {
  import_react.default.useEffect(() => {
    if (!open) return void 0;
    const onKeyDown = (event) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [busy, onClose, open]);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(import_react.default.createElement(
    "div",
    { className: "dsh-split-modal-root" },
    import_react.default.createElement("div", {
      className: "dsh-split-modal-mask",
      "aria-hidden": true,
      onClick: busy ? void 0 : onClose
    }),
    import_react.default.createElement(
      "div",
      {
        className: "dsh-split-modal",
        role: "dialog",
        "aria-modal": true,
        "aria-label": title
      },
      import_react.default.createElement(
        "div",
        { className: "dsh-split-modal-head" },
        import_react.default.createElement(
          "div",
          null,
          import_react.default.createElement("div", { className: "dsh-split-modal-title" }, title),
          description === void 0 ? null : import_react.default.createElement("div", { className: "dsh-split-modal-description" }, description)
        ),
        import_react.default.createElement("button", {
          type: "button",
          className: "dsh-split-modal-close",
          "aria-label": "\u5173\u95ED",
          disabled: busy,
          onClick: onClose
        }, "\xD7")
      ),
      import_react.default.createElement("div", { className: "dsh-split-modal-body", "data-running": running || void 0 }, children),
      footer === void 0 ? null : import_react.default.createElement("div", { className: "dsh-split-modal-footer" }, footer)
    )
  ), document.body);
}
function consumeAutoOpen(sessionId) {
  const autoOpen = AUTO_OPEN_SESSIONS.has(sessionId);
  AUTO_OPEN_SESSIONS.delete(sessionId);
  return autoOpen;
}
function SplitIcon() {
  return import_react.default.createElement(
    "svg",
    {
      width: 16,
      height: 16,
      viewBox: "0 0 16 16",
      fill: "none",
      xmlns: "http://www.w3.org/2000/svg",
      "aria-hidden": true
    },
    import_react.default.createElement("path", {
      d: "M3 2.25V5.5C3 6.88 4.12 8 5.5 8H10.5M10.5 8L8.6 6.1M10.5 8L8.6 9.9M3 8V10.5C3 11.88 4.12 13 5.5 13H10.5M10.5 13L8.6 11.1M10.5 13L8.6 14.9",
      stroke: "currentColor",
      strokeWidth: 1.4,
      strokeLinecap: "round",
      strokeLinejoin: "round"
    }),
    import_react.default.createElement("circle", { cx: 3, cy: 2.25, r: 1.25, fill: "currentColor" })
  );
}
function SplitAssistantAction({ messageId, sessionId, useSession }) {
  const latestMessageId = useSession(latestAssistantMessageId);
  const running = useSession((snapshot) => snapshot.running);
  const [pending, setPending] = import_react.default.useState(false);
  if (messageId !== latestMessageId) return null;
  const execute = async () => {
    if (pending || running) return;
    const session = SplitAssistantAction.ctx.sessions.binding(sessionId)?.session;
    if (session === void 0) return;
    setPending(true);
    AUTO_OPEN_SESSIONS.add(sessionId);
    try {
      const result = await session.command("/split-conversation");
      if (!result.ok) {
        AUTO_OPEN_SESSIONS.delete(sessionId);
        console.error("[dsh-conversation-split] command failed:", result.error.message);
      } else if (!result.value.matched) {
        AUTO_OPEN_SESSIONS.delete(sessionId);
        console.error("[dsh-conversation-split] split-conversation command is unavailable");
      }
    } catch (error) {
      AUTO_OPEN_SESSIONS.delete(sessionId);
      console.error("[dsh-conversation-split] command failed:", error);
    } finally {
      setPending(false);
    }
  };
  const label = pending ? "\u6B63\u5728\u6574\u7406\u4F1A\u8BDD" : running ? "\u4F1A\u8BDD\u8FD0\u884C\u4E2D\uFF0C\u6682\u65F6\u4E0D\u80FD\u6574\u7406" : "\u6574\u7406\u4E3A\u591A\u4E2A\u5BF9\u8BDD";
  return import_react.default.createElement("button", {
    type: "button",
    className: "dsh-split-action",
    title: label,
    "aria-label": label,
    "data-running": pending || void 0,
    disabled: pending || running,
    onClick: execute
  }, import_react.default.createElement(SplitIcon));
}
function SplitCommandCard({ node, sessionId }) {
  const proposalResult = import_react.default.useMemo(() => {
    if (node.outcome?.kind !== "success" || node.outcome.text === void 0) return null;
    try {
      return { proposal: parseStoredProposal(node.outcome.text) };
    } catch (error) {
      return { error: errorText(error) };
    }
  }, [node.outcome]);
  const proposal = proposalResult?.proposal;
  const [branches, setBranches] = import_react.default.useState(() => proposal?.branches.map(branchDraft) ?? []);
  const [busy, setBusy] = import_react.default.useState(false);
  const [results, setResults] = import_react.default.useState([]);
  const [open, setOpen] = import_react.default.useState(() => consumeAutoOpen(sessionId));
  const [selectedBranchId, setSelectedBranchId] = import_react.default.useState(() => proposal?.branches.length ? "0" : null);
  const [editingCheckpoint, setEditingCheckpoint] = import_react.default.useState(false);
  const seconds = useElapsed(node.outcome === null);
  const closeModal = import_react.default.useCallback(() => {
    if (!busy) setOpen(false);
  }, [busy]);
  import_react.default.useEffect(() => {
    const nextBranches = proposal?.branches.map(branchDraft) ?? [];
    setBranches(nextBranches);
    setSelectedBranchId(nextBranches[0]?.id ?? null);
    setEditingCheckpoint(false);
    setResults([]);
  }, [proposal]);
  import_react.default.useEffect(() => {
    if (branches.some((branch) => branch.id === selectedBranchId)) return;
    setSelectedBranchId(branches[0]?.id ?? null);
    setEditingCheckpoint(false);
  }, [branches, selectedBranchId]);
  const messageState = (title, message, error = false, running = false) => import_react.default.createElement(
    import_react.default.Fragment,
    null,
    import_react.default.createElement(StatusCard, {
      title,
      error,
      running,
      actionLabel: running ? "\u67E5\u770B\u8FDB\u5EA6" : "\u67E5\u770B",
      onAction: () => setOpen(true)
    }, message),
    import_react.default.createElement(SplitModal, {
      open,
      onClose: closeModal,
      title,
      description: running ? "\u6574\u7406\u5B8C\u6210\u540E\u4F1A\u5728\u8FD9\u91CC\u663E\u793A\u53EF\u7F16\u8F91\u7684\u5206\u652F\u8349\u7A3F\u3002" : void 0,
      running,
      footer: running ? void 0 : import_react.default.createElement("button", {
        type: "button",
        className: "dsh-split-button",
        onClick: closeModal
      }, "\u5173\u95ED")
    }, running ? import_react.default.createElement(RunningIndicator, { seconds, large: true }) : import_react.default.createElement("div", { className: error ? "dsh-split-error" : "dsh-split-muted" }, message))
  );
  if (node.outcome === null) return messageState("\u6B63\u5728\u6574\u7406\u4F1A\u8BDD", `\u6A21\u578B\u6B63\u5728\u8BC6\u522B\u4E3B\u9898 \xB7 \u5DF2\u7B49\u5F85 ${seconds} \u79D2`, false, true);
  if (node.outcome.kind === "error") return messageState("\u6574\u7406\u5931\u8D25", node.outcome.text ?? "\u672A\u77E5\u9519\u8BEF", true);
  if (proposalResult?.error !== void 0) return messageState("\u62C6\u5206\u8349\u7A3F\u65E0\u6548", proposalResult.error, true);
  if (proposal === void 0) return messageState("\u62C6\u5206\u8349\u7A3F\u4E3A\u7A7A", "\u547D\u4EE4\u6CA1\u6709\u8FD4\u56DE\u53EF\u7528\u8349\u7A3F", true);
  if (proposal.sourceSessionId !== sessionId) {
    return import_react.default.createElement(StatusCard, { title: "\u7236\u4F1A\u8BDD\u62C6\u5206\u8349\u7A3F" }, "\u6B64\u8349\u7A3F\u968F\u5386\u53F2\u8FDB\u5165\u4E86\u5B50\u4F1A\u8BDD\uFF0C\u8BF7\u56DE\u5230\u539F\u4F1A\u8BDD\u521B\u5EFA\u6216\u67E5\u770B\u5176\u4ED6\u5206\u652F\u3002");
  }
  const updateBranch = (id, patch) => setBranches((current) => current.map((branch) => branch.id === id ? { ...branch, ...patch } : branch));
  const removeBranch = (id) => setBranches((current) => current.filter((branch) => branch.id !== id));
  const selectedBranch = branches.find((branch) => branch.id === selectedBranchId);
  const createBranches = async () => {
    setBusy(true);
    setResults([]);
    const nextResults = [];
    for (const branch of branches) {
      let childId;
      try {
        if (branch.title.trim() === "" || branch.checkpoint.trim() === "") throw new Error("\u6807\u9898\u548C checkpoint \u4E0D\u80FD\u4E3A\u7A7A");
        if (branch.title.trim().length > 80) throw new Error("\u6807\u9898\u4E0D\u80FD\u8D85\u8FC7 80 \u4E2A\u5B57\u7B26");
        if (branch.checkpoint.trim().length > MAX_CHECKPOINT_LENGTH) {
          throw new Error(`checkpoint \u4E0D\u80FD\u8D85\u8FC7 ${MAX_CHECKPOINT_LENGTH} \u4E2A\u5B57\u7B26`);
        }
        childId = await SplitCommandCard.ctx.sessions.fork({
          sessionId,
          atSeq: proposal.boundarySeq
        });
        const child = SplitCommandCard.ctx.sessions.binding(childId)?.session;
        if (child === void 0) throw new Error(`\u5B50\u4F1A\u8BDD ${childId} \u5728\u672C\u5730\u4E0D\u53EF\u7528`);
        const payload = {
          sourceSessionId: proposal.sourceSessionId,
          sourceCommandId: node.commandId,
          title: branch.title,
          checkpoint: branch.checkpoint
        };
        const seeded = await child.command(`/split-conversation-seed ${JSON.stringify(payload)}`);
        if (!seeded.ok) throw new Error(`${seeded.error.code}: ${seeded.error.message}`);
        if (!seeded.value.matched) throw new Error("\u5B50\u4F1A\u8BDD\u672A\u52A0\u8F7D split-conversation-seed \u547D\u4EE4");
        const renamed = await child.rename(branch.title);
        if (!renamed.ok) throw new Error(`\u91CD\u547D\u540D\u5931\u8D25\uFF1A${renamed.error.code}: ${renamed.error.message}`);
        nextResults.push({ title: branch.title, childId, ok: true });
      } catch (error) {
        nextResults.push({ title: branch.title, childId, ok: false, error: errorText(error) });
      }
      setResults([...nextResults]);
    }
    setBusy(false);
  };
  const editor = import_react.default.createElement(
    import_react.default.Fragment,
    null,
    import_react.default.createElement("div", { className: "dsh-split-modal-note" }, `\u8BC6\u522B\u51FA ${branches.length} \u4E2A\u4E3B\u9898\u3002\u4F60\u53EF\u4EE5\u4FEE\u6539\u6807\u9898\u548C checkpoint\uFF0C\u539F\u4F1A\u8BDD\u4E0D\u4F1A\u6539\u53D8\u3002`),
    import_react.default.createElement(
      "div",
      { className: "dsh-split-workspace" },
      import_react.default.createElement("div", { className: "dsh-split-topic-list", "aria-label": "\u4E3B\u9898\u5217\u8868" }, branches.map((branch, index) => import_react.default.createElement(
        "div",
        {
          className: "dsh-split-topic",
          key: branch.id,
          "data-selected": branch.id === selectedBranchId || void 0
        },
        import_react.default.createElement(
          "button",
          {
            type: "button",
            className: "dsh-split-topic-main",
            disabled: busy,
            onClick: () => {
              setSelectedBranchId(branch.id);
              setEditingCheckpoint(false);
            }
          },
          import_react.default.createElement("div", { className: "dsh-split-topic-title" }, `${index + 1}. ${branch.title || "\u672A\u547D\u540D\u4E3B\u9898"}`),
          import_react.default.createElement("div", { className: "dsh-split-topic-summary" }, checkpointSummary(branch.checkpoint))
        ),
        import_react.default.createElement("button", {
          type: "button",
          className: "dsh-split-topic-remove",
          disabled: busy,
          title: `\u5220\u9664\u4E3B\u9898 ${index + 1}`,
          "aria-label": `\u5220\u9664\u4E3B\u9898 ${index + 1}`,
          onClick: () => removeBranch(branch.id)
        }, "\xD7")
      ))),
      selectedBranch === void 0 ? import_react.default.createElement("div", { className: "dsh-split-empty" }, "\u6CA1\u6709\u53EF\u7F16\u8F91\u7684\u4E3B\u9898") : import_react.default.createElement(
        "div",
        { className: "dsh-split-detail" },
        import_react.default.createElement(
          "div",
          { className: "dsh-split-detail-head" },
          import_react.default.createElement("div", { className: "dsh-split-detail-label" }, "\u4E3B\u9898\u6807\u9898"),
          import_react.default.createElement("button", {
            type: "button",
            className: "dsh-split-edit-toggle",
            disabled: busy,
            onClick: () => setEditingCheckpoint((current) => !current)
          }, editingCheckpoint ? "\u67E5\u770B\u9884\u89C8" : "\u7F16\u8F91\u539F\u6587")
        ),
        import_react.default.createElement("input", {
          className: "dsh-split-input",
          value: selectedBranch.title,
          disabled: busy,
          "aria-label": "\u5F53\u524D\u4E3B\u9898\u6807\u9898",
          onChange: (event) => updateBranch(selectedBranch.id, { title: event.target.value })
        }),
        import_react.default.createElement("div", { className: "dsh-split-detail-label", style: { margin: "16px 0 8px" } }, "\u5206\u652F\u4E0A\u4E0B\u6587"),
        editingCheckpoint ? import_react.default.createElement("textarea", {
          className: "dsh-split-textarea",
          value: selectedBranch.checkpoint,
          disabled: busy,
          "aria-label": "\u5F53\u524D\u4E3B\u9898 checkpoint",
          onChange: (event) => updateBranch(selectedBranch.id, { checkpoint: event.target.value })
        }) : import_react.default.createElement("div", { className: "dsh-split-preview" }, checkpointPreview(selectedBranch.checkpoint))
      )
    ),
    results.length === 0 ? null : import_react.default.createElement("ul", { className: "dsh-split-results" }, results.map((result) => import_react.default.createElement(
      "li",
      { key: `${result.title}-${result.childId ?? "failed"}`, className: result.ok ? "dsh-split-success" : "dsh-split-error" },
      result.ok ? import_react.default.createElement("button", {
        type: "button",
        className: "dsh-split-button",
        onClick: () => SplitCommandCard.ctx.sessions.open(result.childId)
      }, `\u6253\u5F00\uFF1A${result.title}`) : `${result.title}\uFF1A${result.error}${result.childId === void 0 ? "" : `\uFF08\u5DF2\u521B\u5EFA ${result.childId}\uFF0C\u4F46\u521D\u59CB\u5316\u672A\u5B8C\u6210\uFF09`}`
    )))
  );
  const footer = import_react.default.createElement(
    import_react.default.Fragment,
    null,
    import_react.default.createElement("button", {
      type: "button",
      className: "dsh-split-button",
      disabled: busy,
      onClick: closeModal
    }, results.length > 0 ? "\u5173\u95ED" : "\u53D6\u6D88"),
    results.length > 0 ? null : import_react.default.createElement("button", {
      type: "button",
      className: "dsh-split-button",
      "data-primary": true,
      disabled: busy || branches.length < 2,
      onClick: createBranches
    }, busy ? `\u6B63\u5728\u521B\u5EFA ${results.length + 1}/${branches.length}\u2026` : branches.length < 2 ? "\u81F3\u5C11\u4FDD\u7559 2 \u4E2A\u4E3B\u9898" : `\u521B\u5EFA ${branches.length} \u4E2A\u5BF9\u8BDD`)
  );
  const succeeded = results.filter((result) => result.ok).length;
  const failed = results.length - succeeded;
  const resultSummary = failed === 0 ? `\u5DF2\u521B\u5EFA ${succeeded} \u4E2A\u5BF9\u8BDD` : succeeded === 0 ? `${failed} \u4E2A\u4E3B\u9898\u5747\u521B\u5EFA\u5931\u8D25` : `\u5DF2\u521B\u5EFA ${succeeded} \u4E2A\u5BF9\u8BDD\uFF0C${failed} \u4E2A\u5931\u8D25`;
  return import_react.default.createElement(
    import_react.default.Fragment,
    null,
    import_react.default.createElement(StatusCard, {
      title: results.length > 0 ? succeeded > 0 ? "\u6279\u91CF\u521B\u5EFA\u5DF2\u5B8C\u6210" : "\u6279\u91CF\u521B\u5EFA\u5931\u8D25" : "\u4F1A\u8BDD\u6574\u7406\u5B8C\u6210",
      actionLabel: results.length > 0 ? "\u67E5\u770B\u7ED3\u679C" : "\u67E5\u770B\u5E76\u521B\u5EFA",
      onAction: () => setOpen(true)
    }, results.length > 0 ? resultSummary : `\u5DF2\u8BC6\u522B ${branches.length} \u4E2A\u4E3B\u9898`),
    import_react.default.createElement(SplitModal, {
      open,
      onClose: closeModal,
      title: "\u6574\u7406\u4E3A\u591A\u4E2A\u5BF9\u8BDD",
      description: "\u68C0\u67E5\u5E76\u7F16\u8F91\u6BCF\u4E2A\u5206\u652F\uFF0C\u7136\u540E\u4E00\u6B21\u521B\u5EFA\u591A\u4E2A\u72EC\u7ACB\u5BF9\u8BDD\u3002",
      busy,
      footer
    }, editor)
  );
}
function apply(ctx) {
  SplitCommandCard.ctx = ctx;
  SplitAssistantAction.ctx = ctx;
  ctx.effect(installStyles, "dsh-conversation-split: styles");
  ctx.slots.inject("conversation.chat.assistant-actions", () => ctx.slots.register({
    name: "conversation.chat.assistant-actions",
    id: "conversation-split",
    order: 100
  }, SplitAssistantAction));
  ctx.slots.inject("conversation.chat.commandview", () => ctx.slots.register({
    name: "conversation.chat.commandview",
    key: "split-conversation"
  }, SplitCommandCard));
}
return module.exports; } });
