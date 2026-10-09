import { describe, expect, it } from 'vitest'
import { countWords } from './words'

describe('countWords', () => {
  it('counts runs of non-space characters, like the API', () => {
    expect(countWords('')).toBe(0)
    expect(countWords('   ')).toBe(0)
    expect(countWords('trade-off')).toBe(1)
    expect(countWords('  Every design is a\n trade-off. ')).toBe(5)
    expect(countWords("Let's catch up, okay?")).toBe(4)
  })
})
