// -----------------------------------------------------------------------------
// Device type: CAMERA (the cameras of a Prosegur installation).
//
// Prosegur cameras take a picture on demand: the integration asks for one,
// waits for it to reach the backend, then reads the last stored image. Images
// travel through the dedicated camera channel (`onGetImage`), never through
// publishState. There is no periodic push: each capture wakes the camera.
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
} from '@gladysassistant/integration-sdk';

const DEVICE_TYPE = 'camera';

const logger = createLogger({ name: DEVICE_TYPE });

const FEATURE = { IMAGE: 'image' };

// Gladys accepts 150 KB per image, base64 included (x4/3): 110 KB of JPEG.
const MAX_IMAGE_BYTES = 110_000;

// Time the backend needs to receive the picture after the request. Exposed so
// the tests do not wait.
export const timing = { imageWaitMs: 8000 };

export const camera = {
  key: DEVICE_TYPE,

  deviceExternalId(gladys, cam) {
    return gladys.externalIds(DEVICE_TYPE, cam.id).device;
  },

  buildDevice(gladys, cam) {
    const ids = gladys.externalIds(DEVICE_TYPE, cam.id);
    return {
      name: `Prosegur ${cam.description}`,
      external_id: ids.device,
      features: [
        {
          name: 'Image',
          external_id: ids.feature(FEATURE.IMAGE),
          category: DEVICE_FEATURE_CATEGORIES.CAMERA,
          type: DEVICE_FEATURE_TYPES.CAMERA.IMAGE,
          min: 0,
          max: 0,
          read_only: true,
          has_feedback: false,
          // Images never go through the states history.
          keep_history: false,
        },
      ],
    };
  },

  /**
   * Ask the camera for a fresh picture and return it as `image/jpg;base64,...`.
   */
  async onGetImage(gladys, { client, installation, camera: cam }) {
    logger.info(`Requesting a picture from ${cam.id}`);
    await client.requestImage(installation.installationId, cam.id);
    await new Promise((resolve) => setTimeout(resolve, timing.imageWaitMs));
    const image = await client.lastImage(cam.id);
    if (image.length === 0) {
      throw new Error('The camera returned no picture');
    }
    if (image.length > MAX_IMAGE_BYTES) {
      throw new Error('The picture is too large for Gladys (150 KB at most)');
    }
    return `image/jpg;base64,${image.toString('base64')}`;
  },
};
