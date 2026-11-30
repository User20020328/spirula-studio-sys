import { Check } from 'lucide-react'
import {
  CASE_STEP_STATE_LABEL,
  SHARED_STEPS,
  STEP_LABEL,
  WORKFLOW_PATH_LABEL,
  type CaseStepState,
  type CaseWorkflowStep,
} from '@/domain/caseWorkflow'
import type { WorkflowPath, WorkflowStepKey } from '@/services/types'
import './CaseWorkflowBoard.css'

const BRANCHES: { path: WorkflowPath; steps: WorkflowStepKey[] }[] = [
  { path: 'rebuild_draw', steps: ['rebuild', 'drawing', 'sign', 'close'] },
  { path: 'direct_draw', steps: ['drawing', 'sign', 'close'] },
  { path: 'direct_close', steps: ['close'] },
]

export function CaseWorkflowBoard({
  steps,
  activePath,
  activeStep,
  onSelectPath,
  onSelectStep,
}: {
  steps: CaseWorkflowStep[]
  activePath: WorkflowPath | null | undefined
  activeStep?: WorkflowStepKey
  onSelectPath: (path: WorkflowPath) => void
  onSelectStep: (key: WorkflowStepKey) => void
}) {
  const byKey = Object.fromEntries(steps.map((s) => [s.key, s])) as Record<
    WorkflowStepKey,
    CaseWorkflowStep
  >

  return (
    <div className="case-wf" role="navigation" aria-label="办理路径">
      <div className="case-wf-trunk">
        {SHARED_STEPS.map((key, i) => (
          <div key={key} className="case-wf-seg">
            <NodeChip
              step={byKey[key]}
              active={activeStep === key}
              onClick={() => onSelectStep(key)}
            />
            {i < SHARED_STEPS.length - 1 ? <span className="case-wf-line" aria-hidden /> : null}
          </div>
        ))}
        <span className="case-wf-line case-wf-line-to-fork" aria-hidden />
      </div>

      <div className="case-wf-fork" aria-hidden>
        <span className="case-wf-fork-stem" />
        <span className="case-wf-fork-rail" />
      </div>

      <div className="case-wf-branches">
        {BRANCHES.map((b) => {
          const selected = activePath === b.path
          const dimmed = Boolean(activePath) && !selected
          return (
            <div
              key={b.path}
              className={['case-wf-branch', selected ? 'is-selected' : '', dimmed ? 'is-dimmed' : '']
                .filter(Boolean)
                .join(' ')}
            >
              <span className="case-wf-branch-stub" aria-hidden />
              <button
                type="button"
                className="case-wf-path-btn"
                onClick={() => onSelectPath(b.path)}
                title={WORKFLOW_PATH_LABEL[b.path]}
              >
                {WORKFLOW_PATH_LABEL[b.path]}
              </button>
              <div className="case-wf-branch-steps">
                {b.steps.map((key, i) => (
                  <div key={key} className="case-wf-seg">
                    {i === 0 ? <span className="case-wf-line case-wf-line-short" aria-hidden /> : null}
                    <NodeChip
                      step={byKey[key]}
                      active={activeStep === key && selected}
                      onClick={() => onSelectStep(key)}
                    />
                    {i < b.steps.length - 1 ? <span className="case-wf-line" aria-hidden /> : null}
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function NodeChip({
  step,
  active,
  onClick,
}: {
  step: CaseWorkflowStep
  active?: boolean
  onClick: () => void
}) {
  const done = step.state === 'done'
  return (
    <button
      type="button"
      className={['case-wf-node', `state-${step.state}`, active ? 'is-current' : '', done ? 'is-done' : '']
        .filter(Boolean)
        .join(' ')}
      onClick={onClick}
      title={step.detail}
    >
      <span className="case-wf-node-icon" aria-hidden>
        {done ? <Check size={12} strokeWidth={3} /> : null}
      </span>
      <span className="case-wf-node-text">
        <span className="case-wf-node-label">{step.label || STEP_LABEL[step.key]}</span>
        <span className="case-wf-node-state">{stateText(step.state)}</span>
      </span>
    </button>
  )
}

function stateText(state: CaseStepState) {
  if (state === 'awaiting_path') return '待选择'
  return CASE_STEP_STATE_LABEL[state]
}
