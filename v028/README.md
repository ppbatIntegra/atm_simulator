# ATM Sandbox v0.2.8 — sector operations

Open https://ppbatintegra.github.io/atm_simulator/v028/ after GitHub Pages publishes the files. The tested v0.2.7 and the speech labs are unchanged. The local Whisper worker and microphone pipeline are reused without modification.

## Exercise SIM-02
Fictional 200 × 130 NM surveillance area; central sector FL245–460. Lateral polygons, names, frequencies, fixes, routes and the 12-aircraft deterministic schedule are in scenario.json. Initial traffic: three already identified aircraft and one announced arrival. Eight more flights appear at scheduled simulated times. This is a finite exercise, not random traffic generation.

| Sector | Frequency |
|---|---|
| Central Control | 132.450 |
| North Control | 128.350 |
| East Control | 134.650 |
| South Control | 127.800 |
| West Control | 125.250 |

All positions, frequencies and coordination procedures are fictional exercise data, not real-world operating instructions.

## Controller workflow
1. The selected speech model prepares automatically on page load, engine/backend changes and exercise reset. Cached weights are reused where available. Wait until ready, then Radio check; Start. Release / cancel stops preparation and allows typed instructions; Retry / prepare engine restarts preparation. Chrome local language packs are requested automatically when selected, subject to browser permissions. Mouse or keyboard PTT is unchanged.
2. Speedbird 789 begins about 15 NM from the West boundary, so an immediate transfer is possible: "Speedbird seven eight niner, contact West Control one two five decimal two five zero." The frequency readback must finish successfully; then the aircraft stops responding on Central frequency. It stays visible. Its control ownership changes on crossing the correct sector boundary.
3. At approximately 25–30 seconds of simulated time, Air France 218 approaches from the West. Initial contacts queue when about 12 NM from the entry fix or inside the sector, and are played only when the frequency/recognizer is idle. "Air France two one eight, identified." No pilot readback for identification alone. A combined "identified, maintain flight level three four zero" is supported. Identification and assumption are separate fields; this exercise assumes prior coordination and assigns control on identification. Until identified, normal clearances are not accepted.
4. Issue normal headings, levels, speeds or directs; "resume own navigation" rejoins the remaining planned route. A direct to an outstanding planned fix resumes the route after that fix; a direct to another fix continues present track afterward until a new instruction.
5. The outbound list shows aircraft within 18 NM of their predicted exit. Transfer using the named next sector and matching frequency. The 18 NM threshold is an exercise rule, not a regulatory minimum. Prediction follows the current cleared heading or remaining route, without modelling future turn arcs. The radio switches only after successful readback; control remains with Central until the correct boundary is crossed. A failed audio readback cancels the transfer, so repeat it. No off-frequency aircraft accepts Central clearances. Missed handovers retain responsibility and produce an alert.
6. Speak the full channel using standard radiotelephony digit conventions. The parser also accepts equivalent transcript formats, including 125.25 for 125.250, POINT, decimal comma and six grouped digits. The frequency must exactly match a unique adjacent sector, and any supplied sector name must match. A frequency-only CONTACT instruction is accepted for a unique exact channel. Incorrect channels are never rounded or guessed. E.g. 127.800 or "one two seven decimal eight". This follows the channel digit convention in SERA.14035(a)(6): https://regulatorylibrary.caa.co.uk/923-2012/Content/Regs/03380_SERA14035_Transmission_of_numbers_in_radiotelephony.htm . Other instructions still reject ambiguous decimal notation. No fuzzy callsign/frequency guessing.
7. White = announced/uncontacted; blue = on frequency awaiting identification; green = identified/assumed; amber = transferring/transferred; orange = alert. Traffic list shows actual geographic sector, control owner and frequency independently. A higher time rate speeds aircraft but not speech; for handover testing prefer 1×. Pause stops simulated movement and new queued calls, not an already playing readback.

## v0.2.8.2 frequency recognition patch
22 regression checks passed for equivalent transcripts, wrong channels, mismatched sectors, transfer eligibility, normal numerical validation and clarification. Actual spoken-frequency recognition on the target browser is not independently verified.

## v0.2.8.3
CONTACT accepts sector names or designators followed by ON, ON FREQUENCY, ON THE FREQUENCY, or ON CHANNEL. The exact reported failing transmission (Speedbird 789 contact West on one two five decimal two five zero) now passes. Sixteen checks passed; live browser verification pending.

## v0.2.8.4 — controller-initiated initial contact
- RADAR CONTACT is equivalent to IDENTIFIED in this exercise, alone or with a valid clearance. It is not a pilot readback trigger on its own.
- Call a visible announced or queued inbound flight by callsign alone, callsign + Central Control, or callsign + report flight level. It responds with the initial level report and switches to the central frequency in this simplified pre-coordinated exercise. Identification and assumption remain separate from this contact. Any pending automatic report is suppressed. Not-yet-spawned, exited and transferred traffic cannot be called in. No automatic assumption or acceptance of unaddressed clearances.
- 33 checks passed including manual and queued initial contact, duplicate suppression, radar contact with/without clearance, frequency transfer regression and off-frequency isolation. Live browser verification pending.

## v0.2.8.5 — PTT keyboard handling
The configured hold-to-talk key is reserved before checking key repeats or radio availability, including when a button is focused. Space no longer scrolls the page while held or while the radio is busy. Text entry and select controls retain normal keyboard operation; V and Off options are unchanged. Fourteen simulated keyboard checks passed; live browser verification pending.

## v0.2.8.6 — Finnair recognition aliases
Accept observed ASR spellings Finair, Finn Air, Finn-air and Fin Air as Finnair, while requiring an exact active flight number and a unique addressed aircraft. Canonical Finnair readback is retained. 23 programmatic checks passed; live browser verification pending.

## Scope and limitations
- Simplified pre-coordinated lateral transfers only; no OLDI, electronic coordination, adjacent-sector controller positions, vertical handovers, or re-contact after a completed transfer. Vertical limits are displayed and deviations flagged, not full vertical sector modelling.
- Initial contact/identification and transfer conventions are exercise assumptions. No actual surveillance identification verification, real-world separation certification, aircraft performance database or validated ATCO training.
- Fixed schedule, simplified performance and straight-line/waypoint guidance. Future zoom/pan, label dragging, random traffic and richer electronic coordination are not included.
- Existing general/targeted clarification retained (60-second dialogue context); compound identification/clearance atomic, unsupported handovers require repetition. No partial clearance changes on rejected instructions.
- Browser speech synthesis is unchanged. Free and no admin rights; Chrome standard may use network recognition; Whisper local processing. Browser policies can restrict microphone, downloads, GPU.
- 45 programmatic checks passed including geometry, scheduled traffic, initial contact, identification and compound clearance, new callsigns, clarification, frequency rejection, short channel notation, transfer rollback, separate radio/control transfer, missed calls, reset, DOM bindings and preservation of v0.2.7. Syntax checked. Live UI, radio timing, microphone operation and deployment are not independently verified.
