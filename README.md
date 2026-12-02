# MyWorld / Golden Line Station

0.5.0-preview

The original [Golden Line](https://github.com/StarKnightt/golden-line) by Prasenjit Nayak (MIT) is retained unchanged at the pinned upstream commit. The active build adds a first-person passenger mode on the original station platform and the furnished original coach. No added roads, car or replacement scenery in this mode. The former Drogi Pogranicza prototype is preserved in Git history and its inactive source files remain in the repository.

Start at the first original town station after START_Z. Walk on its platform using WASD, look with the mouse. The original locomotive and coaches approach, decelerate and stop with the furnished coach beside the platform. Press E near its rear vestibule to board while stopped. Walk along the aisle, V toggles a window seat. After a 25-second dwell, the train departs. If not boarded, the train travels 900 m away, disappears for 12 seconds and the next identical service approaches. Onboard passengers continue to successive original stations, with E to alight during a stop. Physical door animations and unrestricted town exploration are not implemented; E performs a short viewpoint transfer between the platform and coach. M toggles original synthesized audio; T changes time of day; Esc pauses.

Build: npm run build, then npm run serve or open dist/index.html in a WebGPU Chromium browser. GitHub Actions provides a ZIP. Basic CPU tests cover stopping, missed trains, boarding and consecutive stops. GPU runtime and exact platform/cabin alignment need playtesting.

Earlier car/road build: 0.4.2-preview commit d389eac51b9f574f1de5d6309ecef50b313840a5. See backups/README.md.
