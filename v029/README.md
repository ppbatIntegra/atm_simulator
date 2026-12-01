# ATM Sandbox v0.2.9 — radar HMI

Open https://ppbatintegra.github.io/atm_simulator/latest/ or https://ppbatintegra.github.io/atm_simulator/v029/. v0.2.8.6 remains at /v028/?v=0286. The scenario and sector/dialogue modules are copied unchanged from v0.2.8.6; shared phraseology, speech and local-ASR assets remain unchanged. No paid services or installations are required.

## Radar operation
- Wheel/trackpad: zoom around cursor (65–800% of fit-to-display); plus/minus zoom about centre. Drag empty background to pan. Reset view restores fit and centre.
- Click an aircraft symbol, label or traffic row to select; click empty radar to deselect. Drag the label to change its screen-relative offset. Reset labels restores automatic offsets. Symbols and label text remain constant screen size while zooming.
- Selected aircraft: dashed blue remaining planned route; solid gold current cleared heading or direct path when different. Heading projection is a straight line, not a predicted turn trajectory. Labels show callsign, type, actual FL, trend, cleared FL, IAS (I prefix, knots), planned exit fix and predicted exit sector. Planned exit fix remains the original route exit even when vectoring changes the predicted exit sector.
- Vector: off, 1, 2, 3, 5 or 10 minutes, calculated from current heading and groundspeed. History: off, 3, 5 or 8 recorded positions (12 simulated seconds apart).
- Measure: select two arbitrary points or aircraft (including mixed endpoints); distance and true bearing update with aircraft motion. Third click starts a new measurement. Clear or Escape exits measuring. This is a planar fictional NM grid, not a geodesic navigation tool.
- Independently toggle published routes, fixes, sector boundaries and sector frequencies. Selected-aircraft route overlay remains visible regardless of background route toggle.
- Expand radar: native fullscreen if supported, otherwise viewport overlay. Radio TX/RX status and keyboard PTT remain available. Exit expanded mode with its button or Escape. Typed clearance and other radio controls remain in the side panel in normal view.
- Desktop radar remains stationary, with an independently scrolling side panel. Speech settings are collapsible; diagnostics can be toggled. Portrait layout stacks panels for mobile.
- Vector duration, history count, layers, PTT shortcut, diagnostics visibility and speech-settings expansion are saved locally when available. Per-aircraft label offsets and selection are session/exercise state, not persistent across reload. Reset exercise clears labels, selection and measurement but retains display preferences and camera.
- Transferred aircraft are subdued grey (#89979e), including radar label/symbol/vector and traffic callsign. Pending transfer remains amber; actual alerts override normal colouring.

## v0.2.9.1 — PTT and IAS
- Radar focus is restored on measurement activation, clearing and radar clicks to avoid stale input/select focus blocking keyboard PTT. A compact radar-local PTT button shares the original radio control and works in expanded mode. Measurements are retained during transmissions. Normal radio-busy and model-readiness interlocks are unchanged.
- Radar labels and selected-aircraft information show IAS instead of GS; speed vectors still use GS. Traffic list continues to show both.
- 21 mocked-DOM/logic checks passed for measurement and keyboard/mouse PTT, focus, IAS and GS vectors; live browser verification pending.

## v0.2.9.2 — social radio and manual control actions
- Initial reports randomly include no greeting, Hello, or a time-appropriate greeting based on the browser's local clock. Successful transfers acknowledge a recognised optional sign-off (e.g. goodbye, bye, good afternoon, have a nice day, thanks). No change to operational clearance parameters.
- Choose Automatic (default) or Manual assume/release before starting or issuing the first instruction. Reset unlocks the selection. The three initially assumed aircraft remain assumed in both modes.
- In manual mode, radio contact, verbal identification and electronic assumption are separate. Right-click a contacted aircraft label/symbol and select Assume, before or after verbal identification. Both are needed for normal clearances. Compound identification/clearance requires electronic assumption first.
- Frequency handover remains voice/typed and requires the existing eligibility checks. After successful pilot readback, right-click and Release / transfer; the REL? label stays amber until released. Released aircraft are grey, and control ownership passes at the matching sector boundary (or immediately if already there). This is a simplified electronic workflow, not full inter-sector coordination. Alerts override colour.
- 70 logic/regression and 17 mocked-DOM interaction checks passed. Actual Chrome pointer and audio behaviour still require live testing.

## Regression
37 programmatic checks (camera geometry, range/bearing, preferences, colour, syntax, HTML bindings, transfer, initial contact, radar contact and clarification) and 17 mocked-DOM interaction/startup checks passed. Actual Chrome pointer behaviour, viewport layout, audio and GitHub Pages deployment not independently verified. Existing twelve-flight fixed scenario remains unchanged. Dynamic traffic generation and electronic clearance/coordination remain deferred.
