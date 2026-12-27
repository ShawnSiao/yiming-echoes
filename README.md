# Echoes of Bronze · 一鸣千年

[**Play the game**](https://shawnsiao.github.io/yiming-echoes/?lang=en) · [**中文版**](https://shawnsiao.github.io/yiming-echoes/?lang=zh) · [Try a friend's echo](https://shawnsiao.github.io/yiming-echoes/#103d5a6e5e) · [Production prompts](PROMPTS.md)

[![Four bronze bells hang over a lake at sunset.](public/echoes.jpg)](https://shawnsiao.github.io/yiming-echoes/)

Start with [Jasmine Flower](https://shawnsiao.github.io/yiming-echoes/?lang=en&song=jasmine), try a [three-minute ritual cycle](https://shawnsiao.github.io/yiming-echoes/?lang=en&song=ming), or play the syncopated melody of [The Last Train](https://shawnsiao.github.io/yiming-echoes/?lang=en&song=last-train). Four double-tone bells cover four octaves by changing register. The scene moves from sunset to lantern light as you play.

## Playing a score

**Play scores** opens the instrument. Open **Scores** to switch pieces. A gold mark shows where to strike. **Follow** waits until you play the written note. **Demo** plays the music, and **Rhythm** gives you a bar to count in, then scores pitch and timing. Tap a note in the scroll or the full score to start there. Use the loop icon to repeat a section and the tempo control to change speed or turn on the demo metronome.

The numbers use movable do. In a piece marked **1 = F**, the number 1 sounds F. A dot above raises the note an octave, and a dot below lowers it. One or two lines below a note divide the beat by two or four. A dot to the right adds half the value. A dash adds one beat. A zero is a rest.

- **1–7** follow the printed degrees. The target supplies its octave and accidental. Letter keys **A S D F J K L ;** play the white keys and **W E T Y U** the black keys. You can also tap the piano, the marked targets or the 3D shells.
- **Free play** spans C3 to C7, including all semitones. Change octave with **[** and **]**. Record up to 4,096 strikes, replay the latest take on this device, or save it as MIDI. MIDI preserves pitch and timing. Its sound depends on your player.
- **Write score** in the library accepts one melody in any of 12 keys. Try `1 3/ 5/ 6 5 | 3 2 1- | 5, 1 3/ 5/ 6 | 5 3 1-`. Commas lower octaves and apostrophes raise them. Use `#4` or `b7` for altered pitches, `/` or `//` for short notes and `.` for a dotted value. Each save replaces the previous personal score in this browser.

## 一鸣千年

点击钟的正面和侧面，或直接敲屏幕琴键。进入「整曲演奏」，点左侧「曲库」选曲。「示范」会播放整首，「跟奏」等你弹对，「节奏」先数一小节再按音高和节拍计分。点「全谱」可跳到任何乐句。点拍速可慢练，点双箭头循环当前乐段。

| 曲目 | 小节 | 实奏音数 | 编配 |
| --- | ---: | ---: | --- |
| [茉莉花](https://shawnsiao.github.io/yiming-echoes/?lang=zh&song=jasmine) | 14 | 67 | 取自 [1804 年刊载的七句曲调](https://www.gutenberg.org/files/28729/28729-h/28729-h.htm#Page_316)，尾句与今天常听的唱法有别 |
| [释奠乐章](https://shawnsiao.github.io/yiming-echoes/?lang=zh&song=ming) | 48 | 192 | 按[《阙里文献考》所录明谱](https://www.shidianguji.com/book/NA02160/chapter/1l3wpf72d7vi7)的六章律名顺序编配 |
| [小星星](https://shawnsiao.github.io/yiming-echoes/?lang=zh&song=twinkle) | 12 | 42 | 法国民谣 |
| [欢乐颂](https://shawnsiao.github.io/yiming-echoes/?lang=zh&song=ode-to-joy) | 24 | 94 | 贝多芬[《第九交响曲》终乐章主题](https://austria-forum.org/af/Wissenssammlungen/Musik_Kolleg/Beethoven/Symphonie_Nr._9)，含反复 |
| [江上流灯](https://shawnsiao.github.io/yiming-echoes/?lang=zh&song=river-lanterns) | 32 | 98 | 三拍子五声原创 |
| [末班电车](https://shawnsiao.github.io/yiming-echoes/?lang=zh&song=last-train) | 40 | 183 | 当代原创，含前奏、主歌、副歌、桥段、再现与尾声 |
| [雅克兄弟](https://shawnsiao.github.io/yiming-echoes/?lang=zh&song=frere-jacques) | 16 | 32 | 法国轮唱曲的单声部旋律 |

《释奠乐章》在谱下并列律名和音名。此版选取黄钟 C4、太簇 D4、仲吕 F4、林钟 G4、南吕 A4、清黄 C5，以每音一拍、每分钟 64 拍演奏。定高、拍速和合成音色均为现代演绎。

「曲库」中的「写简谱」可输入自己的旋律，支持 12 个调、升降音、休止符、附点、延音和高低八度。每首最多输入 4096 个音符及休止符。保存会替换本机上一首自填谱。进入「自由演奏」可以录制最近一次演奏并导出 MIDI。

## Echo game

Watch and listen, then strike the bells in the same order. Timing is up to you. A miss leaves the notes you got right in place. Earn three stars by playing without a miss, hint or replay. **Chapters** opens all six challenges. Your best scores stay in this browser.

| Bell | Center | Lower edge |
| --- | --- | --- |
| I | 1 · C4 | 3 · E4 |
| II | 2 · D4 | 4 · F4 |
| III | 5 · G4 | 7 · B4 |
| IV | 6 · A4 | 8 · C5 |

The memory game uses the original **1–8** key order. Escape returns home. To challenge a friend, record 3–16 natural notes between C4 and C5 in **Free play** and select **Challenge**. The link carries note numbers and intervals, rounded to 50 ms and bounded to 350–1750 ms. Recording uses key presses and taps. No microphone is needed.

## How it works

- [Bell geometry](src/bell.js) starts from paired arcs. Procedural relief, normals, metalness and roughness describe the casting. Each bell shares two meshes, with two projected contact points. The [phoenix beam](src/rack.js) is built from separate batches of metal, lacquer and silk.
- The [stage](src/stage.js) raycasts onto the moving shells. Each hit moves the bell and sends a ring into a [planar reflection](src/lake.js). The [landscape](src/landscape.js) layers painted mountain ridges, mist and a flock in flight. The [evening sky](src/dusk.js) and floating lanterns change with the chapters.
- [Web Audio](src/audio.js) synthesizes the mallet, decaying partials and early reflections. The stereo image follows each bell when the viewport rotates. The [game](src/main.js) and [score](src/score.js) handle memory play and link challenges.
- The [transport](src/transport.js) schedules audio in advance, keeping the score and cues on one clock. [Numbered notation](src/notation.js), [the repertoire](src/repertoire.js), [the Ming cycle](src/music.js) and [MIDI export](src/midi.js) use the same times and pitches.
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
