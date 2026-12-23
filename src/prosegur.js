// -----------------------------------------------------------------------------
// Client of the Prosegur "Smart" cloud API (the one the Prosegur apps and the
// Home Assistant integration use). Cloud only: there is no local API.
//
// Flow: POST /access/login gives a token, sent as `X-Smart-Token` on every
// call. A 4xx on a call means the token expired: log in again, once.
// The password and the token are never logged.
// -----------------------------------------------------------------------------

const SMART_SERVER_WS = 'https://api-smart.prosegur.cloud/smart-server/ws';

// `fetch` alone waits up to 5 minutes for a silent server: every request gives
// up after this deadline instead.
export const REQUEST_TIMEOUT_MS = 15_000;

const WEB_ORIGIN = {
  origin: 'https://smart.prosegur.com/smart-individuo',
  referer: 'https://smart.prosegur.com/smart-individuo/login.html',
  platform: 'Web',
};

// Per country: the Spanish Movistar Prosegur Alarmas has its own web app.
const COUNTRY_ORIGINS = {
  ES: {
    origin: 'https://alarmas.movistarproseguralarmas.es',
    referer: 'https://alarmas.movistarproseguralarmas.es/smart-mv/login.html',
    platform: 'WebM',
  },
  PT: WEB_ORIGIN,
  AR: WEB_ORIGIN,
  CL: WEB_ORIGIN,
  CO: WEB_ORIGIN,
  PY: WEB_ORIGIN,
  UY: WEB_ORIGIN,
};

// Panel status codes sent by the backend.
export const PANEL_CODES = {
  ARMED: 'AT',
  PARTIAL: 'AP',
  DISARMED: 'DA',
  ALARM: 'LE',
};

// Normalized states, the values of the `status` scene variable and filter.
export const ALARM_STATES = {
  DISARMED: 'disarmed',
  ARMED: 'armed',
  PARTIAL: 'partial',
  TRIGGERED: 'triggered',
  POWER_FAILURE: 'power_failure',
  UNKNOWN: 'unknown',
};

const STATE_BY_CODE = {
  LE: ALARM_STATES.TRIGGERED,
  AT: ALARM_STATES.ARMED,
  EAT: ALARM_STATES.ARMED,
  'EAT-COM': ALARM_STATES.ARMED,
  AP: ALARM_STATES.PARTIAL,
  EAP: ALARM_STATES.PARTIAL,
  'EAP-COM': ALARM_STATES.PARTIAL,
  DA: ALARM_STATES.DISARMED,
  EDA: ALARM_STATES.DISARMED,
  'EDA-COM': ALARM_STATES.DISARMED,
  FC: ALARM_STATES.POWER_FAILURE,
};

/** Normalized state of a panel status code (`unknown` for the other codes). */
export function stateOfCode(code) {
  return STATE_BY_CODE[code] ?? ALARM_STATES.UNKNOWN;
}

export class ProsegurError extends Error {}

export class ProsegurClient {
  /**
   * @param {{ user: string, password: string, country: string }} credentials
   * @param {typeof fetch} [fetchImpl] injected by the tests (no network there)
   */
  constructor({ user, password, country }, fetchImpl = globalThis.fetch) {
    this.user = user;
    this.password = password;
    this.country = country;
    this.fetch = fetchImpl;
    this.token = null;
  }

  get #origin() {
    return COUNTRY_ORIGINS[this.country] ?? COUNTRY_ORIGINS.ES;
  }

  #headers() {
    const { origin, referer } = this.#origin;
    return {
      'User-Agent': 'Smart/1 CFNetwork/3826.400.120 Darwin/24.3.0',
      Accept: 'application/json, text/plain, */*',
      'Content-Type': 'application/json;charset=UTF-8',
      Origin: origin,
      Referer: referer,
      ...(this.token ? { 'X-Smart-Token': this.token } : {}),
    };
  }

  async login() {
    const response = await this.fetch(`${SMART_SERVER_WS}/access/login`, {
      method: 'POST',
      headers: this.#headers(),
      body: JSON.stringify({
        user: this.user,
        password: this.password,
        language: 'en_GB',
        origin: this.#origin.platform,
        platform: 'smart2',
        provider: null,
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new ProsegurError(`Login refused (HTTP ${response.status})`);
    }
    const body = await response.json();
    const token = body?.data?.token;
    if (!token) {
      throw new ProsegurError('Login refused: no token in the answer');
    }
    this.token = token;
  }

  async #request(method, path, { json, retry = true } = {}) {
    if (!this.token) {
      await this.login();
    }
    const response = await this.fetch(`${SMART_SERVER_WS}${path}`, {
      method,
      headers: this.#headers(),
      body: json === undefined ? undefined : JSON.stringify(json),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (response.status >= 400 && response.status < 500 && response.status !== 404) {
      // Expired token: log in again once, a second refusal is a real refusal.
      this.token = null;
      if (retry) {
        return this.#request(method, path, { json, retry: false });
      }
      throw new ProsegurError(`Request refused (HTTP ${response.status})`);
    }
    if (!response.ok) {
      throw new ProsegurError(`Prosegur backend error (HTTP ${response.status}) on ${path}`);
    }
    return response;
  }

  /** The user's installations, with their status and cameras. */
  async listInstallations() {
    const body = await (await this.#request('GET', '/installation')).json();
    if (body?.result?.code !== 200 || !Array.isArray(body.data)) {
      throw new ProsegurError('Unexpected answer to the installation list');
    }
    return body.data.map((install) => ({
      contractId: String(install.contractId),
      installationId: String(install.installationId),
      description: String(install.description ?? install.contractId),
      code: install.status,
      cameras: (install.detectors ?? [])
        .filter((detector) => detector.type === 'Camera')
        .map((camera) => ({ id: String(camera.id), description: String(camera.description) })),
    }));
  }

  /** Current panel status code of an installation. */
  async panelStatus(installationId) {
    const response = await this.#request('GET', `/installation/${installationId}/panel-status`);
    const code = (await response.json())?.data?.status;
    if (typeof code !== 'string') {
      throw new ProsegurError('Unexpected answer to the panel status');
    }
    return code;
  }

  /** Order the panel to a status code (`PANEL_CODES`). */
  async setStatus(installationId, code) {
    await this.#request('PUT', `/installation/${installationId}/status`, {
      json: { statusCode: code },
    });
  }

  /** Ask a camera for a new picture (it reaches the backend a few seconds later). */
  async requestImage(installationId, cameraId) {
    await this.#request('POST', `/installation/${installationId}/images`, { json: [cameraId] });
  }

  /** Last picture stored by the backend for a camera, as a Buffer. */
  async lastImage(cameraId) {
    const response = await this.#request('GET', `/image/device/${cameraId}/last`);
    return Buffer.from(await response.arrayBuffer());
  }
}
