# Physical battery reference

Battery Buddy matches model identifiers exactly. Check the battery compartment for hardware revisions before buying or installing a battery. Unknown models stay unknown. The library describes device requirements, not quantities to buy or spare inventory.

| Model | Cell | Reference |
|---|---|---|
| SONOFF SNZB-02D | CR2450 | [SONOFF manual](https://support.sonoff.tech/snzb-02d-usermanual/) |
| SONOFF SNZB-03 | CR2450 | [TME specification](https://www.tme.com/us/en-us/details/snzb-03/building-automation/sonoff/snzb-03-no-battery/) |
| SONOFF SNZB-04 | CR2032 | [TME specification](https://www.tme.com/us/en-us/details/snzb-04/building-automation/sonoff/snzb-04-no-battery/) |
| SONOFF SNZB-01P | CR2477 | [SONOFF manual](https://support.sonoff.tech/snzb-01p-usermanual/) |
| SONOFF SNZB-02LD | CR2477 | [SONOFF product page](https://sonoff.tech/en-us/products/sonoff-snzb-02ld-ip65-zigbee-lcd-smart-thermometer-probe-version) |
| Aqara SJCGQ11LM | CR2032 | [Aqara specs](https://www.aqara.com/us/product/water-sensor/specs/) |
| IKEA E1524/E1810 | CR2032 | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/E1524_E1810.html) |
| IKEA E1812 | CR2032 | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/E1812.html) |
| IKEA E1743 | CR2032 | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/E1743.html) |
| Philips 324131092621 / RWL020 | CR2450 | [Zigbee2MQTT](https://www.zigbee2mqtt.io/devices/324131092621.html), [Philips Hue](https://www.philips-hue.com/en-us/p/hue-dimmer-switch--latest-model-/046677562779), [Battery Notes](https://github.com/andrew-codechimp/HA-Battery-Notes/blob/main/library.md) |
| SmartThings IM6001-BTP01 | CR2450 | [Battery Notes community reference](https://github.com/andrew-codechimp/HA-Battery-Notes/blob/main/library.md) |
| SmartThings IM6001-MTP01 / IM6001-WLP01 | CR2 | [Battery Notes community reference](https://github.com/andrew-codechimp/HA-Battery-Notes/blob/main/library.md) |
| ecobee EBRSE4 (older room sensor, not newer SmartSensor) | CR2032 | [Battery Notes community reference](https://github.com/andrew-codechimp/HA-Battery-Notes/blob/main/library.md) |

All listed quantities are one cell per device. Community-reference matches should be checked physically. No model-less devices are assigned a cell by guesswork.

## Additional v1.1.0 model references

- SNZB-02P: 1 × CR2477 — [Zigbee2MQTT model documentation](https://www.zigbee2mqtt.io/devices/SNZB-02P.html)
- SNZB-02WD: 1 × CR2477 — [Zigbee2MQTT model documentation](https://www.zigbee2mqtt.io/devices/SNZB-02WD.html)
- SNZB-01: 1 × CR2450 — [Zigbee2MQTT model documentation](https://www.zigbee2mqtt.io/devices/SNZB-01.html)
- SNZB-01M: 1 × CR2477 — [Zigbee2MQTT model documentation](https://www.zigbee2mqtt.io/devices/SNZB-01M.html)
- WSDCGQ11LM: 1 × CR2032 — [Zigbee2MQTT model documentation](https://www.zigbee2mqtt.io/devices/WSDCGQ11LM.html)
- MCCGQ11LM: 1 × CR1632 — [Zigbee2MQTT model documentation](https://www.zigbee2mqtt.io/devices/MCCGQ11LM.html)
- SJCGQ12LM: 1 × CR2032 — [Zigbee2MQTT model documentation](https://www.zigbee2mqtt.io/devices/SJCGQ12LM.html)
- SJCGQ13LM: 1 × CR2032 — [Zigbee2MQTT model documentation](https://www.zigbee2mqtt.io/devices/SJCGQ13LM.html)
- GZCGQ11LM: 1 × CR2450 — [Zigbee2MQTT model documentation](https://www.zigbee2mqtt.io/devices/GZCGQ11LM.html)
- DJT11LM: 1 × CR2032 — [Zigbee2MQTT model documentation](https://www.zigbee2mqtt.io/devices/DJT11LM.html)
- 929002398602: 1 × CR2032 — [Zigbee2MQTT model documentation](https://www.zigbee2mqtt.io/devices/929002398602.html)

Optional Battery Notes metadata is read locally if available. Manual assignments override automatic matches. No new external runtime dependency.
