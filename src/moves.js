// 0 tepeden, 1 aşağıdan, 2 saplama, 3 iki elli indirme, 4 biçme
import { like } from './items.js'
export function motionFor(id, chain, heavy) {
  if (id === 61 && !heavy) return chain % 2 ? 4 : 0
  const w = like(id)
  if (w === 3) return 2
  if (w === 5) return heavy ? 2 : [2, 1, 2][chain % 3]
  if (w === 7) return heavy || chain % 2 ? 4 : 1
  if (heavy && [1, 2, 6].includes(w)) return 3
  if (w === 0 && !heavy && chain % 3 === 2) return 2
  return chain % 2
}
export const CONTACT = 0.52
