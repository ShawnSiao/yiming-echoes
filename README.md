# Echoes of Bronze · 一鸣千年

[**Play the game**](https://shawnsiao.github.io/yiming-echoes/?lang=en) · [**中文版**](https://shawnsiao.github.io/yiming-echoes/?lang=zh) · [Try a friend's echo](https://shawnsiao.github.io/yiming-echoes/#103d5a6e5e) · [Production prompts](PROMPTS.md)

[![Four bronze bells hang over a lake at sunset.](public/echoes.jpg)](https://shawnsiao.github.io/yiming-echoes/)

Can you play back a melody after hearing it once? The first one lasts just three notes. By the time the lanterns rise, you'll need all eight.

## Play

Choose **Play** to hear a phrase. Watch which numbers light up. When it's your turn, strike the bells in the same order. Timing is up to you. A miss leaves the notes you got right in place. For three stars, get the whole phrase without a miss, hint or replay. Use **Chapters** to go straight to any of the six pieces. Your best scores stay in this browser.

| Bell | Center | Lower edge |
| --- | --- | --- |
| I | 1 · C4 | 3 · E4 |
| II | 2 · D4 | 4 · F4 |
| III | 5 · G4 | 7 · B4 |
| IV | 6 · A4 | 8 · C5 |

Tap a number or strike the 3D body. Both lower edges give the side note. On a keyboard use **1–8** or **A S D F J K L ;** in ascending pitch order. On a phone the bells read across, then down. Escape returns home.

In **Free play**, select **Record**, play 3–16 notes, stop, then **Copy link**. The link carries note numbers and the time between them, rounded to 50 ms and kept between 350 and 1750 ms for playability. The preview uses these same intervals. The game never requests microphone access. A new take replaces the current one, so keep the link if you want to save it.

## 一鸣千年

先听，再凭记忆敲回去。四口钟各有两个音，正面和下方两侧的音高不同。六关从三个音开始，最后一关用齐八个音。敲错会提示下一个音，已经奏对的部分保留。想给朋友出题，在「自由演奏」里录下 3 至 16 个音，停止后复制挑战链接。

## How it works

- [Bell geometry](src/bell.js) starts from paired arcs. Procedural relief, normals, metalness and roughness describe the casting. Each bell shares two meshes, with two projected contact points. The [phoenix beam](src/rack.js) is built from separate batches of metal, lacquer and silk.
- The [stage](src/stage.js) raycasts onto the moving shells. Each hit moves the bell and sends a ring into a [planar reflection](src/lake.js). The [landscape](src/landscape.js) layers painted mountain ridges, mist and a flock in flight. The [evening sky](src/dusk.js) and floating lanterns change with the chapters.
- [Web Audio](src/audio.js) synthesizes the mallet, decaying partials and early reflections. The stereo image follows each bell when the viewport rotates. The [game](src/main.js) and [score](src/score.js) handle memory play and link challenges.
- A WebGL 2 browser gives the full moving scene. Without WebGL 2, the same game uses numbered targets on stills captured from this build. The visual cues work with audio muted. All runtime assets are served with the game.

## Run locally

Use Node.js 24 and npm.

```sh
npm ci --ignore-scripts
npm test
npm start
```

Open [localhost:4276](http://127.0.0.1:4276/). Rebuild with `npm run build` after changes. The GitHub Pages workflow runs tests and publishes `dist/` on pushes to main.

## Credits

Created by Shawn Siao with GPT-6.3 Astra in Codex. The four-bell mapping and arc study come from my earlier [Yiming instrument](https://github.com/ShawnSiao/yiming-qian-nian/tree/ed4379dc0978540508ad7b46307e652fce7d7a91). The game uses new ornament, original short melodies and synthesized sound. The forms and pitches are interpretive. No museum recordings, photo-derived texture maps or commercial song arrangements are included.

[MIT license](LICENSE) for the project code. [Three.js](https://github.com/mrdoob/three.js/blob/r180/LICENSE) is bundled under MIT. Cormorant Garamond 600 and a subset of Noto Serif SC 600 are distributed under the SIL Open Font License. The build includes the license notices for [Cormorant](https://github.com/CatharsisFonts/Cormorant/blob/master/OFL.txt) and [Noto](public/Noto-OFL.txt).
