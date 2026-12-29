// FORK TEST SERVER ONLY — upstream's API Worker, which also accepts calls from
// app previews (previews.mjs). Upstream's allow-list takes exact origins only,
// and a preview should not need an API deploy.
import worker, { RaceRoom, RouteRoom, type Env } from '../workers/api/src/worker';
import { isPreviewOrigin } from './preview-origin';

export { RaceRoom, RouteRoom };

export default {
  ...worker,
  fetch(request: Request, env: Env & { TEST_WEB_URL?: string }): Promise<Response> {
    const origin = request.headers.get('Origin');
    if (!origin || !env.TEST_WEB_URL || !isPreviewOrigin(origin, env.TEST_WEB_URL)) return worker.fetch(request, env);
    return worker.fetch(request, { ...env, ALLOWED_ORIGINS: `${env.ALLOWED_ORIGINS ?? ''},${origin}` });
  },
};
