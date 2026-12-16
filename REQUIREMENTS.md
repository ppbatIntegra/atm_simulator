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

Preserve v0.2.4 as the historical simulator. Freeze v0.2.10.9 (GEN-4) as the current designated public baseline and keep latest/index.html pinned to it until explicit promotion approval. Evaluate the local ASR engine separately before integrating it; compare exact callsigns, clearance parameters, wrong-but-valid parses, latency, responsiveness and hardware compatibility. Do not silently substitute numbers, callsigns or missing instructions. Evaluate local speech synthesis after recognition. Keep speech, interpretation, aircraft state and HMI modular.

## Working-position variants (v0.3.0 onward)
- Basic: the frozen radar/radio working position, without new flight strips.
- Electronic flight strips: optional working position, with selectable automatic or manual clearance-data recording. Manual recording must never itself issue a pilot clearance or alter the aircraft trajectory. Both recording modes must expose the same agreed flight-data fields.
- Labels and lists: third selectable working position, using interactive radar labels and structured traffic lists instead of strips. Both electronic positions share a recorded flight-data store, automatic/manual recording options and separation from actual aircraft execution; a first development preview is available.
- Select working-position and recording modes before starting an exercise. Keep the existing automatic/manual assumption and release setting independent. Preserve a common traffic model and scenario configuration for comparison. No predictive conflict tools or automated resolution in this milestone.

## Additional roadmap workstreams (16 December 2026; release allocation open)
- DR-07 refinement: more realistic pilot voices, persistent speaker identity, natural delivery and accents, aviation pronunciation and actual VHF speech filtering where feasible. Preserve adjustable rate, phraseology, radio interlocks and a fallback engine; assess local/browser synthesis against intelligibility, latency, compatibility and zero-recurring-cost/no-admin constraints.
- Experimental TBPM TRE calculation: use the original indicator methodology, to be retrieved and confirmed before implementation. Establish exact inputs, formula, aggregation, data availability, reproducible reference cases and documented limitations. Initially consider retrospective assessment, not controller-facing predictive conflict detection or a validated scoring method. Candidate linkage to v0.4.0; sequencing remains open.
