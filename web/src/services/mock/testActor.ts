import { setMockActor } from '@/services/mock/mockAccess'
import { getMockDb } from '@/services/mock/mockDb'
import { toAuthUser } from '@/services/mock/mockUserUtils'

/** 单元测试中在 resetMockDb 后调用，赋予管理员上下文以通过 Mock ACL。 */
export function attachTestAdminActor() {
  const row = getMockDb().users.find((u) => u.username === 'admin')
  if (row) setMockActor(toAuthUser(row))
}