// -----------------------------------------------------------------------------
// Dashboard widget (SDK v0.14+, Gladys 5.1+): the state of the alarm panels
// and shortcuts to arm / disarm them. The content is declarative: the core
// renders it with its own theme and translations.
//
// `params` of a button are declared HERE and sent back as-is: the handler never
// receives user input (a dashboard can hang on a public wall).
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { alarm, MODES } from './devices/alarm.js';
import { findAlarm, getClient, knownInstallations, refreshInstallations } from './devices/index.js';
import { ALARM_STATES } from './prosegur.js';
import { modeMessage, STATE_LABELS } from './i18n.js';

const logger = createLogger({ name: 'widgets' });

// Widget key, as declared in the manifest `widgets` field.
export const ALARM_STATUS_WIDGET = 'alarm_status';

const STATE_COLORS = {
  [ALARM_STATES.DISARMED]: WIDGET_COLORS.NEUTRAL,
  [ALARM_STATES.ARMED]: WIDGET_COLORS.SUCCESS,
  [ALARM_STATES.PARTIAL]: WIDGET_COLORS.INFO,
  [ALARM_STATES.TRIGGERED]: WIDGET_COLORS.DANGER,
  [ALARM_STATES.POWER_FAILURE]: WIDGET_COLORS.WARNING,
  [ALARM_STATES.UNKNOWN]: WIDGET_COLORS.NEUTRAL,
};

// Button labels hold 24 characters at most.
const fit = (text) => (text.length > 24 ? `${text.slice(0, 23)}…` : text);

const BUTTON_LABELS = {
  [MODES.ARMED]: { en: 'Arm', fr: 'Armer', de: 'Scharf', es: 'Armar' },
  [MODES.PARTIAL]: { en: 'Arm partially', fr: 'Armer partiel', de: 'Teilweise', es: 'Parcial' },
  [MODES.DISARMED]: { en: 'Disarm', fr: 'Désarmer', de: 'Unscharf', es: 'Desarmar' },
};

function buttons(gladys, installations) {
  const shown = installations.slice(0, 2);
  // One panel: the three modes. Two panels: arm / disarm of each (4 buttons).
  const modes =
    shown.length === 1
      ? [MODES.ARMED, MODES.PARTIAL, MODES.DISARMED]
      : [MODES.ARMED, MODES.DISARMED];
  return shown.flatMap((installation) =>
    modes.map((mode) => {
      const label = BUTTON_LABELS[mode];
      return {
        type: 'button',
        // Several panels: name them (the description is the user's own text).
        label: shown.length === 1 ? label : fit(`${label.en} ${installation.description}`),
        icon: mode === MODES.DISARMED ? 'unlock' : 'lock',
        style: mode === MODES.DISARMED ? 'secondary' : 'primary',
        action: {
          key: mode,
          params: { device: alarm.deviceExternalId(gladys, installation) },
        },
      };
    }),
  );
}

export const WIDGETS = {
  [ALARM_STATUS_WIDGET]: {
    async get(gladys, { config }) {
      logger.debug(`onWidgetGet <- ${ALARM_STATUS_WIDGET}`);
      let installations = knownInstallations();
      if (installations.length === 0) {
        // Nothing cached yet (or no account): try once, an error is an empty card.
        installations = await refreshInstallations(config).catch(() => []);
      }
      if (installations.length === 0) {
        return {
          ttl_seconds: 60,
          components: [
            {
              type: 'text',
              text: {
                en: 'No Prosegur installation found: check the configuration.',
                fr: 'Aucune installation Prosegur trouvée : vérifiez la configuration.',
                de: 'Keine Prosegur-Installation gefunden: Konfiguration prüfen.',
                es: 'No se encontró ninguna instalación Prosegur: revise la configuración.',
              },
            },
          ],
        };
      }
      return {
        // Panels are polled by the integration: the nudge below refreshes the
        // card at each change, the TTL is a safety net.
        ttl_seconds: 120,
        components: [
          {
            type: 'status',
            items: installations.slice(0, 10).map((installation) => {
              const state = installation.state ?? ALARM_STATES.UNKNOWN;
              return {
                label: installation.description.slice(0, 40),
                icon: state === ALARM_STATES.TRIGGERED ? 'alert-triangle' : 'shield',
                value: STATE_LABELS[state],
                color: STATE_COLORS[state],
              };
            }),
          },
          ...buttons(gladys, installations),
        ],
      };
    },

    // The toast is a multi-language object, 200 characters at most. After a
    // successful action the core drops the cached content by itself.
    async action(gladys, { actionKey, params, config }) {
      logger.info(`onWidgetAction <- ${ALARM_STATUS_WIDGET}.${actionKey}`);
      if (!Object.values(MODES).includes(actionKey)) {
        // Throwing acks the action as failed: the message reaches the user.
        throw new Error(`Unknown widget action: ${actionKey}`);
      }
      const installation = await findAlarm(gladys, params.device, config);
      const state = await alarm.setMode(gladys, {
        client: getClient(config),
        installation,
        mode: actionKey,
      });
      return modeMessage(state);
    },
  },
};

/**
 * Freshness nudge: ask the core to re-pull every widget NOW instead of waiting
 * for the content TTL. Call it when a panel state changed and after every
 * (re)connection (nudges are fire-and-forget, dropped while disconnected).
 */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
