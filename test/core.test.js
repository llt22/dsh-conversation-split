import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MAX_BRANCHES,
  buildCheckpoint,
  latestAssistantMessageId,
  parseModelProposal,
  parseSeedPayload,
  parseStoredProposal,
} from '../src/core.js'

function branch(overrides = {}) {
  return {
    title: '远程控制',
    goal: '让 DSH 支持远程操作',
    confirmedDecisions: ['优先采用 ACP 路线'],
    currentState: '已完成方案比较，尚未实现',
    relevantFiles: ['src/acp.js'],
    todos: ['验证 Paseo 协议'],
    nextStep: '实现最小连接原型',
    ...overrides,
  }
}

test('parseModelProposal creates independent checkpoints and metadata', () => {
  const proposal = parseModelProposal(JSON.stringify({ branches: [branch(), branch({ title: '桌面启动器' })] }), {
    sourceSessionId: 'session-parent',
    boundarySeq: 42,
  })
  assert.equal(proposal.version, 1)
  assert.equal(proposal.boundarySeq, 42)
  assert.equal(proposal.branches.length, 2)
  assert.match(proposal.branches[0].checkpoint, /## 主题\n远程控制/)
  assert.match(proposal.branches[0].checkpoint, /## 目标/)
  assert.match(proposal.branches[1].checkpoint, /桌面启动器|让 DSH 支持远程操作/)
})

test('parseModelProposal rejects an invalid fork boundary', () => {
  assert.throws(() => parseModelProposal(JSON.stringify({ branches: [branch(), branch()] }), {
    sourceSessionId: 's',
    boundarySeq: -1,
  }), /boundarySeq/)
})

test('parseModelProposal rejects markdown fences and single-topic output', () => {
  assert.throws(() => parseModelProposal('```json\n{}\n```', { sourceSessionId: 's', boundarySeq: 1 }), /Markdown/)
  assert.throws(() => parseModelProposal(JSON.stringify({ branches: [branch()] }), { sourceSessionId: 's', boundarySeq: 1 }), /至少两个/)
})

test('parseModelProposal rejects extra fields and too many branches', () => {
  assert.throws(() => parseModelProposal(JSON.stringify({ branches: [branch(), branch()], note: 'x' }), { sourceSessionId: 's', boundarySeq: 1 }), /未知字段/)
  assert.throws(() => parseModelProposal(JSON.stringify({ branches: Array.from({ length: MAX_BRANCHES + 1 }, () => branch()) }), { sourceSessionId: 's', boundarySeq: 1 }), /最多/)
})

test('stored proposal preserves an edited checkpoint', () => {
  const generated = parseModelProposal(JSON.stringify({ branches: [branch(), branch({ title: '另一个主题' })] }), {
    sourceSessionId: 'session-parent',
    boundarySeq: 9,
  })
  generated.branches[0].checkpoint = '用户编辑后的 checkpoint'
  const stored = parseStoredProposal(JSON.stringify(generated))
  assert.equal(stored.branches[0].checkpoint, '用户编辑后的 checkpoint')
})

test('parseSeedPayload validates exact durable input', () => {
  assert.deepEqual(parseSeedPayload(JSON.stringify({
    sourceSessionId: 'session-parent',
    sourceCommandId: 'cmd-1',
    title: '主题',
    checkpoint: '上下文',
  })), {
    sourceSessionId: 'session-parent',
    sourceCommandId: 'cmd-1',
    title: '主题',
    checkpoint: '上下文',
  })
  assert.throws(() => parseSeedPayload('{"title":"x"}'), /缺少字段/)
})

test('buildCheckpoint renders empty lists explicitly', () => {
  const checkpoint = buildCheckpoint(branch({ confirmedDecisions: [], relevantFiles: [], todos: [] }))
  assert.match(checkpoint, /## 已确认结论\n- （无）/)
  assert.match(checkpoint, /## 相关文件\n- （无）/)
})

test('latestAssistantMessageId selects the latest completed assistant turn', () => {
  const values = new Map([
    ['tail-1', { kind: 'turn-tail', data: { closing: { finalNode: { messageId: 'message-1' } } } }],
    ['command', { kind: 'command', data: {} }],
    ['tail-2', { kind: 'turn-tail', data: { closing: { finalNode: { messageId: 'message-2' } } } }],
  ])
  assert.equal(latestAssistantMessageId({
    chat: { order: ['tail-1', 'command', 'tail-2'], nodes: values },
  }), 'message-2')
  assert.equal(latestAssistantMessageId({}), undefined)
})
