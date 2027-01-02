/**
 * MusicBlocks v3.6.2
 *
 * @author Stuti Jain
 *
 * @copyright 2026 Stuti Jain
 *
 * @license
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

/* global _ */
/* exported PracticeValidator */

function getActivity() {
    if (window.ActivityContext && typeof window.ActivityContext.getActivity === "function") {
        try {
            const activity = window.ActivityContext.getActivity();
            if (activity?.blocks) {
                return activity;
            }
        } catch (e) {
            // Activity may not be initialized yet.
        }
    }

    return null;
}

// Loop clamps hold their body in a different connection slot depending on the block.
const LOOP_BODY_CONNECTION = new Map([
    ["repeat", 2],
    ["forever", 1]
]);
// The set name block holds the new name in this connection slot. The older, deprecated
// setturtlename block is left out: it can rename a different mouse than its own.
const MOUSE_NAME_CONNECTION = new Map([["setturtlename2", 1]]);
// A ring passes the beat once the conductor has two mice to call.
const RING_MOUSE_MINIMUM = 3;
// A polygon closes whichever way the child turns, so both turn blocks count.
const POLYGON_TURN_BLOCKS = ["right", "left"];
// A child types a whole number, so the turn only has to land near 360 over the sides.
const POLYGON_TURN_TOLERANCE = 1;
// The palette offers "on every note do" and "on every beat do"; either drives the animation.
const EVERY_NOTE_BLOCKS = ["everybeatdo", "everybeatdonew"];
// Any block that reports how long a note lasted can steer motion from the rhythm.
const NOTE_VALUE_BLOCKS = [
    "mynotevalue",
    "turtlenote2",
    "turtleelapsednotes",
    "turtlelapsednotes",
    "elapsednotes",
    "elapsednotes2",
    "notecounter",
    "notecounter2",
    "beatvalue",
    "measurevalue"
];
// Any block that names a note gives a rhythm a singing voice instead of a drum.
const PITCH_VOICE_BLOCKS = [
    "pitch",
    "settimbre",
    "notename",
    "scaledegree2",
    "nthmodalpitch",
    "hertz",
    "steppitch"
];
// Any block that plays a sound when a piano key is clicked.
const KEY_SOUND_BLOCKS = ["pitch", "hertz", "nthmodalpitch", "steppitch", "playdrum", "note"];
// Any block that changes the heading counts as moving with the beat.
const TURN_BLOCKS = ["right", "left", "setheading", "arc"];
// Any block that shifts a part somewhere else counts as moving the song.
const TRANSPOSE_BLOCKS = [
    "settransposition",
    "setscalartransposition",
    "setratio",
    "octave",
    "invert",
    "invert1"
];
// Any percussion block counts as giving a mouse a sound to answer with.
const DRUM_BLOCKS = ["playdrum", "setdrum", "playnoise"];
// Subtracting from one or counting modulo two both flip a box between 0 and 1.
// The ring's own count wraps modulo twelve, so only these two shapes count as a toggle.
const TOGGLE_MINUEND = 1;
const TOGGLE_MODULUS = 2;
// The three phrases Phrase Maker exports for Twinkle Twinkle, in solfege at octave 4.
const TWINKLE_SECTIONS = new Map([
    ["A1", ["do4", "do4", "sol4", "sol4", "la4", "la4", "sol4"]],
    ["A2", ["fa4", "fa4", "mi4", "mi4", "re4", "re4", "do4"]],
    ["B", ["sol4", "sol4", "fa4", "fa4", "mi4", "mi4", "re4"]]
]);
// The song's form, the bread of the sandwich on the outside and the filling in the middle.
const TWINKLE_SONG_FORM = ["A1", "A2", "B", "B", "A1", "A2"];

// Upper bound on start-block action references that counting checks expand,
// so a huge repeat count cannot build a giant array.
const MAX_START_ACTION_REFERENCES = 1000;

const PracticeValidator = {
    validate(problem) {
        if (problem?.expected?.circularRhythmRing) {
            return this.validateCircularRhythmRing();
        }

        if (problem?.expected?.twinklePhraseMaker) {
            return this.validateTwinklePhraseMaker();
        }

        if (problem?.expected?.animatedPolyrhythm) {
            return this.validateAnimatedPolyrhythm();
        }

        if (problem?.expected?.basicShapeSet) {
            return this.validateBasicShapeSet();
        }

        if (problem?.expected?.phraseMakerWorkflow) {
            return this.validatePhraseMakerLesson(problem);
        }

        if (problem?.expected?.rhythmMakerWorkflow) {
            return this.validateRhythmMakerWorkflow();
        }

        if (problem?.expected?.metronomeWorkflow) {
            return this.validateMetronome();
        }

        if (problem?.expected?.pianoKeysWorkflow) {
            return this.validatePianoKeys();
        }

        if (!problem?.expected?.pattern) return false;

        return this.validatePattern(problem.expected.pattern);
    },

    validatePattern(expectedPattern) {
        const sequence = this.getCurrentSequence(expectedPattern.length);
        return this.matchesPattern(sequence, expectedPattern);
    },

    matchesPattern(sequence, expectedPattern) {
        if (JSON.stringify(sequence) === JSON.stringify(expectedPattern)) {
            return true;
        }

        if (sequence.length !== expectedPattern.length) return false;

        const expectedToActual = {};
        const actualToExpected = {};

        for (let i = 0; i < expectedPattern.length; i++) {
            const expected = expectedPattern[i];
            const actual = sequence[i];

            if (!actual) return false;

            if (expectedToActual[expected] && expectedToActual[expected] !== actual) {
                return false;
            }

            if (actualToExpected[actual] && actualToExpected[actual] !== expected) {
                return false;
            }

            expectedToActual[expected] = actual;
            actualToExpected[actual] = expected;
        }

        return true;
    },

    getCurrentSequence(maxLength) {
        const blockList = this.getBlockList();
        const startBlock = Object.values(blockList).find(
            block => block?.name === "start" && !block.trash
        );
        if (!startBlock) return [];

        return this.extractPatternSequence(startBlock.connections?.[1], blockList, maxLength);
    },

    assessBadges(problem) {
        if (!Array.isArray(problem?.badges)) return [];

        return problem.badges.filter(badge => this.hasBadgeEvidence(problem, badge.criterion));
    },

    hasBadgeEvidence(problem, criterion) {
        switch (criterion) {
            case "completePattern":
                return this.validate(problem);
            case "completeRhythmWorkflow":
                return this.validateRhythmMakerWorkflow();
            case "completePhraseWorkflow":
                return this.validatePhraseMakerLesson(problem);
            case "completeBasicShapeSet":
                return this.validateBasicShapeSet();
            case "completeAnimatedPolyrhythm":
                return this.validateAnimatedPolyrhythm();
            case "completedTwoPartForm":
                return this.validateTwoPartForm();
            case "usedRepeatLoop":
                return this.hasConnectedBlockNamed(["repeat"]);
            case "changedPhraseDrums":
                return this.hasChangedPhraseDrums();
            case "createdPhraseVariation":
                return this.hasCreatedPhraseVariation();
            case "renamedChunks":
                return this.hasRenamedChunks(problem.expected?.chunkNames);
            case "changedOctave":
                return this.hasChangedPitchOctave(problem.expected?.octaves);
            case "usedTranspose":
                return this.hasConnectedBlockNamed(TRANSPOSE_BLOCKS);
            case "createdVariation":
                return this.hasCreatedVariation(problem.expected?.pattern);
            case "changedRhythmLength":
                return this.hasChangedRhythmLength();
            case "changedDrumSound":
                return this.hasChangedDrumSound();
            case "savedDrumMachine":
                return this.hasSavedDrumMachineAction();
            case "usedGeometryDivision":
                return this.hasConnectedBlockNamed(["divide"]);
            case "usedBoxVariable":
                return this.hasConnectedBlockNamed([
                    "namedbox",
                    "storein",
                    "storein2",
                    "box",
                    "box1",
                    "box2"
                ]);
            case "changedShapeColor":
                return this.hasConnectedBlockNamed(["setcolor", "sethue", "setshade", "setgrey"]);
            case "createdExtraPolygon":
                return this.hasPolygonOutsideSides(new Set([3, 4, 5]));
            case "usedDupletTripletRhythms":
                return this.hasRhythmDivisors(new Set([2, 3]));
            case "createdExtraPolyrhythmDivisor":
                return this.hasExtraRhythmDivisor(new Set([2, 3]));
            case "usedAvatarAnimation":
                return this.hasConnectedBlockNamed(["turtleshell"]);
            case "usedEveryNoteAction":
                return this.hasConnectedBlockNamed(EVERY_NOTE_BLOCKS);
            case "usedNoteValueMotion":
                return this.hasConnectedBlockNamed(NOTE_VALUE_BLOCKS);
            case "createdPitchPolyrhythm":
                return this.hasConnectedBlockNamed(PITCH_VOICE_BLOCKS);
            case "changedAnimationTurn":
                return this.hasConnectedBlockNamed(TURN_BLOCKS);
            case "completeCircularRhythmRing":
                return this.validateCircularRhythmRing();
            case "usedOneMinusToggle":
                return this.hasToggleStore();
            case "playedRingDrum":
                return this.hasConnectedBlockNamed(DRUM_BLOCKS);
            case "builtMouseRing":
                return this.countStartBlocks() >= RING_MOUSE_MINIMUM;
            case "readBoxValue":
                return this.hasConnectedBlockNamed(["namedbox", "box", "box1", "box2"]);
            case "completeTwinkleForm":
                return this.validateTwinklePhraseMaker();
            case "completePianoKeys":
                return this.validatePianoKeys();
            case "spacedTheKeys":
                return this.hasConnectedBlockNamed(["setxy", "setxyturtle"]);
            case "namedTheKeys":
                return this.getMouseNames().size >= 2;
            case "completeMetronome":
                return this.validateMetronome();
            case "swungThePendulum":
                return this.hasConnectedBlockNamed(["setheading"]);
            case "changedTempo":
                return this.hasConnectedBlockNamed([
                    "setmasterbpm",
                    "setmasterbpm2",
                    "setbpm",
                    "setbpm2",
                    "setbpm3"
                ]);
            case "setTheMeter":
                return this.hasConnectedBlockNamed(["meter"]);
            case "paintedTheBeat":
                return this.hasConnectedBlockNamed(["beatvalue"]);
            case "addedHarmonyVoice":
                return this.countStartBlocks() >= 2;
            default:
                return false;
        }
    },

    // Match RepeatBlock.flow(): values below 1 or non-numbers run 0 times;
    // fractional values are floored (see MathUtility.doRepeatCount).
    getRepeatPasses(block, blockList) {
        const rawCount = this.getNumericValue(block.connections?.[1], blockList);
        return Number.isFinite(rawCount) && rawCount >= 1 ? Math.floor(rawCount) : 0;
    },

    extractPatternSequence(startId, blockList, maxLength) {
        const sequence = [];
        let currentId = this.unwrapHiddenFlow(startId, blockList);
        let guard = 0;

        while (currentId && guard < 100) {
            const block = blockList[currentId];
            if (!block || block.trash) break;

            if (block.name === "nameddo") {
                const actionName = block.overrideName || block.privateData || block.value;
                if (actionName) {
                    sequence.push(actionName);
                    if (maxLength !== undefined && sequence.length > maxLength) {
                        return sequence;
                    }
                }
            } else if (block.name === "repeat") {
                const times = this.getRepeatPasses(block, blockList);
                const body = this.extractPatternSequence(
                    block.connections?.[2],
                    blockList,
                    maxLength
                );

                if (body.length > 0) {
                    for (let i = 0; i < times; i++) {
                        sequence.push(...body);
                        // Stop once the sequence is longer than the caller will ever accept.
                        if (maxLength !== undefined && sequence.length > maxLength) {
                            return sequence;
                        }
                    }
                }
            }

            currentId = this.getNextFlowId(block, blockList);
            guard++;
        }

        return sequence;
    },

    hasRenamedChunks(chunkNames) {
        if (!Array.isArray(chunkNames)) return false;

        const originalNames = new Set(chunkNames);
        const blockList = this.getBlockList();

        return Object.values(blockList).some(block => {
            if (!block || block.trash || block.name !== "action") return false;

            const label = this.getActionName(block, blockList);
            return (
                label && !originalNames.has(label) && !this.isDefaultActionName(label, chunkNames)
            );
        });
    },

    // A new action is named "action", then "action1", "action2" and so on, in the learner's
    // language. Where a lesson starts from those default names, none of them is a rename.
    isDefaultActionName(label, chunkNames) {
        if (!chunkNames.includes("action")) return false;

        const defaultNames = new Set(["action"]);
        if (typeof _ === "function") defaultNames.add(_("action"));

        const text = String(label);
        return [...defaultNames].some(
            name => text.startsWith(name) && /^\d*$/.test(text.slice(name.length))
        );
    },

    getActionName(actionBlock, blockList) {
        const labelId = actionBlock.connections?.[1];
        const labelBlock = blockList[labelId];

        return labelBlock?.value || labelBlock?.privateData || labelBlock?.overrideName || "";
    },

    hasChangedPitchOctave(expectedOctaves) {
        if (Array.isArray(expectedOctaves)) {
            return this.hasMovedOctave(this.getPitchOctaves(), expectedOctaves);
        }

        return this.getPitchOctaves().some(octave => octave !== 4);
    },

    // Adding or deleting a note changes how many notes there are, not where they sit. A note
    // has moved when it lands in an octave the starter never used, or when one octave gains
    // a note while another loses one.
    hasMovedOctave(currentOctaves, baselineOctaves) {
        const countByOctave = octaves => {
            const counts = new Map();
            octaves.forEach(octave => counts.set(octave, (counts.get(octave) || 0) + 1));
            return counts;
        };
        const current = countByOctave(currentOctaves);
        const baseline = countByOctave(baselineOctaves);
        let gained = false;
        let lost = false;

        for (const [octave, count] of current) {
            if (!baseline.has(octave)) return true;
            if (count > baseline.get(octave)) gained = true;
        }

        for (const [octave, count] of baseline) {
            if ((current.get(octave) || 0) < count) lost = true;
        }

        return gained && lost;
    },

    getPitchOctaves() {
        const blockList = this.getBlockList();
        const octaves = [];

        Object.values(blockList).forEach(block => {
            if (!block || block.trash || block.name !== "pitch") return;

            const octaveId = block.connections?.[2];
            const octaveBlock = blockList[octaveId];

            if (octaveBlock?.name === "number") {
                octaves.push(Number(octaveBlock.value));
            }
        });

        return octaves.sort((a, b) => a - b);
    },

    hasBlockNamed(names) {
        const blockNames = new Set(names);
        const blockList = this.getBlockList();

        return Object.values(blockList).some(
            block => block && !block.trash && blockNames.has(block.name)
        );
    },

    hasConnectedBlockNamed(names) {
        const blockNames = new Set(names);
        const blockList = this.getBlockList();

        return Object.values(blockList).some(
            block =>
                block &&
                !block.trash &&
                blockNames.has(block.name) &&
                block.connections?.[0] !== null &&
                block.connections?.[0] !== undefined
        );
    },

    hasCreatedVariation(expectedPattern) {
        if (!Array.isArray(expectedPattern)) return false;

        // Only need to know whether the sequence is longer than the pattern.
        const sequence = this.getCurrentSequence(expectedPattern.length + 1);
        if (sequence.length <= expectedPattern.length) return false;

        return this.matchesPattern(sequence.slice(0, expectedPattern.length), expectedPattern);
    },

    validateRhythmMakerWorkflow() {
        const blockList = this.getBlockList();
        const exportedActions = this.getRhythmMakerActionNames(blockList);
        if (exportedActions.size === 0) return false;

        const referencedActions = this.getStartActionNames(blockList);
        return [...referencedActions].some(actionName => exportedActions.has(actionName));
    },

    getRhythmMakerActionNames(blockList) {
        const names = new Set();

        Object.values(blockList).forEach(block => {
            if (!block || block.trash || block.name !== "action") return;

            const actionName = this.getActionName(block, blockList);
            if (!actionName) return;

            if (this.actionContainsBlockNamed(block, blockList, ["rhythm2", "stuplet"])) {
                names.add(actionName);
            }
        });

        return names;
    },

    getStartActionReferences(blockList, maxLength = MAX_START_ACTION_REFERENCES) {
        const startBlock = Object.values(blockList).find(
            block => block?.name === "start" && !block.trash
        );
        if (!startBlock) return [];

        return this.extractPatternSequence(startBlock.connections?.[1], blockList, maxLength);
    },

    // Which actions the start flow calls. A repeat body is walked once, however many times it loops.
    getStartActionNames(blockList) {
        const startBlock = Object.values(blockList).find(
            block => block?.name === "start" && !block.trash
        );
        if (!startBlock) return new Set();

        return this.collectActionNames(startBlock.connections?.[1], blockList, new Set());
    },

    collectActionNames(startId, blockList, names) {
        let currentId = this.unwrapHiddenFlow(startId, blockList);
        let guard = 0;

        while (currentId && guard < 100) {
            const block = blockList[currentId];
            if (!block || block.trash) break;

            if (block.name === "nameddo") {
                const actionName = block.overrideName || block.privateData || block.value;
                if (actionName) names.add(actionName);
            } else if (block.name === "repeat" && this.getRepeatPasses(block, blockList) > 0) {
                this.collectActionNames(block.connections?.[2], blockList, names);
            } else if (block.name === "setdrum") {
                this.collectActionNames(block.connections?.[2], blockList, names);
            }

            currentId = this.getNextFlowId(block, blockList);
            guard++;
        }

        return names;
    },

    // How many times the start flow calls each action. Repeats multiply the counts of their body
    // instead of being expanded, so a huge repeat count costs nothing.
    getStartActionCounts(blockList) {
        const startBlock = Object.values(blockList).find(
            block => block?.name === "start" && !block.trash
        );
        if (!startBlock) return new Map();

        return this.collectActionCounts(startBlock.connections?.[1], blockList, new Map(), 1);
    },

    collectActionCounts(startId, blockList, counts, multiplier) {
        let currentId = this.unwrapHiddenFlow(startId, blockList);
        let guard = 0;

        while (currentId && guard < 100) {
            const block = blockList[currentId];
            if (!block || block.trash) break;

            if (block.name === "nameddo") {
                const actionName = block.overrideName || block.privateData || block.value;
                if (actionName) {
                    counts.set(actionName, (counts.get(actionName) || 0) + multiplier);
                }
            } else if (block.name === "repeat") {
                const passes = this.getRepeatPasses(block, blockList);
                this.collectActionCounts(
                    block.connections?.[2],
                    blockList,
                    counts,
                    multiplier * passes
                );
            }

            currentId = this.getNextFlowId(block, blockList);
            guard++;
        }

        return counts;
    },

    hasChangedRhythmLength() {
        const blockList = this.getBlockList();

        return Object.values(blockList).some(block => {
            if (!block || block.trash || block.name !== "rhythm2") return false;

            const count = Number(blockList[block.connections?.[1]]?.value) || 0;
            const divideBlock = blockList[block.connections?.[2]];
            const numerator = Number(blockList[divideBlock?.connections?.[1]]?.value) || 0;
            const denominator = Number(blockList[divideBlock?.connections?.[2]]?.value) || 0;

            return count !== 1 || numerator !== 1 || denominator !== 1;
        });
    },

    hasChangedDrumSound() {
        const drumNames = this.getSetDrumNames();

        return drumNames.some(drumName => drumName && drumName !== "snare drum");
    },

    // The starter's one key already has a name, so the keys only count as named
    // once two of them answer to different names. Each mouse is one key, and it
    // answers to the last name its stack gives it.
    getMouseNames() {
        const blockList = this.getBlockList();
        const names = new Set();

        Object.values(blockList).forEach(block => {
            if (!block || block.trash || block.name !== "start") return;

            const name = this.getLastMouseName(block.connections?.[1], blockList);
            if (name) names.add(name);
        });

        return names;
    },

    // Follows the top of a stack, keeping the most recent name it sets, even an empty
    // one. A name set inside a loop or an if may never run, so it is left out.
    // Returns null when the stack never sets a name.
    getLastMouseName(blockId, blockList) {
        let currentId = this.unwrapHiddenFlow(blockId, blockList);
        let name = null;
        let guard = 0;

        while (currentId && guard < 100) {
            const block = blockList[currentId];
            if (!block || block.trash) break;

            if (MOUSE_NAME_CONNECTION.has(block.name)) {
                const slot = MOUSE_NAME_CONNECTION.get(block.name);
                const value = blockList[block.connections?.[slot]]?.value;
                if (value !== undefined && value !== null) name = String(value);
            }

            currentId = this.getNextFlowId(block, blockList);
            guard++;
        }

        return name;
    },

    getSetDrumNames() {
        const blockList = this.getBlockList();

        return Object.values(blockList)
            .filter(block => block && !block.trash && block.name === "setdrum")
            .map(block => {
                const drumBlock = blockList[block.connections?.[1]];
                return drumBlock?.value || drumBlock?.privateData || "";
            });
    },

    hasSavedDrumMachineAction() {
        const blockList = this.getBlockList();

        return Object.values(blockList).some(block => {
            if (!block || block.trash || block.name !== "action") return false;

            return this.actionContainsBlockNamed(block, blockList, ["playdrum"]);
        });
    },

    // A piano needs two keys with their own notes, and a key is a mouse that answers a click by
    // playing an action with a note in it.
    validatePianoKeys() {
        const blockList = this.getBlockList();
        const actions = new Map();
        Object.values(blockList).forEach(block => {
            if (block && !block.trash && block.name === "action") {
                actions.set(this.getActionName(block, blockList), block);
            }
        });

        const keyActions = Object.values(blockList)
            .filter(block => block && !block.trash && block.name === "start")
            .map(block =>
                this.collectClickActions(block.connections?.[1], blockList, actions, new Set())
            )
            .filter(found => found.size > 0);

        return keyActions.length >= 2 && new Set(keyActions.flatMap(found => [...found])).size >= 2;
    },

    // Descends into clamps and the actions a mouse calls, so a listen inside them still counts.
    collectClickActions(blockId, blockList, actions, found, seen = new Set()) {
        if (blockId === null || blockId === undefined || seen.has(blockId)) return found;

        const block = blockList[blockId];
        if (!block || block.trash) return found;

        seen.add(blockId);
        if (
            block.name === "listen" &&
            this.argTreeContainsNamed(block.connections?.[1], blockList, new Set(["myclick"]))
        ) {
            const actionName = blockList[block.connections?.[2]]?.value;
            const action = actions.get(actionName);
            if (action && this.actionContainsBlockNamed(action, blockList, KEY_SOUND_BLOCKS)) {
                found.add(actionName);
            }
        } else if (block.name === "nameddo" || block.name === "do") {
            const action = actions.get(
                block.name === "do"
                    ? blockList[block.connections?.[1]]?.value
                    : block.overrideName || block.privateData || block.value
            );
            if (action) {
                this.collectClickActions(action.connections?.[2], blockList, actions, found, seen);
            }
        }

        (block.connections || [])
            .slice(1)
            .forEach(connectionId =>
                this.collectClickActions(connectionId, blockList, actions, found, seen)
            );

        return found;
    },

    // A metronome is a loop that keeps repeating, holding at least two different drum sounds.
    validateMetronome() {
        return (
            this.hasLoopWithBlockInside(["playdrum", "setdrum"]) &&
            new Set(this.getPlayedDrumNames()).size >= 2
        );
    },

    // Unlike hasLoopContainingBlockNamed this descends into clamps, so a drum inside a note counts.
    hasLoopWithBlockInside(names) {
        const blockList = this.getBlockList();
        const blockNames = new Set(names);

        return Object.values(blockList).some(block => {
            if (!block || block.trash) return false;

            const bodyConnection = LOOP_BODY_CONNECTION.get(block.name);
            if (bodyConnection === undefined) return false;

            return this.argTreeContainsNamed(
                block.connections?.[bodyConnection],
                blockList,
                blockNames
            );
        });
    },

    getPlayedDrumNames() {
        const blockList = this.getBlockList();

        return Object.values(blockList)
            .filter(
                block =>
                    block && !block.trash && (block.name === "playdrum" || block.name === "setdrum")
            )
            .map(block => {
                const drumBlock = blockList[block.connections?.[1]];
                return drumBlock?.value || drumBlock?.privateData || "";
            })
            .filter(Boolean);
    },

    validateAnimatedPolyrhythm() {
        return (
            this.hasRhythmDivisors(new Set([2, 3])) &&
            this.hasConnectedBlockNamed(EVERY_NOTE_BLOCKS) &&
            this.hasConnectedBlockNamed(["turtleshell"])
        );
    },

    validateCircularRhythmRing() {
        return (
            this.hasBroadcastWithBuiltName() &&
            this.hasLoopContainingBlockNamed(["arc"]) &&
            this.hasConnectedBlockNamed(["mod"]) &&
            this.hasListeningRingAction()
        );
    },

    hasBroadcastWithBuiltName() {
        const blockList = this.getBlockList();
        const nameBlocks = new Set(["plus"]);

        return Object.values(blockList).some(block => {
            if (!block || block.trash || block.name !== "dispatch") return false;

            return this.argTreeContainsNamed(block.connections?.[1], blockList, nameBlocks);
        });
    },

    hasListeningRingAction() {
        const blockList = this.getBlockList();

        return Object.values(blockList).some(block => {
            if (!block || block.trash || block.name !== "action") return false;

            return (
                this.actionContainsBlockNamed(block, blockList, ["listen"]) &&
                this.actionContainsBlockNamed(block, blockList, ["setxy"])
            );
        });
    },

    hasToggleStore() {
        const blockList = this.getBlockList();

        return Object.values(blockList).some(block => {
            if (!block || block.trash) return false;

            const valueId = this.getStoreValueId(block);
            if (valueId === null || valueId === undefined) return false;

            return this.isToggleValue(blockList[valueId], blockList);
        });
    },

    // 1 minus the box, or a count taken mod 2, can only land on 0 or 1. The 1 and the 2
    // have to be typed in: a box that starts at 1 and counts down is not a toggle.
    isToggleValue(block, blockList) {
        if (!block || block.trash) return false;

        const isNumber = (blockId, value) => {
            const argument = blockList[blockId];
            return argument?.name === "number" && Number(argument.value) === value;
        };

        if (block.name === "minus") return isNumber(block.connections?.[1], TOGGLE_MINUEND);
        if (block.name === "mod") return isNumber(block.connections?.[2], TOGGLE_MODULUS);

        return false;
    },

    getStoreValueId(block) {
        if (block.name === "storein") return block.connections?.[2];
        if (block.name === "storein2") return block.connections?.[1];

        return null;
    },

    hasLoopContainingBlockNamed(names) {
        const blockList = this.getBlockList();

        return Object.values(blockList).some(block => {
            if (!block || block.trash) return false;

            const bodyConnection = LOOP_BODY_CONNECTION.get(block.name);
            if (bodyConnection === undefined) return false;

            return this.flowContainsBlockNamed(
                block.connections?.[bodyConnection],
                blockList,
                names
            );
        });
    },

    // Connection 0 points back at the parent, so an argument subtree walks the rest.
    argTreeContainsNamed(blockId, blockList, blockNames, seen = new Set()) {
        if (blockId === null || blockId === undefined || seen.has(blockId)) return false;

        const block = blockList[blockId];
        if (!block || block.trash) return false;

        seen.add(blockId);
        if (blockNames.has(block.name)) return true;

        return (block.connections || [])
            .slice(1)
            .some(connectionId =>
                this.argTreeContainsNamed(connectionId, blockList, blockNames, seen)
            );
    },

    countStartBlocks() {
        return Object.values(this.getBlockList()).filter(
            block => block?.name === "start" && !block.trash
        ).length;
    },

    validateTwinklePhraseMaker() {
        const blockList = this.getBlockList();
        if (!this.hasBlockNamed(["matrix"])) return false;

        const sectionByActionName = this.getTwinkleSectionsByActionName(blockList);
        const transcribed = new Set(sectionByActionName.values());
        if ([...TWINKLE_SECTIONS.keys()].some(section => !transcribed.has(section))) return false;

        const performed = this.getStartActionReferences(
            blockList,
            TWINKLE_SONG_FORM.length + 1
        ).map(actionName => sectionByActionName.get(actionName));

        return JSON.stringify(performed) === JSON.stringify(TWINKLE_SONG_FORM);
    },

    getTwinkleSectionsByActionName(blockList) {
        const sectionByActionName = new Map();

        Object.values(blockList).forEach(block => {
            if (!block || block.trash || block.name !== "action") return;

            const actionName = this.getActionName(block, blockList);
            if (!actionName) return;

            const pitches = [];
            this.collectPitchSequence(block.connections?.[2], blockList, pitches);
            if (!pitches.length) return;

            TWINKLE_SECTIONS.forEach((phrase, section) => {
                if (JSON.stringify(pitches) === JSON.stringify(phrase)) {
                    sectionByActionName.set(actionName, section);
                }
            });
        });

        return sectionByActionName;
    },

    // Phrase Maker nests its pitches inside note clamps, so the walk descends into every note.
    collectPitchSequence(blockId, blockList, sequence, seen = new Set()) {
        let currentId = this.unwrapHiddenFlow(blockId, blockList);
        let guard = 0;

        while (currentId && guard < 200) {
            if (seen.has(currentId)) return;
            seen.add(currentId);

            const block = blockList[currentId];
            if (!block || block.trash) return;

            if (block.name === "pitch") {
                const pitchName = this.getPitchName(block, blockList);
                if (pitchName) sequence.push(pitchName);
            } else if (block.name === "newnote") {
                this.collectPitchSequence(block.connections?.[2], blockList, sequence, seen);
            }

            currentId = this.getNextFlowId(block, blockList);
            guard++;
        }
    },

    getPitchName(pitchBlock, blockList) {
        const name = blockList[pitchBlock.connections?.[1]]?.value;
        const octave = Number(blockList[pitchBlock.connections?.[2]]?.value);

        if (!name || !Number.isFinite(octave)) return "";

        return `${String(name).toLowerCase()}${octave}`;
    },

    hasRhythmDivisors(requiredDivisors) {
        const foundDivisors = this.getRhythmDivisors();

        for (const divisor of requiredDivisors) {
            if (!foundDivisors.has(divisor)) {
                return false;
            }
        }

        return true;
    },

    hasExtraRhythmDivisor(starterDivisors) {
        for (const divisor of this.getRhythmDivisors()) {
            if (!starterDivisors.has(divisor)) {
                return true;
            }
        }

        return false;
    },

    getRhythmDivisors() {
        const blockList = this.getBlockList();
        const divisors = new Set();

        Object.values(blockList).forEach(block => {
            if (!block || block.trash) return;

            if (block.name === "rhythm2") {
                const divideBlock = blockList[block.connections?.[2]];
                const denominator = this.getNumericValue(divideBlock?.connections?.[2], blockList);

                if (denominator) {
                    divisors.add(denominator);
                }
            }

            if (block.name === "stuplet") {
                const tupletCount = this.getNumericValue(block.connections?.[1], blockList);

                if (tupletCount) {
                    divisors.add(tupletCount);
                }
            }
        });

        return divisors;
    },

    validateBasicShapeSet() {
        const blockList = this.getBlockList();
        const startBlocks = Object.values(blockList).filter(
            block => block?.name === "start" && !block.trash
        );
        const remainingSides = new Set([3, 4, 5]);

        startBlocks.forEach(startBlock => {
            this.getStartBlockPolygonSides(startBlock, blockList).forEach(sides => {
                remainingSides.delete(sides);
            });
        });

        return remainingSides.size === 0;
    },

    hasPolygonOutsideSides(requiredSides) {
        const blockList = this.getBlockList();
        const startBlocks = Object.values(blockList).filter(
            block => block?.name === "start" && !block.trash
        );

        return startBlocks.some(startBlock => {
            for (const sides of this.getStartBlockPolygonSides(startBlock, blockList)) {
                if (!requiredSides.has(sides)) {
                    return true;
                }
            }

            return false;
        });
    },

    getStartBlockPolygonSides(startBlock, blockList) {
        const sides = new Set();
        this.collectPolygonSides(startBlock.connections?.[1], blockList, sides);
        return sides;
    },

    collectPolygonSides(blockId, blockList, sides, seen = new Set()) {
        let currentId = this.unwrapHiddenFlow(blockId, blockList);
        let guard = 0;

        while (currentId && guard < 100) {
            if (seen.has(currentId)) return;
            seen.add(currentId);

            const block = blockList[currentId];
            if (!block || block.trash) return;

            if (block.name === "repeat") {
                const repeatCount = this.getNumericValue(block.connections?.[1], blockList);
                const bodyId = block.connections?.[2];
                const turnAngle = this.getFirstBlockArgumentValue(
                    bodyId,
                    blockList,
                    POLYGON_TURN_BLOCKS
                );
                const hasForward = this.flowContainsBlockNamed(bodyId, blockList, ["forward"]);

                if (hasForward && repeatCount && this.isPolygonTurn(repeatCount, turnAngle)) {
                    sides.add(repeatCount);
                }

                this.collectPolygonSides(bodyId, blockList, sides, seen);
            }

            currentId = this.getNextFlowId(block, blockList);
            guard++;
        }
    },

    isPolygonTurn(sides, angle) {
        if (!sides || !angle) return false;

        return Math.abs(360 / sides - angle) <= POLYGON_TURN_TOLERANCE;
    },

    getFirstBlockArgumentValue(blockId, blockList, names) {
        const blockNames = new Set(names);
        let currentId = this.unwrapHiddenFlow(blockId, blockList);
        let guard = 0;

        while (currentId && guard < 100) {
            const block = blockList[currentId];
            if (!block || block.trash) return null;

            if (blockNames.has(block.name)) {
                return this.getNumericValue(block.connections?.[1], blockList);
            }

            currentId = this.getNextFlowId(block, blockList);
            guard++;
        }

        return null;
    },

    getNumericValue(blockId, blockList, seen = new Set()) {
        const block = blockList[blockId];
        if (!block || block.trash || seen.has(blockId)) return null;

        seen.add(blockId);

        if (block.name === "number") {
            return Number(block.value);
        }

        if (block.name === "divide") {
            const numerator = this.getNumericValue(block.connections?.[1], blockList, seen);
            const denominator = this.getNumericValue(block.connections?.[2], blockList, seen);
            if (!denominator) return null;

            return numerator / denominator;
        }

        if (block.name === "namedbox") {
            return this.getNumericValue(this.getBoxValueId(block, blockList), blockList, seen);
        }

        return Number.isFinite(Number(block.value)) ? Number(block.value) : null;
    },

    getBoxValueId(readBlock, blockList) {
        const boxName = readBlock.value ?? readBlock.privateData;
        if (!boxName) return null;

        const store = Object.values(blockList).find(
            block => block && !block.trash && this.getStoreBoxName(block, blockList) === boxName
        );

        return store ? this.getStoreValueId(store) : null;
    },

    getStoreBoxName(block, blockList) {
        if (block.name === "storein") return blockList[block.connections?.[1]]?.value ?? null;
        if (block.name === "storein2") return block.privateData ?? block.value ?? null;

        return null;
    },

    validatePhraseMakerLesson(problem) {
        const expected = problem?.expected || {};

        if (expected.phraseMakerWorkflow && !this.validatePhraseMakerWorkflow()) {
            return false;
        }

        if (expected.twoPartForm && !this.validateTwoPartForm()) {
            return false;
        }

        if (
            Array.isArray(expected.blocks) &&
            !expected.blocks.every(name => this.hasBlockNamed([name]))
        ) {
            return false;
        }

        if (expected.minNotes && this.countPhraseMakerDrumNotes() < expected.minNotes) {
            return false;
        }

        return true;
    },

    validatePhraseMakerWorkflow() {
        const blockList = this.getBlockList();
        const exportedActions = this.getPhraseMakerActionNames(blockList);
        if (exportedActions.size === 0) return false;

        const referencedActions = this.getStartActionNames(blockList);
        return [...referencedActions].some(actionName => exportedActions.has(actionName));
    },

    validateTwoPartForm() {
        const blockList = this.getBlockList();
        const exportedActions = this.getPhraseMakerActionNames(blockList);
        if (exportedActions.size < 2) return false;

        const referencedActions = this.getStartActionNames(blockList);
        let referencedParts = 0;
        exportedActions.forEach(actionName => {
            if (referencedActions.has(actionName)) {
                referencedParts++;
            }
        });

        return referencedParts >= 2;
    },

    getPhraseMakerActionNames(blockList) {
        const names = new Set();

        Object.values(blockList).forEach(block => {
            if (!block || block.trash || block.name !== "action") return;

            const actionName = this.getActionName(block, blockList);
            if (!actionName) return;

            if (this.actionContainsBlockNamed(block, blockList, ["playdrum"])) {
                names.add(actionName);
            }
        });

        return names;
    },

    countPhraseMakerDrumNotes() {
        const blockList = this.getBlockList();
        let count = 0;

        Object.values(blockList).forEach(block => {
            if (!block || block.trash || block.name !== "action") return;
            count += this.countBlocksInAction(block, blockList, ["playdrum"]);
        });

        return count;
    },

    countBlocksInAction(actionBlock, blockList, names) {
        const blockNames = new Set(names);
        const seen = new Set();
        let count = 0;

        const visit = blockId => {
            if (blockId === null || blockId === undefined || seen.has(blockId)) return;

            const block = blockList[blockId];
            if (!block || block.trash) return;

            seen.add(blockId);
            if (blockNames.has(block.name)) {
                count++;
            }

            (block.connections || []).forEach(visit);
        };

        visit(actionBlock.connections?.[2]);
        return count;
    },

    flowContainsBlockNamed(blockId, blockList, names) {
        const blockNames = new Set(names);
        let currentId = this.unwrapHiddenFlow(blockId, blockList);
        let guard = 0;

        while (currentId && guard < 100) {
            const block = blockList[currentId];
            if (!block || block.trash) return false;

            if (blockNames.has(block.name)) return true;

            currentId = this.getNextFlowId(block, blockList);
            guard++;
        }

        return false;
    },

    hasChangedPhraseDrums() {
        const starterDrums = new Set(["ride bell", "snare drum", "tom tom", "kick drum"]);
        const blockList = this.getBlockList();

        return Object.values(blockList).some(block => {
            if (!block || block.trash || block.name !== "drumname") return false;
            return block.value && !starterDrums.has(block.value);
        });
    },

    hasCreatedPhraseVariation() {
        const blockList = this.getBlockList();
        const phraseActions = this.getPhraseMakerActionNames(blockList);
        let phraseCalls = 0;
        this.getStartActionCounts(blockList).forEach((count, actionName) => {
            if (phraseActions.has(actionName)) phraseCalls += count;
        });

        return phraseActions.size > 2 || phraseCalls > 2;
    },

    actionContainsBlockNamed(actionBlock, blockList, names) {
        const blockNames = new Set(names);
        let currentId = this.unwrapHiddenFlow(actionBlock.connections?.[2], blockList);
        let guard = 0;

        while (currentId && guard < 100) {
            const block = blockList[currentId];
            if (!block || block.trash) return false;

            if (this.blockTreeContainsNamed(currentId, blockList, blockNames)) return true;

            currentId = this.getNextFlowId(block, blockList);
            guard++;
        }

        return false;
    },

    blockTreeContainsNamed(blockId, blockList, blockNames, seen = new Set()) {
        if (blockId === null || blockId === undefined || seen.has(blockId)) return false;

        const block = blockList[blockId];
        if (!block || block.trash) return false;

        seen.add(blockId);
        if (blockNames.has(block.name)) return true;

        return (block.connections || []).some(connectionId =>
            this.blockTreeContainsNamed(connectionId, blockList, blockNames, seen)
        );
    },

    getBlockList() {
        const activity = getActivity();
        return activity?.blocks?.blockList || {};
    },

    getNextFlowId(block, blockList) {
        if (!block?.connections?.length) return null;

        return this.unwrapHiddenFlow(block.connections[block.connections.length - 1], blockList);
    },

    unwrapHiddenFlow(blockId, blockList) {
        let currentId = blockId;
        let guard = 0;

        while (currentId && guard < 20) {
            const block = blockList[currentId];
            if (!block || block.trash || block.name !== "hidden") {
                return currentId;
            }

            currentId = block.connections?.[1];
            guard++;
        }

        return currentId || null;
    }
};

if (typeof module !== "undefined" && module.exports) {
    module.exports = { PracticeValidator };
}
