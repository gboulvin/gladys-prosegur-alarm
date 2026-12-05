# Prosegur Alarm

Prosegur alarms: arm, disarm, alarm status, cameras. Cloud only: Gladys talks to the Prosegur Smart service, like the Prosegur app does.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Prosegur Alarm** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab and fill in:

- **User** and **Password**: those of your Prosegur Smart app.
- **Country**: Spain, Portugal, Argentina, Chile, Colombia, Paraguay or Uruguay.
- **Refresh interval**: how often the alarm status is read (one minute minimum, 2 minutes by default).

Save, then use **Test the connection**: it tells how many installations and cameras were found. The password is only sent to Prosegur.

## Usage

Go to the **Discovery** tab: each installation shows up as an alarm panel, each camera as a camera.

An alarm panel has four features:

- **Armed**: switch on to arm totally, off to disarm.
- **Partially armed**: switch on to arm partially, off to disarm.
- **Alarm triggered**: on while the alarm is going off.
- **Status**: `disarmed`, `armed`, `partial`, `triggered`, `power_failure` or `unknown`.

The status is read by polling, so a change made elsewhere (keypad, Prosegur app) shows up at the next refresh. Cameras take a picture on demand: a live view can take around 10 seconds, and a picture over 110 KB is refused.

## Scenes and dashboards

Triggers:

- **Alarm status changed**: filter by panel and new status; variables `status`, `previous_status`, `installation`.
- **Alarm triggered**: an intrusion was detected; variable `installation`.

Actions: **Arm the alarm** (total or partial), **Disarm the alarm**, **Read the alarm status**; each returns the resulting `status`. A status caused by a scene action does not fire the triggers, so a scene cannot loop on itself.

Widget **Prosegur alarm**: the state of your panels and buttons to arm, partially arm or disarm.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-prosegur-alarm/issues).
