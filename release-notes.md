:robot: I have created a release *beep* *boop*
---


<details><summary>3.9.0</summary>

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
* fix: validate SkipNotesBlock.flow() inputs and prevent skipFactor cor& by @uday-2304 in https://github.com/sugarlabs/musicblocks/pull/8295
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
* fix(jseditor): fix off-by-one error and add bounds checking in debugg& by @Sahilbasu5101 in https://github.com/sugarlabs/musicblocks/pull/8803
* fix(jseditor): remove tooltip DOM elements on close to prevent memory& by @Sahilbasu5101 in https://github.com/sugarlabs/musicblocks/pull/8804
* fix: show widget maximize icon in high contrast by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/8814
* fix(synth): strip accidental glyph before parsing sample center note by @Eshiv-Pandey in https://github.com/sugarlabs/musicblocks/pull/8827
* fix: show New Project confirmation in High Contrast mode by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/8829
* test(js-export): catch the three ast2blocks copies drifting apart by @kunalKumar-13 in https://github.com/sugarlabs/musicblocks/pull/8623
* chore: extract plugin and macro subsystems out of utils.js by @KeerthiKumarR in https://github.com/sugarlabs/musicblocks/pull/8834
* refactor(midi): extract MidiTranscriber class for cleaner state encapsulation by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/8833
* fix: disconnect synths from analysers before disposal in sampler onclose (Fixes #7976) by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/8812
* fix(rubrics): track articulation end correctly and add regression test by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/8832
* fix: guard fnBrowserDetect in toolbar-ui updateRecordButton (Related & by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/8838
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
* fix: show New Project confirmation in High Contrast mode (Related to & by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/8839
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
* fix(phrasemaker): use OR instead of AND for graphics block detection & by @sreeram5555 in https://github.com/sugarlabs/musicblocks/pull/8881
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
* refactor(palette): replace insertAdjacentHTML with document.createEle& by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/8918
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
* refactor(musicutils): move mode pie-menu wheel helpers to their own m& by @dolliecoder in https://github.com/sugarlabs/musicblocks/pull/9031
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
* test(musicutils): add parseNoteString and stripMicrotonalPrefix test & by @uday-2304 in https://github.com/sugarlabs/musicblocks/pull/9022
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
* fix: harden audio engine against NaN and Infinity in volume/pitch act& by @uday-2304 in https://github.com/sugarlabs/musicblocks/pull/9132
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
* fix(logo): whitelist degrees and radians in safePluginExecute and thr& by @Sumit1080 in https://github.com/sugarlabs/musicblocks/pull/9128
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
* fix(musicutils): use the right accidentals in keys like Bm and Fo major by @netram75 in https://github.com/sugarlabs/musicblocks/pull/9228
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
* refactor(turtleactions): harden math inputs against Infinity by repla& by @uday-2304 in https://github.com/sugarlabs/musicblocks/pull/9277
* fix: improve responsive block positioning during workspace resize by @jaydeep83721-dev in https://github.com/sugarlabs/musicblocks/pull/9284
* fix(piemenus): don't throw on Set Pitch Preview with an empty start block by @aakarshitv in https://github.com/sugarlabs/musicblocks/pull/9260
* fix(aiwidget): store the Groq API key per session, not in localStorage by @shiaho777 in https://github.com/sugarlabs/musicblocks/pull/9269
* fix(reflection): resolve the backend from the host instead of a fixed IP by @shiaho777 in https://github.com/sugarlabs/musicblocks/pull/9264
* fix(help): prevent hijacking arrow keys when unfocused (Fixes #9267) by @Diwaspant132 in https://github.com/sugarlabs/musicblocks/pull/9268
* fix(cypress): scope mode-widget tests to the wheel div, not the frame title by @Sumanthvu in https://github.com/sugarlabs/musicblocks/pull/9183
* perf: replace unoptimized for...in array loops with Object.keys/for loops by @sapnilbiswas in https://github.com/sugarlabs/musicblocks/pull/9213
* refactor(pitchstaircase): split the Pitch Staircase widget into six modules by @bhuvan-somisetty in https://github.com/sugarlabs/musicblocks/pull/9288
* fix(export): prevent notation output leakage and stale export reuse by @codedbyanup in https://github.com/sugarlabs/musicblocks/pull/9304
* feat(a11y): add screen reader accessibility for workspace blocks (Par& by @Ashu-213 in https://github.com/sugarlabs/musicblocks/pull/9212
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
* fix(pen): stop set hue from hanging on -Infinity and huge negative va& by @vidhisingh24 in https://github.com/sugarlabs/musicblocks/pull/9409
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
* fix(darkmode): remove conflicting white background on widget titlebar& by @xtroon in https://github.com/sugarlabs/musicblocks/pull/9347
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
* fix(blocks): restore vertical centering for block labels on expanded & by @youngoat911 in https://github.com/sugarlabs/musicblocks/pull/9901
* fix(widgets): isolate each Music Keyboard block into its own widget instance by @Bhavesh-More in https://github.com/sugarlabs/musicblocks/pull/9522
* fix(blocks): fall back to default label on empty or invalid audiofile& by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/9741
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
* fix(musicutils): handle Cm and Fm scales correctly in non-12 EDO by @priyanshuuu777 in https://github.com/sugarlabs/musicblocks/pull/10058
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
* fix(musicutils): treat Eo and Fm as letter names, not solfege by @itsnjstyle27 in https://github.com/sugarlabs/musicblocks/pull/10250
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
* fix(pitch): play Fm, Cm and solfege like mio at their own pitch outside 12 EDO by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/10461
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
* fix(pitch): spell sharps with o in just intonation and Pythagorean by @shubhamrai9122-creator in https://github.com/sugarlabs/musicblocks/pull/10742
* fix(i18n): restore %s placeholders dropped in Arabic and Igbo by @shubhamrai9122-creator in https://github.com/sugarlabs/musicblocks/pull/10744
* fix(modewidget): refuse to save a mode with nothing but the tonic selected by @inland-taipen in https://github.com/sugarlabs/musicblocks/pull/7983
* fix(musicutils): give Am minor and Ao minor a sharp/flat preference by @rajanpanth in https://github.com/sugarlabs/musicblocks/pull/10354
* fix: stop HTML-escaping text and number input values by @xtroon in https://github.com/sugarlabs/musicblocks/pull/10754
* fix(practice): ask before a lesson from the list clears the canvas by @anshuman83-40 in https://github.com/sugarlabs/musicblocks/pull/10751
* fix(pitchscale): stop Eo and double-accidental keys from playing C major by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/10427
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
* fix(pitch): play movable-Do degrees on Cm and Fm at their pitch in 19 EDO by @riteshvish02 in https://github.com/sugarlabs/musicblocks/pull/10793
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
* fix(scheduler): guard against null argument in EmbeddedGraphicsSchedu& by @chakri-1515 in https://github.com/sugarlabs/musicblocks/pull/10881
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
* fix(chordbuilder): compute semitones for double flats and sharps (Fix& by @adrish-mage in https://github.com/sugarlabs/musicblocks/pull/10437
* fix(sensors): add help text for the pitch sensor block (Fixes #10981) by @anugrah55 in https://github.com/sugarlabs/musicblocks/pull/10982
* fix(git): parse projectData before trashing workspace in _restoreCommit by @Dotify71 in https://github.com/sugarlabs/musicblocks/pull/11040
* fix: preserve nested wrap clamp state and prevent listener collision by @priyanshuuu777 in https://github.com/sugarlabs/musicblocks/pull/10534
* fix(modewidget): keep custom modes when deletion fails by @ouroboros1X in https://github.com/sugarlabs/musicblocks/pull/10979
* fix(singer): make pitch number 0 C4 in every temperament by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/10509
* fix: guard null and undefined queue blocks in Logo.doBreak by @Ayush78516 in https://github.com/sugarlabs/musicblocks/pull/10089
* feat(abc): import lyrics from w: lines by @shivv23 in https://github.com/sugarlabs/musicblocks/pull/10879
* fix(abc): tell the user when an imported ABC file has no notes by @adrish-mage in https://github.com/sugarlabs/musicblocks/pull/11028
* fix(rhythmruler): add up merged rhythm boundaries exactly by @BarbieRajput in https://github.com/sugarlabs/musicblocks/pull/10332
* fix(musicutils): end Gm phrygian and Dm locrian on their tonic by @sarthak0116 in https://github.com/sugarlabs/musicblocks/pull/10990
* fix(midi): guard malformed tempos, note names, and channel 9 percussion by @ydvvdinesh in https://github.com/sugarlabs/musicblocks/pull/10725
* fix(musickeyboard): preserve chord note lengths by @Pyara-Singh in https://github.com/sugarlabs/musicblocks/pull/10968
* fix(sampler): validate WAV files with missing MIME types by @Pyara-Singh in https://github.com/sugarlabs/musicblocks/pull/10944
* fix(pitch): add the cents of a fractional transposition at their size by @Arav-Arun in https://github.com/sugarlabs/musicblocks/pull/11192
* feat(examples): add JI Tonnetz explorer and Web Harmonium projects by @dhruvpatil972 in https://github.com/sugarlabs/musicblocks/pull/10985
* fix(widgets): use fallback beat count for toolbar input in MeterWidget by @Sumit1080 in https://github.com/sugarlabs/musicblocks/pull/10808
* test: add unit tests for activity storage fallback by @lavjeetrai in https://github.com/sugarlabs/musicblocks/pull/10914
* fix(timbre): make Timbre widget panels and controls readable in Dark & by @muditjain2204 in https://github.com/sugarlabs/musicblocks/pull/11121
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
* fix(musicutils): map Bm locrian to Cm major for its spelling by @shubhamrai9122-creator in https://github.com/sugarlabs/musicblocks/pull/11024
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
* fix(notation): keep Eo, Bo and Cm as written in Lilypond and ABC by @Arav-Arun in https://github.com/sugarlabs/musicblocks/pull/10958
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
* fix(splash): cancel pending splash timeout and guard DOM elements (#1& by @akshj17 in https://github.com/sugarlabs/musicblocks/pull/11202
* fix(mxml): wrap MusicXML import error messages with _() for translati& by @akshj17 in https://github.com/sugarlabs/musicblocks/pull/11201
* fix(loader): skip i18nextHttpBackend on file protocol (#8214) by @kritikaaggarwal05 in https://github.com/sugarlabs/musicblocks/pull/11183
* fix: preserve mid-measure meter changes in MusicXML exports by @santhosh-7777 in https://github.com/sugarlabs/musicblocks/pull/11166
* fix(ai): handle non-OK HTTP responses in shared AI lifecycle by @ekanshbannsal in https://github.com/sugarlabs/musicblocks/pull/11184
* refactor(activity): route remaining runtime error logs through ErrorH& by @krushnpatel26 in https://github.com/sugarlabs/musicblocks/pull/11170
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
* fix(musicutils): spell five-note modes by degree and keep Cm tonic by @sarthak0116 in https://github.com/sugarlabs/musicblocks/pull/10991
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
* fix(pitch): color Eo, Fm and Cm by how they sound by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/11300
* fix(musicutils): spell 21-EDO scales that need Cm or Fm by letter by @Abhist17 in https://github.com/sugarlabs/musicblocks/pull/11101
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
* fix(blocks): stop extracting a reporter from linking its parent to it& by @NikhByte in https://github.com/sugarlabs/musicblocks/pull/11276
* fix(abc): keep the pickup bar when importing ABC (Fixes #11278) by @anugrah55 in https://github.com/sugarlabs/musicblocks/pull/11279
* fix: display image URLs in show block by @varunn29 in https://github.com/sugarlabs/musicblocks/pull/11264
* perf(block): share decoded artwork between identical blocks by @macayu17 in https://github.com/sugarlabs/musicblocks/pull/11287
* fix(musicxml): preserve pitched instruments during round trips by @jaydeep83721-dev in https://github.com/sugarlabs/musicblocks/pull/10192
* fix(pitch): normalize EDO pitchNumber in frequencyToPitch by @muditjain2204 in https://github.com/sugarlabs/musicblocks/pull/11263
* fix(git): validate projectData before clearing workspace in restoreCo& by @muditjain2204 in https://github.com/sugarlabs/musicblocks/pull/11079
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
* test(pitch): cover nth modal pitch octaves for Cm, Bo and 31 EDO by @aaditya755 in https://github.com/sugarlabs/musicblocks/pull/11210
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
* fix(rhythm): ensure getNoteValue returns correct beat value for rhyth& by @thadidaniel-ctrl in https://github.com/sugarlabs/musicblocks/pull/9555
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
* fix(base64): remove unused base64Utils and always btoa in PitchStairc& by @muditjain2204 in https://github.com/sugarlabs/musicblocks/pull/11798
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
</details>

---
This PR was generated with [Release Please](https://github.com/googleapis/release-please). See [documentation](https://github.com/googleapis/release-please#release-please).