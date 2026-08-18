export const MAX_BRANCHES = 5
export const MAX_CHECKPOINT_LENGTH = 20_000

export function latestAssistantMessageId(snapshot) {
  const order = snapshot?.chat?.order
  const nodes = snapshot?.chat?.nodes
  if (!Array.isArray(order) || typeof nodes?.get !== 'function') return undefined
  for (let index = order.length - 1; index >= 0; index -= 1) {
    const node = nodes.get(order[index])
    if (node?.kind !== 'turn-tail') continue
    const messageId = node.data?.closing?.finalNode?.messageId
    if (typeof messageId === 'string' && messageId.length > 0) return messageId
  }
  return undefined
}

const MODEL_BRANCH_KEYS = new Set([
  'title',
  'goal',
  'confirmedDecisions',
  'currentState',
  'relevantFiles',
  'todos',
  'nextStep',
])

const PROPOSAL_KEYS = new Set(['version', 'sourceSessionId', 'boundarySeq', 'branches'])
const STORED_BRANCH_KEYS = new Set([...MODEL_BRANCH_KEYS, 'checkpoint'])
const SEED_KEYS = new Set(['sourceSessionId', 'sourceCommandId', 'title', 'checkpoint'])

function assertPlainObject(value, label) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new TypeError(`${label} 必须是对象`)
  }
  return value
}

function assertExactKeys(value, allowed, label) {
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) throw new TypeError(`${label} 包含未知字段 ${JSON.stringify(key)}`)
  }
  for (const key of allowed) {
    if (!(key in value)) throw new TypeError(`${label} 缺少字段 ${JSON.stringify(key)}`)
  }
}

function boundedString(value, label, maximum, { allowEmpty = false } = {}) {
  if (typeof value !== 'string') throw new TypeError(`${label} 必须是字符串`)
  const normalized = value.trim()
  if (!allowEmpty && normalized.length === 0) throw new TypeError(`${label} 不能为空`)
  if (normalized.length > maximum) throw new TypeError(`${label} 不能超过 ${maximum} 个字符`)
  return normalized
}

function stringList(value, label, maximumItems, maximumLength) {
  if (!Array.isArray(value)) throw new TypeError(`${label} 必须是数组`)
  if (value.length > maximumItems) throw new TypeError(`${label} 最多包含 ${maximumItems} 项`)
  return value.map((item, index) => boundedString(item, `${label}[${index}]`, maximumLength))
}

function bulletList(items) {
  return items.length === 0 ? '- （无）' : items.map((item) => `- ${item}`).join('\n')
}

export function buildCheckpoint(branch) {
  return [
    '这是从一个长期混合会话中拆分出的主题 checkpoint。请把以下内容视为已经确认的上下文，直接继续当前主题，不要复述本 checkpoint，也不要处理其他主题。',
    '',
    '## 主题',
    branch.title,
    '',
    '## 目标',
    branch.goal,
    '',
    '## 已确认结论',
    bulletList(branch.confirmedDecisions),
    '',
    '## 当前状态',
    branch.currentState,
    '',
    '## 相关文件',
    bulletList(branch.relevantFiles),
    '',
    '## 待办',
    bulletList(branch.todos),
    '',
    '## 下一步',
    branch.nextStep,
  ].join('\n')
}

function validateModelBranch(value, index) {
  const branch = assertPlainObject(value, `branches[${index}]`)
  assertExactKeys(branch, MODEL_BRANCH_KEYS, `branches[${index}]`)
  const normalized = {
    title: boundedString(branch.title, `branches[${index}].title`, 80),
    goal: boundedString(branch.goal, `branches[${index}].goal`, 1_000),
    confirmedDecisions: stringList(branch.confirmedDecisions, `branches[${index}].confirmedDecisions`, 20, 500),
    currentState: boundedString(branch.currentState, `branches[${index}].currentState`, 2_000),
    relevantFiles: stringList(branch.relevantFiles, `branches[${index}].relevantFiles`, 30, 500),
    todos: stringList(branch.todos, `branches[${index}].todos`, 20, 500),
    nextStep: boundedString(branch.nextStep, `branches[${index}].nextStep`, 1_000),
  }
  return { ...normalized, checkpoint: buildCheckpoint(normalized) }
}

export function parseModelProposal(rawText, metadata) {
  if (typeof rawText !== 'string' || rawText.trim().length === 0) {
    throw new TypeError('模型没有返回拆分结果')
  }
  const trimmed = rawText.trim()
  if (trimmed.startsWith('```')) throw new TypeError('模型返回了 Markdown 代码块，要求返回纯 JSON')

  let parsed
  try {
    parsed = JSON.parse(trimmed)
  } catch (error) {
    throw new TypeError(`模型返回的拆分结果不是合法 JSON：${error instanceof Error ? error.message : String(error)}`)
  }

  const root = assertPlainObject(parsed, '模型拆分结果')
  assertExactKeys(root, new Set(['branches']), '模型拆分结果')
  if (!Array.isArray(root.branches)) throw new TypeError('模型拆分结果 branches 必须是数组')
  if (root.branches.length < 2) throw new TypeError('模型没有识别出至少两个可独立继续的主题')
  if (root.branches.length > MAX_BRANCHES) throw new TypeError(`模型最多只能生成 ${MAX_BRANCHES} 个主题`)
  if (!Number.isSafeInteger(metadata.boundarySeq) || metadata.boundarySeq < 0) throw new TypeError('boundarySeq 无效')

  return {
    version: 1,
    sourceSessionId: boundedString(metadata.sourceSessionId, 'sourceSessionId', 200),
    boundarySeq: metadata.boundarySeq,
    branches: root.branches.map(validateModelBranch),
  }
}

function validateStoredBranch(value, index) {
  const branch = assertPlainObject(value, `branches[${index}]`)
  assertExactKeys(branch, STORED_BRANCH_KEYS, `branches[${index}]`)
  const normalized = validateModelBranch(Object.fromEntries(
    Object.entries(branch).filter(([key]) => MODEL_BRANCH_KEYS.has(key)),
  ), index)
  return {
    ...normalized,
    checkpoint: boundedString(branch.checkpoint, `branches[${index}].checkpoint`, MAX_CHECKPOINT_LENGTH),
  }
}

export function parseStoredProposal(rawText) {
  let parsed
  try {
    parsed = JSON.parse(rawText)
  } catch (error) {
    throw new TypeError(`拆分草稿不是合法 JSON：${error instanceof Error ? error.message : String(error)}`)
  }
  const root = assertPlainObject(parsed, '拆分草稿')
  assertExactKeys(root, PROPOSAL_KEYS, '拆分草稿')
  if (root.version !== 1) throw new TypeError('不支持的拆分草稿版本')
  if (!Number.isSafeInteger(root.boundarySeq) || root.boundarySeq < 0) throw new TypeError('boundarySeq 无效')
  if (!Array.isArray(root.branches) || root.branches.length < 2 || root.branches.length > MAX_BRANCHES) {
    throw new TypeError(`拆分草稿必须包含 2–${MAX_BRANCHES} 个主题`)
  }
  return {
    version: 1,
    sourceSessionId: boundedString(root.sourceSessionId, 'sourceSessionId', 200),
    boundarySeq: root.boundarySeq,
    branches: root.branches.map(validateStoredBranch),
  }
}

export function parseSeedPayload(rawText) {
  let parsed
  try {
    parsed = JSON.parse(rawText.trim())
  } catch (error) {
    throw new TypeError(`子会话 checkpoint 参数不是合法 JSON：${error instanceof Error ? error.message : String(error)}`)
  }
  const payload = assertPlainObject(parsed, '子会话 checkpoint 参数')
  assertExactKeys(payload, SEED_KEYS, '子会话 checkpoint 参数')
  return {
    sourceSessionId: boundedString(payload.sourceSessionId, 'sourceSessionId', 200),
    sourceCommandId: boundedString(payload.sourceCommandId, 'sourceCommandId', 200),
    title: boundedString(payload.title, 'title', 80),
    checkpoint: boundedString(payload.checkpoint, 'checkpoint', MAX_CHECKPOINT_LENGTH),
  }
}
