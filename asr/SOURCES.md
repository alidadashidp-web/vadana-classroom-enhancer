# TinyASR

- Single-threaded SIMD runtime, GPL v3. The included WebAssembly matches
  [upstream commit b96f6cd](https://github.com/dkaraush/tinyasr/tree/b96f6cd1c8d98f86b74098f58cad70a89b64b7c6).
  The corresponding Rust source and build scripts are in
  `source/tinyasr-runtime-source.zip`. Build the included single-threaded SIMD
  variant with the first build command in `web/build.sh`.
- Telegram Messenger Persian weights, GPL v3. The exact upstream revision includes
  [model, float32 checkpoint, recipes and export tools](https://huggingface.co/TelegramMessenger/TinyASR/tree/66eb28e9aa05ea81270ea0d4d65a4e1676df85b7).
- [Silero VAD](https://github.com/snakers4/silero-vad), MIT, included as packaged by
  the TelegramMessenger/TinyASR model revision above.
- The extension passes mono 16 kHz PCM to the TinyASR worker. The worker uses
  only the local WASM, Persian weights and Silero VAD.
