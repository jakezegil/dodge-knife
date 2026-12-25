# Dodge Knife

First-person dodgeball, except it's knives. Everyone is jello.

Play: https://jakezegil.github.io/dodge-knife/

- `sim.js`: the match rules, bots and sound
- `net.js`: online play (the host's device runs the match)
- `stats.js`: the round and match stats cards
- `view.js`: the 3D first-person view
- `sw.js`, `manifest.webmanifest`: fast loading and full screen from the Home Screen. When you change a script, raise its `?v=` number in `index.html`
- `hall.jpg`, `room.bin`: the photographed hall you play in, and its lighting ("Dancing Hall", [Poly Haven](https://polyhaven.com/hdris), CC0)
- `wood-*.jpg`: scanned wood floor (WoodFloor043, [ambientCG](https://ambientcg.com), CC0)
- `main.js`: touch, turn-to-look, mouse and keyboard controls

Uses [three.js](https://threejs.org) r158 and [MQTT.js](https://github.com/mqttjs/MQTT.js) 5.10.1, both MIT. No build step.

Online matches go through two free public message relays (`broker.emqx.io` and `mqtt.eclipseprojects.io`) that are meant for testing. Anyone can read their messages, so don't use real names. To use your own relay, change `RELAYS` in `net.js`.
