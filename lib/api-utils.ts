import { NextRequest, NextResponse } from 'next/server'

/**
 * Safely parse JSON from a request body.
 *
 * Handles cases where the request body is empty or malformed,
 * such as when a request is aborted mid-flight during navigation.
 *
 * @param request - The NextRequest object
 * @returns The parsed JSON body, or a NextResponse error if parsing fails
 *
 * @example
 * const body = await parseJsonBody(request)
 * if (body instanceof NextResponse) return body // Return early if error
 * // body is now safely typed as your expected type
 */
export async function parseJsonBody<T = unknown>(
  request: NextRequest
): Promise<T | NextResponse> {
  try {
    return await request.json() as T
  } catch {
    return NextResponse.json(
      { error: 'Invalid request body' },
      { status: 400 }
    )
  }
}

/**
 * Type guard to check if parseJsonBody returned an error response
 */
export function isErrorResponse(value: unknown): value is NextResponse {
  return value instanceof NextResponse
}
