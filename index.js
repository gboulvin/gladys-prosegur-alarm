// -----------------------------------------------------------------------------
// Entry point of the Gladys external integration (Prosegur Alarm).
//
// This file only wires the SDK to the code of src/: it registers the handlers
// BEFORE connect(), then connects and publishes the devices found in the
// user's Prosegur account. Cloud only: there is no local channel.
//
// The Gladys supervisor provides GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN
// and GLADYS_INTEGRATION_SELECTOR: the SDK reads them by itself.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { hasCredentials, normalizeConfig } from './src/config.js';
import {
  buildDiscoveredDevices,
  createPoller,
  findTarget,
  getClient,
  testConnection,
} from './src/devices/index.js';
import { alarm } from './src/devices/alarm.js';
import { camera } from './src/devices/camera.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();

// Current configuration (hot-reloaded via onConfigUpdated).
let config = normalizeConfig();

const NO_CREDENTIALS = {
  en: 'Enter your Prosegur user and password.',
  fr: 'Renseignez votre identifiant et votre mot de passe Prosegur.',
  de: 'Tragen Sie Ihren Prosegur-Benutzer und Ihr Passwort ein.',
  es: 'Introduzca su usuario y contraseña de Prosegur.',
};

// Publish the devices of the account and report the connection status shown in
// the Configuration screen (distinct from the container state).
async function publishDevices() {
  if (!hasCredentials(config)) {
    await gladys.setConnectionStatus(false, NO_CREDENTIALS);
    return;
  }
  try {
    await gladys.publishDiscoveredDevices(await buildDiscoveredDevices(gladys, config));
    await gladys.setConnectionStatus(true);
  } catch (err) {
    // Never log the credentials: the error only carries an HTTP status.
    logger.error(`Prosegur connection failed: ${err.message}`);
    await gladys.setConnectionStatus(false, {
      en: 'Could not reach Prosegur: check your user, password and country.',
      fr: 'Connexion à Prosegur impossible : vérifiez identifiant, mot de passe et pays.',
      de: 'Prosegur nicht erreichbar: Benutzer, Passwort und Land prüfen.',
      es: 'No se pudo conectar con Prosegur: revise usuario, contraseña y país.',
    });
  }
}

// --- Discovery ---------------------------------------------------------------
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing discovered devices');
  await publishDevices();
});

// --- Command: arm / partially arm / disarm -----------------------------------
gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  const target = await findTarget(gladys, device, config);
  if (target?.type !== alarm.key) {
    // Throw: the SDK sends a success:false acknowledgement to Gladys.
    throw new Error(`No command handler for ${device.external_id}`);
  }
  await alarm.onSetValue(gladys, {
    client: getClient(config),
    installation: target.installation,
    feature,
    value,
  });
  refreshWidgets(gladys);
});

// --- Camera: Gladys needs a FRESH image (ack awaited under 15 s) -------------
gladys.onGetImage(async (device) => {
  logger.info(`onGetImage <- ${device.external_id}`);
  const target = await findTarget(gladys, device, config);
  if (target?.type !== camera.key) {
    throw new Error(`No camera handler for ${device.external_id}`);
  }
  return camera.onGetImage(gladys, { client: getClient(config), ...target });
});

// --- Polling: the panel status (the cloud has no push channel) ---------------
const pollDevice = createPoller();
gladys.onPoll(async (device) => {
  if (await pollDevice(gladys, device, config)) {
    refreshWidgets(gladys);
  }
});

// --- Manifest action: "Test the connection" button ---------------------------
gladys.onAction('test_connection', () => testConnection(config));

// --- Scene actions (triggers are fired by the alarm device) ------------------
for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, config }));
}

// --- Dashboard widgets -------------------------------------------------------
for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, config }));
  if (typeof widget.action === 'function') {
    gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
      widget.action(gladys, { actionKey, params, settings, config }),
    );
  }
}

// --- Configuration updated by the user ---------------------------------------
gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  await publishDevices();
  refreshWidgets(gladys);
});

// --- Connection lifecycle ----------------------------------------------------
gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    await publishDevices();
    // Nudges sent while the socket was down were dropped: re-sync dashboards.
    refreshWidgets(gladys);
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await gladys
      .setConnectionStatus(false, {
        en: 'Initialization failed, check the integration logs.',
        fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
        de: 'Initialisierung fehlgeschlagen, siehe Protokoll der Integration.',
        es: 'La inicialización falló, consulte los registros de la integración.',
      })
      .catch(() => {});
  }
});

// --- Graceful shutdown -------------------------------------------------------
gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

// --- Startup -----------------------------------------------------------------
logger.info('Starting the Prosegur Alarm integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
