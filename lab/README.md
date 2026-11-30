# ATM Speech Lab v0.2.5 (experimental)

Open /lab/ on the GitHub Pages site. The v0.2.4 simulator remains unchanged. This lab does not apply clearances, generate pilot readbacks or change aircraft state.

## Engines
- Chrome standard and Chrome ATC vocabulary: use the existing v0.2.4 Radio module. Actual online/local availability depends on Chrome and device.
- Local Whisper: onnx-community/whisper-base.en via Transformers.js 3.8.1, loaded from jsDelivr. Model weights downloaded from Hugging Face and cached by Transformers.js. No server inference, paid API, or administrator access. The English base model is a general model, not fine-tuned on ATC. No contextual prompt is supplied in this first baseline experiment.
- Automatic selection attempts WebGPU (fp32 encoder and q4 decoder), then WASM q8 if model initialisation fails. CPU can be forced manually. Runtime inference failure requires retry or manual CPU selection. Weight files approximately 77 MB on CPU, 207 MB on GPU, plus dependencies and caches; both may download if fallback is needed. Browser storage eviction is possible. Initial Internet access is required.
- Upstream Whisper: https://github.com/openai/whisper (MIT). ONNX conversion: https://huggingface.co/onnx-community/whisper-base.en (see upstream model card). Transformers.js: https://github.com/huggingface/transformers.js (Apache-2.0). External runtime version pinned, model revision not pinned in this experiment; review model packaging/licensing before redistribution.

## Benchmark protocol
1. Prepare one engine. Wait for Ready. Select case 1.
2. Transmit, wait for the mic/listening indication, speak the reference naturally, then Finish.
3. Repeat cases 1–12, then repeat with the other engine(s). Use same mic, room and speaking cadence; separate utterances are not identical audio. Repeat the set if possible.
4. Export CSV before closing/reloading; results stay in page memory. Audio recorded for Whisper is decoded to 16 kHz mono in browser and not uploaded or persisted by this application. Chrome standard may use online recognition. No audio files are exported.
5. Score top transcript only, using the existing parser and reset fictional aircraft state for each test. Correct = matching aircraft and all operation parameters. Wrong valid clearance = parsed but mismatches reference. Rejected = parse failed. Callsign score is parser-derived. Finish-to-result latency includes decoding/inference/recognizer completion; inference time only available for Whisper. Automatic Chrome completion latency is not comparable to manual stop. No word-error-rate or GPU/memory telemetry yet.

## Verification
12 reference clearances validated against the existing parser; incorrect heading and unknown callsign rejection classifications checked. UI and worker integration not tested in a real browser, model loading and inference not yet confirmed on target hardware. This is a feasibility prototype, not a released ASR replacement.
