import { NextResponse } from 'next/server'
import { parseJsonBody, isErrorResponse } from '@/lib/api-utils'

// Minimal NextRequest mock
function createMockRequest(body: unknown, valid = true) {
  return {
    json: valid
      ? () => Promise.resolve(body)
      : () => Promise.reject(new Error('Invalid JSON')),
  } as unknown as import('next/server').NextRequest
}

describe('parseJsonBody', () => {
  it('should parse valid JSON body', async () => {
    const data = { name: 'test', value: 42 }
    const request = createMockRequest(data)
    const result = await parseJsonBody(request)
    expect(result).toEqual(data)
  })

  it('should return NextResponse with 400 for invalid JSON', async () => {
    const request = createMockRequest(null, false)
    const result = await parseJsonBody(request)
    expect(result).toBeInstanceOf(NextResponse)
    const response = result as NextResponse
    expect(response.status).toBe(400)
    const json = await response.json()
    expect(json.error).toBe('Invalid request body')
  })

  it('should handle empty body', async () => {
    const request = createMockRequest(null, false)
    const result = await parseJsonBody(request)
    expect(result).toBeInstanceOf(NextResponse)
  })

  it('should preserve generic type for valid body', async () => {
    interface TestBody {
      id: number
      name: string
    }
    const data: TestBody = { id: 1, name: 'test' }
    const request = createMockRequest(data)
    const result = await parseJsonBody<TestBody>(request)
    expect(result).toEqual({ id: 1, name: 'test' })
  })

  it('should parse arrays', async () => {
    const data = [1, 2, 3]
    const request = createMockRequest(data)
    const result = await parseJsonBody(request)
    expect(result).toEqual([1, 2, 3])
  })
})

describe('isErrorResponse', () => {
  it('should return true for NextResponse instances', () => {
    const response = NextResponse.json({ error: 'test' }, { status: 400 })
    expect(isErrorResponse(response)).toBe(true)
  })

  it('should return false for plain objects', () => {
    expect(isErrorResponse({ name: 'test' })).toBe(false)
  })

  it('should return false for null', () => {
    expect(isErrorResponse(null)).toBe(false)
  })

  it('should return false for undefined', () => {
    expect(isErrorResponse(undefined)).toBe(false)
  })

  it('should return false for strings', () => {
    expect(isErrorResponse('error')).toBe(false)
  })

  it('should return false for numbers', () => {
    expect(isErrorResponse(42)).toBe(false)
  })

  it('should return false for arrays', () => {
    expect(isErrorResponse([1, 2, 3])).toBe(false)
  })
})
