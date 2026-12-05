# Prosegur Alarm

Prosegur alarms: arm, disarm, alarm status, cameras

An external integration for [Gladys Assistant](https://gladysassistant.com), built with the official SDK [`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js) (`^0.16.1`), from the [official JavaScript template](https://github.com/GladysAssistant/integration-template-js). Cloud only: it talks to the Prosegur Smart service (Spain, Portugal, Argentina, Chile, Colombia, Paraguay, Uruguay).

> Status: in development. Follow the progress in the [issues](https://github.com/gboulvin/gladys-prosegur-alarm/issues).

## Install

From Gladys: **Integrations** → external integrations store → **Prosegur Alarm** → **Install**.

User documentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

## Develop

```bash
npm install
npm test
npm run lint
npm run format:check
```

Edit in the browser: https://github.dev/gboulvin/gladys-prosegur-alarm · Open in a codespace: https://codespaces.new/gboulvin/gladys-prosegur-alarm

The Docker image is published by the **Release** workflow as `ghcr.io/gboulvin/gladys-prosegur-alarm:1.0.0`. SDK reference: [SDK README](https://github.com/GladysAssistant/integration-sdk-js#readme). Manifest and release process: [template README](https://github.com/GladysAssistant/integration-template-js#readme).

## License

[Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0)
