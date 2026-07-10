import { createLoggerClient } from '@repo/logger';
import { toNextJsHandler } from 'better-auth/next-js';
import { auth } from '@/packages/plugins/auth/auth';

const logger = createLoggerClient('auth');
const { GET: baseGET, POST: basePOST } = toNextJsHandler(auth);

async function withErrorLogging(
  req: Request,
  handler: (req: Request) => Promise<Response>
): Promise<Response> {
  const res = await handler(req);
  if (res.status >= 400) {
    let body: unknown;
    try {
      body = await res.clone().json();
    } catch {
      body = '<non-json response>';
    }
    logger.warn(`${req.method} ${new URL(req.url).pathname} → ${res.status}`, {
      body
    });
  }
  return res;
}

export const GET = (req: Request) => withErrorLogging(req, baseGET);
export const POST = (req: Request) => withErrorLogging(req, basePOST);
