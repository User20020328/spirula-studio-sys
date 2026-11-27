import { describe, expect, it } from 'vitest'
import { suggestDatasetName, suggestModelName, suggestTrainingTaskName } from '@/domain/defaultNames'

describe('defaultNames', () => {
  it('suggests dataset name with project', () => {
    expect(suggestDatasetName('演示项目 A')).toMatch(/演示项目 A 数据集/)
  })

  it('suggests training name', () => {
    expect(suggestTrainingTaskName('演示项目 A', '数据集 1')).toMatch(/演示项目 A·训练·/)
  })

  it('suggests model name from task', () => {
    expect(suggestModelName('演示项目 A·训练·03-17')).toBe('演示项目 A·训练·03-17 模型')
  })
})