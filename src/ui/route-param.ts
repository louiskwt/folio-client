// expo-router may hand a param back as a string or a string array. Screens call this before using an id.

export function routeParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? '';
  }
  return value ?? '';
}
