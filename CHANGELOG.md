# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

### Fixed

- A Prosegur server that never answers no longer blocks the integration for up to five minutes: every request now gives up after 15 seconds.

## [1.1.0] - 2026-12-05

### Added

- First version of the Prosegur Alarm integration, created from the Gladys JavaScript template.
- Prosegur Smart cloud client (cloud only; Spain, Portugal, Argentina, Chile, Colombia, Paraguay, Uruguay), configured with user, password and country.
- One alarm panel device per installation (armed, partially armed, alarm triggered, status) that can be armed, partially armed and disarmed, and one camera device per camera (picture on demand).
- Scene triggers `alarm_status_changed` and `alarm_triggered`, scene actions `arm_alarm`, `disarm_alarm` and `refresh_alarm`, and the `alarm_status` dashboard widget.
- "Test the connection" button in the configuration, and descriptions in English, French, German and Spanish.

### Changed

- The SDK `@gladysassistant/integration-sdk` is at its latest version (0.16.1).

### Removed

- The demo devices, weather provider and demo scene entries of the template.

[Unreleased]: https://github.com/gboulvin/gladys-prosegur-alarm/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-prosegur-alarm/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-prosegur-alarm/releases/tag/v1.1.0
