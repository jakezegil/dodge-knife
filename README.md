# Dodge Knife

First-person dodgeball, except it's knives. Everyone is jello.

Play: https://jakezegil.github.io/dodge-knife/

- `sim.js`: the match rules, bots and sound
- `net.js`: online play (the host's device runs the match)
- `view.js`: the 3D first-person view
- `main.js`: touch, mouse and keyboard controls

Uses [three.js](https://threejs.org) r158 and [MQTT.js](https://github.com/mqttjs/MQTT.js) 5.10.1, both MIT. No build step.

Online matches go through a free public message relay (`broker.emqx.io`) that is meant for testing. Anyone can read its messages, so don't use real names. To use another relay, change `RELAY` in `net.js`.
