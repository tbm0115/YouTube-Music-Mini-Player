<p align="center">
  <img src="YouTube%20Music%20Mini%20Player/assets/music_icon_144x144.png" width="64" height="64" alt="">
</p>

<h1 align="center">YouTube Music Mini Player</h1>

<p align="center">
  Keep YouTube Music in a small, always-on-top window.<br>
  Show the album cover or watch one of seven visualizers respond to the music.
</p>

<p align="center">
  <a href="#run-locally">Run locally</a> ·
  <a href="#visualizers">Visualizers</a> ·
  <a href="#controls">Controls</a> ·
  <a href="#windows-download">Download</a> ·
  <a href="#test-and-build">Test and build</a>
</p>

## Windows download

[Download the Windows installer (64-bit)](https://github.com/tbm0115/YouTube-Music-Mini-Player/releases/latest). This independent desktop client opens YouTube Music when it starts. The installer runs for the current Windows user and launches the player. The tray menu lets you quit the app. To uninstall, use **Settings → Apps → Installed apps**.

**Signing status** — Versions through 1.2.1 are unsigned. The project is preparing to apply to SignPath Foundation for future Windows releases. See the [Code signing policy](CODE_SIGNING.md) and [Privacy policy](PRIVACY.md).

## Visualizers

Start playback, then press <kbd>Ctrl</kbd> + <kbd>M</kbd> (<kbd>⌘</kbd> + <kbd>M</kbd> on macOS) or choose **Mini Window** from the tray. Hover over the mini window, select **Visualizer**, and open the dropdown. The player remembers your choice.

<table>
  <tr>
    <td colspan="2" align="center" valign="top">
      <img src="docs/images/chladni-pulse.png" width="48%" alt="Chladni Pulse with a glowing waveform and colored sparks tracing the sand">
      <img src="docs/images/chladni-pulse-controls.png" width="48%" alt="Mini window with Chladni Pulse selected and the Punch slider at 100%"><br>
      <strong>Chladni Pulse</strong><br>
      The sand follows the overall tone. Voices and lead instruments bring out glowing trails and sparks.<br>
      Hover to adjust <strong>Punch</strong> from 0% (sand only) to 160%. It starts at 100% and remembers your setting.
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/images/chladni-plate.png" alt="Golden grains tracing symmetrical curves on a dark square plate"><br>
      <strong>Chladni Plate</strong><br>
      Sand gathers where the plate stays still. Higher frequencies draw finer patterns.
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/images/cymatics-dish.png" alt="Blue and violet reflections on ripples in a circular dish"><br>
      <strong>Cymatics Dish</strong><br>
      Bass drives rings across the water. Mids and treble shape the petals and smaller ripples.
    </td>
  </tr>
  <tr>
    <td align="center" valign="top">
      <img src="docs/images/waveforms.png" alt="White waveform over red and blue mirrored frequency bars"><br>
      <strong>Waveforms</strong><br>
      A live waveform runs across mirrored frequency bars.
    </td>
    <td align="center" valign="top">
      <img src="docs/images/kaleidoscope.png" alt="Multicolored spectrum segments arranged in a rotating star"><br>
      <strong>Kaleidoscope</strong><br>
      The spectrum folds into a rotating, symmetrical pattern.
    </td>
  </tr>
  <tr>
    <td align="center" valign="top">
      <img src="docs/images/magnetosphere.png" alt="Pink and blue particles orbiting a glowing center"><br>
      <strong>Magnetosphere</strong><br>
      Orbiting clouds of light pulse with the bass.
    </td>
    <td align="center" valign="top">
      <img src="docs/images/milkdrop-2.png" alt="Layered pink and cyan trails following a bright waveform"><br>
      <strong>MilkDrop 2</strong><br>
      Waves leave glowing trails. Sparks burst on the beat.
    </td>
  </tr>
</table>

*Chladni Pulse shows spoken-word playback on YouTube Music and the controls during an instrumental demo. Chladni Plate and Cymatics Dish show the same moment in a streamed frequency sweep. The other four examples use simulated audio levels.*

<details>
  <summary>See the visualizer menu</summary>
  <p><img src="docs/images/visualizer-menu.png" width="560" alt="Mini window with seven visualizer choices and Chladni Pulse selected"></p>
</details>

<details>
  <summary>More visualizer screenshots</summary>
  <p>
    <a href="https://github.com/user-attachments/assets/6822bdd4-4156-43c1-839a-13e86d22168b"><img src="https://github.com/user-attachments/assets/6822bdd4-4156-43c1-839a-13e86d22168b" width="32%" alt="Waveforms with a strong bass signal"></a>
    <a href="https://github.com/user-attachments/assets/e9010dcf-8955-43bd-9847-df814acc06ef"><img src="https://github.com/user-attachments/assets/e9010dcf-8955-43bd-9847-df814acc06ef" width="32%" alt="A curved trail of particles in Magnetosphere"></a>
    <a href="https://github.com/user-attachments/assets/6cd80bea-56e3-4339-a252-2ad8c7b6eb6a"><img src="https://github.com/user-attachments/assets/0d55d104-237b-40a1-8a86-b54abfe28a80" width="32%" alt="Bright pink waveform trails in MilkDrop 2"></a>
  </p>
</details>

## Run locally

Install [Node.js 20 or later](https://nodejs.org/) and [Git](https://git-scm.com/). Run the npm commands from the **inner** `YouTube Music Mini Player` directory.

```sh
git clone https://github.com/tbm0115/YouTube-Music-Mini-Player.git
cd "YouTube-Music-Mini-Player/YouTube Music Mini Player"
npm ci
npm start
```

The main window opens [YouTube Music](https://music.youtube.com/). Pick a track there, then switch to the mini window. Streaming requires an internet connection.

## Controls

| To | Use |
| --- | --- |
| Switch between the full player and mini window | **Ctrl+M** on Windows or Linux, **⌘+M** on macOS |
| Play or pause | Hover over the mini window and click the center button |
| Show the cover again | Select **Album Art** |
| Move or resize the mini window | Drag the background or resize from an edge. The player saves the position and size. |
| Hide the player and keep listening | Minimize the main window or click **×** in the mini window |
| Restore either window | Right-click the tray icon and choose **Show App** or **Mini Window** |
| Change tracks | Use **Previous** and **Next** in the tray menu or the Windows taskbar preview |
| Exit completely | Choose **Quit** from the tray menu |

On Windows, the taskbar buttons follow the system theme and show the current playback state. The player also sends the track title, artist and artwork to the system media controls.

<details>
  <summary>Windows screenshots</summary>
  <p><img src="Window%20Screenshot.PNG" alt="YouTube Music in the full desktop window"></p>
  <p><img src="Window%20Thumbar%20Screenshot.PNG" alt="Windows taskbar preview with previous, play or pause, and next buttons"></p>
  <p><img src="System%20Tray%20Menu%20Screenshot.PNG" alt="Playback controls in the system tray menu"></p>
</details>

## Test and build

Run these commands from the same app directory.

| Command | What it does |
| --- | --- |
| `npm test` | Checks audio analysis, visualizer switching, the compact menu and saved selections. Runs offline in Node.js and a hidden Electron window. |
| `npm run build` | Packages the app for the current platform in `dist/` using electron-builder. |

The [Windows build workflow](.github/workflows/windows.yml) runs tests and packages an unsigned installer by default. See the [SignPath setup guide](signpath/README.md) for the separate signing steps.

## Contributing

To add a visualizer, register it in [the visualizer library](YouTube%20Music%20Mini%20Player/visualizer-library.js) and update the [mini-window test](YouTube%20Music%20Mini%20Player/tests/mini-window.cjs). Run `npm test` before opening a pull request and include a screenshot for visual changes.

Built with [Electron](https://www.electronjs.org/) and the Web Audio API.

## License

The original project code is available under the [ISC license](LICENSE). Third-party software and artwork retain their respective licenses.
