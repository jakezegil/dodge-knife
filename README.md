# Dodge Knife

Dodgeball, except it's knives. Everyone is jello.

Play: https://jakezegil.github.io/dodge-knife/

- `index.html` is the whole game: solo waves, two players on one screen, and online teams of up to 4.
- `mqtt.min.js` is [MQTT.js](https://github.com/mqttjs/MQTT.js) 5.10.1 (MIT), used for online play.

Online matches go through a free public message relay (`broker.emqx.io`) that is meant for testing. Anyone can read its messages, so don't use real names. To use another relay, change `RELAY` in `index.html`.
