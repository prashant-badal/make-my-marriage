import { z } from 'zod'
const url = z.url({ protocol: /^https?$/ }).refine((value) => {
  if (!URL.canParse(value)) return false
  const parsed = new URL(value)
  return !parsed.username && !parsed.password
})
export const publicEnv = z.object({
  name: z.string().trim().min(1).default('Make My Marriage'),
  app: url.default('http://localhost:3000'),
  api: url.default('http://localhost:5000/api/v1'),
})
export const env = publicEnv.parse({
  name: process.env.NEXT_PUBLIC_APP_NAME,
  app: process.env.NEXT_PUBLIC_APP_URL,
  api: process.env.NEXT_PUBLIC_API_URL,
})
