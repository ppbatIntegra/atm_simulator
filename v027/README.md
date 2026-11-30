# ATM Sandbox v0.2.7 — integrated local ATC recognition

Open https://ppbatintegra.github.io/atm_simulator/v027/ after GitHub Pages deploys.
The previous root simulator v0.2.4 and /lab/v026/ remain available.

## First use
- Desktop Chrome on Windows/macOS; select Medium ATC (default), Small ATC, Chrome standard, or Chrome ATC vocabulary.
- Click Prepare engine. WebGPU first, WASM fallback on initialization failure; select CPU explicitly if GPU inference fails. Model downloads are on demand and cached where browser storage permits. Medium ~1.64 GB GPU / 0.83 GB CPU; Small ~564 MB / 288 MB plus runtime. No paid API or admin rights. Managed browser restrictions may apply.
- Click Radio check to enable/check speech playback. Click Transmit then Finish, or hold Space/V and release to finish. Click the radar/background first to remove focus from form controls. Wait for the microphone-active indication before speaking. Release early cancels pending microphone acquisition. Keyboard shortcut can be disabled. Audio is not retained/exported in simulator; Chrome standard may use online recognition.
- Diagnostics toggle shows the heard transcript and local timing. Typed clearances remain available without model download. Reset clears exercise/dialogue state and releases recognition engine.
- Speech synthesis is still the existing browser voice and simulated static; local neural voices and actual speech filtering are future work.

## Clarification
A unique exact active callsign at the beginning is required. Multiple recognised callsigns or missing callsign produce no pilot response. Known callsign with unsupported or incomplete instruction receives Say again. No rejected or partial instruction is applied. Explicit incomplete single-parameter patterns request heading, flight level, speed or waypoint; the aircraft retains only that recognised prefix for 60 seconds of wall time. A subsequent addressed, explicitly labelled parameter can complete the instruction, which is revalidated against current aircraft state. Complete new instructions supersede pending context. General or compound ambiguity requires a full retransmission. Context is per aircraft, never shared. Say again repeats the latest response without changing targets. Infeasible/out-of-envelope instructions produce Unable. Decimal-looking numbers and explicit decimal words are rejected; no fuzzy corrections are made. Chrome conflicting valid alternatives require review; lower-ranked hypotheses are never executed automatically. A plausible wrong top transcript can still pass a deterministic parser; pilot readbacks and user judgement remain essential.

Example:
ATC: Lufthansa 123 turn right heading
Pilot: Say again heading, Lufthansa one two three
ATC: Lufthansa 123 heading 270
Pilot: Turn right heading two seven zero, Lufthansa one two three

## Validation and limitations
25 dialogue checks passed including targeted follow-ups, cross-aircraft isolation, timeout, superseding context, repeat, malformed numbers, multi-callsign, compound ambiguity, envelope errors and aircraft out of sector. JS syntax and DOM binding checks passed. The same pinned worker and models from the v0.2.6 lab are reused. Browser UI, microphone, keyboard behavior and integrated model inference have not been independently tested on target hardware; actual deployment not verified. Phraseology is an experimental limited subset, not formal ICAO compliance verification. The simulation remains fictional and is not validated training or operational equipment.
