// A fake Prosegur cloud: a `fetch` replacement, so the tests never touch the
// network. It records the calls and keeps a mutable panel status.

export function createFakeProsegur({
  code = 'DA',
  cameras = [{ id: 'cam1', description: 'Hall' }],
} = {}) {
  const backend = {
    code,
    calls: [],
    loginCount: 0,
    rejectNextCall: false,
    image: Buffer.from([0xff, 0xd8, 0xff, 0xd9]),
  };
  const json = (body, status = 200) => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    arrayBuffer: async () => backend.image,
  });
  backend.fetch = async (url, options = {}) => {
    const path = new URL(url).pathname.replace('/smart-server/ws', '');
    const method = options.method ?? 'GET';
    backend.calls.push({
      method,
      path,
      body: options.body ? JSON.parse(options.body) : undefined,
      signal: options.signal,
    });
    if (path === '/access/login') {
      backend.loginCount += 1;
      const { password } = JSON.parse(options.body);
      return password === 'wrong'
        ? json({}, 401)
        : json({ data: { token: `token-${backend.loginCount}` } });
    }
    if (backend.rejectNextCall) {
      backend.rejectNextCall = false;
      return json({}, 401);
    }
    if (path === '/installation') {
      return json({
        result: { code: 200 },
        data: [
          {
            contractId: 'C-1',
            installationId: 'I-1',
            description: 'Home',
            status: backend.code,
            detectors: [
              ...cameras.map((camera) => ({ ...camera, type: 'Camera' })),
              { id: 'door', description: 'Door', type: 'Contact' },
            ],
          },
        ],
      });
    }
    if (path === '/installation/I-1/panel-status') {
      return json({ data: { status: backend.code } });
    }
    if (path === '/installation/I-1/status' && method === 'PUT') {
      backend.code = JSON.parse(options.body).statusCode;
      return json({});
    }
    if (path === '/installation/I-1/images') {
      return json({});
    }
    if (path === '/image/device/cam1/last') {
      return json({});
    }
    return json({}, 404);
  };
  return backend;
}
