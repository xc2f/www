const stripJsonFence = (value: string): string => {
  const trimmed = value.trim()
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/)
  return match ? match[1]!.trim() : trimmed
}

/**
 * Escapes stray single backslashes that are not valid JSON escape sequences
 * (e.g. `\）`, `\_`, `\mathbf` emitted by LLMs inside JSON strings).
 */
const repairInvalidJsonEscapes = (jsonText: string): string =>
  jsonText.replace(/\\(\\|["/bfnrt]|u[0-9a-fA-F]{4})|\\(.)/g, (match, valid, invalid) => {
    if (valid !== undefined) return match
    return `\\\\${invalid}`
  })

/**
 * Parses a JSON object returned by an LLM, automatically recovering from
 * Markdown code fences and invalid backslash escape sequences.
 */
export const parseLlmJson = <T = Record<string, unknown>>(raw: string): T => {
  const cleaned = stripJsonFence(raw)
  try {
    return JSON.parse(cleaned) as T
  } catch {
    return JSON.parse(repairInvalidJsonEscapes(cleaned)) as T
  }
}
