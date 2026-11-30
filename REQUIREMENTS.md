# ATM Sandbox — design requirements
Agreed development baseline: desktop-first, zero-recurring-cost ATC part-task simulator. Not a validated operational or training device.

| ID | Requirement | Priority |
| --- | --- | --- |
| DR-01 | No mandatory paid API, subscription, or recurring hosting cost | Mandatory |
| DR-02 | No administrator rights for setup, configuration, or operation | Mandatory |
| DR-03 | Browser-based controller working position | Mandatory |
| DR-04 | Windows and macOS desktop compatibility | Mandatory |
| DR-05 | ICAO phraseology, readbacks and aviation English pronunciation as design targets | Mandatory |
| DR-06 | Reliable aviation-specific speech recognition and explicit handling of uncertainty | Mandatory |
| DR-07 | Persistent pseudo-pilot voices, realistic accents and VHF audio effects | High |
| DR-08 | Realistic aircraft behaviour and traceable clearance execution | High |
| DR-09 | Responsive simulation despite speech processing | High |
| DR-10 | No extra software installation | Desirable |
| DR-11 | Offline operation after initial asset download | Desirable |
| DR-12 | Mobile compatibility only when it does not compromise desktop quality | Optional |

Architecture preference: browser-native where adequate; browser workers and WebGPU/WASM next; Chrome extension only if it provides demonstrated benefits; portable user-level backend if necessary. Managed browser policies may still restrict microphone permissions, extension installation, downloads or GPU usage. No assumption of unrestricted corporate devices.

Maintain v0.2.4 as the usable simulator. Evaluate the local ASR engine separately before integrating it; compare exact callsigns, clearance parameters, wrong-but-valid parses, latency, responsiveness and hardware compatibility. Do not silently substitute numbers, callsigns or missing instructions. Evaluate local speech synthesis after recognition. Keep speech, interpretation, aircraft state and HMI modular.
