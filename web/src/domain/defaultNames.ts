import dayjs from 'dayjs'

export function suggestDatasetName(projectName: string, existingCount = 0) {
  const date = dayjs().format('YYYY-MM-DD')
  const suffix = existingCount > 0 ? ` ${existingCount + 1}` : ''
  return `${projectName} 数据集 ${date}${suffix}`
}

export function suggestTrainingTaskName(projectName: string, _datasetName?: string) {
  return `${projectName}·训练·${dayjs().format('MM-DD')}`
}

export function suggestModelName(trainingTaskName: string) {
  return `${trainingTaskName} 模型`
}

export function suggestTrainingOutputName(datasetId: string) {
  return `model_${datasetId.slice(-8)}`
}