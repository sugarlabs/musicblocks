# Changelog

All notable changes to Music Blocks are documented in this file. This
file is maintained by release-please based on Conventional Commits.

Do not edit the version sections below by hand — they are generated from
commit messages on `master`. To get an entry here, write a Conventional
Commit (`feat:`, `fix:`, `perf:`, `docs:`, `revert:`); see
[CONTRIBUTING.md](CONTRIBUTING.md#releases-and-the-changelog).

## 3.9.0 (2027-01-02)

## What's Changed
* Handle denied microphone permission in Sampler widget by @zealot-zew in https://github.com/sugarlabs/musicblocks/pull/6856
* feat: announce program run/stop state via aria-live region (#6608) by @abhnish in https://github.com/sugarlabs/musicblocks/pull/7675
* fix: guard against null popup window in PhraseMaker export by @rish106-hub in https://github.com/sugarlabs/musicblocks/pull/7721
* fix: handle null turtle in EnsembleBlocks._blockFindTurtle by @Jetshree in https://github.com/sugarlabs/musicblocks/pull/7736
* docs: add missing help strings to setxyturtle and turtlenote blocks by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/7801
* fix(graphics-blocks): bound-check Arc block's angle argument by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8230
* fix(intervals-actions): bound scalar interval value to prevent unbounded loop by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8248
* fix: modernize plugin management UI and resolve scoping issues by @DivyanshuVortex in https://github.com/sugarlabs/musicblocks/pull/8291
* fix: validate SkipNotesBlock.flow() inputs and prevent skipFactor cor… by @uday-2304 in https://github.com/sugarlabs/musicblocks/pull/8295
* fix: prevent unsettled promises on plugin script loading errors by @Jetshree in https://github.com/sugarlabs/musicblocks/pull/8337
* feat(musickeyboard): add Shift + Arrow key shortcuts for live octave navigation by @yush-1018 in https://github.com/sugarlabs/musicblocks/pull/8375
* fix(rhythm): bound note counts by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/8441
* fix(pitchstaircase): validate supported frequency bounds in _dissectStair by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/8564
* fix(a11y): add missing accessible names for axe-flagged elements (#6608) by @abhnish in https://github.com/sugarlabs/musicblocks/pull/8662
* fix(musicutils): parse multi-digit and negative octaves by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/8699
* fix: clean up circular canvas pointer event listeners in rhythm ruler by @kartikktripathi in https://github.com/sugarlabs/musicblocks/pull/8724
* fix(intervals): correct unison and octave interval calculation (#8709) by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/8710
* feat: improve theme switcher options UI by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/8672
* fix(abc-parser): handle inline accidentals, key root accidentals, and mode mapping by @Eshiv-Pandey in https://github.com/sugarlabs/musicblocks/pull/8734
* fix(aidebugger): preserve zero values in chat exports by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/8738
* feat: add undo and redo shortcuts for deleting blocks by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/7714
* fix: improve graphics window boundary contrast by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/8741
* fix(mxml): normalize part and voice Ids during generation by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/8426
* fix(synthutils): restore linting for the second half of the file by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/8619
* fix(blockfactory): include the porch in the basicClamp cache key by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/8618
* fix(mathutils): guard doPlus against null/undefined operands by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8743
* fix(musicutils): dedupe addTemperamentToList against TEMPERAMENTS by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8731
* fix(abc): write every staged notation marker as valid ABC by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/8747
* feat(arpeggio): add keyboard shortcuts for playback toggle and octave navigation (#8644) by @yush-1018 in https://github.com/sugarlabs/musicblocks/pull/8646
* fix(midi): import notes and tempo at the file's own speed by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/8748
* fix(themebox): guard localStorage.getItem in setPreference() by @Eshiv-Pandey in https://github.com/sugarlabs/musicblocks/pull/8736
* fix(reflection): guard AI widget async lifecycle against stale responses by @Eshiv-Pandey in https://github.com/sugarlabs/musicblocks/pull/8593
* fix(blocks): let boolean docks bridge to anyin/anyout like every other type by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8464
* fix(logo): keep receivedArg across WaitFor/Until/While requeues by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8697
* fix(meter): clamp setbpm2 against computed tempo instead of raw bpm arg by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8750
* feat: announce widget open/close to screen readers via aria-live region (#6608) by @abhnish in https://github.com/sugarlabs/musicblocks/pull/7813
* chore: Temperement visualizer by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/8286
* feat(trash): add interactive lid open and delete glow affordance by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8745
* fix: add missing hidden block to note by @walterbender in https://github.com/sugarlabs/musicblocks/pull/8759
* fix(blocks): guard the empty box slot in add and add-1-to by @iamtanishqjain in https://github.com/sugarlabs/musicblocks/pull/8766
* fix: prevent TypeError on detached blocks in NumberBlocks helpers by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/8675
* fix: handle hertz pitches in MusicXML export by @Abhishek-Sonje in https://github.com/sugarlabs/musicblocks/pull/8739
* fix(mxml): export every staged notation marker as valid MusicXML by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/8682
* fix(lilypond): group guitar tablature by each turtle's own clef by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8756
* fix: normalize screenshot casing to lowercase by @DivyanshuVortex in https://github.com/sugarlabs/musicblocks/pull/8757
* fix(midi): import dotted notes and triplets at their own length by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/8758
* fix: keep canvas buttons visible after fullscreen resize by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/8762
* fix(jseditor): preserve hljs syntax coloring when marking errors by @Sahilbasu5101 in https://github.com/sugarlabs/musicblocks/pull/8740
* refactor: extract camera logic to camera-utils.js by @KeerthiKumarR in https://github.com/sugarlabs/musicblocks/pull/8761
* fix: convert remaining execution engine timers to ManagedTimer by @xtroon in https://github.com/sugarlabs/musicblocks/pull/8663
* fix(export): write a pitchless staged note as a rest by @iamtanishqjain in https://github.com/sugarlabs/musicblocks/pull/8768
* fix(widgets): improve widget reinitialization by @severe77 in https://github.com/sugarlabs/musicblocks/pull/8726
* fix(turtle): remove a replaced gif's own _media record, not just its animator entry by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8771
* fix(pitch): clamp calcOctave's next branch to octave 9 by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8774
* fix: allow camera blocks to be moved to trash by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/8775
* fix: scope tuplet state per turtle to prevent race condition (Fixes #8657) by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/8664
* feat: add Tap Tempo button and rolling average calculation in tempo widget by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/8713
* fix(abc): write exported pitches against the key signature by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/8778
* chore: add turtle blocks docs by @walterbender in https://github.com/sugarlabs/musicblocks/pull/8769
* ci: skip the PR dashboard job on forks by @vyagh in https://github.com/sugarlabs/musicblocks/pull/8785
* fix(synth): delegate sampler tuner target frequency calculation to musicutils (#7044) by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/8634
* test(widgets): expand test suite for aidebugger to 100% line coverage by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8692
* test: add unit tests for circular canvas pointer cleanup in rhythm ruler by @kartikktripathi in https://github.com/sugarlabs/musicblocks/pull/8753
* fix(legobricks): make the column-spacing + button step by 5px by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8779
* fix(sensors): modernize enter key detection and add null guards (#7021) by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/8486
* feat(storage): integrate SessionStorageManager for indexeddb backups and recovery by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/7678
* fix(mxml): emit divisions per quarter note in measure attributes by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/8680
* fix(munsell): let searchColors consider rgba-formatted candidates by @rajanpanth in https://github.com/sugarlabs/musicblocks/pull/8424
* fix(mxml): preserve drum notes in MusicXML export by @Abhishek-Sonje in https://github.com/sugarlabs/musicblocks/pull/8711
* fix: route widget audio-scheduling timers through ManagedTimer by @xtroon in https://github.com/sugarlabs/musicblocks/pull/8787
* fix: correct Turtle Blocks guide link by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/8791
* test(e2e): test async stylesheet cascade across themes (#8725) by @dhruv-prajapati-23 in https://github.com/sugarlabs/musicblocks/pull/8728
* fix(mxml): preserve double accidental pitches in MusicXML export by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/8688
* fix(logo): show the value of a clicked note counter instead of throwing by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/8797
* feat: add Renovate bot for automated dependency management by @Sumanthvu in https://github.com/sugarlabs/musicblocks/pull/8715
* fix(logo): set up the synth for a turtle added when start is trashed by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/8798
* fix(legobricks): keep scanning lines when the grid is redrawn during playback by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8790
* fix(loader): include browser-utils in MYDEFINES and fix widgetWindows (#8727) by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/8729
* fix(legobricks): merge a short trailing segment instead of dropping it by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8802
* Fix/sensors blocks keycode by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/8807
* Fix/themebox innerhtml refactor by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/8806
* fix: migrate keyCode to event.key in search UI (Related to #1234) by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/8808
* fix: play temperament octave once during playback by @sahiljadhav7 in https://github.com/sugarlabs/musicblocks/pull/8799
* docs(piemenus): fix stray words in ten pie menu comments by @marekl11 in https://github.com/sugarlabs/musicblocks/pull/8830
* refactor: extract SampleLoader class from Synth by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/8793
* fix(jseditor): fix off-by-one error and add bounds checking in debugg… by @Sahilbasu5101 in https://github.com/sugarlabs/musicblocks/pull/8803
* fix(jseditor): remove tooltip DOM elements on close to prevent memory… by @Sahilbasu5101 in https://github.com/sugarlabs/musicblocks/pull/8804
* fix: show widget maximize icon in high contrast by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/8814
* fix(synth): strip accidental glyph before parsing sample center note by @Eshiv-Pandey in https://github.com/sugarlabs/musicblocks/pull/8827
* fix: show New Project confirmation in High Contrast mode by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/8829
* test(js-export): catch the three ast2blocks copies drifting apart by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/8623
* chore: extract plugin and macro subsystems out of utils.js by @KeerthiKumarR in https://github.com/sugarlabs/musicblocks/pull/8834
* refactor(midi): extract MidiTranscriber class for cleaner state encapsulation by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/8833
* fix: disconnect synths from analysers before disposal in sampler onclose (Fixes #7976) by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/8812
* fix(rubrics): track articulation end correctly and add regression test by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/8832
* fix: guard fnBrowserDetect in toolbar-ui updateRecordButton (Related … by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/8838
* fix(toolbar): prevent tooltips from overlapping dropdowns by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/8841
* refactor(blocks): consolidate named block type checks using Set by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/8821
* fix(docs): rename Dragon-Curve.tb so it does not clash with dragon-curve.tb by @iamtanishqjain in https://github.com/sugarlabs/musicblocks/pull/8843
* i18n: add Azerbaijani (az) locale by @jamalkamaladdin in https://github.com/sugarlabs/musicblocks/pull/8853
* fix: support Cmd+Z undo on macOS by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/8851
* chore: remove debug console statements from turtle-singer.js by @ShivamGupta2003 in https://github.com/sugarlabs/musicblocks/pull/8822
* fix(drum): play the default drum when the drum slot is empty by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/8857
* test: add turtle ownership contract coverage by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/8837
* fix: dismiss program stopped notification by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/8794
* test: achieve 100% statement, function, and line coverage for aidebugger.js by @xtroon in https://github.com/sugarlabs/musicblocks/pull/8720
* feat: export and import temperament/mode data as Scala (.scl) files by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/8650
* fix: show New Project confirmation in High Contrast mode (Related to … by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/8839
* feat(rhythmruler): add Space shortcut for playback toggle (#8754) by @yush-1018 in https://github.com/sugarlabs/musicblocks/pull/8760
* docs: add five Reviewers to MAINTAINERS.md by @vyagh in https://github.com/sugarlabs/musicblocks/pull/8862
* chore: remove debug console statements from p5-adapter.js by @ShivamGupta2003 in https://github.com/sugarlabs/musicblocks/pull/8864
* refactor: replace deprecated event.keyCode in block label handling by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/8868
* fix(blocks): register NOPTwoArgMathBlock under its own name by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/8831
* refactor(ui): replace innerHTML with document.createElement in palette by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/8866
* fix: migrate deprecated event.keyCode in rhythmruler.js by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/8865
* fix: migrate deprecated event.keyCode in turtles.js, palette.js, context-menu-controller.js by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/8863
* fix: align restore controls with toolbar tooltips by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/8836
* refactor: extract AbcExporter class from processABCNotes by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/8792
* chore(debug): remove leftover console.log debug statements by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/8867
* perf: eliminate redundant RAF callback after clean render frames by @Jetshree in https://github.com/sugarlabs/musicblocks/pull/8655
* fix: route JS-export execution timers through ManagedTimer by @xtroon in https://github.com/sugarlabs/musicblocks/pull/8845
* perf: migrate Sampler widget timer lifecycle to ManagedTimer by @Jetshree in https://github.com/sugarlabs/musicblocks/pull/8722
* fix(synth): guard against null paramsEffects when a filter is set by @Eshiv-Pandey in https://github.com/sugarlabs/musicblocks/pull/8848
* fix: prevent duplicate octave playback in temperament widget (#8795) by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/8805
* docs: correct turtle ownership documentation by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/8872
* fix(intervals): stop current interval throwing when clicked outside a note by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/8874
* fix(blocks): fall back to default label on empty or invalid loadFile values by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/8846
* fix: parse microtonal sample center notes by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/8878
* fix(musicutils): remove dead-code duplicate PITCHES lookup in getNote by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/8882
* fix: use textContent in _checkWidgets to fix localization bugs by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/8885
* fix(phrasemaker): use OR instead of AND for graphics block detection … by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/8881
* fix: make tempo widget detection localization-safe by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/8883
* fix(ensemble): stop mouse blocks crashing when the name slot is empty by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/8875
* fix(release): let release-please bump the VERSION constant it does not know about by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/8870
* fix(a11y): stop table semantics from clashing with the palette category tablist roles (#6608) by @abhnish in https://github.com/sugarlabs/musicblocks/pull/8229
* fix: apply justifyContent to style object in widgetWindows by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/8884
* fix(temperament): clear pitch-to-frequency cache when saving a custom temperament by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8752
* fix(tempo): skip missed beats instead of replaying them in a burst by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8810
* fix(blocks): separate runtime updates from undoable value edits by @Abhishek-Sonje in https://github.com/sugarlabs/musicblocks/pull/8886
* perf: migrate TemperamentWidget timer lifecycle to ManagedTimer by @Jetshree in https://github.com/sugarlabs/musicblocks/pull/8721
* fix(project-manager): recover session load failures from any chunk by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8856
* fix(sampler): change generic fallback console.log to console.debug by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/8891
* docs(readme): point CI badge at ci.yml by @rmz-oz in https://github.com/sugarlabs/musicblocks/pull/8892
* feat(search): keep the dropdown open when no blocks match by @Anusha0501 in https://github.com/sugarlabs/musicblocks/pull/8824
* fix(widgets): prevent per-frame canvas allocation in LegoWidget by @Sahilbasu5101 in https://github.com/sugarlabs/musicblocks/pull/8896
* fix(volume): init synthVolume before push for known voices by @Eshiv-Pandey in https://github.com/sugarlabs/musicblocks/pull/8901
* fix(musickeyboard): play every note of a chord, not just the first four by @Eshiv-Pandey in https://github.com/sugarlabs/musicblocks/pull/8902
* fix(synth): write the kick drum and the bass drum as bd in Lilypond by @iamtanishqjain in https://github.com/sugarlabs/musicblocks/pull/8903
* feat(widgets): add freeze to oscilloscope and fix flat line by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/8782
* fix(abc): correctly place slurs and ties by @severe77 in https://github.com/sugarlabs/musicblocks/pull/8914
* refactor: extract MusicXMLExporter class to encapsulate export state by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/8898
* refactor(palette): replace insertAdjacentHTML with document.createEle… by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/8918
* fix(musicutils): return a drum's symbol for canonical-name matches by @shiaho777 in https://github.com/sugarlabs/musicblocks/pull/8904
* test(artwork): expand unit tests for palette color tables and SVG templates by @Jetshree in https://github.com/sugarlabs/musicblocks/pull/8920
* refactor: remove misleading innerHTML string from toolbar strings array by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/8921
* refactor(musicutils): replace deprecated substr with slice by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/8922
* fix: stage rest on drum line for noise in lilypond (Fixes #8912) by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/8925
* fix: prevent turtle from getting stuck enlarged on hover (#8924) by @xtroon in https://github.com/sugarlabs/musicblocks/pull/8926
* fix(js-export): keep Repeat iteration count in for-loop conversion by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8913
* perf: migrate ModeWidget timer lifecycle to ManagedTimer by @Jetshree in https://github.com/sugarlabs/musicblocks/pull/8927
* refactor(musicutils): move pure-data constants into their own module by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/8934
* fix(keyboard): handle macOS undo redo and paste shortcuts by @severe77 in https://github.com/sugarlabs/musicblocks/pull/8941
* feat(tuner): turn the needle green when pitch is in tune by @Anusha0501 in https://github.com/sugarlabs/musicblocks/pull/8938
* refactor(block): remove dead touch long-press listeners (Related to #8932) by @adrish-mage in https://github.com/sugarlabs/musicblocks/pull/8933
* chore: replace remaining substr usages by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/8923
* refactor(musicutils): move chord, mode and default tables to constants by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/8951
* perf: migrate LegoWidget timer lifecycle to ManagedTimer by @Jetshree in https://github.com/sugarlabs/musicblocks/pull/8947
* fix(tuner): improve accessibility of mode toggle buttons by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/8890
* chore: reorder widget palette by @walterbender in https://github.com/sugarlabs/musicblocks/pull/8955
* refactor(musicutils): move the translated tables to musicutils-i18n.js by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/8956
* fix: preserve 21-EDO mode imports by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/8942
* fix(temperament): fix unsafe splice operation in calculateRatios by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/8888
* fix(abc): start every K: field on its own line by @iamtanishqjain in https://github.com/sugarlabs/musicblocks/pull/8961
* refactor(musicutils): move temperament state and code to their own module by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/8964
* fix(OrnamentActions): prevent staccato and slur listener name collision by @uday-2304 in https://github.com/sugarlabs/musicblocks/pull/8970
* fix(blocks): add the missing hidden block after a switch on load by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8963
* fix(actions): guard ToneActions against invalid inputs by @Sumit1080 in https://github.com/sugarlabs/musicblocks/pull/8654
* fix: keep new project dialog visible on narrow screens by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/8973
* fix(lilypond): make exported .ly files compile and stop dropping voices and spanners by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8971
* refactor(ui): extract the canvas-only clear confirmation by @Anusha0501 in https://github.com/sugarlabs/musicblocks/pull/8946
* fix(phrasemaker): keep note cells when matrix is block 0 by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/8975
* feat(git): integrate Git backend by @zealot-zew in https://github.com/sugarlabs/musicblocks/pull/7745
* fix(saveinterface): add alt attribute to project image for accessibility by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/8958
* fix(jseditor): localize hardcoded strings by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/8960
* fix(aidebugger): localize hardcoded strings in AI debugger UI by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/8957
* refactor(musicutils): move pitch name, number and frequency helpers by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/8987
* fix(musicutils): normalize negative pitch index by @severe77 in https://github.com/sugarlabs/musicblocks/pull/8916
* refactor(musicutils): move drum, voice and interval name lookups by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/9000
* refactor(widgets): remove repeated docstring in LegoWidget by @Sahilbasu5101 in https://github.com/sugarlabs/musicblocks/pull/8936
* fix(lilypond): number drum staves by how many there are by @iamtanishqjain in https://github.com/sugarlabs/musicblocks/pull/9001
* fix(rubrics): handle custom temperament lookup in getStatsFromNotation by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/8953
* fix(generate-tests): reject fs/child_process via jest.requireActual by @Himanshu2649 in https://github.com/sugarlabs/musicblocks/pull/8995
* fix(generate-tests): resolve module specifiers before trusting them by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/8989
* docs: add three more Reviewers by @vyagh in https://github.com/sugarlabs/musicblocks/pull/9007
* docs: fix typos and broken URL in README.md by @Kunal241207 in https://github.com/sugarlabs/musicblocks/pull/9009
* fix: return 0 from getSynthVolume instead of undefined by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/8993
* fix: report error instead of returning error string in getValue by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/8990
* fix: guard against missing turtleDicts[turtle] in SerializeDict by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/8991
* fix: report error when setting an unsupported key in SetDictValue by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/8992
* fix(js-export): export the Stop block with the block's own semantics by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8930
* chore(deps-dev): bump js-yaml from 3.14.2 to 3.15.2 by @dependabot[bot] in https://github.com/sugarlabs/musicblocks/pull/8613
* fix(js-export): export Int as MathUtility.doInt to match the block by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8895
* fix(abc): give each turtle its own voice by @iamtanishqjain in https://github.com/sugarlabs/musicblocks/pull/8967
* fix: keep palette blocks reachable after browser resize by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/9015
* fix: keep floating windows visible after browser resize by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/9021
* refactor(musicutils): move fraction, duration and rhythm helpers by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/9018
* fix: add type check for drum/voice lookups by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/9026
* fix: add string type check before slicing drum name by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/9025
* fix: scope harmonic notation staging to turtle by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/9024
* fix: return boolean false from isOpen when window is not open by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/9023
* refactor(musicutils): move solfege name helpers to their own module by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/9030
* fix: align movable solfege in widgets and getSolfege (Related to #2050) by @sahiljadhav7 in https://github.com/sugarlabs/musicblocks/pull/9019
* test(musicutils): correct dotted note inputs and assertions in durationToNoteValue by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/8954
* test(basicblocks): expand unit tests for basicblocks.js by @Jetshree in https://github.com/sugarlabs/musicblocks/pull/8919
* refactor(musicutils): move mode pie-menu wheel helpers to their own m… by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/9031
* fix(mathutils): use symmetric rounding in doInt for negative numbers by @uday-2304 in https://github.com/sugarlabs/musicblocks/pull/9032
* fix(renovate): move schedule into packageRules to unblock dependency dashboard by @Sumanthvu in https://github.com/sugarlabs/musicblocks/pull/9033
* fix(MeterActions): guard setBPM against NaN, zero, and negative inputs by @uday-2304 in https://github.com/sugarlabs/musicblocks/pull/9034
* fix(js-export): preserve strict equality semantics by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/8950
* fix(arpeggio): reset arpeggio state between runs by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/9036
* fix(dict): route turtle names back to the turtle dictionary by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8997
* fix(musickeyboard): guard against undefined block in _removePitchBlock by @ChirayuPoddar in https://github.com/sugarlabs/musicblocks/pull/9037
* docs: fix HTTPS links and update license header template version by @Kunal241207 in https://github.com/sugarlabs/musicblocks/pull/9042
* fix(pitchdrummatrix): keep rows tied to blocks and fix playback state by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9041
* feat: add JSON and .scl export/import to the temperament widget by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/9029
* fix(js-export): export action names as valid identifiers by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/8979
* test(musicutils): add parseNoteString and stripMicrotonalPrefix test … by @uday-2304 in https://github.com/sugarlabs/musicblocks/pull/9022
* refactor(musicutils): remove legacy string slicing from parseNoteString by @uday-2304 in https://github.com/sugarlabs/musicblocks/pull/9045
* fix: preserve text selection in Music Keyboard by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/9044
* fix(volume): pop synthVolume stack and restore audio volume on crescendo completion by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/9017
* docs: clarify package-lock.json policy (from Discussion #2890) by @UtkarshAnandd in https://github.com/sugarlabs/musicblocks/pull/9046
* fix: keep auxiliary menu open when opening plugin dialogs by @sanyamgarg023-dev in https://github.com/sugarlabs/musicblocks/pull/9047
* refactor(musicutils): move mode/chord core to its own module by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/9048
* fix(phrasemaker): prevent out-of-bounds tuplet rhythm access by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/8937
* fix: sync materialize thumb tooltip on undo in timbre by @KeerthiKumarR in https://github.com/sugarlabs/musicblocks/pull/9057
* fix: don't count a replayed tied note twice by @aakarshitv in https://github.com/sugarlabs/musicblocks/pull/9061
* fix(musicutils): guard interval lookup functions against invalid inputs by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/9065
* refactor: encapsulate Singer and Painter reset lifecycle in Turtle by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/9066
* docs: add comprehensive Security Policy (.github/SECURITY.md) by @uday-2304 in https://github.com/sugarlabs/musicblocks/pull/9050
* fix: hide the trash when a block drag ends by @aakarshitv in https://github.com/sugarlabs/musicblocks/pull/9060
* docs: update temperament guide for canvas visualizer by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/9067
* ci(pages): publish master with a -dev+<sha> version by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/9052
* fix: new turtles inherit current master volume in prepSynths() by @Kunal241207 in https://github.com/sugarlabs/musicblocks/pull/9077
* fix(mxml): give unpitched notes a staff position by @iamtanishqjain in https://github.com/sugarlabs/musicblocks/pull/9074
* fix(js-import): keep graphics, pen and semitone interval arguments when converting to blocks by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/8977
* fix(js-export): export the do block when it names its action with text by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/8981
* refactor(musicutils): move the pitch/scale cycle to its own module by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/9051
* fix(git): keep tutorial controls reachable in short viewports by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/9063
* fix: reset master volume at the start of each run by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/9082
* feat(practice): add a story-driven lesson plan framework by @stutijain2006 in https://github.com/sugarlabs/musicblocks/pull/7587
* fix(a11y): resolve duplicate DOM ID and add accessible labels in MeterWidget by @Sumit1080 in https://github.com/sugarlabs/musicblocks/pull/8949
* fix: improve temperament wheel readability and positioning by @WKr1shna in https://github.com/sugarlabs/musicblocks/pull/9081
* fix(widgets): close floating widgets properly when trashed by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/9086
* fix(timbre): keep widget previews, Save, Undo and edits in sync with the blocks by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9059
* refactor(musicutils): move the pitch/scale layer above the cycle to its own module by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/9088
* refactor(musicutils): move getPitchInfo and step-size helpers to final module by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/9090
* fix(tuningformats): ignore text after pitch value in .scl import by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8873
* perf: migrate Reflection widget timer lifecycle to ManagedTimer by @Jetshree in https://github.com/sugarlabs/musicblocks/pull/9091
* docs(musicutils): add a file map for the split musicutils-*.js modules by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/9092
* fix(planet): load the next page instead of repeating the first by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/9071
* refactor(utils): extract generic pie-menu wheel mechanics from modewheel by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/9099
* fix(git): save fresh projects before offline tracking by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/9070
* fix: route block-level timers through ManagedTimer by @xtroon in https://github.com/sugarlabs/musicblocks/pull/9069
* fix: restore per-drum Rhythm Maker play controls in advanced mode by @h55n in https://github.com/sugarlabs/musicblocks/pull/9097
* refactor(musickeyboard): move note editing to its own module by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9073
* fix: associate publish tags label with generated input by @jaydeep83721-dev in https://github.com/sugarlabs/musicblocks/pull/9087
* test: extend AST pipeline demonstration beyond utils to midi/releaseconfig by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8763
* test: align MIDI duration expectations with dotted notes by @Abhishek-Sonje in https://github.com/sugarlabs/musicblocks/pull/9156
* test(cypress): add E2E suite for the Mode widget by @Sumanthvu in https://github.com/sugarlabs/musicblocks/pull/9162
* fix(drag): use textContent.trim() for widget title matching by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/9103
* refactor(musickeyboard): move keyboard and note table drawing to its own module by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9105
* fix: preserve current project when importing file by @Abhishek-Sonje in https://github.com/sugarlabs/musicblocks/pull/8965
* refactor(rhythmruler): split the Rhythm Maker into six modules by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9139
* feat: add /context command for contributor issue context by @UtkarshAnandd in https://github.com/sugarlabs/musicblocks/pull/8999
* fix(project-manager): parse URL query params with URLSearchParams by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/9131
* fix: harden audio engine against NaN and Infinity in volume/pitch act… by @uday-2304 in https://github.com/sugarlabs/musicblocks/pull/9132
* fix: darken tour window title bar to meet AA contrast by @Mrun25 in https://github.com/sugarlabs/musicblocks/pull/9143
* fix: prevent XSS in showQuestNotice via programmatic DOM construction by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/9148
* docs: clarify local setup instructions by @chakri-1515 in https://github.com/sugarlabs/musicblocks/pull/9117
* fix(phrasemaker): offer 50 instead of "5n0" in the pen row value menu by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9123
* ci: validate project link for first-time contributors by @severe77 in https://github.com/sugarlabs/musicblocks/pull/9010
* chore: github doesn't like bold fixes#n by @vyagh in https://github.com/sugarlabs/musicblocks/pull/9233
* refactor(utils): make configureWheel's navAngle opt-in, migrate numberWheel by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/9129
* fix: normalize custom timbre effect parameters by @WKr1shna in https://github.com/sugarlabs/musicblocks/pull/9056
* fix(js-export): export value blocks as mouse calls and import playNoise by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/9165
* fix: keep practice panels readable across themes by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/9175
* docs: add Reviewer for Release, Security & Infrastructure by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/9176
* fix(logo): whitelist degrees and radians in safePluginExecute and thr… by @Sumit1080 in https://github.com/sugarlabs/musicblocks/pull/9128
* refactor(turtle-singer): drop dead duplicate-factor loops in widget rows by @NAME-ASHWANIYADAV in https://github.com/sugarlabs/musicblocks/pull/8469
* fix: keep toolbar tooltips paired with their controls by @Abhishek-Sonje in https://github.com/sugarlabs/musicblocks/pull/9184
* chore(widgets): list missing globals in four widget headers by @amanbn8 in https://github.com/sugarlabs/musicblocks/pull/9113
* chore: remove debug console statements from js/turtles.js by @abhiraj75 in https://github.com/sugarlabs/musicblocks/pull/9193
* fix(widgets): clean up resource leaks in legobricks, musickeyboard, phrasemaker by @Kunal241207 in https://github.com/sugarlabs/musicblocks/pull/9101
* feat(toolbar): modernize navbar layout, grouping, and theming (Related to #9039) by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/9040
* fix(modals): prevent .modalBox overflow on narrow screens and add backdrop (Fixes #9146) by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/9147
* fix(midi): write setbpm3 blocks at mid-file tempo changes on import by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/9198
* fix(mxml): write the key signature the project is in by @iamtanishqjain in https://github.com/sugarlabs/musicblocks/pull/9111
* fix(block): use stable bound handler for pie-menu exit key listener by @riteshvish02 in https://github.com/sugarlabs/musicblocks/pull/9206
* fix: sanitize dynamic content in level menu and level rendering by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/9149
* fix(js-import): convert a pitch read from a box or computed, not just a note name by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/8983
* fix: handle numeric frequency and multi-digit octaves in pitch by @notstanzinn in https://github.com/sugarlabs/musicblocks/pull/9104
* fix(search): show block names, rank matches, keep rows tidy (#9216) by @akkki007 in https://github.com/sugarlabs/musicblocks/pull/9220
* fix(toolbar): move Save project as MIDI next to the other export formats by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/9224
* fix: rollup button and close button visibility by @Shafiya07 in https://github.com/sugarlabs/musicblocks/pull/9225
* fix: keep entered values when resetting the meter widget by @adrish-mage in https://github.com/sugarlabs/musicblocks/pull/9235
* fix(block): open a real file picker from the open file block by @netram75 in https://github.com/sugarlabs/musicblocks/pull/9236
* fix(themes): ensure widget titlebar buttons visible in dark mode by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/9189
* fix(arpeggio): restore outerDiv size when unmaximizing (Fixes #9202) by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/9203
* fix: keep practice panels within the viewport by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/9179
* fix: clear widget overlays before opening Planet by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/9170
* fix(blocks): keep the tempo when the meter beat value changes by @netram75 in https://github.com/sugarlabs/musicblocks/pull/9245
* refactor(utils): make configureWheel's animatetime opt-in too by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/9159
* fix: resolve string-typed numbers in calcOctaveInterval by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/9192
* fix: provide visible focus indicator on search input (Fixes #9151) by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/9153
* fix(planet): keep Publisher working when the tag manifest is offline by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/9167
* test: cover GlobalPlanet sort selection by @Prithvi-gif in https://github.com/sugarlabs/musicblocks/pull/9218
* fix: preserve resize listeners after initialization by @jaydeep83721-dev in https://github.com/sugarlabs/musicblocks/pull/9145
* fix(planet): paginate owned Planet projects across Load More windows by @riteshvish02 in https://github.com/sugarlabs/musicblocks/pull/9182
* fix(piemenus): persist manual accidentals across pie menu reopens by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/9177
* fix(planet): drop synced offline drafts once the commit history is refreshed by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/9078
* fix(planet): validate project cache against updatedAt (Fixes #9141) by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/9144
* fix: preserve offline error after batch download failure by @mahesh-09-12 in https://github.com/sugarlabs/musicblocks/pull/9210
* fix(mxml): pick a grid that short notes land on by @iamtanishqjain in https://github.com/sugarlabs/musicblocks/pull/9154
* fix: count beats and measures from the latest meter change by @vidhisingh24 in https://github.com/sugarlabs/musicblocks/pull/9119
* fix(musicutils): map flat-signature modes to flat keys in modeMapper by @vidhisingh24 in https://github.com/sugarlabs/musicblocks/pull/9252
* feat(mxml): extend key signature mode table with pentatonics, blues, and minor variants by @aarav-pathak in https://github.com/sugarlabs/musicblocks/pull/9160
* refactor(legobricks): split the LEGO Bricks widget into eight modules by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9254
* fix(piemenus): let a click on a pie menu's selected item pick it by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9134
* fix(mathutils): keep Random inside min and max for decimal bounds by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9215
* refactor(sampler): split the Sampler widget into eight modules by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9200
* fix: prevent pie menus from overlapping workspace UI by @WKr1shna in https://github.com/sugarlabs/musicblocks/pull/9110
* fix(pitchslider): prevent hijacking arrow keys when unfocused (Fixes #9247) by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/9248
* feat: notate forever loops as repeats in Lilypond export by @abhiraj75 in https://github.com/sugarlabs/musicblocks/pull/9201
* fix: make auxiliary menu button fully clickable by @jaydeep83721-dev in https://github.com/sugarlabs/musicblocks/pull/9257
* fix(musicutils): use the right accidentals in keys like B♭ and F♯ major by @netram75 in https://github.com/sugarlabs/musicblocks/pull/9228
* fix(deps): pin compression, proxy-addr, source-map-js to patched versions by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/9275
* feat: add ARIA attributes to widget windows for accessibility by @NAME-ASHWANIYADAV in https://github.com/sugarlabs/musicblocks/pull/7780
* fix: restore button row in new project dialog by @vyagh in https://github.com/sugarlabs/musicblocks/pull/9313
* fix(tutorial): scroll Git Tutorial on short viewports (Fixes #9058) by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/9120
* fix: align plugin dialog action buttons by @jaydeep83721-dev in https://github.com/sugarlabs/musicblocks/pull/9250
* fix(block): defer unique action name validation until committing edit by @aarav-pathak in https://github.com/sugarlabs/musicblocks/pull/9289
* fix: clear media preview when undo restores empty value by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/9084
* docs(testing): add regression testing example by @Prithvi-gif in https://github.com/sugarlabs/musicblocks/pull/9229
* fix: blocks disappearing when entering/exiting fullscreen by @Aman1919 in https://github.com/sugarlabs/musicblocks/pull/9237
* fix(modewidget): stop mode name from overwriting the window title by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/9204
* fix(aiwidget): resolve InvalidAccessError when opening AI Music widget #6853 by @Bhavesh-More in https://github.com/sugarlabs/musicblocks/pull/9282
* feat: implement ClampBlock math function and UI block by @uday-2304 in https://github.com/sugarlabs/musicblocks/pull/9089
* refactor: split TemperamentUI from temperament widget (#8815) by @dhruv-prajapati-23 in https://github.com/sugarlabs/musicblocks/pull/8818
* refactor(tuner): move the tuner out of synthutils into tuner.js by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9116
* refactor(turtleactions): harden math inputs against Infinity by repla… by @uday-2304 in https://github.com/sugarlabs/musicblocks/pull/9277
* fix: improve responsive block positioning during workspace resize by @jaydeep83721-dev in https://github.com/sugarlabs/musicblocks/pull/9284
* fix(piemenus): don't throw on Set Pitch Preview with an empty start block by @aakarshitv in https://github.com/sugarlabs/musicblocks/pull/9260
* fix(aiwidget): store the Groq API key per session, not in localStorage by @shiaho777 in https://github.com/sugarlabs/musicblocks/pull/9269
* fix(reflection): resolve the backend from the host instead of a fixed IP by @shiaho777 in https://github.com/sugarlabs/musicblocks/pull/9264
* fix(help): prevent hijacking arrow keys when unfocused (Fixes #9267) by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/9268
* fix(cypress): scope mode-widget tests to the wheel div, not the frame title by @Sumanthvu in https://github.com/sugarlabs/musicblocks/pull/9183
* perf: replace unoptimized for...in array loops with Object.keys/for loops by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/9213
* refactor(pitchstaircase): split the Pitch Staircase widget into six modules by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9288
* fix(export): prevent notation output leakage and stale export reuse by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/9304
* feat(a11y): add screen reader accessibility for workspace blocks (Par… by @Ashu-213 in https://github.com/sugarlabs/musicblocks/pull/9212
* test: add comprehensive unit tests for dom-helpers.js (66 tests) by @tusharkumar-coder in https://github.com/sugarlabs/musicblocks/pull/9303
* fix: reject non-finite random solfege octaves by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/9314
* fix: position search below auxiliary toolbar by @jaydeep83721-dev in https://github.com/sugarlabs/musicblocks/pull/9273
* fix: keep secondary context menu open after long press by @xtroon in https://github.com/sugarlabs/musicblocks/pull/9246
* fix(tempo): change only the tempo of the turtle in the Tempo block by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9320
* ci(auto-rebase): clarify fork PR skipping and maintainer edit scope by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/9297
* test(js-export): add round-trip conformance test suite (#9217) by @uvv-01 in https://github.com/sugarlabs/musicblocks/pull/9310
* fix(musicutils): widen a major-based diminished interval by a whole step by @iamtanishqjain in https://github.com/sugarlabs/musicblocks/pull/9291
* fix(logo): drop stale temperament when the project no longer sets one by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/9283
* fix(tempo): open the Tempo widget at the evaluated BPM by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9295
* feat: notate forever loops as repeats in ABC and MusicXML by @abhiraj75 in https://github.com/sugarlabs/musicblocks/pull/9312
* fix(block): guard null block artwork during stop cleanup by @riteshvish02 in https://github.com/sugarlabs/musicblocks/pull/9208
* fix: restore search input focus indicator by @palakv07 in https://github.com/sugarlabs/musicblocks/pull/9152
* fix(practice): recover safely from corrupt progress storage (Fixes #9239) by @riteshvish02 in https://github.com/sugarlabs/musicblocks/pull/9240
* fix(widgets): fix LEGO Bricks key mapping and key leak (Fixes #9241) by @riteshvish02 in https://github.com/sugarlabs/musicblocks/pull/9242
* fix(utils): prevent prototype pollution in deepClone by @Sumit1080 in https://github.com/sugarlabs/musicblocks/pull/9255
* fix(planet): handle project fetch errors gracefully and support repo url param by @aarav-pathak in https://github.com/sugarlabs/musicblocks/pull/9319
* feat(mxml): add MusicXML import, part 1 of 4 -- pitch and duration by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/9326
* fix(meterwidget): play the beats at the tempo of the turtle that ran it by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9322
* fix: custom pitch pie menu rotation by @vikash2006-dot in https://github.com/sugarlabs/musicblocks/pull/9274
* fix(blocks): keep merged do blocks on their own action by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/9316
* test: check the search focus outline from the global rule by @abhiraj75 in https://github.com/sugarlabs/musicblocks/pull/9353
* test: add unit tests for StatusMatrix widget by @Sumit1080 in https://github.com/sugarlabs/musicblocks/pull/8943
* fix(rhythmruler): honor tap mode in circular view by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/9334
* fix(widgets): stop AI Music from leaving the sampler in capture mode by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/9335
* fix(i18n): update i18next HTTP backend to 4.0.2 by @Prithvi-gif in https://github.com/sugarlabs/musicblocks/pull/9221
* fix(phrasemaker): draw graphics rows with the turtle that ran the block by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9331
* fix(synthutils): route set panning through the panner by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/9301
* test(cypress): add Rhythm Ruler widget open/render/interact/close E2E suite by @Sumanthvu in https://github.com/sugarlabs/musicblocks/pull/9407
* refactor(tempo): split the Tempo widget into seven modules by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9311
* fix(heap): floor fractional index and handle -1 on empty heap by @Ashu-213 in https://github.com/sugarlabs/musicblocks/pull/9317
* test: exclude nested test files from coverage (Fixes #9107) by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/9114
* fix: stop the save as SVG block from crashing by @abhiraj75 in https://github.com/sugarlabs/musicblocks/pull/9328
* fix: use the block's file name when saving notation by @abhiraj75 in https://github.com/sugarlabs/musicblocks/pull/9351
* test(stryker): expand mutation testing coverage to mathutils.js by @Sumanthvu in https://github.com/sugarlabs/musicblocks/pull/8852
* fix(logo): let note counters count without side effects by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/9363
* fix(musickeyboard): make the (rest) key record a rest on click (#9355) by @akkki007 in https://github.com/sugarlabs/musicblocks/pull/9388
* fix: improve reflection widget chat contrast in dark and high-contrast modes by @xtroon in https://github.com/sugarlabs/musicblocks/pull/9367
* feat(mxml): add MusicXML import, part 2 of 4 -- voices, key, tempo by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/9358
* fix(midi): preserve note-off boundaries during polyphonic import by @Abhishek-Sonje in https://github.com/sugarlabs/musicblocks/pull/9366
* fix(utils): cap exponential backoff delay in retryWithBackoff (Fixes #9342) by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/9354
* fix(piemenu): keep pitch preview clear of the palette by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/9361
* fix(save): guard zero duration and invalid bpm in MIDI export (Fixes #9261) by @riteshvish02 in https://github.com/sugarlabs/musicblocks/pull/9262
* fix(blocks): stop trash eviction from breaking play and project loads by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/9369
* docs(examples): correct doubled word in the record-player page by @marekl11 in https://github.com/sugarlabs/musicblocks/pull/9393
* refactor(pitchdrummatrix): split the Pitch-Drum Matrix into six modules by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9394
* fix(tuningformats): ignore .scl comment lines anywhere in the file by @anugrah55 in https://github.com/sugarlabs/musicblocks/pull/9396
* fix(musickeyboard): use the tempo of the turtle that ran the block by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9338
* fix(abc): strip all octave marks and hold accidentals to the bar line by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9373
* fix(OrnamentActions): add NaN guards to Neighbor block inputs by @uday-2304 in https://github.com/sugarlabs/musicblocks/pull/9276
* fix(musicutils): spell seven-note scales with one letter per degree by @vidhisingh24 in https://github.com/sugarlabs/musicblocks/pull/9340
* fix(pen): stop set hue from hanging on -Infinity and huge negative va… by @vidhisingh24 in https://github.com/sugarlabs/musicblocks/pull/9409
* fix(project-manager): restore keyboard input after project load by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/9344
* fix: add .abc file format support to file chooser dialog by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/9365
* fix(aidebugger): replace hardcoded inline colors with design system tokens by @xtroon in https://github.com/sugarlabs/musicblocks/pull/9392
* test(oscilloscope): cover frozen waveform capture in _renderFrame by @Sumit1080 in https://github.com/sugarlabs/musicblocks/pull/9100
* test(cypress): add Phrase Maker widget open/render/interact/close E2E suite by @Sumanthvu in https://github.com/sugarlabs/musicblocks/pull/9411
* test(utils): add missing unit test coverage for edge cases in musicutils-modewheel (#9352) by @Ashu-213 in https://github.com/sugarlabs/musicblocks/pull/9362
* ci: add coverage-delta workflow to block coverage regressions by @Sumanthvu in https://github.com/sugarlabs/musicblocks/pull/8969
* test(search-controller): cover the search drag handle by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/8586
* fix(blocks): wait for a project load to finish before saving by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/9356
* refactor(timbre): split TimbreWidget into TimbreState, TimbrePanels, TimbreAudio, and TimbreBlocks by @uday-2304 in https://github.com/sugarlabs/musicblocks/pull/9410
* fix: guard setMasterBPM against NaN, zero, and negative inputs by @notstanzinn in https://github.com/sugarlabs/musicblocks/pull/9348
* test(lilypond): take the staging slot numbers from logoconstants by @iamtanishqjain in https://github.com/sugarlabs/musicblocks/pull/9421
* ci: give every workflow job a timeout and every workflow explicit permissions by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/8638
* fix(utils): prevent prototype pollution in prepareMacroExports and add macro-utils unit tests by @Sumit1080 in https://github.com/sugarlabs/musicblocks/pull/9180
* test(utils): add unit tests for normalizeNoteAccidentals (#6909) by @parvarh26 in https://github.com/sugarlabs/musicblocks/pull/9368
* fix(volume): keep the current instrument when setting a synth volume by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9415
* fix(mxml): preserve decimal integer accidentals by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/9381
* feat: add a record notation block to record while playing by @abhiraj75 in https://github.com/sugarlabs/musicblocks/pull/9360
* fix(mxml): write the note type each note is written with by @iamtanishqjain in https://github.com/sugarlabs/musicblocks/pull/9385
* fix(ui): use MBDialog instead of blocking alert() and prompt() by @shiaho777 in https://github.com/sugarlabs/musicblocks/pull/9265
* fix(widgets): support multi-step undo history in timbre widget by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/9185
* fix(planet): stop refetching owned projects on every My Projects load by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/9285
* fix(canvas): resize fullscreen and maximized canvas to viewport by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/9186
* feat: add og and twitter card metadata by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/8376
* fix(sampler): apply and save the cent adjustment of custom samples by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/9417
* fix(rhythm): undo each nested multiply note value block by its own factor by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/9432
* feat(mxml): add MusicXML import, part 3 of 4 -- repeats, ties, drums by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/9419
* fix(turtle): unknown mouse handling in Turtle Index Heap by @feastyr69 in https://github.com/sugarlabs/musicblocks/pull/9429
* test: add unit tests for MeterWidget drum playback and block export by @Sumit1080 in https://github.com/sugarlabs/musicblocks/pull/8944
* test(utils): cover processPluginData, the untested plugin-loading core by @rupeshkumar92a-arch in https://github.com/sugarlabs/musicblocks/pull/8455
* fix: prevent canvas reset during fullscreen resize by @jaydeep83721-dev in https://github.com/sugarlabs/musicblocks/pull/9305
* fix(musicutils): fix the note value the rhythm widgets display by @anugrah55 in https://github.com/sugarlabs/musicblocks/pull/9436
* fix(utils): round tiny values and drop the minus from zero in toFixed2 by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/9350
* fix(statistics): count tuplets by tuplet factor and round Hz once by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9438
* fix(block): wait for async blockMoved before adjusting docks (#38) by @Sumit1080 in https://github.com/sugarlabs/musicblocks/pull/9444
* perf(ASTutils): replace JSON serialization clone with deepClone by @Jetshree in https://github.com/sugarlabs/musicblocks/pull/9135
* fix(musicutils-pitch): include 'x' textual double-sharp in getNumber by @aarav-pathak in https://github.com/sugarlabs/musicblocks/pull/9448
* fix(graphics): match translucency and clear inside a note, bound headings by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9450
* fix(planet): filter projects using all selected tags (#9378) by @Ashu-213 in https://github.com/sugarlabs/musicblocks/pull/9404
* fix: guard turtle container access in sendStackToTrash (Fixes #7906) by @shivv23 in https://github.com/sugarlabs/musicblocks/pull/7907
* fix(autosave): keep the planet copy current so a crash keeps recent edits by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/9441
* fix(js-export): negate until condition in do-while export and import by @Eshiv-Pandey in https://github.com/sugarlabs/musicblocks/pull/8850
* fix(js-export): stop default cases from falling through by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/8974
* fix(macros): add the missing hidden block to the scalar transpose help by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9458
* fix(js-export): export if blocks nested in repeat loops (#8558) by @vikash2006-dot in https://github.com/sugarlabs/musicblocks/pull/9397
* fix(turtle-singer): decode arpeggio intervals in widget capture by @priyanshuuu777 in https://github.com/sugarlabs/musicblocks/pull/9391
* fix(activity): guard requestAnimationFrame in resize handler and test sandbox by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/9460
* fix: keep forever with stop mouse unrolled in Lilypond by @abhiraj75 in https://github.com/sugarlabs/musicblocks/pull/9300
* fix(js-export): end the calling loop when an action has a Stop block by @h55n in https://github.com/sugarlabs/musicblocks/pull/9271
* fix(blocks): stop temperament block crashing when its pitch arg is gone by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/9168
* fix(blocks): stop delete block and move block crashing on an empty slot by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/8796
* fix(rhythm): count "every N beats" from the beats actually played by @vidhisingh24 in https://github.com/sugarlabs/musicblocks/pull/9464
* fix(turtleactions): preserve multi-word modes in getCurrentMode by @aarav-pathak in https://github.com/sugarlabs/musicblocks/pull/9473
* docs: explain recording notation from a program in the guide by @abhiraj75 in https://github.com/sugarlabs/musicblocks/pull/9446
* feat(pitchstaircase): render equal width stairs with dynamic wave partitions (#1277) by @Ashu-213 in https://github.com/sugarlabs/musicblocks/pull/9477
* feat: bring back the save as notation and artwork blocks by @abhiraj75 in https://github.com/sugarlabs/musicblocks/pull/9387
* fix(pitch): change octave at C in the nth modal pitch block by @shubhamrai9122-creator in https://github.com/sugarlabs/musicblocks/pull/9481
* fix(turtleactions): count scalar pitch steps from previous note by @Ashu-213 in https://github.com/sugarlabs/musicblocks/pull/9471
* fix(musicutils): normalize double accidentals without octave (#9430) by @aarav-pathak in https://github.com/sugarlabs/musicblocks/pull/9431
* fix(musicutils): temper the 1/4-comma meantone fifths by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/9443
* fix(musicutils): find accidentals in non-EDO temperament tables by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/9452
* fix(lilypond): write a tempo and a pickup Lilypond can read by @anugrah55 in https://github.com/sugarlabs/musicblocks/pull/9486
* fix(musicutils): keep an off-scale note's spelling unless its enharmonic is in the scale by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/9491
* fix: replay each repeated drum's own Rhythm Maker edits by @abhiraj75 in https://github.com/sugarlabs/musicblocks/pull/9492
* feat: keep Rhythm Ruler edits after a page reload by @abhiraj75 in https://github.com/sugarlabs/musicblocks/pull/9493
* refactor(timbre): use docById helper for wrapperFx lookups by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/9455
* fix(pitch): give scalar change in pitch its own help text and example by @shubhamrai9122-creator in https://github.com/sugarlabs/musicblocks/pull/9479
* fix(singer): guard null parent and circular connections in hasSetTimbreInSetDrum (Fixes #9383) by @riteshvish02 in https://github.com/sugarlabs/musicblocks/pull/9384
* fix(meter): guard setMeter, setPickup, and setMasterBPM against NaN inputs (Fixes #9298) by @riteshvish02 in https://github.com/sugarlabs/musicblocks/pull/9299
* perf(pitchdrummatrix): precompute drum names in save and remove dead variables by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/9499
* fix(abc): play imported repeats over their own bars only by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/9500
* fix(musicutils): correct reverse scale degree accidentals by @uvv-01 in https://github.com/sugarlabs/musicblocks/pull/9371
* fix: unify Return key handling and remove unreachable dead code by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/9390
* fix(themes): fix white-on-cyan text contrast (Fixes #9398) by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/9399
* docs: repair links to moved and missing documentation paths by @marekl11 in https://github.com/sugarlabs/musicblocks/pull/9511
* chore: remove debug console statements from phrasemaker.js by @thadidaniel-ctrl in https://github.com/sugarlabs/musicblocks/pull/9505
* fix(mxml-parser): play a tuplet at its time-modification ratio by @iamtanishqjain in https://github.com/sugarlabs/musicblocks/pull/9503
* fix(turtleactions): pass resolved synth in setSynthVolume (Fixes #9514) by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/9515
* fix(phrasemaker): correct graphics lookup by @severe77 in https://github.com/sugarlabs/musicblocks/pull/9510
* fix(mxml): write the mode a key is in, not just its signature by @iamtanishqjain in https://github.com/sugarlabs/musicblocks/pull/9517
* fix(abc, lilypond): write a rest for a pitchless note in a tuplet by @anugrah55 in https://github.com/sugarlabs/musicblocks/pull/9520
* fix(block): stop collapse crash when a note or interval slot is empty by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/9523
* fix(search): add blocks when tapping results on touch screens by @titanstride in https://github.com/sugarlabs/musicblocks/pull/9502
* fix(timbre): stop global is not defined error when the widget loads by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/9525
* perf: remove fixed MIDI export delay (Related to #7049) by @Piyushrathoree in https://github.com/sugarlabs/musicblocks/pull/9529
* fix(planet): avoid false offline sync success toast by @whyankush07 in https://github.com/sugarlabs/musicblocks/pull/9470
* fix(planet): remove inline onclick in GlobalCard to prevent DOM XSS by @nicoleadam7890a-code in https://github.com/sugarlabs/musicblocks/pull/9596
* fix: close database after cache init failure by @whyankush07 in https://github.com/sugarlabs/musicblocks/pull/9406
* fix: distinguish missing Planet projects from offline errors by @jaydeep83721-dev in https://github.com/sugarlabs/musicblocks/pull/9336
* feat(planet): add hover interaction to project cards by @jaydeep83721-dev in https://github.com/sugarlabs/musicblocks/pull/9329
* fix: ignore non-finite values in setPanning (Fixes #9472) by @tushaar-05 in https://github.com/sugarlabs/musicblocks/pull/9474
* fix: preserve enclosing clamp suppressions in note counters by @Piyushrathoree in https://github.com/sugarlabs/musicblocks/pull/9528
* fix: theme Play-Only mode controls by @xtroon in https://github.com/sugarlabs/musicblocks/pull/9433
* fix(themes): fix high-contrast tokens and invalid CSS (Fixes #9376) by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/9377
* fix(help): fall back to the English block image when a translation lacks one by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9513
* fix(mathutils): guard doPlus against null, undefined, and NaN numeric operands (Fixes #9530) by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/9531
* fix(musicutils): resolve 12-EDO enharmonic positions and pitch numbers by @priyanshuuu777 in https://github.com/sugarlabs/musicblocks/pull/9548
* fix(project): update project loading to preserve canvas by @feastyr69 in https://github.com/sugarlabs/musicblocks/pull/9549
* feat: keep Phrase Maker selected cells after a page reload by @abhiraj75 in https://github.com/sugarlabs/musicblocks/pull/9551
* fix(arpeggio): keep hover feedback on the grid cell by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/9538
* fix(mode): cancel pending animations when clearing notes by @titanstride in https://github.com/sugarlabs/musicblocks/pull/9540
* docs: add @Diwaspant132 as Reviewer for UI/UX & Accessibility by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/9098
* fix(utils): prevent infinite loop in nearestBeat (Fixes #9534) by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/9535
* fix(meter): clear beat indicator when playback stops by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/9559
* fix(selection): retain workspace offset when scrolling is disabled by @titanstride in https://github.com/sugarlabs/musicblocks/pull/9560
* fix(modewidget): preserve accidental key signatures by @severe77 in https://github.com/sugarlabs/musicblocks/pull/9583
* fix(help): normalize tour icon opacity and improve dark mode contrast (#9585) by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/9586
* fix(meter): validate master BPM values by @severe77 in https://github.com/sugarlabs/musicblocks/pull/9584
* fix(mxml): keep the divisions grid bounded and stop _gcd recursing forever by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/9489
* fix(widgets): make Share menu toggle on button click by @titanstride in https://github.com/sugarlabs/musicblocks/pull/9496
* fix(selection): duplicate selected stacks regardless of creation order by @titanstride in https://github.com/sugarlabs/musicblocks/pull/9527
* fix: improve icon visibility in dark mode by @Shafiya07 in https://github.com/sugarlabs/musicblocks/pull/9401
* fix: align Cartesian grid after resize by @Shafiya07 in https://github.com/sugarlabs/musicblocks/pull/9595
* fix(midi): write the tempo and time signature into saved MIDI files by @vidhisingh24 in https://github.com/sugarlabs/musicblocks/pull/9594
* perf: avoid redundant updateCache on turtle rotation by @xtroon in https://github.com/sugarlabs/musicblocks/pull/9611
* fix(help): make Load this block work for arpeggio, fraction, debugger and input value by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9552
* fix(temperament): validate edit-mode input and fold ratios by powerBase by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9420
* perf(blocks): batch highlight requests without dropping transitions by @7se7en72025 in https://github.com/sugarlabs/musicblocks/pull/5802
* refactor(pitchdrummatrix): remove dead _scale and redundant assignment (#9457) by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/9459
* fix: sync widget window visibility so hidden PhraseMaker stops by @shivv23 in https://github.com/sugarlabs/musicblocks/pull/9632
* fix: prevent crash when loading projects with invalid block connections by @Sumit1080 in https://github.com/sugarlabs/musicblocks/pull/9635
* fix(mxml-parser): read a whole-measure rest's length from <duration> by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/9617
* fix(mxml-parser): read an additive <beats> as the sum of its parts by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/9619
* fix(abc): write bar lines so the tune has measures by @iamtanishqjain in https://github.com/sugarlabs/musicblocks/pull/9646
* fix(midi): keep imported tracks in time across long and tied notes by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/9623
* fix(blocks): keep unknown blocks when saving and duplicating by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/9660
* fix(help): add alt text to the block help image by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9532
* fix(dict): keep reserved names out of Dictionary palette blocks by @aakarshitv in https://github.com/sugarlabs/musicblocks/pull/9680
* fix(abc-parser): read the meters abcjs names instead of numbers by @iamtanishqjain in https://github.com/sugarlabs/musicblocks/pull/9690
* fix(tone): reject harmonic partials above 1222 by @aakarshitv in https://github.com/sugarlabs/musicblocks/pull/9426
* fix(ToneActions): give each Set Instrument block its own cleanup listener by @shubhamrai9122-creator in https://github.com/sugarlabs/musicblocks/pull/9688
* fix(lilypond): support octave 0 and fix low octave marks (Fixes #9698) by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/9699
* fix(utils): return empty string for undefined in fileExt and fileBasename (Fixes #9703) by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/9704
* fix(ornaments): reject negative Staccato and Slur values by @priyanshuuu777 in https://github.com/sugarlabs/musicblocks/pull/9678
* fix(flow): safely handle non-finite Repeat count (#9693) by @Ashu-213 in https://github.com/sugarlabs/musicblocks/pull/9694
* fix: remove only the JS editor's own trashsignal listener by @shivv23 in https://github.com/sugarlabs/musicblocks/pull/9712
* fix(save): keep duplicate notes whole when saving while they play by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/9679
* test: improve Block coverage by @xtroon in https://github.com/sugarlabs/musicblocks/pull/9700
* feat(musicutils): unify pitchToFrequency with dynamic powerBase by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/9717
* fix(darkmode): remove conflicting white background on widget titlebar… by @xtroon in https://github.com/sugarlabs/musicblocks/pull/9347
* fix(ci): update cypress-io action to v7 and bump follow-redirects override by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/9742
* perf(platformstyle): replace JSON serialization with deepClone in theme initialization by @Jetshree in https://github.com/sugarlabs/musicblocks/pull/9136
* fix(tuningformats): preserve numeric Scala descriptions by @Eshiv-Pandey in https://github.com/sugarlabs/musicblocks/pull/9723
* fix(blocks): give each nested clamp block its own end listener by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/9725
* feat: add CC0 Sonic Pi drum samples (Related to #1473) by @aarav-pathak in https://github.com/sugarlabs/musicblocks/pull/9554
* refactor(palette): optimize showMenu DOM queries and element construction by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/9655
* fix(meter): keep chosen strong beats on meter change (Fixes #9669) by @anugrah55 in https://github.com/sugarlabs/musicblocks/pull/9670
* fix(phrasemaker): preserve distinct octaves when sorting by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/9440
* fix: dismiss context wheel after long-press actions by @xtroon in https://github.com/sugarlabs/musicblocks/pull/9543
* fix: parse negative octaves in GetNotesForInterval (Fixes #9681) by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/9682
* fix: keep $ in text intact when saving project as HTML by @Himanshu2649 in https://github.com/sugarlabs/musicblocks/pull/9140
* fix(planet): let search run again after a failed search by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/9800
* fix(planet): ignore stale search responses by @titanstride in https://github.com/sugarlabs/musicblocks/pull/9572
* fix(save): encode the SVG data URL so "#" doesn't cut off the file by @netram75 in https://github.com/sugarlabs/musicblocks/pull/9805
* fix(deps): move the body-parser override to 2.4.0 for GHSA-27r3-jxmh-p828 by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/9797
* perf(tuner): avoid copying samples during pitch detection by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/9721
* fix: resolve operator precedence in KeyboardController modifier check by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/9195
* feat(server): allow overriding planet and project API keys via environment variables by @nicoleadam7890a-code in https://github.com/sugarlabs/musicblocks/pull/9659
* fix(practice-validator): align repeat count handling and bound sequence extraction (#9608) by @Ashu-213 in https://github.com/sugarlabs/musicblocks/pull/9620
* fix(planet): translate the publish dialog title by @vedant21-oss in https://github.com/sugarlabs/musicblocks/pull/9666
* feat: connect the AI widgets to the Sugar Labs backend by @MostlyKIGuess in https://github.com/sugarlabs/musicblocks/pull/9802
* feat: proportional wheel slices for non-EDO temperaments by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/9332
* fix(meterwidget): hide orange beat indicator on playback stop by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/9629
* fix(temperament): sync keyboard previews by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/9707
* fix: enable workspace background context menu in beginner mode by @Himani78116 in https://github.com/sugarlabs/musicblocks/pull/9728
* fix(rhythm): restart the Skip notes count for each clamp by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9750
* fix(singer): shift interval and chord notes only once by @netram75 in https://github.com/sugarlabs/musicblocks/pull/9748
* fix(musicutils): fix scale degree undefined suffix (Fixes #9705) by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/9708
* refactor(graphics): centralize matrix row registration in Phrase Maker by @uday-2304 in https://github.com/sugarlabs/musicblocks/pull/9577
* fix: reject invalid octave ratios by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/9754
* fix(logo): prevent clamp signals double dispatch (Fixes #9756) by @riteshvish02 in https://github.com/sugarlabs/musicblocks/pull/9757
* fix(intervals): clean up orphan pitches and restore state in measure interval by @riteshvish02 in https://github.com/sugarlabs/musicblocks/pull/9740
* perf: skip redundant cache redraws when hiding blocks by @Piyushrathoree in https://github.com/sugarlabs/musicblocks/pull/9598
* fix: release temporary Statistics charts by @Piyushrathoree in https://github.com/sugarlabs/musicblocks/pull/9672
* fix(rhythm): reject non-finite dot values by @priyanshuuu777 in https://github.com/sugarlabs/musicblocks/pull/9727
* fix(musicutils-pitch): support lowercase notes in getNumber (#9790) by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/9791
* fix(pitchstaircase): guard save against empty stairs (Fixes #9782) by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/9783
* fix(intervals): remove duplicate pitches before building modes by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/9780
* fix(musicutils): give every note a solfege in the Pitch Converter by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9778
* fix: scope audio effect cleanup listeners by block id by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/9787
* fix(project): refresh tab title after file import by @Sumanthvu in https://github.com/sugarlabs/musicblocks/pull/9718
* fix(musicutils): handle interval aliases like octave (Fixes #9603) by @anugrah55 in https://github.com/sugarlabs/musicblocks/pull/9604
* fix: add measure bar line support to ABC export by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/9631
* fix(planet): prevent stale workspace after project deletion by @priyanshuuu777 in https://github.com/sugarlabs/musicblocks/pull/9636
* fix: play numbers with accidentals as scale degrees by @abhiraj75 in https://github.com/sugarlabs/musicblocks/pull/9763
* fix(mxml-parser): import drum kits named by other programs as their own drums by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/9644
* fix(blocks): resize two-arg blocks for compound inputs (Fixes #9563) by @aarav-pathak in https://github.com/sugarlabs/musicblocks/pull/9587
* fix(help): regenerate empty and cut-off translated help images by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9541
* fix(turtleactions): parse multi-digit and negative octaves in stepPitch by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/9545
* fix(git): retry with a short suffix when a repo name is taken by @vedant21-oss in https://github.com/sugarlabs/musicblocks/pull/9837
* refactor(synth): centralize instrument volume calibration by @uday-2304 in https://github.com/sugarlabs/musicblocks/pull/9600
* fix(grid): keep staff accidentals aligned with menu by @titanstride in https://github.com/sugarlabs/musicblocks/pull/9582
* fix(journal): reposition Explorer Journal dynamically on toolbar toggle (Fixes #9833) by @Ashu-213 in https://github.com/sugarlabs/musicblocks/pull/9835
* fix: resolve lowercase double accidentals by @Shubham-Padkonde in https://github.com/sugarlabs/musicblocks/pull/9840
* fix: prevent overflow when accumulating MusicXML ties by @Shubham-Padkonde in https://github.com/sugarlabs/musicblocks/pull/9850
* fix: cap repeat expansion in practice lesson checks by @akshat-lakhera in https://github.com/sugarlabs/musicblocks/pull/9772
* feat(mxml): wire MusicXML import into the Load menu, part 4 of 4 by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/9434
* fix: preserve ABC header tempo and beat unit by @Shubham-Padkonde in https://github.com/sugarlabs/musicblocks/pull/9854
* fix(musicutils): keep the octave when B/C accidentals cross over by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9766
* fix(timbre): preserve filter frequency when switching panels by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/9653
* fix(abc): start each voice in its starting key, not the key it ends in by @vidhisingh24 in https://github.com/sugarlabs/musicblocks/pull/9845
* fix(planet): keep report target after viewer switch by @titanstride in https://github.com/sugarlabs/musicblocks/pull/9570
* fix(planet): keep the open project when duplicating another one by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/9838
* fix(planet): preserve projects during migration by @titanstride in https://github.com/sugarlabs/musicblocks/pull/9573
* ci(release): keep the release body under GitHub's 125k limit by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/9866
* fix(ensemble): rename only the selected mouse in legacy projects by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/9870
* fix(musicutils): fall back to computed octave on NaN in calcOctave (Fixes #9576) by @tushaar-05 in https://github.com/sugarlabs/musicblocks/pull/9579
* fix(practice): award Key Namer only when two keys have their own names by @anshuman83-40 in https://github.com/sugarlabs/musicblocks/pull/9771
* fix(tuner): detect low notes and stop reading sharp (Fixes #9855) by @shubhamrai9122-creator in https://github.com/sugarlabs/musicblocks/pull/9856
* fix(musicutils): return null safely for empty and non-string input in getOscillatorTypes by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/9881
* perf(utils): remove dead string and cache kana preference in _() by @xtroon in https://github.com/sugarlabs/musicblocks/pull/9803
* fix(widgets): make AI widgets reliable after live testing by @MostlyKIGuess in https://github.com/sugarlabs/musicblocks/pull/9868
* fix: preserve nested volume clamp cleanup ownership by @Abhishek-Sonje in https://github.com/sugarlabs/musicblocks/pull/9710
* fix(painter): start a new path for each Bezier curve (Fixes #9873) by @netram75 in https://github.com/sugarlabs/musicblocks/pull/9875
* perf: throttle global mousemove and touchmove event listeners with requestAnimationFrame by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/9121
* fix(musicutils): resolve voice name by identifier in getVoiceName by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/9753
* feat(chord-builder): add Chord Progression Builder widget and blocks by @uday-2304 in https://github.com/sugarlabs/musicblocks/pull/9416
* fix: preserve arguments and FIFO queue in step debugger by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/9812
* docs: correct keyboard shortcuts table (Related to #9722) by @ryaan2026 in https://github.com/sugarlabs/musicblocks/pull/9724
* fix(musicutils): resolve double accidentals in solfege pitches by @notstanzinn in https://github.com/sugarlabs/musicblocks/pull/9789
* ci: prevent stale PR timer resets by @severe77 in https://github.com/sugarlabs/musicblocks/pull/9083
* fix: prevent invalid note values in getNotesPlayed by @severe77 in https://github.com/sugarlabs/musicblocks/pull/9884
* refactor(singer): isolate note effect resolution from playback by @uday-2304 in https://github.com/sugarlabs/musicblocks/pull/9874
* fix(widgets): keep maximized windows within responsive layout by @jaydeep83721-dev in https://github.com/sugarlabs/musicblocks/pull/9729
* feat(ui/ux): improve sidebar navigation accessibility while scrolling on larger screens by @JawaharDinakaran in https://github.com/sugarlabs/musicblocks/pull/9685
* fix(musicutils): guard keySignature and mode utilities on non-string inputs by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/9902
* fix(meterblocks): report missing action name in diagnostics by @priyanshuuu777 in https://github.com/sugarlabs/musicblocks/pull/9903
* fix: make turtle blink cancellation effective by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/9427
* fix: preserve ABC tuplet durations by @Shubham-Padkonde in https://github.com/sugarlabs/musicblocks/pull/9852
* fix(git): give non-latin project names their own repo name by @vedant21-oss in https://github.com/sugarlabs/musicblocks/pull/9668
* fix(planet): suggest tags in the publish dialog again by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/9801
* fix(exporters): format negative octaves in ABC and LilyPond (Fixes #9815) by @riteshvish02 in https://github.com/sugarlabs/musicblocks/pull/9816
* chore(deps): update overrides for security advisories and app-builder-lib by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/9885
* perf: optimize toFraction and rationalToFraction with continued fraction expansion by @xtroon in https://github.com/sugarlabs/musicblocks/pull/9859
* fix(logo): initialize _MAX_ITERATIONS before _iterationBudget by @Sumit1080 in https://github.com/sugarlabs/musicblocks/pull/9904
* fix(singer): restore pen state after counting notes by @uday-2304 in https://github.com/sugarlabs/musicblocks/pull/9890
* fix(turtleactions): isolate nested pitch clamp listeners by @aarav-pathak in https://github.com/sugarlabs/musicblocks/pull/9894
* fix: reject unsupported input types in formatSeconds by @ptr25 in https://github.com/sugarlabs/musicblocks/pull/9814
* fix(painter): keep scroll xy inside the scroll buffer (Fixes #9910) by @anugrah55 in https://github.com/sugarlabs/musicblocks/pull/9911
* fix(status): move Status Matrix data rows into tbody by @priyanshuuu777 in https://github.com/sugarlabs/musicblocks/pull/9871
* fix(phrasemaker): handle empty clamp in block mapping by @priyanshuuu777 in https://github.com/sugarlabs/musicblocks/pull/9906
* perf(musicutils): optimize numberToPitchSharp and frequencyToPitch in constant time by @xtroon in https://github.com/sugarlabs/musicblocks/pull/9912
* fix(utils): prevent TypeError on nested missing properties in format by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/9883
* feat(examples): add 19-EDO counterpoint and just polyrhythm projects by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/9872
* fix: update video capture target on reuse by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/9917
* perf: reuse ancestor roots when building the edge-scroll cache by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/9893
* fix(status): document noteBeatValue duration fraction and fix test mocks (Related to #9886) by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/9889
* fix: route setSynthVolume preview to target turtle (Fixes #9683) by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/9684
* fix(blocks): keep merged event and beat blocks on their own action by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/9751
* fix(mxml-parser): import a cue note as a rest by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/9642
* test(meter): document default strong beats with on weak beat (#9806) by @Ashu-213 in https://github.com/sugarlabs/musicblocks/pull/9809
* fix: restore saved widget window position instead of centering by @shivv23 in https://github.com/sugarlabs/musicblocks/pull/9738
* feat(docs): sync Guide theme with app theme by @shivv23 in https://github.com/sugarlabs/musicblocks/pull/9860
* fix(intervals): read hertz and cents notes in interval blocks by @riteshvish02 in https://github.com/sugarlabs/musicblocks/pull/9734
* fix(midi): export notes with cents or set in hertz (Fixes #9817) by @riteshvish02 in https://github.com/sugarlabs/musicblocks/pull/9818
* feat(status): show the harmony sounding across mice by @riteshvish02 in https://github.com/sugarlabs/musicblocks/pull/9715
* fix(utils): handle non-finite inputs in mixedNumber() by @priyanshuuu777 in https://github.com/sugarlabs/musicblocks/pull/9925
* fix(sampler): accept common WAV media types by @titanstride in https://github.com/sugarlabs/musicblocks/pull/9592
* fix(musicutils): guard filter and invert mode lookups (Fixes #9896) by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/9897
* fix(musicutils): spell pentatonic scales with their key's accidentals by @rupeshkumar92a-arch in https://github.com/sugarlabs/musicblocks/pull/9928
* fix(lilypond): parse signed octaves and select bass_8 for sub-bass notes by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/9923
* fix(musicutils): use the current custom mode pattern in getModePattern by @vedant21-oss in https://github.com/sugarlabs/musicblocks/pull/9648
* fix: halt flow execution on return and standardize calculate return by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/9888
* fix(modewidget): read an imported .scl mode on its own EDO, not the finest that fits by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/9615
* fix(painter): keep wrapped forward moves linear and bounded by @aakarshitv in https://github.com/sugarlabs/musicblocks/pull/9862
* test(cypress): add E2E test suite for Timbre widget by @Sumanthvu in https://github.com/sugarlabs/musicblocks/pull/9622
* fix(help): restore tour icon visibility in dark mode by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/9951
* perf(blocks): batch workspace display ordering by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/9945
* docs(lilypond): fix the image paths in the LilyPond README (Fixes #9946) by @anugrah55 in https://github.com/sugarlabs/musicblocks/pull/9947
* test: add unit test coverage for isClampBlock and logo critical gaps by @Sumit1080 in https://github.com/sugarlabs/musicblocks/pull/9938
* fix(chordbuilder): export empty beats as rests by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/9949
* fix(generate-tests): escape Unicode line terminators in generated test comments by @xtroon in https://github.com/sugarlabs/musicblocks/pull/9863
* fix(blocks): restore vertical centering for block labels on expanded … by @youngoat911 in https://github.com/sugarlabs/musicblocks/pull/9901
* fix(widgets): isolate each Music Keyboard block into its own widget instance by @Bhavesh-More in https://github.com/sugarlabs/musicblocks/pull/9522
* fix(blocks): fall back to default label on empty or invalid audiofile… by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/9741
* fix(lilypond): leave out a slur or hairpin that covers a single note by @UtkarshAnandd in https://github.com/sugarlabs/musicblocks/pull/9820
* fix: suspended audio context warning when playing a project by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/9773
* fix(turtles): reindex companion references after removal by @severe77 in https://github.com/sugarlabs/musicblocks/pull/9952
* fix(pitch): resolve double accidentals in solfege names by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/9779
* chore(deps): bump i18next-http-backend from 4.0.2 to 4.0.4 by @dependabot[bot] in https://github.com/sugarlabs/musicblocks/pull/9919
* chore(deps-dev): bump systeminformation from 5.31.17 to 5.33.18 by @dependabot[bot] in https://github.com/sugarlabs/musicblocks/pull/9920
* fix(mxml-parser): import a <forward> as a rest of its length by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/9697
* fix(musicutils): resolve noise name by display name in getNoiseName by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/9834
* fix: save all tempo rows before widget closes by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/9918
* fix(turtle): guard decorationBitmap in resizeDecoration (Fixes #9599) by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/9895
* fix(deps): get CI installing again and patch decode-uri-component by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/9956
* fix(flow): return duplicate factor from DuplicateFactorBlock.arg() by @priyanshuuu777 in https://github.com/sugarlabs/musicblocks/pull/9935
* fix(musicutils): store the bebop scale's steps from the tonic up (Fixes #9959) by @shubhamrai9122-creator in https://github.com/sugarlabs/musicblocks/pull/9961
* fix(musickeyboard): keep pitch edits in sync with keys and recordings by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/9325
* fix(abc-parser): import every note of a chord by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/9799
* fix(widgets): enable Enter and Space activation on window controls by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/9960
* fix(arpeggio): parse negative and multi-digit octaves by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/9966
* chore(project): remove stale matrixData export handling by @jaydeep83721-dev in https://github.com/sugarlabs/musicblocks/pull/9963
* fix(toolbar): close help dropdown when selecting a menu option by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/9954
* fix(musickeyboard): avoid empty actions at 50-note boundaries by @severe77 in https://github.com/sugarlabs/musicblocks/pull/9968
* fix(meter-actions): handle companion turtle index zero by @severe77 in https://github.com/sugarlabs/musicblocks/pull/9969
* fix(abc): play voices on one staff together by @titanstride in https://github.com/sugarlabs/musicblocks/pull/9610
* fix(mxml): bound decimal tie accumulation by @jaydeep83721-dev in https://github.com/sugarlabs/musicblocks/pull/9898
* fix(pwa): register the service worker in production and load the page network-first by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/9955
* fix(midi): keep overlapping notes in separate voices by @titanstride in https://github.com/sugarlabs/musicblocks/pull/9625
* fix(js-export): validate floor tom and bass drum by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/9972
* fix(recorder): recover from startup failures by @severe77 in https://github.com/sugarlabs/musicblocks/pull/9970
* fix(modewidget): enable keyboard activation for mode controls by @Sumanthvu in https://github.com/sugarlabs/musicblocks/pull/9974
* fix(volume): resolve typed synth display names in getSynthVolume by @Pyara-Singh in https://github.com/sugarlabs/musicblocks/pull/9547
* perf(mxml): cache instrument lookups when parsing unpitched notes by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/9973
* perf(logo): eliminate tail recursion and pool interpreter step queue items by @xtroon in https://github.com/sugarlabs/musicblocks/pull/9979
* fix(pitchstaircase): stop playback before removing stairs by @Sumanthvu in https://github.com/sugarlabs/musicblocks/pull/9984
* docs(lilypond): update the README for record notation and current installers (Fixes #9982) by @anugrah55 in https://github.com/sugarlabs/musicblocks/pull/9983
* test(cypress): add E2E test suite for Arpeggio widget by @Sumanthvu in https://github.com/sugarlabs/musicblocks/pull/9588
* fix(deps): bump follow-redirects override to 1.16.2 by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/10000
* fix(widgets): recover when a widget fails or is late to load by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/9759
* ci: build the container image and smoke-test it by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/8718
* fix(ensemble): guard getTargetTurtle against null and undefined inputs by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/9987
* ci: process historical PRs in stale workflow by @severe77 in https://github.com/sugarlabs/musicblocks/pull/9962
* fix(musicutils): guard mode and pitch utilities against nullish and non-string inputs by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/9913
* fix(planet): limit tags shown on planet project cards by @whyankush07 in https://github.com/sugarlabs/musicblocks/pull/9908
* fix(planet): use server like count in Global Planet by @whyankush07 in https://github.com/sugarlabs/musicblocks/pull/9808
* fix: prevent project viewer actions from overlapping by @jaydeep83721-dev in https://github.com/sugarlabs/musicblocks/pull/9315
* fix(chordbuilder): terminate chord clamps with hidden cap blocks and chain sequential flow by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/9985
* fix(pitchslider): export canonical newnote block stack (Fixes #9995) by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/9996
* refactor(musickeyboard): move playback and input to modules, fix octave, MIDI and tempo bugs by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/10019
* fix(turtle): restore turtle visibility when Stop clears blink timers by @sahilphad07-sudo in https://github.com/sugarlabs/musicblocks/pull/9736
* refactor(meterwidget): split the Meter widget into five modules by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9999
* fix(timbre): prevent unhandled error and desync in vibrato playback by @notstanzinn in https://github.com/sugarlabs/musicblocks/pull/9989
* fix(abc-parser): import key and meter changes inside a tune by @vidhisingh24 in https://github.com/sugarlabs/musicblocks/pull/10026
* perf(widgets): optimize stylePhraseMaker DOM queries and prevent layout thrashing by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/10027
* refactor(reflection): split the Reflection widget into seven modules by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9761
* fix(journal): refuse a blank Save Edit in the Explorer Journal by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/10035
* docs: add Area Approver for Release, Security & Infrastructure by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/10021
* fix(musicutils): spell blues scales with a flattened blue note by @rupeshkumar92a-arch in https://github.com/sugarlabs/musicblocks/pull/9932
* test(meter): cover weak beat dispatch across meter changes by @jaydeep83721-dev in https://github.com/sugarlabs/musicblocks/pull/9997
* fix(practice): award changed octave badges only when a note moves by @anshuman83-40 in https://github.com/sugarlabs/musicblocks/pull/10047
* fix(abc): warn when Hertz pitches are rounded on export by @Pyara-Singh in https://github.com/sugarlabs/musicblocks/pull/10007
* fix(painter): close active SVG path and update canvas styles in doSetPenAlpha by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/10017
* docs: repair broken image paths in the Portuguese guide by @simransingh7396-dev in https://github.com/sugarlabs/musicblocks/pull/10014
* fix(singer): prevent accumulating delta corruption in nested inversions by @Sumit1080 in https://github.com/sugarlabs/musicblocks/pull/9967
* fix(musickeyboard): restore piano key pressing animation (Fixes #10015) by @Bhavesh-More in https://github.com/sugarlabs/musicblocks/pull/10018
* fix: floor fractional nth turtle indexes by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/10065
* fix: return values from legacy ensemble reporters by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/10064
* fix(chordbuilder): show the bar count in use in the Bars box (Fixes #10055) by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/10056
* fix(phrasemaker): play every note of a chord, not just the first four by @Sahilbasu5101 in https://github.com/sugarlabs/musicblocks/pull/10050
* feat(musicutils): add the major and minor bebop scales by @shubhamrai9122-creator in https://github.com/sugarlabs/musicblocks/pull/10054
* fix(flow): safely handle non-finite Duplicate factor (#9781) by @Ashu-213 in https://github.com/sugarlabs/musicblocks/pull/9784
* fix(logo): handle companion turtle index zero when stopping turtles by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/10010
* fix(blocks): handle companion turtle index zero in sendStackToTrash by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/10013
* fix(tempo): handle invalid BPM values by @severe77 in https://github.com/sugarlabs/musicblocks/pull/10070
* fix(logo): cap the barlines a note is split at in notation by @aakarshitv in https://github.com/sugarlabs/musicblocks/pull/10040
* fix(aiwidget): generate blocks with the shared ABC importer by @vidhisingh24 in https://github.com/sugarlabs/musicblocks/pull/10087
* fix(chordbuilder): resolve false octave leaps for enharmonics (Fixes #10004) by @aarav-pathak in https://github.com/sugarlabs/musicblocks/pull/10005
* fix(midi): keep the pitch of a note that also plays a drum by @vidhisingh24 in https://github.com/sugarlabs/musicblocks/pull/9788
* fix(rhythmruler): preserve rest durations when saving rhythms by @Eshiv-Pandey in https://github.com/sugarlabs/musicblocks/pull/10092
* fix(recorder): disconnect the canvas recording audio node when it stops by @vedant21-oss in https://github.com/sugarlabs/musicblocks/pull/10091
* fix(planet): handle already-parsed project data in Publisher by @priyanshuuu777 in https://github.com/sugarlabs/musicblocks/pull/10068
* i18n(planet): add 'show all tags' string and wire it into the planet tag-toggle label by @whyankush07 in https://github.com/sugarlabs/musicblocks/pull/10039
* fix(musicutils): handle C♭ and F♭ scales correctly in non-12 EDO by @priyanshuuu777 in https://github.com/sugarlabs/musicblocks/pull/10058
* fix(js-export): validate swing() against its own constraints by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/10114
* fix(rhythmruler): resolve activity scoping and decompose repeated fractions (Fixes #9991) by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/9992
* fix(planet): keep share popup within viewport by @jaydeep83721-dev in https://github.com/sugarlabs/musicblocks/pull/9701
* fix(abc, lilypond): write tuplets they cannot express as plain notes (Fixes #9512) by @anugrah55 in https://github.com/sugarlabs/musicblocks/pull/10083
* feat(search): add close button and Escape key support to search widget by @Sumit1080 in https://github.com/sugarlabs/musicblocks/pull/10033
* fix(musicutils): normalize ASCII accidentals in getSolfege by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/10073
* fix: stop numberToPitch hanging on non-finite pitch numbers by @sanchit955 in https://github.com/sugarlabs/musicblocks/pull/10045
* test: increase test coverage for themebox.js by @sarthak0116 in https://github.com/sugarlabs/musicblocks/pull/9190
* test(cypress): cover Pitch-Drum Matrix interactions and lifecycle by @Sumanthvu in https://github.com/sugarlabs/musicblocks/pull/9702
* fix(meter): notate the clamped tempo that plays, not the raw bpm by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/10105
* fix: preserve tie state across nested clamps by @priyanshuuu777 in https://github.com/sugarlabs/musicblocks/pull/10030
* fix(intervals): name intervals that cross a C correctly by @riteshvish02 in https://github.com/sugarlabs/musicblocks/pull/10077
* fix(git): keep saved moments on the open project by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/9767
* fix(turtleactions): isolate nested interval clamp listeners (Fixes #10097) by @aarav-pathak in https://github.com/sugarlabs/musicblocks/pull/10098
* test(rhythmruler): mock activity.textMsg in tuplets merge rest test by @whyankush07 in https://github.com/sugarlabs/musicblocks/pull/10134
* fix(musicutils): stop generateNoteNames hanging on non-finite EDO by @sanchit955 in https://github.com/sugarlabs/musicblocks/pull/10062
* fix(pitchdrummatrix): save selected cells with the project by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/10135
* docs: describe the coverage-delta check, not removed thresholds (Fixes #9942) by @anugrah55 in https://github.com/sugarlabs/musicblocks/pull/9943
* feat(widgets): one-box AI debugger with Do it for me and borrowing by @MostlyKIGuess in https://github.com/sugarlabs/musicblocks/pull/10155
* docs: update mode widget section in English widgets guide by @ItsAbir005 in https://github.com/sugarlabs/musicblocks/pull/10069
* fix(search): prevent inherited cache lookup errors (Related to #10113) by @SuspiciousChip in https://github.com/sugarlabs/musicblocks/pull/10116
* fix(widgets): preserve and restore window dimensions on rollup and unroll by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/10109
* test(cypress): add E2E test suite for Chord Builder widget by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/9990
* fix(utils): enhance keyboard navigation and ARIA in createSharePopup by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/10108
* feat(mathutils): add doClamp, doLerp, doMap, doGcd, and doLcm utilities by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/9844
* fix(musicutils): point drum and noise icon fallbacks at real files by @simransingh7396-dev in https://github.com/sugarlabs/musicblocks/pull/10150
* fix(dict): read the note being built for "pitch number" by @vidhisingh24 in https://github.com/sugarlabs/musicblocks/pull/10154
* chore: remove debug console statements from p5-sound-adapter.js by @rupeshkumar92a-arch in https://github.com/sugarlabs/musicblocks/pull/10156
* fix(ai): reject ABC input without musical events by @Pyara-Singh in https://github.com/sugarlabs/musicblocks/pull/10145
* fix(musicutils): match localized drum names case-insensitively by @jaydeep83721-dev in https://github.com/sugarlabs/musicblocks/pull/10151
* feat(mxml): import compressed MusicXML files by @shivv23 in https://github.com/sugarlabs/musicblocks/pull/10111
* fix(js-export): spell mixolydian correctly in setKey's modes by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/10146
* fix(js-export): keep the flow argument in invert() by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/10139
* fix(blocks): guard heap and dictionary blocks against prototype pollution by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/10166
* fix(pitchslider): refresh open sliders when rerunning blocks by @Sumanthvu in https://github.com/sugarlabs/musicblocks/pull/10112
* fix(meter): isolate nested tempo and drift clamp listeners (Fixes #10159) by @aarav-pathak in https://github.com/sugarlabs/musicblocks/pull/10161
* fix(flow): stop While and Until loops executing body on exit condition by @coder-Yash886 in https://github.com/sugarlabs/musicblocks/pull/10081
* fix(ToneActions): guard against null instrument in setTimbre by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/10129
* fix(utils-logic): reject NaN and non-finite values in rationalSum by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/10125
* fix(drum-actions): resolve drum URLs in setDrum by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/10131
* test(cypress): cover Sampler upload and tuned sample saving by @Sumanthvu in https://github.com/sugarlabs/musicblocks/pull/9755
* test(blocks): make queued-load failure tests deterministic by @Sumanthvu in https://github.com/sugarlabs/musicblocks/pull/9634
* fix(abc-parser): load imported blocks in id order (Fixes #10136) by @anugrah55 in https://github.com/sugarlabs/musicblocks/pull/10137
* fix: run named blocks by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/9196
* fix(widgets): enhance keyboard navigation and ARIA in PluginDialog by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/10184
* fix(widgets): prevent TempoWindow teardown failure when timer manager is unavailable by @priyanshuuu777 in https://github.com/sugarlabs/musicblocks/pull/10043
* fix(utils): enhance keyboard navigation and ARIA in MBDialog by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/10185
* fix(tone): play the innermost instrument when nested blocks reuse one by @riteshvish02 in https://github.com/sugarlabs/musicblocks/pull/10163
* fix(rhythmruler): resolve drum name safely during tap count-off by @xtroon in https://github.com/sugarlabs/musicblocks/pull/10179
* fix: preserve cursor navigation in palette search by @SuspiciousChip in https://github.com/sugarlabs/musicblocks/pull/10118
* fix(chordbuilder): keep added chords visible in the grid by @Sumanthvu in https://github.com/sugarlabs/musicblocks/pull/10202
* fix: correct arpeggio hover highlight by @samyak-jain-dev in https://github.com/sugarlabs/musicblocks/pull/10053
* test(js-export): extend round-trip conformance coverage by @sarthak0116 in https://github.com/sugarlabs/musicblocks/pull/10071
* fix(rhythm): keep neighbor beat arrays in sync when the note value is too large by @kritikhatri in https://github.com/sugarlabs/musicblocks/pull/10210
* docs(guide): fix the js-export sample paths in the Beyond Music Blocks page by @marekl11 in https://github.com/sugarlabs/musicblocks/pull/10082
* feat(status): show parallel fifths and octaves in the Harmony row by @riteshvish02 in https://github.com/sugarlabs/musicblocks/pull/10158
* fix(singer): read active neighbor interval with last() by @uvv-01 in https://github.com/sugarlabs/musicblocks/pull/10216
* docs: fix typos and broken references in documentation and guides by @ItsAbir005 in https://github.com/sugarlabs/musicblocks/pull/10220
* fix(program): handle localized names and non-string in open palette (#10042) by @Ashu-213 in https://github.com/sugarlabs/musicblocks/pull/10048
* fix(turtle): prevent start block turtle avatar position jump on zoom by @xtroon in https://github.com/sugarlabs/musicblocks/pull/10217
* fix: preserve replacement tokens in empty search messages by @SuspiciousChip in https://github.com/sugarlabs/musicblocks/pull/10223
* fix(utils): throw DivByZeroError and NanError in MathUtility.doPower (Fixes #10177) by @Ashu-213 in https://github.com/sugarlabs/musicblocks/pull/10178
* fix(rhythmruler): preserve tied cells on long press by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/10227
* feat(viewport): improve viewport culling and grid management for blocks by @feastyr69 in https://github.com/sugarlabs/musicblocks/pull/10147
* fix(synth): make "save as wav" actually save a wav file by @vedant21-oss in https://github.com/sugarlabs/musicblocks/pull/10122
* fix(block): guard empty pitch and interval slots during collapse by @Sumit1080 in https://github.com/sugarlabs/musicblocks/pull/10152
* fix(musicutils): handle non-string input safely in getInvertMode (#10174) by @Ashu-213 in https://github.com/sugarlabs/musicblocks/pull/10176
* test(planet): add unit tests for NetworkMonitor by @xtroon in https://github.com/sugarlabs/musicblocks/pull/10148
* docs: fix outdated setup instructions and links by @youngoat911 in https://github.com/sugarlabs/musicblocks/pull/10204
* docs: clarify pull request template requirements by @IamShreshth in https://github.com/sugarlabs/musicblocks/pull/10233
* test(cypress): prevent editor search navigation hangs by @Sumanthvu in https://github.com/sugarlabs/musicblocks/pull/10273
* fix(mxml): import in-score tempo changes by @Pyara-Singh in https://github.com/sugarlabs/musicblocks/pull/10182
* fix(blocks): fall back to 392 Hz for a NaN pitch input by @sanchit955 in https://github.com/sugarlabs/musicblocks/pull/10246
* fix(pitch): read the inner note for "pitch number" (Fixes #10196) by @vidhisingh24 in https://github.com/sugarlabs/musicblocks/pull/10197
* test(saveinterface): safely spy on console.debug in afterSaveLilypondPDF by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/10037
* fix(musicutils): treat E♯ and F♭ as letter names, not solfege by @itsnjstyle27 in https://github.com/sugarlabs/musicblocks/pull/10250
* fix(phrasemaker): hide Export only in beginner mode by @Siddhanthguptaa in https://github.com/sugarlabs/musicblocks/pull/10260
* fix(planet): keep mobile planet search visible when clearing query by @whyankush07 in https://github.com/sugarlabs/musicblocks/pull/10173
* feat: support timewise MusicXML imports by @shivv23 in https://github.com/sugarlabs/musicblocks/pull/10191
* fix(musickeyboard): round notes to eighths for new beginner-mode users by @Siddhanthguptaa in https://github.com/sugarlabs/musicblocks/pull/10267
* fix(midi): give each instrument its own MIDI channel by @vidhisingh24 in https://github.com/sugarlabs/musicblocks/pull/10095
* fix(utils): coerce key before reserved-name check in isUnsafeObjectKey by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/10264
* fix(dict): coerce dictionary and key names in DictActions by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/10266
* perf: cache project thumbnail to avoid rebuilding on every save by @whyankush07 in https://github.com/sugarlabs/musicblocks/pull/10133
* feat: show accurate four-way off-screen block indicators by @Shafiya07 in https://github.com/sugarlabs/musicblocks/pull/10084
* fix: align auxiliary toolbar controls by @Shafiya07 in https://github.com/sugarlabs/musicblocks/pull/10274
* fix(planet): correct dead css selector for planet mobile search header by @whyankush07 in https://github.com/sugarlabs/musicblocks/pull/10249
* fix(mathutils): throw NanError for power of negative base with fractional exponent by @Sumit1080 in https://github.com/sugarlabs/musicblocks/pull/10262
* test(turtledefs): add extensive unit test coverage for palette configuration and lifecycles by @Sumit1080 in https://github.com/sugarlabs/musicblocks/pull/10221
* test(turtles): cover the turtle list, the stage view, and the accessors by @netram75 in https://github.com/sugarlabs/musicblocks/pull/8508
* fix(ai-markdown): keep * in AI chat link addresses by @Siddhanthguptaa in https://github.com/sugarlabs/musicblocks/pull/10252
* fix: add collapse label for chord progression widget by @IamShreshth in https://github.com/sugarlabs/musicblocks/pull/10245
* feat(mxml): import common dynamic markings by @Pyara-Singh in https://github.com/sugarlabs/musicblocks/pull/10206
* fix(midi): retain all drums in a note by @titanstride in https://github.com/sugarlabs/musicblocks/pull/9607
* chore: remove debug console statements from themebox.js by @krishbuilds01 in https://github.com/sugarlabs/musicblocks/pull/10261
* fix(blocks): keep sample and image data when copying stacks by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/10020
* fix(project): reject files that are not Music Blocks projects by @BarbieRajput in https://github.com/sugarlabs/musicblocks/pull/10238
* fix(notation): export every drum in a Note by @BarbieRajput in https://github.com/sugarlabs/musicblocks/pull/10235
* fix: support touch dragging for floating widget windows by @rish106-hub in https://github.com/sugarlabs/musicblocks/pull/7778
* fix(flow): safely splice duplicate wait-for requeues without dropping trailing queue items by @Kunal241207 in https://github.com/sugarlabs/musicblocks/pull/10281
* fix(musicutils): stop reducedFraction recursing on non-finite note values by @sanchit955 in https://github.com/sugarlabs/musicblocks/pull/10141
* fix(js-export): handle blocks without protoblock by @Sumit1080 in https://github.com/sugarlabs/musicblocks/pull/8911
* fix(rhythm): show a clear error for a zero or negative multiply note value by @kritikhatri in https://github.com/sugarlabs/musicblocks/pull/10290
* fix(i18n): set the page lang to the language shown by @Siddhanthguptaa in https://github.com/sugarlabs/musicblocks/pull/10293
* fix(rhythmruler): enforce minimum subdivision bound and safe icon replacement by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/10253
* fix(export): reset MIDI running state and cursor when no start blocks by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/10259
* fix(pitch): catch NoArgError as Error object in number to pitch and octave blocks by @coder-Yash886 in https://github.com/sugarlabs/musicblocks/pull/10300
* fix(blocks): add null-safety guards for status matrix parent block access by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/10255
* test(musicutils): assert nthDegreeToPitch for fibonacci degrees 1 and 6 by @sahilphad07-sudo in https://github.com/sugarlabs/musicblocks/pull/10292
* feat(blocks): add actionable validation feedback on project load (#10256) by @uvv-01 in https://github.com/sugarlabs/musicblocks/pull/10258
* feat(status): show consonance and hidden fifths in the Harmony row by @riteshvish02 in https://github.com/sugarlabs/musicblocks/pull/10215
* fix(sensors): read the pixel under the mouse for red, green and blue by @vidhisingh24 in https://github.com/sugarlabs/musicblocks/pull/10271
* fix(turtleactions): handle case and whitespace in drum and noise lookups (#10224) by @Ashu-213 in https://github.com/sugarlabs/musicblocks/pull/10226
* fix(turtle): escape Show text in the SVG output (Fixes #10275) by @netram75 in https://github.com/sugarlabs/musicblocks/pull/10277
* fix(mxml): import repeat endings by @Pyara-Singh in https://github.com/sugarlabs/musicblocks/pull/10195
* fix(ensemble): stop the named mouse instead of the caller by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/10171
* fix(tempo): send arrow keys to the selected row by @BarbieRajput in https://github.com/sugarlabs/musicblocks/pull/10241
* chore: i18n update by @walterbender in https://github.com/sugarlabs/musicblocks/pull/10334
* chore(lint): ignore the usermanual submodule in ESLint and Prettier by @BarbieRajput in https://github.com/sugarlabs/musicblocks/pull/10286
* fix(html): replace non-standard amp-img with HTML5 img elements by @Mahesh-Nandigam in https://github.com/sugarlabs/musicblocks/pull/10301
* feat(mxml): import lyric verses and syllabic boundaries by @shivv23 in https://github.com/sugarlabs/musicblocks/pull/10038
* feat(planet): add project visibility toggle to local planet cards by @whyankush07 in https://github.com/sugarlabs/musicblocks/pull/10481
* chore: update Spanish (es) translations by @walterbender in https://github.com/sugarlabs/musicblocks/pull/10425
* i18n(git): make the time travel history panel translatable by @vedant21-oss in https://github.com/sugarlabs/musicblocks/pull/10396
* chore: update strings by @walterbender in https://github.com/sugarlabs/musicblocks/pull/10551
* fix(git): keep edits when save before restore fails by @titanstride in https://github.com/sugarlabs/musicblocks/pull/9657
* fix(widgets): sanitize frequency input and guard openWindows in pitch slider by @Sumit1080 in https://github.com/sugarlabs/musicblocks/pull/10305
* refactor(export): share notation state preparation by @uday-2304 in https://github.com/sugarlabs/musicblocks/pull/9926
* fix(docker): install only production dependencies in the image by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/10505
* docs: add Reviewer for Planet & Project Sharing by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/9413
* fix(deps): move sass and gulp-sass to devDependencies by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/10488
* ci(release): publish the release image to ghcr.io by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/10036
* fix(singer): cap scalar transposition steps so huge values cannot hang the tab by @sanchit955 in https://github.com/sugarlabs/musicblocks/pull/10336
* perf(planet): initialize tooltips only for new global cards by @whyankush07 in https://github.com/sugarlabs/musicblocks/pull/10280
* ci: add CodeRabbit checks for hidden code in executable config files by @Jetshree in https://github.com/sugarlabs/musicblocks/pull/10569
* fix(buildscale): spell seven-note modes by letter in 19 and 21 EDO (meantone) by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/10408
* feat(mxml-parser): import every note of a chord by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/9828
* fix(solfege): don't take a note with double accidentals for a syllable by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/10420
* fix(modewidget): point a ratio-based .scl file to the temperament widget by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/9922
* fix(midi): map microtonal notes to 12-EDO in MIDI export (Fixes #10423) by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/10452
* fix(heap): show the not-a-number error for a NaN heap index by @vedant21-oss in https://github.com/sugarlabs/musicblocks/pull/10189
* fix(sampler): give mic recording its own recorder so it can't break save as wav by @vedant21-oss in https://github.com/sugarlabs/musicblocks/pull/10329
* fix(volume): report a NaN volume or panning value instead of muting by @vedant21-oss in https://github.com/sugarlabs/musicblocks/pull/10468
* fix(rhythm): reject non-finite inputs in SkipNotesBlock by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/10318
* docs: fix spelling typos in user guide and developer docs by @ItsAbir005 in https://github.com/sugarlabs/musicblocks/pull/10484
* fix(deps): bump cypress to 15.21.2 for Chrome 158 (Fixes #10643) by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/10644
* fix(mxml): preserve key changes during import by @Pyara-Singh in https://github.com/sugarlabs/musicblocks/pull/10392
* fix(blocks): show clear errors for invalid swing, pickup and duplicate values by @kritikhatri in https://github.com/sugarlabs/musicblocks/pull/10324
* fix(planet): fix persistence of the current project selection by @whyankush07 in https://github.com/sugarlabs/musicblocks/pull/9769
* fix(blocks): restore connections on undo and redo by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/9813
* fix(meter): round floating-point precision in BPM error messages (Fixes #10491) by @Ashu-213 in https://github.com/sugarlabs/musicblocks/pull/10492
* feat(a11y): announce widget open/close for 10 more widgets by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/10363
* fix(volume): isolate nested volume clamp listeners (Fixes #10525) by @aarav-pathak in https://github.com/sugarlabs/musicblocks/pull/10526
* fix(chordbuilder): preserve grid alignment on remove and match tempo by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/10524
* fix(activity): wait for the project to load before running it by @vidhisingh24 in https://github.com/sugarlabs/musicblocks/pull/10374
* fix(project-manager): enable keyboard after a shared link loads by @vidhisingh24 in https://github.com/sugarlabs/musicblocks/pull/10394
* fix(temperament): play each temperament at its own octave ratio by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/9691
* feat(a11y): announce widget open/close for Sampler and Help by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/10365
* feat(a11y): announce open/close for JS Editor, AI, Debugger, Reflection by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/10379
* fix(save): make the Lilypond dialog close and work by keyboard by @Siddhanthguptaa in https://github.com/sugarlabs/musicblocks/pull/10330
* chore: remove debug console statements from project-manager.js by @krishbuilds01 in https://github.com/sugarlabs/musicblocks/pull/10574
* feat(mxml): import note-attached dynamics by @Pyara-Singh in https://github.com/sugarlabs/musicblocks/pull/10314
* fix(modewidget): cancel pending animations before undo by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/10368
* fix(practice): don't count default action names as renamed chunks by @anshuman83-40 in https://github.com/sugarlabs/musicblocks/pull/10578
* feat: add Diwali circular rangoli with four diyas composition by @xtroon in https://github.com/sugarlabs/musicblocks/pull/10384
* fix(rhythmruler): connect notes after repeated rests by @Eshiv-Pandey in https://github.com/sugarlabs/musicblocks/pull/10093
* docs: remove note shortcuts by @Himani78116 in https://github.com/sugarlabs/musicblocks/pull/10557
* fix(musickeyboard): preserve note order after division by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/10474
* ci: skip draft PRs and prevent duplicate stale comments by @severe77 in https://github.com/sugarlabs/musicblocks/pull/10066
* fix(turtle): guard startBlock collapseText during rename by @Sumit1080 in https://github.com/sugarlabs/musicblocks/pull/10331
* ci(e2e): switch Cypress E2E browser to electron to resolve Chrome 158 CDP crash by @Sumit1080 in https://github.com/sugarlabs/musicblocks/pull/10647
* test(modewidget): expect 12 EDO in the 0.5-cent .scl tolerance test by @Piyush0000 in https://github.com/sugarlabs/musicblocks/pull/10658
* feat(musicutils): add the augmented and Prometheus scales by @shubhamrai9122-creator in https://github.com/sugarlabs/musicblocks/pull/10637
* feat: add global error boundary by @Himani78116 in https://github.com/sugarlabs/musicblocks/pull/10371
* fix(trash): restore blocks to their original workspace positions by @samyak-jain-dev in https://github.com/sugarlabs/musicblocks/pull/10344
* fix(sampler): prevent waveform errors and recording leaks during teardown by @priyanshuuu777 in https://github.com/sugarlabs/musicblocks/pull/10418
* fix(musicutils): guard MUSICALMODES against prototype property access by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/10309
* fix(singer): calculate scalar distances beyond 100 steps (Fixes #10439) by @uvv-01 in https://github.com/sugarlabs/musicblocks/pull/10440
* fix(temperament): guard TEMPERAMENT against prototype property leakage by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/10310
* fix: restore Scala import and console budget checks by @SuspiciousChip in https://github.com/sugarlabs/musicblocks/pull/10710
* test: cover Twinkle Phrase Maker validation in PracticeValidator by @ArnabOPP in https://github.com/sugarlabs/musicblocks/pull/10510
* fix: let keyboard users collapse and expand blocks by @ArnabOPP in https://github.com/sugarlabs/musicblocks/pull/10516
* fix: skip invisible hidden blocks in the accessible block mirror by @ArnabOPP in https://github.com/sugarlabs/musicblocks/pull/10520
* fix(blocks): abort load cleanly on invalid project data without throwing by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/10338
* fix(logo): end the run when a block stops it on an error by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/10311
* docs: clarify Clear Screen behavior by @Himani78116 in https://github.com/sugarlabs/musicblocks/pull/10544
* fix(tempo): make tap-tempo canvas keyboard accessible by @shivv23 in https://github.com/sugarlabs/musicblocks/pull/10513
* feat(midi): keep source track names on import by @shivv23 in https://github.com/sugarlabs/musicblocks/pull/10543
* chore(deps): move the rest of the css build toolchain to devDependencies by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/10558
* i18n(git): make the track my project dialogs and toasts translatable by @vedant21-oss in https://github.com/sugarlabs/musicblocks/pull/10561
* test: exercise Scala import fallback at the tolerance boundary by @SuspiciousChip in https://github.com/sugarlabs/musicblocks/pull/10732
* fix(pitch): handle missing argument in semi-tone transpose block by @coder-Yash886 in https://github.com/sugarlabs/musicblocks/pull/10409
* fix(mxml): keep elided lyric syllables apart and hyphenate by the last one by @Arav-Arun in https://github.com/sugarlabs/musicblocks/pull/10586
* feat(a11y): fix stale aria-label on Timbre and AI Widget play buttons by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/10406
* fix(mxml): import metronome tempo markings by @Pyara-Singh in https://github.com/sugarlabs/musicblocks/pull/10317
* feat(a11y): fix missing/stale aria-label on 3 more Play/Stop buttons by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/10404
* feat(a11y): fix stale aria-label on 5 Play/Stop toggle buttons by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/10399
* docs: fix stale file and API references in contributor docs by @Siddhanthguptaa in https://github.com/sugarlabs/musicblocks/pull/10327
* build: consolidate Gulp configs and wire npm build script by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/10721
* fix(wheel): keep collapse, wrap and scroll items in sync on resize by @Siddhanthguptaa in https://github.com/sugarlabs/musicblocks/pull/10572
* fix: import staccato articulations from MusicXML by @IamShreshth in https://github.com/sugarlabs/musicblocks/pull/10633
* fix(abc): import staccato notes as staccato blocks by @anshurajbisoyi98-ctrl in https://github.com/sugarlabs/musicblocks/pull/10634
* fix(musicutils): spell a diminished 2nd on the next letter by @vikash2006-dot in https://github.com/sugarlabs/musicblocks/pull/10641
* fix: reset notation export flags and avoid LilyPond staging mutation by @notstanzinn in https://github.com/sugarlabs/musicblocks/pull/10663
* feat(planet): improve project discoverability with search by @jaydeep83721-dev in https://github.com/sugarlabs/musicblocks/pull/9461
* feat(examples): add kalimba project by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/10756
* fix: limit development server file watchers by @Sauvi72 in https://github.com/sugarlabs/musicblocks/pull/10568
* fix(volume): play the notes inside a crescendo of 0 by @Siddhanthguptaa in https://github.com/sugarlabs/musicblocks/pull/10381
* fix(boxes): reject prototype keys and read only own box properties (Related to #10431) by @sanchit955 in https://github.com/sugarlabs/musicblocks/pull/10432
* test(block): add regression test suite for unhighlightSelectedBlocks by @Sumit1080 in https://github.com/sugarlabs/musicblocks/pull/10397
* fix(ornament): reject subnormal note values in doNeighbor by @AnshikaGupta1602 in https://github.com/sugarlabs/musicblocks/pull/10657
* fix(actions): ignore non-finite values in setRegister (Related to #10645) by @sanchit955 in https://github.com/sugarlabs/musicblocks/pull/10646
* fix: announce block values in the accessible block label by @ArnabOPP in https://github.com/sugarlabs/musicblocks/pull/10519
* i18n(git): make the git tutorial translatable by @vedant21-oss in https://github.com/sugarlabs/musicblocks/pull/10682
* feat(planet): remember and show which project a remix came from by @vedant21-oss in https://github.com/sugarlabs/musicblocks/pull/10684
* fix(actions): cap meter beat count at 16 to stop Rhythm Ruler hangs by @sanchit955 in https://github.com/sugarlabs/musicblocks/pull/10486
* fix(midi): keep note volume as velocity in MIDI files by @vidhisingh24 in https://github.com/sugarlabs/musicblocks/pull/10372
* fix(pitch): handle non-finite inputs in NthModalPitchBlock and ScaleDegreeBlock by @ADITYASINGH1206 in https://github.com/sugarlabs/musicblocks/pull/10542
* fix(blocks): expand the first slot of LeftBlock arg blocks (Fixes #10727) by @nikhil-singh91 in https://github.com/sugarlabs/musicblocks/pull/10730
* fix(midi): map imported programs to voices by @Ethan4582 in https://github.com/sugarlabs/musicblocks/pull/10352
* feat(turtles): mute or solo a mouse from its Start block menu by @riteshvish02 in https://github.com/sugarlabs/musicblocks/pull/10187
* fix(pitch): un-transpose last note in stepPitch to prevent drift (#10181) by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/10183
* fix: resolve false positive in HTML project detection by @riteshvish02 in https://github.com/sugarlabs/musicblocks/pull/10388
* fix(widgets): prevent blockNo null from colliding window keys by @riteshvish02 in https://github.com/sugarlabs/musicblocks/pull/10390
* feat(harmony): show key-aware Roman numeral chord analysis in Status by @riteshvish02 in https://github.com/sugarlabs/musicblocks/pull/10403
* fix(project): save custom modes with the project by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/10032
* fix: clean up orphaned volume clamp listeners by @Gautam5471 in https://github.com/sugarlabs/musicblocks/pull/10622
* docs: clarify Jest coverage defaults and focused testing workflow by @Sauvi72 in https://github.com/sugarlabs/musicblocks/pull/10591
* fix(js-export): pass Bezier control points as [x, y] by @rupeshkumar92a-arch in https://github.com/sugarlabs/musicblocks/pull/9976
* ci: pin GitHub Actions to immutable commit SHAs by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/10599
* fix(i18n): load Chinese for browsers set to zh-CN or zh-TW by @Darshanpawar7 in https://github.com/sugarlabs/musicblocks/pull/10664
* fix(timbre): clean up panel listeners on tab switch and contain bubbling by @mahesh-09-12 in https://github.com/sugarlabs/musicblocks/pull/10434
* fix(volume): resolve drum names case-insensitively and with hyphens by @Ashu-213 in https://github.com/sugarlabs/musicblocks/pull/10470
* fix(logo): guard blockList access in processShow when displaying objects by @Ashu-213 in https://github.com/sugarlabs/musicblocks/pull/10458
* fix(pitch): play F♭, C♭ and solfege like mi♯ at their own pitch outside 12 EDO by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/10461
* fix(synth): retain accidental notes in non-EDO temperaments by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/10550
* fix(pitch): play movable-Do degrees of sharp keys at their pitch outside 12 EDO by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/10463
* fix(graphics): guard painter and blocks against NaN coordinates (#10553) by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/10554
* fix(logo): don't finish a notation export before the start blocks run by @anshurajbisoyi98-ctrl in https://github.com/sugarlabs/musicblocks/pull/10676
* fix(reflection): improve ARIA semantics and narrow-viewport bounds by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/10683
* fix(noise): keep a sample loaded from a URL (Related to #10319) by @simransingh7396-dev in https://github.com/sugarlabs/musicblocks/pull/10320
* test(js-export): cover runtime API wrappers (boxes, heap, getters, error paths) by @sarthak0116 in https://github.com/sugarlabs/musicblocks/pull/10459
* test(plugin-utils): cover plugin vetting, palette registration and eval dictionaries by @sarthak0116 in https://github.com/sugarlabs/musicblocks/pull/10400
* fix(utils-logic): clamp channels and handle NaN in rgbToHex (Fixes #10650) by @Aryan-Lade in https://github.com/sugarlabs/musicblocks/pull/10665
* ci: enforce real build and verify dist outputs by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/10807
* fix(musicutils-pitch): clamp negative octaves to bottom bound in getNumber (Fixes #10649) by @Aryan-Lade in https://github.com/sugarlabs/musicblocks/pull/10652
* fix(mxml-parser): update tied note using noteIds in cloneNotes by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/10818
* fix(dict): prevent regex token corruption in getValue (Fixes #10511) by @Ashu-213 in https://github.com/sugarlabs/musicblocks/pull/10512
* fix(planet): preserve local project thumbnails across saves and navigation by @priyanshuuu777 in https://github.com/sugarlabs/musicblocks/pull/10229
* fix(sampler): prevent stale reads overwriting newer selection and report read failures by @shivv23 in https://github.com/sugarlabs/musicblocks/pull/10442
* feat(musickeyboard): make note cells keyboard-accessible by @shivv23 in https://github.com/sugarlabs/musicblocks/pull/10552
* fix(aidebugger): fix window breaking when auxiliary menu opens by @severe77 in https://github.com/sugarlabs/musicblocks/pull/10700
* fix(actions): reject tiny multiply-note-value factors (Related to #10588) by @sanchit955 in https://github.com/sugarlabs/musicblocks/pull/10589
* fix(widgets): reset isInputON on PhraseMaker and window close (#10570) by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/10571
* refactor(widgets): scope completion listener names by block by @Ethan4582 in https://github.com/sugarlabs/musicblocks/pull/10686
* fix(planet): improve back-to-top button behavior by @jaydeep83721-dev in https://github.com/sugarlabs/musicblocks/pull/10099
* fix(actions): reject non-finite semitone intervals (Related to #10760) by @sanchit955 in https://github.com/sugarlabs/musicblocks/pull/10761
* fix(abc): preserve quarter-tone accidentals by @Pyara-Singh in https://github.com/sugarlabs/musicblocks/pull/10696
* fix: let Harmonic play notes that are already frequencies by @abhiraj75 in https://github.com/sugarlabs/musicblocks/pull/10735
* fix(pitch): spell sharps with ♯ in just intonation and Pythagorean by @shubhamrai9122-creator in https://github.com/sugarlabs/musicblocks/pull/10742
* fix(i18n): restore %s placeholders dropped in Arabic and Igbo by @shubhamrai9122-creator in https://github.com/sugarlabs/musicblocks/pull/10744
* fix(modewidget): refuse to save a mode with nothing but the tonic selected by @inland-taipen in https://github.com/sugarlabs/musicblocks/pull/7983
* fix(musicutils): give A♭ minor and A♯ minor a sharp/flat preference by @rajanpanth in https://github.com/sugarlabs/musicblocks/pull/10354
* fix: stop HTML-escaping text and number input values by @xtroon in https://github.com/sugarlabs/musicblocks/pull/10754
* fix(practice): ask before a lesson from the list clears the canvas by @anshuman83-40 in https://github.com/sugarlabs/musicblocks/pull/10751
* fix(pitchscale): stop E♯ and double-accidental keys from playing C major by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/10427
* fix(synth): dispose in-flight per-note effect and filter nodes on stop by @chakri-1515 in https://github.com/sugarlabs/musicblocks/pull/10777
* fix(musicutils): guard invalid EDO values by @samyak-jain-dev in https://github.com/sugarlabs/musicblocks/pull/10103
* fix(logo): run Calculate actions without ending the caller flow by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/10740
* fix(meter): preserve cleared values on reset by @SamsDevForge in https://github.com/sugarlabs/musicblocks/pull/10755
* fix: resolve WAV export hangs on completion, empty workspace, and silent output by @Harshith1702 in https://github.com/sugarlabs/musicblocks/pull/10302
* chore: updates to JA PO file from Devin by @walterbender in https://github.com/sugarlabs/musicblocks/pull/10872
* ci: add master CI regression alerter and culprit PR tracker (#10737) by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/10739
* chore: remove console comments that triggered CI lint failure by @walterbender in https://github.com/sugarlabs/musicblocks/pull/10891
* fix(pitch): play cents at their size outside 12 EDO by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/10507
* fix(singer): invert in steps of the temperament outside 12 EDO by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/10494
* fix(mxml-parser): import a transposing part at sounding pitch by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/9640
* refactor: move static inline styles into token-backed CSS classes by @dhruv-prajapati-23 in https://github.com/sugarlabs/musicblocks/pull/9475
* fix(a11y): mark decorative trash block icon with empty alt by @BarbieRajput in https://github.com/sugarlabs/musicblocks/pull/10812
* fix: resolve stale ChordBuilderAudio progression timers by @Manvitha-Kopela in https://github.com/sugarlabs/musicblocks/pull/10853
* fix(pitch): play movable-Do degrees on C♭ and F♭ at their pitch in 19 EDO by @riteshvish02 in https://github.com/sugarlabs/musicblocks/pull/10793
* feat(intervals): show diatonic interval names across microtonal temperaments by @riteshvish02 in https://github.com/sugarlabs/musicblocks/pull/10435
* fix(phrasemaker): parse cell IDs as base-10 integers in _tieNotes by @riteshvish02 in https://github.com/sugarlabs/musicblocks/pull/10804
* fix(a11y): theme shared AI consent banner and add ARIA semantics by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/10697
* fix(blocks): show clear errors for invalid rhythm and tuplet values by @kritikhatri in https://github.com/sugarlabs/musicblocks/pull/10712
* fix(boxes): normalize whitespace in box names by @severe77 in https://github.com/sugarlabs/musicblocks/pull/10401
* fix(project-manager): skip saving before blocks are created by @kritikhatri in https://github.com/sugarlabs/musicblocks/pull/10802
* fix: reuse display stream and resize before recording by @Ethan4582 in https://github.com/sugarlabs/musicblocks/pull/10810
* fix(blocks): use own-property checks for action and event lookups (Related to #10705) by @sanchit955 in https://github.com/sugarlabs/musicblocks/pull/10706
* fix(blocks): route non-array validation through abortLoad with loadFailed by @Sumit1080 in https://github.com/sugarlabs/musicblocks/pull/10642
* fix(abc): import inline tempo changes by @Pyara-Singh in https://github.com/sugarlabs/musicblocks/pull/10691
* fix(abc): respect octave-transposing clefs by @Pyara-Singh in https://github.com/sugarlabs/musicblocks/pull/10832
* fix(arpeggio): save the custom chord with the project by @aaditya755 in https://github.com/sugarlabs/musicblocks/pull/10858
* fix(turtle-singer): handle harmonic Hertz and cents pitches by @Himanshu0250 in https://github.com/sugarlabs/musicblocks/pull/10748
* fix(rubrics,blocks): align stale switch case labels with registered names by @harshalsp07 in https://github.com/sugarlabs/musicblocks/pull/10898
* fix: release webcam on Stop for still-photo Camera block by @DebugDyanmo in https://github.com/sugarlabs/musicblocks/pull/10590
* fix(abc): shift every note piece for an octave clef by @Arav-Arun in https://github.com/sugarlabs/musicblocks/pull/10941
* fix: display Hiragana refresh message when selecting Kana by @Manvitha-Kopela in https://github.com/sugarlabs/musicblocks/pull/10823
* fix(gif-animator): cancel in-flight GIF loads on stopAll and guard DOM cleanup by @mahesh-09-12 in https://github.com/sugarlabs/musicblocks/pull/10773
* fix: prevent toolbar tooltips from appearing behind open dropdowns by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/10629
* fix(logo): tell the user when the microphone is blocked by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/10378
* i18n(phrasemaker): translate export labels by @aarav-pathak in https://github.com/sugarlabs/musicblocks/pull/10763
* fix(meter): reject fractional beat counts by @aarav-pathak in https://github.com/sugarlabs/musicblocks/pull/10770
* fix(palette): keep the palette open when switching to another one by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/10376
* fix(action): show "Invalid argument" when an arg 1 block is clicked by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/10377
* fix(synth): play noise with the note value as its duration by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/10375
* fix(js-export): import set drum with a drum name block by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/9524
* refactor(index): extract inline scripts from index.html into js/utils by @Ethan4582 in https://github.com/sugarlabs/musicblocks/pull/10811
* fix(aidebugger): improve i18n, accessibility, and viewport bounds by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/10677
* fix(midi): keep key signatures and meter changes in MIDI files by @vidhisingh24 in https://github.com/sugarlabs/musicblocks/pull/10306
* fix: load JSON projects that contain html by @Himanshu2649 in https://github.com/sugarlabs/musicblocks/pull/9327
* test(palette): add classList mock in showMenu test by @Dotify71 in https://github.com/sugarlabs/musicblocks/pull/11011
* fix(rubrics): count each category and palette once in analyzeProject by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/10800
* docs: fix broken links, paths, and file references by @Harshitranjan07 in https://github.com/sugarlabs/musicblocks/pull/10621
* fix(logo): cancel stale Transport events and guard runGeneration by @mahesh-09-12 in https://github.com/sugarlabs/musicblocks/pull/10694
* fix(mxml): import voices within one part by @titanstride in https://github.com/sugarlabs/musicblocks/pull/9981
* fix(js-export): export reserved box names through setBox by @rupeshkumar92a-arch in https://github.com/sugarlabs/musicblocks/pull/9933
* docs(guide): restore the rotate and invert examples in the mode widget section by @itsnjstyle27 in https://github.com/sugarlabs/musicblocks/pull/10795
* feat(widgets): add Code Map action call-graph and recursion visualizer by @priyanshuuu777 in https://github.com/sugarlabs/musicblocks/pull/10272
* fix(musickeyboard): keep duration arrows in the widget by @aarav-pathak in https://github.com/sugarlabs/musicblocks/pull/10885
* ci: require screenshots for UI changes and tests or examples for bug fixes by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/11082
* fix(planet): sanitize project id in card renderers (#10321) by @muditjain2204 in https://github.com/sugarlabs/musicblocks/pull/10598
* fix(actions): reject unsafe mode names in defineMode (Related to #10894) by @sanchit955 in https://github.com/sugarlabs/musicblocks/pull/10895
* fix(git): eliminate innerHTML usage in GitTutorial by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/10915
* fix: prevent duplicate stage mouse listeners when toggling scrolling by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/10920
* fix(toolbar): localize My Project dropdown items by @Taru-Sharma0503 in https://github.com/sugarlabs/musicblocks/pull/10825
* fix: replace innerHTML with safer DOM methods in gitDropdown.js by @syamv18 in https://github.com/sugarlabs/musicblocks/pull/10902
* fix(rhythm): handle decimal inputs in reducedFraction by @ritusinhrathod2-svg in https://github.com/sugarlabs/musicblocks/pull/10917
* fix(tone): guard effect bounds and integer harmonics (#10841) by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/10844
* ci: test the merged result and keep every master run by @UtkarshAnandd in https://github.com/sugarlabs/musicblocks/pull/10671
* fix(temperament): pass full-octave ratios to checkTemperament by @Manvitha-Kopela in https://github.com/sugarlabs/musicblocks/pull/10911
* fix(blocks): track active tupletParams index in STupletBlock (fixes #10977) by @Ashu-213 in https://github.com/sugarlabs/musicblocks/pull/10978
* fix(export): keep voices started by events in notation exports by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/10312
* feat(a11y): place a palette block added by keyboard (Related to #10768) by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/10900
* fix(harmony): handle invalid intervals and normalize pitch classes (Fixes #10625) by @kunaltaydetayde7552-ship-it in https://github.com/sugarlabs/musicblocks/pull/10630
* fix(save): cancel download cleanly on blank or extension-only filename (#10051) by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/10757
* fix(abc): preserve the capitalization of ABC tune titles by @shivv23 in https://github.com/sugarlabs/musicblocks/pull/10875
* fix(statistics): release busy state on missing canvas and Rubrics Notation/Metadata Guards by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/10726
* fix(scheduler): guard against null argument in EmbeddedGraphicsSchedu… by @chakri-1515 in https://github.com/sugarlabs/musicblocks/pull/10881
* fix(i18n): use the British English browser locale by @aarav-pathak in https://github.com/sugarlabs/musicblocks/pull/10883
* fix(lilypond): write a custom mode's key in a sharp key by @Arav-Arun in https://github.com/sugarlabs/musicblocks/pull/10925
* fix(search): handle boxes named with a number by @anshurajbisoyi98-ctrl in https://github.com/sugarlabs/musicblocks/pull/10889
* fix(mxml): write nested notes as voices that start together by @Arav-Arun in https://github.com/sugarlabs/musicblocks/pull/10747
* fix(blocks): rename merged custom temperaments that clash with existing ones by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/10792
* fix(musickeyboard): guard null DOM elements in playOne during octave switch by @Sauvi72 in https://github.com/sugarlabs/musicblocks/pull/10836
* fix(recorder): reset recorder state if save prompt rejects by @SiddheshCodes4554 in https://github.com/sugarlabs/musicblocks/pull/10864
* fix(sampler): persist recorded audio as data URL instead of revocable blob URL by @Sauvi72 in https://github.com/sugarlabs/musicblocks/pull/10837
* fix: clear completed Duplicate and Arpeggio connection entries by @Abhishek-Sonje in https://github.com/sugarlabs/musicblocks/pull/10994
* fix(lilypond): guarantee non-empty unique shortInstrumentName by @SreeramRishitha in https://github.com/sugarlabs/musicblocks/pull/10999
* fix(blocks): add hidden block after Dot when loading projects by @sarthak0116 in https://github.com/sugarlabs/musicblocks/pull/10987
* fix(chordbuilder): keep the beat chord picker open on click by @Sumanthvu in https://github.com/sugarlabs/musicblocks/pull/10234
* fix(singer): keep the last played note when counting notes by @Himanshu2649 in https://github.com/sugarlabs/musicblocks/pull/10640
* fix(trash): compare uniqueName against oldName when restoring action blocks by @SiddheshCodes4554 in https://github.com/sugarlabs/musicblocks/pull/10861
* fix(musicutils): spell harmonic and melodic minor like their minor key by @shubhamrai9122-creator in https://github.com/sugarlabs/musicblocks/pull/10935
* fix(sampler): handle denied microphone in the Tuner button by @Bhavesh-More in https://github.com/sugarlabs/musicblocks/pull/10791
* fix(lilypond): play drum staves on the MIDI percussion channel (Fixes #10947) by @anugrah55 in https://github.com/sugarlabs/musicblocks/pull/10948
* fix: keep ratio temperaments at A440 from any start pitch by @abhiraj75 in https://github.com/sugarlabs/musicblocks/pull/10719
* fix(painter): keep scroll xy scrolling past the buffer edge by @abhiraj75 in https://github.com/sugarlabs/musicblocks/pull/10906
* test: add unit tests for PhraseMaker pie submenus, export, and grid interactions by @xtroon in https://github.com/sugarlabs/musicblocks/pull/10973
* fix(widgets): fixed dark and high-contrast themes in chord builder cards by @xtroon in https://github.com/sugarlabs/musicblocks/pull/10778
* fix: make LEGO Bricks widget strings translatable by @anonymousd3vil-ops in https://github.com/sugarlabs/musicblocks/pull/11032
* fix: keep blocks within workspace without overflowing on resize and home click by @CreatorsHiring in https://github.com/sugarlabs/musicblocks/pull/10936
* fix(synth): play an equal custom temperament by its EDO step names by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/10874
* fix(synth): play a sharp at the flat step of a 12-step custom temperament by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/10871
* fix(pitch): move the octave with a transposition in a custom temperament by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/10869
* fix(singer): stop scaling scale steps and octaves twice outside 12 EDO by @shubhamrai9122-creator in https://github.com/sugarlabs/musicblocks/pull/9484
* fix(logo): don't split a note that ends on the barline by @anshurajbisoyi98-ctrl in https://github.com/sugarlabs/musicblocks/pull/10669
* fix(phrasemaker): handle detached argument blocks in graphics pie submenus by @xtroon in https://github.com/sugarlabs/musicblocks/pull/11009
* fix(chordbuilder): compute semitones for double flats and sharps (Fix… by @adrish-mage in https://github.com/sugarlabs/musicblocks/pull/10437
* fix(sensors): add help text for the pitch sensor block (Fixes #10981) by @anugrah55 in https://github.com/sugarlabs/musicblocks/pull/10982
* fix(git): parse projectData before trashing workspace in _restoreCommit by @Dotify71 in https://github.com/sugarlabs/musicblocks/pull/11040
* fix: preserve nested wrap clamp state and prevent listener collision by @priyanshuuu777 in https://github.com/sugarlabs/musicblocks/pull/10534
* fix(modewidget): keep custom modes when deletion fails by @ouroboros1X in https://github.com/sugarlabs/musicblocks/pull/10979
* fix(singer): make pitch number 0 C4 in every temperament by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/10509
* fix: guard null and undefined queue blocks in Logo.doBreak by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/10089
* feat(abc): import lyrics from w: lines by @shivv23 in https://github.com/sugarlabs/musicblocks/pull/10879
* fix(abc): tell the user when an imported ABC file has no notes by @adrish-mage in https://github.com/sugarlabs/musicblocks/pull/11028
* fix(rhythmruler): add up merged rhythm boundaries exactly by @BarbieRajput in https://github.com/sugarlabs/musicblocks/pull/10332
* fix(musicutils): end G♭ phrygian and D♭ locrian on their tonic by @sarthak0116 in https://github.com/sugarlabs/musicblocks/pull/10990
* fix(midi): guard malformed tempos, note names, and channel 9 percussion by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/10725
* fix(musickeyboard): preserve chord note lengths by @Pyara-Singh in https://github.com/sugarlabs/musicblocks/pull/10968
* fix(sampler): validate WAV files with missing MIME types by @Pyara-Singh in https://github.com/sugarlabs/musicblocks/pull/10944
* fix(pitch): add the cents of a fractional transposition at their size by @Arav-Arun in https://github.com/sugarlabs/musicblocks/pull/11192
* feat(examples): add JI Tonnetz explorer and Web Harmonium projects by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/10985
* fix(widgets): use fallback beat count for toolbar input in MeterWidget by @Sumit1080 in https://github.com/sugarlabs/musicblocks/pull/10808
* test: add unit tests for activity storage fallback by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/10914
* fix(timbre): make Timbre widget panels and controls readable in Dark … by @muditjain2204 in https://github.com/sugarlabs/musicblocks/pull/11121
* fix(legobricks): clean up resources on re-init and guard updateParams by @Sumit1080 in https://github.com/sugarlabs/musicblocks/pull/10916
* fix(pitchstaircase): reduce and cross-cancel ratios before multiplication (#10921) by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/10927
* fix(tone): guard non-finite modulation params in FM, AM, and Duo synths by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/10759
* fix(pitch): read Hertz notes in change in pitch and scalar step by @rish106-hub in https://github.com/sugarlabs/musicblocks/pull/11099
* fix(blocks): restore namedbox and storein2 palette entries on load by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/10817
* fix(git): keep the git menu working when storage is full by @shiaho777 in https://github.com/sugarlabs/musicblocks/pull/9270
* fix: correct Boolean connector shapes for True, Mouse Button, and Heap Empty? by @varunn29 in https://github.com/sugarlabs/musicblocks/pull/11171
* fix(blocks): reject non-finite heap indices by @harshalsp07 in https://github.com/sugarlabs/musicblocks/pull/10799
* fix: dispose replaced project blocks by @jaydeep83721-dev in https://github.com/sugarlabs/musicblocks/pull/10023
* fix(pitch): count a negative pitch number down in a custom temperament by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/10878
* fix(mxml): fit egyptian, hirajoshi and in key signatures to the scale by @shubhamrai9122-creator in https://github.com/sugarlabs/musicblocks/pull/11030
* fix(musicutils): map B♭ locrian to C♭ major for its spelling by @shubhamrai9122-creator in https://github.com/sugarlabs/musicblocks/pull/11024
* fix(temperament): build 1/3-comma meantone from the right fifth by @shubhamrai9122-creator in https://github.com/sugarlabs/musicblocks/pull/11025
* fix(mxml): omit empty articulations and fix indentation by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/10656
* fix(plugins): guard non-object inputs and filter IMAGES keys (#10903) by @muditjain2204 in https://github.com/sugarlabs/musicblocks/pull/10904
* feat(a11y): move workspace blocks with the keyboard (Related to #10768) by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/10769
* fix(blocks): label boxes and actions named by a number as text by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/10931
* fix(git): keep the time travel path from running over moment text by @vedant21-oss in https://github.com/sugarlabs/musicblocks/pull/10957
* fix(mxml): read the courtesy natural staged after the octave (Fixes #10945) by @anugrah55 in https://github.com/sugarlabs/musicblocks/pull/10946
* fix(midi): preserve sustain pedal during import by @Pyara-Singh in https://github.com/sugarlabs/musicblocks/pull/10829
* fix(js-export): reject NaN and empty numeric strings by @Manvitha-Kopela in https://github.com/sugarlabs/musicblocks/pull/11124
* fix(drum): emit floor tom instead of floor tom tom by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/11120
* fix(ensemble): read Hertz notes in mouse pitch number by @rish106-hub in https://github.com/sugarlabs/musicblocks/pull/11115
* fix: preserve E# and B# mode signatures in MusicXML exports by @niteshsaini9568 in https://github.com/sugarlabs/musicblocks/pull/11118
* fix(modewidget): refuse to export a tonic-only mode by @inland-taipen in https://github.com/sugarlabs/musicblocks/pull/11095
* i18n(planet): translate offline publish banner by @BarbieRajput in https://github.com/sugarlabs/musicblocks/pull/11070
* fix(volume): restore drums first played inside volume clamps by @netram75 in https://github.com/sugarlabs/musicblocks/pull/11059
* feat(planet): sort recent projects by updated time by @whyankush07 in https://github.com/sugarlabs/musicblocks/pull/10954
* fix(blocks): read activity.macroDict live so Save stack works by @netram75 in https://github.com/sugarlabs/musicblocks/pull/11057
* fix(turtle-singer): map sharp and flat pitches to drums by @netram75 in https://github.com/sugarlabs/musicblocks/pull/11055
* fix(blocks): keep Phrase Maker and Rhythm Maker cells when copying by @netram75 in https://github.com/sugarlabs/musicblocks/pull/11052
* perf(block): skip the load cleanup when zooming blocks by @rish106-hub in https://github.com/sugarlabs/musicblocks/pull/11139
* fix(mxml): write low voices on a bass clef by @Arav-Arun in https://github.com/sugarlabs/musicblocks/pull/11133
* chore(deps): update jQuery UI from 1.12.1 to 1.14.2 by @harshalsp07 in https://github.com/sugarlabs/musicblocks/pull/11160
* fix(CallGraphAnalyzer): analyze the active Action definition, not the first by @adityakumar027 in https://github.com/sugarlabs/musicblocks/pull/11116
* fix(themes): set inverse text color on light widget cells in dark modes by @muditjain2204 in https://github.com/sugarlabs/musicblocks/pull/11077
* fix(lilypond): write the drums of nested notes as simultaneous voices by @Arav-Arun in https://github.com/sugarlabs/musicblocks/pull/11127
* fix(lilypond): write the key of a seven-note mode that repeats a letter by @Arav-Arun in https://github.com/sugarlabs/musicblocks/pull/10998
* fix(help): align tour cards and navigation arrows (#5083) by @harshalsp07 in https://github.com/sugarlabs/musicblocks/pull/11004
* fix(mxml): print the tempo as a metronome mark (Fixes #11092) by @anugrah55 in https://github.com/sugarlabs/musicblocks/pull/11093
* fix(languagebox): guard localStorage.getItem against SecurityError by @Dotify71 in https://github.com/sugarlabs/musicblocks/pull/11074
* fix(recorder): save video in the recorded container format by @ouroboros1X in https://github.com/sugarlabs/musicblocks/pull/11045
* fix(notation): keep E♯, B♯ and C♭ as written in Lilypond and ABC by @Arav-Arun in https://github.com/sugarlabs/musicblocks/pull/10958
* fix(musicxml): honor mid-measure divisions changes by @ouroboros1X in https://github.com/sugarlabs/musicblocks/pull/10980
* fix(rhythmruler): tie notes only within one ruler by @Himanshu2649 in https://github.com/sugarlabs/musicblocks/pull/11078
* fix(abc): support double-octave clefs by @NikhByte in https://github.com/sugarlabs/musicblocks/pull/11008
* fix(tempo): ignore key auto-repeat in Tempo widget tap tempo by @feastyr69 in https://github.com/sugarlabs/musicblocks/pull/11108
* fix(pitch): keep a scale degree in the octave of its written letter by @aaditya755 in https://github.com/sugarlabs/musicblocks/pull/10986
* fix(widgets): keep tempo row limits valid for huge beat values by @sanchit955 in https://github.com/sugarlabs/musicblocks/pull/11013
* perf(blocks): stop drawing and ticking hidden blocks while a project plays by @rish106-hub in https://github.com/sugarlabs/musicblocks/pull/11106
* ci: add a single "CI passed" check for branch protection by @UtkarshAnandd in https://github.com/sugarlabs/musicblocks/pull/10813
* i18n(aiwidget): translate input placeholder and submit button by @BarbieRajput in https://github.com/sugarlabs/musicblocks/pull/11071
* feat(git): show what changed between saved moments in time travel by @vedant21-oss in https://github.com/sugarlabs/musicblocks/pull/10746
* fix(i18n): wrap play-only-mode notification in _() and debounce resize handler by @syamv18 in https://github.com/sugarlabs/musicblocks/pull/11204
* fix(splash): cancel pending splash timeout and guard DOM elements (#1… by @akshj17 in https://github.com/sugarlabs/musicblocks/pull/11202
* fix(mxml): wrap MusicXML import error messages with _() for translati… by @akshj17 in https://github.com/sugarlabs/musicblocks/pull/11201
* fix(loader): skip i18nextHttpBackend on file protocol (#8214) by @kritikaaggarwal05 in https://github.com/sugarlabs/musicblocks/pull/11183
* fix: preserve mid-measure meter changes in MusicXML exports by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/11166
* fix(ai): handle non-OK HTTP responses in shared AI lifecycle by @ekanshbannsal in https://github.com/sugarlabs/musicblocks/pull/11184
* refactor(activity): route remaining runtime error logs through ErrorH… by @krushnpatel26 in https://github.com/sugarlabs/musicblocks/pull/11170
* docs: fix port override command in README.md by @Aryan-kr-jha in https://github.com/sugarlabs/musicblocks/pull/11165
* fix(blocks): guard splice(indexOf) in cleanup callbacks (Fixes #11222) by @Ashu-213 in https://github.com/sugarlabs/musicblocks/pull/11224
* fix(codemap): show actions run by On event and On beat blocks by @aaditya755 in https://github.com/sugarlabs/musicblocks/pull/11212
* feat(keyboard): add Ctrl+F / Cmd+F shortcut to open Block Search by @SiddheshCodes4554 in https://github.com/sugarlabs/musicblocks/pull/11151
* fix(rhythm): reject zero, non-finite, and subnormal note or swing values by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/10758
* fix(sampler): update cent adjustment label before caching and prefer widget activity by @SiddheshCodes4554 in https://github.com/sugarlabs/musicblocks/pull/11215
* fix(pitch): guard invalid Hz in frequencyToPitch (#10840) by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/10843
* fix(pitch): prevent NaN in splitSolfege and SamplerPitch (#10842) by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/10845
* fix(export): leave accents and staccato off rests in Lilypond and ABC by @Arav-Arun in https://github.com/sugarlabs/musicblocks/pull/11144
* fix(flow): preserve duplicate state during recursive clamp execution by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/11209
* fix(git): restore Time Travel versions by commit SHA or draft ID by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/11019
* fix(notation): tie notes to write lengths such as 5/8 by @Arav-Arun in https://github.com/sugarlabs/musicblocks/pull/11141
* fix(mxml): write a split tuplet's leftover part with its rounded note type by @Rohitd944 in https://github.com/sugarlabs/musicblocks/pull/11053
* fix: prevent stale drag-selection updates after mouse release by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/10933
* fix(logo): stop Calculate from returning a value left by Do by @aaditya755 in https://github.com/sugarlabs/musicblocks/pull/10951
* fix(blocks): register ToneBlock macro via makeMacro (Fixes #10892) by @Ashu-213 in https://github.com/sugarlabs/musicblocks/pull/10893
* fix(musicutils): spell five-note modes by degree and keep C♭ tonic by @sarthak0116 in https://github.com/sugarlabs/musicblocks/pull/10991
* fix(blocks): break out of disconnect loop in DockBlockBlock (Fixes #10896) by @Ashu-213 in https://github.com/sugarlabs/musicblocks/pull/10897
* fix(temperament): cap partial equal edits at 57 total pitches by @mayanksingh-7974 in https://github.com/sugarlabs/musicblocks/pull/11242
* fix(export): write print text and Hertz labels in ABC and MusicXML by @Arav-Arun in https://github.com/sugarlabs/musicblocks/pull/11168
* fix(synth): route owned instrument disposal logs through debugLog by @NitinGangwal in https://github.com/sugarlabs/musicblocks/pull/11241
* fix(phrasemaker): save a double sharp or flat with its octave by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/11018
* fix(pitch): read solfege by its letter in pitchToNumber outside 12 EDO by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/10966
* fix(phrasemaker): keep a row for each pitch it plays by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/11206
* fix(midi): request standard MIDI access without sysex by @shivv23 in https://github.com/sugarlabs/musicblocks/pull/11218
* feat(help): highlight active UI controls during Take a Tour  by @Akshita-tech17 in https://github.com/sugarlabs/musicblocks/pull/11256
* fix(export): include negatively positioned blocks in artwork bounds by @shivv23 in https://github.com/sugarlabs/musicblocks/pull/11217
* fix(abc): don't import the spacer y as a rest by @Arav-Arun in https://github.com/sugarlabs/musicblocks/pull/11173
* fix: prevent $-replacement token expansion in .replace(/%s/g, value) by @kartikktripathi in https://github.com/sugarlabs/musicblocks/pull/11250
* fix(sampler): guard async getUserMedia race in SamplerTuner by @muditjain2204 in https://github.com/sugarlabs/musicblocks/pull/11081
* fix(mxml): preserve nested repeats during import by @aarav-pathak in https://github.com/sugarlabs/musicblocks/pull/11163
* fix: get master ci green again after overlapping merges by @vedant21-oss in https://github.com/sugarlabs/musicblocks/pull/11244
* fix(harmony): stop using the In scale name as "in" by @niteshsaini9568 in https://github.com/sugarlabs/musicblocks/pull/11035
* fix(piemenus): guard localStorage reads against SecurityError by @krishbuilds01 in https://github.com/sugarlabs/musicblocks/pull/11255
* test: cover weak-beat dispatch across meter changes by @ouroboros1X in https://github.com/sugarlabs/musicblocks/pull/11190
* fix(pitch): let transposed notes reach octave 0 by @ShreyanshuGhosh in https://github.com/sugarlabs/musicblocks/pull/11007
* fix(musicxml): keep tempo changes from later voices by @ouroboros1X in https://github.com/sugarlabs/musicblocks/pull/11044
* fix(abc): import the bagpipe keys HP and Hp by @Arav-Arun in https://github.com/sugarlabs/musicblocks/pull/11175
* fix(js-export): resolve box block targets in _getIncrementStmntAST by @riteshvish02 in https://github.com/sugarlabs/musicblocks/pull/11001
* ci: generate compact Jest failure manifest and diff helpers by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/11187
* fix(pitch): color E♯, F♭ and C♭ by how they sound by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/11300
* fix(musicutils): spell 21-EDO scales that need C♭ or F♭ by letter by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/11101
* fix(intervals): measure semi-tones in every temperament by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/11296
* fix(pitchscale): transpose by semitones to the nearest pitch in meantone by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/10502
* test(recorder): cover Ogg and Matroska download formats by @ouroboros1X in https://github.com/sugarlabs/musicblocks/pull/11251
* fix(pitchslider): preserve fractional hertz in range slider (#10918) by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/10926
* feat(timbre): add a11y labels, live readouts, and Space shortcut by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/11149
* fix(planet): preserve zero config options in RequestManager by @muditjain2204 in https://github.com/sugarlabs/musicblocks/pull/11080
* fix(jseditor): replace only the stacks the code was made from by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/11156
* fix: keep counted and measured notes out of exports by @Arav-Arun in https://github.com/sugarlabs/musicblocks/pull/11177
* fix(plugins): return parameter values, fix setter order, persist all sections (#10766) by @prashant-pratap-singh in https://github.com/sugarlabs/musicblocks/pull/10771
* refactor: replace innerHTML in GlobalPlanet.js with DOM APIs by @Sravan-0802 in https://github.com/sugarlabs/musicblocks/pull/11301
* fix: preserve Arpeggio state during recursive execution by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/11322
* fix(painter): emit SVG stroke-width in drawing units instead of points by @adityasharma-wrk in https://github.com/sugarlabs/musicblocks/pull/11323
* fix(musickeyboard): release held notes on window blur by @aarav-pathak in https://github.com/sugarlabs/musicblocks/pull/11262
* fix(tempo): sync play/pause button icon on external resume/pause by @mahesh-09-12 in https://github.com/sugarlabs/musicblocks/pull/11267
* fix(oscilloscope): clear stale timer IDs and scope canvas cleanup (Fixes #11271) by @Ashu-213 in https://github.com/sugarlabs/musicblocks/pull/11272
* fix(loader): recover when a startup script fails to load by @sarthak0116 in https://github.com/sugarlabs/musicblocks/pull/11239
* fix(blocks): keep undo history to the project it was made in by @chiragmalik3553-tech in https://github.com/sugarlabs/musicblocks/pull/11285
* perf(camera): redraw video frames on one bitmap per turtle (#7868) by @rish106-hub in https://github.com/sugarlabs/musicblocks/pull/11289
* fix(tone): use constructListenerName in HarmonicBlock and SetVoiceBlock by @vincentKiee in https://github.com/sugarlabs/musicblocks/pull/11304
* fix(toolbar): keep Help and menu visible on phones by @sarthak0116 in https://github.com/sugarlabs/musicblocks/pull/11240
* fix(rhythmruler): enforce 256 subdivision cap on rest cells by @SiddheshCodes4554 in https://github.com/sugarlabs/musicblocks/pull/11293
* fix(a11y): step Tab and Shift+Tab through all visible canvas controls by @chakri-1515 in https://github.com/sugarlabs/musicblocks/pull/11182
* fix: show a message when there is nothing to run by @shantanukumar22 in https://github.com/sugarlabs/musicblocks/pull/11297
* feat: add issue dashboard by @UtkarshAnandd in https://github.com/sugarlabs/musicblocks/pull/11073
* fix(lilypond): guard non-array staging entries during tuplet lookahead by @chakri-1515 in https://github.com/sugarlabs/musicblocks/pull/10910
* fix(blocks): build blocks in whole pixels at the current block size by @prx-my in https://github.com/sugarlabs/musicblocks/pull/11346
* fix(canvas): draw blocks at the screen's pixel density by @prx-my in https://github.com/sugarlabs/musicblocks/pull/11348
* fix(palette): add hover title tooltips to palette type tabs and category rows by @xtroon in https://github.com/sugarlabs/musicblocks/pull/11248
* test(phrasemaker): keep each row of a custom C D E F G tuning by @aaditya755 in https://github.com/sugarlabs/musicblocks/pull/11211
* fix: guard missing temperament edit controls by @dhruv-prajapati-23 in https://github.com/sugarlabs/musicblocks/pull/11311
* fix(blocks): stop extracting a reporter from linking its parent to it… by @NikhByte in https://github.com/sugarlabs/musicblocks/pull/11276
* fix(abc): keep the pickup bar when importing ABC (Fixes #11278) by @anugrah55 in https://github.com/sugarlabs/musicblocks/pull/11279
* fix: display image URLs in show block by @varunn29 in https://github.com/sugarlabs/musicblocks/pull/11264
* perf(block): share decoded artwork between identical blocks by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/11287
* fix(musicxml): preserve pitched instruments during round trips by @jaydeep83721-dev in https://github.com/sugarlabs/musicblocks/pull/10192
* fix(pitch): normalize EDO pitchNumber in frequencyToPitch by @muditjain2204 in https://github.com/sugarlabs/musicblocks/pull/11263
* fix(git): validate projectData before clearing workspace in restoreCo… by @muditjain2204 in https://github.com/sugarlabs/musicblocks/pull/11079
* fix(sampler): guard SamplerPitch against invalid inputs by @muditjain2204 in https://github.com/sugarlabs/musicblocks/pull/11280
* fix(export): leave out slurs with no notes in MusicXML and ABC by @Arav-Arun in https://github.com/sugarlabs/musicblocks/pull/11131
* fix(js-export): keep literal box_/bool_ text as text by @sanchit955 in https://github.com/sugarlabs/musicblocks/pull/11159
* fix(turtle): preserve Show text rotation in SVG exports by @Pyara-Singh in https://github.com/sugarlabs/musicblocks/pull/11258
* fix(midi): preserve time-signature changes during import by @Pyara-Singh in https://github.com/sugarlabs/musicblocks/pull/10970
* fix(palette): clear custom box entries when resetting or replacing project by @iabdullahrana in https://github.com/sugarlabs/musicblocks/pull/11135
* test: mock trimTrashHistory in sendAllToTrash visibility test by @varunjoshi in https://github.com/sugarlabs/musicblocks/pull/11349
* chore(lint): write each null check out under eqeqeq, drop 45 disable comments by @rish106-hub in https://github.com/sugarlabs/musicblocks/pull/11069
* fix(painter): close active SVG path on screen wrap in doForward by @riteshvish02 in https://github.com/sugarlabs/musicblocks/pull/10857
* test(rhythm): expect 3-tuple delayedNotes entry in NewNoteBlock fallback test by @NitinGangwal in https://github.com/sugarlabs/musicblocks/pull/11360
* fix(painter): use current canvas dimensions after resize by @sumitgupta2008 in https://github.com/sugarlabs/musicblocks/pull/11105
* fix(phrasemaker): give each note of an uneven tuplet its own value by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/11066
* fix(planet): recover global projects after reconnect by @jaydeep83721-dev in https://github.com/sugarlabs/musicblocks/pull/10107
* feat(abc): use the project name as the exported tune title by @SiddheshCodes4554 in https://github.com/sugarlabs/musicblocks/pull/11362
* fix(phrasemaker): cancel pending UI and preview timers on close by @xtroon in https://github.com/sugarlabs/musicblocks/pull/11347
* fix(program): keep newer heap data when an earlier load fails by @SiddheshCodes4554 in https://github.com/sugarlabs/musicblocks/pull/11338
* fix(rhythm): keep the length of a pair when the swing is longer than the note by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/11336
* fix(js-export): keep the Repeat iterator name from colliding with a box by @sanchit955 in https://github.com/sugarlabs/musicblocks/pull/11303
* test(legobricks): add unit tests for show, init, and DOM helpers by @Sumit1080 in https://github.com/sugarlabs/musicblocks/pull/10919
* fix(musickeyboard): release held computer-key notes on widget close by @NikhByte in https://github.com/sugarlabs/musicblocks/pull/11329
* fix(js-export): export only the last Default block in a Switch by @sanchit955 in https://github.com/sugarlabs/musicblocks/pull/11291
* fix(plugins): register Nutrition calories parameter and read carbohydrate total by @prashant-pratap-singh in https://github.com/sugarlabs/musicblocks/pull/11386
* feat(planet): add Export and Import Backup for Local Planet projects by @SiddheshCodes4554 in https://github.com/sugarlabs/musicblocks/pull/11153
* fix(program): accept English names in the Make block in any language by @Medhansh-741 in https://github.com/sugarlabs/musicblocks/pull/11269
* fix(singer): measure scalar intervals with Scalar Step's move in meantone by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/11051
* fix(rhythm): don't count the last note of an odd Tie twice in the clock by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/11332
* fix(mxml): import a pickup measure as a Pickup block by @Arav-Arun in https://github.com/sugarlabs/musicblocks/pull/11343
* fix(lilypond): keep accents after a nested relative volume block ends by @Arav-Arun in https://github.com/sugarlabs/musicblocks/pull/11341
* fix(pitch): make the Pitch Converter's pitch number match Pitch Number by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/10975
* fix: preserve distinct pitches on Scala export by @dhruv-prajapati-23 in https://github.com/sugarlabs/musicblocks/pull/11345
* refactor: move temperament edit controls to CSS by @dhruv-prajapati-23 in https://github.com/sugarlabs/musicblocks/pull/11310
* fix(singer): count a Milliseconds note by the length it plays by @Arav-Arun in https://github.com/sugarlabs/musicblocks/pull/11374
* fix(rhythm): stage rhythm block notes in order during notation export by @Rishux98 in https://github.com/sugarlabs/musicblocks/pull/11385
* fix(svg): close open SVG path in doStartFill before Fill by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/11260
* fix(languagebox): guard kanaPreference writes against SecurityError by @Dotify71 in https://github.com/sugarlabs/musicblocks/pull/11216
* fix(notation): tie notes to write triplet lengths such as 7/12 by @Arav-Arun in https://github.com/sugarlabs/musicblocks/pull/11359
* fix(blocks): preserve custom pitch identity, preview sound, and cents by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/8624
* fix(abc): preserve +16 and -16 clef octave shifts on import by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/11259
* fix(alerts): drop ??? noinput SVG for missing argument warning by @harshalsp07 in https://github.com/sugarlabs/musicblocks/pull/11064
* perf(synth): decode each instrument sample once, not once per turtle by @shankywho in https://github.com/sugarlabs/musicblocks/pull/11351
* fix(musicutils): handle 0 and numeric values in splitScaleDegree by @coder-Yash886 in https://github.com/sugarlabs/musicblocks/pull/11415
* fix(musicutils): guard durationToNoteValue against invalid durations by @coder-Yash886 in https://github.com/sugarlabs/musicblocks/pull/11416
* fix(lilypond): replace all ASCII and Unicode accidentals in key export by @coder-Yash886 in https://github.com/sugarlabs/musicblocks/pull/11414
* perf(turtles): debounce canvas button rebuild on window resize by @xtroon in https://github.com/sugarlabs/musicblocks/pull/10085
* fix(pitchslider): show correct hint above the widget window by @Rishux98 in https://github.com/sugarlabs/musicblocks/pull/11377
* fix(musicutils): bound SOLFMAPPER indexing in getScaleAndHalfSteps by @coder-Yash886 in https://github.com/sugarlabs/musicblocks/pull/11417
* fix(utils): read &#39; as an apostrophe when loading HTML projects by @netram75 in https://github.com/sugarlabs/musicblocks/pull/11407
* fix: respect custom octave ratios in frequencyToPitch by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/11270
* fix(i18n): wrap screen-reader announcements and aria-labels in _() for translation by @syamv18 in https://github.com/sugarlabs/musicblocks/pull/11408
* refactor: clarify temperament ratio and angle names by @dhruv-prajapati-23 in https://github.com/sugarlabs/musicblocks/pull/11313
* fix(abc): preserve chords, bare pitches, and markers inside tuplets by @chakri-1515 in https://github.com/sugarlabs/musicblocks/pull/10806
* fix(blocks): bound unique action renaming by currentActionNames length by @chakri-1515 in https://github.com/sugarlabs/musicblocks/pull/10827
* fix(tuning): reject unusable pitch ratios on Scala import by @ouroboros1X in https://github.com/sugarlabs/musicblocks/pull/11353
* fix(tempo): allow taps at the slowest BPM of each row by @learnerabhinavdwivedi-droid in https://github.com/sugarlabs/musicblocks/pull/11376
* fix(planet): post messages to our own origin instead of "*" by @vedant21-oss in https://github.com/sugarlabs/musicblocks/pull/10101
* fix(export): keep a slur inside another slur in Lilypond and MusicXML by @Arav-Arun in https://github.com/sugarlabs/musicblocks/pull/11458
* fix(midi): preserve short notes and rests during import by @Abhishek-Sonje in https://github.com/sugarlabs/musicblocks/pull/10983
* fix(mxml): decode UTF-16 XML in compressed scores by @aarav-pathak in https://github.com/sugarlabs/musicblocks/pull/11437
* fix(abc): round fractional tempo marks before export by @ouroboros1X in https://github.com/sugarlabs/musicblocks/pull/11440
* fix(palette): reject invalid plugin macro data before loading it by @rish106-hub in https://github.com/sugarlabs/musicblocks/pull/11288
* fix(help): open the guide when a language translates "guide url" as words (Fixes #11427) by @anugrah55 in https://github.com/sugarlabs/musicblocks/pull/11428
* fix(git): translate the default name for a saved moment by @vedant21-oss in https://github.com/sugarlabs/musicblocks/pull/11364
* test(pitch): cover nth modal pitch octaves for C♭, B♯ and 31 EDO by @aaditya755 in https://github.com/sugarlabs/musicblocks/pull/11210
* fix(singer): keep note arrays aligned when removing rests by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/11284
* fix(media): stop a cancelled file dialog from capturing the next upload by @Siddhanthguptaa in https://github.com/sugarlabs/musicblocks/pull/11511
* fix(intervals): keep the key Set Key is given as written by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/11113
* fix: correct enharmonic flat pitch numbers in non-12 EDO by @IamShreshth in https://github.com/sugarlabs/musicblocks/pull/10296
* feat(ui): center runtime error messages by @Himani78116 in https://github.com/sugarlabs/musicblocks/pull/11220
* refactor: share the temperament ratio commit path by @dhruv-prajapati-23 in https://github.com/sugarlabs/musicblocks/pull/11312
* fix(blocks): add the missing hidden block after 12 clamps on load by @Rishux98 in https://github.com/sugarlabs/musicblocks/pull/11533
* fix(tone): give Distortion, Phaser and Chorus a hidden block from the palette by @Rishux98 in https://github.com/sugarlabs/musicblocks/pull/11546
* fix: preserve arguments when inserting into occupied arg-clamp slots by @Manvitha-Kopela in https://github.com/sugarlabs/musicblocks/pull/11146
* test: correct 31-EDO C-flat octave expectation (#11579) by @SuspiciousChip in https://github.com/sugarlabs/musicblocks/pull/11581
* feat(ci): add ZIP reader, job-level diffing, and comment formatter by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/11387
* test: fix stale delayedNotes and trimTrashHistory test mocks by @muditjain2204 in https://github.com/sugarlabs/musicblocks/pull/11384
* test(block): stop a leaked long-press timer from failing a later test by @sireeshamaddikari in https://github.com/sugarlabs/musicblocks/pull/11507
* fix(oscilloscope): clear stale timer/RAF IDs and scope canvas cleanup by @harshit521 in https://github.com/sugarlabs/musicblocks/pull/11273
* test(codemap): wait for the theme menu to close before opening it again by @vedant21-oss in https://github.com/sugarlabs/musicblocks/pull/11560
* docs(guide): fix JavaScript API link in Portuguese guide by @debojitdey037 in https://github.com/sugarlabs/musicblocks/pull/11536
* docs(guide): fix broken voices image markup in Chinese guide by @debojitdey037 in https://github.com/sugarlabs/musicblocks/pull/11537
* docs(guide): fix grammar and an empty RUN LIVE link in beat graphics by @Ruc-hi21 in https://github.com/sugarlabs/musicblocks/pull/11482
* Docs: Improve toolbar documentation by @Sathi-Seth in https://github.com/sugarlabs/musicblocks/pull/10786
* docs: describe the CI build artifact checks by @SamsDevForge in https://github.com/sugarlabs/musicblocks/pull/11576
* docs(guide): point the built-in modes link at the mode table by @anugrah55 in https://github.com/sugarlabs/musicblocks/pull/11582
* fix: correct planet markup ids and navigation by @whyankush07 in https://github.com/sugarlabs/musicblocks/pull/10288
* fix(js-export): validate harmonium in synth constraints by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/10667
* fix: handle non-string input in parseNoteString by @Himanshusolanki24 in https://github.com/sugarlabs/musicblocks/pull/11483
* fix(musicutils): guard 1-arg getPitchInfo against invalid pitch numbers by @coder-Yash886 in https://github.com/sugarlabs/musicblocks/pull/11418
* fix(musicutils): return false from noteIsSolfege for non-strings and lowercase note names by @devsedoc in https://github.com/sugarlabs/musicblocks/pull/11484
* fix(pitch): validate positive finite ratios in SetRatioBlock and setRatioTranspose by @SiddheshCodes4554 in https://github.com/sugarlabs/musicblocks/pull/11447
* fix(pitch): evaluate the scale degree an accidental is added to by @aaditya755 in https://github.com/sugarlabs/musicblocks/pull/11506
* fix(js-export): avoid mutating shared name_map config entry by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/11356
* fix(js-export): give setInstrument() and setDrum() their own block number by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/10257
* fix(js-export): validate the flow argument in fillShape() and hollowLine() by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/10251
* fix: skip service-worker registration on file URLs by @vaishnavbharath52-eng in https://github.com/sugarlabs/musicblocks/pull/11193
* perf(save): remove artificial 500ms delay from HTML export by @Anurag-S1ngh in https://github.com/sugarlabs/musicblocks/pull/10011
* fix(program): preserve special characters in JSON downloads by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/9869
* fix(program): reject non-array app heap downloads by @Eshiv-Pandey in https://github.com/sugarlabs/musicblocks/pull/9581
* fix(practice): recognize rhythm actions inside set drum by @Pyara-Singh in https://github.com/sugarlabs/musicblocks/pull/10715
* fix(munsell): guard undefined and null colors in interpColor by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/10075
* fix(blocks): label collapsed phrase maker block as phrase maker by @debojitdey037 in https://github.com/sugarlabs/musicblocks/pull/11535
* fix(blocks): halt on a broadcast with no event name by @iamtanishqjain in https://github.com/sugarlabs/musicblocks/pull/8861
* fix(blocks): load Turtle Blocks files that end with a turtle row by @netram75 in https://github.com/sugarlabs/musicblocks/pull/11557
* fix(wait): advance the music clock by the seconds waited by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/10102
* fix(rhythm): make a Milliseconds note longer in Dot and Multiply note value by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/11393
* fix(rhythm): ensure getNoteValue returns correct beat value for rhyth… by @thadidaniel-ctrl in https://github.com/sugarlabs/musicblocks/pull/9555
* fix(rhythm): guard phraseMaker and record STupletBlock beats in tuplet4 by @muditjain2204 in https://github.com/sugarlabs/musicblocks/pull/11469
* fix(sensors): restore numeric input conversion by @Shreshtha280407 in https://github.com/sugarlabs/musicblocks/pull/10515
* fix(abc-parser): add up the parts of an additive meter by @anshurajbisoyi98-ctrl in https://github.com/sugarlabs/musicblocks/pull/10674
* fix(notation): write a note that Set Drum plays as its drum by @Rishux98 in https://github.com/sugarlabs/musicblocks/pull/11424
* fix: preserve collapsed Note labels in exported block artwork by @SiddheshCodes4554 in https://github.com/sugarlabs/musicblocks/pull/11510
* fix(turtle): ignore stale shell image loads by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/10279
* fix(turtles): guard against null infoDict in Turtles.add by @kartikktripathi in https://github.com/sugarlabs/musicblocks/pull/11223
* fix(painter): draw hollow lines along the line, not the mouse heading by @aaditya755 in https://github.com/sugarlabs/musicblocks/pull/11505
* fix(workspace): reset canvas gestures on touch cancellation by @aarav-pathak in https://github.com/sugarlabs/musicblocks/pull/10884
* fix(themebox): keep highcontrast on OS theme change (Fixes #11540) by @Ashu-213 in https://github.com/sugarlabs/musicblocks/pull/11541
* fix: keep focus in block label inputs when clicking inside them by @PaulitePavitra in https://github.com/sugarlabs/musicblocks/pull/11321
* perf(git-tutorial): lazy-load tutorial videos per active step by @xtroon in https://github.com/sugarlabs/musicblocks/pull/11480
* i18n(camera): wrap error messages in _() by @saisumanthvadla in https://github.com/sugarlabs/musicblocks/pull/10472
* fix(planet): build global card share urls from current host by @whyankush07 in https://github.com/sugarlabs/musicblocks/pull/11622
* fix(tempo): name the row's own range for non-numeric BPM input by @learnerabhinavdwivedi-droid in https://github.com/sugarlabs/musicblocks/pull/11319
* fix(selection): keep stacks whole when undoing a bulk delete by @shantanukumar22 in https://github.com/sugarlabs/musicblocks/pull/11378
* perf: lazy load JavaScript Editor vendor libraries by @xtroon in https://github.com/sugarlabs/musicblocks/pull/11390
* fix(blocks): mark the mouse running when an event starts its action by @netram75 in https://github.com/sugarlabs/musicblocks/pull/11406
* fix(painter): clip wrapped forward moves at canvas edges for exact distance by @vincentKiee in https://github.com/sugarlabs/musicblocks/pull/11520
* fix(modewidget): keep the Define Mode block when closing after Save by @netram75 in https://github.com/sugarlabs/musicblocks/pull/11528
* fix(help): stop welcome tour reopening on every page load by @AdityaxDeore in https://github.com/sugarlabs/musicblocks/pull/11419
* fix(musickeyboard): keep added sixteenth notes editable by @learnerabhinavdwivedi-droid in https://github.com/sugarlabs/musicblocks/pull/11450
* fix(legobricks): keep 1000ms and merged non-background columns by @vincentKiee in https://github.com/sugarlabs/musicblocks/pull/11550
* fix: repaint sidebar palette buttons on theme switch (fixes #5825) by @Piyush0000 in https://github.com/sugarlabs/musicblocks/pull/7228
* fix(tone): initialize new instrument volume via initSynthVolume by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/11283
* fix(pitchslider): keep range within limits and show full frequency by @AdityaGupta-source in https://github.com/sugarlabs/musicblocks/pull/11530
* fix(musickeyboard): show shortcut letters on white padding keys by @devsedoc in https://github.com/sugarlabs/musicblocks/pull/11543
* fix(rhythm): stop doTie from double-advancing turtleTime by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/11355
* fix(chordbuilder): translate preset names and scale name by @devsedoc in https://github.com/sugarlabs/musicblocks/pull/11547
* Chore: new translations by @walterbender in https://github.com/sugarlabs/musicblocks/pull/11641
* chore: add missing strings by @walterbender in https://github.com/sugarlabs/musicblocks/pull/11675
* test(export): check ABC and Lilypond exports sound the same by @BarbieRajput in https://github.com/sugarlabs/musicblocks/pull/11663
* test(mxml): add MusicXML export/import round-trip conformance harness by @BarbieRajput in https://github.com/sugarlabs/musicblocks/pull/10794
* docs(debugging): repair broken section links by @debojitdey037 in https://github.com/sugarlabs/musicblocks/pull/11632
* docs(guide-ja): fix broken in-page anchor links by @debojitdey037 in https://github.com/sugarlabs/musicblocks/pull/11631
* docs: fix internal anchor links in README by @debojitdey037 in https://github.com/sugarlabs/musicblocks/pull/11630
* chore: new translations for AR, DE, FR, HE, IT, JA, PT by @walterbender in https://github.com/sugarlabs/musicblocks/pull/11817
* fix(pitch): name number to pitch in the current temperament by @techykartik07 in https://github.com/sugarlabs/musicblocks/pull/11558
* fix(munsell): guard getcolor against non-numeric and non-finite inputs by @Aryan-Lade in https://github.com/sugarlabs/musicblocks/pull/11509
* fix(mxml): write triplet 128th notes at their true length by @krishbuilds01 in https://github.com/sugarlabs/musicblocks/pull/11431
* fix: round tempo set by clicking the canvas by @Himanshusolanki24 in https://github.com/sugarlabs/musicblocks/pull/11569
* fix(logo): guard detached status matrix value blocks by @SamsDevForge in https://github.com/sugarlabs/musicblocks/pull/11577
* fix(planet): keep the like tooltip in step with the like state and translate it by @vedant21-oss in https://github.com/sugarlabs/musicblocks/pull/11567
* fix(palette): guard localStorage.kanaPreference reads against SecurityError by @harshalsp07 in https://github.com/sugarlabs/musicblocks/pull/11580
* fix(ci): compare Jest errors accurately and show error previews by @jaydeep83721-dev in https://github.com/sugarlabs/musicblocks/pull/11642
* fix(reflection): keep asterisks in link URLs out of italics by @sahilphad07-sudo in https://github.com/sugarlabs/musicblocks/pull/10429
* fix(js-export): reject non-finite indices in setHeapEntry by @Dotify71 in https://github.com/sugarlabs/musicblocks/pull/11473
* fix: normalize browser language tag casing by @sachin9919 in https://github.com/sugarlabs/musicblocks/pull/11661
* fix: accept CR-only line endings in Scala scale files by @sachin9919 in https://github.com/sugarlabs/musicblocks/pull/11609
* fix(intervals): validate positive finite ratios in RatioIntervalBlock and setRatioInterval by @SiddheshCodes4554 in https://github.com/sugarlabs/musicblocks/pull/11659
* fix(pitch): use evaluated arg1 in OutputToolsBlocks for computed numeric inputs by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/11636
* fix(tone): match typed instrument names in Set Instrument regardless of case by @sahilphad07-sudo in https://github.com/sugarlabs/musicblocks/pull/10465
* fix(save): fill HTML placeholders in one pass by @krishbuilds01 in https://github.com/sugarlabs/musicblocks/pull/11662
* fix(blocks): follow the repair's new parent when checking for loops by @Rishux98 in https://github.com/sugarlabs/musicblocks/pull/11575
* fix: restore arg-clamp connections and slots on undo/redo (#11585) by @ace-tk in https://github.com/sugarlabs/musicblocks/pull/11586
* fix(harmony): handle numeric pitches and 0 (fixes #11388) by @jay231217sin-arch in https://github.com/sugarlabs/musicblocks/pull/11439
* chore: restore long strings by @walterbender in https://github.com/sugarlabs/musicblocks/pull/11827
* fix(project-manager): keep a project that fails to load at startup by @netram75 in https://github.com/sugarlabs/musicblocks/pull/11584
* fix(volume): make setsynthvolume2 extend FlowClampBlock by @muditjain2204 in https://github.com/sugarlabs/musicblocks/pull/11468
* fix(tone): guard timbre updates on stopTurtle in DisBlock and VibratoBlock by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/11635
* fix(abc): preserve dynamics during import by @Pyara-Singh in https://github.com/sugarlabs/musicblocks/pull/11613
* fix(abc): keep a pickup when its key comes before the meter by @Arav-Arun in https://github.com/sugarlabs/musicblocks/pull/11606
* fix(lilypond): drop the staff of rests for a drum-only turtle by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/11523
* fix(notation): write no tie between rests by @Rishux98 in https://github.com/sugarlabs/musicblocks/pull/11501
* fix(musicxml): place negative tempo offsets on the intended beat by @ouroboros1X in https://github.com/sugarlabs/musicblocks/pull/11352
* fix: remove WrapModeBlock.arg so selected wrap mode is used by @amritansh-mishra in https://github.com/sugarlabs/musicblocks/pull/11060
* fix(temperament): select the saved tuning in Set temperament by @sarthak0116 in https://github.com/sugarlabs/musicblocks/pull/11617
* fix(turtles): keep the saved pen shade and grey when a project reopens by @Rishux98 in https://github.com/sugarlabs/musicblocks/pull/11650
* fix(ui): centre the canvas error box on high-density screens by @rish106-hub in https://github.com/sugarlabs/musicblocks/pull/11604
* fix: keep the block action wheel below the toolbar by @SuspiciousChip in https://github.com/sugarlabs/musicblocks/pull/11490
* fix(planet): copy the share link with the flags you picked by @vedant21-oss in https://github.com/sugarlabs/musicblocks/pull/11595
* fix(planet): don't accept only spaces in the publish and report forms by @vedant21-oss in https://github.com/sugarlabs/musicblocks/pull/11596
* fix(chordbuilder): stop playback when the progression is edited by @sanchit955 in https://github.com/sugarlabs/musicblocks/pull/11709
* fix(server): enforce static file allowlist and decode traversal bypass (Fixes #10369) by @sisodiaumang in https://github.com/sugarlabs/musicblocks/pull/10538
* test(blocks): expect hasCycle to catch repaired parent loop after #11575 by @muditjain2204 in https://github.com/sugarlabs/musicblocks/pull/11832
* fix(planet): make project sharing usable from the keyboard by @jayptl-me in https://github.com/sugarlabs/musicblocks/pull/11633
* i18n: complete Hindi translation by @sarthak0116 in https://github.com/sugarlabs/musicblocks/pull/11646
* fix(logo): propagate Break from Calculate and clean up caller loop state by @chakri-1515 in https://github.com/sugarlabs/musicblocks/pull/11016
* fix(planet): validate data before trashing workspace in loadProjectFromData by @Dotify71 in https://github.com/sugarlabs/musicblocks/pull/11042
* fix(lilypond): correct mixed-duration tuplet fractions by @priyanshuuu777 in https://github.com/sugarlabs/musicblocks/pull/11094
* fix(js-export): share boxes used across stacks through setBox/getBox by @rupeshkumar92a-arch in https://github.com/sugarlabs/musicblocks/pull/9957
* ci: migrate pull_request_target workflows to workflow_run by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/10765
* feat(help): add slide quick-jump selector to Take a Tour (part 3 of 3) by @Akshita-tech17 in https://github.com/sugarlabs/musicblocks/pull/11493
* fix(meter): reschedule onEveryBeatDo interval on tempo or meter change by @NamanjainAkt in https://github.com/sugarlabs/musicblocks/pull/11371
* fix: tune harmonics and cents from the temperament's starting pitch by @abhiraj75 in https://github.com/sugarlabs/musicblocks/pull/10729
* feat(mxml): import accents as set relative volume blocks by @Arav-Arun in https://github.com/sugarlabs/musicblocks/pull/11466
* fix(midi): start the notes inside a Note together with it by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/11403
* feat(pitchslider): add reference-tone mode and live beat-rate display (#10922) by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/10928
* fix(blocks): preserve backward stack until clamp finishes by @Sauvi72 in https://github.com/sugarlabs/musicblocks/pull/10838
* fix(singer): start each note inside a Note when the last one ends by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/11395
* fix(plugins): quote Blob registry keys, guard script removal, and roll back failed entries by @riteshvish02 in https://github.com/sugarlabs/musicblocks/pull/11426
* fix(trash): safely reconnect restored stacks to their original docks by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/11429
* feat(abc): import accents as set relative volume blocks by @Arav-Arun in https://github.com/sugarlabs/musicblocks/pull/11464
* fix(notation): write a pickup of any length as a pickup by @Arav-Arun in https://github.com/sugarlabs/musicblocks/pull/11460
* fix(abc): write notes shorter than a 128th at true length by @krishbuilds01 in https://github.com/sugarlabs/musicblocks/pull/11516
* fix(legobricks): keep the end of the scan when merging column boundaries by @learnerabhinavdwivedi-droid in https://github.com/sugarlabs/musicblocks/pull/11599
* fix: stop the running program before replacing the project by @shankywho in https://github.com/sugarlabs/musicblocks/pull/11487
* chore: remove tracked .DS_Store by @Sravan-0802 in https://github.com/sugarlabs/musicblocks/pull/11498
* chore: remove commented-out code by @Sravan-0802 in https://github.com/sugarlabs/musicblocks/pull/11496
* chore(deps): remove unused gulp-prettier and @babel/eslint-parser by @Sravan-0802 in https://github.com/sugarlabs/musicblocks/pull/11497
* fix(graphics): keep box and argument values for graphics in a Note by @aaditya755 in https://github.com/sugarlabs/musicblocks/pull/11504
* perf(activity): remove the Firefox zoom timer by @kritikhatri in https://github.com/sugarlabs/musicblocks/pull/11628
* fix(ornament): isolate Glide clamp listeners on repeated execution by @dhruv-prajapati-23 in https://github.com/sugarlabs/musicblocks/pull/11316
* fix(activity): reset currentGrid on Clear Screen by @adi-dev101 in https://github.com/sugarlabs/musicblocks/pull/11640
* fix(i18n): point the Spanish guide url at the Spanish guide by @anugrah55 in https://github.com/sugarlabs/musicblocks/pull/11456
* docs(guide-es): show the Phrase Maker button icons and fix 3 links (Fixes #11521) by @anugrah55 in https://github.com/sugarlabs/musicblocks/pull/11522
* fix(loader): show a message when startup takes too long by @kritikhatri in https://github.com/sugarlabs/musicblocks/pull/11552
* refactor(planet): replace remaining innerHTML with DOM APIs by @Sravan-0802 in https://github.com/sugarlabs/musicblocks/pull/11491
* fix(utils): return 0 from LCD when both arguments are zero by @rajanpanth in https://github.com/sugarlabs/musicblocks/pull/11245
* fix(toolbar): prevent Help dropdown clipping on small screens by @nikhilengineer21-bit in https://github.com/sugarlabs/musicblocks/pull/11401
* feat(abc): import slurs as slur blocks by @Arav-Arun in https://github.com/sugarlabs/musicblocks/pull/11462
* fix(sampler): reuse the open window instead of duplicating its toolbar by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/10430
* fix(widgets): preserve isInputON on blur (Fixes #11553) by @Ashu-213 in https://github.com/sugarlabs/musicblocks/pull/11554
* fix(sampler): detach upload listener when the dialog is cancelled by @pulkitlyt in https://github.com/sugarlabs/musicblocks/pull/11603
* fix(plugins): handle XHR/FileReader failures and rejected plugin payloads by @ekanshbannsal in https://github.com/sugarlabs/musicblocks/pull/11670
* fix(reflection): recover session queue and loading flags on async errors by @ekanshbannsal in https://github.com/sugarlabs/musicblocks/pull/11668
* test: improve mb-dialog unit test coverage by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/11686
* fix: preserve offline commit drafts across tabs by @mahesh-09-12 in https://github.com/sugarlabs/musicblocks/pull/9158
* fix(pitchstaircase): stop active playback before switching modes by @mahesh-09-12 in https://github.com/sugarlabs/musicblocks/pull/11601
* ci(i18n): fail when new hardcoded UI strings are added by @BarbieRajput in https://github.com/sugarlabs/musicblocks/pull/11647
* fix(phrasemaker): keep both values of arc and set xy rows by @shubhamrai9122-creator in https://github.com/sugarlabs/musicblocks/pull/11692
* fix(rhythm): count rhythm and tuplet notes in counting runs by @netram75 in https://github.com/sugarlabs/musicblocks/pull/11679
* fix(volume): end set synth volume with the clamp around it by @shubhamrai9122-creator in https://github.com/sugarlabs/musicblocks/pull/11691
* fix(graphics): run Background and Set font in order inside a Note by @aaditya755 in https://github.com/sugarlabs/musicblocks/pull/11712
* fix(musickeyboard): clear each chord key when its own tone ends by @harshwardhan-kp in https://github.com/sugarlabs/musicblocks/pull/11710
* fix(a11y): translate screen-reader labels for workspace blocks by @shubhamrai9122-creator in https://github.com/sugarlabs/musicblocks/pull/11137
* fix(synth): track active effect-chain owner and use targeted disconnect by @chakri-1515 in https://github.com/sugarlabs/musicblocks/pull/11655
* feat(jseditor): add a11y, help guard, and fix titlebar Tab order by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/11180
* fix(rhythmruler): bound tap durations to tapped cell value by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/11357
* fix(grid): ignore musical staff overlays in Turtle Blocks mode by @adi-dev101 in https://github.com/sugarlabs/musicblocks/pull/11638
* fix(rhythm): prevent nested Multiply Note Value from zeroing the beat factor by @dhruv-prajapati-23 in https://github.com/sugarlabs/musicblocks/pull/11624
* fix(tone): apply volume clamp to instrument set inside it (Fixes #11723) by @Siddhanthguptaa in https://github.com/sugarlabs/musicblocks/pull/11725
* fix(timbre): sync add-filter state and guard double-click (Fixes #11453) by @Ashu-213 in https://github.com/sugarlabs/musicblocks/pull/11454
* fix(notation): write a pitch that Map Pitch to Drum plays as its drum by @Rishux98 in https://github.com/sugarlabs/musicblocks/pull/11687
* fix(heap): preserve access to existing entries beyond 1000 by @SiddheshCodes4554 in https://github.com/sugarlabs/musicblocks/pull/11730
* fix(musickeyboard): anchor MIDI pitch class at middle C in every EDO by @sanchit955 in https://github.com/sugarlabs/musicblocks/pull/11740
* fix: prevent GIF trails while preserving pen artwork by @sumitgupta2008 in https://github.com/sugarlabs/musicblocks/pull/11221
* fix(reflection): block SVG, tag, attribute, and CSS escape XSS bypasses by @riteshvish02 in https://github.com/sugarlabs/musicblocks/pull/11003
* fix(practice): require two real piano keys in level 10 (Fixes #11721) by @Siddhanthguptaa in https://github.com/sugarlabs/musicblocks/pull/11722
* fix(logo): keep On event actions queued when Stop runs (Fixes #11724) by @Siddhanthguptaa in https://github.com/sugarlabs/musicblocks/pull/11726
* fix(git): prevent false unsaved changes popup on commit switch and theme dialog by @CreatorsHiring in https://github.com/sugarlabs/musicblocks/pull/11608
* fix(practice): prevent stale tabs from overwriting Explorer Journal notes by @jayptl-me in https://github.com/sugarlabs/musicblocks/pull/11634
* fix(planet): show local projects when the planet opens before the server answers by @vedant21-oss in https://github.com/sugarlabs/musicblocks/pull/11565
* fix(pitch): preserve explicit octave zero during execution by @priyanshuuu777 in https://github.com/sugarlabs/musicblocks/pull/11768
* fix(abc): preserve composite meter during import by @priyanshuuu777 in https://github.com/sugarlabs/musicblocks/pull/11770
* fix(scripts): sort traversal and track duplicate symbol exports by @muditjain2204 in https://github.com/sugarlabs/musicblocks/pull/11448
* fix(i18n): correct Arabic help description by @Upinderjit23 in https://github.com/sugarlabs/musicblocks/pull/11784
* fix: guard against disconnected pitch note slot in NumberBlocks by @kartikktripathi in https://github.com/sugarlabs/musicblocks/pull/11794
* refactor: name temperament layout and timing values by @dhruv-prajapati-23 in https://github.com/sugarlabs/musicblocks/pull/11314
* test(git): initialize restore id fields in GitDropdownUI mock (#11905) by @Harshpreet-del in https://github.com/sugarlabs/musicblocks/pull/11906
* fix(js-import): reject switch cases that fall through by @Sravan-0802 in https://github.com/sugarlabs/musicblocks/pull/11305
* fix(flow): play Backward in time inside Duplicate and Arpeggio by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/11368
* `test: characterize DuplicateBlock queueing and factor nesting` by @ashwinkr528-byte in https://github.com/sugarlabs/musicblocks/pull/11648
* feat: add CC0 Sonic Pi electronic percussion samples (Related to #1473) by @aarav-pathak in https://github.com/sugarlabs/musicblocks/pull/9879
* fix: reset rhythm ruler state after completion by @priyanshuuu777 in https://github.com/sugarlabs/musicblocks/pull/10527
* fix: prevent project overwrite after loading in a background tab by @shankywho in https://github.com/sugarlabs/musicblocks/pull/11518
* fix(plugins): track block ownership when deleting plugins by @prashant-pratap-singh in https://github.com/sugarlabs/musicblocks/pull/11676
* fix(boxes): step solfege in a box named by a text block by @harshi-codes in https://github.com/sugarlabs/musicblocks/pull/11702
* fix(rhythmruler): guard out-of-bounds rulers and invalid note durations in __loop by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/11707
* fix(rhythmruler): cancel interrupted pointer gestures by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/10278
* fix(ensemble): evaluate the New mouse name only once by @SiddheshCodes4554 in https://github.com/sugarlabs/musicblocks/pull/11734
* fix: preserve seven-note meantone spelling by @aditya-t-045 in https://github.com/sugarlabs/musicblocks/pull/10416
* fix(pitchdrummatrix): play the note before its drum again by @Rishux98 in https://github.com/sugarlabs/musicblocks/pull/11748
* fix(lilypond): skip marker args when finding repeat start by @Ashu-213 in https://github.com/sugarlabs/musicblocks/pull/11762
* fix(base64): remove unused base64Utils and always btoa in PitchStairc… by @muditjain2204 in https://github.com/sugarlabs/musicblocks/pull/11798
* fix: apply typed BPM before saving tempo by @tusharrr5 in https://github.com/sugarlabs/musicblocks/pull/11544
* test(flow): remove obsolete inDuplicate assertions from DuplicateBlock tests by @UtkarshAnandd in https://github.com/sugarlabs/musicblocks/pull/12019
* fix(midi): reopen saved drum tracks with their own drums by @theayushagarwal in https://github.com/sugarlabs/musicblocks/pull/11755
* fix(midi): import shared drum keys as the drum they are named after by @theayushagarwal in https://github.com/sugarlabs/musicblocks/pull/11751
* fix(musickeyboard): handle simultaneous touch inputs independently by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/11800
* fix(midi): write the notes a Neighbor block plays by @Rishux98 in https://github.com/sugarlabs/musicblocks/pull/11391
* fix(tone): give each effect clamp run its own listener by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/11435
* feat(help): check computed visibility and announce tour slides (part 2 of 3) by @Akshita-tech17 in https://github.com/sugarlabs/musicblocks/pull/11492
* fix(intervals): restore musical state after measurement by @priyanshuuu777 in https://github.com/sugarlabs/musicblocks/pull/11587
* fix(musickeyboard): save a drum picked in the grid as Play Drum by @netram75 in https://github.com/sugarlabs/musicblocks/pull/11684
* refactor(utils): use the shared LETTER_SEMITONES table by @adrish-mage in https://github.com/sugarlabs/musicblocks/pull/11736
* fix: keep system dialogs compact responsive on mobile by @Himani78116 in https://github.com/sugarlabs/musicblocks/pull/11780
* fix(search): accept typing as soon as block search opens by @dhruv-prajapati-23 in https://github.com/sugarlabs/musicblocks/pull/11716
* fix(canvas): preserve workspace scale after returning to portrait by @dhruv-prajapati-23 in https://github.com/sugarlabs/musicblocks/pull/11718
* fix(blocks): undo only blocks changed by a box rename by @Harshpreet-del in https://github.com/sugarlabs/musicblocks/pull/11849
* fix(ensemble): nth mouse name skips trashed and companion mice by @sanchit955 in https://github.com/sugarlabs/musicblocks/pull/11790
* docs(examples): fix local guide links by @debojitdey037 in https://github.com/sugarlabs/musicblocks/pull/11820
* fix(meter): use translated action name in on-every-beat block by @vaibhavkothari33 in https://github.com/sugarlabs/musicblocks/pull/11767
* fix(js-export): skip unsupported blocks instead of emptying the export by @Satyam087 in https://github.com/sugarlabs/musicblocks/pull/9054
* fix(lilypond): avoid global isBuiltInMode redeclaration by @Harshpreet-del in https://github.com/sugarlabs/musicblocks/pull/12033
* test(intervals): verify nested arpeggio factors (Related to #12015) by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/12048
* fix(js-export): keep tempo and pitch values the blocks accept by @pjCodes13 in https://github.com/sugarlabs/musicblocks/pull/12055
* feat(examples): add mbira dzavadzimu project by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/11839
* fix(timbre): keep timbre effects after a run and sync vibrato rate edits by @skx56 in https://github.com/sugarlabs/musicblocks/pull/11968
* refactor(musickeyboard): extract layout methods into MusicKeyboardLayout by @lisirr220528-cmd in https://github.com/sugarlabs/musicblocks/pull/12064
* fix(rhythm): use unique listeners for Swing and RhythmicDot clamps by @Shivam-processing in https://github.com/sugarlabs/musicblocks/pull/11644
* i18n: translate temperament name in canvas centre label by @niteshislol in https://github.com/sugarlabs/musicblocks/pull/11836
* fix(legobricks): save solfege rows as pitches, not rests by @mihirr-spec in https://github.com/sugarlabs/musicblocks/pull/11970
* fix(rhythm): store fractional noteValue for rhythm2 blocks by @Devansh-18155 in https://github.com/sugarlabs/musicblocks/pull/11960
* fix(meter): return a whole number from notes played by @piyushrajyadav in https://github.com/sugarlabs/musicblocks/pull/11983
* fix: bump Ashutosh's Major version 7->11 by @vyagh in https://github.com/sugarlabs/musicblocks/pull/11652
* fix(tempo): give the BPM input an accessible name by @YashasP19 in https://github.com/sugarlabs/musicblocks/pull/12018
* fix(blocks): keep custom notes linked to renamed temperaments on merge by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/11494
* fix: keep the Tempo ball and click in sync when BPM changes by @lakshyaog in https://github.com/sugarlabs/musicblocks/pull/12021
* fix(toolbar): prevent language dropdown clipping on small screens by @pmashubb2005-cell in https://github.com/sugarlabs/musicblocks/pull/12022
* fix(lilypond): repair dead links in exported files by @pjCodes13 in https://github.com/sugarlabs/musicblocks/pull/12053
* fix(midi): write the part of a staccato note that sounds by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/11413
* fix(blocks): repair silence removal links and null guards by @SreeramRishitha in https://github.com/sugarlabs/musicblocks/pull/11618
* fix(utils): stop nearestBeat walking a huge finite beat count by @rajanpanth in https://github.com/sugarlabs/musicblocks/pull/11246
* feat(mxml): import slurs as slur blocks by @adrish-mage in https://github.com/sugarlabs/musicblocks/pull/11382
* fix(play-only): hide the block palette in play only mode by @arihntk in https://github.com/sugarlabs/musicblocks/pull/12058
* fix(palette): close open subpalette when hiding blocks on play by @xtroon in https://github.com/sugarlabs/musicblocks/pull/11727
* fix(grid): update the staff when a new key is chosen by @Arav-Arun in https://github.com/sugarlabs/musicblocks/pull/11864
* fix(project): keep the open project when a file cannot be loaded by @Rishux98 in https://github.com/sugarlabs/musicblocks/pull/11828
* fix(i18n): detect active Japanese variant in LanguageBox.hide() by @miracledre4mer in https://github.com/sugarlabs/musicblocks/pull/11793
* fix: unlock block zoom after resize errors by @dhruv-prajapati-23 in https://github.com/sugarlabs/musicblocks/pull/11315
* chore: remove unused js/background.js by @Sravan-0802 in https://github.com/sugarlabs/musicblocks/pull/11919
* chore: remove unused js/BlocksDependencies.js by @Sravan-0802 in https://github.com/sugarlabs/musicblocks/pull/11920
* fix(blocks): undo duplicated and pasted blocks by @purva-rgb in https://github.com/sugarlabs/musicblocks/pull/11933
* fix(export): write changing forever loops in full passes (Fixes #2039) by @arnavarya001 in https://github.com/sugarlabs/musicblocks/pull/11951
* fix(palette): let undo take back a block added from Search by @anurag-mitti in https://github.com/sugarlabs/musicblocks/pull/11988
* fix(keyboard): record arrow-key block moves for undo by @anurag-mitti in https://github.com/sugarlabs/musicblocks/pull/12004
* fix(rubrics): align stale category labels and Dot scoring (Fixes #8456) by @arnavarya001 in https://github.com/sugarlabs/musicblocks/pull/11950
* chore(i18n): refine Japanese translations for Time Travel panel strings by @Arbeit2025 in https://github.com/sugarlabs/musicblocks/pull/10614
* ci: check merge queue readiness and guard required jobs by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/11786
* perf(startup): stop prefetching the unused mp4 splash video by @Sravan-0802 in https://github.com/sugarlabs/musicblocks/pull/11986
* ci: add workflow_run bot to compare PR failures against master by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/11878
* fix(blocks): read numbers given as text in full in the math blocks by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9865
* perf(painter): replace scroll pixel readbacks with drawImage and resize buffer by @chakri-1515 in https://github.com/sugarlabs/musicblocks/pull/11514
* fix(media): run Erase media in order inside a Note by @adi-dev101 in https://github.com/sugarlabs/musicblocks/pull/11909
* fix(boxes): increment solfege through generic boxes by @ouroboros1X in https://github.com/sugarlabs/musicblocks/pull/11976
* chore(js-export): remove the unused constraints table from interface.js by @pjCodes13 in https://github.com/sugarlabs/musicblocks/pull/12122
* fix(js-export): keep accidental and invert pickers (Fixes #12118) by @kamranp03 in https://github.com/sugarlabs/musicblocks/pull/12120
* fix(piemenus): fit the instrument wheel inside the visible workspace by @dhruv-prajapati-23 in https://github.com/sugarlabs/musicblocks/pull/11720
* fix(i18n): make seven Mode and Temperament widget messages translatable by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/11750
* fix(lilypond): quote swing tempo text by @krishbuilds01 in https://github.com/sugarlabs/musicblocks/pull/11927
* fix(lilypond): write the notes inside a note one after another by @anugrah55 in https://github.com/sugarlabs/musicblocks/pull/11971
* fix(js-export): keep the condition of an If block when exporting to JavaScript by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/8909
* refactor(musickeyboard): extract save method by @ouroboros1X in https://github.com/sugarlabs/musicblocks/pull/11779
* fix(graphics): apply the Wrap block to graphics inside a Note by @theayushagarwal in https://github.com/sugarlabs/musicblocks/pull/12043
* feat(synth): expose built-in pluck synth in voicename UI by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/12133
* fix(program): use valid JSON data URL in SaveHeap and SaveDict by @muditjain2204 in https://github.com/sugarlabs/musicblocks/pull/12141
* fix(js-export): preserve indirect box reads and writes by @mohanshichhabra-ops in https://github.com/sugarlabs/musicblocks/pull/12194
* test: cover unsafe URLs and makeblock args in ProgramBlocks by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/12239
* fix(abc): leave rests out of chords with real pitches by @krishbuilds01 in https://github.com/sugarlabs/musicblocks/pull/11996
* fix: keep every variable of a declaration when importing JavaScript by @mdimamhosen in https://github.com/sugarlabs/musicblocks/pull/12212
* fix(js-export): export namedarg block using privateData index by @Himesh9966 in https://github.com/sugarlabs/musicblocks/pull/11743
* fix(pitchstaircase): stop playback before editing steps (Fixes #12037) by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/12038
* fix(midi): write the pitch a Harmonic block plays by @Rishux98 in https://github.com/sugarlabs/musicblocks/pull/12047
* fix(i18n): make tuner, sampler tuner and LEGO capture text translatable by @Gohil-Parikshitsinh in https://github.com/sugarlabs/musicblocks/pull/12125
* fix(meter): play the every-beat action at its mouse's tempo and key by @netram75 in https://github.com/sugarlabs/musicblocks/pull/12128
* fix(export): leave out drums silenced by Skip notes by @anurag-mitti in https://github.com/sugarlabs/musicblocks/pull/12017
* fix(singer): keep the font when counting notes by @niteshsaini9568 in https://github.com/sugarlabs/musicblocks/pull/12136
* fix(ornament): give each Staccato, Slur and Neighbor run its own listener by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/11588
* fix(midi): preserve repeated note-ons for the same pitch by @shivv23 in https://github.com/sugarlabs/musicblocks/pull/11752
* fix: improve keyboard shortcuts visibility across screen sizes by @Himani78116 in https://github.com/sugarlabs/musicblocks/pull/11773
* fix(synth): let a Crescendo get louder on piano and other balanced instruments by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/12255
* perf(legobricks): reuse the shared canvas for the eye dropper by @Sravan-0802 in https://github.com/sugarlabs/musicblocks/pull/11998
* fix(meter): save strong beat blocks with the translated action name by @Abhaysiri in https://github.com/sugarlabs/musicblocks/pull/11797
* fix(toolbar): prevent theme menu clipping on small screens by @skx56 in https://github.com/sugarlabs/musicblocks/pull/11969
* fix(js-export): import scale degrees as their own block (Fixes #12195) by @kamranp03 in https://github.com/sugarlabs/musicblocks/pull/12199
* feat(examples): add sitar project in raga Yaman by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/12031
* fix(pitch): let transposed notes reach octave 0 in meantone by @techykartik07 in https://github.com/sugarlabs/musicblocks/pull/12034
* fix(piemenus): give mode names more room in Set Pitch Preview by @dhruv-prajapati-23 in https://github.com/sugarlabs/musicblocks/pull/12158
* feat(examples): add lute project with Galilei's 18:17 frets by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/12173
* fix(toolbar): prevent Save dropdown clipping on small screens by @pmashubb2005-cell in https://github.com/sugarlabs/musicblocks/pull/12177
* fix(dict): guard SerializeDict against prototype properties and unsafe keys by @ArushSingla in https://github.com/sugarlabs/musicblocks/pull/12124
* fix(singer): key crescendoInitialVolume by DEFAULTVOICE value by @ArushSingla in https://github.com/sugarlabs/musicblocks/pull/12113
* fix(jseditor): make breakpoint labels translatable by @kamranp03 in https://github.com/sugarlabs/musicblocks/pull/12110
* fix(temperament): give the edit form inputs accessible names by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/12229
* fix(widgets): make toolbar frequency readouts readable by @sanskarjoshiii in https://github.com/sugarlabs/musicblocks/pull/12221
* fix(midi): hold a tied note instead of striking it twice by @netram75 in https://github.com/sugarlabs/musicblocks/pull/11084
* fix(musicutils): handle lowercase roots and accidental bounds in getNoteFromInterval (Closes #11472) by @Aryan-Lade in https://github.com/sugarlabs/musicblocks/pull/11478

## New Contributors
* @Eshiv-Pandey made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8734
* @sahiljadhav7 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8799
* @codedbyanup made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8838
* @jamalkamaladdin made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8853
* @rmz-oz made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8892
* @Anusha0501 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8824
* @shiaho777 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8904
* @adrish-mage made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8933
* @Sumit1080 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8654
* @chiragmalik3553-tech made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8975
* @Himanshu2649 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8995
* @ChirayuPoddar made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9037
* @Abhist17 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8979
* @sanyamgarg023-dev made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9047
* @aakarshitv made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9061
* @h55n made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9097
* @jaydeep83721-dev made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9087
* @Mrun25 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9143
* @chakri-1515 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9117
* @amanbn8 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9113
* @abhiraj75 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9193
* @riteshvish02 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9206
* @notstanzinn made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9104
* @Shafiya07 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9225
* @Prithvi-gif made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9218
* @vidhisingh24 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9119
* @aarav-pathak made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9160
* @Bhavesh-More made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9282
* @Ashu-213 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9212
* @tusharkumar-coder made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9303
* @uvv-01 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9310
* @palakv07 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9152
* @vikash2006-dot made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9274
* @anugrah55 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9396
* @parvarh26 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9368
* @feastyr69 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9429
* @priyanshuuu777 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9391
* @shubhamrai9122-creator made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9481
* @thadidaniel-ctrl made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9505
* @titanstride made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9502
* @whyankush07 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9470
* @nicoleadam7890a-code made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9596
* @tushaar-05 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9474
* @ydvvdinesh made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9682
* @vedant21-oss made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9666
* @Shubham-Padkonde made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9840
* @akshat-lakhera made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9772
* @anshuman83-40 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9771
* @ryaan2026 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9724
* @JawaharDinakaran made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9685
* @ptr25 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9814
* @youngoat911 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9901
* @Pyara-Singh made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9547
* @sahilphad07-sudo made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9736
* @simransingh7396-dev made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10014
* @sanchit955 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10045
* @sarthak0116 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9190
* @ItsAbir005 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10069
* @SuspiciousChip made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10116
* @coder-Yash886 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10081
* @samyak-jain-dev made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10053
* @kritikhatri made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10210
* @IamShreshth made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10233
* @itsnjstyle27 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10250
* @Siddhanthguptaa made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10260
* @krishbuilds01 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10261
* @BarbieRajput made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10238
* @Mahesh-Nandigam made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10301
* @Piyush0000 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10658
* @ArnabOPP made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10510
* @Arav-Arun made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10586
* @anshurajbisoyi98-ctrl made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10634
* @Sauvi72 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10568
* @AnshikaGupta1602 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10657
* @ADITYASINGH1206 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10542
* @nikhil-singh91 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10730
* @Ethan4582 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10352
* @Gautam5471 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10622
* @Darshanpawar7 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10664
* @Aryan-Lade made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10665
* @inland-taipen made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7983
* @SamsDevForge made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10755
* @Harshith1702 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10302
* @aaditya755 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10858
* @Himanshu0250 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10748
* @harshalsp07 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10898
* @DebugDyanmo made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10590
* @Dotify71 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11011
* @Harshitranjan07 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10621
* @muditjain2204 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10598
* @Taru-Sharma0503 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10825
* @syamv18 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10902
* @ritusinhrathod2-svg made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10917
* @kunaltaydetayde7552-ship-it made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10630
* @SiddheshCodes4554 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10864
* @SreeramRishitha made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10999
* @anonymousd3vil-ops made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11032
* @CreatorsHiring made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10936
* @ouroboros1X made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10979
* @varunn29 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11171
* @niteshsaini9568 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11118
* @adityakumar027 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11116
* @NikhByte made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11008
* @akshj17 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11202
* @kritikaaggarwal05 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11183
* @ekanshbannsal made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11184
* @krushnpatel26 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11170
* @Aryan-kr-jha made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11165
* @Rohitd944 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11053
* @mayanksingh-7974 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11242
* @NitinGangwal made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11241
* @Akshita-tech17 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11256
* @ShreyanshuGhosh made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11007
* @prashant-pratap-singh made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10771
* @Sravan-0802 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11301
* @adityasharma-wrk made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11323
* @vincentKiee made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11304
* @shantanukumar22 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11297
* @prx-my made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11346
* @iabdullahrana made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11135
* @varunjoshi made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11349
* @sumitgupta2008 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11105
* @Medhansh-741 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11269
* @Rishux98 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11385
* @shankywho made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11351
* @learnerabhinavdwivedi-droid made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11376
* @sireeshamaddikari made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11507
* @harshit521 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11273
* @debojitdey037 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11536
* @Ruc-hi21 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11482
* @Sathi-Seth made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10786
* @Himanshusolanki24 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11483
* @devsedoc made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11484
* @vaishnavbharath52-eng made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11193
* @Anurag-S1ngh made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10011
* @Shreshtha280407 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10515
* @PaulitePavitra made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11321
* @saisumanthvadla made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10472
* @AdityaxDeore made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11419
* @AdityaGupta-source made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11530
* @techykartik07 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11558
* @sachin9919 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11661
* @ace-tk made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11586
* @jay231217sin-arch made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11439
* @amritansh-mishra made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11060
* @sisodiaumang made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10538
* @jayptl-me made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11633
* @NamanjainAkt made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11371
* @adi-dev101 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11640
* @nikhilengineer21-bit made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11401
* @pulkitlyt made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11603
* @Upinderjit23 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11784
* @Harshpreet-del made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11906
* @ashwinkr528-byte made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11648
* @harshi-codes made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11702
* @aditya-t-045 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10416
* @tusharrr5 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11544
* @theayushagarwal made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11755
* @vaibhavkothari33 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11767
* @Satyam087 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/9054
* @pjCodes13 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/12055
* @skx56 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11968
* @lisirr220528-cmd made their first contribution in https://github.com/sugarlabs/musicblocks/pull/12064
* @Shivam-processing made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11644
* @niteshislol made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11836
* @mihirr-spec made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11970
* @Devansh-18155 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11960
* @piyushrajyadav made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11983
* @YashasP19 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/12018
* @lakshyaog made their first contribution in https://github.com/sugarlabs/musicblocks/pull/12021
* @pmashubb2005-cell made their first contribution in https://github.com/sugarlabs/musicblocks/pull/12022
* @arihntk made their first contribution in https://github.com/sugarlabs/musicblocks/pull/12058
* @miracledre4mer made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11793
* @purva-rgb made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11933
* @arnavarya001 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11951
* @anurag-mitti made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11988
* @Arbeit2025 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/10614
* @kamranp03 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/12120
* @mohanshichhabra-ops made their first contribution in https://github.com/sugarlabs/musicblocks/pull/12194
* @mdimamhosen made their first contribution in https://github.com/sugarlabs/musicblocks/pull/12212
* @Himesh9966 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11743
* @Gohil-Parikshitsinh made their first contribution in https://github.com/sugarlabs/musicblocks/pull/12125
* @Abhaysiri made their first contribution in https://github.com/sugarlabs/musicblocks/pull/11797
* @ArushSingla made their first contribution in https://github.com/sugarlabs/musicblocks/pull/12124
* @sanskarjoshiii made their first contribution in https://github.com/sugarlabs/musicblocks/pull/12221

**Full Changelog**: https://github.com/sugarlabs/musicblocks/compare/v3.8.0...v3.9.0

## 3.8.0 (2026-09-15)

## What's Changed
* test-suite: renamed actions for clarity by @walterbender in https://github.com/sugarlabs/musicblocks/pull/5747
* test: add unit tests for statistics.js (Resubmission) by @Inuth0603 in https://github.com/sugarlabs/musicblocks/pull/4972
* Fix unresponsive buttons in pie menus by @zealot-zew in https://github.com/sugarlabs/musicblocks/pull/5354
* fix(sw): tighten service-worker caching; precache activities.css by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/5744
* fix: Add input validation to BPMFactorBlock setter to prevent crashes by @7se7en72025 in https://github.com/sugarlabs/musicblocks/pull/5740
* fix: prevent zombie audio by tracking and stopping active voices on halt by @7se7en72025 in https://github.com/sugarlabs/musicblocks/pull/5742
* Harden JS editor console rendering and modernize Lilypond clipboard copy by @Kunal241207 in https://github.com/sugarlabs/musicblocks/pull/5731
* chore: remove debug console statements from jseditor widget by @abhnish in https://github.com/sugarlabs/musicblocks/pull/5567
* feat(logic): complete dynamic MakeBlock types for tempo, volume, and instrument by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/5721
* refactor(phrasemaker): extract pure utilities into PhraseMakerUtils module by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/5735
* chore: remove debug console statements from js/EnsembleBlocks.js by @subhraneel2005 in https://github.com/sugarlabs/musicblocks/pull/5748
* added the unit tests for timbre widget by @lakshay776 in https://github.com/sugarlabs/musicblocks/pull/5712
* added the unit test for phasemaker by @lakshay776 in https://github.com/sugarlabs/musicblocks/pull/5709
* test: add extended unit tests for Turtle-Singer class by @kh-ub-ayb in https://github.com/sugarlabs/musicblocks/pull/5710
* test: add extended unit tests for turtle-painter by @kh-ub-ayb in https://github.com/sugarlabs/musicblocks/pull/5703
* test: add extended unit tests for Trash class by @kh-ub-ayb in https://github.com/sugarlabs/musicblocks/pull/5702
* Add unit tests for pitchstaircase widget (#5135) by @lakshay776 in https://github.com/sugarlabs/musicblocks/pull/5705
* Add unit tests for pitchdrummatrix widget (#5135) by @lakshay776 in https://github.com/sugarlabs/musicblocks/pull/5700
* test: add extended unit tests for Boundary class by @kh-ub-ayb in https://github.com/sugarlabs/musicblocks/pull/5699
* test: add extended unit tests for Turtles class by @kh-ub-ayb in https://github.com/sugarlabs/musicblocks/pull/5697
* Add unit tests for arpeggio widget (#5135) by @lakshay776 in https://github.com/sugarlabs/musicblocks/pull/5698
* Test: Boost generate.js coverage to ~100% with complex stack scenarios by @varruunnn in https://github.com/sugarlabs/musicblocks/pull/5589
* Fix Turtles Regression and Restore Failing Tests by @zealot-zew in https://github.com/sugarlabs/musicblocks/pull/5760
* fix: Prevent stop icon listener accumulation in play debounce logic by @DhyaniKavya in https://github.com/sugarlabs/musicblocks/pull/5754
* Fix Record canvas only, not entire screen by @Laxmi01345 in https://github.com/sugarlabs/musicblocks/pull/4873
* Phase 2: Extract Grid Logic into PhraseMakerGrid Module by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/5736
* Extract UI Logic into PhraseMakerUI Module by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/5737
* test: add extended unit tests for NOTESFLAT and NOTESSHARP by @parthdagia05 in https://github.com/sugarlabs/musicblocks/pull/5684
* test: add unit test coverage for background logic by @parthdagia05 in https://github.com/sugarlabs/musicblocks/pull/5690
* Fix: preserve event listeners when toggling cents slider by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/5569
* Fix infinite loop protection in phrasemaker.js by @Pankajyadav919 in https://github.com/sugarlabs/musicblocks/pull/5728
* revert fa7478914da442e43204ef44972a585e02820266 by @walterbender in https://github.com/sugarlabs/musicblocks/pull/5776
* Fix: npm dev/prod environment handling by @farhan-momin in https://github.com/sugarlabs/musicblocks/pull/5696
* chore(deps): bump tar and electron-builder by @dependabot[bot] in https://github.com/sugarlabs/musicblocks/pull/5777
* Revert "chore(deps): bump tar and electron-builder" by @omsuneri in https://github.com/sugarlabs/musicblocks/pull/5792
* Improve macros.js test coverage and fixed module export in macros.js by @stutijain2006 in https://github.com/sugarlabs/musicblocks/pull/5784
* test: add unit tests for PhraseMakerGrid widget by @kh-ub-ayb in https://github.com/sugarlabs/musicblocks/pull/5805
* test: add unit tests for PhraseMakerUtils widget by @kh-ub-ayb in https://github.com/sugarlabs/musicblocks/pull/5804
* test: add unit tests for PhraseMakerUI widget by @kh-ub-ayb in https://github.com/sugarlabs/musicblocks/pull/5815
* Minimal fix: remove leftover debug logging from plugin evaluation by @DhyaniKavya in https://github.com/sugarlabs/musicblocks/pull/5821
* chore(deps-dev): bump systeminformation from 5.30.7 to 5.31.1 by @dependabot[bot] in https://github.com/sugarlabs/musicblocks/pull/5818
* test: add unit tests for widgetWindows widget by @kh-ub-ayb in https://github.com/sugarlabs/musicblocks/pull/5816
* chore: replace var with const/let across codebase by @vyagh in https://github.com/sugarlabs/musicblocks/pull/5717
* fix(toolbar): sync horizontal scroll icon state on mode switch by @SaaiAravindhRaja in https://github.com/sugarlabs/musicblocks/pull/5173
* refactor(SaveInterface): extract duplicated strings to constants by @WillyEverGreen in https://github.com/sugarlabs/musicblocks/pull/5190
* Expand unit test coverage for logo.js by @severe77 in https://github.com/sugarlabs/musicblocks/pull/5849
* docs: Add AI guidelines section and minor changes by @farhan-momin in https://github.com/sugarlabs/musicblocks/pull/5852
* Fixed Help Tutorial Scrollbar Placement by @rashi-cse in https://github.com/sugarlabs/musicblocks/pull/5850
* test: add unit tests for JSEditor widget by @kh-ub-ayb in https://github.com/sugarlabs/musicblocks/pull/5840
* test: add unit tests for HelpWidget by @kh-ub-ayb in https://github.com/sugarlabs/musicblocks/pull/5836
* test: add unit tests for Oscilloscope widget by @kh-ub-ayb in https://github.com/sugarlabs/musicblocks/pull/5835
* test: improve Tempo widget test coverage and fix JSDOM mocks by @varruunnn in https://github.com/sugarlabs/musicblocks/pull/5823
* feat(accessibility): enable keyboard navigation for toolbar controls by @DhyaniKavya in https://github.com/sugarlabs/musicblocks/pull/5819
* test: improve JSGenerate coverage for error handling and tree printing by @parthdagia05 in https://github.com/sugarlabs/musicblocks/pull/5688
* Chore/production build optimization by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/5532
* Improve test coverage for utils.js (7% → 33%) by @stutijain2006 in https://github.com/sugarlabs/musicblocks/pull/5860
* Enable automatic page reload on language selection by @anshukaushik4700 in https://github.com/sugarlabs/musicblocks/pull/5862
* Fix: JSInterface Global Exposure (Fixes #5671) by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/5674
* Logo Subsystem – Global State Reduction Refactor by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/5593
* Add extended unit tests for MusicBlocks.run behavior by @parthdagia05 in https://github.com/sugarlabs/musicblocks/pull/5539
* Improve palette.js test coverage by @severe77 in https://github.com/sugarlabs/musicblocks/pull/5565
* docs: Enhance documentation for pie menu functions in piemenus.js by @Siddharth-732 in https://github.com/sugarlabs/musicblocks/pull/5628
* fix(search): clicking search result text now creates block (not just icon) by @kartikktripathi in https://github.com/sugarlabs/musicblocks/pull/5764
* Fix staccato/slur listener name collision on nested blocks by @Ady0333 in https://github.com/sugarlabs/musicblocks/pull/5771
* Performance Improvement: Oscilloscope Throttling by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/5741
* refactor(phrasemaker): extract audio playback logic into PhraseMakerAudio module by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/5738
* Resolve Remaining +/- Issues in PieMenuNumber Blocks by @stutijain2006 in https://github.com/sugarlabs/musicblocks/pull/5758
* added the block highlight minimum time threshold by @lakshay776 in https://github.com/sugarlabs/musicblocks/pull/5726
* Fix: remove black empty space in fullscreen mode (#5774) by @anshukaushik4700 in https://github.com/sugarlabs/musicblocks/pull/5775
* test: fix broken tests after deps refactor and logoconstants update by @vyagh in https://github.com/sugarlabs/musicblocks/pull/5877
* Add unit tests for temperament.js to improve coverage by @stutijain2006 in https://github.com/sugarlabs/musicblocks/pull/5894
* Fix: remove debug console.log statements from reflection widget by @DhyaniKavya in https://github.com/sugarlabs/musicblocks/pull/5885
* fixed auto relaod on same language by @vara-prasad-07 in https://github.com/sugarlabs/musicblocks/pull/5881
* Improve test coverage for resolveObject and delayExecution by @Thesmoothengineer in https://github.com/sugarlabs/musicblocks/pull/5895
* test: add unit tests for Reflection widget by @kh-ub-ayb in https://github.com/sugarlabs/musicblocks/pull/5876
* Add IndexedDB integration tests for Planet CacheManager.js by @farhan-momin in https://github.com/sugarlabs/musicblocks/pull/5906
* Test Suite: Add unit tests for Turtle class (part of #5607) by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/5907
* fix: update status window colors in dark mode by @kh-ub-ayb in https://github.com/sugarlabs/musicblocks/pull/5773
* Fix missing inCrescendo.pop() in crescendo end listener by @Ady0333 in https://github.com/sugarlabs/musicblocks/pull/5767
* Test/add aidebugger tests by @kh-ub-ayb in https://github.com/sugarlabs/musicblocks/pull/5939
* De-globalize Activity access: introduce `ActivityContext`, remove `synthutils` `window.activity` stub, keep temporary bridge by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/5936
* Save ~70-120 MB — lazy-cache grid bitmaps & shrink scroll canvas by @Ashutoshx7 in https://github.com/sugarlabs/musicblocks/pull/5929
* Test Suite: Add unit tests for turtledefs Music Blocks mode by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/6004
* Test Suite: Add unit tests for JSInterface validateArgs by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/6001
* Test Suite: Add unit tests for p5-sound-adapter by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/5977
* Add regression tests for core lifecycle and pitch execution in turtle-singer by @mahesh-09-12 in https://github.com/sugarlabs/musicblocks/pull/5981
* Test Suite: Add unit tests for IntervalsBlocks by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/6021
* Test: Improve boundary.js coverage – image onload callback by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/6043
* Architecture Hardening - Remove `window.activity`, Enforce `ActivityContext`, Add Safety Guards by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/6049
* ci: add PR category enforcement with auto-labeling by @Ashutoshx7 in https://github.com/sugarlabs/musicblocks/pull/6062
* fix: resolve all 17 npm dependency vulnerabilities + fix statistics test by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/6106
* Add comprehensive tests for LanguageBox (88.23% coverage) by @anshukaushik4700 in https://github.com/sugarlabs/musicblocks/pull/6119
* docs: expand AI/LLM contribution guidelines and clarify PR workflow by @thevanshit in https://github.com/sugarlabs/musicblocks/pull/5866
* Fix stale delayTimeout execution after Stop by @Ady0333 in https://github.com/sugarlabs/musicblocks/pull/5827
* Fix duplicate listener name collision between DuplicateBlock and Arpe… by @Ady0333 in https://github.com/sugarlabs/musicblocks/pull/5806
* Fix canplay listener and interval accumulation in doUseCamera() by @severe77 in https://github.com/sugarlabs/musicblocks/pull/5837
* Replace blocking prompt() with themed MBDialog helper by @zealot-zew in https://github.com/sugarlabs/musicblocks/pull/5844
* Save 50–115 MB — dispose leaked Tone.js synths & reset audio buffers by @Ashutoshx7 in https://github.com/sugarlabs/musicblocks/pull/5928
* Fix maximize handler affecting only last status header column by @Kunal241207 in https://github.com/sugarlabs/musicblocks/pull/5796
* Fix: Add null/undefined checks for status matrix parent block access by @Kunal241207 in https://github.com/sugarlabs/musicblocks/pull/5813
* perf(blocks): remove redundant indexOf in noteValueNumber by @Rohit-rk07 in https://github.com/sugarlabs/musicblocks/pull/6057
* perf(activity): avoid O(n^2) index lookups in prepareExport by @Rohit-rk07 in https://github.com/sugarlabs/musicblocks/pull/6054
* Fix undefined pause() call in updateBounds by @ssz2605 in https://github.com/sugarlabs/musicblocks/pull/6040
* fix: add async yield mechanism to prevent infinite recursion from freezing UI by @7se7en72025 in https://github.com/sugarlabs/musicblocks/pull/6086
* Fix: ESLint workflow and add pre-commit hooks by @sonalgaud12 in https://github.com/sugarlabs/musicblocks/pull/6159
* fix: replace pause() with delayExecution() in updateBounds (#6038) by @piyushdotcomm in https://github.com/sugarlabs/musicblocks/pull/6166
* Fix toolbar button misalignment after theme change by @anshukaushik4700 in https://github.com/sugarlabs/musicblocks/pull/6018
* optimize block drag interactions by @Ashutoshx7 in https://github.com/sugarlabs/musicblocks/pull/5801
* fix(GraphicsBlocks.test): Add blockList to activity.blocks mock by @sonalgaud12 in https://github.com/sugarlabs/musicblocks/pull/6211
* test: refactor Cypress E2E tests – remove hard waits, fix loading strategy, improve reliability by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/6138
* test: add regression tests for turtle-singer note execution and counting behavior by @mahesh-09-12 in https://github.com/sugarlabs/musicblocks/pull/6128
* Perf: Optimize event listeners, cloning operations, and trash view rendering by @parthdagia05 in https://github.com/sugarlabs/musicblocks/pull/6121
* perf(phrasemakergrid): optimize syncMarkedBlocks lookup and dedupe by @Rohit-rk07 in https://github.com/sugarlabs/musicblocks/pull/6125
* fix(eslint): simplify config and restore safety rules by @sonalgaud12 in https://github.com/sugarlabs/musicblocks/pull/6210
* CI: enable npm caching and use npm ci in Jest workflow by @mahesh-09-12 in https://github.com/sugarlabs/musicblocks/pull/6202
* fix - Stop execution on missing input in SetPitchNumberOffsetBlock by @zealot-zew in https://github.com/sugarlabs/musicblocks/pull/4819
* feat(accessibility): Introduce high contrast mode theme for enhanced readability, navigation and overall accessibility by @Nikhita-14 in https://github.com/sugarlabs/musicblocks/pull/5507
* Fix missing state resets in initTurtle for ratio transposition and in… by @Ady0333 in https://github.com/sugarlabs/musicblocks/pull/5756
* test(musicutils): improve branch coverage for interval, octave, and note utilities by @mahesh-09-12 in https://github.com/sugarlabs/musicblocks/pull/5757
* refactor: improve code quality and robustness by @Ashutoshx7 in https://github.com/sugarlabs/musicblocks/pull/5643
* Fix/amd singer and constants only by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/5656
* Implement mode-aware movable-do solfege (fix fixed-do behaviour) by @kartikktripathi in https://github.com/sugarlabs/musicblocks/pull/5794
* feat(a11y): Implement Keyboard Accessibility for Palette Navigation (Phase 2) by @zealot-zew in https://github.com/sugarlabs/musicblocks/pull/5347
* Stabilize and Optimize Horizontal Scrolling Behavior by @zealot-zew in https://github.com/sugarlabs/musicblocks/pull/5510
* Unify Enter Key Playback Logic and Fix Audio Overlap by @zealot-zew in https://github.com/sugarlabs/musicblocks/pull/5513
* JS Editor: add missing block coverage (codegen + runtime + JS→Blocks) by @zealot-zew in https://github.com/sugarlabs/musicblocks/pull/5834
* feat(widget): add keyboard shortcuts for WidgetWindow by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/5766
* Chore/implement pitch helpers by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/5869
* perf: stabilize audio engine for infinite-loop playback by @7se7en72025 in https://github.com/sugarlabs/musicblocks/pull/5902
* Fix zero-step SVG arc rendering for thin strokes in turtle-painter by @kartikktripathi in https://github.com/sugarlabs/musicblocks/pull/5901
* Fix: prevent resize listener accumulation in makeBackground by @severe77 in https://github.com/sugarlabs/musicblocks/pull/5824
* perf: Reduce TBT/CLS + improve a11y via layout fixes, chunked render, passive listeners, alt text by @7se7en72025 in https://github.com/sugarlabs/musicblocks/pull/5915
* fix: only pop instrumentNames if setTimbre pushed it by @Ady0333 in https://github.com/sugarlabs/musicblocks/pull/5932
* fix: correct blockList reference in setMasterVolume by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/5924
* Add .dockerignore to reduce Docker image size by @varruunnn in https://github.com/sugarlabs/musicblocks/pull/6079
* Fix: Enforce meaningful npm security audit in CI workflow by @varruunnn in https://github.com/sugarlabs/musicblocks/pull/5920
* Phase 1: Add Runtime Performance Instrumentation (Execution Time, Memory Delta, Depth Tracking) by @parthdagia05 in https://github.com/sugarlabs/musicblocks/pull/5959
* Fix unsafe global DOM queries and listener binding in sampler tuner by @DhyaniKavya in https://github.com/sugarlabs/musicblocks/pull/5963
* Handle service worker fetch failures to prevent unhandled promise rej… by @DhyaniKavya in https://github.com/sugarlabs/musicblocks/pull/5965
* Remove debug console logs and improve error logging hygiene by @DhyaniKavya in https://github.com/sugarlabs/musicblocks/pull/5969
* Limit Lilypond Hertz export precision to 2 decimal places by @kartikktripathi in https://github.com/sugarlabs/musicblocks/pull/5973
* Refactor: centralize wheelDivptm styling in PhraseMaker by @severe77 in https://github.com/sugarlabs/musicblocks/pull/5983
* perf/Fix duplicate initialization and remove artificial 5s startup delay by @parthdagia05 in https://github.com/sugarlabs/musicblocks/pull/5961
* Fix: Logic error in SVG.setClampSlots auto-expansion guard by @parthdagia05 in https://github.com/sugarlabs/musicblocks/pull/6136
* fix: prevent stored XSS in runtime message rendering by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/6003
* fix: scope articulation volume pop to synths present at push time by @Ady0333 in https://github.com/sugarlabs/musicblocks/pull/5984
* fix: remove redundant widget object allocations in WidgetBlocks.js by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/6006
* fix/pitch preview not playing after first trigger due to trigger lock by @stutijain2006 in https://github.com/sugarlabs/musicblocks/pull/6110
* perf: Fix idle watcher listener/interval accumulation on Activity re-initialization. by @yogibytes in https://github.com/sugarlabs/musicblocks/pull/6142
* fix(tests): resolve failing tests in GraphicsBlocks.test.js by adding blockList to mock by @anshukaushik4700 in https://github.com/sugarlabs/musicblocks/pull/6167
* Save ~25-50 MB — defer p5/Chart loading & fix DOM listener leaks by @Ashutoshx7 in https://github.com/sugarlabs/musicblocks/pull/5930
* Improves the `PR Category Check` workflow by @sonalgaud12 in https://github.com/sugarlabs/musicblocks/pull/6250
* Fix failing Jest tests and ESLint errors by @sonalgaud12 in https://github.com/sugarlabs/musicblocks/pull/6251
* fix: prevent event listener accumulation in RecordDropdownArrow by @yogibytes in https://github.com/sugarlabs/musicblocks/pull/6141
* feat: add HyperScore-Tonal example to examples/ (#3940) by @piyushdotcomm in https://github.com/sugarlabs/musicblocks/pull/6170
* fix(aidebugger): prevent concurrent sendMessage from leaking intervals by @piyushdotcomm in https://github.com/sugarlabs/musicblocks/pull/6201
* perf(activity): manage render loop lifecycle and cancel RAF on teardown by @Rohit-rk07 in https://github.com/sugarlabs/musicblocks/pull/6135
* fix(musickeyboard): cleanup metronome on widget close by @Rohit-rk07 in https://github.com/sugarlabs/musicblocks/pull/5856
* fix(widgets): use callback form of setTimeout in PhraseMaker and Timbre by @Rohit-rk07 in https://github.com/sugarlabs/musicblocks/pull/6134
* Fixes a startup load-order bug where constraints.js could execute before interface.js and throw by @Rohit-rk07 in https://github.com/sugarlabs/musicblocks/pull/5833
* Batch canvas rendering using stageDirty flag to reduce redundant stage.update() calls by @stutijain2006 in https://github.com/sugarlabs/musicblocks/pull/5807
* Optimize SVG block caching and remove expensive deep cloning by @stutijain2006 in https://github.com/sugarlabs/musicblocks/pull/5904
* Palette: replace eval-based icon lookup with explicit mapping by @Kunal241207 in https://github.com/sugarlabs/musicblocks/pull/5759
* Replace O(N) blockList based lookups with O(1) blockIndex property by @Ashutoshx7 in https://github.com/sugarlabs/musicblocks/pull/5798
* Fix: Commented release tag code by @sonalgaud12 in https://github.com/sugarlabs/musicblocks/pull/6270
* Fixed current failing test in turtle-singer and palette test files  by @stutijain2006 in https://github.com/sugarlabs/musicblocks/pull/6263
* Fix Jest test failures and resolve ESLint linting errors by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/6264
* Fixed failed test case scenario in Mathutils.js by @stutijain2006 in https://github.com/sugarlabs/musicblocks/pull/6229
* Fix undefined DivByZeroError and standardise error handling in mathutils by @kartikktripathi in https://github.com/sugarlabs/musicblocks/pull/6292
* fix/Removed incorrect node dependency causing Cl smoke test failure by @stutijain2006 in https://github.com/sugarlabs/musicblocks/pull/5937
* fix/Sync tempo widget BPM changes to engine in real time by @Ady0333 in https://github.com/sugarlabs/musicblocks/pull/5793
* creating a new template for dmp 2026 by @sum2it in https://github.com/sugarlabs/musicblocks/pull/6442
* fix: correct off-by-one error in nth modal pitch block by @Anexus5919 in https://github.com/sugarlabs/musicblocks/pull/6438
* fix: blocks.js unreachable code always false  by @karthik-dev56 in https://github.com/sugarlabs/musicblocks/pull/6480
* fix:Callback never invoked when project download fails by @karthik-dev56 in https://github.com/sugarlabs/musicblocks/pull/6477
* Docs: Fix typo 'refernce' to 'reference' in comment by @codeGurhans in https://github.com/sugarlabs/musicblocks/pull/6478
* fix(aidebugger): clear typing indicator interval on widget close by @SaaiAravindhRaja in https://github.com/sugarlabs/musicblocks/pull/5524
* Fix spelling mistake in BUILTINMACROS key(articulation help) by @stutijain2006 in https://github.com/sugarlabs/musicblocks/pull/5785
* Fix grammar in README by @kambammaanasa08-afk in https://github.com/sugarlabs/musicblocks/pull/6337
* Fix invalid markup and manifest files by @Sidharthwin in https://github.com/sugarlabs/musicblocks/pull/6366
* Standardize Search Menu Dark Mode Colors by @zealot-zew in https://github.com/sugarlabs/musicblocks/pull/5681
* feat/Added collapsible palette UI by @Rudra2637 in https://github.com/sugarlabs/musicblocks/pull/6069
* Fix overlay canvas resize height by @Sidharthwin in https://github.com/sugarlabs/musicblocks/pull/6327
* fix: replace for-in with for-of on array in noteCounter by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/5926
* fix: suppress jsdom canvas warnings in test environment by @Rudra2637 in https://github.com/sugarlabs/musicblocks/pull/5980
* fix: replace undeclared body variable with document.body in theme preference loading by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/5891
* fix(loader): resolve lang ReferenceError by init-driven i18n setup by @Rohit-rk07 in https://github.com/sugarlabs/musicblocks/pull/5943
* fix: deduplicate DOM query and add null guard in renderThemeSelectIcon by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/5896
* fix: add SRI hash to CDN stylesheet and vendor libgif.js locally by @the-shreyash in https://github.com/sugarlabs/musicblocks/pull/5914
* fix: replace for-in loop with forEach in Activity._saveHelpBlocks by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/5888
* Security Vulnerabilities Fix [Failing Security scans] by @zealot-zew in https://github.com/sugarlabs/musicblocks/pull/6482
* Fix DOM XSS in JavaScript editor error rendering by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/6495
* Load performance tracker on demand by @Sidharthwin in https://github.com/sugarlabs/musicblocks/pull/6418
* perf: Batch palette DOM insertions using DocumentFragment by @parthdagia05 in https://github.com/sugarlabs/musicblocks/pull/6398
* perf: optimize SVG generation using array push and join by @parthdagia05 in https://github.com/sugarlabs/musicblocks/pull/6400
* perf(startup): lazy-load ABCJS library to reduce startup blocking by @parthdagia05 in https://github.com/sugarlabs/musicblocks/pull/6080
* fix: add error handling to Save Lilypond to prevent infinite spinner by @Ashutoshx7 in https://github.com/sugarlabs/musicblocks/pull/6256
* perf: enforce Core Web Vitals budgets and add resource size limits in Lighthouse CI by @parthdagia05 in https://github.com/sugarlabs/musicblocks/pull/6420
* # fix(phrasemaker): prevent listener accumulation in makeClickable by @parthdagia05 in https://github.com/sugarlabs/musicblocks/pull/6424
* Fixing Music Guide link color in activities.css by @codeGurhans in https://github.com/sugarlabs/musicblocks/pull/6489
* Fix ReferenceError: _ is not defined on page load by @gcharpe1604 in https://github.com/sugarlabs/musicblocks/pull/6367
* Improve processNote regression tests and highlight async cleanup testability gap by @mahesh-09-12 in https://github.com/sugarlabs/musicblocks/pull/6296
* Refactor: Replace hardcoded draw timeout with named constant in oscilloscope widget by @codeGurhans in https://github.com/sugarlabs/musicblocks/pull/6273
* Add Cypress E2E tests for core workflows and update ESLint config for Cypress globals by @severe77 in https://github.com/sugarlabs/musicblocks/pull/6355
* Fix guide TOC links and Documentation Links by @zealot-zew in https://github.com/sugarlabs/musicblocks/pull/5508
* fix:divison by zero in turtle-singer.js by @karthik-dev56 in https://github.com/sugarlabs/musicblocks/pull/6484
* [Chore] Fix doMod behavior when divisor is zero by @srijansingh9170-source in https://github.com/sugarlabs/musicblocks/pull/6231
* Fix Performance Leak in Tuner Lifecycle by @zealot-zew in https://github.com/sugarlabs/musicblocks/pull/5761
* Update website URL to https and fix the broken website link by @codeGurhans in https://github.com/sugarlabs/musicblocks/pull/6363
* Fix window.activity deprecation warning by @stutijain2006 in https://github.com/sugarlabs/musicblocks/pull/6369
* perf: replace JSON deep-clone with deepClone utility + cap synthVolum… by @Ashutoshx7 in https://github.com/sugarlabs/musicblocks/pull/6335
* perf: skip trashed blocks in iteration loops and free canvas cache on… by @Ashutoshx7 in https://github.com/sugarlabs/musicblocks/pull/6334
* Video Recording Saving Dialog by @zealot-zew in https://github.com/sugarlabs/musicblocks/pull/5845
* docs: add PERFORMANCE.md documenting ?performance flag by @parthdagia05 in https://github.com/sugarlabs/musicblocks/pull/6260
* Fix #6240: Add PDF guide and improve guide webpage UI by @gcharpe1604 in https://github.com/sugarlabs/musicblocks/pull/6291
* fix: add error handling to Save ABC to prevent infinite spinner by @vyagh in https://github.com/sugarlabs/musicblocks/pull/6257
* fix:prevent infinite loop in music keyboard by @karthik-dev56 in https://github.com/sugarlabs/musicblocks/pull/6496
* refactor(activity): remove unused local in block container events by @aryan1752 in https://github.com/sugarlabs/musicblocks/pull/5634
* Fix: Proper Lifecycle Management for GlobalCard to Prevent Memory Retention (#5664) by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/5672
* Fix spam-clicking Run button causing unhighlight error by @gourijain029-del in https://github.com/sugarlabs/musicblocks/pull/6013
* Fix #6315: Add visual feedback for block connections by @gcharpe1604 in https://github.com/sugarlabs/musicblocks/pull/6316
* Fix media block image scaling and decoration issues by @Inuth0603 in https://github.com/sugarlabs/musicblocks/pull/5192
* Add search tags for better search function working by @stutijain2006 in https://github.com/sugarlabs/musicblocks/pull/6031
* Fix record dropdown outside click listener by @WillyEverGreen in https://github.com/sugarlabs/musicblocks/pull/6303
* fix: XSS security vulnerability by @builtby-SHIV in https://github.com/sugarlabs/musicblocks/pull/5244
* feat(accessibility): Add dynamic grid color support for darker themes by @Nikhita-14 in https://github.com/sugarlabs/musicblocks/pull/6269
* fix: replace blocking alert() with activity.textMsg() in ReturnToURLB… by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/6236
* fix: Prevent event listener accumulation in New Project modal by @yogibytes in https://github.com/sugarlabs/musicblocks/pull/6199
* perf: optimize mode widget piano rendering and playback performance by @parthdagia05 in https://github.com/sugarlabs/musicblocks/pull/6407
* parseArg Optimization: Removal of `eval()` from Hot Path by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/6016
* Fix #6300: Clean up console.log in Planet module by @gcharpe1604 in https://github.com/sugarlabs/musicblocks/pull/6301
* perf(abc): optimize notation generation using array join instead of string concatenation by @parthdagia05 in https://github.com/sugarlabs/musicblocks/pull/6405
* fix: wrap hardcoded alert() strings with _() for i18n localization by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/6005
* Refactor: Replaced hardcoded timing value with named constant in modewidget by @codeGurhans in https://github.com/sugarlabs/musicblocks/pull/6267
* fix:missing-await-async-call by @karthik-dev56 in https://github.com/sugarlabs/musicblocks/pull/6492
* Speed up security scans by removing npm ci by @varruunnn in https://github.com/sugarlabs/musicblocks/pull/6379
* fix: skip caching non-http requests in service worker to resolve chrome-extension TypeError (Related to #6373) by @Gamerking177 in https://github.com/sugarlabs/musicblocks/pull/6376
* fix: move typingDiv guard to sendMessage() to prevent chatHistory desync (#6172) by @piyushdotcomm in https://github.com/sugarlabs/musicblocks/pull/6184
* Fix uncontrolled requestAnimationFrame loop in Sampler widget causing CPU Overuse by @DhyaniKavya in https://github.com/sugarlabs/musicblocks/pull/6318
* Refactor: Simplify null/undefined check in  js/widgets/aiwidget.js by @codeGurhans in https://github.com/sugarlabs/musicblocks/pull/6304
* perf: optimize selection unhighlight lookup by @Rohit-rk07 in https://github.com/sugarlabs/musicblocks/pull/6192
* perf(activity): prevent idle-watcher listener and interval leaks by @Rohit-rk07 in https://github.com/sugarlabs/musicblocks/pull/6029
* fix: guard against undefined piemenuValues on plugin blocks (#6501) by @Ashutoshx7 in https://github.com/sugarlabs/musicblocks/pull/6502
* perf(utils): reduce camera frame overhead by caching canvas context by @Rohit-rk07 in https://github.com/sugarlabs/musicblocks/pull/6158
* JS Editor: add missing block coverage Phase 2 by @zealot-zew in https://github.com/sugarlabs/musicblocks/pull/5898
* Fixed loading shell HTML structure by @Sidharthwin in https://github.com/sugarlabs/musicblocks/pull/6342
* Fix: Theme state initialization for Theme Button and Planet by @zealot-zew in https://github.com/sugarlabs/musicblocks/pull/5648
* Fix XSS vulnerability in Reflection widget by @nishtha-agarwal-211 in https://github.com/sugarlabs/musicblocks/pull/5497
* Fix/ Add 30s timeout to prevent hanging requests by @Laxmi01345 in https://github.com/sugarlabs/musicblocks/pull/5669
* ci: add concurrency cancellation to prevent duplicate workflow runs by @Sekar-C-Mca in https://github.com/sugarlabs/musicblocks/pull/6163
* Fix: remove console.log statements in Planet/js module by @PrathmeshDesai in https://github.com/sugarlabs/musicblocks/pull/6388
* Keyboard Navigation: Tab Focus Cycling Between Toolbar -> Palette -> Workspace by @zealot-zew in https://github.com/sugarlabs/musicblocks/pull/6259
* fix:type error in ProgramBlocks.js by @karthik-dev56 in https://github.com/sugarlabs/musicblocks/pull/6505
* test: improve export.js coverage – MusicBlocks.init, runCommand, and Singer action branches by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/6356
* tests(blocks): add branch coverage tests for ProgramBlocks.js (#5945) by @abhnish in https://github.com/sugarlabs/musicblocks/pull/6307
* Tests/logo dependencies 5945 by @abhnish in https://github.com/sugarlabs/musicblocks/pull/6281
* Add additional branch coverage tests for ActionBlocks.js by @abhnish in https://github.com/sugarlabs/musicblocks/pull/6278
* Test Suite: Extend unit tests for status.js by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/6046
* Tests/drum blocks 5945 by @abhnish in https://github.com/sugarlabs/musicblocks/pull/6222
* Tests/number blocks 5945 by @abhnish in https://github.com/sugarlabs/musicblocks/pull/6224
* fix: correct ActionBlocks.test.js mock and assertion after textMsg refactor by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/6509
* Add mock implementation for querySelectorAll  by @omsuneri in https://github.com/sugarlabs/musicblocks/pull/6513
* Refactor: reduce duplicated parsing and error handling in NumberBlocks by @ssz2605 in https://github.com/sugarlabs/musicblocks/pull/6104
* fix(temperament): map default notes via temperament and harden playN0 by @Yashasyadav in https://github.com/sugarlabs/musicblocks/pull/6421
* perf(startup): remove eager widget loading from MYDEFINES and lazy-load widgets by @parthdagia05 in https://github.com/sugarlabs/musicblocks/pull/6075
* defer checkBounds during batch block operations to fix by @Ashutoshx7 in https://github.com/sugarlabs/musicblocks/pull/5797
* Fix: Apply safe ESLint eqeqeq and unused-var fixes by @parthdagia05 in https://github.com/sugarlabs/musicblocks/pull/6107
* Updated 'Take a Tour' For Tab Navigation Cycle by @zealot-zew in https://github.com/sugarlabs/musicblocks/pull/6261
* fix(sw): validate responses before caching in service worker by @parthdagia05 in https://github.com/sugarlabs/musicblocks/pull/6402
* fix: correct errorMsg reference in addScalarTransposition by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/6244
* synth recording flow with MBDialog by @zealot-zew in https://github.com/sugarlabs/musicblocks/pull/5846
* perf: batch parameter block redraws by @Rohit-rk07 in https://github.com/sugarlabs/musicblocks/pull/6208
* fix(widgets): clean up drag event listeners on LegoWidget close by @SaaiAravindhRaja in https://github.com/sugarlabs/musicblocks/pull/5269
* fix: prettier formatting in ToneActions.js and temperament.js by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/6514
* perf(aiwidget): optimize ABC parsing with O(1) block search and native flattening by @the-shreyash in https://github.com/sugarlabs/musicblocks/pull/6512
* fix: correct typo in BACKWARDCOMPATIBILITYDICT constant name by @Blackmonk892 in https://github.com/sugarlabs/musicblocks/pull/5182
* Add zoom percentage overlay when block scale changes by @Shekar-77 in https://github.com/sugarlabs/musicblocks/pull/6090
* Fix palette auto-closing after mouse clicks on toolbar/workspace by @zealot-zew in https://github.com/sugarlabs/musicblocks/pull/6510
* perf(startup): add opt-in bootstrap timing instrumentation by @Rohit-rk07 in https://github.com/sugarlabs/musicblocks/pull/6032
* fix: prevent TypeError in rationalSum with invalid inputs by @swapnachoudhary43 in https://github.com/sugarlabs/musicblocks/pull/6427
* Fix overlay canvas height incorrectly set to width during resize by @aadyaas05 in https://github.com/sugarlabs/musicblocks/pull/6415
* Fix temperament widget undefined function errors - comprehensive fix by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/6175
* Update CONTRIBUTING.md with matrix channel link by @divyamagrawal06 in https://github.com/sugarlabs/musicblocks/pull/6319
* perf(loader): stabilize locale asset cache URLs by @Rohit-rk07 in https://github.com/sugarlabs/musicblocks/pull/6233
* perf: cache repeated DOM lookups in keyboard and paste hot paths by @stutijain2006 in https://github.com/sugarlabs/musicblocks/pull/6340
* fix: Restore palette TAB auto-open when collapsed by @zealot-zew in https://github.com/sugarlabs/musicblocks/pull/6515
* fix: Block arbitrary code execution in plugin system (closes #5449) by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/5451
* Workspace Layout Performance Profiling Instrumentation by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/5720
* fix(phrasemaker): read meter from triggering turtle, not always turtle 0 by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/6516
* fix takeFocus hides all widgets by @karthik-dev56 in https://github.com/sugarlabs/musicblocks/pull/6518
* fix: prevent JSON parse error and auto-trigger search on paste by @Inuth0603 in https://github.com/sugarlabs/musicblocks/pull/5027
* A11y/aria labels widget window controls by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/5960
* perf(index): defer blocking scripts to improve initial load performance by @parthdagia05 in https://github.com/sugarlabs/musicblocks/pull/6403
* fix: replace hardcoded octave interval with dynamic temperament value by @Ashutoshx7 in https://github.com/sugarlabs/musicblocks/pull/5032
* Fix temperament integration for custom tunings by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/6243
* fix windowScroll Permanently hijacked by @karthik-dev56 in https://github.com/sugarlabs/musicblocks/pull/6523
* Accessibility: Add alt text to help widget images for screen readers by @codeGurhans in https://github.com/sugarlabs/musicblocks/pull/6506
* Refactor: Apply BlocksDependencies pattern to Blocks subsystem by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/6519
* perf(palette): cache drag image dimensions to reduce layout thrashing by @parthdagia05 in https://github.com/sugarlabs/musicblocks/pull/6399
* replace unbounded retry loops with bounded exponential backoff in Turtle and Block cache methods  by @Ashutoshx7 in https://github.com/sugarlabs/musicblocks/pull/5855
* fix: add idle watcher interval cleanup and resource management by @DhyaniKavya in https://github.com/sugarlabs/musicblocks/pull/5770
* chore: remove  console debug statement from meter widget by @Shruti0460 in https://github.com/sugarlabs/musicblocks/pull/5471
* Fix: dark mode block text readability by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/6521
* chore: remove debug console statements from js/toolbar.js by @moksha-hub in https://github.com/sugarlabs/musicblocks/pull/6068
* fix: escape HTML in SaveInterface.prepareHTML() to prevent XSS by @karthik-dev56 in https://github.com/sugarlabs/musicblocks/pull/6525
* Chore: Update outdated actions and remove redundant CI steps by @varruunnn in https://github.com/sugarlabs/musicblocks/pull/6077
* fix(SaveInterface): add hasOwnProperty checks to prevent object injection by @WillyEverGreen in https://github.com/sugarlabs/musicblocks/pull/5215
* perf(startup): lazy-load export format modules to reduce startup blocking by @parthdagia05 in https://github.com/sugarlabs/musicblocks/pull/6000
* Fixed memory retention issues and improves recording/playback resource cleanup by @stutijain2006 in https://github.com/sugarlabs/musicblocks/pull/6339
* test: add tests for `js/widgets/statistics.js` by @Om-A-osc in https://github.com/sugarlabs/musicblocks/pull/5222
* fix: restrict Express static file serving to block sensitive files by @the-shreyash in https://github.com/sugarlabs/musicblocks/pull/6012
* docs: improve Reflection Widget User Guide with table of contents, troubleshooting, keyboard shortcuts and analysis report section by @SakethSumanBathini in https://github.com/sugarlabs/musicblocks/pull/6266
* Refactor: Simplify null/undefined check in activity.js by @codeGurhans in https://github.com/sugarlabs/musicblocks/pull/6283
* Improved accessibility of Help widget navigation arrows (ARIA + keyboard support) by @codeGurhans in https://github.com/sugarlabs/musicblocks/pull/5923
* perf(index): remove render-blocking CSS stylesheets and duplicate loads by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/6529
* fix: CVE-11 Open Redirect in OpenProjectBlock by @karthik-dev56 in https://github.com/sugarlabs/musicblocks/pull/6532
* Fix synth initialization crashes with defensive null checks by @yogibytes in https://github.com/sugarlabs/musicblocks/pull/6386
* perf: gate debug console.log calls behind MB_DEBUG flag by @Ashutoshx7 in https://github.com/sugarlabs/musicblocks/pull/6336
* Add unit tests for NOTESTEP and ACCIDENTALNAMES in musicutils by @parthdagia05 in https://github.com/sugarlabs/musicblocks/pull/5522
* Add a dedicated keyboard shortcuts guide to the auxiliary toolbar by @stutijain2006 in https://github.com/sugarlabs/musicblocks/pull/6346
* Test: Improve pitchslider.js coverage – mousedown listener branch by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/6042
* Fix:Host the README file content as a set of webpages by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/6497
* test: add unit tests for platformstyle platform detection helpers by @parthdagia05 in https://github.com/sugarlabs/musicblocks/pull/5583
* refactor(turtle-painter): Replace hardcoded scroll canvas multiplier with constant by @Inuth0603 in https://github.com/sugarlabs/musicblocks/pull/5246
* Fixed JS editor AST config race and code to block conversion by @Sidharthwin in https://github.com/sugarlabs/musicblocks/pull/6383
* refactor: consolidate duplicate readAsDataURL logic in block.js by @Inuth0603 in https://github.com/sugarlabs/musicblocks/pull/5414
* Protect timing execution semantics in RhythmActions with regression tests by @mahesh-09-12 in https://github.com/sugarlabs/musicblocks/pull/5887
* test(turtle-singer): add regression tests for addPitch helper in processPitch by @mahesh-09-12 in https://github.com/sugarlabs/musicblocks/pull/6249
* Bug Fix: Add request timeout and cleanup to prevent hangs and memory leaks by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/5719
* Add mobile Lighthouse CI coverage by @Sidharthwin in https://github.com/sugarlabs/musicblocks/pull/6499
* feat: add instructional hint banner after closing welcome tour by @Inuth0603 in https://github.com/sugarlabs/musicblocks/pull/4944
* fix: remediate Stored XSS in pie menus and autocomplete search (CVE-15) by @karthik-dev56 in https://github.com/sugarlabs/musicblocks/pull/6543
* fix: improve reflection widget UX with centering and refresh feedback by @hassan09070 in https://github.com/sugarlabs/musicblocks/pull/6120
* fix: trigger security scan on master pushes by @Saidkhusayn in https://github.com/sugarlabs/musicblocks/pull/6454
* Fix PhraseMaker default snare drum preview by @Tomeshwari-02 in https://github.com/sugarlabs/musicblocks/pull/6549
* fix(widget): clean up resize event listeners on close to prevent memory leaks by @parthdagia05 in https://github.com/sugarlabs/musicblocks/pull/6401
* fix: replace 100+ unsafe innerHTML assignments with textContent/escap… by @karthik-dev56 in https://github.com/sugarlabs/musicblocks/pull/6536
* Security: Adding rel attribute to external help links by @codeGurhans in https://github.com/sugarlabs/musicblocks/pull/6547
* fix(storage): prevent project data loss with backup and auto-save (#2… by @parthdagia05 in https://github.com/sugarlabs/musicblocks/pull/6539
* Improve trash-hover chunk shrink behavior and drag/drop stability by @Siddharth-732 in https://github.com/sugarlabs/musicblocks/pull/5788
* Optimize dragging performance with requestAnimationFrame by @Sidharthwin in https://github.com/sugarlabs/musicblocks/pull/6541
* Add tooltips to block parameters (#4881) by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/6545
* test: Add comprehensive test suite for piemenus.js module with 96 tests by @anshukaushik4700 in https://github.com/sugarlabs/musicblocks/pull/6122
* test: add unit tests for mb-dialog.js by @eyeaadil in https://github.com/sugarlabs/musicblocks/pull/6462
* test: add beginFill and endFill coverage for PenBlocksAPI.js by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/6357
* Test Suite: Add unit tests for minify.js by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/6026
* Add unit test for delayExecution to improve coverage by @mishtiagrawal02-cloud in https://github.com/sugarlabs/musicblocks/pull/6055
* test: Improve ToneBlocks.js coverage – harmonic listener, sample, and status matrix branches by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/6083
* perf: optimize hot paths in turtle-singer.js  by @stutijain2006 in https://github.com/sugarlabs/musicblocks/pull/6338
* Tests/boolean blocks 5945 by @abhnish in https://github.com/sugarlabs/musicblocks/pull/6217
* Refactor/mode pitch collections aliases by @Siddharth-732 in https://github.com/sugarlabs/musicblocks/pull/5922
* Tests/dict blocks 5945 by @abhnish in https://github.com/sugarlabs/musicblocks/pull/6220
* test: Improve planetInterface.js coverage – null guards, listener callbacks, and error handlers by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/6108
* Test Suite: Add unit tests for activity-context.js by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/6028
* Test: Improve BoxesBlocks.js coverage – missing box and status matrix branches by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/6047
* fix: replace console statements with debugLog in CacheManager by @Tomeshwari-02 in https://github.com/sugarlabs/musicblocks/pull/6546
* Replace 23 raw setTimeout calls in Logo engine with ManagedTimer by @Ashutoshx7 in https://github.com/sugarlabs/musicblocks/pull/5799
* Test: Improve MediaBlocks.js coverage – null guards, environment flags, and note block branches by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/6099
* test: Improve tempo.js coverage – clearInterval, pause button toggle, and save debounce branches by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/6114
* Fix: RequestManager Promise Rejection and Timeout Handling (#5668) by @dineshkolhe1 in https://github.com/sugarlabs/musicblocks/pull/5729
* test: expand RhythmBlocks test suite coverage (#5607) by @moksha-hub in https://github.com/sugarlabs/musicblocks/pull/5772
* test(utils): add edge case tests for format() by @Thesmoothengineer in https://github.com/sugarlabs/musicblocks/pull/5848
* Added comprehensive tests for logo-dependencies (94.44% coverage) by @anshukaushik4700 in https://github.com/sugarlabs/musicblocks/pull/6129
* test: Improve MeterBlocks.js coverage – BPM setter, action errors, and status matrix branches by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/6082
* test: Improve EnsembleBlocks.js coverage – listener, startBlock, and pitch branches by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/6048
* perf(activity): cache encoded grid assets during init by @Rohit-rk07 in https://github.com/sugarlabs/musicblocks/pull/6034
* tests(toolbar): improve branch coverage for renderLanguageSelectIcon and renderModeSelectIcon (#5945) by @abhnish in https://github.com/sugarlabs/musicblocks/pull/6214
* test: mock requestAnimationFrame to fix mb-dialog.test.js failures by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/6557
* Tests/rhythm blocks 5945 by @abhnish in https://github.com/sugarlabs/musicblocks/pull/6280
* fixes jest test in toolbar.test.js by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/6558
* test: add tests for performanceTracker.js achieving 88% coverage by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/6284
* Fixes a lint error from help.test.js by @kartikktripathi in https://github.com/sugarlabs/musicblocks/pull/6559
* fix: cancel delayed reflection typing indicator by @moksha-hub in https://github.com/sugarlabs/musicblocks/pull/6551
* Fix: SVG widgets fail to restore original size by @karthik-dev56 in https://github.com/sugarlabs/musicblocks/pull/6554
* Fix: Prevent dropped user queries in Reflection Widget (#6171) by @moksha-hub in https://github.com/sugarlabs/musicblocks/pull/6176
* Handle missing textMsg in HelpWidget on close by @Tomeshwari-02 in https://github.com/sugarlabs/musicblocks/pull/6561
* fix: resolve widget double-click issue by ensuring async loading comp… by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/6568
* Agents.md for music blocks by @zealot-zew in https://github.com/sugarlabs/musicblocks/pull/6575
* fix: lazy-load HelpWidget in aux pie menu context by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/6573
* docs: expand AGENTS.md with repo-specific guidance by @Ashutoshx7 in https://github.com/sugarlabs/musicblocks/pull/6579
* Fix: Prevent crashes from unsafe JSON parsing in localStorage by @Sidharthwin in https://github.com/sugarlabs/musicblocks/pull/6584
* Fix #6562: Release webcam stream tracks in doStopVideoCam by @gcharpe1604 in https://github.com/sugarlabs/musicblocks/pull/6581
* fix: guard against null return from getTargetTurtle in _blockFindTurtle by @Ady0333 in https://github.com/sugarlabs/musicblocks/pull/6582
* fix: mitigate arbitrary JS execution in editor core by @karthik-dev56 in https://github.com/sugarlabs/musicblocks/pull/6585
* JS Editor: add missing block coverage Phase 3 (Heap) by @zealot-zew in https://github.com/sugarlabs/musicblocks/pull/5899
* Add circular view to Rhythm Maker widget by @parthdagia05 in https://github.com/sugarlabs/musicblocks/pull/6555
* Enhance observability in core modules via descriptive error handling by @saishmungase in https://github.com/sugarlabs/musicblocks/pull/5195
* Tests/extras blocks 5945 by @abhnish in https://github.com/sugarlabs/musicblocks/pull/6218
* fix: remove leftover debug console logs by @mishtiagrawal02-cloud in https://github.com/sugarlabs/musicblocks/pull/6112
* chore: remove debug console statements from js/lilypond.js by @bhangalesoham2606 in https://github.com/sugarlabs/musicblocks/pull/5639
* feat: add sliding window with conversation summarization by @hassan09070 in https://github.com/sugarlabs/musicblocks/pull/5991
* feat: add toast notifications for project save and recording (.webm) by @PrathmeshDesai in https://github.com/sugarlabs/musicblocks/pull/6394
* test: expand tests for `widgets/temperament.js` by @Om-A-osc in https://github.com/sugarlabs/musicblocks/pull/5931
* test: add tests for `js/widgets/sampler.js` by @Om-A-osc in https://github.com/sugarlabs/musicblocks/pull/5933
* fix: remediate prototype pollution via __proto__ in generate by @karthik-dev56 in https://github.com/sugarlabs/musicblocks/pull/6588
* Fix #6593: Resolve Promise being passed to project loading in Planet close flow by @gcharpe1604 in https://github.com/sugarlabs/musicblocks/pull/6595
* ci: add auto-rebase and conflict detection workflows by @Ashutoshx7 in https://github.com/sugarlabs/musicblocks/pull/6578
* fix: refactor plugin architecture to use Blob URLs for CSP compliance by @Sidharthwin in https://github.com/sugarlabs/musicblocks/pull/6601
* Refactor #6600: Standardize error handling with Error objects by @gcharpe1604 in https://github.com/sugarlabs/musicblocks/pull/6602
* perf: mark wheel event listeners as passive to fix scroll-blocking violations (fixes #6597) by @gourijain029-del in https://github.com/sugarlabs/musicblocks/pull/6599
* Fix dark mode: replace hard-coded colors with platformColor in widgets by @parthdagia05 in https://github.com/sugarlabs/musicblocks/pull/6618
* Optimize Canvas Rendering: Implement deferred stageDirty pattern by @gcharpe1604 in https://github.com/sugarlabs/musicblocks/pull/6615
* fix: guard Synth.trigger against use-after-dispose on stop by @Ady0333 in https://github.com/sugarlabs/musicblocks/pull/6596
* Fix widget scroll hijacking caused by global onscroll override. Fixes #6592 by @moksha-hub in https://github.com/sugarlabs/musicblocks/pull/6594
* security: Implement opener protection and harden external links by @e-esakman in https://github.com/sugarlabs/musicblocks/pull/6577
* perf(utils): add retry limit to autocomplete setup polling by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/6635
* test: add missing unit coverage for utils by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/6641
* [fix]: guard doForward against non-finite steps to prevent infinite loop by @Ady0333 in https://github.com/sugarlabs/musicblocks/pull/6639
* fix(jseditor): close button (X) not working in JavaScript editor widget by @e-esakman in https://github.com/sugarlabs/musicblocks/pull/6649
* fix: sanitize built-in plugin name prompt (Related to CVE-14) by @karthik-dev56 in https://github.com/sugarlabs/musicblocks/pull/6626
* refactor: generalize pitch wrapping logic and add behavioral tests by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/6656
* fix: catch errors from malformed MIDI files on import by @Ady0333 in https://github.com/sugarlabs/musicblocks/pull/6655
* Refactor: Improve script.js logic by @castorNova2 in https://github.com/sugarlabs/musicblocks/pull/6623
* fix: add RequireJS errback to _loadSample to prevent hung promise by @Ady0333 in https://github.com/sugarlabs/musicblocks/pull/6658
* fix: dynamically update fullscreen tooltip by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/6646
* fix: resolve audio analyser node leak in AIWidget by @karthik-dev56 in https://github.com/sugarlabs/musicblocks/pull/6660
* refactor: centralize Unicode accidental normalization in musicutils by @gourijain029-del in https://github.com/sugarlabs/musicblocks/pull/6657
* fix: guard doArc against non-finite angle and radius by @Ady0333 in https://github.com/sugarlabs/musicblocks/pull/6661
* Add tests for LegoWidget core logic (#6344) by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/6503
* fix: resolve AIWidget canvas trashing and DOM leaks on resize by @karthik-dev56 in https://github.com/sugarlabs/musicblocks/pull/6663
* fix: B# and Cb interval math at octave boundaries by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/6638
* Fix/issue 6563 help lazyload by @Tomeshwari-02 in https://github.com/sugarlabs/musicblocks/pull/6567
* Fix dark mode text contrast on sidebar blocks. Fixes #6590 by @shaikhibrahim2000 in https://github.com/sugarlabs/musicblocks/pull/6591
* fix: resolve client-side API key exposure and stabilize AI playback  by @karthik-dev56 in https://github.com/sugarlabs/musicblocks/pull/6651
* perf(piemenus): attach resize listener only while wheel menu is active by @Rohit-rk07 in https://github.com/sugarlabs/musicblocks/pull/6178
* test: Add GlideBlock __listener coverage for OrnamentBlocks.js by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/6041
* chore: include planet/js in test coverage report by @Jetshree in https://github.com/sugarlabs/musicblocks/pull/6245
* chore: remove debug console statements from js/widgets/status.js by @thevanshit in https://github.com/sugarlabs/musicblocks/pull/5476
* feat(a11y): add aria-labels to toolbar icons for screen reader suppor… by @abhnish in https://github.com/sugarlabs/musicblocks/pull/6309
* Fix text overflow and implement wrapping in Show block by @Inuth0603 in https://github.com/sugarlabs/musicblocks/pull/5278
* Fix Music Keyboard restoring stale global key handlers on close. Fixes #6628 by @moksha-hub in https://github.com/sugarlabs/musicblocks/pull/6630
* fix: correct typo and grammar in Dock Block help string by @gourijain029-del in https://github.com/sugarlabs/musicblocks/pull/6673
* fix: restore previous onkeydown handler when HelpWidget closes by @gourijain029-del in https://github.com/sugarlabs/musicblocks/pull/6632
* fix(security): Validate URLs before network requests and improve query parsing  by @e-esakman in https://github.com/sugarlabs/musicblocks/pull/6677
* Perf: centralize widget listeners by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/6671
* fix: resolve memory and runtime leaks by managing all timeouts in modewidget by @karthik-dev56 in https://github.com/sugarlabs/musicblocks/pull/6665
* Add cents input alongside hertz slider in Temperament Widget by @parthdagia05 in https://github.com/sugarlabs/musicblocks/pull/6683
* Fix incorrect this binding in global search input handler by @CodeWith-sakib in https://github.com/sugarlabs/musicblocks/pull/6676
* fix(GraphicsBlocks): guard against undefined blockList + improve BooleanBlocks tests by @Thesmoothengineer in https://github.com/sugarlabs/musicblocks/pull/6205
* fix: preview multiple instances in sampler by @Oashe02 in https://github.com/sugarlabs/musicblocks/pull/5558
* chore:remove debug console statement from tempo widget by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/5469
* Add comprehensive edge case tests for js-export module by @parthdagia05 in https://github.com/sugarlabs/musicblocks/pull/5560
* fix: safeguard search widget outside-click handler against missing palette rows by @CodeBySayak in https://github.com/sugarlabs/musicblocks/pull/6692
* Accessibility: Add ARIA live regions to dynamic notification popups by @codeGurhans in https://github.com/sugarlabs/musicblocks/pull/6637
* test: foundational unit tests for blocks.js by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/6675
* maintenance: update minor dependencies (cypress, i18next, jest-environment-jsdom, sass) by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/6262
* Fix module export for reflection.js to enable proper Jest coverage re… by @stutijain2006 in https://github.com/sugarlabs/musicblocks/pull/5940
* [UI/UX] Stop Button Appears Only During Active Playback #5778 by @anshukaushik4700 in https://github.com/sugarlabs/musicblocks/pull/5779
* fix: correct typo in Set-heap block help string by @gourijain029-del in https://github.com/sugarlabs/musicblocks/pull/6686
* Test: expand musicutils core coverage by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/6474
* fix: restore blocks visibility after natural playback end by @vyagh in https://github.com/sugarlabs/musicblocks/pull/5006
* fix: remove redundant duplicate line in MusicKeyboard.onclose by @gourijain029-del in https://github.com/sugarlabs/musicblocks/pull/6688
* fix: resolve shifted arguments in SawtoothBlock flow method by @CodeBySayak in https://github.com/sugarlabs/musicblocks/pull/6696
* fix: add missing blk argument to errorMsg calls in ProgramBlocks by @gourijain029-del in https://github.com/sugarlabs/musicblocks/pull/6690
* Increase PhraseMaker test coverage from 2% to 47% by @stutijain2006 in https://github.com/sugarlabs/musicblocks/pull/5955
* Refactor RhythmBlockPaletteBlocks: Extract reusable playNoteSequence helper to remove duplicated scheduling logic by @Pankajyadav919 in https://github.com/sugarlabs/musicblocks/pull/5765
* Fix module export for oscilloscope.js to enable proper Jest coverage by @stutijain2006 in https://github.com/sugarlabs/musicblocks/pull/5956
* fix: resolve lost 'this' binding in camera ID callback by @karthik-dev56 in https://github.com/sugarlabs/musicblocks/pull/6679
* Fix: Run PO to JSON validation on PRs and bulletproof git diffs by @varruunnn in https://github.com/sugarlabs/musicblocks/pull/6116
* ci: Add Jest coverage threshold ratchet to prevent test regression by @parthdagia05 in https://github.com/sugarlabs/musicblocks/pull/6694
* fix: resolve crash in MeterBlocks when missing inputs in tempo clamp … by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/6700
* fix: correct failing tests in phrasemaker.test.js by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/6705
* fix: stop synth from triggering after it's been disposed by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/6703
* fix: add confirmation dialog for New Project in PlanetClicking 'New P… by @Noaman-Akhtar in https://github.com/sugarlabs/musicblocks/pull/6681
* chore: add additional tests for GraphicsBlocks [#5607] by @Mohd-Ali-Creator in https://github.com/sugarlabs/musicblocks/pull/6435
* fix(musicutils): correct note order for la/A note group by @CodeLine9 in https://github.com/sugarlabs/musicblocks/pull/6708
* test: add Block Palette interaction tests to Cypress E2E suite by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/6143
* fix(security): remove eval() from JS export class  by @e-esakman in https://github.com/sugarlabs/musicblocks/pull/6704
* Fix sampler and AI debugger widget opening by @zealot-zew in https://github.com/sugarlabs/musicblocks/pull/6633
* Fix global blur handler overwrite in Activity. Fixes #6652 by @moksha-hub in https://github.com/sugarlabs/musicblocks/pull/6654
* fix: guarantee lock release in DuplicateBlock and ArpeggioBlock criti… by @Ashutoshx7 in https://github.com/sugarlabs/musicblocks/pull/6712
* fix: add array bounds validation for staffBlocksMap to prevent crashes by @Ashutoshx7 in https://github.com/sugarlabs/musicblocks/pull/6714
* fix: use dynamic blueButtonText color in Clear Workspace confirm dialog by @Noaman-Akhtar in https://github.com/sugarlabs/musicblocks/pull/6711
* Refactor IntervalsBlocks.js export to fix coverage reporting and expand unit tests by @severe77 in https://github.com/sugarlabs/musicblocks/pull/5912
* fix: correct error message in setSynthVolume when synth is not found by @CodeBySayak in https://github.com/sugarlabs/musicblocks/pull/6716
* Accessibility: Improved accessibility by replacing generic alt text in video.md by @codeGurhans in https://github.com/sugarlabs/musicblocks/pull/6725
* fix(index): remove duplicate fullscreen code and syntax error by @CodeLine9 in https://github.com/sugarlabs/musicblocks/pull/6717
* fix: intervalsBlocks failing tests import mismatch, deepClone mock by @e-esakman in https://github.com/sugarlabs/musicblocks/pull/6731
* Fix: Palette layout issues and reinitialization logic redundancy by @farhan-momin in https://github.com/sugarlabs/musicblocks/pull/6707
* test: added ai widget tests by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/6727
* fix: format frequency labels in Pitch Slider for better readability by @CodeBySayak in https://github.com/sugarlabs/musicblocks/pull/6730
* fix: resolve aggressive letter stripping in getArticulation by @karthik-dev56 in https://github.com/sugarlabs/musicblocks/pull/6715
* Harden widget HTML rendering by @Tomeshwari-02 in https://github.com/sugarlabs/musicblocks/pull/6734
* fix(logo): execute ONSTOP plugin hooks on stop by @WillyEverGreen in https://github.com/sugarlabs/musicblocks/pull/6733
* refactor: Increase unit test coverage for SaveInterface.js  by @e-esakman in https://github.com/sugarlabs/musicblocks/pull/6739
* chore: improve RhythmBlocks branch coverage [#5607] by @Mohd-Ali-Creator in https://github.com/sugarlabs/musicblocks/pull/6738
* fix: resolve invalid CSS percentage value for lineHeight in RhythmRuler by @CodeBySayak in https://github.com/sugarlabs/musicblocks/pull/6737
* fix: correct off-by-one in Mouse constructor turtle assignment by @karthik-dev56 in https://github.com/sugarlabs/musicblocks/pull/6741
* fix: guard doRight and doSetHeading against non-finite degrees by @Ady0333 in https://github.com/sugarlabs/musicblocks/pull/6744
* Replace blocking alert with console.warn on copy failure by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/6746
* fix: apply dynamic theme colors to Import MIDI dialog buttons by @Noaman-Akhtar in https://github.com/sugarlabs/musicblocks/pull/6748
* Fix utils.js global window.onload overwrite during IE check. Fixes #6721 by @moksha-hub in https://github.com/sugarlabs/musicblocks/pull/6722
* Feature: SVG asset selector. by @parthdagia05 in https://github.com/sugarlabs/musicblocks/pull/6745
* test: add foundational unit tests for Block.js by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/6753
* fix: resolve broken loop indexing in temperament widget by @CodeBySayak in https://github.com/sugarlabs/musicblocks/pull/6751
* fix: normalize instrument name resolution to ensure consistent audio behavior across translations by @CodeBySayak in https://github.com/sugarlabs/musicblocks/pull/6743
* fix: remove correct loop block in doBreak execution queue by @karthik-dev56 in https://github.com/sugarlabs/musicblocks/pull/6758
* fix: move resolveInstrumentName tests into correct describe scope by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/6766
* fix: correct fallback temperament logic in numberToPitch (Resolves #6782) by @gourijain029-del in https://github.com/sugarlabs/musicblocks/pull/6783
* fix: route yield setTimeout through _timerManager to prevent ghost ex… by @Ady0333 in https://github.com/sugarlabs/musicblocks/pull/6784
* style: fix prettier formatting in delayExecution, lilypond, and mxml test files by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/6785
* fix: add package.json override for follow-redirects moderate CVE by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/6786
* Fix auxiliary toolbar toggle button class corruption. Fixes #6771 by @moksha-hub in https://github.com/sugarlabs/musicblocks/pull/6778
* fix: guard doSetXY against non-finite coordinates by @Ady0333 in https://github.com/sugarlabs/musicblocks/pull/6776
* fix: resolve parameter shadowing in resetSynth by @karthik-dev56 in https://github.com/sugarlabs/musicblocks/pull/6769
* fix: prevent search widget mousedown listener accumulation by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/6765
* Fix SaveInterface export load hook overwrite. Fixes #6762 by @moksha-hub in https://github.com/sugarlabs/musicblocks/pull/6763
* fix: null dereference in backward block traversal by @karthik-dev56 in https://github.com/sugarlabs/musicblocks/pull/6761
* Remove legacy synth block path by @Tomeshwari-02 in https://github.com/sugarlabs/musicblocks/pull/6749
* perf: optimize palette search keyboard navigation and eliminate redundant timeouts by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/6755
* test: add missing unit tests for BlocksDependencies and svgAssetSelector by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/6791
* SECURITY: Added security flags to window.open calls in background.js by @codeGurhans in https://github.com/sugarlabs/musicblocks/pull/6816
* test: Improve unit test coverage for Arpeggio Widget (Related to #1234) by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/6814
* Add cypress e2e tests for language preference and new project workflow by @severe77 in https://github.com/sugarlabs/musicblocks/pull/6812
* fix: unescape HTML project data on load to fix JSON parsing by @Noaman-Akhtar in https://github.com/sugarlabs/musicblocks/pull/6807
* fix: stabilize startup load order for core scripts by @Piyushrathoree in https://github.com/sugarlabs/musicblocks/pull/6805
* perf: implement state guards for canvas context properties by @karthik-dev56 in https://github.com/sugarlabs/musicblocks/pull/6801
* [Fix]: loop() crash when instrument is uninitialized due to async loadSynth race by @Ady0333 in https://github.com/sugarlabs/musicblocks/pull/6797
* fix: correct incorrect key mappings in modeMapper function by @Vaishnavi10706 in https://github.com/sugarlabs/musicblocks/pull/6795
* fix: resolve multi-click race condition on project likes by @Noaman-Akhtar in https://github.com/sugarlabs/musicblocks/pull/6793
* Fix: clamp synthVolume to 0-100 during crescendo/diminuendo by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/6789
* fix: fixed the layout and colors of report submission form in planet modal by @Noaman-Akhtar in https://github.com/sugarlabs/musicblocks/pull/6777
* test: add unit tests for Converter.js achieving 100% statement coverage by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/6788
* test: add unit tests for StringHelper.js achieving 100% statement coverage by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/6787
* test: add test coverage for planet/saveinterface.js by @e-esakman in https://github.com/sugarlabs/musicblocks/pull/6817
* test: add unit tests for LocalPlanet storage (planet/js/LocalPlanet.js) by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/6822
* test: update synthutils tests to validate graceful no-op behavior by @Suyash-ka-github in https://github.com/sugarlabs/musicblocks/pull/6834
* fix: reconnect synth to Destination after effects cleanup in _performNotes by @karthik-dev56 in https://github.com/sugarlabs/musicblocks/pull/6849
* feat: improve unit tests for HelpWidget by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/6829
* chore: remove unused eslint-disable directives by @Anexus5919 in https://github.com/sugarlabs/musicblocks/pull/6828
* test: add unit tests for StringHelper utility by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/6836
* test: add unit test for planet/serverinterface.js  by @e-esakman in https://github.com/sugarlabs/musicblocks/pull/6826
* refactor: migrate manual lib dependencies to npm and gulp bundle by @Jetshree in https://github.com/sugarlabs/musicblocks/pull/6720
* test: BooleanBlocks - reorganize tests and extend coverage to 82% by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/6851
* fix: honor configured timeout in planet request manager by @Suyash-ka-github in https://github.com/sugarlabs/musicblocks/pull/6847
* Fix/high contrast UI improvements by @Noaman-Akhtar in https://github.com/sugarlabs/musicblocks/pull/6768
* fix: resolve planet sorting dropdown bugs by @Noaman-Akhtar in https://github.com/sugarlabs/musicblocks/pull/6841
* fix: persist project changes across reload due to language change by @Noaman-Akhtar in https://github.com/sugarlabs/musicblocks/pull/6832
* fix: resolve search box UI misalignment in block palette by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/6770
* Fix file chooser reset for same-file reload (#6872) by @Tomeshwari-02 in https://github.com/sugarlabs/musicblocks/pull/6876
* fix: replace debug console statements with proper error handling in AIWidget by @Shushmitaaaa in https://github.com/sugarlabs/musicblocks/pull/6852
* refactor: remove deprecated and unused _addButton method by @Jetshree in https://github.com/sugarlabs/musicblocks/pull/6921
* fix: resolve double-allocation memory leak of Tone.Sampler in _createSampleSynth by @karthik-dev56 in https://github.com/sugarlabs/musicblocks/pull/6904
* fix: wrap JSON.parse in try-catch in Publisher.dataToTags by @YASHSHARMAOFFICIALLY in https://github.com/sugarlabs/musicblocks/pull/6892
* fix(#6870): clear typing indicator interval before resetting conversation by @YASHSHARMAOFFICIALLY in https://github.com/sugarlabs/musicblocks/pull/6871
* fix: cache sampler tuner segments by @Noaman-Akhtar in https://github.com/sugarlabs/musicblocks/pull/6884
* fix: centralise hardcoded API keys into env.js by @YASHSHARMAOFFICIALLY in https://github.com/sugarlabs/musicblocks/pull/6894
* Add keyboard accessibility and ARIA roles to palette by @Suyash-ka-github in https://github.com/sugarlabs/musicblocks/pull/6866
* perf: use deepClone in block copy hot paths by @Noaman-Akhtar in https://github.com/sugarlabs/musicblocks/pull/6939
* fix: resolve logic error in rationalSum where arrays were compared to 0 (Fix #6937) by @gcharpe1604 in https://github.com/sugarlabs/musicblocks/pull/6938
* Fix PlanetInterface error handler receiver in loadProjectFromData by @Tomeshwari-02 in https://github.com/sugarlabs/musicblocks/pull/6932
* fix: clean up timbre widget timers by @Noaman-Akhtar in https://github.com/sugarlabs/musicblocks/pull/6941
* Fix idle watcher cleanup mismatch by using canonical teardown (#6875) by @Tomeshwari-02 in https://github.com/sugarlabs/musicblocks/pull/6878
* fix: define missing offlineFallbackPage in service worker by @sakshar2303 in https://github.com/sugarlabs/musicblocks/pull/6848
* fix: add epoch guard before setNote in synthutils by @YASHSHARMAOFFICIALLY in https://github.com/sugarlabs/musicblocks/pull/6900
* fix: clean up rhythm ruler timers by @Noaman-Akhtar in https://github.com/sugarlabs/musicblocks/pull/6940
* Guard startup paths when localStorage is unavailable (#6873) by @Tomeshwari-02 in https://github.com/sugarlabs/musicblocks/pull/6877
* fix: support portrait orientation in PWA manifest by @tarun-227 in https://github.com/sugarlabs/musicblocks/pull/6867
* test: consolidate ModeWidget tests and move statistics test to __tests__ by @e-esakman in https://github.com/sugarlabs/musicblocks/pull/6935
* [Fix]: double-routing of effects in _performNotes causing incorrect audio and volume by @Ady0333 in https://github.com/sugarlabs/musicblocks/pull/6919
* test: add unit tests for ProjectViewer in Planet subsystem by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/6933
* fix: remove drag-and-drop listeners on sampler widget close by @YASHSHARMAOFFICIALLY in https://github.com/sugarlabs/musicblocks/pull/6902
* fix: guard against division by zero in PhraseMaker audio by @YASHSHARMAOFFICIALLY in https://github.com/sugarlabs/musicblocks/pull/6896
* fix: guard indexOf() before array access in rubrics and turtle-singer by @YASHSHARMAOFFICIALLY in https://github.com/sugarlabs/musicblocks/pull/6893
* Eliminate reqwest dependency by @Tomeshwari-02 in https://github.com/sugarlabs/musicblocks/pull/6821
* fix: reset stop and save buttons when playback naturally completes by @Noaman-Akhtar in https://github.com/sugarlabs/musicblocks/pull/6838
* fix: handle click event state after stop in action block by @Noaman-Akhtar in https://github.com/sugarlabs/musicblocks/pull/6993
* Harden Activity _loadProject against secondary Planet failures by @Tomeshwari-02 in https://github.com/sugarlabs/musicblocks/pull/6973
* Guard PlanetInterface open/save paths when Planet backend is unavailable by @Tomeshwari-02 in https://github.com/sugarlabs/musicblocks/pull/6971
* Fix PlanetInterface.saveLocally global event ReferenceError by @Tomeshwari-02 in https://github.com/sugarlabs/musicblocks/pull/6968
* perf: defer checkBounds during bulk block moves to avoid O(N²) overhead by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/6995
* Replace javascript: pseudo-URL with proper onclick handler in SaveInterface.js by @codeGurhans in https://github.com/sugarlabs/musicblocks/pull/6994
* fix: cache block search autocomplete results by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/6949
* fix: replace document.onkeydown with addEventListener in help widget by @YASHSHARMAOFFICIALLY in https://github.com/sugarlabs/musicblocks/pull/6901
* fix: guard division by zero in Staccato and Slur blocks by @YASHSHARMAOFFICIALLY in https://github.com/sugarlabs/musicblocks/pull/6988
* fix(blocks): handle undefined blocks in _getStackSize and adjustDocks (part 2) by @Ajay9704 in https://github.com/sugarlabs/musicblocks/pull/6960
* fix: add Secure and SameSite flags to setCookie by @YASHSHARMAOFFICIALLY in https://github.com/sugarlabs/musicblocks/pull/6895
* perf: optimize docks deepClone in blockfactory.js by @Jetshree in https://github.com/sugarlabs/musicblocks/pull/7012
* fix: change help icon colors for better dark and high contrast visibility by @Noaman-Akhtar in https://github.com/sugarlabs/musicblocks/pull/7013
* fix: add missing validate task and cssTask to gulpfile.mjs by @YASHSHARMAOFFICIALLY in https://github.com/sugarlabs/musicblocks/pull/6986
* perf: optimize workspace responsiveness via SVG caching and coalesced bounds checking by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/6956
* fix: auto-rebase skips failed PRs and eliminates notification spam by @Ashutoshx7 in https://github.com/sugarlabs/musicblocks/pull/6924
* fix: resolve failing planetInterface test by @Jetshree in https://github.com/sugarlabs/musicblocks/pull/7016
* fix: remove native alert() from ProgramBlocks.js by @Jetshree in https://github.com/sugarlabs/musicblocks/pull/7009
* fix: render rhythm ruler note values as DOM nodes (Related to #6854) by @Noaman-Akhtar in https://github.com/sugarlabs/musicblocks/pull/6880
* fix: correct dark help dropdown hover states by @Noaman-Akhtar in https://github.com/sugarlabs/musicblocks/pull/7042
* feat: integrate ManagedTimer into widgetWindow lifecycle by @Jetshree in https://github.com/sugarlabs/musicblocks/pull/7017
* fix: use tempo activity instance by @Noaman-Akhtar in https://github.com/sugarlabs/musicblocks/pull/7033
* test : improve test coverage for musicutils from 57% to 70%+ by @bhumindeshpande8-spec in https://github.com/sugarlabs/musicblocks/pull/7062
* fix: Docker setup to load the app correctly by @Utkarsh-0304 in https://github.com/sugarlabs/musicblocks/pull/7069
* Guard PlanetInterface storage access before init by @Tomeshwari-02 in https://github.com/sugarlabs/musicblocks/pull/7089
* Fix merge button behavior in LocalCard by @Rudra2637 in https://github.com/sugarlabs/musicblocks/pull/7098
* fix: add gated block timing in runFromBlockNow by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/7101
* fix: replace innerHTML concatenation with programmatic DOM creation by @Ayush4958 in https://github.com/sugarlabs/musicblocks/pull/7110
* Fix music keyboard hertz add-row submenu by @Sourav001254 in https://github.com/sugarlabs/musicblocks/pull/7080
* fix: correct "pich" typo in number to pitch block help string by @lohith2406 in https://github.com/sugarlabs/musicblocks/pull/7124
* fix: replace tautologies with real assertions in PenBlocks tests by @Noaman-Akhtar in https://github.com/sugarlabs/musicblocks/pull/7128
* fix: add @xmldom/xmldom override to resolve high severity CVEs by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/7129
* refactor: migrate tempo widget timers to ManagedTimer by @Jetshree in https://github.com/sugarlabs/musicblocks/pull/7014
* fix: refresh palette collapse handle theme color by @Rudra2637 in https://github.com/sugarlabs/musicblocks/pull/6923
* test: add unit tests for planet/js/LocalCard.js by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/7088
* fix: resolve systematic TypeErrors due to sparse blockList by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/7028
* fix: resolve failing test-cases and html linting issues by @yashisrani in https://github.com/sugarlabs/musicblocks/pull/7147
* Fix project image fallback and report progress state by @Rudra2637 in https://github.com/sugarlabs/musicblocks/pull/7179
* Fix DuoSynth Panel Not Opening on First Click After Synth Switch by @Noaman-Akhtar in https://github.com/sugarlabs/musicblocks/pull/6980
* fix: bump i18next-http-backend to resolve path traversal CVE by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/7131
* fix: guard hideContents click in resize handlers by @Tomeshwari-02 in https://github.com/sugarlabs/musicblocks/pull/7093
* ci: enhance Jest PR comments with guidance for test failures by @mahesh-09-12 in https://github.com/sugarlabs/musicblocks/pull/6950
* fix: add Pointer Events support to Music Keyboard and Rhythm Ruler widgets for touch/mobile devices by @rakshaak29 in https://github.com/sugarlabs/musicblocks/pull/7112
* test: add phrasemaker audio coverage by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/7029
* Guard openProjectFromPlanet when Planet is not initialized by @Tomeshwari-02 in https://github.com/sugarlabs/musicblocks/pull/7091
* fix: resolve AGENTS.md innerHTML security violations in UI widgets by @Ayush4958 in https://github.com/sugarlabs/musicblocks/pull/7125
* Fix thumbnail not saving due to getBounds() returning null by @sahu-virendra-1908 in https://github.com/sugarlabs/musicblocks/pull/7219
* security(planet): replace window.parent access with postMessage bridge by @YASHSHARMAOFFICIALLY in https://github.com/sugarlabs/musicblocks/pull/7209
* fix(#7216): remove inline sr-only styles breaking textMsg visibility by @YASHSHARMAOFFICIALLY in https://github.com/sugarlabs/musicblocks/pull/7221
* fix: correct activity reference in tempo widget and planet interface test by @yashisrani in https://github.com/sugarlabs/musicblocks/pull/7264
* Fixes the redundant block creation after SNAP-IN in Pitch Block by @zealot-zew in https://github.com/sugarlabs/musicblocks/pull/5040
* fix: handle multi-digit octaves in note parsing, Closes #6773 by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/7226
* fix: restore Status Widget default monitoring blocks by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/6728
* fix: DEFAULTVOICE test failure in Arpeggio widget by @yashisrani in https://github.com/sugarlabs/musicblocks/pull/7273
* fix: stop render loop from running when idle or tab is hidden by @aditya-8787 in https://github.com/sugarlabs/musicblocks/pull/7197
* fix: restore render loop during block interactions and refreshCanvas by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/7296
* fix/remove unnecessary console logging by @walterbender in https://github.com/sugarlabs/musicblocks/pull/7313
* perf: optimize block drag performance by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/7338
* perf: run mouse presence detection listener only once by @Noaman-Akhtar in https://github.com/sugarlabs/musicblocks/pull/6885
* perf: optimize dom layout performance by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/7337
* feat: add utils-logic.js with extracted pure logic and tests by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7302
* Pr2 migrate utils logic by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7303
* Pr3 update bootstrap by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7304
* fix: restore companion turtle in _restoreTrashById after trash/undo by @sahu-virendra-1908 in https://github.com/sugarlabs/musicblocks/pull/7300
* fix: remove stray console.log from DictActions.setValue and add missing turtle guard in getValue by @sahu-virendra-1908 in https://github.com/sugarlabs/musicblocks/pull/7344
* perf: modernize UI rendering with requestAnimationFrame by @Ayush4958 in https://github.com/sugarlabs/musicblocks/pull/7160
* Fix/planet to title case utils logic dependency by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7355
* fix(test): remove obsolete console.log assertion in DictActions tests by @mahesh-09-12 in https://github.com/sugarlabs/musicblocks/pull/7351
* chore: add Dev Container configuration for consistent development by @yashisrani in https://github.com/sugarlabs/musicblocks/pull/7309
* fix: resolve new project replication regression (#7350) by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7352
* fix by adding defensive null checks inside _updateWidgetWindowSize() by @Ajay9704 in https://github.com/sugarlabs/musicblocks/pull/7149
* Security Fix: Restrict `open project` to trusted Music Blocks URLs by @Suyash-ka-github in https://github.com/sugarlabs/musicblocks/pull/7055
* test: add unit tests for planet/js/helper.js by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/7086
* test: add unit tests for GlobalPlanet by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/7235
* fix: replace createjs.Graphics.getRGB with native rgba() in muns… by @SuryaPratapIIIT in https://github.com/sugarlabs/musicblocks/pull/7164
* docs: add test:coverage script and coverage guide section by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7266
* fix: update GitHub Actions to latest versions by @yashisrani in https://github.com/sugarlabs/musicblocks/pull/7271
* test: add unit tests for ManagedTimer utility by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/7281
* Debounce local project rename to avoid repeated full DB writes by @YASHSHARMAOFFICIALLY in https://github.com/sugarlabs/musicblocks/pull/7292
* test(planet): add tests for Planet.js achieving 100% coverage by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/7331
* refactor: secure widgets against XSS by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/7099
* fix: cleanup previous trashView before rendering new trash panel to reduce detached DOM retention during repeated trash operations by @sahu-virendra-1908 in https://github.com/sugarlabs/musicblocks/pull/7360
* fix: resolve XSS vulnerabilities in reflection widget by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/7103
* fix: resolve canvas pie menu rendering bug on fallback by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/7363
* fix: correct glide duration calculation for glissando by @parshipcy in https://github.com/sugarlabs/musicblocks/pull/7349
* Updated direct dependencies and security overrides by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/7369
* fix: remove dead preloadjs dependency by @parshipcy in https://github.com/sugarlabs/musicblocks/pull/7356
* fix: complete TODO and add descriptions for libraries in lib/README.md by @nickhil-verma in https://github.com/sugarlabs/musicblocks/pull/6835
* fix: sensors reflection xss security hardening by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/7141
* fix: remediate XSS in multiple widgets and activity by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/7127
* test: fix LocalCard debounce timer regression in renameProject test by @mahesh-09-12 in https://github.com/sugarlabs/musicblocks/pull/7365
* fix: refactor innerHTML to mitigate DOM XSS in Editor and PitchDrumMatrix by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/7375
* fix: replace leftover debug console.log calls with console.warn by @Harshit-Mishra2212 in https://github.com/sugarlabs/musicblocks/pull/7299
* Fix companion turtles not cleared in sendAllToTrash by @sahu-virendra-1908 in https://github.com/sugarlabs/musicblocks/pull/7256
* fix: replace String.fromCharCode spread with loop in base64Encode to prevent RangeError crash on large compositions by @sahu-virendra-1908 in https://github.com/sugarlabs/musicblocks/pull/7354
* test: add negative assertion to validate debounce delay in LocalCard test by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/7368
* fix: fail CI job if Jest tests fail instead of always returning success by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/7250
* fix: correct ABC notation for end-decrescendo decoration by @lohith2406 in https://github.com/sugarlabs/musicblocks/pull/7136
* test(block): add regenerateArtwork edge case tests by @yashisrani in https://github.com/sugarlabs/musicblocks/pull/7333
* test: expand PitchStaircase coverage (18 → 25 tests) by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/7382
* test: expand AIDebuggerWidget coverage (18 → 62 tests) by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/7381
* test(turtle-painter): add doForward boundary and edge case tests by @yashisrani in https://github.com/sugarlabs/musicblocks/pull/7330
* ci: add timeout-minutes to workflows by @yashisrani in https://github.com/sugarlabs/musicblocks/pull/7322
* Fix restored trash blocks missing blockArt regeneration by @sahu-virendra-1908 in https://github.com/sugarlabs/musicblocks/pull/7255
* fix: prevent instant page reload on language change by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/7390
* fix: resolve XSS  regression in languagebox by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/7387
* security(aidebugger): require explicit consent before sending project data by @YASHSHARMAOFFICIALLY in https://github.com/sugarlabs/musicblocks/pull/7213
* task: prep i18n for string freeze by @walterbender in https://github.com/sugarlabs/musicblocks/pull/7424
* fix: resolve failing AI Debugger _sendMessage test and add consent fallback test by @kartikktripathi in https://github.com/sugarlabs/musicblocks/pull/7403
* test(base64Utils): add Unicode, long string, and error edge case tests by @yashisrani in https://github.com/sugarlabs/musicblocks/pull/7329
* task: Adding Tamil by @walterbender in https://github.com/sugarlabs/musicblocks/pull/7434
* fix: add Chore/Refactor category to PR template and ci check by @parshipcy in https://github.com/sugarlabs/musicblocks/pull/7357
* fix HTML syntax errors by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/7241
* fix: sanitize saved HTML image URLs by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/7395
* fix: retry timeout failures in RequestManager instead of returning immediately by @YASHSHARMAOFFICIALLY in https://github.com/sugarlabs/musicblocks/pull/7340
* route onEveryBeatDo beat interval through ManagedTimer to stop post-Stop firing and stale interval accumulation by @sahu-virendra-1908 in https://github.com/sugarlabs/musicblocks/pull/7347
* fix: recover startup when session JSON parse fails by @Tomeshwari-02 in https://github.com/sugarlabs/musicblocks/pull/7002
* test: Add Jest tests for js/utils/jquery-setup.js by @andoriyaprashant in https://github.com/sugarlabs/musicblocks/pull/7239
* fix: restore adjustDocks guard and trim clamp cleanup by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/7397
* fix: prevent null match crash when loading malformed HTML project files by @sahu-virendra-1908 in https://github.com/sugarlabs/musicblocks/pull/7398
* test: add unit tests for safeJSONParse, toTitleCase, and escapeHTML in utils.js and fix missing exports by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/7280
* fix: resolve block input click issue on browser zoom by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/7422
* fix: make getNumNote temperament-aware for non-12-EDO tuning systems by @Mikey3600 in https://github.com/sugarlabs/musicblocks/pull/7278
* [DMP 2026 POC #7171] feat: add non-EDO temperament constants and helpers by @srajang1805 in https://github.com/sugarlabs/musicblocks/pull/7317
* fix: bpmFactor operator precedence in WaitBlock and NoteBlock by @netram75 in https://github.com/sugarlabs/musicblocks/pull/7417
* fix: guard against uninitialized note arrays in playRest by @netram75 in https://github.com/sugarlabs/musicblocks/pull/7426
* harden StringHelper XSS regression coverage by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/7421
* fix: reset _circularCanvas and _circularView on widget close by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/7450
* add Zelda theme example by @walterbender in https://github.com/sugarlabs/musicblocks/pull/7466
* Fix skipped comment blocks and correct top-20 symbol calculation by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/7439
* test: expand Arpeggio widget coverage for untested logic paths by @netram75 in https://github.com/sugarlabs/musicblocks/pull/7463
* fix: stop prepareExport from mutating live block names for nop* blocks by @netram75 in https://github.com/sugarlabs/musicblocks/pull/7465
* Fix/replace amp img by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/7402
* fix: update interval selection when interval type changes without number by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/7472
* Finally got around to fixing the logging chaos. by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/7383
* fix(tests): set consent state explicitly in AIDebuggerWidget test by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/7459
* ci: Added Ci Label by @sonalgaud12 in https://github.com/sugarlabs/musicblocks/pull/7144
* perf: reduce idle canvas re-rendering by @ssz2605 in https://github.com/sugarlabs/musicblocks/pull/7481
* fix: add touch long-press to trigger context pie menu on mobile by @abhnish in https://github.com/sugarlabs/musicblocks/pull/7484
* Improve Planet search behavior and disable infinite scroll by @ssz2605 in https://github.com/sugarlabs/musicblocks/pull/7485
* Add area ownership governance by @vyagh in https://github.com/sugarlabs/musicblocks/pull/7482
* perf: fix idle watcher throttling fps during multi-turtle playback by @KeerthiKumarR in https://github.com/sugarlabs/musicblocks/pull/7483
* Add tooltip for truncated project titles in Planet by @Manvitha-Kopela in https://github.com/sugarlabs/musicblocks/pull/7346
* test: expand LegoWidget coverage for color utility methods (Related t… by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/7498
* fix: average two-finger touch deltas to fix scroll direction bug by @abhnish in https://github.com/sugarlabs/musicblocks/pull/7501
* refactor: extract canvas recording system from activity.js by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7503
* fix: Typo accidetalFlat -> accidentalFlat in sampler.js by @NAME-ASHWANIYADAV in https://github.com/sugarlabs/musicblocks/pull/7502
* refactor: extract SVG and PNG export logic into exporters.js by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7508
* style/fix: Maintain code quality and security standards in base64Utils & jseditor by @NAME-ASHWANIYADAV in https://github.com/sugarlabs/musicblocks/pull/7507
* refactor: cleanup exporters.js AMD module export and require path by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7509
* Improve auto-rebase workflow by @sonalgaud12 in https://github.com/sugarlabs/musicblocks/pull/7477
* chore(deps-dev): bump tmp from 0.2.5 to 0.2.7 by @dependabot[bot] in https://github.com/sugarlabs/musicblocks/pull/7445
* docs: add initial WCAG 2.1 AA audit report (#6608) by @abhnish in https://github.com/sugarlabs/musicblocks/pull/7510
* fix: remove unused variable in sampler.js handleFiles by @NAME-ASHWANIYADAV in https://github.com/sugarlabs/musicblocks/pull/7499
* Optimize changeImage SVG encoding overhead by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/7474
* fix: clear LEGO Bricks scanning status message by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/7505
* test: improve test coverage for tutle-painter.js by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/7500
* test: enhance turtle painter test suite reliability (Related to #7500) by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/7513
* chore(tests): remove duplicate license and author headers in utils.test.js by @mahesh-09-12 in https://github.com/sugarlabs/musicblocks/pull/7152
* test: add regression safety tests for async and lifecycle AI widget flows by @mahesh-09-12 in https://github.com/sugarlabs/musicblocks/pull/7373
* fix: guard against numeric noteArg in getNote() by @Gungunverma1227 in https://github.com/sugarlabs/musicblocks/pull/7452
* feat(tokens): introduce foundational CSS design token system (Part 1 of #6606) by @unmeshgb in https://github.com/sugarlabs/musicblocks/pull/7315
* fix:Localize record dropdown menu options and fix loader Japanese support by @Noaman-Akhtar in https://github.com/sugarlabs/musicblocks/pull/7514
* fix: replace innerHTML with textContent in sampler.js and pitchslider.js by @NAME-ASHWANIYADAV in https://github.com/sugarlabs/musicblocks/pull/7491
* fix(pitchstaircase): correct stair ratio corruption, undefined crash, and broken recursion termination by @netram75 in https://github.com/sugarlabs/musicblocks/pull/7469
* chore: add files for Georgian (ka) by @walterbender in https://github.com/sugarlabs/musicblocks/pull/7516
* chore: add positioning for each mouse; add some simple graphics by @walterbender in https://github.com/sugarlabs/musicblocks/pull/7517
* refactor(css): migrate core stylesheets to design tokens (Part 2 of #6606) by @unmeshgb in https://github.com/sugarlabs/musicblocks/pull/7316
* fix: translate default parameter block labels at display layer for i18n by @Noaman-Akhtar in https://github.com/sugarlabs/musicblocks/pull/7518
* fix: stop tempo widget audio when block is deleted from canvas by @KeerthiKumarR in https://github.com/sugarlabs/musicblocks/pull/7515
* Modified JA translations after human review by @pikurasa in https://github.com/sugarlabs/musicblocks/pull/7520
* Chore: update kana by @walterbender in https://github.com/sugarlabs/musicblocks/pull/7521
* test: add parser and normalization regression coverage for aiwidget by @mahesh-09-12 in https://github.com/sugarlabs/musicblocks/pull/7411
* test: add async playback regression coverage for aiwidget by @mahesh-09-12 in https://github.com/sugarlabs/musicblocks/pull/7441
* refactor(temperament): replace platformColor background with CSS tokens by @adarsh-yadav1 in https://github.com/sugarlabs/musicblocks/pull/7420
* fix: toggle play button icon during playback in LEGO Bricks by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/7456
* fix: guard against null blockList[blk] in _blockFindTurtle by @netram75 in https://github.com/sugarlabs/musicblocks/pull/7214
* Refactor/activity abc parser by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7511
* docs: add missing license header to p5-adapter.js and fix file description in oscilloscope.js by @NAME-ASHWANIYADAV in https://github.com/sugarlabs/musicblocks/pull/7522
* Fix: Resolve redundant callbacks and missing payloads in HttpRequest by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/7475
* Remove outline none to restore keyboard focus indicators by @Rahulchaudharyji2 in https://github.com/sugarlabs/musicblocks/pull/7135
* refactor: use CSS token for Extras SVG background by @nehayadav827 in https://github.com/sugarlabs/musicblocks/pull/7432
* fix: Prevent whole-page zoom and implement pinch-to-zoom on blocks canvas by @harshwardhan-kp in https://github.com/sugarlabs/musicblocks/pull/7376
* test: consolidate duplicated describe blocks in utils tests by @mahesh-09-12 in https://github.com/sugarlabs/musicblocks/pull/7526
* docs: add REVIEW_GUIDELINES.md by @UtkarshAnandd in https://github.com/sugarlabs/musicblocks/pull/7506
* fix: remove duplicate isSafeUrl from ActionBlocks.js, use centralized utility by @rish106-hub in https://github.com/sugarlabs/musicblocks/pull/7540
* refactor: decompose parseABC() into focused helper functions by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7524
* refactor: extract activity idle watcher and autosave controller by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7562
* fix: allow Tab navigation on focusable DOM elements (#6608) by @abhnish in https://github.com/sugarlabs/musicblocks/pull/7563
* fix: add alt text to decorative palette icons, label close button (#6608) by @abhnish in https://github.com/sugarlabs/musicblocks/pull/7564
* refactor: extract GridController from activity.js by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7566
* perf: throttle idle timer resets by @Noaman-Akhtar in https://github.com/sugarlabs/musicblocks/pull/6886
* fix: replace raw error.message with i18n string in AI Debugger #7555 by @Tomeshwari-02 in https://github.com/sugarlabs/musicblocks/pull/7556
* refactor: extract grid rendering methods into grid-renderer.js by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7572
* feat: make pitch/frequency conversion temperament-aware by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/7561
* feat(firefox): warn when unusually large canvas may impact rendering performance by @ssz2605 in https://github.com/sugarlabs/musicblocks/pull/7578
* fix: use active Planet metadata for exports by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/7413
* refactor: extract plugin controller from activity.js by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7581
* perf: reduce redundant lookups in Logo execution engine by @ssz2605 in https://github.com/sugarlabs/musicblocks/pull/7582
* Fixed a XSS vulnerability by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/7588
* Refactor/plugin dialog UI by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7584
* Fix: corrected the typo, giving error in console when clicked on "letter class" button in status, from widgets section. by @RikenMor001 in https://github.com/sugarlabs/musicblocks/pull/7586
* Fixed status widget label handling in console. by @RikenMor001 in https://github.com/sugarlabs/musicblocks/pull/7585
* fix: resolve 147 ESLint eqeqeq warnings in blocks.js by @rish106-hub in https://github.com/sugarlabs/musicblocks/pull/7583
* fix: add missing switch cases to correct slider fractions by @NAME-ASHWANIYADAV in https://github.com/sugarlabs/musicblocks/pull/7551
* test: expand utils.js coverage from 11% to 34% via existing module.exports block by @AdityaM-IITH in https://github.com/sugarlabs/musicblocks/pull/7419
* fix: replace innerHTML with textContent for static text in modewidget.js and jseditor.js by @NAME-ASHWANIYADAV in https://github.com/sugarlabs/musicblocks/pull/7523
* fix: guard against null when setting theme-color meta content by @rish106-hub in https://github.com/sugarlabs/musicblocks/pull/7531
* test: consolidate MeterWidgettests and remove duplicate test  by @e-esakman in https://github.com/sugarlabs/musicblocks/pull/6930
* blocks: Add missing radix parameter to parseInt calls by @NAME-ASHWANIYADAV in https://github.com/sugarlabs/musicblocks/pull/7579
* fix: guard block.artwork null in _renderTrashView before encoding by @rish106-hub in https://github.com/sugarlabs/musicblocks/pull/7538
* fix: mathutils doInt silently propagating NaN on bad input by @NAME-ASHWANIYADAV in https://github.com/sugarlabs/musicblocks/pull/7552
* feat(widget): migrate Pitch Staircase styling to CSS tokens (Part 3 of #6606) by @unmeshgb in https://github.com/sugarlabs/musicblocks/pull/7318
* perf: optimize zoom overlay component to reduce DOM queries by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/7401
* fix: align Phaser base frequency defaults in Timbre widget by @rish106-hub in https://github.com/sugarlabs/musicblocks/pull/7532
* fix: prevent Infinity from division by zero in Neighbor ornament by @rish106-hub in https://github.com/sugarlabs/musicblocks/pull/7533
* fix: replace inline onclick handlers with addEventListener in SaveInterface by @creo04 in https://github.com/sugarlabs/musicblocks/pull/7571
* fix: stop Rhythm Ruler audio on project switch by invoking onclose in closeWidgets by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/7560
* fix: resolve PhraseMaker pie submenu crashes, positioning bugs, and close action failures by @KeerthiKumarR in https://github.com/sugarlabs/musicblocks/pull/7573
* fix: reject zero and negative ratio inputs in Pitch Staircase by @rish106-hub in https://github.com/sugarlabs/musicblocks/pull/7534
* Fix Phaser base-frequency default desynchronization in Timbre by @Tomeshwari-02 in https://github.com/sugarlabs/musicblocks/pull/6865
* fix: add webcam capture button in LegoWidget by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/7558
* fix: replace unsafe innerHTML with textContent/createElement by @patilpratik1905 in https://github.com/sugarlabs/musicblocks/pull/7569
* fix: replace unsafe innerHTML with createElement in sampler, PhraseMakerAudio, and aiwidget  by @patilpratik1905 in https://github.com/sugarlabs/musicblocks/pull/7570
* Hoist findBlockInstance temperament1 lookup out of per-block loop by @YASHSHARMAOFFICIALLY in https://github.com/sugarlabs/musicblocks/pull/7290
* fix: stop custom mode widget audio and close window on block deletion by @KeerthiKumarR in https://github.com/sugarlabs/musicblocks/pull/7550
* fix: guard parseArg and charAt against missing turtle in Status widget by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/7577
* fix: disconnect synth before toDestination to prevent duplicate audio graph connections by @YASHSHARMAOFFICIALLY in https://github.com/sugarlabs/musicblocks/pull/6964
* fix(utils-logic): emit console.error for zero-denominator in rationalSum by @rish106-hub in https://github.com/sugarlabs/musicblocks/pull/7554
* Refactor/pitchstaircase inline styles by @Rahulchaudharyji2 in https://github.com/sugarlabs/musicblocks/pull/7134
* fix: await async check function in retryWithBackoff by @rish106-hub in https://github.com/sugarlabs/musicblocks/pull/7539
* ci: consolidate workflows and add commitlint + husky hooks by @sonalgaud12 in https://github.com/sugarlabs/musicblocks/pull/7606
* Fix localized solfege labels by @Noaman-Akhtar in https://github.com/sugarlabs/musicblocks/pull/7519
* ref basicblocks.js by @raisakshii in https://github.com/sugarlabs/musicblocks/pull/7599
* fix: resolve 21 ESLint eqeqeq warnings in IntervalsBlocks.js by @KeerthiKumarR in https://github.com/sugarlabs/musicblocks/pull/7618
* chore(deps-dev): bump undici from 6.25.0 to 6.27.0 by @dependabot[bot] in https://github.com/sugarlabs/musicblocks/pull/7608
* chore(deps-dev): bump tar from 7.5.15 to 7.5.16 by @dependabot[bot] in https://github.com/sugarlabs/musicblocks/pull/7609
* chore(deps-dev): bump form-data from 4.0.5 to 4.0.6 by @dependabot[bot] in https://github.com/sugarlabs/musicblocks/pull/7610
* refactor: extract toolbar execution controls into ToolbarController by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7622
* perf: optimize Logo execution engine (part 2) by @ssz2605 in https://github.com/sugarlabs/musicblocks/pull/7617
* fix: resolve PitchStaircase audio continuing after close and silence on reopen by @KeerthiKumarR in https://github.com/sugarlabs/musicblocks/pull/7623
* fix: correct convertFactor typo 0.675 to 0.625 for 5/8 by @srajang1805 in https://github.com/sugarlabs/musicblocks/pull/7627
* fix: prevent null DOM access in PitchDrumMatrix when closed during playback by @KeerthiKumarR in https://github.com/sugarlabs/musicblocks/pull/7632
* docs: fix broken Testing Guide link in test issue template by @mahesh-09-12 in https://github.com/sugarlabs/musicblocks/pull/7615
* fix: improve dark mode search and autocomplete visibility by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/7598
* fix: correct 5 double-accidental entries in FIXEDSOLFEGE1 by @srajang1805 in https://github.com/sugarlabs/musicblocks/pull/7626
* fix: resolve synth initialization bug by @ssz2605 in https://github.com/sugarlabs/musicblocks/pull/7643
* test(rhythmruler): cover widget timer lifecycle helpers by @singhharsh1708 in https://github.com/sugarlabs/musicblocks/pull/7649
* test(legobricks): cover row, segment, color, and pitch helpers by @singhharsh1708 in https://github.com/sugarlabs/musicblocks/pull/7648
* Refactor/alert renderer by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7639
* fix: refactor remaining musicutils.js functions for dynamic EDO support by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/7659
* refactor: extract visual toolbar classes to widgets/toolbar-ui by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7628
* fix: Visual feedback during pitchstaircase _playOne execution by @NAME-ASHWANIYADAV in https://github.com/sugarlabs/musicblocks/pull/7596
* refactor: extract palette loading logic to PaletteLoader by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7669
* refactor(logo): complete dependency injection via LogoDependencies by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7670
* refactor: extract search logic to SearchController by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7667
* fix: improve keyboard shortcuts dialog visibility in high contrast mode by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/7656
* Refactor: Update to strict equality (===) by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/7592
* fix: correct major blues scale interval sum to 12 semitones by @srajang1805 in https://github.com/sugarlabs/musicblocks/pull/7637
* fix: correct minor 7 interval ratio from 9/5 to 16/9 in INTERVALVALUES by @srajang1805 in https://github.com/sugarlabs/musicblocks/pull/7638
* feat(pubsub): introduce lightweight synchronous PubSub module by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7673
* fix: auto-follow OS theme changes via matchMedia listener by @UtkarshAnandd in https://github.com/sugarlabs/musicblocks/pull/7480
* fix: resolve eqeqeq lint warnings in MeterBlocks.js by @KeerthiKumarR in https://github.com/sugarlabs/musicblocks/pull/7635
* fix: resolve exit wheel cursor mismatch in Add-Note submenu by @KeerthiKumarR in https://github.com/sugarlabs/musicblocks/pull/7665
* perf: optimize per-block execution overhead in runFromBlockNow by @ssz2605 in https://github.com/sugarlabs/musicblocks/pull/7668
* fix: formatting of long lines by @walterbender in https://github.com/sugarlabs/musicblocks/pull/7697
* fix: resolve Japanese Kana language switching and outputtools translation issues by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/7684
* refactor(pubsub): migrate finishedLoading event to PubSub by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7679
* fix: prevent null label crash for outputtools in status widget by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/7671
* refactor: remove obsolete legacy DOM code by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7698
* fix: pie submenu renders behind widget and clips off-canvas by @KeerthiKumarR in https://github.com/sugarlabs/musicblocks/pull/7688
* fix: resolve stuck notes and playback leaks in Music Keyboard widget by @KeerthiKumarR in https://github.com/sugarlabs/musicblocks/pull/7694
* fix: make exit slice click responsive in all pie submenus by @KeerthiKumarR in https://github.com/sugarlabs/musicblocks/pull/7690
* fix: translate outputtools and intervalname block labels by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/7686
* fix: replace innerHTML with secure DOM creation in modewidget.js by @NAME-ASHWANIYADAV in https://github.com/sugarlabs/musicblocks/pull/7695
* Added a feature to preview the block in trash can which you want to restore by @Suyash-ka-github in https://github.com/sugarlabs/musicblocks/pull/6952
* refactor(search): extract UI methods from SearchController into Search Widget  by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7700
* fix: make search box text visible in dark/high contrast modes by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/7629
* cleanup: remove dead duplicate _findBlocks method in activity.js by @srajang1805 in https://github.com/sugarlabs/musicblocks/pull/7616
* feat: add aria-live region for textMsg and errorMsg announcements (#6608) by @abhnish in https://github.com/sugarlabs/musicblocks/pull/7674
* refactor: extract embedded graphics scheduler from Logo by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7705
* refactor(logo): simplify constructor via LogoDependencies.fromActivity by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7709
* refactor(logo): improve interpreter readability and JSDoc by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7712
* fix: guard against non-number ratios in checkTemperament (Temperament widget) by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/7662
* fix(intervals): replace hardcoded 12/21 with temperamentLength in Get… by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/7710
* fix: Replace innerHTML with DOM API in modewidget.js for security by @NAME-ASHWANIYADAV in https://github.com/sugarlabs/musicblocks/pull/7640
* fix: _codeToBlocks swallowed AST conversion errors by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/7607
* fix: resolve calcOctave returning undefined for equal-distance octave transitions by @7se7en72025 in https://github.com/sugarlabs/musicblocks/pull/7593
* fix: use strict equality in SugarAnimation.js loop guard by @rish106-hub in https://github.com/sugarlabs/musicblocks/pull/7529
* fix: replace non-null loose equality with strict equality across 7 files by @srajang1805 in https://github.com/sugarlabs/musicblocks/pull/7614
* perf(blocks): spatial grid for O(1) nearest-dock lookup on block drop by @YASHSHARMAOFFICIALLY in https://github.com/sugarlabs/musicblocks/pull/7207
* remove temporary plugin loader scripts from document.head after execution by @sahu-virendra-1908 in https://github.com/sugarlabs/musicblocks/pull/7389
* fix(pitchstaircase): restore project master volume on widget close (Fixes #7664) by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/7666
* docs: document role growth process by @vyagh in https://github.com/sugarlabs/musicblocks/pull/7676
* fix: replace unsafe innerHTML with textContent for clearing elements by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/7603
* fix: resolve musickeyboard clicks desync and connection crashes by @KeerthiKumarR in https://github.com/sugarlabs/musicblocks/pull/7701
* ref: hoist DOM element queries outside loop by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/7619
* Fix trackpad/mouse-wheel scrolling in Music Keyboard widget by @KeerthiKumarR in https://github.com/sugarlabs/musicblocks/pull/7715
* fix: correct solfege note parsing and multi-octave gap filling in Music Keyboard by @KeerthiKumarR in https://github.com/sugarlabs/musicblocks/pull/7713
* fix: microphone stays active after closing Sampler widget mid-recording/tuning by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/7708
* fix: handle {ratio,cents} objects in TemperamentWidget.checkTemperament by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/7689
* fix: replace invalid className removal with classList.remove in turtle.js by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/7707
* fix: reduce block zoom step size by @Himani78116 in https://github.com/sugarlabs/musicblocks/pull/7704
* fix: replace unsafe innerHTML with textContent for clearing elements by @faratabassum09-a11y in https://github.com/sugarlabs/musicblocks/pull/7699
* fix: add missing radix parameter to parseInt calls across js/ by @srajang1805 in https://github.com/sugarlabs/musicblocks/pull/7613
* fix(grid): call setupGridController before new Turtles to restore doGrid by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7718
* perf: replace setTimeout scheduling with Tone.Transport for playback by @ssz2605 in https://github.com/sugarlabs/musicblocks/pull/7703
* fix: visual play/stop toggling and stop-on-click for PitchStaircase play buttons by @KeerthiKumarR in https://github.com/sugarlabs/musicblocks/pull/7719
* fix: preserve GIF animation and prevent getBounds null crash by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/7720
* fix: close pie menus on first canvas click by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/7547
* refactor: Modernize codebase with e.key and Math.hypot by @NAME-ASHWANIYADAV in https://github.com/sugarlabs/musicblocks/pull/7594
* fix: round dock coordinates to prevent block docking misalignment at fractional scale by @KeerthiKumarR in https://github.com/sugarlabs/musicblocks/pull/7725
* fix: use justLoadStart instead of removed _loadStart in newProject by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/7722
* fix(musicutils): correct typo in convertFactor - 0.675 should be 0.625 (5/8) by @Harshit-Mishra2212 in https://github.com/sugarlabs/musicblocks/pull/7460
* Add unit tests for recorder module by @NAME-ASHWANIYADAV in https://github.com/sugarlabs/musicblocks/pull/7650
* Fix local storage bug on Reflection API error by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/7644
* fix(highcontrast): Fix multiple invisible UI elements in High Contrast mode by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/7625
* fix: preserve numeric action names when importing Turtle Blocks projects by @thribhuvan003 in https://github.com/sugarlabs/musicblocks/pull/7731
* test: add idle watcher unit tests by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/7729
* perf: optimize turtleCount using Int32Array by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/7730
* fix: resolve Lego Bricks playback crash and button toggle freeze by @KeerthiKumarR in https://github.com/sugarlabs/musicblocks/pull/7732
* fix: skip trailing Turtle Blocks metadata entries when loading .tb projects by @thribhuvan003 in https://github.com/sugarlabs/musicblocks/pull/7727
* fix: About tour image clipping on mobile devices by @severe77 in https://github.com/sugarlabs/musicblocks/pull/7728
* fix: resolve Temperament widget crashes and play loop regressions by @KeerthiKumarR in https://github.com/sugarlabs/musicblocks/pull/7734
* fix: action palette now refreshes instantly on action block rename by @patilpratik1905 in https://github.com/sugarlabs/musicblocks/pull/7687
* fix: correct ManagedTimer require destructuring in logo.js by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/7737
* test: add unit tests for exporters.js by @NAME-ASHWANIYADAV in https://github.com/sugarlabs/musicblocks/pull/7692
* test: add unit tests for grid-renderer.js by @NAME-ASHWANIYADAV in https://github.com/sugarlabs/musicblocks/pull/7693
* fix: prevent Oscilloscope canvas memory leak from live HTMLCollection iteration by @rish106-hub in https://github.com/sugarlabs/musicblocks/pull/7740
* fix: resolve arpeggio widget playback leak on close or stop by @KeerthiKumarR in https://github.com/sugarlabs/musicblocks/pull/7739
* fix: remove undeclared event reference in Activity loadStart handler by @rish106-hub in https://github.com/sugarlabs/musicblocks/pull/7741
* test: add tests for PluginDialog by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/7743
* feat: announce block drag to screen readers via aria-live (#6608) by @abhnish in https://github.com/sugarlabs/musicblocks/pull/7744
* feat: add Ctrl+Space keyboard shortcut to open search widget (fixes #7631) by @faratabassum09-a11y in https://github.com/sugarlabs/musicblocks/pull/7660
* fix: guard localStorage access in RhythmBlockPaletteBlocks by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/7747
* fix: replace all newlines, not just first, when cleaning HTML-imported project data by @rish106-hub in https://github.com/sugarlabs/musicblocks/pull/7749
* fix: clean up plugin setup script tags by @rish106-hub in https://github.com/sugarlabs/musicblocks/pull/7750
* test(logo): improve unit test coverage for Logo execution engine by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7746
* fix: display actual error text instead of placeholder by @ssz2605 in https://github.com/sugarlabs/musicblocks/pull/7755
* test: improve unit test coverage for legobricks.js by @NAME-ASHWANIYADAV in https://github.com/sugarlabs/musicblocks/pull/7733
* perf: cull off-screen blocks from display list to reduce stage.update() cost by @ssz2605 in https://github.com/sugarlabs/musicblocks/pull/7738
* Refactor/project manager by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7754
* test(musickeyboard): cover row, layout, and note-editing helpers by @singhharsh1708 in https://github.com/sugarlabs/musicblocks/pull/7647
* test(pitchstaircase): expand widget test coverage by @singhharsh1708 in https://github.com/sugarlabs/musicblocks/pull/7646
* test: expand oscilloscope widget test coverage from 76% to 95% by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/7605
* Fix color sensor background parsing for hex themes by @rish106-hub in https://github.com/sugarlabs/musicblocks/pull/7752
* fix(tests): resolve post-merge test regressions from #7646 and #7647 by @Ashutoshx7 in https://github.com/sugarlabs/musicblocks/pull/7766
* Refactor/workspace layout controller by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7768
* fix: avoid redundant delay and callback on last failed retry attempt by @MatrixNeoKozak in https://github.com/sugarlabs/musicblocks/pull/7756
* feat: add reusable announceToScreenReader helper and refactor block.js (#6608) by @abhnish in https://github.com/sugarlabs/musicblocks/pull/7764
* Introduce ProtoBlock capability metadata foundation by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/7726
* Add unit tests for inactivity tracking and auto-saving by @NAME-ASHWANIYADAV in https://github.com/sugarlabs/musicblocks/pull/7645
* fix: replace innerHTML with textContent across core widgets for security by @NAME-ASHWANIYADAV in https://github.com/sugarlabs/musicblocks/pull/7757
* fix: report divide-by-zero on mod block instead of Not a Number by @rish106-hub in https://github.com/sugarlabs/musicblocks/pull/7760
* refactor(legobricks): remove duplicate color-family helper definitions by @singhharsh1708 in https://github.com/sugarlabs/musicblocks/pull/7651
* feat: announce block name when sent to trash via aria-live region (#6608) by @abhnish in https://github.com/sugarlabs/musicblocks/pull/7753
* fix: resolve ReferenceErrors in Sampler, Tuner, and TurtleActions by @KeerthiKumarR in https://github.com/sugarlabs/musicblocks/pull/7774
* fix: route portamento notes through setNote path, not fast-path triggerRelease by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/7758
* fix: action block rename now updates canvas blocks and opens palette correctly by @patilpratik1905 in https://github.com/sugarlabs/musicblocks/pull/7772
* test: add unit tests for planet/js/GlobalTag.js by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/7087
* test: add unit tests for GlobalCard by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/7236
* test: add unit tests for retryWithBackoff by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/7446
* test: add unit tests for Publisher by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/7234
* fix: handle stopped Transport clock and past-time scheduling by @ssz2605 in https://github.com/sugarlabs/musicblocks/pull/7776
* Refactor/keyboard controller by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7761
* fix(bug): temporarily fix toolbar regression by @pikurasa in https://github.com/sugarlabs/musicblocks/pull/7782
* fix(i18n): fix machine converted kana from Hiragana to Katakana by @pikurasa in https://github.com/sugarlabs/musicblocks/pull/7784
* feat: forward cents from custom pitch blocks and make always-visible by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/7770
* refactor: migrate NOHIT classification to capability metadata by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/7775
* Refactor/selection controller by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7765
* fix: restore bulk Delete and Duplicate in the helpful wheel by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/7799
* fix: ensure save filename is not empty string by @walterbender in https://github.com/sugarlabs/musicblocks/pull/7800
* docs: remove outdated keyboard shortcut for note block creation by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7803
* fix: hover help for grid piemenu by @walterbender in https://github.com/sugarlabs/musicblocks/pull/7796
* feat(temperament): wire active temperament through synthesis pipeline by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/7807
* refactor(activity): extract trash controller from activity.js by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7818
* chore: update formatting and CSS tooling dependencies by @severe77 in https://github.com/sugarlabs/musicblocks/pull/7806
* fix: guard localStorage access in ProjectStorage.port() by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/7804
* refactor(activity): extract help controller from activity.js by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7819
* refactor(activity): extract block scale controller from activity.js by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7820
* fix: run stop callbacks and clear sounds on natural completion by @ssz2605 in https://github.com/sugarlabs/musicblocks/pull/7832
* refactor(activity): extract context menu controller from activity.js by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7821
* chore(deps-dev): bump systeminformation from 5.31.6 to 5.31.17 by @dependabot[bot] in https://github.com/sugarlabs/musicblocks/pull/7828
* refactor(blocks): extract block-related constants into block-constants.js by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7838
* refactor(blocks): extract connection validation into connection-validator.js by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7839
* fix: dispose previous Tone.Analyser in LiveWaveForm to prevent audio node leak by @shivv23 in https://github.com/sugarlabs/musicblocks/pull/7843
* refactor: migrate note blocks to capability metadata by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/7849
* refactor(blocks): extract block dragging into block-drag-controller.js by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7840
* chore(lint): remove deprecated eslint-env comment from ManagedTimer.test.js by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/7814
* perf: hoist temperament menu layout logic outside of loop by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/7830
* fix: add radix parameter to remaining parseInt calls in search and phrasemaker by @NAME-ASHWANIYADAV in https://github.com/sugarlabs/musicblocks/pull/7852
* refactor: remove dead commented-out audio trimmer code from sampler.js by @NAME-ASHWANIYADAV in https://github.com/sugarlabs/musicblocks/pull/7779
* test(blocks): add unit tests for block-constants.js by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/7851
* test(planet): add unit tests for main.js by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/7850
* docs: clarify draft PR and review etiquette in CONTRIBUTING.md by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7854
* refactor(utils): extract DOM helpers from utils.js by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7857
* fix: separate runtime cleanup from visual reset by @ssz2605 in https://github.com/sugarlabs/musicblocks/pull/7848
* fix: add missing arg method to CalcBlock by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/7792
* perf: skip updateCache and markStageDirty for off-screen blocks by @ssz2605 in https://github.com/sugarlabs/musicblocks/pull/7815
* test(plugin): add invalid json test for processPluginData by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/7847
* refactor(toolbar): extract FocusCycleManager from toolbar-ui.js into its own module by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7856
* test(rhythm): define setupBlockDragController in RhythmBlocks harness by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7855
* fix: named-calc-blocks by @walterbender in https://github.com/sugarlabs/musicblocks/pull/7866
* refactor(utils): extract browser detection helpers into browser-utils.js by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7858
* ci(lighthouse): run audit as pull_request so fork PRs can be checked out by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7862
* refactor(logo): centralize performanceTracker accessor to remove repeated guards by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/7871
* fix: regression in using note blocks in phrasemaker by @walterbender in https://github.com/sugarlabs/musicblocks/pull/7874
* test(utils): add tests for base64Utils large payloads and ErrorHandler exception handling by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/7886
* refactor: migrate SPECIALINPUTS to ProtoBlock capability metadata by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/7879
* fix: tag cells from notes with duplicate pitches by @walterbender in https://github.com/sugarlabs/musicblocks/pull/7881
* test: add regression test for ratioEdit division-by-zero guard (#6978) by @UtkarshAnandd in https://github.com/sugarlabs/musicblocks/pull/7902
* Fix/keyboard accessible notification close buttons by @faratabassum09-a11y in https://github.com/sugarlabs/musicblocks/pull/7791
* fix: guard this.container in block.hide and block.show to prevent null TypeError by @shivv23 in https://github.com/sugarlabs/musicblocks/pull/7895
* test(retryWithBackoff): prevent fake timer leak using try/finally by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/7816
* fix: improve contrast of persistentNotification banner for WCAG AA (#6608) by @abhnish in https://github.com/sugarlabs/musicblocks/pull/7896
* chore: centralize music constants by @Jetshree in https://github.com/sugarlabs/musicblocks/pull/7808
* feat(widgets): attach dependency metadata to PhraseMaker widget definition by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7919
* perf: suppress intermediate refreshCanvas calls during project loading by @ssz2605 in https://github.com/sugarlabs/musicblocks/pull/7923
* fix(phrasemaker): refresh matrix after pitch block updates by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7927
* fix: guard against missing language dropdown elements in toolbar by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/7901
* refactor: migrate PIEMENUS to capability metadata by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/7916
* Feat/consume widget dependency metadata by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7920
* fix: support non-12 EDO temperaments in audio engine and widgets by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/7835
* chore: fix high-severity production vulnerabilities via overrides by @UtkarshAnandd in https://github.com/sugarlabs/musicblocks/pull/7905
* test: introduce structured test infrastructure and refactor palette tests for deterministic CI by @mahesh-09-12 in https://github.com/sugarlabs/musicblocks/pull/6368
* feat(temperament): foundational ratio data, dynamic consonant stepping, and temperament length block by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/7853
* chore: Fix ESLint `eqeqeq` Warnings Across the Codebase by @NAME-ASHWANIYADAV in https://github.com/sugarlabs/musicblocks/pull/7883
* Feat/unify widget loading by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7928
* Add label-sync workflow for meaningful issue label colors by @faratabassum09-a11y in https://github.com/sugarlabs/musicblocks/pull/7914
* fix(widgets): eliminate duplicate init() in status and reflection blocks by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7932
* Refactor: Migrate ARG_LIKE_BLOCKS to argumentLike capability metadata by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/7934
* fix: resolve execution-depth leak in iteration-budget guard by @KeerthiKumarR in https://github.com/sugarlabs/musicblocks/pull/7935
* feat(temperament): support dynamic EDO and ratio-based temperaments by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/7942
* refactor: remove dead doPaste submit button by @rakesh-vajrapu in https://github.com/sugarlabs/musicblocks/pull/7930
* fix(browser-utils): correct Edge and Opera browser detection in fnBrowserDetect by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/7878
* fix(trash-controller): add null check for helpfulWheelDiv in restoreTrash methods by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/7900
* refactor(widgets): defer TemperamentWidget DOM creation to init() by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7933
* refactor(rhythmruler): split init() and remove internal duplication by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7949
* refactor(musickeyboard): split init() and remove internal duplication by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7951
* fix: stop note counter from eating the rest of the program by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/7956
* fix: resolve PhraseMaker note division crash by @KeerthiKumarR in https://github.com/sugarlabs/musicblocks/pull/7958
* feat(musicutils): decouple scale/mode math from 12-EDO by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/7959
* refactor: centralize Turtle/Music release configuration by @sonalgaud12 in https://github.com/sugarlabs/musicblocks/pull/7908
* ci: automate CHANGELOG and versioning with release-please by @sonalgaud12 in https://github.com/sugarlabs/musicblocks/pull/7964
* refactor(timbre): extract shared DOM/state helpers to shrink widget by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7960
* refactor(legobricks): split init() and remove internal duplication by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7963
* fix(phrasemaker): correct isInitial typo, drop dead field, dedupe lastConnection guard by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7971
* refactor: migrate collapsible blocks to capability metadata by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/7950
* refactor(temperament): extract shared helpers to cut duplication by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7965
* fix: headless fast-run path for notation exports by @ssz2605 in https://github.com/sugarlabs/musicblocks/pull/7970
* feat: thread EDO through derived scale helpers by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/7986
* fix: prevent notes from firing twice with "On every note do" by @ssz2605 in https://github.com/sugarlabs/musicblocks/pull/7946
* feat(edo): wire EDO temperament consumers and fix scalar transposition by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/7991
* fix: resolve remaining axe violations (#6608) by @abhnish in https://github.com/sugarlabs/musicblocks/pull/7988
* fix(i18n): correct Hindi translations by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/7751
* chore: fix high-severity nanoid vulnerability via overrides by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/7989
* refactor: migrate PITCHBLOCKS to soundSpecifier capability by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/8004
* test(dictactions): add missing tests Coverage for DictActions by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/7846
* fix(deps): resolve electron rebuild Node engine mismatch by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/7973
* docs(deps): document electron rebuild version override by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8012
* refactor: optimize temperament widget menus and fix duplicate IDs by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/7824
* fix: reload disposed instruments on trigger so drums play on 2nd run (Fixes #7996) by @Yatharth6494 in https://github.com/sugarlabs/musicblocks/pull/7999
* fix: guard null buttoncontainerBOTTOM in showMusicBlocks (#7995) by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/7997
* fix(camera): centralize interval/listener lifecycle in CameraManager (Refs #7868) by @palakbhati in https://github.com/sugarlabs/musicblocks/pull/7876
* docs: add touch support audit report for block dragging (#6608) by @abhnish in https://github.com/sugarlabs/musicblocks/pull/8014
* test(turtleactions): add input validation guards and tests for OrnamentActions by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8011
* chore: refresh code ownership paths by @vyagh in https://github.com/sugarlabs/musicblocks/pull/7955
* test: add tests for _parse_pitch_string in musicutils by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/7980
* fix(i18n): map enUS/enUK to their locale files by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/7987
* fix: halt doVibrato when intensity or rate validation fails by @Abhishek-Sonje in https://github.com/sugarlabs/musicblocks/pull/7922
* #7400 | fix(synth): route effects cleanup through ManagedTimer by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/7788
* feat: combined improvements (debugLog refactor, search debounce, safer DOM methods) by @NAME-ASHWANIYADAV in https://github.com/sugarlabs/musicblocks/pull/7781
* refactor(piemenus): extract piemenuBlockContext into its own module by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8016
* refactor: use inlineCollapsible capability for block checks by @severe77 in https://github.com/sugarlabs/musicblocks/pull/8009
* fix: reattach pitch args after extraction by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/8019
* refactor: migrate WIDENAMES to wideLabel capability by @severe77 in https://github.com/sugarlabs/musicblocks/pull/8010
* refactor(pitchdrummatrix): extract duplicated play-button icon construction by @Sumanthvu in https://github.com/sugarlabs/musicblocks/pull/7990
* refactor: remove dead _enqueue param from playNote by @ssz2605 in https://github.com/sugarlabs/musicblocks/pull/8026
* fix: add silence block when extracting last pitch by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/8021
* refactor(timbre): fix type comparisons and extract redundant parses by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/7817
* fix(sampler): dispose Tone.Analyser nodes on close and prevent file listener accumulation by @yush-1018 in https://github.com/sugarlabs/musicblocks/pull/7977
* Fix: missing i18n wrappers by @walterbender in https://github.com/sugarlabs/musicblocks/pull/8025
* fix: add space to user-facing string by @walterbender in https://github.com/sugarlabs/musicblocks/pull/8031
* feat: add new examples for polyrhythms and EDO tests by @walterbender in https://github.com/sugarlabs/musicblocks/pull/8032
* fix: halt doChorus, doTremolo, doDistortion when depth/distortion validation fails by @Abhishek-Sonje in https://github.com/sugarlabs/musicblocks/pull/7979
* chore: remove dead idle watcher code by @Abhishek-Sonje in https://github.com/sugarlabs/musicblocks/pull/8023
* fix(turtleactions): halt synth definitions in ToneActions on oscillator conflict by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8024
* fix(synth): stop custom timbre from disposing the default voice by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/7938
* fix: release getDisplayMedia tracks in recordScreenWithTools by @Abhishek-Sonje in https://github.com/sugarlabs/musicblocks/pull/7941
* test: add unit tests for test infrastructure helpers in test/utils by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/7944
* fix: touch listeners stacking on canvas when horizontal scrolling is toggled by @Abhishek-Sonje in https://github.com/sugarlabs/musicblocks/pull/7994
* refactor(platformstyle): remove dead header color ternary by @severe77 in https://github.com/sugarlabs/musicblocks/pull/7945
* fix(turtle-singer): detect empty weighted-partials clamp correctly by @NAME-ASHWANIYADAV in https://github.com/sugarlabs/musicblocks/pull/8000
* fix(pitch-actions): apply accidental fallback instead of early return by @NAME-ASHWANIYADAV in https://github.com/sugarlabs/musicblocks/pull/7982
* fix: add typeof guard for MusicBlocks in RhythmActions and PitchActions by @uday-2304 in https://github.com/sugarlabs/musicblocks/pull/8033
* fix: stop button audio in pitch staircase by @Yatharth6494 in https://github.com/sugarlabs/musicblocks/pull/7811
* fix: disconnect and dispose Tone.Analyser in stopTuner to prevent audio node leak by @shivv23 in https://github.com/sugarlabs/musicblocks/pull/7873
* fix: dispose Tone.Analyser nodes in oscilloscope close to prevent audio leak by @shivv23 in https://github.com/sugarlabs/musicblocks/pull/7861
* fix(utils-logic): support leading hash prefix and sanitize input in hex2rgb by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/7887
* refactor: dedupe theme color tables; read from platformThemes by @AbdulWasih05 in https://github.com/sugarlabs/musicblocks/pull/7190
* test(stryker): add mutation testing infrastructure by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8034
* feat(utils): add shorthand 3-digit hex color support to hexToRGB by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8044
* test(stryker): improve mutation testing scalability by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8042
* fix(bug): resolve piemenuNumber bounds and rotation bugs by @DivyanshuVortex in https://github.com/sugarlabs/musicblocks/pull/8041
* test(IntervalsActions): improve mutation coverage by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8045
* test: add unit tests and null safety guards for releaseconfig.js by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/7992
* fix: correct sign when computing fractional dot values in doRhythmicDot by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/7892
* fix: handle disconnected Meter Widget beat input by @Piyushrathoree in https://github.com/sugarlabs/musicblocks/pull/8007
* fix: correct Music Blocks guide URL by @Piyushrathoree in https://github.com/sugarlabs/musicblocks/pull/8046
* feat(utils): add clampNumber utility to utils-logic by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8050
* fix: update guide URLs by @walterbender in https://github.com/sugarlabs/musicblocks/pull/8052
* refactor: use clampNumber utility across audio, widget, and dialog components by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8053
* fix(synthutils): dispose distortion node after note cleanup by @NAME-ASHWANIYADAV in https://github.com/sugarlabs/musicblocks/pull/8051
* Fix crash when loading a text block valued __proto__ in Blocks.loadNewBlocks by @Abhishek-Sonje in https://github.com/sugarlabs/musicblocks/pull/8040
* refactor: simplify TimbreWidget loops by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/7885
* refactor(controller): add widgetWindows null safety guards to KeyboardController by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8017
* fix: prevent Arpeggio preview crash with empty notes by @Piyushrathoree in https://github.com/sugarlabs/musicblocks/pull/8005
* fix(utils): add null safety guards to canvasPixelRatio by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/7974
* perf: replace array for...in loops with for...of loops by @DivyanshuVortex in https://github.com/sugarlabs/musicblocks/pull/8043
* feat(utils): add shorthand hex and alpha support to hex2rgb by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8054
* fix(piemenus): close pie menu when clicking outside by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/8049
* fix: keep play-only widgets above toolbar by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/8003
* fix(security): guard plugin loading against prototype pollution via for...in by @Abhishek-Sonje in https://github.com/sugarlabs/musicblocks/pull/7952
* perf(blocks): skip unchanged parameter block redraws by @Piyushrathoree in https://github.com/sugarlabs/musicblocks/pull/8056
* test(turtleactions): improve RhythmActions mutation coverage by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8048
* refactor: extract HTTP utilities into dedicated module by @severe77 in https://github.com/sugarlabs/musicblocks/pull/7926
* refactor: use clampNumber utility in turtle-painter and meterwidget by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8060
* fix: cancel scheduled rhythm notes when stopping by @Piyushrathoree in https://github.com/sugarlabs/musicblocks/pull/8055
* fix(temperament): guard DOM element access in play loop and deduplicate edit click listener by @yush-1018 in https://github.com/sugarlabs/musicblocks/pull/8036
* fix(utils): guard updatePluginObj loops against missing plugin sections by @ssz2605 in https://github.com/sugarlabs/musicblocks/pull/8065
* fix: declare totalBeats in Tuplet4Block to prevent ReferenceError by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/7748
* fix(trash): prevent crash when restoring action block with no argument by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/7823
* fix: clear pending playback timeouts on Pitch Staircase close by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/7805
* fix: remove async lock polling in Duplicate and Arpeggio flows (Fix #6882) by @gcharpe1604 in https://github.com/sugarlabs/musicblocks/pull/6883
* fix: correct pitch block placeholder restoration when slots are empty by @zealot-zew in https://github.com/sugarlabs/musicblocks/pull/7310
* test(toolbar): add exhaustive test coverage for ToolbarController by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/7845
* fix: guard blk access in defineMode listener to prevent TypeError on … by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/7889
* chore(deps): bump body-parser from 2.2.2 to 2.3.0 by @dependabot[bot] in https://github.com/sugarlabs/musicblocks/pull/7875
* perf(startup): lazy-load optional widget modules by @Piyushrathoree in https://github.com/sugarlabs/musicblocks/pull/8088
* feat: add aria-label to toolbar buttons for screen reader support (#6608) by @abhnish in https://github.com/sugarlabs/musicblocks/pull/8096
* fix(search): apply autocomplete dropdown position fix at widget init instead of polling by @ManuelFCastillo in https://github.com/sugarlabs/musicblocks/pull/8099
* feat(widget): pitchslider reset frequency button by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8094
* refactor(activity): unify idle watcher ownership by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/8058
* test(turtleactions): improve PitchActions mutation coverage by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8071
* refactor(widgets): add null safety for meter block connections in meterwidget by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8093
* feat(utils): add isValidHex utility function to utils-logic by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8061
* docs: improve PR title guidance by @severe77 in https://github.com/sugarlabs/musicblocks/pull/8095
* fix(meterwidget): restore master volume on close and prevent TypeError during beat playback by @yush-1018 in https://github.com/sugarlabs/musicblocks/pull/8028
* perf: cache DOM queries to resolve UI lag in widgets by @DivyanshuVortex in https://github.com/sugarlabs/musicblocks/pull/8075
* ci: add DCO check for pull requests by @UtkarshAnandd in https://github.com/sugarlabs/musicblocks/pull/8092
* refactor: move block-scale-controller to activity folder by @DivyanshuVortex in https://github.com/sugarlabs/musicblocks/pull/8089
* fix(activity): clean up helpful wheel listeners by @Piyushrathoree in https://github.com/sugarlabs/musicblocks/pull/8064
* refactor: move block-drag-controller to activity folder by @DivyanshuVortex in https://github.com/sugarlabs/musicblocks/pull/8105
* fix: allow stand-alone drum blocks under Start to play by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/7827
* test(utils): add unit test suite for retryWithBackoff utility by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8086
* refactor(widgets): add bounds clamping & fix ReferenceError in pitchstaircase by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8084
* test: add memory tracking unit test to performanceTracker.test.js by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/7957
* refactor(widgets): add stepFrequency helper & clamping to pitchslider by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8083
* fix(phrasemaker): prevent Uncaught ReferenceError: activity is not defined during lyric playback by @yush-1018 in https://github.com/sugarlabs/musicblocks/pull/8098
* test(dom-helpers): add unit test coverage for DOM queries, hideDOMLabel, and closeWidgets by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/7915
* test(turtleactions): strengthen DrumActions mutation coverage by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8109
* test(turtleactions): improve ToneActions mutation coverage by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8087
* test: add unit tests for _createCache and updateCache in block and turtle by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/7937
* test: add coverage for CameraManager and announceToScreenReader utilities by @DivyanshuVortex in https://github.com/sugarlabs/musicblocks/pull/8076
* feat(test) : expand retryWithBackoff edge cases and coverage by @DivyanshuVortex in https://github.com/sugarlabs/musicblocks/pull/8029
* fix: event listener leak in helper.js by @Jetshree in https://github.com/sugarlabs/musicblocks/pull/7975
* chore: add local DCO validation by @severe77 in https://github.com/sugarlabs/musicblocks/pull/8119
* feat: add health endpoint and graceful shutdown by @sonalgaud12 in https://github.com/sugarlabs/musicblocks/pull/7962
* refactor(utils): add null and property guards to dom-helpers by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/7998
* test(turtleactions): add input validation guards and tests for RhythmActions by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8030
* fix: resolve window focus hijacking in widgetWindows by @xtroon in https://github.com/sugarlabs/musicblocks/pull/8111
* test(pitchdrummatrix): cover block, node, and save-lock methods by @singhharsh1708 in https://github.com/sugarlabs/musicblocks/pull/7654
* refactor(activity): remove redundant Touch.enable call by @nodeanurag in https://github.com/sugarlabs/musicblocks/pull/8126
* chore: add default and specialized pull request templates and support… by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/8120
* fix: use last() to read neighborNoteValue stack in playNote listener by @uday-2304 in https://github.com/sugarlabs/musicblocks/pull/8068
* fix(loader): prevent timeout on slow startup (#8070) by @Piyushrathoree in https://github.com/sugarlabs/musicblocks/pull/8073
* fix(widgets): initialize getElement and add null safety in musickeyboard by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/8101
* fix: crash when a block's type name collides with an inherited Object.prototype key by @Abhishek-Sonje in https://github.com/sugarlabs/musicblocks/pull/8107
* refactor: migrate keyboard-controller to activity directory by @DivyanshuVortex in https://github.com/sugarlabs/musicblocks/pull/8113
* refactor: migrate trash-controller to activity directory by @DivyanshuVortex in https://github.com/sugarlabs/musicblocks/pull/8115
* fix(blocks): add null guard for hideContents.click() in sendStackToTrash by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/7903
* ci: enable GitHub-generated release notes for contributor credit by @sonalgaud12 in https://github.com/sugarlabs/musicblocks/pull/8133
* fix: prevent event listener leaks on ProjectViewer re-init by @Jetshree in https://github.com/sugarlabs/musicblocks/pull/7931
* perf: remove abcjs from vendor bundle by @severe77 in https://github.com/sugarlabs/musicblocks/pull/8136
* feat(widgets): add Octave Shift Move Up and Move Down buttons to Arpeggio widget by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8108
* docs: add guide for shared test infrastructure by @mahesh-09-12 in https://github.com/sugarlabs/musicblocks/pull/7943
* test: add unit tests for widgetWindows shortcuts, focus, and visibility by @xtroon in https://github.com/sugarlabs/musicblocks/pull/8118
* test(timbre): cover timer fallback, _changeBlock branches, and duosynth params by @singhharsh1708 in https://github.com/sugarlabs/musicblocks/pull/7652
* test(turtleactions): strengthen MeterActions mutation coverage by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8138
* test(turtleactions): strengthen OrnamentActions mutation coverage by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8142
* test(turtleactions): strengthen DictActions mutation coverage by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8144
* feat(turtleactions): add volume bounds clamping and validation to VolumeActions by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8081
* test(piemenus): strengthen piemenuBlockContext mutation coverage by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8145
* fix(musickeyboard): handle pitch row addition for Hertz-only and empty layouts by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/7904
* chore(deps-dev): bump fast-uri from 3.1.2 to 3.1.5 by @dependabot[bot] in https://github.com/sugarlabs/musicblocks/pull/7967
* refactor: migrate help-controller to activity directory by @DivyanshuVortex in https://github.com/sugarlabs/musicblocks/pull/8114
* fix: request the right locale file for enUS, enUK and zhCN by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/8104
* fix(widgets): add tooltip title to widget window maximize and restorebutton by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8130
* fix(ui): pin the bottom-right canvas buttons to the viewport corner by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/8132
* fix: add keyboard access to toolbar and widgets by @Piyushrathoree in https://github.com/sugarlabs/musicblocks/pull/8066
* fix: crashes when a corrupted connection index points past the end of blockList by @Abhishek-Sonje in https://github.com/sugarlabs/musicblocks/pull/8135
* fix(pitchstaircase): clear pending timers and prevent detached DOM exceptions on widget close by @yush-1018 in https://github.com/sugarlabs/musicblocks/pull/8103
* fix: dispose mic/recorder in recording to prevent Tone.js leaks (Fixes #7917) by @shivv23 in https://github.com/sugarlabs/musicblocks/pull/7918
* fix: remove copied BPM validation from Tempo tests by @Noaman-Akhtar in https://github.com/sugarlabs/musicblocks/pull/7120
* test(turtleactions): strengthen IntervalsActions mutation coverage by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8158
* test(turtleactions): strengthen RhythmActions mutation coverage by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8157
* test(turtleactions): strengthen VolumeActions mutation coverage by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8156
* test(blocks): add comprehensive unit test coverage for GraphicsBlocks by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8148
* feat: add dialog semantics to all three modals for screen readers (#6608) by @abhnish in https://github.com/sugarlabs/musicblocks/pull/8159
* feat: announce previewed note to screen readers (#6608) by @abhnish in https://github.com/sugarlabs/musicblocks/pull/8079
* fix: guard against undefined lowestNote/highestNote in stats widget (#8155) by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/8160
* fix(activity): configure touch support on initialization by @faratabassum09-a11y in https://github.com/sugarlabs/musicblocks/pull/8131
* feat(utils): add safeNumber utility function to utils-logic by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8077
* refactor: migrate context-menu-controller to activity directory by @DivyanshuVortex in https://github.com/sugarlabs/musicblocks/pull/8117
* test(logo): cover pitch block dispatch through the real Logo interpreter by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8166
* fix: stop status updates after widget closes by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/8162
* feat: announce block connection to screen readers (#6608) by @abhnish in https://github.com/sugarlabs/musicblocks/pull/8078
* fix(phrasemaker): correct tuplet value controls by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/8182
* fix: prevent status widget crash when turtle is added by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/8180
* fix: prevent duplicate export extensions when casing differs by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/8185
* fix(rhythmruler): prevent TypeError when reading drum block connection by @yush-1018 in https://github.com/sugarlabs/musicblocks/pull/8164
* fix(legobricks): prevent duplicate event listener accumulation in eye dropper mode by @yush-1018 in https://github.com/sugarlabs/musicblocks/pull/8179
* test(logo): cover meter block dispatch through the real Logo interpreter by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8186
* test(logo): cover scalar interval dispatch lifecycle by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8172
* test(logo): cover volume articulation dispatch through the real Logo interpreter by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8167
* fix: resolve helpWidgetID contrast violation via design tokens (#6608) by @abhnish in https://github.com/sugarlabs/musicblocks/pull/8170
* fix(musickeyboard): clear Web MIDI input listeners on widget close to prevent memory and audio leaks by @yush-1018 in https://github.com/sugarlabs/musicblocks/pull/8188
* fix(turtle-singer): reset delayedNotes for zero-duration tied notes by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8177
* fix: correct CSS styling on PitchDrumMatrix play/stop icons by @hazelr125 in https://github.com/sugarlabs/musicblocks/pull/8063
* fix: prevent duplicate trashcan resize listeners by @Piyushrathoree in https://github.com/sugarlabs/musicblocks/pull/8174
* fix(pitchslider): dispose preview synths when closing widget by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/8191
* fix: prevent pitch analyser leak during AIWidget initialization by @Abhishek-Sonje in https://github.com/sugarlabs/musicblocks/pull/8151
* fix(pitch-actions): recompute inverted flag on Invert clamp close by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8193
* fix: break circular references on block stack deletion by @Jetshree in https://github.com/sugarlabs/musicblocks/pull/8171
* fix(planet): skip clear-workspace confirmation when loading projects from Planet by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/8154
* refactor(pitch-actions): remove redundant inverted flag, use invertList directly by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8195
* fix(a11y): give #mb-logo a button role so its aria-label is valid (#6608) by @abhnish in https://github.com/sugarlabs/musicblocks/pull/8196
* feat(a11y): give widget windows dialog semantics and an accessible name (#6608) by @abhnish in https://github.com/sugarlabs/musicblocks/pull/8197
* fix(a11y): stop widget titlebar tab order diverging from visual order on mobile (#6608) by @abhnish in https://github.com/sugarlabs/musicblocks/pull/8198
* feat(utils): add toArray utility helper function to utils-logic by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8067
* fix: resolve Lego Bricks widget failing to close on trash by @KeerthiKumarR in https://github.com/sugarlabs/musicblocks/pull/8149
* feat(a11y): add aria-describedby to the New Project confirmation buttons (#6608) by @abhnish in https://github.com/sugarlabs/musicblocks/pull/8211
* fix(drum-actions): scope Set Drum's pitchDrumTable cleanup to its own clamp by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8200
* fix(abc): preserve octave in notation export by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/8194
* fix(block): detach container from parent on disposal by @severe77 in https://github.com/sugarlabs/musicblocks/pull/8207
* fix: resolve Chrome plugin CSP errors by stripping Function('return this')() by @KeerthiKumarR in https://github.com/sugarlabs/musicblocks/pull/8140
* fix(logo): keep the drawing on screen when a run is stopped by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/8209
* feat(widgets): add Refresh button to Statistics widget toolbar by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8141
* fix: correct wait-for turtle timing by @Piyushrathoree in https://github.com/sugarlabs/musicblocks/pull/8210
* fix: highlight stop icon on start block click (all click paths) by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/8219
* feat(utils): add formatSeconds duration formatting utility function by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8080
* fix:  record button layout by @Piyushrathoree in https://github.com/sugarlabs/musicblocks/pull/8220
* refactor: move closeBlkWidgets to widgetWindows.js by @KeerthiKumarR in https://github.com/sugarlabs/musicblocks/pull/8213
* refactor(mode-widget): overhaul scalar builder UI and multi-EDO state sync by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/8059
* perf(startup): drop dead boot scripts and stale abc preload by @severe77 in https://github.com/sugarlabs/musicblocks/pull/8150
* fix(a11y): expose announceToScreenReader on window explicitly (#6608) by @abhnish in https://github.com/sugarlabs/musicblocks/pull/8226
* fix(logo): ensure previous mic stream is closed before opening a new one by @Abhishek-Sonje in https://github.com/sugarlabs/musicblocks/pull/8236
* fix(lilypond): preserve staccato in tuplet export by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/8222
* fix(widgets): reset the button list when a widget window is cleared by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/8234
* fix(widgets): set collection flags only after Phrase Maker and Lego Bricks finish lazy loading by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/8169
* fix: add ManagedTimer to MusicKeyboard for proper widget cleanup by @Noaman-Akhtar in https://github.com/sugarlabs/musicblocks/pull/6936
* test(logo): cover tone timbre dispatch through the real Logo interpreter by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8202
* fix(activity): prevent crash when scaling blocks via keyboard or scroll without open context menu by @Sumanthvu in https://github.com/sugarlabs/musicblocks/pull/8237
* fix(pitch): apply accidental from scale degree block to played pitch by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/8239
* refactor: replace innerHTML with programmatic DOM element creation in… by @JituRewar in https://github.com/sugarlabs/musicblocks/pull/8243
* fix: replace SVG record button with Material Icons to resolve textContent regression by @Abhishek-Sonje in https://github.com/sugarlabs/musicblocks/pull/7884
* fix(a11y): enable wheelnav's built-in keyboard navigation on all pie menus (#6608) by @abhnish in https://github.com/sugarlabs/musicblocks/pull/8227
* docs: propose an accessible mirror-DOM approach for the programming canvas (#6608) by @abhnish in https://github.com/sugarlabs/musicblocks/pull/8212
* test(logo): add ornament and dict dispatch integration tests by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8245
* test(musickeyboard): fix docById mock missing remove(), unblocking CI by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8250
* perf(lilypond): use Set for occupiedShortNames lookup in lilypond.js by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/8165
* test(svgAssetSelector): expand unit test coverage for modal interactions and callbacks by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8256
* fix(block-scale): disable smaller-blocks icon only at the minimum scale by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/8253
* fix(help): enable wheel scrolling in keyboard shortcuts by @severe77 in https://github.com/sugarlabs/musicblocks/pull/8251
* [Bug fix] Single click unmaximize instantly bug by @castorNova2 in https://github.com/sugarlabs/musicblocks/pull/7032
* fix(turtleactions): fix painter property mismatches in DictActions by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/8261
* test(cypress): add E2E test loading a real project (examples/pi.tb) by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8260
* test(musickeyboard): add test suite for note duration rounding and key handlers by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8257
* chore(deps-dev): bump electron from 40.8.5 to 41.10.3 by @dependabot[bot] in https://github.com/sugarlabs/musicblocks/pull/7984
* feat(music): non-EDO temperament hardening, scalar step mode-following, and unified key pie menu by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/8240
* test(cypress): cover Phrase Maker and Rhythm Maker workflows by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8267
* test(cypress): add E2E test for project persistence across reload by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8263
* test(activity): cover Activity-ProjectManager wiring through real construction by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8246
* refactor(widgets): consume formatSeconds for total duration formatting by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8224
* test(cypress): cover JavaScript editor and block search workflows by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8269
* test(cypress): cover palette-to-canvas block drag-and-drop workflow by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8270
* perf(rubrics): optimize palette index lookup using Map in analyzeProject by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/8262
* fix(blocks): handle external connections when copying nested blocks by @Abhishek-Sonje in https://github.com/sugarlabs/musicblocks/pull/8258
* fix: avoid closure scope leaks in MeterActions queue listeners by @Jetshree in https://github.com/sugarlabs/musicblocks/pull/8244
* fix(darkmode): dark mode scrollbar styling and search autocomplete active item contrast by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8278
* test(cypress): cover MIDI and LilyPond export workflows by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8272
* test(synth): verify Tone.js Transport wrapper and playback clock state by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8274
* fix(arpeggio): restore master volume on widget window close by @yush-1018 in https://github.com/sugarlabs/musicblocks/pull/8280
* fix(boxes): correct solfege wraparound using modular arithmetic by @uday-2304 in https://github.com/sugarlabs/musicblocks/pull/8282
* fix(search-ui): prevent search autocomplete dropdown dismissal on scrollbar click by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8284
* fix(darkmode): dark mode header and table text styling for floating widgets by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8266
* chore(CODEOWNERS): Add Vanshika to test infra by @walterbender in https://github.com/sugarlabs/musicblocks/pull/8285
* fix: propagate Planet initialization failures by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/8218
* docs: add CI pipeline documentation (Related to #6153) by @Piyushrathoree in https://github.com/sugarlabs/musicblocks/pull/8175
* fix(sampler): configure AI sample endpoint by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/8128
* fix: use Blob URLs for HTML exports by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/8127
* fix(phrasemaker): correctly map marked columns for duplicate pitches in sort by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/8100
* feat(ast): add deterministic module test-plan extractor by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8275
* fix(piemenus): add guards to interval selector and add unit test coverage by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/7969
* test: expand unit test coverage for utils.js (Related to #7038) by @xtroon in https://github.com/sugarlabs/musicblocks/pull/8143
* fix(project-storage): stop swallowing save failures, show quota warning by @NAME-ASHWANIYADAV in https://github.com/sugarlabs/musicblocks/pull/7948
* docs: record Vanshika's area approver role by @vyagh in https://github.com/sugarlabs/musicblocks/pull/8287
* fix(meterwidget): guard against a disposed meter block in blockList by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8283
* fix(timbre): prevent TypeError when updating timbre params after block disposal by @yush-1018 in https://github.com/sugarlabs/musicblocks/pull/8294
* fix(oscilloscope): guard against double-disposal of Tone.Analyser nodes in close() by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/7882
* fix(abc): resolve incorrect octave exports for C5-B5 and C10 by @guptadi0406-alt in https://github.com/sugarlabs/musicblocks/pull/8216
* fix: broken tie in Rainbow Connection by @walterbender in https://github.com/sugarlabs/musicblocks/pull/7790
* test(cypress): add floating widget window E2E lifecycle test suite by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8306
* ci: replace hard-coded coverage thresholds with base-branch delta check by @UtkarshAnandd in https://github.com/sugarlabs/musicblocks/pull/8153
* chore: correct Vanshika's ownership areas by @vyagh in https://github.com/sugarlabs/musicblocks/pull/8311
* ci: add a pull request dashboard by @vyagh in https://github.com/sugarlabs/musicblocks/pull/8296
* fix: avoid Node global in browser pitch previews by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/8277
* test(cypress): cover custom mode persistence across reload by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8271
* fix: cancel pitch drum timers on widget close by @severe77 in https://github.com/sugarlabs/musicblocks/pull/8297
* test(cypress): verify real note dispatch on a loaded project playback by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8273
* docs: fix README step numbering (Related to #8299) by @s1dhu98 in https://github.com/sugarlabs/musicblocks/pull/8300
* test(cypress): add dark mode E2E integration test suite by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8290
* fix(abc): load abcjs through RequireJS so window.ABCJS is defined by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/8304
* fix: add missing trashcan bottom boundary check by @patilpratik1905 in https://github.com/sugarlabs/musicblocks/pull/8315
* feat(sampler): add fallback resolution and query override for AI endp… by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/8314
* fix: improve JA translation files by @pikurasa in https://github.com/sugarlabs/musicblocks/pull/8015
* i18n: update ja locales by @walterbender in https://github.com/sugarlabs/musicblocks/pull/8320
* feat: register keydown listener in _initGlobalListeners for keyboard … by @guptadi0406-alt in https://github.com/sugarlabs/musicblocks/pull/8319
* fix: resolve TypeError in Rhythm Ruler subdivision limit by @DivyanshuVortex in https://github.com/sugarlabs/musicblocks/pull/8317
* test: close remaining branch coverage gaps in turtle-painter.js by @UtkarshAnandd in https://github.com/sugarlabs/musicblocks/pull/8353
* i18n: machine translation of new strings by @walterbender in https://github.com/sugarlabs/musicblocks/pull/8321
* fix(project-manager): hoist finishLoading to fix import error paths by @NAME-ASHWANIYADAV in https://github.com/sugarlabs/musicblocks/pull/8330
* fix: guard lastNotePlayed null in MyPitchBlock.setter by @guptadi0406-alt in https://github.com/sugarlabs/musicblocks/pull/8333
* fix: handle save stack context menu index collision by @kartikktripathi in https://github.com/sugarlabs/musicblocks/pull/8335
* fix: wire ast2blocklist_config_ready promise to script onload (Relate… by @guptadi0406-alt in https://github.com/sugarlabs/musicblocks/pull/8346
* test(cypress): cover Music Keyboard widget launch and UI lifecycle by @Sumanthvu in https://github.com/sugarlabs/musicblocks/pull/8308
* refactor(darkmode): consume design tokens for trash view styling by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8288
* refactor(arpeggio): replace platformColor calls with CSS design tokens by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/8360
* fix: remove leaked stylesheet links on JSEditor close by @guptadi0406-alt in https://github.com/sugarlabs/musicblocks/pull/8327
* fix(a11y): restore Tab focus cycling broken by a display/visibility mismatch by @netram75 in https://github.com/sugarlabs/musicblocks/pull/8355
* chore: add coderabbit configuration file with custom checks by @Jetshree in https://github.com/sugarlabs/musicblocks/pull/8206
* fix(blocks): release isBlockMoving when a drag ends any other way by @netram75 in https://github.com/sugarlabs/musicblocks/pull/8363
* fix(pitch): initialize duration before first note by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/8328
* fix: preserve track-specific MIDI percussion notes by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/8351
* fix(jseditor): remove stylesheet links on close to stop them leaking into document.head by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8329
* fix(block): prevent cache updates when bitmapCache is missing by @Abhishek-Sonje in https://github.com/sugarlabs/musicblocks/pull/8324
* test(phrasemaker): add extensive unit test coverage for matrix and lifecycle by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8365
* docs: add bug reproduction section and UI/UX category guidance by @severe77 in https://github.com/sugarlabs/musicblocks/pull/8368
* fix(modewidget): keep _activeEDO at the old value while translating notes to a new EDO by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8352
* test(ast): validate module plans against utility modules by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8292
* test(cypress): add cypress coverage for temperament widget by @Sumanthvu in https://github.com/sugarlabs/musicblocks/pull/8371
* test(cypress): add palette category navigation E2E test suite by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8309
* test(cypress): add E2E coverage for pitch staircase widget by @Sumanthvu in https://github.com/sugarlabs/musicblocks/pull/8378
* fix: refresh stale highlight cache when block re-enters viewport by @Abhishek-Sonje in https://github.com/sugarlabs/musicblocks/pull/8255
* fix(logo): keep persistent turtle listeners across stop/completion by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8369
* fix(turtles): detach a removed turtle's stage children by @netram75 in https://github.com/sugarlabs/musicblocks/pull/8390
* fix(musicutils): return exactly edo names from generateNoteNames by @netram75 in https://github.com/sugarlabs/musicblocks/pull/8341
* refactor(status): replace platformColor.selectorBackground with CSS t… by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/8394
* fix: clean up failed project imports by @patilpratik1905 in https://github.com/sugarlabs/musicblocks/pull/8356
* refactor(tuner): replace platformColor calls with CSS design tokens by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/8395
* fix(toolbar): stop tooltip re-init from crashing Velocity by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/8205
* fix(actions): prevent non-finite parameter propagation in ToneActions doVibrato by @uday-2304 in https://github.com/sugarlabs/musicblocks/pull/8382
* perf(status): throttle status widget rendering to animation frames by @NAME-ASHWANIYADAV in https://github.com/sugarlabs/musicblocks/pull/8307
* fix(piemenus): close pie menus with the Escape key by @NAME-ASHWANIYADAV in https://github.com/sugarlabs/musicblocks/pull/8396
* fix(legobricks): guard the tainted canvas pixel read, with widget test coverage by @netram75 in https://github.com/sugarlabs/musicblocks/pull/8388
* fix(toolbar): stop the click handler resetting tooltip options by @netram75 in https://github.com/sugarlabs/musicblocks/pull/8401
* test(cypress): add E2E coverage for Meter widget by @Sumanthvu in https://github.com/sugarlabs/musicblocks/pull/8398
* test(rhythmruler): add extensive unit test coverage for circular view and lifecycle by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8372
* fix: allow isInt to accept string representations of integers by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/8410
* fix(blocks): stop viewport culling from killing the render loop by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/8411
* fix(themes): restore widget body text contrast in dark and high contrast by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/8412
* test(musickeyboard): add sequencer matrix grid, note tracking, and chord grouping coverage by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8405
* test(widgets): add unit test coverage for RhythmRuler calculations and lifecycle methods by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8358
* fix(abc): write accidentals before pitch names by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/8417
* test(protoblocks): cover block shape definitions and their generators by @netram75 in https://github.com/sugarlabs/musicblocks/pull/8404
* fix(widgets): implement defensive initialization in MeterWidget by @uday-2304 in https://github.com/sugarlabs/musicblocks/pull/8386
* fix: palette overflow when auxiliary menu is open by @severe77 in https://github.com/sugarlabs/musicblocks/pull/8415
* fix(blocks): use iterative DFS for graph cycle detection in loadNewBlocks by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/7789
* fix(piemenus): release the instrument pie menu when it closes by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/8373
* fix: resolve reciprocal return, sign, and reduction in rationalToFraction by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/8397
* fix: export Rhythm Ruler block's collapsed state under its real block name by @rupeshkumar92a-arch in https://github.com/sugarlabs/musicblocks/pull/8429
* test(ast): add test generation infrastructure by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8379
* fix: resolve case mismatch in pitchToNumber includes check by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/8409
* test: increase test coverage for pitchdrummatrix by @Jetshree in https://github.com/sugarlabs/musicblocks/pull/8430
* test(synth): cover recorder setup, download flow, and analyser lifecycle by @netram75 in https://github.com/sugarlabs/musicblocks/pull/8343
* test: ast generated test validation by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8381
* fix(musicutils): correct diminished 7 interval ratio from 9/5 to 128/75 by @rajanpanth in https://github.com/sugarlabs/musicblocks/pull/8436
* fix(musicutils): resolve C and F double flats a semitone below the single flat by @rajanpanth in https://github.com/sugarlabs/musicblocks/pull/8437
* fix(notation): route notationMarkup through the queue and run the meter reorder by @rajanpanth in https://github.com/sugarlabs/musicblocks/pull/8445
* fix(phrasemaker): remove every block map entry for a cleared cell by @netram75 in https://github.com/sugarlabs/musicblocks/pull/8443
* fix: bind _scale method context for Mode widget maximize by @gourijain029-del in https://github.com/sugarlabs/musicblocks/pull/8431
* feat(block-drag): defer spatial grid updates during block dragging by @Abhishek-Sonje in https://github.com/sugarlabs/musicblocks/pull/8449
* fix(phrasemaker): clear playback timers to prevent overlapping audio (#6976) by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/8438
* docs: correct doubled words in documentation by @marekl11 in https://github.com/sugarlabs/musicblocks/pull/8467
* fix(blocks): serialize loadNewBlocks() calls to prevent state corruption by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8393
* fix: cross platform path resolution and symlink handling in test generator by @Jetshree in https://github.com/sugarlabs/musicblocks/pull/8466
* fix(blocks): key the spatial grid on the block number, not the raw index by @netram75 in https://github.com/sugarlabs/musicblocks/pull/8476
* fix(blocks): index renameDos numerically so its block comparisons match by @netram75 in https://github.com/sugarlabs/musicblocks/pull/8478
* fix(jseditor): resolve config loading on file protocol and execution by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/8439
* fix(musickeyboard): give padded keys a voice on a single-note keyboard by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/8487
* fix: guard against null blocks in BlockScaleController (Fixes #6436) by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/8488
* fix: generateNoteNames returns wrong length for edo < 7 by @khanshekhufarhan in https://github.com/sugarlabs/musicblocks/pull/8377
* test(e2e): add cypress coverage for trash panel and block restoration by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8334
* test(cypress): stabilize meter and pitch staircase widget E2E teardown and navigation by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8468
* fix(turtle-painter): stop the canvas colour being converted twice by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/8493
* test: add test case for chord block connection hierarchy in _savePhrase by @kartikktripathi in https://github.com/sugarlabs/musicblocks/pull/8519
* fix(midi): compare numeric indices when linking imported blocks by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/8506
* fix(musicutils): normalise the mode name when choosing sharps or flats by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/8507
* test(ast): add generated coverage for utility modules by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8457
* fix(a11y): correct dark-mode popup message contrast to meet WCAG AA (#6608) by @abhnish in https://github.com/sugarlabs/musicblocks/pull/8544
* fix(themes): fix unreadable text in status matrix and pitch staircase cells by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/8454
* fix: replace unreachable try/catch with isNaN check in toInteger() by @gourijain029-del in https://github.com/sugarlabs/musicblocks/pull/8514
* fix(keyboard): scroll the open palette with the arrow keys instead of throwing by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/8521
* fix(highcontrast): consume design tokens for trash view styling by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8465
* perf(turtle-singer): remove discarded per-note ratio computation by @NAME-ASHWANIYADAV in https://github.com/sugarlabs/musicblocks/pull/8504
* fix(toolbar): stop the mode switch shifting the save menu handlers by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/8522
* fix(sampler): use tuner cents offset by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/8473
* fix(widgets): scope pitchstaircase maximization to widget body by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/8485
* fix(statistics): release the busy state so the widget cannot deadlock by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/8495
* fix: temperament retuning when starting pitch changes by @Abhishek-Sonje in https://github.com/sugarlabs/musicblocks/pull/8525
* refactor: use the shared announceToScreenReader for aria-live announcements by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/8527
* fix: parse the debug and performance query parameters instead of substring matching by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/8528
* test: increase test coverage for synthutils.js by @Jetshree in https://github.com/sugarlabs/musicblocks/pull/8529
* fix(heap): restore the turtle heap as an array, not an object by @netram75 in https://github.com/sugarlabs/musicblocks/pull/8539
* fix(toolbar): don't waste the first step-by-step click on a fresh run by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/8408
* fix(utils): take the mixed-number whole part from the magnitude by @netram75 in https://github.com/sugarlabs/musicblocks/pull/8542
* test(cypress): add E2E initialization and rendering coverage for Oscilloscope widget by @uday-2304 in https://github.com/sugarlabs/musicblocks/pull/8453
* fix(rhythmruler): reset circular view state when the widget relaunches by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/8550
* chore: remove debug console statements from BooleanBlocks.js by @rupeshkumar92a-arch in https://github.com/sugarlabs/musicblocks/pull/8420
* fix(js-editor): add meter getter conversions by @severe77 in https://github.com/sugarlabs/musicblocks/pull/8551
* fix(mxml): use the closed-form dot multiplier for note duration by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8533
* chore: remove debug console statements from turtle.js by @ShivamGupta2003 in https://github.com/sugarlabs/musicblocks/pull/8526
* refactor(styles): consolidate design tokens into tokens.css as single… by @dhruv-prajapati-23 in https://github.com/sugarlabs/musicblocks/pull/8489
* fix(volume): clamp relative volume to 0 so a decrease cannot raise it by @netram75 in https://github.com/sugarlabs/musicblocks/pull/8549
* feat(pitchslider): add Shift + Arrow key shortcuts for live octave navigation by @yush-1018 in https://github.com/sugarlabs/musicblocks/pull/8518
* feat(widgetWindows): wire global keydown listener for widget keyboard accessibility by @yush-1018 in https://github.com/sugarlabs/musicblocks/pull/8313
* fix: scope the value-bar hotkey guard instead of blocking all shortcuts (#6608) by @abhnish in https://github.com/sugarlabs/musicblocks/pull/8546
* test: add focused coverage for rubrics and focus-cycle-manager by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8565
* docs: repair broken links and image paths in the guides by @marekl11 in https://github.com/sugarlabs/musicblocks/pull/8554
* fix(activity): show the Stop button when a Start block is clicked by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/8494
* fix(blocks): preserve loaded JSON data in named dictionaries by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8557
* fix(mathutils): doMinus and doMultiply throw NanError for non-numeric inputs by @uday-2304 in https://github.com/sugarlabs/musicblocks/pull/8553
* chore: remove debug console statements from phrasemaker.js by @ShivamGupta2003 in https://github.com/sugarlabs/musicblocks/pull/8569
* docs(guide-es): add alt text to Spanish guide buttons (Fixes #8568) by @yashspidey in https://github.com/sugarlabs/musicblocks/pull/8570
* fix(tempo): rename _firstClickTimes to _firstClickTime in init() by @uday-2304 in https://github.com/sugarlabs/musicblocks/pull/8575
* fix(mxml): compute real duration and time-modification for tuplet notes by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8560
* refactor(styles): tokenize desktop windows and fix body cascade by @dhruv-prajapati-23 in https://github.com/sugarlabs/musicblocks/pull/8579
* fix(musicutils): align numberToPitchSharp octave with A0 baseline by @Chaitu7032 in https://github.com/sugarlabs/musicblocks/pull/8524
* fix(musicutils): give equal19 all nineteen of its ratios by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/8588
* fix(deps): update svgo override to resolve security audit by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8597
* chore: add pr description requirement custom check in coderabbit config by @Jetshree in https://github.com/sugarlabs/musicblocks/pull/8370
* fix: stabilize mode widget piemenu and remove musicutils dead code by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/8590
* chore: optimize CodeRabbit configuration and remove redundant defaults by @Jetshree in https://github.com/sugarlabs/musicblocks/pull/8622
* fix: pop increscendo array in docrescendo listener by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/8602
* fix(rubrics): stop scoring two deprecated blocks in TACAT by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/8594
* fix: reset tempo widget state when closed (Related to #8581) by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/8583
* fix(mathutils): raise NanError for NaN in every operation that promises it by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/8589
* test(protoblocks): cover the boolean shapes and BaseBlock.formBlock by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/8591
* fix(canvas): stop stray tooltips when the bottom buttons are rebuilt by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/8547
* fix(volume): pass volume, turtle and block to setMasterVolume by @netram75 in https://github.com/sugarlabs/musicblocks/pull/8582
* fix(turtledefs): handle restricted localStorage when retrieving language preference by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/8566
* docs: update mode widget documentation for scalar builder UI by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/8625
* fix(lilypond): place staccato after the duration in tuplet export by @iamtanishqjain in https://github.com/sugarlabs/musicblocks/pull/8630
* chore: remove dead rhythmruler case label in block.js collapse switch (Related to #8456) by @xtroon in https://github.com/sugarlabs/musicblocks/pull/8460
* fix(abc): preserve notes in tuplets by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/8608
* fix: parse bpm input as float in tempo widget by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/8605
* fix(blocks): remove disposed block from spatial grid to prevent stale-index crash by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8612
* fix: refresh stale cache in searchIndexForMusicBlock on block ID change by @Sahilbasu5101 in https://github.com/sugarlabs/musicblocks/pull/8556
* fix: stop unbounded Stairs growth on re-init, fix Alt+S while running by @abhnish in https://github.com/sugarlabs/musicblocks/pull/8268
* fix(musicutils): add missing named interval ratios to equal17 by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/8626
* fix(musicutils): honor a number passed to calcOctave as a string by @rajanpanth in https://github.com/sugarlabs/musicblocks/pull/8425
* chore: remove debug console statements from NumberBlocks.js by @ShivamGupta2003 in https://github.com/sugarlabs/musicblocks/pull/8572
* fix(test): use real equal19 key instead of broken global mock in syntax by @021nirav-blip in https://github.com/sugarlabs/musicblocks/pull/8637
* fix: guard against null cblk1 in OutputToolsBlocks.arg() (#6608) by @abhnish in https://github.com/sugarlabs/musicblocks/pull/8545
* fix(synthutils): restore t.isEDO check for custom EDO temperaments (Related to #8590) by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/8645
* chore: remove debug console statements from ProgramBlocks.js by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/8523
* chore: remove debug console statements from ActionBlocks.js by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/8670
* fix(js-editor): add heading key and note volume conversions by @severe77 in https://github.com/sugarlabs/musicblocks/pull/8598
* fix(blocks): reject reserved dictionary names by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/8574
* test(cypress): add E2E coverage for block trash and restore flow by @severe77 in https://github.com/sugarlabs/musicblocks/pull/8482
* test(logo): cover semi-tone transpose clamp dispatch through the real interpreter by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8567
* fix(abc): write each note once in ABC export by @iamtanishqjain in https://github.com/sugarlabs/musicblocks/pull/8643
* test(turtle): cover accessors, TurtleModel, and TurtleView by @netram75 in https://github.com/sugarlabs/musicblocks/pull/8450
* test(jseditor): cover the syntax error highlighting path by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/8617
* fix(turtle): let media follow the turtle instead of a property that is never set by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/8620
* perf(loader): drop a 5-second startup wait for a global nothing sets by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/8633
* fix: correct musicxml divisions for quarter-note resolution by @Abhishek-Sonje in https://github.com/sugarlabs/musicblocks/pull/8631
* fix(widgets): resolve Lego Bricks Clear crash and cancel polyphonic playback (Fixes #8609) by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/8611
* feat(tempo): add keyboard shortcuts and ±1 BPM fine-tuning (#8601) by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/8606
* fix(logo): replace embeddedGraphicsFinished boolean with a per-turtle pending count by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8640
* chore: patch npm audit vulnerabilities by @UtkarshAnandd in https://github.com/sugarlabs/musicblocks/pull/8658
* fix: initialize translation helper before splash text by @UtkarshAnandd in https://github.com/sugarlabs/musicblocks/pull/8659
* fix(abc): import rest notes without crashing by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/8661
* fix(blocks): guard the empty denominator slot in noteValueValue by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/8666
* fix: allow string values in heap entry block by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/8603
* refactor(widgets): migrate static visual styles to token-backed classes by @dhruv-prajapati-23 in https://github.com/sugarlabs/musicblocks/pull/8616
* fix(blocks): stop set key crashing when its key slot is empty by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/8677
* fix(splash): display Turtle Blocks splash screen and loading text in turtle mode by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/8686
* fix(CacheManager): use >= in  _isExpired to match clearExpired boundary by @Sahilbasu5101 in https://github.com/sugarlabs/musicblocks/pull/8584
* fix(tempo): remove unreachable dead clearInterval block in init() by @uday-2304 in https://github.com/sugarlabs/musicblocks/pull/8621
* fix(blocks): reject project blocks with truncated connections (#8679) by @akkki007 in https://github.com/sugarlabs/musicblocks/pull/8684
* fix(widgets): ignore stale blockMap entries during arpeggio octave shift by @Sahilbasu5101 in https://github.com/sugarlabs/musicblocks/pull/8667
* fix(logo): thread receivedArg through Switch block's arg selector by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8693
* fix: make trash drops respond immediately by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/8689
* fix(abc): export tuplets instead of dropping them by @iamtanishqjain in https://github.com/sugarlabs/musicblocks/pull/8694
* feat: enable Kokoro URL flag and show download progress by @7se7en72025 in https://github.com/sugarlabs/musicblocks/pull/8651
* test: increase unit test coverage for timbre widget by @Jetshree in https://github.com/sugarlabs/musicblocks/pull/8656
* test(cypress): cover Tempo widget lifecycle and real-time BPM edit dispatch by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8653
* feat(generate-tests): add --module selection and a richer dry-run preview by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8681
* Remove commented debug statements from rhythmruler by @WKr1shna in https://github.com/sugarlabs/musicblocks/pull/8683
* fix(a11y): resolve axe violations on Planet explore/project-viewer pages (#6608) by @abhnish in https://github.com/sugarlabs/musicblocks/pull/8671
* fix(widgets): add null-safety guards to status matrix render methods by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8595
* fix: use textContent.trim() instead of innerHTML for title comparison in closeBlkWidgets by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/8669
* fix(toolbar): keep auxiliary toolbar icons on the toolbar when they wrap by @gouravj25551-afk in https://github.com/sugarlabs/musicblocks/pull/8364
* refactor(styles): convert platformstyle into canvas semantic-theme ad… by @dhruv-prajapati-23 in https://github.com/sugarlabs/musicblocks/pull/8704
* fix(piemenus): let a note name block on its own change its note by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/8705
* fix(lilypond): correct octave marks for octaves 8 to 10 by @iamtanishqjain in https://github.com/sugarlabs/musicblocks/pull/8707
* fix(blocks): use consistent internal name in TurtleElapsedNotesBlock by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/8702
* fix: resolve asset URLs relative to where the app is served (#8685) by @akkki007 in https://github.com/sugarlabs/musicblocks/pull/8708
* fix(block): look up the top block before shift+click runs the stack by @rakshityadav1868 in https://github.com/sugarlabs/musicblocks/pull/8714
* test(activity): make activity.js visible to the coverage report by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/8563
* fix(help): show the dark Tab Navigation icon in dark themes by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/8587
* fix(dict): return 0 and show error for unknown key in _GetDict by @uday-2304 in https://github.com/sugarlabs/musicblocks/pull/8717
* perf(loader): load the pie-menu libraries after startup, not before paint by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/8636
* fix(pitchslider): snap to exact semitone steps to prevent octave drift by @uday-2304 in https://github.com/sugarlabs/musicblocks/pull/8719
* feat(generate-tests): add a candidate review report to --emit by @vanshika2720 in https://github.com/sugarlabs/musicblocks/pull/8716
* feat(blocks): add visual snap indicator when dragging blocks near docks by @karankumar1106 in https://github.com/sugarlabs/musicblocks/pull/8676
* fix(musicutils): align temperament interval tables with playback by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/8647

## New Contributors
* @abhnish made their first contribution in https://github.com/sugarlabs/musicblocks/pull/5567
* @lakshay776 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/5712
* @Laxmi01345 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/4873
* @021nirav-blip made their first contribution in https://github.com/sugarlabs/musicblocks/pull/5569
* @Pankajyadav919 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/5728
* @stutijain2006 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/5784
* @SaaiAravindhRaja made their first contribution in https://github.com/sugarlabs/musicblocks/pull/5173
* @rashi-cse made their first contribution in https://github.com/sugarlabs/musicblocks/pull/5850
* @anshukaushik4700 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/5862
* @Siddharth-732 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/5628
* @Thesmoothengineer made their first contribution in https://github.com/sugarlabs/musicblocks/pull/5895
* @AdityaM-IITH made their first contribution in https://github.com/sugarlabs/musicblocks/pull/5907
* @thevanshit made their first contribution in https://github.com/sugarlabs/musicblocks/pull/5866
* @sonalgaud12 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6159
* @piyushdotcomm made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6166
* @yogibytes made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6142
* @Anexus5919 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6438
* @karthik-dev56 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6480
* @codeGurhans made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6478
* @kambammaanasa08-afk made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6337
* @Sidharthwin made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6366
* @Rudra2637 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6069
* @gcharpe1604 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6367
* @srijansingh9170-source made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6231
* @gourijain029-del made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6013
* @builtby-SHIV made their first contribution in https://github.com/sugarlabs/musicblocks/pull/5244
* @Gamerking177 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6376
* @nishtha-agarwal-211 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/5497
* @Sekar-C-Mca made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6163
* @PrathmeshDesai made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6388
* @Yashasyadav made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6421
* @Blackmonk892 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/5182
* @Shekar-77 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6090
* @swapnachoudhary43 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6427
* @aadyaas05 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6415
* @divyamagrawal06 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6319
* @Shruti0460 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/5471
* @sapnilbiswas made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6521
* @SakethSumanBathini made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6266
* @hassan09070 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6120
* @Saidkhusayn made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6454
* @Tomeshwari-02 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6549
* @mishtiagrawal02-cloud made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6055
* @dineshkolhe1 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/5729
* @saishmungase made their first contribution in https://github.com/sugarlabs/musicblocks/pull/5195
* @bhangalesoham2606 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/5639
* @e-esakman made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6577
* @castorNova2 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6623
* @shaikhibrahim2000 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6591
* @CodeWith-sakib made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6676
* @Ayush78516 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/5469
* @CodeBySayak made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6692
* @Noaman-Akhtar made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6681
* @Mohd-Ali-Creator made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6435
* @CodeLine9 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6708
* @Piyushrathoree made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6805
* @Vaishnavi10706 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6795
* @Suyash-ka-github made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6834
* @Shushmitaaaa made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6852
* @YASHSHARMAOFFICIALLY made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6892
* @sakshar2303 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6848
* @tarun-227 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6867
* @Ajay9704 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6960
* @Utkarsh-0304 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7069
* @Ayush4958 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7110
* @Sourav001254 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7080
* @lohith2406 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7124
* @yashisrani made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7147
* @rakshaak29 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7112
* @sahu-virendra-1908 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7219
* @aditya-8787 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7197
* @SuryaPratapIIIT made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7164
* @parshipcy made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7349
* @nickhil-verma made their first contribution in https://github.com/sugarlabs/musicblocks/pull/6835
* @Harshit-Mishra2212 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7299
* @lavjeetrai made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7241
* @andoriyaprashant made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7239
* @Mikey3600 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7278
* @srajang1805 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7317
* @netram75 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7417
* @santhosh-7777 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7450
* @KeerthiKumarR made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7483
* @Manvitha-Kopela made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7346
* @NAME-ASHWANIYADAV made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7502
* @Gungunverma1227 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7452
* @unmeshgb made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7315
* @adarsh-yadav1 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7420
* @Rahulchaudharyji2 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7135
* @nehayadav827 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7432
* @harshwardhan-kp made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7376
* @UtkarshAnandd made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7506
* @rish106-hub made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7540
* @macayu17 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7413
* @RikenMor001 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7586
* @creo04 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7571
* @patilpratik1905 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7569
* @raisakshii made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7599
* @singhharsh1708 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7649
* @Himani78116 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7704
* @faratabassum09-a11y made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7699
* @thribhuvan003 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7731
* @MatrixNeoKozak made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7756
* @shivv23 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7843
* @karankumar1106 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7814
* @rakesh-vajrapu made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7930
* @Yatharth6494 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7999
* @palakbhati made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7876
* @Abhishek-Sonje made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7922
* @dhruvpatil972 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7788
* @Sumanthvu made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7990
* @yush-1018 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7977
* @uday-2304 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8033
* @AbdulWasih05 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/7190
* @DivyanshuVortex made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8041
* @ManuelFCastillo made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8099
* @xtroon made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8111
* @nodeanurag made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8126
* @gouravj25551-afk made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8104
* @bhuvan-somisetty made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8177
* @hazelr125 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8063
* @JituRewar made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8243
* @guptadi0406-alt made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8216
* @s1dhu98 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8300
* @sreeram5555 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8410
* @rupeshkumar92a-arch made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8429
* @rajanpanth made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8436
* @marekl11 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8467
* @khanshekhufarhan made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8377
* @kunalKumar-13 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8493
* @Diwaspant132 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8485
* @ShivamGupta2003 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8526
* @dhruv-prajapati-23 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8489
* @yashspidey made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8570
* @iamtanishqjain made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8630
* @Sahilbasu5101 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8556
* @dolliecoder made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8626
* @akkki007 made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8684
* @WKr1shna made their first contribution in https://github.com/sugarlabs/musicblocks/pull/8683

**Full Changelog**: https://github.com/sugarlabs/musicblocks/compare/v3.7.1...v3.8.0

## 3.7.1 (2026-02-15)

Baseline entry. Music Blocks shipped v3.7.1 ("Pre-GSoC-2026") before this
changelog was automated, so there are no generated notes for it or for any
earlier version. See the
[GitHub releases page](https://github.com/sugarlabs/musicblocks/releases)
for the release history up to this point.

Note that the work between v3.7.1 and the commit where this automation was
adopted is not listed anywhere in this file: it predates the changelog but
postdates the last release. For that window, `git log v3.7.1..` is the
record. Generated notes begin with the first release after adoption.
