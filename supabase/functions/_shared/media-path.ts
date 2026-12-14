const objectPath = /^[A-Za-z0-9_-][A-Za-z0-9_.-]*(?:\/[A-Za-z0-9_-][A-Za-z0-9_.-]*)*$/

export function validMediaPath(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 1024 && objectPath.test(value)
}
