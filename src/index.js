import { BlockAssembler, createUserMessage } from '@deepseek-ai/dsh-llm'
import { parseModelProposal, parseSeedPayload, parseStoredProposal } from './core.js'

export const name = 'conversation-split'
export const inject = ['commands', 'llm', 'sessions']

const SPLIT_INSTRUCTION = `Analyze the complete conversation above and separate its independent, still-useful work topics.

Return one strict JSON object and nothing else. Do not use Markdown fences. The exact schema is:
{"branches":[{"title":"...","goal":"...","confirmedDecisions":["..."],"currentState":"...","relevantFiles":["..."],"todos":["..."],"nextStep":"..."}]}

Rules:
- Produce 2 to 5 branches. Do not produce a catch-all branch.
- Each branch must stand alone and contain only context relevant to that topic.
- Preserve exact paths, commands, identifiers, errors, constraints, user corrections, and completed work when relevant.
- Do not invent facts. Use empty arrays when a list has no items.
- title is concise; goal and nextStep are actionable; currentState says what is already done and what remains.
- Write branch content in the user's main language.`

function latestCompletedTurn(session) {
  const boundary = session.events.findLast((event) => event.type === 'turn/end')
  if (boundary === undefined) throw new Error('当前会话还没有完整轮次，无法拆分')
  return boundary.seq
}

function conversationTarget(agent) {
  const latest = agent.session.requestHeader()?.config
  if (latest?.provider && latest?.model) return latest
  if (agent.options.provider && agent.options.model) {
    return { provider: agent.options.provider, model: agent.options.model }
  }
  throw new Error('当前会话没有可用的模型配置')
}

function finishError(finish) {
  if (finish.kind === 'error' || finish.kind === 'aborted') return new Error(finish.failure.message)
  if (finish.kind === 'max-tokens') return new Error('模型输出达到长度上限，拆分草稿不完整')
  if (finish.kind === 'tool-calls') return new Error('模型尝试调用工具，没有返回拆分 JSON')
  return undefined
}

async function generateProposal(ctx, invocation, signal) {
  const { agent } = invocation
  const boundarySeq = latestCompletedTurn(agent.session)
  const target = conversationTarget(agent)
  const requestHeader = agent.session.requestHeader()
  const instruction = createUserMessage({
    content: [{ type: 'text', text: SPLIT_INSTRUCTION }],
    source: { kind: 'plugin', plugin: 'dsh-conversation-split' },
  })
  const assembler = new BlockAssembler()
  const options = {
    provider: target.provider,
    model: target.model,
    messages: [...agent.session.deriveMessages(), instruction],
    ...requestHeader?.system === undefined ? {} : { system: requestHeader.system },
    ...requestHeader?.tools === undefined ? {} : { tools: [...requestHeader.tools] },
    maxTokens: 6_000,
    sessionId: agent.session.id,
    signal,
  }

  for await (const chunk of ctx.llm.stream(options)) assembler.push(chunk)
  const failure = finishError(assembler.finish)
  if (failure !== undefined) throw failure
  const blocks = assembler.blocks()
  if (blocks.some((block) => block.type === 'tool-call' || block.type === 'image')) {
    throw new Error('模型返回了非文本内容，无法生成拆分草稿')
  }
  const text = blocks.filter((block) => block.type === 'text').map((block) => block.text).join('')
  return parseModelProposal(text, { sourceSessionId: agent.session.id, boundarySeq })
}

async function seedChild(ctx, invocation, signal) {
  const payload = parseSeedPayload(invocation.rawInput)
  const session = invocation.agent.session
  if (session.header.parentSession !== payload.sourceSessionId) {
    throw new Error('目标会话不是该拆分草稿创建的直接子会话')
  }
  const proposalEvent = session.events.find((event) => (
    event.type === 'command/done'
    && event.data.commandId === payload.sourceCommandId
    && event.data.kind === 'success'
  ))
  if (proposalEvent?.data.text === undefined) throw new Error('子会话中找不到对应的拆分草稿')
  const proposal = parseStoredProposal(proposalEvent.data.text)
  if (proposal.sourceSessionId !== payload.sourceSessionId) throw new Error('拆分草稿与父会话不匹配')
  const nodes = [...session.surface.nodes]
  if (nodes.length === 0) throw new Error('子会话没有可替换的模型上下文')
  signal.throwIfAborted()

  const message = createUserMessage({
    content: [{ type: 'text', text: payload.checkpoint }],
    source: { kind: 'plugin', plugin: 'dsh-conversation-split' },
  })
  session.append('user/message', message, {
    surfaceOp: {
      op: 'replace',
      start: nodes[0],
      end: nodes[nodes.length - 1],
    },
    sourceEventSeqs: nodes,
  })
  if (!await ctx.sessions.flush(session)) throw new Error('当前环境没有会话持久化服务')
  return payload
}

export function apply(ctx) {
  ctx.commands.register({
    name: 'split-conversation',
    description: '把当前长期会话整理为多个可独立继续的子会话',
    recordInput: false,
    handler: (invocation) => invocation.agent.runMaintenance(async (maintenanceSignal) => {
      const signal = AbortSignal.any([invocation.signal, maintenanceSignal])
      const proposal = await generateProposal(ctx, invocation, signal)
      return { kind: 'success', text: JSON.stringify(proposal) }
    }),
  })

  ctx.commands.register({
    name: 'split-conversation-seed',
    description: '写入拆分子会话的专属 checkpoint',
    input: { hint: '<internal-json>' },
    recordInput: false,
    handler: (invocation) => invocation.agent.runMaintenance(async (maintenanceSignal) => {
      const signal = AbortSignal.any([invocation.signal, maintenanceSignal])
      const payload = await seedChild(ctx, invocation, signal)
      return { kind: 'success', text: `已写入主题 checkpoint：${payload.title}` }
    }),
  })
}
