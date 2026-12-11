import WebSocket from 'ws';

const ALLOWLIST = new Map([
  [
    'GET',
    /^\/v1\/(?:status|auth\/session|agents|chat\/(?:sidechats|history-sources|conversations(?:\/(?:main|[^/]+(?:\/(?:messages|artifacts\/[^/]+\/preview))?))?)|goals(?:\/[^/]+(?:\/(?:conversation|tasks))?)?|tasks(?:\/(?:counts|[^/]+))?|schedules|profiles|models|memory-store\/(?:status|list|graph|conflicts)|events\/[^/]+)$/,
  ],
  [
    'POST',
    /^\/v1\/(?:chat\/(?:sidechats|conversations(?:\/(?:main|[^/]+\/(?:messages|steer|cancel|interrupt|reconcile|runtime|approvals(?:\/[^/]+)?|user-input(?:\/[^/]+)?)))?)|goals(?:\/[^/]+\/(?:state|rules|tasks))?|tasks(?:\/[^/]+\/(?:state|confirm))?|memory-store\/(?:upsert|recall|remove|maintain))$/,
  ],
]);

export function isAllowedRoute(method, path) {
  if (typeof path !== 'string' || !path.startsWith('/v1/') || path.includes('\0')) return false;
  const pathname = path.split('?')[0];
  if (pathname.split('/').some((part) => part === '.' || part === '..')) return false;
  return ALLOWLIST.get(method)?.test(pathname) ?? false;
}

export function createLoopbackRuntimeClient(config) {
  const url = new URL(config.url);
  if (
    url.protocol !== 'http:' ||
    !['127.0.0.1', '[::1]'].includes(url.hostname) ||
    typeof config.token !== 'string' ||
    config.token.length < 16
  ) {
    throw new Error('Expected a loopback Runtime connection descriptor');
  }
  const agentId = config.agentId ?? 'default';
  const wsUrl = new URL('/v1/sync', url).href.replace(/^http:/, 'ws:');

  return {
    async request(method, path, body) {
      if (!isAllowedRoute(method, path)) {
        const err = new Error('route_not_allowed');
        err.status = 403;
        err.code = 'route_not_allowed';
        throw err;
      }
      const res = await fetch(new URL(path, url), {
        method,
        redirect: 'error',
        headers: {
          authorization: `Bearer ${config.token}`,
          'x-agent-id': agentId,
          'content-type': 'application/json',
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      const text = await res.text();
      const parsed = text ? JSON.parse(text) : {};
      if (!res.ok) {
        const err = new Error(
          typeof parsed.error === 'string' ? parsed.error : (parsed.error?.code ?? `gateway_http_${res.status}`),
        );
        err.status = res.status;
        err.code = err.message;
        throw err;
      }
      return parsed;
    },

    openSync({ cursor, onEvent, onClose }) {
      const upstream = new WebSocket(wsUrl);
      let closed = false;
      upstream.on('open', () => {
        if (closed) return;
        upstream.send(
          JSON.stringify({
            type: 'auth',
            token: config.token,
            agentId,
            mode: 'invalidate',
            ...(cursor ? { cursor } : {}),
          }),
        );
      });
      upstream.on('message', (raw) => {
        if (closed) return;
        try {
          onEvent(JSON.parse(String(raw)));
        } catch {}
      });
      upstream.on('close', () => {
        if (!closed) {
          closed = true;
          onClose?.();
        }
      });
      upstream.on('error', () => {
        if (!closed) {
          closed = true;
          onClose?.();
        }
      });
      return {
        close() {
          if (closed) return;
          closed = true;
          try {
            upstream.close();
          } catch {}
        },
      };
    },
  };
}
