# ATM Sandbox
Experimental fictional en-route ATC simulator. Not a validated training device and not for operational use.

## Knowledge atlas

**[Open the simulator knowledge atlas](https://ppbatintegra.github.io/atm_simulator/docs/)** — maintained operating guide, radar and HMI reference, supported phraseology, sector and traffic data, speech troubleshooting, architecture, requirements and roadmap. For first-time users, start with the [ATM/ATC introduction](https://ppbatintegra.github.io/atm_simulator/docs/intro.html) and [guided exercise with local feedback form](https://ppbatintegra.github.io/atm_simulator/docs/first-exercise.html). It describes the current designated release; the sections below describe the original v0.2 baseline. See the atlas for current functionality.

## Latest release
**Frozen public baseline: v0.2.10.9 (GEN-4).** Bookmark https://ppbatintegra.github.io/atm_simulator/latest/ to open it. Development of electronic traffic management is separate; keep this redirect pinned until the owner explicitly approves promotion. This is a stable redirect; the version-specific simulator and lab URLs remain available. On each explicitly approved baseline promotion, update `latest/index.html` (both the redirect URL and fallback link, with the new cache-busting version query) after the release files are committed. Update the relevant atlas pages and topic index with each release. Do not advance it for documentation-only changes, development previews, lab changes, or incomplete commits. GitHub Pages publication and CDN caching may delay availability; this link does not automatically track arbitrary commits.

## Run
Enable GitHub Pages from main / (root) under Settings > Pages, then open the HTTPS URL. On iPhone use Safari, Share > Add to Home Screen. Tap Start and Transmit (tap again to finish), or enter a typed clearance. Internet and microphone permissions may be required for speech recognition. The PWA caches application files; offline recognition is not guaranteed.

## Phraseology scope
Reference baseline: ICAO Annex 10 Vol II chapter 5; ICAO Doc 4444 chapter 12; EASA SERA.14035, SERA.14040, SERA.8015 and Appendix 1 to AMC1 SERA.14001. Limited subset, not a compliance certification. Heading three digits, flight levels in digits except whole hundreds, aviation number pronunciation approximated by speech spelling. Full callsigns, no abbreviations. Use and or comma between compound instructions.
- Lufthansa one two three, turn right heading one two zero.
- KLM four five six, descend to flight level three hundred.
- Speedbird seven eight niner, reduce speed to two five zero knots.
- DLH123 proceed direct ECHO.
- Fly heading, maintain flight level, maintain present heading/speed, increase/reduce speed, report heading/flight level/speed, say again.
Unsupported or contradictory clearances are rejected atomically. No automatic conflict resolution.

## Audio
Clean, VHF and degraded settings. VHF adds filtered noise bursts and squelch-like static; native speech itself is NOT bandpass-filtered. Device-local voices differ; national-language voices are not reliable accented English, and pronunciation is approximate. Browser recognition and playback must be checked on target devices. No API keys.

## Model
Fictional 200 x 130 NM sector, three aircraft, simplified fixed turn/climb/speed rates, IAS/groundspeed approximation, no wind. Alerts for simultaneous horizontal distance <5 NM and vertical distance <1000 ft; not a predictive or operational safety system. Direct-to ends at the fix and continues on the last heading. Aircraft leave the exercise at the sector boundary.

## Architecture
index.html/styles.css: responsive interface; app.js: UI wiring; phraseology.js: parsing/readbacks; simulator.js: motion; speech.js: voice and radio; manifest.json/sw.js: PWA.
