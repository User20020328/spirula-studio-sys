import { CASE_STEP_STATE_LABEL, type CaseStepState } from '@/domain/caseProgress'

export type PipelineStepState = CaseStepState

export interface PipelineStep {
  key: string
  label: string
  state: PipelineStepState
  detail?: string
}

interface Props {
  steps: PipelineStep[]
}

export function PipelineSteps({ steps }: Props) {
  return (
    <ol className="ov-pipeline">
      {steps.map((step, i) => (
        <li key={step.key} className={`ov-pipeline__item ov-pipeline__item--${step.state}`}>
          <div className="ov-pipeline__index">{i + 1}</div>
          <div className="ov-pipeline__body">
            <div className="ov-pipeline__label">{step.label}</div>
            <div className="ov-pipeline__state">
              {CASE_STEP_STATE_LABEL[step.state]}
              {step.detail ? ` · ${step.detail}` : ''}
            </div>
          </div>
        </li>
      ))}
    </ol>
  )
}
