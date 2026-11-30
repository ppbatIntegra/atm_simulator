# ATM Speech Lab v0.2.6
Open https://ppbatintegra.github.io/atm_simulator/lab/v026/ after Pages deploys. The working simulator v0.2.4 and previous lab v0.2.5 remain intact.

## Models
| Engine | WebGPU weights (approx.) | WASM weights (approx.) |
|---|---:|---:|
| Whisper Base English | 210 MB | 80 MB |
| Whisper Small ATC | 564 MB | 288 MB |
| Whisper Medium ATC | 1.64 GB | 0.83 GB |

Weights and runtime are downloaded from Hugging Face / jsDelivr; no inference API, admin rights, or extension. GPU and CPU versions may both download if initialization falls back. Browser cache and memory limits apply. GPU inference failures can be retried using CPU mode. Models are loaded one at a time; switching releases the previous worker. The ATC packages advertise Transformers.js compatibility, GPU fp16 and CPU q8. Runtime is pinned to 3.8.1. ATC model revisions are pinned; Base remains the original unpinned control. Model cards: https://huggingface.co/Japb62/whisper-atc-small-onnx and https://huggingface.co/Japb62/whisper-atc-medium-onnx . Review source model and dataset licensing before redistribution; only download on demand here.

## Paired testing
1. Select Small ATC, prepare, check Keep Whisper recordings, and record cases 1–12 once. The initial result counts as a live test with the saved clip ID.
2. Select Medium ATC, prepare, then Run all saved clips. Repeat with Base if desired. The exact same 16 kHz mono float samples are copied to each worker. No microphone is needed for replay. Use Play clip to check recorded quality.
3. Export CSV before closing/reloading. Match clipId across models; source distinguishes live and replay. Inference time is comparable for paired samples; live finish latency also includes audio decoding. First run may have warm-up overhead.
4. Chrome standard and Chrome ATC vocabulary remain live-only controls; separate utterances are not identical audio. Do not mix repeated tests into paired comparisons without noting duplicates.
5. Audio is opt-in and in memory only, maximum 60 clips; no upload, persistent storage, or recording export. Switching engines preserves clips. Clear clips removes audio but not benchmark rows; reload/close removes both. Standard Chrome recognition may use its online service.

The stricter v0.2.6 scorer rejects decimal-looking numeric transcripts rather than silently deleting the decimal point. It does not modify the working simulator parser. No aircraft state changes, no contextual prompt in this benchmark, and no claim that ATC models are already more accurate. Exact reference scoring, wrong-valid, callsign, and timing are collected. Actual browser inference and performance require hardware testing.
