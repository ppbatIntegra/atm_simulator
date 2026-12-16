# Changelog
## 16 December 2026 — roadmap additions (documentation only)
- Record more realistic pilot voices as an unassigned parallel workstream, refining DR-07 while retaining the existing deployment constraints.
- Add experimental calculation of the TRE indicator developed under TBPM as an unassigned assessment workstream. Recover original methodology before implementation; possible linkage to v0.4.0 or an earlier isolated test.
- No simulator code, version or baseline pointer changes.
## v0.3.0-dev.12 (adjustable pilot speech; not promoted)
- Add persistent pilot speech-rate setting under Radio tools / settings: 80–150%, 5-point increments, default 115% relative to original baseline. Applies to subsequent transmissions; recognition and simulation time unchanged. Export final setting in statistics.
- 48 mocked synthesis/UI checks passed; live verification pending. Frozen v0.2.10.9 /latest/ unchanged.
## v0.3.0-dev.11 (pilot speech rate; not promoted)
- Increase all pilot synthesis rates by 15%, retaining voice profiles, pitch and radio/recognition behavior. Use a development-only speech module.
- 20 mocked synthesis checks passed; live intelligibility unverified. Frozen v0.2.10.9 /latest/ unchanged.
## v0.3.0-dev.10 (CFL/IAS wheel selectors; not promoted)
- Add compact scroll/arrow controls to recorded CFL and assigned IAS fields in strips and the radar-label/list editor. 10-FL and 10-kt increments, precise typing retained, existing range limits, immediate recorded-data commits only. Focus required for mouse/trackpad scrolling; automatic mode read-only.
- 32 programmatic/mock interaction checks passed. Actual browser rendering and mouse/trackpad usability pending. Frozen v0.2.10.9 /latest/ unchanged.
## v0.3.0-dev.9 (labels and lists working position; not promoted)
- Add third selectable working position with compact inbound/assumed/outbound lists, interactive radar label fields and a shared flight-data editor. Manual recording changes displayed CFL/IAS/navigation only; automatic recording follows actual clearance targets. Notes editable in both, control workflow independent. Shared store/lifecycle, synchronized selection and expanded radar+lists.
- 29 mocked app/radar interaction checks passed; actual Chrome rendering/focus and usability unverified. Frozen v0.2.10.9 /latest/ unchanged.
## v0.3.0-dev.8 (Vueling recognition; not promoted)
- Extend Vueling candidate transcript aliases from four to 44; preserve exact flight-number matching, unique addressing and frequency eligibility. No speech model or generator change.
- 94 parser/regression checks passed; live microphone effectiveness unverified. Frozen v0.2.10.9 /latest/ unchanged.
## v0.3.0-dev.7 (expand radar with strips; not promoted)
- Expand the full working position in flight-strip mode, preserving all racks and radio sidebar; keep Basic radar-only expansion. Native fullscreen and fallback supported; existing exercise state retained.
- 19 mocked fullscreen/integration checks passed. Live browser verification pending. Frozen v0.2.10.9 /latest/ unchanged.
## v0.3.0-dev.6 (outbound strip lifecycle; not promoted)
- Remove completed released outbound strips at physical exit to coordinated sector, or immediately upon late release outside Central. Keep incomplete handover strips, radar tracks and recorded display data until appropriate exit. Basic unchanged.
- 30 model/mock UI checks passed. Live browser verification pending. Frozen v0.2.10.9 /latest/ unchanged.
## v0.3.0-dev.5 (manual flight data drives radar levels and assigned speeds; not promoted)
- Use recorded CFL and assigned IAS in manual strip mode; preserve actual observed level, IAS, vectors and separation checks. Add explicit I (actual IAS) and S (assigned IAS) to both strip modes; Basic presentation unchanged. Level arrow compares observed level with displayed CFL. Invalid drafts never alter the display or aircraft.
- 26 model and mocked SVG checks passed. Live browser verification pending. Frozen v0.2.10.9 /latest/ unchanged.
## v0.3.0-dev.4 (manual flight data drives radar routes; not promoted)
- Manual strip recording now controls the displayed route, navigation description and route-derived exit information; actual clearances and movement remain independent. Valid commits redraw immediately; route progress uses observed waypoint passage rather than the hidden pilot route cursor. Basic/automatic modes retain live navigation.
- 21 model and mocked SVG checks passed. Live browser verification pending. Frozen v0.2.10.9 /latest/ unchanged.
## v0.3.0-dev.3 (flexible strip navigation recording; not promoted)
- Accept bare known waypoint and direct/DCT variants; normalize headings and route/resume entries. Invalid edits remain visible with guidance and can be cancelled with Escape; no aircraft state changes from recording.
- 37 programmatic/mock interaction checks passed, including automatic direct recording through the actual dialogue/model. Live Chrome verification pending. Frozen v0.2.10.9 /latest/ unchanged.
## v0.3.0-dev.2 (compact flight strips; not promoted)
- Compact three-row strips; keep inbound, assumed and outbound racks simultaneously visible with independent scrolling, weighted sizing and empty states. Hide unavailable electronic action buttons.
- Keep radio PTT, frequency, status and typed command accessible; settings, instructions, diagnostics and communications log expand on demand. Compact secondary screen controls on shorter landscape displays.
- 16 mocked layout/state checks passed; actual Chrome rendering and small-screen usability pending. Frozen v0.2.10.9 /latest/ unchanged.
## v0.3.0-dev.1 (separate development preview; not promoted)
- Basic and optional flight-strip positions; automatic/manual recording independently selectable from assumption/release. Labels-and-lists reserved for later.
- Grouped strips with live identity/entry/exit/status/actual level/approximate ETA, independent recorded CFL/IAS/navigation and notes, selection and guarded electronic actions. No strip entry issues a clearance. Statistics include mode and edit count.
- 17 model and 19 mocked application checks passed. Actual Chrome layout and interaction unverified. Frozen v0.2.10.9 remains at /latest/.
## Baseline freeze (documentation only)
- Freeze v0.2.10.9 / GEN-4 and retain latest/index.html unchanged pending explicit promotion approval.
- Reconcile current generator, protected opening and pilot-request descriptions; record agreed optional Basic, Flight strips (automatic/manual recording) and Labels-and-lists positions. Flight strips first. No simulator code change.
## v0.2.10.9 (complete callsign reference and recognition flexibility)
- Printable cheat sheet and radio guide contain all 34 configured airline/ICAO/telephony pairs. Add explicit variants for all operators and exact aviation-spelled ICAO code fallback; Chrome ATC vocabulary includes eligible code hints.
- 427 parser/regression checks passed. GEN-4 unchanged; no fuzzy flight number repair, no ASR model change. Live recognition and print layout unverified.
## v0.2.10.8 (clearer speed vectors)
- Increase speed vector stroke from 1.3 to 2.4 pixels with rounded ends; keep label connectors at 0.8 pixels. Eight mocked SVG checks passed; live visual verification pending.
## v0.2.10.7 (varied flight numbers)
- GEN-4 seeded per-airline shuffled 100–999 number pool; disjoint Central/background subsets, no duplicate identifiers. Original tutorial unchanged.
- 48 checks passed including full identifier exhaustion (30,600) and 20 protected openings; live testing pending.
## v0.2.10.6 (radio occupancy and request repetition)
- Reserve frequency while keyboard or mouse PTT is active, even if ASR ends early; process deferred results on release. Pilot queue waits for recognition and readback.
- Repeat unacknowledged pilot requests at 60 simulated second intervals when eligible and radio free. Acknowledgement cancels queued repeats; count repetitions separately.
- Add Aegean (AEE) callsign transcript aliases; preserve exact flight-number matching. 27 alias/regression checks passed.
- 15 request-state and 16 mocked radio/PTT checks passed. Live browser verification pending. GEN-3 unchanged.
## v0.2.10.5 (protected exercise opening)
- GEN-3 validates initially assumed trajectories for 120 simulated seconds, adjusts initial placement/levels before start, and extends inbound admission to the remaining opening period. No controller-facing prediction or in-flight automatic clearance changes.
- Reproduced GEN2-248DBDCA (seed c724f7ee35eb39e1), UAE100/DAL104 at second 31. 633 checks passed including 75 high-density opening tests; no initial aircraft omitted in those runs. Statistics expose adjustments and omissions. Live testing pending.
## v0.2.10.4 (measurement-mode label dragging)
- Move labels while measuring; retain current endpoints and selection. Clicks still pick endpoints. 16 mocked-DOM checks passed; live Chrome verification pending.
## v0.2.10.3 (callsign aliases)
- Accept explicit Beeline and Etihad transcription variants followed by exact three-digit identifiers; retain unique addressing and frequency eligibility checks. No fuzzy number repair or ASR model change.
- 38 parser/regression checks passed. Live microphone testing pending; actual failed transcript variants not yet supplied.
## v0.2.10.2 (wider traffic picture)
- GEN-2: dynamic inbounds appear near display edge, with warm-start pipeline, entry/exit labels and a 12 NM contact gate. Evolving profiles begin 15 NM upstream.
- Optional 0–40 adjacent-sector flights/hour, default off. Separate seeded stream, eight exterior transit lanes, subdued EXT labels, no Central radio/control or workload counts; separate statistics.
- Extend internal admission protection across longer approaches and external transits; preserve fixed tutorial and no controller-facing prediction.
- 35 logic/regression, 14 mocked-DOM checks and five high-demand runs passed; no sampled external losses in those runs. Live browser verification pending.
## v0.2.10.1 (upstream admission protection)
- Check generated inbound trajectories against existing traffic before spawning, including boundary crossing and first 20 simulated seconds in Central. Delay unsafe arrivals; no changes to live clearances or controller-facing predictive aids.
- Record admission delays in statistics. Preserve fixed tutorial and seeded underlying schedule.
- Recreated CHARLIE head-on descending inbound regression and five seeded high-demand runs passed (10 checks). Subsequent controller changes can still produce conflicts; live verification pending.
## v0.2.10 (dynamic traffic and pilot initiative)
- Preserve v0.2.9.2 in /v029/; new /v0210/ opens the unchanged fixed tutorial by default.
- Optional configuration dialog, presets, seeded streaming arrivals, initial occupancy, 34 configured operators, 18 routes, evolving profiles, duration, repeatable reset and exercise ID.
- Queued autonomous level and direct requests; stand by, unable and matching expect responses without clearance change. Existing manual/automatic handover and HMI retained.
- Descriptive statistics and local text export. No predictive conflict detection or full inter-sector coordination.
- 471 generator/model/dialogue and 19 mocked-DOM checks passed. Live browser testing outstanding. Atlas and printable web cheat sheet updated.
## v0.2.9.2 (radio courtesies and optional manual control)
- Add variable time-appropriate initial greetings and context-sensitive replies to optional transfer sign-offs.
- Add pre-exercise Automatic / Manual assume-release setting. Manual mode separates spoken identification from electronic assumption, and radio handover from electronic release, via aircraft right-click menu. Both identification and assumption required before normal clearances; existing transfer eligibility retained. Pending release amber, released grey.
- 70 logic/regression and 17 mocked-DOM checks passed; live Chrome verification pending. Update knowledge atlas and permanent latest pointer.
## v0.2.9.1 (HMI refinements)
- Restore radar focus on measurement interactions; add shared radar-local PTT control usable while measuring or expanded. Keep measurements active during radio transmissions.
- Restore IAS in labels and selected-aircraft details; retain GS for vector calculations.
- 21 mocked-DOM and logic checks passed; live browser testing pending.
## v0.2.9 (enhanced radar HMI)
- Isolated /v029/ preserves v0.2.8.6 scenario, sector logic and voice dialogue.
- Cursor-centred zoom/pan, constant-size symbols and draggable labels, selection, planned/cleared route overlays, configurable vectors/history, live range and bearing, independent layers, expanded radar, fixed desktop radar and scrollable side panels.
- Subdued grey transferred aircraft; amber pending transfers; actual alerts retain priority.
- Persist display preferences locally, collapse speech settings and retain keyboard PTT. Dynamic traffic remains next (v0.2.10).
- 37 programmatic and 17 mocked-DOM checks passed; actual Chrome and Pages deployment pending.
## v0.2.8.6 (Finnair callsign recognition)
- Accept explicit Finair, Finn Air, Finn-air and Fin Air aliases for Finnair. Exact flight-number and unique-aircraft validation retained, with canonical pilot readback.
- 23 programmatic checks passed; live browser verification pending.
## v0.2.8.5 (PTT keyboard fix)
- Suppress Space scrolling and button activation while the configured PTT key is held, repeated or blocked by a busy radio. Preserve typing and select controls and release PTT on keyup or focus loss.
- 14 simulated keyboard checks passed; live browser verification pending.
## v0.2.8.4 (controller-initiated contact)
- Accept RADAR CONTACT as an alternative to IDENTIFIED, including compound clearances.
- Allow callsign-only or callsign + Central Control / report flight level for visible inbound traffic before automatic reporting. Keep identification and control assumption separate; suppress duplicate queued reports and prevent off-frequency re-contact.
- 33 programmatic checks passed; live browser testing pending.
## v0.2.8.3 (contact syntax)
- Accept ON and explicit frequency/channel connectors after the receiving sector name; accept optional frequency units and common sign-offs. Preserve exact channel and sector matching.
- Reproduced the reported failure and verified its correction with 16 checks. Display patch version in the simulator header.
## v0.2.8.2 (frequency transcript compatibility)
- Accept exact equivalent frequency formats, including shortened trailing zeros, POINT, decimal comma and six grouped digits, restricted to CONTACT instructions.
- Accept sector designator or unique exact channel without sector name; reject mismatches and invalid or ineligible transfers. Retain strict non-frequency number validation.
- Improve rejected-channel diagnostics; 22 regression checks passed. Live spoken-frequency recognition unverified.
## v0.2.8.1 (automatic speech preparation)
- Automatically prepare the default Medium ATC model on launch and the selected engine on changes or exercise reset; reuse browser-cached model weights where available.
- Retain cancellation and manual retry. Prevent starting a new exercise while recognition preparation is in progress. No automatic microphone activation.
## v0.2.8 (sector operations)
- Add isolated /v028/ with editable JSON scenario, central sector, four lateral neighbours, six routes and 12 scheduled flights.
- Separate position, radio frequency, identification and ownership; autonomous initial contact queue; IDENTIFIED alone or with clearance; voice/typed frequency transfers with readback-gated switch and boundary-gated control transfer.
- Traffic state colours, sector labels, counts, inbound/outbound lists, missed-transfer alerts and route resumption.
- Reuse tested v0.2.7 recognition and clarification baseline; no paid services or admin rights required.
- 45 programmatic checks passed; live browser integration and Pages deployment unverified.
## v0.2.7 (integrated simulator)
- Add /v027/ desktop simulator, preserving root v0.2.4 and both speech labs.
- Medium ATC default, Small ATC alternative, native Chrome recognition modes, explicit preparation, microphone lifecycle and diagnostics.
- Mouse toggle and configurable keyboard hold-to-talk; local GPU with CPU initialization fallback.
- Independent callsign checks, general/targeted Say again, aircraft-specific pending parameter with 60-second timeout, repeat and Unable responses; no partial application.
- 25 dialogue checks, syntax and DOM bindings passed. Integrated browser and deployment still unverified.
## v0.2.6 (ATC model benchmark)
- Add isolated /lab/v026/ with pinned ATC Small and Medium ONNX models, Base and Chrome controls.
- Opt-in tab-memory recordings, playback, individual and batch same-audio replay, clip IDs in CSV.
- Reject ambiguous decimal-looking transcripts in new benchmark only; 16 scoring checks passed.
- Preserve v0.2.4 simulator and v0.2.5 benchmark. Actual model loading and inference not yet verified.
## v0.2.5 (experimental speech lab)
- Preserve the v0.2.4 simulator; add separate /lab/ page for browser-only Whisper and Chrome ASR comparison.
- Optional model download, WebGPU with WASM fallback, local microphone recording and CSV benchmark export.
- Add agreed desktop-first, zero recurring cost, no-admin requirements.
- Twelve reference parser cases and two negative classifications checked; model inference and target-browser UI still unverified.
## v0.2.4
- Probe supported local recognition quality tiers and default language pack; report availability diagnostics and apply selected quality.
- Return to standard mode when no usable pack is available. Actual Chrome pack availability remains device-dependent.
## v0.2.2
- Request up to five speech alternatives; show live transcript and recognition errors.
- Desktop capture stays active until Finish; UK/US recognition selector.
- Normalise equivalent callsign and number formats and omitted compound separators; reject unknown callsigns and conflicting clearances.
- If primary transcript fails, offer a uniquely valid alternative for explicit review rather than executing it. Reject incomplete or failed sessions.
- 17 parser cases and three mocked recognition cases passed. Actual microphone accuracy and deployment remain unverified.
## v0.2.1
- Add tap-initiated radio check and readback replay to unlock Safari speech synthesis.
- Switch audio session where supported; retain utterance and report playback errors/timeouts.
- Prefer English speech voices to avoid reading English using non-English pronunciation rules; pilot pitch/rate profiles remain.
- Refresh cached scripts. iPhone playback not yet verified.
## v0.2
- Modular en-route aircraft engine and limited ICAO-style clearance parser.
- Responsive radar, traffic labels, communication log and tap-to-transmit.
- Voice profiles, random radio static and typed fallback.
- PWA manifest and offline application cache.
- Remaining: real speech filtering, verified accented aviation English, device integration tests and deployment.
