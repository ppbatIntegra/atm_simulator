# ATM Sandbox v0.3.0-dev.1 — flight strips preview

Development preview, not the designated release. Public baseline v0.2.10.9 (GEN-4) remains pinned at /latest/. Open /v030-dev/ to try this isolated preview. No change to the baseline runtime files. This preview copies the GEN-4 traffic, sector, dialogue and radar modules and reuses the established shared speech assets.

## Working-position selection
Choose Basic or Flight strips in the header before starting or issuing the first instruction. Both choices are also available in Configure exercise. Labels and lists is visible but disabled until developed. Basic retains the original traffic sidebar. Flight strips replaces that sidebar with grouped inbound/contacted, assumed and outbound/transferred racks. Select automatic or manual strip recording independently of automatic/manual control assumption and release. Reset clears records and allows mode changes. The fixed tutorial remains the default.

## Strip content and recording
- Callsign, aircraft type, planned entry/exit fixes, initial cleared/entry level (EFL, illustrative), current actual flight level, and approximate time to entry in minutes and seconds for inbound flights. The EFL is seeded from the initial target, not a separately coordinated entry constraint. ETA assumes current groundspeed/direct distance to entry; it is not conflict prediction.
- Recorded CFL, assigned IAS, heading/route (ROUTE, 001–360 or DCT FIX), and free-text note. In automatic mode the fields reflect current simulator target/navigation state; in manual mode the initial values are prefilled and the controller edits the three recording fields independently of live clearances. Notes are editable in either mode.
- Edits never issue clearances or change the simulated aircraft. A normal radio or typed command remains necessary. The preview does not automatically flag recording discrepancies or score accuracy.
- Strip selection highlights the radar aircraft and vice versa. In manual control mode the strip offers guarded Assume/Release actions. Status and observed flight data remain live in both recording modes. Background traffic is excluded.
- Group movement is automatic and inbound strips ordered by approximate time to entry. The preview retains the existing radio controls; the strip rack is at the top of the right-hand sidebar. The radar-local PTT remains available.
- Statistics export includes position, recording mode and edit count. These settings are kept separate from the seed and exercise ID so the planned traffic is comparable. No recording/replay or electronic coordination yet.

## Verification and limitations
17 model checks and 19 mocked application/DOM checks passed, covering automatic updates, independent manual recording, rejected invalid entries, selection, grouping, reset, config and preset retention. Real Chrome rendering, usability, microphone, cross-platform tests and print verification are outstanding. Strip layout, fields, ordering and editing interactions are an initial proposal, subject to owner feedback. The third position and advanced electronic data functions remain planned.
