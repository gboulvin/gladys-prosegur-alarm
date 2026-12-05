// -----------------------------------------------------------------------------
// Texts shown by the code (widget content, action messages): multi-language
// objects, the language being picked by the core.
// -----------------------------------------------------------------------------

import { ALARM_STATES } from './prosegur.js';

export const STATE_LABELS = {
  [ALARM_STATES.DISARMED]: {
    en: 'Disarmed',
    fr: 'Désarmée',
    de: 'Unscharf',
    es: 'Desarmada',
  },
  [ALARM_STATES.ARMED]: { en: 'Armed', fr: 'Armée', de: 'Scharf', es: 'Armada' },
  [ALARM_STATES.PARTIAL]: {
    en: 'Partially armed',
    fr: 'Armée partiellement',
    de: 'Teilweise scharf',
    es: 'Armada parcialmente',
  },
  [ALARM_STATES.TRIGGERED]: {
    en: 'Alarm triggered',
    fr: 'Alarme déclenchée',
    de: 'Alarm ausgelöst',
    es: 'Alarma disparada',
  },
  [ALARM_STATES.POWER_FAILURE]: {
    en: 'Power failure',
    fr: 'Coupure de courant',
    de: 'Stromausfall',
    es: 'Fallo de corriente',
  },
  [ALARM_STATES.UNKNOWN]: { en: 'Unknown', fr: 'Inconnu', de: 'Unbekannt', es: 'Desconocido' },
};

/** Message shown after a mode order. */
export function modeMessage(state) {
  const label = STATE_LABELS[state] ?? STATE_LABELS[ALARM_STATES.UNKNOWN];
  return {
    en: `Order sent: ${label.en}.`,
    fr: `Ordre envoyé : ${label.fr}.`,
    de: `Befehl gesendet: ${label.de}.`,
    es: `Orden enviada: ${label.es}.`,
  };
}
