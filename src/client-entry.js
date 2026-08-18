import React from 'react'
import { createPortal } from 'react-dom'
import { MAX_CHECKPOINT_LENGTH, latestAssistantMessageId, parseStoredProposal } from './core.js'

export const inject = ['slots', 'sessions']

const STYLE_ID = 'dsh-conversation-split-styles'
const AUTO_OPEN_SESSIONS = new Set()
const CSS = `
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
`

function installStyles() {
  if (document.getElementById(STYLE_ID) !== null) return () => {}
  const style = document.createElement('style')
  style.id = STYLE_ID
  style.textContent = CSS
  document.head.appendChild(style)
  return () => style.remove()
}

function errorText(error) {
  return error instanceof Error ? error.message : String(error)
}

function branchDraft(branch, index) {
  return { id: String(index), title: branch.title, checkpoint: branch.checkpoint }
}

function checkpointSummary(checkpoint) {
  const line = checkpoint.split('\n').map((item) => item.trim()).find((item) => item !== '') ?? '暂无内容'
  const plain = line.replace(/^#{1,6}\s+/, '').replace(/^[-*+]\s+/, '')
  return plain.length > 72 ? `${plain.slice(0, 72)}…` : plain
}

function checkpointPreview(checkpoint) {
  return checkpoint.split('\n').map((line, index) => {
    const key = `${index}-${line}`
    if (line.trim() === '') return React.createElement('div', { className: 'dsh-split-preview-space', key })
    const heading = line.match(/^#{1,6}\s+(.+)$/)
    if (heading !== null) {
      return React.createElement('div', { className: 'dsh-split-preview-heading', key }, heading[1])
    }
    const unordered = line.match(/^\s*[-*+]\s+(.+)$/)
    const ordered = line.match(/^\s*(\d+[.)])\s+(.+)$/)
    if (unordered !== null || ordered !== null) {
      return React.createElement('div', { className: 'dsh-split-preview-line dsh-split-preview-list', key },
        React.createElement('span', { className: 'dsh-split-preview-bullet' }, ordered?.[1] ?? '•'),
        React.createElement('span', null, unordered?.[1] ?? ordered[2]))
    }
    return React.createElement('div', { className: 'dsh-split-preview-line', key }, line)
  })
}

function StatusCard({ title, children, error = false, actionLabel, onAction, running = false }) {
  return React.createElement('div', { className: 'dsh-split-card' },
    React.createElement('div', { className: 'dsh-split-card-row' },
      React.createElement('div', { className: 'dsh-split-card-copy' },
        React.createElement('div', { className: 'dsh-split-title' }, title),
        React.createElement('div', { className: error ? 'dsh-split-error' : 'dsh-split-muted' }, children),
      ),
      actionLabel === undefined ? null : React.createElement('button', {
        type: 'button',
        className: 'dsh-split-button dsh-split-card-action',
        onClick: onAction,
      }, actionLabel),
    ),
    running ? React.createElement('div', { className: 'dsh-split-running' },
      React.createElement('span', { className: 'dsh-split-spinner', 'aria-hidden': true }),
    ) : null,
  )
}

function useElapsed(active) {
  const [seconds, setSeconds] = React.useState(0)
  React.useEffect(() => {
    if (!active) {
      setSeconds(0)
      return undefined
    }
    const startedAt = Date.now()
    const timer = window.setInterval(() => setSeconds(Math.floor((Date.now() - startedAt) / 1_000)), 1_000)
    return () => window.clearInterval(timer)
  }, [active])
  return seconds
}

function RunningIndicator({ seconds, large = false }) {
  return React.createElement('div', {
    className: large ? 'dsh-split-running-large' : 'dsh-split-running',
    'aria-live': 'polite',
  },
  React.createElement('span', { className: 'dsh-split-spinner', 'aria-hidden': true }),
  React.createElement('span', { className: 'dsh-split-muted' }, `模型正在识别可独立继续的主题 · 已等待 ${seconds} 秒`))
}

function SplitModal({ open, onClose, title, description, children, footer, busy = false, running = false }) {
  React.useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !busy) onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [busy, onClose, open])
  if (!open) return null
  return createPortal(React.createElement('div', { className: 'dsh-split-modal-root' },
    React.createElement('div', {
      className: 'dsh-split-modal-mask',
      'aria-hidden': true,
      onClick: busy ? undefined : onClose,
    }),
    React.createElement('div', {
      className: 'dsh-split-modal',
      role: 'dialog',
      'aria-modal': true,
      'aria-label': title,
    },
    React.createElement('div', { className: 'dsh-split-modal-head' },
      React.createElement('div', null,
        React.createElement('div', { className: 'dsh-split-modal-title' }, title),
        description === undefined ? null : React.createElement('div', { className: 'dsh-split-modal-description' }, description),
      ),
      React.createElement('button', {
        type: 'button',
        className: 'dsh-split-modal-close',
        'aria-label': '关闭',
        disabled: busy,
        onClick: onClose,
      }, '×'),
    ),
    React.createElement('div', { className: 'dsh-split-modal-body', 'data-running': running || undefined }, children),
    footer === undefined ? null : React.createElement('div', { className: 'dsh-split-modal-footer' }, footer),
    )), document.body)
}

function consumeAutoOpen(sessionId) {
  const autoOpen = AUTO_OPEN_SESSIONS.has(sessionId)
  AUTO_OPEN_SESSIONS.delete(sessionId)
  return autoOpen
}

function SplitIcon() {
  return React.createElement('svg', {
    width: 16,
    height: 16,
    viewBox: '0 0 16 16',
    fill: 'none',
    xmlns: 'http://www.w3.org/2000/svg',
    'aria-hidden': true,
  },
  React.createElement('path', {
    d: 'M3 2.25V5.5C3 6.88 4.12 8 5.5 8H10.5M10.5 8L8.6 6.1M10.5 8L8.6 9.9M3 8V10.5C3 11.88 4.12 13 5.5 13H10.5M10.5 13L8.6 11.1M10.5 13L8.6 14.9',
    stroke: 'currentColor',
    strokeWidth: 1.4,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  }),
  React.createElement('circle', { cx: 3, cy: 2.25, r: 1.25, fill: 'currentColor' }))
}

function SplitAssistantAction({ messageId, sessionId, useSession }) {
  const latestMessageId = useSession(latestAssistantMessageId)
  const running = useSession((snapshot) => snapshot.running)
  const [pending, setPending] = React.useState(false)
  if (messageId !== latestMessageId) return null

  const execute = async () => {
    if (pending || running) return
    const session = SplitAssistantAction.ctx.sessions.binding(sessionId)?.session
    if (session === undefined) return
    setPending(true)
    AUTO_OPEN_SESSIONS.add(sessionId)
    try {
      const result = await session.command('/split-conversation')
      if (!result.ok) {
        AUTO_OPEN_SESSIONS.delete(sessionId)
        console.error('[dsh-conversation-split] command failed:', result.error.message)
      } else if (!result.value.matched) {
        AUTO_OPEN_SESSIONS.delete(sessionId)
        console.error('[dsh-conversation-split] split-conversation command is unavailable')
      }
    } catch (error) {
      AUTO_OPEN_SESSIONS.delete(sessionId)
      console.error('[dsh-conversation-split] command failed:', error)
    } finally {
      setPending(false)
    }
  }

  const label = pending ? '正在整理会话' : running ? '会话运行中，暂时不能整理' : '整理为多个对话'
  return React.createElement('button', {
    type: 'button',
    className: 'dsh-split-action',
    title: label,
    'aria-label': label,
    'data-running': pending || undefined,
    disabled: pending || running,
    onClick: execute,
  }, React.createElement(SplitIcon))
}

function SplitCommandCard({ node, sessionId }) {
  const proposalResult = React.useMemo(() => {
    if (node.outcome?.kind !== 'success' || node.outcome.text === undefined) return null
    try {
      return { proposal: parseStoredProposal(node.outcome.text) }
    } catch (error) {
      return { error: errorText(error) }
    }
  }, [node.outcome])
  const proposal = proposalResult?.proposal
  const [branches, setBranches] = React.useState(() => proposal?.branches.map(branchDraft) ?? [])
  const [busy, setBusy] = React.useState(false)
  const [results, setResults] = React.useState([])
  const [open, setOpen] = React.useState(() => consumeAutoOpen(sessionId))
  const [selectedBranchId, setSelectedBranchId] = React.useState(() => proposal?.branches.length ? '0' : null)
  const [editingCheckpoint, setEditingCheckpoint] = React.useState(false)
  const seconds = useElapsed(node.outcome === null)
  const closeModal = React.useCallback(() => {
    if (!busy) setOpen(false)
  }, [busy])

  React.useEffect(() => {
    const nextBranches = proposal?.branches.map(branchDraft) ?? []
    setBranches(nextBranches)
    setSelectedBranchId(nextBranches[0]?.id ?? null)
    setEditingCheckpoint(false)
    setResults([])
  }, [proposal])

  React.useEffect(() => {
    if (branches.some((branch) => branch.id === selectedBranchId)) return
    setSelectedBranchId(branches[0]?.id ?? null)
    setEditingCheckpoint(false)
  }, [branches, selectedBranchId])

  const messageState = (title, message, error = false, running = false) => React.createElement(React.Fragment, null,
    React.createElement(StatusCard, {
      title,
      error,
      running,
      actionLabel: running ? '查看进度' : '查看',
      onAction: () => setOpen(true),
    }, message),
    React.createElement(SplitModal, {
      open,
      onClose: closeModal,
      title,
      description: running ? '整理完成后会在这里显示可编辑的分支草稿。' : undefined,
      running,
      footer: running ? undefined : React.createElement('button', {
        type: 'button',
        className: 'dsh-split-button',
        onClick: closeModal,
      }, '关闭'),
    }, running
      ? React.createElement(RunningIndicator, { seconds, large: true })
      : React.createElement('div', { className: error ? 'dsh-split-error' : 'dsh-split-muted' }, message)),
  )

  if (node.outcome === null) return messageState('正在整理会话', `模型正在识别主题 · 已等待 ${seconds} 秒`, false, true)
  if (node.outcome.kind === 'error') return messageState('整理失败', node.outcome.text ?? '未知错误', true)
  if (proposalResult?.error !== undefined) return messageState('拆分草稿无效', proposalResult.error, true)
  if (proposal === undefined) return messageState('拆分草稿为空', '命令没有返回可用草稿', true)
  if (proposal.sourceSessionId !== sessionId) {
    return React.createElement(StatusCard, { title: '父会话拆分草稿' }, '此草稿随历史进入了子会话，请回到原会话创建或查看其他分支。')
  }

  const updateBranch = (id, patch) => setBranches((current) => current.map((branch) => (
    branch.id === id ? { ...branch, ...patch } : branch
  )))
  const removeBranch = (id) => setBranches((current) => current.filter((branch) => branch.id !== id))
  const selectedBranch = branches.find((branch) => branch.id === selectedBranchId)

  const createBranches = async () => {
    setBusy(true)
    setResults([])
    const nextResults = []
    for (const branch of branches) {
      let childId
      try {
        if (branch.title.trim() === '' || branch.checkpoint.trim() === '') throw new Error('标题和 checkpoint 不能为空')
        if (branch.title.trim().length > 80) throw new Error('标题不能超过 80 个字符')
        if (branch.checkpoint.trim().length > MAX_CHECKPOINT_LENGTH) {
          throw new Error(`checkpoint 不能超过 ${MAX_CHECKPOINT_LENGTH} 个字符`)
        }
        childId = await SplitCommandCard.ctx.sessions.fork({
          sessionId,
          atSeq: proposal.boundarySeq,
        })
        const child = SplitCommandCard.ctx.sessions.binding(childId)?.session
        if (child === undefined) throw new Error(`子会话 ${childId} 在本地不可用`)
        const payload = {
          sourceSessionId: proposal.sourceSessionId,
          sourceCommandId: node.commandId,
          title: branch.title,
          checkpoint: branch.checkpoint,
        }
        const seeded = await child.command(`/split-conversation-seed ${JSON.stringify(payload)}`)
        if (!seeded.ok) throw new Error(`${seeded.error.code}: ${seeded.error.message}`)
        if (!seeded.value.matched) throw new Error('子会话未加载 split-conversation-seed 命令')
        const renamed = await child.rename(branch.title)
        if (!renamed.ok) throw new Error(`重命名失败：${renamed.error.code}: ${renamed.error.message}`)
        nextResults.push({ title: branch.title, childId, ok: true })
      } catch (error) {
        nextResults.push({ title: branch.title, childId, ok: false, error: errorText(error) })
      }
      setResults([...nextResults])
    }
    setBusy(false)
  }

  const editor = React.createElement(React.Fragment, null,
    React.createElement('div', { className: 'dsh-split-modal-note' }, `识别出 ${branches.length} 个主题。你可以修改标题和 checkpoint，原会话不会改变。`),
    React.createElement('div', { className: 'dsh-split-workspace' },
      React.createElement('div', { className: 'dsh-split-topic-list', 'aria-label': '主题列表' }, branches.map((branch, index) => (
        React.createElement('div', {
          className: 'dsh-split-topic',
          key: branch.id,
          'data-selected': branch.id === selectedBranchId || undefined,
        },
        React.createElement('button', {
          type: 'button',
          className: 'dsh-split-topic-main',
          disabled: busy,
          onClick: () => {
            setSelectedBranchId(branch.id)
            setEditingCheckpoint(false)
          },
        },
        React.createElement('div', { className: 'dsh-split-topic-title' }, `${index + 1}. ${branch.title || '未命名主题'}`),
        React.createElement('div', { className: 'dsh-split-topic-summary' }, checkpointSummary(branch.checkpoint))),
        React.createElement('button', {
          type: 'button',
          className: 'dsh-split-topic-remove',
          disabled: busy,
          title: `删除主题 ${index + 1}`,
          'aria-label': `删除主题 ${index + 1}`,
          onClick: () => removeBranch(branch.id),
        }, '×'))
      ))),
      selectedBranch === undefined
        ? React.createElement('div', { className: 'dsh-split-empty' }, '没有可编辑的主题')
        : React.createElement('div', { className: 'dsh-split-detail' },
          React.createElement('div', { className: 'dsh-split-detail-head' },
            React.createElement('div', { className: 'dsh-split-detail-label' }, '主题标题'),
            React.createElement('button', {
              type: 'button',
              className: 'dsh-split-edit-toggle',
              disabled: busy,
              onClick: () => setEditingCheckpoint((current) => !current),
            }, editingCheckpoint ? '查看预览' : '编辑原文'),
          ),
          React.createElement('input', {
            className: 'dsh-split-input',
            value: selectedBranch.title,
            disabled: busy,
            'aria-label': '当前主题标题',
            onChange: (event) => updateBranch(selectedBranch.id, { title: event.target.value }),
          }),
          React.createElement('div', { className: 'dsh-split-detail-label', style: { margin: '16px 0 8px' } }, '分支上下文'),
          editingCheckpoint
            ? React.createElement('textarea', {
              className: 'dsh-split-textarea',
              value: selectedBranch.checkpoint,
              disabled: busy,
              'aria-label': '当前主题 checkpoint',
              onChange: (event) => updateBranch(selectedBranch.id, { checkpoint: event.target.value }),
            })
            : React.createElement('div', { className: 'dsh-split-preview' }, checkpointPreview(selectedBranch.checkpoint)),
        ),
    ),
    results.length === 0 ? null : React.createElement('ul', { className: 'dsh-split-results' }, results.map((result) => (
      React.createElement('li', { key: `${result.title}-${result.childId ?? 'failed'}`, className: result.ok ? 'dsh-split-success' : 'dsh-split-error' },
        result.ok
          ? React.createElement('button', {
            type: 'button',
            className: 'dsh-split-button',
            onClick: () => SplitCommandCard.ctx.sessions.open(result.childId),
          }, `打开：${result.title}`)
          : `${result.title}：${result.error}${result.childId === undefined ? '' : `（已创建 ${result.childId}，但初始化未完成）`}`,
      )
    ))),
  )

  const footer = React.createElement(React.Fragment, null,
    React.createElement('button', {
      type: 'button',
      className: 'dsh-split-button',
      disabled: busy,
      onClick: closeModal,
    }, results.length > 0 ? '关闭' : '取消'),
    results.length > 0 ? null : React.createElement('button', {
      type: 'button',
      className: 'dsh-split-button',
      'data-primary': true,
      disabled: busy || branches.length < 2,
      onClick: createBranches,
    }, busy
      ? `正在创建 ${results.length + 1}/${branches.length}…`
      : branches.length < 2
        ? '至少保留 2 个主题'
        : `创建 ${branches.length} 个对话`),
  )

  const succeeded = results.filter((result) => result.ok).length
  const failed = results.length - succeeded
  const resultSummary = failed === 0
    ? `已创建 ${succeeded} 个对话`
    : succeeded === 0
      ? `${failed} 个主题均创建失败`
      : `已创建 ${succeeded} 个对话，${failed} 个失败`

  return React.createElement(React.Fragment, null,
    React.createElement(StatusCard, {
      title: results.length > 0 ? (succeeded > 0 ? '批量创建已完成' : '批量创建失败') : '会话整理完成',
      actionLabel: results.length > 0 ? '查看结果' : '查看并创建',
      onAction: () => setOpen(true),
    }, results.length > 0 ? resultSummary : `已识别 ${branches.length} 个主题`),
    React.createElement(SplitModal, {
      open,
      onClose: closeModal,
      title: '整理为多个对话',
      description: '检查并编辑每个分支，然后一次创建多个独立对话。',
      busy,
      footer,
    }, editor),
  )
}

export function apply(ctx) {
  SplitCommandCard.ctx = ctx
  SplitAssistantAction.ctx = ctx
  ctx.effect(installStyles, 'dsh-conversation-split: styles')
  ctx.slots.inject('conversation.chat.assistant-actions', () => ctx.slots.register({
    name: 'conversation.chat.assistant-actions',
    id: 'conversation-split',
    order: 100,
  }, SplitAssistantAction))
  ctx.slots.inject('conversation.chat.commandview', () => ctx.slots.register({
    name: 'conversation.chat.commandview',
    key: 'split-conversation',
  }, SplitCommandCard))
}
