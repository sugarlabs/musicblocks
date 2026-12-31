# Guide to Programming with Music Blocks

Music Blocks is a programming environment for children interested in
music and graphics. It expands upon Turtle Blocks by adding a
collection of features relating to pitch and rhythm.

The [Turtle Blocks
guide](https://github.com/sugarlabs/musicblocks/blob/master/TurtleDocs/guide/README.md)
is a good place to start learning about the basics. In this guide, we
illustrate the musical features by walking the reader through numerous
examples.

The Music Blocks [basic documentation](../documentation/README.md) is
also a good resource.

And there is a short [Guide to Debugging](../Debugging.md) to help you
with your programming.

This guide details the many musical features of the language.

## <a name="TOC">TABLE OF CONTENTS</a>

1. [Getting Started](#1-getting-started)
2. [Making Sounds](#2-making-sounds)
    1. [Note Value Blocks](#21-note-value-blocks)
    2. [Pitch Blocks](#22-pitch-blocks)
    3. [Multiple pitches](#23-multiple-pitches)
    4. [Rests](#24-rests)
    5. [Drums](#25-drums)
3. [Programming with Music](#3-programming-with-music)
    1. [Actions](#31-actions)
    2. [Pitch Transformations](#32-pitch-transformations)
        1. [Step Pitch Block](#321-step-pitch-block)
        2. [Sharps and Flats](#322-sharps-and-flats)
        3. [Adjusting Transposition](#323-adjusting-transposition)
        4. [Summary of Pitch Movements](#324-summary-of-pitch-movements)
        5. [Set Key](#325-set-key)
        6. [Fixed and Movable Pitch Systems](#326-fixed-and-movable-pitch-systems)
        7. [Intervals](#327-intervals)
            1. [Absolute Intervals](#3271-absolute-intervals)
            2. [Ratio Intervals](#3272-ratio-intervals)
        8. [Chords](#328-chords)
        9. [Inversion](#329-inversion)
        10. [Converters](#3210-converters)
            1. [Y to Pitch](#32101-y-to-pitch)
            2. [Pitch converter](#32102-pitch-converter)
            3. [Number to Octave](#32103-number-to-octave)
            4. [Number to Pitch](#32104-number-to-pitch)
    3. [Note Value Transformations](#33-note-value-transformations)
        1. [Dotted Notes](#331-dotted-notes)
        2. [Speeding Up and Slowing Down Notes via Mathematical Operations](#332-speeding-up-and-slowing-down-notes-via-mathematical-operations)
        3. [Repeating Notes](#333-repeating-notes)
        4. [Swinging Notes and Tied Notes](#334-swinging-notes-and-tied-notes)
        5. [Beat](#335-beat)
        6. [Staccato and Slur Blocks](#336-staccato-and-slur)
        7. [Backwards](#337-backwards)
    4. [Other Transformations](#34-other-transformations)
        1. [Set Volume and Crescendo Blocks](#341-set-volume-and-crescendo)
        2. [Setting Instrument](#342-setting-instrument)
        3. [Setting Key and Mode](#343-setting-key-and-mode)
        4. [Vibrato, Tremelo, et al.](#344-vibrato-tremelo-et-al)
    5. [Voices](#35-voices)
    6. [Graphics](#36-adding-graphics)
    7. [Interactions](#37-interactions)
    8. [Ensemble](#38-ensemble)
    9. [Program Blocks](#39-program-blocks)
4. [Widgets](#4-widgets)
    1. [Monitoring Status](#41-monitoring-status)
    2. [Generating groups of Notes](#42-generating-chunks-of-notes)
        1. [The Phrase Maker](#421-the-phrase-maker)
        2. [The Rhythm Block](#422-the-rhythm-block)
        3. [Creating Tuplets](#423-creating-tuplets)
        4. [What is a Tuplet?](#424-what-is-a-tuplet)
        5. [Using Individual Notes](#425-using-individual-notes)
        6. [Using a Scale of Pitches](#426-using-a-scale-of-pitches)
        7. [LEGO Bricks Widget](#427-lego-bricks-widget)
    3. [Generating Rhythms (or How to Make a Drum Machine)](#43-generating-rhythms)
    4. [Musical Modes](#44-musical-modes)
    5. [Changing Meter](#45-meters)
    6. [The Pitch-Drum Matrix](#46-the-pitch-drum-matrix)
    7. [Exploring Musical Proportions](#47-exploring-musical-proportions)
    8. [Generating Arbitrary Pitches](#48-generating-arbitrary-pitches)
    9. [Changing Tempo](#49-changing-tempo)
    10. [Creating Custom Timbres](#410-custom-timbres)
    11. [The Music Keyboard](#411-the-music-keyboard)
    12. [Changing Temperament](#412-changing-temperament)
    13. [The Oscilloscope](#413-the-oscilloscope)
    14. [The Sampler](#414-the-sampler)
    15. [Arpeggio](#415-arpeggio)
5. [Beyond Music Blocks](#5-beyond-music-blocks)
    1. [LilyPond (or How to Generate Sheet Music)](#51-lilypond)
        1. [Recording Notation from a Program](#511-recording-notation-from-a-program)
    2. [Other Exports](#52-other-exports)
    3. [The JavaScript Editor](#53-the-javascript-editor)
6. [Appendix](#6-appendix)
    1. [Beginner Palette Tables](#61-beginner-palettes)
    2. [Advanced Palette Tables](#62-advanced-palettes)

Many of the examples given in the guide have links to code you can
run. Look for `RUN LIVE` links.

## <a name="#GETTING-STARTED">1. Getting Started</a>

[Back to Table of Contents](#table-of-contents) | [Next Section (2. Making Sounds)](#2-making-sounds)

Music Blocks is designed to run in a browser. Most of the development
has been done in Chrome, but it should also work in Firefox, Opera,
and some versions of Safari. You can run it from
[musicblocks.sugarlabs.org](https://musicblocks.sugarlabs.org), from
[github io](https://musicblocks.sugarlabs.org), or by
downloading a copy of the code and running a local copy directly from
the file system of your computer. (Note that when running locally, you
may have to use a local server to expose all of the features.)

This guide details the music-specific features of Music Blocks. You
may also be interested in the [Turtle Blocks
Guide](https://github.com/sugarlabs/turtleblocksjs/tree/master/guide),
which reviews many programming features common to both projects.

For more details on how to use Music Blocks, see [Using Music
Blocks](https://github.com/sugarlabs/musicblocks/tree/master/Docs/documentation).
For more details on how to use Turtle Blocks, see [Using Turtle Blocks
JS](https://github.com/sugarlabs/turtleblocksjs/tree/master/documentation).

## <a name="NOTES">2. Making Sounds</a>

[Previous Section (1. Getting Started)](#1-getting-started) | [Back to
Table of Contents](#table-of-contents) | [Next Section (3. Programming with
Music)](#3-programming-with-music)

Music Blocks incorporates many common elements of music, such as
[pitch](#22-pitch-blocks), [rhythm](#21-note-value-blocks),
[volume](#341-set-volume-and-crescendo), and, to some degree,
[timbre](#342-setting-instrument) and
[texture](#344-vibrato-tremelo-et-al).

### <a name="NOTE-VALUE">2.1 Note Value Blocks</a>

At the heart of Music Blocks is the _Note value_ block. The _Note
value_ block is a container for a [_Pitch_ block](#22-pitch-blocks) that
specifies the duration (note value) of the pitch.

![notes](./note1.svg "A single Note value block (top) and two consecutive Note valueblocks (bottom)")

At the top of the example above, a single (detached) _Note value_
block is shown. The `1/8` is value of the note, which is, in this
case, an eighth note.

At the bottom, two notes that are played consecutively are shown. They
are both `1/8` notes, making the duration of the entire sequence
`1/4`.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1726138873526815&run=True)

![notes](./note2.svg "A quarter note, a sixteenth note, and a half note Note value blocks")

In this example, different note values are shown. From top to bottom,
they are: `1/4` for an quarter note, `1/16` for a sixteenth note, and
`1/2` for a half note.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1726139143565736&run=True)

Note that any mathematical operations can be used as input to the
_Note value_.

![pie menu](./piemenu1.svg "A pie menu for selecting note values.")

As a convenience, a pie menu is used for selecting common note values.

![Rest Chart](../charts/NotationRestChart.svg "A chart of note values and their corresponding note value blocks")

Please refer to the above picture for a visual representation of note
values.

### <a name="PITCH">2.2 Pitch Blocks</a>

As we have seen, _Pitch_ blocks are used inside the
[_Note value_](#21-note-value-blocks) blocks. The _Pitch_ block specifies the
pitch name and pitch octave of a note that in combination determines
the frequency (and therefore pitch) at which the note is played.

![pitch block](./note3.svg "Specifying a pitch block's name and octave")

[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1733100820296221&run=True)

There are many systems you can use to specify a _pitch_ block's name
and octave. Some examples are shown above.

The top _Pitch_ block is specified using a _Solfege_ block (`Sol` in
`Octave 4`), which contains the notes `Do Re Me Fa Sol La Ti `.

The pitch of the next block is specified using a _Pitch-name_ block
(`G` in `Octave 4`), which contains the notes `C D E F G A B`.

The next block is specified using a _Scale-degree_ block (the `5th note`
in the scale, 'G', also in 'Octave 4'), `C == 1, D == 2, ...`. The
_Scale-Degree_ block has numbers like the _Number_ block, but also has
an accidental so that the user may play pitches outside a given key.

The next blocks is specified using a _Nth Modal Pitch_ block. This
block takes a number argument and turns it into the "nth pitch of
a given scale" with an index of 0 (i.e. C for C major is 0). Therefore
in order to get `G`, we input the number 4. The octave argument will
force the octave up or down; otherwise the user may just keep going up
or down in either direction to go through scalar pitches of any mode.

The next block is specified using a _Pitch-number_ block (the `7th
semitone` above `C` in `Octave 4` is `G`). The offset for the pitch
number can be modified using the _Set-pitch-number-offset_ block.

The pitch of the next block is specified using the _Hertz_ block in
conjunction with a _Number_ block (`392` Hertz is `G` in `Octave 4`),
which corresponds to the frequency of the sound made.

The octave is specified using a number block and is restricted to
whole numbers. In the case where the pitch name is specified by
frequency, the octave is ignored.The octave argument can also be
specified using a _Text_ block with values _current_, _previous_,
_next_ which does as 0, -1, 1 respectively.

The octave of the next block is specified using a _current_ text block
(`Sol` in `Octave 4`).

The octave of the next block is specified using a _previous_ text
block (`G` in `Octave 3`).

The octave of the last block is specified using a _next_ text block
(`G` in `Octave 5`).

Note that the pitch name can also be specified using a _Text_ block.

![pie menu](./piemenu2.svg "A pie menu for selecting pitch.")

As a convenience, a pie menu is used for selecting pitch, accidental,
and octave.

![Note Chart](../charts/KeyboardChart.svg "Note layout chart for keyboard")

![Mallet Chart](../charts/MalletChart.svg "Note layout chart for mallet")

Please refer to the above charts for a visual representation of where
notes are located on a keyboard or staff.

### <a name="MULTI-PITCH">2.3 Multiple Pitches</a>

![multiple pitch](./note4.svg "Playing multiple pitches in one note")

Multiple, simultaneous pitches can be specified by adding multiple
_Pitch_ blocks into a single _Note value_ block, like the above
example.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1725793652385126&run=True)

### <a name="RESTS">2.4 Rests</a>

![silence block](./silence.svg "Silence blocks create rests")

A rest of the specified note value duration can be constructed using a
_Silence_ block in place of a _Pitch_ block.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1725793737126028&run=True)

### <a name="DRUMS">2.5 Drums</a>

![drum](./drum1.svg "Using Drum Sample block")

Anywhere a _Pitch_ block can be used&mdash;e.g., inside of the matrix
or a _Note value_ block&mdash;a _Drum Sample_ block can also be used
instead. Currently there about two dozen different samples from which
to choose. The default drum is a kick drum.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1725793852737369&run=True)

![drums](./note5.svg "Multiple Drum Sample blocks in combinations")

Just as in the [multi-pitch](#23-multiple-pitches) example above, you
can use multiple _Drum_ blocks within a single _Note value_ blocks,
and combine them with _Pitch_ blocks as well.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1725793935277059&run=True)

## <a name="PROGRAMMING-WITH-MUSIC">3. Programming with Music</a>

[Previous Section (2. Making Sounds)](#2-making-sounds) | [Back to Table of
Contents](#table-of-contents) | [Next Section (4. Widgets)](#4-widgets)

This section of the guide discusses how to use chunks of notes to
program music. Note that you can program with chunks you create by
hand or use [_The Phrase Maker_](#42-generating-chunks-of-notes)
widget to help you get started.

### <a name="ACTIONS">3.1 Actions</a>

![action](./chunk-2.svg "working of action stack")

![action](./chunk-1.svg "using action inside Start block")

[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1725788353457649&run=True)

Every time you create a new _Action_ stack, Music Blocks creates a new
block specific to, and linked with, that stack. (The new block is
found at the top of the _Block_ palette, found on the left edge of the
screen.) Clicking on and running this block is the same as clicking on
your stack. By default, the new blocks are named `chunk`, `chunk1`,
`chunk2`... but you can rename them by editing the labels on the
_Action_ blocks.

An _Action_ block contains a sequence of actions that will only be
executed when the block is referred to by something else, such as a
start block. This is useful in orchestrating more complex programs of
music.

A _Start_ Block is an _Action_ that will automatically be executed once
the start button is pressed. This is where most of your programs will
begin at. There are many ways to _Run_ a program: you can click on
the _Run_ button at the upper-left corner of the screen to run the
music at a fast speed; you can click the _Run Slowly_ button to run it
slower (useful for debugging); and the _Step_ button can be used to
step through the program one block per button press.

In the example above, the _Action_ block named "chunk" is inside of a
_Start_ block, which means that when any of the start buttons is
pressed, the code inside the _Start_ block (the _Action_ block) will be
executed. You can add more chunks after this one inside the _Start_
block to execute them sequentially.

![action](./chunk-3.svg "usage of multiple`c action blocks")

![repeat action](./chunk-4.svg "usage of Repeat block")

You can [repeat](#333-repeating-notes) actions either by using
multiple _Action_ blocks or using a _Repeat_ block.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1725788849659637&run=True)

![multiple actions](./chunk-6.svg "multiple action stacks")

![mixing actions](./chunk-5.svg "mixing and matching chunks")

You can also mix and match actions. Here we play the _Action_ block with
name `chunk0`, followed by `chunk1` twice, and then `chunk0` again.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1725789807251793&run=True)

![actions](./chunk-8.svg "creating a song using actions")

![repeat](./chunk-7.svg "usage of Repeat block in a song")

A few more chunks and we can make a song. (Can you read the block
notation well enough to guess the outcome? Are you familiar with the
song we created?)
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1725791527821787&run=True)

### <a name="PITCH-TRANSFORMATION">3.2 Pitch Transformations</a>

There are many ways to transform pitch, rhythm, and other sonic qualities.

#### <a name="STEP-PITCH">3.2.1 Step Pitch Block</a>

![step pitch](./transform0.svg "Using the Step Pitch block")

The _Step Pitch_ block will move up or down notes in a scale from the
last played note. In the example above, _Step Pitch_ blocks are used
inside of _Repeat_ blocks to repeat the code `7` times, playing up and
down a scale. [RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1732586286359989&run=True)

![scalar step](./transform16.svg "Using the Scalar Step Up and Down blocks")

Another way to move up and down notes in a scale is to use the _Scalar
Step Up_ and _Scalar Step Down_ blocks. These blocks calculate the
number of half-steps to the next note in the current mode. (You can
read more about [Musical Modes](#44-musical-modes) below.) Note that
the _Mouse Pitch Number_ block returns the pitch number of the most
recent note played.

In this example, we are using the _Mode length_ block, which returns
the number of scalar steps in the current mode (7 for Major and Minor
modes). Note that the number of scalar steps depends on the current
EDO setting — modes in higher-EDO temperaments may have more steps.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1733192676935416&run=True)

#### <a name="SHARPS-AND-FLATS">3.2.2 Sharps And Flats</a>

![sharp and flat](./transform1.svg "Using Sharp and Flat blocks")

The _Accidental_ block can be wrapped around _Pitch_ blocks, _Note
value_ blocks, or chunks of notes inside of [_Action_](#31-actions)
blocks. A sharp will raise the pitch by one half step. A flat will
lower by one half step. In the example, on the left, just the _Pitch_
block `re` is lowered by one half step; on the right, both _Pitch_
blocks are raised by one half step. (You can also use a double-sharp
or double-flat accidental.) [RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1733231694757697&run=True)

##### Examples of Double-Sharp and Double-Flat Usage

Double-sharps (𝄪) and double-flats (𝄫) are used in certain keys and advanced compositions to preserve correct scale structure or harmonic context. Here are a few examples:

1. **G♯ Major Scale**
    - Notes: G♯, A♯, B♯, C♯, D♯, E♯, F𝄪
    - F𝄪 is used instead of G to keep the pattern of moving step by step through the musical alphabet (A to G).

2. **D♯ Major Scale**
    - Notes: D♯, E♯, F𝄪, G♯, A♯, B♯, C𝄪
    - C𝄪 is written instead of D so that the note names follow the correct sequence and each letter is used only once.

3. **F♭ Major Scale**
    - Notes: F♭, G♭, A♭, B𝄫, C♭, D♭, E♭
    - B𝄫 is used instead of A to preserve the proper spacing between scale steps.

4. **Béla Bartók’s Mikrokosmos No. 136 – "Whole-tone Scale"**
    - This piece uses double-flats to keep the note names in the right order, even if some notes sound the same as others.
    - Reference: [Mikrokosmos on Wikipedia](<https://en.wikipedia.org/wiki/Mikrokosmos_(Bart%C3%B3k)>)

#### <a name="ADJUST-TRANSPOSITION">3.2.3 Adjusting Transposition</a>

![transposition](./transform2.svg "Adjusting transpositions")

There are multiple ways to transpose a pitch: by semitone or scalar
steps or by a ratio. The _semitone-transposition_ block (above left)
can be used to make larger shifts in pitch in half-step units. A
positive number shifts the pitch up and a negative number shifts the
pitch down. The input must be a whole number. To shift up an entire
octave, transpose by `12` half-steps. `-12` will shift down an entire
octave.

The _Scalar-transposition_ block (above right) shifts a pitch based on
the current key and mode. For example, in `C Major`, a scalar
transposition of `1` would transpose `C` to `D` (even though it is a
transposition of `2` half steps). To transpose `E` to `F` is `1`
scalar step (or `1` half step). To shift an entire octave, scalar
transpose by the mode length up or down. (In major scales, the mode
length is `7`.) [RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1733306280056376&run=True)

![ratio transposition](../documentation/setratio_block.svg "raising by a fifth using transpose by ratio")

The _Transpose-by-ratio_ block shifts a pitch based on a ratio. For
example, a ratio of 2:1 would shift a pitch by an octave; a ratio of
3:2 would shift a pitch by a fifth. [RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1733307313746261&run=True)

As a convenience, a number of standard scalar transpositions are
provided: _Unison_, _Second_, _Third_, ..., _Seventh_, _Down third_,
and _Down sixth_, as well as a transposition for _Octave_.

![semitone transposition](./transform3.svg "raising an octave using semitone-transposition")

In the example above, we take the song we programmed previously and
raise it by one octave. [RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1733340896349788&run=True)

![cents](./50cent_block.svg "adding 50 cents to a pitch using the semitone-transposition")

A cent is a unit of measure for the ratio between two frequencies. A
semitone is defined as 100 cents. The frequency between two adjacent
pitches would be 50 cents. You can use the _Semitone transpose_ block
to shift a pitch by cents.

In the example above, G4 + 50 cents is 403Hz. (Recall that G4 is
392Hz and G#4 is 415Hz). [RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1733411391096443&run=True)

![cents by ratio](./50cents_by_ratio.svg "adding 50 cents to a pitch
using the ratio block")

You can also use the ratio block for cents, although the math is a bit
more complicated. [RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1733425512725578&run=True)

![register](./transform18.svg "The Register block")

The _Register_ block provides an easy way to modify the register
(octave) of the notes that follow it. In the example above it is first
used to bump the `Mi 4` note up by one octave and then to bump the
`Sol 4` note down by one octave. [RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1733426232664999&run=True)

#### <a name="PITCH-MOVEMENT">3.2.4 Summary of Pitch Movements</a>

| Representation | Pitch Movement | Properties                                                                                                     |
| -------------- | -------------- | -------------------------------------------------------------------------------------------------------------- |
| Scalar Step    | scalar         | 0=no change                                                                                                    |
|                |                | 1=next scalar pitch in current key and mode                                                                    |
|                |                | -1=previous scalar pitch in current key and mode                                                               |
|                |                | If the argument to scalar step is positive, it moves up the scale; if it is negative, it moves down the scale. |

| Music Blocks Code for Scalar Step                                                                                                                                                                                                                                 |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![scalar](./pitchmovement1.svg "scalar")                                                                                                                                                                                                                          |
| The example above demonstrates traveling up and down the major scale by moving an octave up from the starting note, do, one note at a time and then back down the same way. [RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1733440581953078&run=True) |

| Standard Notation with Scalar Step                                         |
| -------------------------------------------------------------------------- |
| ![scalar step up and down](./pitchmovement1.png "scalar step up and down") |

| Representation | Pitch Movement | Properties                                                                                                                    |
| -------------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Transposition  | semitone       | Creates shifts in pitch by half-steps                                                                                         |
|                |                | If the argument to transpose is positive, it will shift upwards in pitch; if it is negative, there will be a downwards shift. |
|                |                | There are 12 half-steps shifts per octave.                                                                                    |
|                |                | An argument of -12 will shift down one octave.                                                                                |
|                |                | An argument of zero will not change the pitch.                                                                                |

| Music Blocks Code with Scalar Transpose                                                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![Scalar transpose Block](./pitchmovement2.svg "Scalar transpose Block") <br> [RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1733441522669991&run=True) |

| Standard Notation for Scalar Transpose                                   |
| ------------------------------------------------------------------------ |
| ![semitone transposition](./pitchmovement2.png "semitone transposition") |

| Representation | Pitch Movement | Properties                                                                                                |
| -------------- | -------------- | --------------------------------------------------------------------------------------------------------- |
| Transposition  | Scalar         | Shifts the pitch based on the current key and mode                                                        |
|                |                | Each number represents a scalar step.                                                                     |
|                |                | Scalar transposition can transform your original key to a new key by counting the notes between the keys. |
|                |                | For example: Transposing C-D-E-F by 4 (fifth) will give us G-A-B-C                                        |
|                |                | To transpose an octave: shift by the mode length (7 in major scales) up or down.                          |

#### <a name="SET-KEY">3.2.5 Set Key</a>

The _Set key_ block is used to change both the mode and key of the
current scale. (The current scale is used to define the mapping of
Solfege [when set Movable Do = True] to notes and also the number of half steps take by the
_Scalar step_ block.) For example, by setting the key to C Major, the
scale is defined by starting at C (or Do) and applying the pattern of half
steps defined by a Major mode. In this case, the pattern of steps
skips past all of the sharps and flats. (On a piano, C Major is just
the white keys).

When using the _Set key_ block, the mode argument is used to define
the pattern of half steps and the key argument is used to define the
starting position of the pattern. For example, when mode = "major" and
key = "C", the pattern of half steps is 2 2 1 2 2 2 1 and the first
note in the scale from which the pattern is applied is "C".

| Set Key Example                             |
| ------------------------------------------- |
| ![set key](./setkey1.svg "set key example") |

Using the example above, one can modify the arguments to _Set key_ in
order to move up and down one octave in a scale. The example shows G
Major scale, which has an F#, but it could be used for any combination
of key and mode. [RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1662103714150464&run=True)

| Standard Notation for Set Key Example                          |
| -------------------------------------------------------------- |
| ![set key notation](./setkey2.png "Standard Notation Set Key") |

Various examples for Major modes are shown in the following table.

| Key | Mode  | Mode Pattern in Half Steps | Pitch Pattern             |
| --- | ----- | -------------------------- | ------------------------- |
| C   | Major | 2 2 1 2 2 2 1              | C, D, E, F, G, A, B, C    |
| G   | Major | 2 2 1 2 2 2 1              | G, A, B, C, D, E, F#, G   |
| D   | Major | 2 2 1 2 2 2 1              | D, E, F#, G, A, B, C#, D  |
| F   | Major | 2 2 1 2 2 2 1              | F, G, A, B♭, C, D, E, F   |
| B♭  | Major | 2 2 1 2 2 2 1              | B♭, C, D, E♭, F, G, A, B♭ |

The next table is the same sets of various keys (starting pitches),
but the mode is set to "Dorian" instead of Major.

| Key | Mode   | Mode Pattern in Half Steps | Pitch Pattern               |
| --- | ------ | -------------------------- | --------------------------- |
| C   | Dorian | 2 1 2 2 2 1 2              | C, D, E♭, F, G, A, B♭, C    |
| G   | Dorian | 2 1 2 2 2 1 2              | G, A, B♭, C, D, E, F, G     |
| D   | Dorian | 2 1 2 2 2 1 2              | D, E, F, G, A, B, C, D      |
| F   | Dorian | 2 1 2 2 2 1 2              | F, G, A♭, B♭, C, D, E♭, F   |
| B♭  | Dorian | 2 1 2 2 2 1 2              | B♭, C, D♭, E♭, F, G, A♭, B♭ |

This last table is the same set of keys as the above two tables, but
the mode is set to "Phrygian".

| Key | Mode     | Mode Pattern in Half Steps | Pitch Pattern                 |
| --- | -------- | -------------------------- | ----------------------------- |
| C   | Phrygian | 1 2 2 2 1 2 2              | C, D♭, E♭, F, G, A♭, B♭, C    |
| G   | Phrygian | 1 2 2 2 1 2 2              | G, A♭, B♭, C, D, E♭, F, G     |
| D   | Phrygian | 1 2 2 2 1 2 2              | D, E♭, F, G, A, B♭, C, D      |
| F   | Phrygian | 1 2 2 2 1 2 2              | F, G♭, A♭, B♭, C, D♭, E♭, F   |
| B♭  | Phrygian | 1 2 2 2 1 2 2              | B♭, C♭, D♭, E♭, F, G♭, A♭, B♭ |

Notice how in all the examples, the sets with the same mode results in
the same "Mode Pattern of Half Steps", but the resultant "Pitch
Pattern" is different. Also, notice how G Dorian and F Major have the
same set of pitches in "Pitch Pattern" (they both have B♭ and no other
sharps or flats). C Dorian, D Phrygian, and B♭ Major all have the same
set of pitches as well (all three have B♭ and E♭).

If these lists were expanded further, there would be many more such
examples. These are because these modes (Major, Dorian, and Phrygian)
all have essentially the same modal pattern; the starting point is
just shifted slightly for each: Dorian could be thought of starting
from the second scale degree of Major and Phrygian from the third, for
example. Not all modes have this relationship to Major. The ones that
do are: Ionian (Major), Dorian, Phrygian, Lydian, Mixolydian, Aeolian
(Minor), and Locrian.

**Set Key & Scalar Step**

The _Set key_ block is used to select a subset of notes in the given
temperament. (By default, Music Blocks uses equal temperament of 12
equal divisions of the octave. The key and mode determine which of
these notes will be used.)

**Set Key & Movable Do**

The _Set Key_ block will change the key and mode of the mapping
between solfege, e.g., `Do`, `Re`, `Mi`, to note names, e.g., `F#`,
`G#`, `A#`, when in F# Major. It only impacts the mapping of solfege
when the _movable Do_ block is set to True.

You can find the _Set key_ block on the _Intervals_ palette.

| Music Blocks for Set Key and Movable Do                                                                                                                         |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![scalar transposition](./pitchmovement3.svg "scalar transposition") <br> [RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1733441522669991&run=True) |

| Standard Notation for Set Key and Movable Do                         |
| -------------------------------------------------------------------- |
| ![scalar transposition](./pitchmovement3.png "scalar transposition") |

| Representation | Pitch Movement | Properties                                                                                                                        |
| -------------- | -------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Scale Degree   | Scalar         | The key block sets the key and mode.                                                                                              |
|                |                | The scale degree blocks indicate which position the pitch is taking in the scale relative to the tonic which is "scale degree 1". |

| Music Blocks Code with Scale Degrees 1-5                                                                                                        |
| ----------------------------------------------------------------------------------------------------------------------------------------------- |
| ![scale degree](./pitchmovement4.svg "scale degree") <br> [RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1733480662614787&run=True) |

| Standard Notation for Scale Degrees 1-5              |
| ---------------------------------------------------- |
| ![scale degree](./pitchmovement4.png "scale degree") |

| Representation | Pitch Movement                 | Properties                                                                                              |
| -------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------- |
| Movable “Do”   | Advanced transposition by mode | Movable Do in combination with the Scale/Mode blocks will transpose sections of music in a nuanced way. |
|                |                                | The Set-key block allows you to change both the mode and key of how solfege is mapped to the notes.     |
|                |                                | For example, in C major - Do is C, Re is D, Mi is E, etc.                                               |
|                |                                | In F major - Do is F, Re is G, Mi is A                                                                  |

| Music Blocks Code with Set Key and Movable Do                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------- |
| ![movable do](./pitchmovement5.svg "movable do") <br> [RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1733481433887068&run=True) |

| Standard Notation Code for Set Key and Movable Do |
| ------------------------------------------------- |
| ![movable do](./pitchmovement5.png "movable do")  |

| Representation | Pitch Movement                 | Properties                                                                                                                                           |
| -------------- | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Movable “Do”   | Advanced transposition by mode | You also have the option of changing the mode to Minor, Major, Chromatic, and many other exotic modes like hirajoshi, as shown in the example below. |

| Music Blocks for Set Key and Scalar Step                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------- |
| ![movable do](./pitchmovement6.svg "movable do") <br> [RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1733487475028348&run=True) |

| Standard Notation with Set Key and Scalar Step   |
| ------------------------------------------------ |
| ![movable do](./pitchmovement6.png "movable do") |

#### <a name="FIXED-AND-MOVABLE-PITCH-SYSTEMS">3.2.6 Fixed and Movable Pitch Systems</a>

Music Blocks allows users to express and explore musical ideas in a
variety of different systems. The main systems of expression are fixed
and movable.

**Fixed and Movable Systems**

Fixed pitch systems represent pitches in an absolute way. Pitches in a
fixed system do not change, regardless of a tonal context (such as key
or mode). Movable systems, on the other hand, represent pitches in a
relative way based on their tonal context.

An example of a fixed system is Alphabet Notation. Pitches are
expressed as `A`, `B`, `C`, `D`, `E`, `F`, and `G`. Regardless of
whether the key is C major or G minor, the pitch of `G` is the
same. In Alphabet Notation, pitches are the same ("fixed") regardless
of the context.

![Alphabet Fixed
 System](./systems-alphabet.svg "Alphabet (Fixed) System")

An example of a movable system is Scale Degree. Pitches are expressed
as `1`, `2`, `3`, `4`, `5`, `6`, and `7`. For C major, these pitches
are `C`, `D`, `E`, `F`, `G`, `A`, and `B`. For G (natural) minor,
these pitches are `G`, `A`, `B♭`, `C`, `D`, `E♭`, and `F`. For D
dorian, these pitches are `D`, `E`, `F`, `G`, `A`, `B`, and `C`. In
all three examples, the pitches are determined by the tonal context.

![Scale Degree Movable
 System](./systems-scale-degree.svg "Scale Degree (Movable) System")

Solfege is an example of a system that can be either fixed or movable;
it can either be a fixed system (Fixed Solfege) or a movable system
(Movable Solfege).

Fixed Solfege works like the alphabet system; `La` is `A`, `Ti` is
`B`, `Do` is `C`, etc. Context does not affect the sounding
pitch. Movable Solfege works like the Scale Degree system; for any
major, `Do` is 1st scale degree, `Re` is 2nd, `Mi` is 3rd, `Fa` is
4th, etc. Hence, in Movable Solfege in the key of G (natural) minor,
`Do` is `G`, `Re` is `A`, et al.

![Movable Solfege
 System](./systems-movable-solfege.svg "Movable Solfege System")

Music Blocks users can create and preview code in both Fixed Solfege
and Movable Solfege. Teachers and learners may use either system (or
both) to express their musical ideas as well as deepen their
understanding of music.

**Using Tonal Context with Movable Systems**

For movable systems an important point of context is its key and
mode. For "C Major", the key is "C" and the mode is "Major" (also
called Ionian). Key and mode are important as they define the tonal
framework, i.e., which pitches are "in" and which are "out". It also
defines the function of the pitches within the framework. This is why
for scale degrees `1`, `2`, `3`, `4`, and `5`, the expected result for
C major is `C`, `D`, `E`, `F`, and `G` (skipping any sharps/flats),
while those same scale degrees for D major are `D`, `E`, `F#`, `G`,
and `A`. The set of pitches that make up C major have no sharps or
flats, so they are skipped. D major has two sharps, `F#` and `C#`. The
`F#` is the 3rd scale degree for D major.

Scale Degree with _Set Key_ is a very powerful tool for expression. It
is also very common in music pedagogy. However, because the number
values 1-7 are hard wired into this system, it is a tool that works
best to express seven-pitch tonal frameworks (e.g. major, minor, and
other common seven pitch scales). For musical ideas where a more
purely mathematical form of expression is required, Music Blocks
offers the user the _nth Modal Pitch_ block.

_nth Modal Pitch_ is similar to _Scale Degree_ in that it is a movable
system that uses numbers to express pitches. However, unlike _Scale
Degree_, _nth Modal Pitch_ starts at `0`, allows for negative
numbers, and is not restricted to a seven-pitch tonal framework. `0`
is the first pitch of the mode, `1` is the next pitch, `2` is the
pitch above that, etc. `-1` is the pitch before the first pitch of
the mode. This tool is especially helpful for expressing a musical
idea that requires computation as you can run computations directly
on the number value. It is also helpful if you are, for example,
creating music in a whole tone (six note) pitch space. In the case of
_Set Key_ set to "whole tone", `6` would be the octave above.

**Pitch Number, MIDI, and Set Pitch Number Offset**

_Pitch Number_ is similar to _nth Modal Pitch_ in that it is a
zero-based, mathematical system to express pitches. However, unlike
_nth Modal Pitch_, _Pitch Number_ disregards any tonal framework. It
is also chromatic by default, meaning that its pitch space includes
the sharp/flat pitches (black keys on piano) as well as the natural
pitches (white keys on piano). By default, middle C (C_4) is `0`. The
C major scale in the 4th octave is `0`, `2`, `4`, `5`, `7`, `9`, and
`11`. `12` is the C an octave above middle C (C_5). This system is
useful mathematically, but because it disregards key, it is difficult
to control when creating music. That being said, fretted instruments
such as ukulele and guitar use this system to express pitch, so it is
a good system for expressing how these instruments work.

MIDI also uses a similar system to _Pitch Number_ to express pitches,
but the 0 is offset from Music Blocks' default. In order to change the
sounding pitch of `0` for _Pitch Number_, use _set pitch number
offset_. This makes _Pitch Number_ blocks behave as a relative system
as it transposes the pitches up or down accordingly (but has no effect
on key).

**Two Subsystems for Movable**

For Movable Do, there exists yet two more systems. One system, which
we call `Movable=Do`, allows the user to express solfege syllables in
relation to the Major mode. Therefore, if a user were to specify A
minor, then La would be A, the first scale degree in A Minor. The
other system, which we call `Movable=La` allows the user to express
solfege in relation to the particular mode specified. Therefore, if a
user were to specify A Minor, then Do would be A. _Scale Degree_ works
like `Movable=La` by default such that `1` is always the first pitch
of a given mode.

Because some users may want to explicitly spell out all of the pitches
regardless of the chosen key, we allow them to use Scale Degree with
the _Movable Do_ block (remember, Scale Degree works like Movable=La
by default). Please see [this
code](../../examples/2-spelling-systems-for-Scale-Degree.html)
as an example.

The following chart describes the behavior of different blocks
depending on whether or not a _Movable Do_ block is present.

| Block(s)                    | Fixed or Movable? (Do or La?)           | Set Key Transformation?                                                                 |
| --------------------------- | --------------------------------------- | --------------------------------------------------------------------------------------- |
| Alphabet Pitch              | Fixed                                   | No effect.                                                                              |
| Solfege                     | Fixed by default                        | No effect.                                                                              |
| Solfege and Movable=Do      | Specified via "movable" block set to Do | Yes.                                                                                    |
| Solfege and Movable=La      | Specified via "movable" block set to La | Yes. Works like Scale Degree.                                                           |
| n^th modal pitch            | Movable                                 | Yes. Good for modes of any length.                                                      |
| Scale Degree                | Movable                                 | Yes. Most useful for 7 note systems. Works just like Movable=La for Solfege by default. |
| Scale Degree and Movable=Do | Movable                                 | Yes. When preceded by Movable=Do, the user can be explicit in their spelling.           |
| Scalar Step                 | Movable                                 | Yes. Navigates up/down within _nth modal pitch_ space.                                  |
| Scalar Interval             | Movable                                 | Yes. Adds above/under within _nth modal pitch_ space.                                   |
| Scalar Inversion            | Movable                                 | Yes. Inversion around a specified axis within _nth modal pitch_ space.                  |
| Pitch Number                | Movable                                 | No effect. Pitches can be transformed via Set Pitch Number Offset.                      |

**Illustrative example:**

The following example demonstrates how the Scale Degree functionality
combines math and musical modifiers. When combining numbers and
accidentals, it recreates the same functionality as the _Scale Degree_
block.

![Scale Degree Improv Example](./scale-degree-improv.svg "Scale Degree Improv")

[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1675577999425474&run=True)

#### <a name="INTERVALS">3.2.7 Intervals</a>

![interval](./transform9.svg "Scalar interval block")

[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1726142617030713&run=True)

The _Scalar interval_ block calculates a relative interval based on
the current mode, skipping all notes outside of the mode. For example,
a _fifth_, and adds the additional pitches to a note's playback. In
the figure, we add `La` to `Re` and `Ti` to `Mi`.

As a convenience, a number of standard scalar intervals are provided
on the _Intervals_ palette: _Unison_, _Second_, _Third_, ...,
_Seventh_, _Down third_, and _Down sixth_.

The _Scalar interval measure_ block can be used to measure the number
of scalar steps between two pitched.

#### <a name= "ABSOLUTE-INTERVALS">3.2.7.1 Absolute Intervals</a>

Absolute (or semitone) intervals are based on half-steps.

![intervals](./transform14.svg "Using absolute intervals")

[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1726143428513328&run=True)

The _Augmented_ block calculates an absolute interval (in half-steps),
e.g., an augmented fifth, and adds the additional pitches to a
note. Similarly, the _Minor_ block calculates an absolute interval,
e.g., a minor third. Other absolute intervals include _Perfect_,
_Diminished_, and _Major_.

In the augmented fifth example above, a chord of `D5` and `A5` are
played, followed by a chord of `E5` and `C5`. In the minor third
example, which includes a shift of one octave, first a chord of `D5`
and `F5` is played, followed by chord of `E5` and `G6`.

As a convenience, a number of standard absolute intervals are provided
on the _Intervals_ palette: _Major 2_, _Minor 3_, _Perfect 4_,
_Augmented 6_, _Diminished 8_, et al.

The _Doubly_ block can be used to create a double augmentation or
double diminishment.

The _semitone interval measure_ block can be used to measure the
number of half-steps between two pitches.

#### <a name= "RATIO-INTERVALS">3.2.7.2 Ratio Intervals</a>

Another way to think about intervals is in terms of ratios. For
example, a ratio of 2:1 would be an octave shift up; 1:2 would be an
octave shift down; 3/2 would be a fifth.

![ratio interval](../documentation/ratiointerval_block.svg "Ratio Interval example")

[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1726144197873608&run=True)

The _Ratio Interval_ block lets you generate an interval based on a
ratio.

#### <a name= "CHORDS">3.2.8 Chords</a>

A chord is a group of notes that are played together (often used for
harmony in music). There are triads (three notes), tetrachords (four
notes), and even five-, six-, and seven-note chords.

The _Chord_ block builds a chord from a base note. [RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1733533569615271&run=True)

![chord](../documentation/chordinterval_block.svg "Chord Block")

We support many basic chords:

|   chord    | intervals |        example        |
| :--------: | :-------: | :-------------------: |
|   major    |   1 4 7   |   C major C - E - G   |
|   minor    |   1 3 7   |  C minor C - E♭ - G   |
| dominant 7 | 1 4 7 10  |   C7 C - E - G - B♭   |
|  minor 7   | 1 3 7 10  | Cmin7 C - E♭ - G - B♭ |
|  major 7   | 1 4 7 11  |  Cmaj7 C - E - G - B  |

The _Arpeggio_ block also builds a chord from a base note, but rather
than playing all of the pitches at once, each pitch is played in
sequence.

![arpeggio](../documentation/arpeggio_block.svg "Arpeggio Block")

In the example above, since the Major chord intervals are 1 4 7, the
notes played are do, mi, sol, sol, ti, mi. [RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1733828377963278&run=True)

#### <a name= "INVERSION">3.2.9 Inversion</a>

The _Invert_ block will rotate a series of notes around a target
note. There are three different modes of the _Invert_ block: _even_,
_odd_, and _scalar_. In _even_ and _odd_ modes, the rotation is based
on half-steps. In _even_ and _scalar_ mode, the point of rotation is
the given note. In _odd_ mode, the point of rotation is shifted up by
a `1/4` step, enabling rotation around a point between two notes. In
"scalar" mode, the scalar interval is preserved around the point of
rotation.

![inversion](./transform13.svg "inversion")

[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1726144415115588&run=True)

NOTE: The initial `C5` pitch (as a half note) remains unchanged (in
all of the examples) as it is outside of the invert block.

The above example code has an _even_ inversion for two notes `F5` and
`D5` around the reference pitch of `C5`. We would expect the following
results:

**Even inversion**

| Starting pitch |  Distance from `C5`  | Inverse distance from `C5` | Ending pitch |
| :------------: | :------------------: | :------------------------: | :----------: |
|      `F5`      | 5 half steps _above_ |    5 half steps _below_    |     `G4`     |
|      `D5`      | 2 half steps _above_ |    2 half steps _below_    |    `B♭4`     |

This operation can also be visualized on a pitch clock. The arrows on
the following diagram point from the starting pitch, around the axis
of the reference pitch, to its destination ending pitch.

![even invert](./even-invert-chart.svg "even invert chart")

In standard notation the result of this _even_ inversion operation is
depicted in the second measure of the following example. The first
measure is the original reference.

![even invert](./invert-even.png "even invert example")

Underneath the _even_ inversion in the example code is an _odd_
inversion for the same two notes of `F5` and `D5` around the same
reference pitch of `C5`. We would expect the following results:

**Odd inversion**

| Starting pitch | Distance from midway-point between `C5` and `C♯5` | Inverse distance from midway-point between `C5` and `C♯5` | Ending pitch |
| :------------: | :-----------------------------------------------: | :-------------------------------------------------------: | :----------: |
|      `F5`      |              4.5 half steps _above_               |                  4.5 half steps _below_                   |    `A♭4`     |
|      `D5`      |              1.5 half steps _below_               |                  1.5 half steps _above_                   |     `B4`     |

This operation can be visualized on a pitch clock similar to _even_
inversion except offset in-between `C5` and `C♯5` (i.e. quarter step
_above_ `C5`).

![odd invert](./odd-invert-chart.svg "odd invert chart")

In standard notation the result of this _odd_ inversion operation is
depicted in second measure of the following example. The first measure
is the original reference. NOTE: The `C5` pitch remains unchanged as
it is not operated upon in the example block code (above). If it were
contained in the operation it would be changed to `C♯5` (i.e. `C5` is
0.5 half steps _below_ the axis of rotation, so the result of an
inversion around `C5` and `odd` would be 0.5 half steps _above_ the
axis of rotation).

![odd invert](./invert-odd.png "odd invert example")

**Scalar inversion**

Underneath the _even_ and _odd_ inversion blocks in the example code
is an inversion block set to _scalar_. We would expect the following
results:

| Starting pitch | Scalar distance from `C5` (in steps) | Inverse scalar distance from `C5` (in steps) | Ending pitch |
| :------------: | :----------------------------------: | :------------------------------------------: | :----------: |
|      `F5`      |  3 above (C5 --> D5 --> E5 --> F5)   |      3 below (C5 --> B4 --> A4 --> G4)       |     `G4`     |
|      `D5`      |         1 above (C5 --> D5)          |             1 below (C5 --> B4)              |     `B4`     |

This operation can be visualized on a pitch clock similar to _odd_ and
_even_ except that all non-scalar pitches (i.e. pitches outside the
chosen key) are skipped. NOTE: The scalar pitches are shown in bold in
the following pitch clock diagram.

![scalar invert](./scalar-invert-chart.svg "scalar invert chart")

In standard notation the result of _scalar_ inversion operation is
depicted in the second measure of the following example. The first
measure is the original reference.

![scalar invert](./invert-scalar.png "scalar invert example")

In the _invert (even)_ example above, notes are inverted around `C5`.
In the _invert (odd)_ example, notes are inverted around a point
midway between `C5` and `C♯5`. In the _invert (scalar)_ example,
notes are inverted around `C5`, by scalar steps rather than
half-steps.

#### <a name="CONVERTERS">3.2.10 Converters</a>

Converters are used to transform one form of inputs into other, more
usable form of outputs. This section of the guide will talk about the
various conversion options Music Blocks has to offer.

Generalized shape of a converter is:

![converter](../documentation/number2pitch_block.svg "Generalized converter")

where the right argument is converted accordingly, and output is
received on the left side.

**Note:** Before an introduction of the different types of converters,
a little introduction on Y staff in Music Blocks. Staff is a set of
horizontal lines and spaces and different positions along Y axis
represents different notes. [C, D, E, F, G, A, B]

![staff](treble.svg "Treble clef staff")

#### <a name="y-to-pitch">3.2.10.1 Y to Pitch</a>

![y pos](../documentation/ytopitch_block.svg "Y to Pitch converter")

This converter takes input in the form of a number that represents
Staff Y position in pixels, and processes the value such that it can
be used with certain pitch blocks (pitch number, nth modal pitch,
pitch) to produce notes corresponding to given Staff Y position as an
argument.

Additionally, the block can be plugged into a print block to view the
converted note value.

#### <a name="pitch-converter">3.2.10.2 Pitch converter</a>

![pitch converter](../documentation/outputtools_block.svg "Pitch converter block")

Pitch converter offers a range of options through a pie-menu based
interface and it can potentially convert or extract info out of the
current playing pitch using the current pitch block as an input. It
can also take custom input in form or solfege, hertz, pitch number
etc.

All these options are provided in the form of a pie-menu which can be
accessed simply by clicking on the converter.

![pitch converter](./pitchconverter.svg "Pitch converter block")

Below explained is the utility of every conversion option:

#### **0. Alphabet:**

Prints the alphabet data of the note being played e.g A, B, C, D, E,
F, G, including accidentals.

#### **1. Alphabet Class:**

Prints the alphabet data of the note being played e.g A, B, C, D, E,
F, G. It doesn't print any info regarding accidentals.

#### **2. Solfege Syllable:**

Similar to Alphabet class, returns the data in form of solfege e.g do,
re, mi. It too, gives no info regarding accidentals.

#### **3. Pitch Class:**

Returns a number between 0 to 11, corresponding to the note played,
where C is 0 and B is 11. Each increase in the number signifies an
increase by one semitone.

#### **4. Pitch Number:**

Value of the pitch of the note currently being played. It is different
from Pitch class in the way that it can go below 0 and above 11
depending upon the octave.

#### **5. Pitch in Hertz:**

Returns the value in hertz of the pitch of the note being currently
played.

#### **6. Scalar Class:**

Returns a number between 1-7 corresponding to the scale degree of the
note being played, with reference to the chosen mode. Provides no info
regarding accidentals.

#### **7. Scale Degree:**

Intuitively, returns the scale degree of the note being played with
reference to the chosen mode. It can also be thought of as Scalar
class with accidentals.

#### **8. N^th Degree:**

Zero-based index of the degree of note being played in the chosen
mode.

#### **9. Staff Y:**

Returns the Y staff position of the note being played according to
staff dimensions. It takes into account only the alphabet class, no
accidental info is processed.

#### <a name="number-2-octave">3.2.10.3 Number to Octave </a>

![pitch converter](../documentation/number2octave_block.svg "Y to Pitch converter")

This converter takes a numeric value which denotes pitch number and
returns the octave corresponding to that pitch number.

#### <a name="number-2-pitch">3.2.10.4 Number to Pitch</a>

![pitch converter](../documentation/number2pitch_block.svg "Y to Pitch converter")

This converter takes a numeric value which denotes pitch number and
returns the pitch name corresponding to that pitch number. No octave
is inferred.

| Converter Name   | Description                                                                                     |
| ---------------- | ----------------------------------------------------------------------------------------------- |
| alphabet         | Converts pitch to letter (as defined above). G maps to G. G♯ maps to G#.                        |
| alphabet class   | Converts pitch to letter (as defined above). G maps to G. G♯ also maps to G.                    |
| solfege syllable | Converts pitch to solfege (as defined above). G maps to sol.                                    |
| solfege class    | Converts pitch to solfege class (as defined above). G maps to sol. G♯ maps to sol.              |
| pitch class      | Converts pitch to pitch class (as defined above). G maps to 7.                                  |
| scalar class     | Converts pitch to scalar class (as defined above). G maps to 5.                                 |
| scale degree     | Converts pitch to scale degree (as defined above). G maps to 5.                                 |
| nth degree       | Converts pitch to nth degree (as defined above). G maps to 4.                                   |
| staff y          | Maps the current pitch to a y value that corresponds to a position on the staff. G4 maps to 50. |
| pitch number     | Converts pitch to pitch number (as defined above). G maps to 7.                                 |
| pitch in hertz   | Converts pitch to hertz. G4 maps to 392Hz.                                                      |
| pitch to color   | Converts pitch to a color value (0-100). C maps to 0, G maps to 58.3, etc.                      |
| pitch to shade   | Converts the octave value of the current pitch to a shade. Octave 4 maps to 50.                 |

### <a name="NOTE-VALUE-TRANSFORMATION">3.3 Note Value Transformations</a>

#### <a name="DOTTED">3.3.1 Dotted Notes</a>

![dot](./transform4.svg "Creating dotted notes using the Dot block")

You can "dot" notes using the _Dot_ block. A dotted note extends the
rhythmic duration of a note by 50%. E.g., a dotted quarter note will
play for `3/8` `(i.e. 1/4 + 1/8)` of a beat. A dotted eighth note will
play for `3/16` `(i.e. 1/8 + 1/16)` of a beat. A double dot extends
the duration by `75%` `(i.e. 50% + [50% of 50%])`. For example, a
double-dotted quarter note will play for `7/16` `(i.e. 1/4 + 1/8 +
1/16)` of a beat (which is the same as `4/16 + 2/16 + 1/16 =
7/16`).
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1733856425527606&run=True)

The dot block is useful as an expression of musical rhythm--it is
convenient and helps to organize musical ideas (e.g. many melodies use
dots as the basis of their rhythmic motifs), however you can achieve
the same rhythmic result as dot by putting the calculation directly
into note value as well. For example, indicating `3/8` instead of
`1/4` will result in a dotted quarter note.

The chart below shows two common examples, dotted quarter and dotted
eighth, and how to achieve them with either the dot block or by direct
calculation into a note's note value.

![dotted note](../charts/DotsChart.svg "using dotted notes")

#### <a name="MULTIPLY-AND-DIVIDE">3.3.2 Speeding Up and Slowing Down Notes via Mathematical Operations</a>

![duration](./transform5.svg "Changing note duration for a note or notes")

You can also multiply (or divide) the note value, which will change
the duration of the notes by changing their note values. Multiplying
the note value of an `1/8` note by `1/2` is the equivalent of playing
a `1/16` note (i.e. `1/2 * 1/8 = 1/16`) . Multiplying the note value
of an `1/8` note by `2/1` (which has the effect of dividing by `1/2`)
will result in the equivalent of a `1/4` note.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1733894227395433&run=True)

![drums](./drum4.svg "speeding up drum beats over time")

In the above example, the sequence of [drum](#25-drums) note values is
decreased over time, at each repetition.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1523106271018484&run=True)

#### <a name="REPETITION">3.3.3 Repeating Notes</a>

![repeat](./transform6.svg "repeating notes")

There are several ways to repeat notes. The _Repeat_ block will play a
sequence of notes multiple times; the _Duplicate_ block will repeat each
note in a sequence.

In the example, on the left, the result would be `Sol, Re, Sol, Sol,
Re, Sol, Sol, Re, Sol, Sol, Re, Sol`; on the right the result would be
`Sol, Sol, Sol, Sol, Re, Re, Re, Re, Sol, Sol, Sol, Sol`.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1725794018017026&run=True)

#### <a name="SWINGING">3.3.4 Swinging Notes and Tied Notes</a>

![swing](./transform7.svg "swinging notes and tied notes")

[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1725867425283695&run=True)

The _Swing_ block works on pairs of notes (specified by note value),
adding some duration (specified by swing value) to the first note and
taking the same amount from the second note. Notes that do not match
note value are unchanged.

In the example, `fa4` would be played as a `1/6` note and `sol4` would
be played as a `1/12` note (`1/8 + 1/24 === 1/6` and `1/8 - 1/24 ===
1/12`). Observe that the total duration of the pair of notes is
unchanged.

Tie also works on pairs of notes, combining them into one note. (The
notes must be identical in pitch, but can vary in rhythm.)

![ties](../charts/TiesChart.svg "using notes with ties")

#### <a name="BEAT">3.3.5 Beat</a>

The beat of the music is determined by the _Meter_ block (by default,
it is set to 4:4).

The _Pickup_ block can be used to accommodate any notes that come in
before the beat.

![meter](./beat1.svg "meter and pickup")

The Beat count block is the number of the current beat, eg 1, 2, 3, or 4.
In the figure, it is used to take an action on the first beat of each measure.

![beat count](../documentation/beatvalue_block.svg "beat count")

The Measure count block returns the current measure.

![measure count](../documentation/measurevalue_block.svg "measure count")

Specifying beat is useful in that you can have the character of a note
vary depending upon the beat. In the example below, the volume of
notes on Beat `1` and Beat `3` are increased, while the volume of off
beats is decreased.

![on beat](./beat2.svg "on-beat-do")

The _On-Beat-Do_ and _Off-Beat-Do_ blocks let you specify actions to
take on specific beats. (Note that the action is run before any blocks
inside the note block associated with the beat are run.)

More examples can be found in the [Graphics](#36-adding-graphics)
section below.

#### <a name="BEAT-TRANSFORMATIONS">3.3.6 Staccato and Slur</a>

![slur](./transform17.svg "Staccato, and Slur blocks")

The _Staccato_ block shortens the length of the actual
note&mdash;making them tighter bursts&mdash;while maintaining the
specified rhythmic value of the notes.

The _Slur_ block lengthens the sustain of notes&mdash;running longer than
the noted duration and blending it into the next note&mdash;while
maintaining the specified rhythmic value of the notes.

[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1725868210212676&run=True)

#### <a name="BACKWARDS">3.3.7 Backwards</a>

![backwards](./transform11.svg "Backward block")

The _Backward_ block will play the contained notes in reverse order
(retrograde). In the example above, the notes in `chunk` are played as
`Sol`, `Ti`, `La`, `Sol`, i.e., from the bottom to the top of the
stack.

An example from Bach is provided. In the example, there are two
voices, one which plays the composition forward and one that plays the
same composition backward.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1522885752309944&run=True)

Note that all of the blocks inside a _Backward_ block are reverse, so
use this feature with caution if you include logic intermixed with
notes.

### <a name="OTHER-TRANSFORMATION">3.4 Other Transformations</a>

#### <a name="VOLUME-TRANSFORMATIONS">3.4.1 Set Volume and Crescendo</a>

![volume](./transform8.svg "Set master volume, set synth volume, set relative volume, crescendo")

The _Set master volume_ block will change the master volume. The
default is `50`; the range is `0` (silence) to `100` (full volume).

The _Set synth volume_ block will change the volume of a particular
synth, e.g., `violin`, `snare drum`, etc. The default volume is `50`;
the range is `0` (silence) to `100` (full volume). In the example, the
_synth name_ block is used to select the current synth.

As a convenience, a number of standard volume blocks are provided:
from loudest to quietest, there is _fff_, _ff_ _f_, _mf_, _mp_, _p_,
_pp_, and _ppp_. In musical terms "f" means "forte" or loud, "p" means
"piano" or soft, and "m" means "mezzo" or middle.

The _Set Relative Volume_ block modifies the clamped note's volume
according to the input value of the block in an added (or subtracted
when negative) percentage with respect to the original volume. For
example, `100` would mean doubling the current volume.

The _Crescendo_ block will increase (or decrease) the volume of the
contained notes by a specified amount for every note played. For
example, if you have 3 notes in sequence contained in a _Crescendo_
block with a value of `5`, the final note will be at 15% more
than the original value for volume.

[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1725868641106995&run=True)

NOTE: The _Crescendo_ block does not alter the volume of a note as it
is being played. Music Blocks does not yet have this functionality.

#### <a name= "SETTINGVOICE">3.4.2 Setting Instrument</a>

![set voice](./transform12.svg "setting voice and keys using Set Voice block")

The default instrument is an electronic synthesizer, so by default,
that is the instrument used when playing notes. You can override this
default for a group of notes by using the _Set Instrument_ block. It
will select an [instrument](#342-setting-instrument) for the
synthesizer for any contained blocks, e.g., violin.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1725869548034418&run=True)

![default voice](../documentation/setdefaultinstrument_block.svg "Set Default Instrument")

You can also override the default using the _Set default instrument_
block. In the example above, the default instrument is set to piano,
so any note that is not inside of a _Set instrument_ block will be
played using the piano synthesizer. The first note in this example is
piano; the second note is guitar; and the third is piano.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1734599929166507&run=True)

#### <a name= "SETTINGKEY"></a>3.4.3 Setting Key and Mode

![set key](./transform10.svg "Set Key block")

The _Set Key_ block will change the key and mode of the mapping
between solfege, e.g., `Do`, `Re`, `Mi`, to note names, e.g., `C`,
`D`, `E`, when in C Major. Modes include Major and Minor, Chromatic,
and a number of more exotic modes, such as Bebop, Geez, Maqam, etc.
This block allows users to access "movable Do" within Music Blocks,
where the mapping of solfege to particular pitch changes depending on
the user's specified tonality.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1725870361330836&run=True)

![mode](./transform19.svg "Define mode block")

The _Define mode_ block can be used to define a custom mode by
defining the number and size of the steps within an octave. You can
use your custom mode with the _Set key_ block.

#### <a name="VIBRATO"></a>3.4.4 Vibrato, Tremelo, et al.

![effects](./transform15.svg "Vibrato, tremelo, chorus, distortion, neighbor, and phaser blocks")

The _Vibrato_ Block adds a rapid variation in pitch to any contained
notes. The intensity of the variation ranges from `1` to `100` (cents),
e.g. plus or minus up to one half step. The rate argument determines
the rate of the variation.

The other effects blocks also modulate pitch over time. Give them a try.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1725870963978517&run=True)

### <a name="VOICES">3.5 Voices</a>

Each _Start_ block runs as a separate voice in Music Blocks. (When
you click on the Run button, all of the _Start_ blocks are run
concurrently.)

![voices](./voices1.svg "use of voices")

If we put our song into an action...

![voices](./voices2.svg "running the song using multiple Start blocks")

...we can run it from multiple _Start_ blocks.

![octaves](./voices3.svg "shifting the octaves up and down")

It gets more interesting if we shift up and down octaves.

![voices](./voices4.svg "playing the various voices offset in time")

And even more interesting if we bring the various voices offset in time
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1523026536194324&run=True)

![events](./voices5.svg "queuing the various voices using events")

An alternative to use a preprogrammed delay is to use the _Broadcast_
block to bring in multiple voices. In the example above, after each
section of the song is played, a new event is broadcasted, bringing in
a new voice. Note the use of the _Mouse Sync_ block. This ensures that
the multiple voices are synced to the same master clock.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1734439833660485&run=True)

![drum](./drum3.svg "usage of kick drum")

A special _Start drum_ version of the _Start_ block is available for
laying down a drum track. Any _Pitch_ blocks encountered while starting
from a drum will be played as `C2` with the default drum sample. In
the example above, all of the notes in `chunk` will be played with a
kick drum.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1734456316657915&run=True)

#### Muting and Soloing Voices

When working with multiple voices, you can mute or solo individual voices directly from their _Start_ or _Start drum_ blocks:

- **Mute**: Right-click (or long-press) on the _Start_ block and select **Mute** from the context menu. The voice continues running in sync with the project, but its sound is silenced and its _Start_ block dims to 50% opacity. Select **Unmute** to restore the sound.
- **Solo**: Select **Solo** from the context menu to isolate that voice. All other voices are automatically muted so you can hear the selected voice by itself.

### <a name="GRAPHICS">3.6 Adding graphics</a>

![graphics](./graphics1.svg "adding graphics")

![graphics](./graphics2.svg "color range")

Turtle graphics can be combined with the music blocks. By placing
graphics blocks, e.g., _Forward_ and _Right_, inside of _Note value_
blocks, the graphics stay in sync with the music. In this example, the
turtle moves forward each time a quarter note is played. It turns
right during the eighth note. The pitch is decreased by one half step,
the pen size decreases, and the pen color increases at each step in
the inner repeat loop.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1523494709674021&run=True)

![graphics](./graphics3.svg "synchronizing graphics and music")

Another example of graphics synchronized to the music by placing the
graphics commands inside of _Note value_ blocks. [RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1734456316657915&run=True)

![graphics](./graphics5.svg "using beat to synchronize graphics")

Another approach to graphics is to modulate them based on the
[beat](#335-beat). In the example above, we call the same graphics
action for each note, but the parameters associated with the action,
such as pen width, are dependent upon which beat we are on. On Beat 1,
the pen size is set to `25` and the volume to `75`. On Beat `3`, the
pen size is set to `15` and the volume to `50`. On off beats, the pen
size is set to `5` and the volume to `25`. The resultant graphic is
shown below. <!-- [RUN LIVE]() -->

![graphics](./graphics6.svg "graphics modulated by beat")

The _On-Every-Note-Do_ block lets you specify an action to take
whenever a note is played. In the example above, the note value is
used to determine the portion of an arc to draw, i.e., a 1/4 note
draws a 1/4 circle, a 1/2 note draws a 1/2 circle, and a whole note draws
a full circle.

![on-every-note-do](../documentation/arc_block.svg)

The _On-Every-Note-Do_ block is found in the Crab Canon project on the
Planet to "plot the music". The mouse moves up and down based on the
change in pitch between notes and to the right in proportion to the
note value.

![crab-canon](./crab-canon.svg)

[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1522885323588493)

Music Blocks has an internal "conductor" maintaining the beat. When
the Run button is clicked, the program begins and an internal master
(or "conductor") clock starts up. All of the music tries to stay
synced to that clock.

![no clock](../documentation/drift_block.svg "No-clock block")

For example, if you have multiple voices (mice), they all share the
same conductor in order to keep on the same beat. If a voice (mouse)
is falling behind, Music Blocks tries to catch up on the next note by
truncating it. If it is an 1/8 note behind and the next note is a 1/2
note, then only an 3/8 note would be played, so as to catch up. That
is a somewhat extreme example—usually the timing errors are only
very very small differences.

But in some situations, the timing errors can be very large. This is
when the _No-clock_ block is used.

A typical problem is when the music is not played
continuously. Imagine an interactive game where a hero is battling a
monster. Our hero plays theme music whenever the monster is
defeated. But that might occur at any time, hence it is not going to
be in sync with the conductor. The offset could be tens of
seconds. This would mean that all of the notes in the theme music
might be consumed by trying to catch up with the conductor. The
_No-clock_ block essentially says, do your own thing and don't worry
about the conductor.

![math](./fibonacci3.svg "usage of No-clock block")

In this example, because the computation and graphics are more
complex, a _No-clock_ block is used to decouple the graphics from the
master clock. The "No-clock* block prioritizes the sequence of
actions over the specified rhythm.

![graphics](./graphics4.png "rhythm sequence")

![tree](./tree-example.svg "another example of the No-clock block")

Another example of embedding graphics into notes: in case, a recursive
tree drawing, where the pitch goes up as the branches ascend.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1523029986215035&run=True)

![tree](./tree.svg "tree graphic")

### <a name="INTERACTIONS">3.7 Interactions</a>

There are many ways to be interactive with Music Blocks, including
tracking the mouse position to impact some aspect of the music.

![interactivity](./interactive.svg "interactions")

For example, we can launch the phrases (chunks) interactively. We use
the mouse position to generate a suffix: `0`, `1`, `2`, or `3`,
depending on the quadrant. When the mouse is in the lower-left
quadrant, `chunk0` is played; lower-right quadrant, `chunk1`;
upper-left quadrant, `chunk2`; and upper-right quadrant, `chunk3`.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1523028011868930&run=True)

![piano](./interactive2.svg "creation of a two-key piano")

In the example above, a simple two-key piano is created by associating
_click_ events on two different turtles with individual notes. Can you
make an 8-key piano?
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1734501444456205&run=True)

![random](./interactive3.svg "adding randomness to your music")

You can also add a bit of randomness to your music. In the top example
above, the _One-of_ block is used to randomly assign either `Do` or
`Re` each time the _Note value_ block is played. In the bottom example
above, the _One-of_ block is used to randomly select between `chunk1`
and `chunk2`.

<a name="musical-paint"></a>

Musical Paint has been a popular activity dating back to programs such
as Dan Franzblau's _Vidsizer_ (1979) or Morwaread Farbood's
_Hyperscore_ (2002). Music Blocks can be used to create musical paint
as well. In the somewhat ambitious example below, we go a step further
than the typical paint program in that you can not only paint music (a
la Vidsizer) and playback your painting as a composition (a la
Hyperscore), but also generate _Note_ blocks from your composition.

![paint](./hyperscore.svg "musical paint")

The program works by first creating an array from the heap that
corresponds to a 20x12 grid of notes on the screen: 20 columns,
representing time from left to right; and 12 rows, corresponding to
scalar pitch values, which increase in value from the bottom to the
top.

The _record_ action repeatedly calls the _paint_ action until the
_playback_ button is clicked.

The _paint_ action tracks the mouse (_Set XY_ to _cursor x_ and
_cursor y_) and, if the mouse button is pressed, marks an entry in the
array corresponding to that note, plays the note, and leaves behind a
"drop of paint".

The _playback_ action is invoked by clicking on the _play_ mouse,
which sets _recording_ to `0`, thus breaking out of the paint "while
loop". Playback scans each column in the array from left to right for
pitches to play and generates a chord of pitches for each column.

Once the _playback_ action is complete, the _save_ action is
invoked. Again each column in the array is scanned, but this time,
instead of playing notes, the _Make Block_ block is called in order to
generate a stack of notes that correspond to the composition. This
stack can be copied and pasted into another composition.

While a bit fanciful, this example, which can be run by clicking on
the link below, takes musical paint in a novel direction.

[RUN LIVE](https://sugarlabs.github.io/musicblocks/index.html?id=1523896294964170&run=True)

### <a name="ENSEMBLE">3.8 Ensemble</a>

Much of music involves multiple instruments (voices or "mice" in Music
Blocks) playing together. There are a number of special blocks that
can be used to coordinate the actions of an ensemble of mice.

This section will guide about different ensemble blocks, which
communicate the status of mice by name, including notes played,
current pen color, pitch number, etc.

To use the ensemble blocks, you must assign a name to each mouse, as
we will reference each mouse by its name.

![mouse name](../documentation/turtlenameonly_block.svg "mouse name")

Use the _Mouse count_ block in combination with the _Nth mouse name_
block to iterate through all of the mice.

![iterate](../documentation/turtleiteration.svg "mouse iteration")

The _Mouse sync_ block aligns the beat count between mice.

![sync](../documentation/turtlesync_block.svg "mouse sync")

The _Mouse index heap_ block returns a value in the heap at a specified
location for a specified mouse.

![heap](../documentation/turtleheap_block.svg "mouse heap index")

You can use the dictionary entries to data between mice. The _Get
value_ block lets you specify a mouse name and the value you want to
access. For example, you can access a mouse's pen attributes, such as
color, shade, and grey values.

![pen](./dictionary-pen.svg "mouse pen attributes")

You can also access the mouse's graphics attributes, such as x, y, and
heading. You can also set attributes of a mouse using the _Set value_
block. In the example, a mouse's heading is set to 90.

![graphics](./dictionary-graphics.svg "mouse graphics attributes")

Some music status is also available through the dictionary. You can
access a mouse's "current pitch", "pitch number", "note value", the
number of "notes played".

![music](./dictionary-music.svg "mouse music attributes")

The dictionary can be used to share other things too. Just set a
_key/value_ pair with one mouse and access it from another.

![dictionary](./dictionary-key.svg "sharing key/value pairs")

Other Ensemble blocks include:

The _Found mouse_ block will return true if the specified mouse can be found.

![found](../documentation/foundturtle_block.svg "found mouse")

The _Set mouse_ block sends a stack of blocks to be run by the specified mouse.

![set](../documentation/setturtle_block.svg "set mouse")

### <a name="PROGRAM-BLOCKS">3.9 Program Blocks</a>

The _Program_ palette contains blocks that allow you to manipulate the program itself, manage data (heaps and dictionaries), and interact with the project environment.

For a detailed reference of these blocks, please see the [Program Palette](../documentation/README.md#8-program-palette) section in the documentation.

These blocks are particularly useful for creating meta-programming projects, such as the [Musical Paint](#musical-paint) example, where the _Make Block_ is used to generate code from a drawing.

## <a name="WIDGETS">4. Widgets</a>

[Previous Section (3. Programming with Music)](#3-programming-with-music) | [Back to Table of Contents](#table-of-contents) | [Next Section (5. Beyond Music Blocks)](#5-beyond-music-blocks)

This section of the guide will talk about the various Widgets that can
be used within Music Blocks to enhance your experience.

Every widget has a menu with at least two buttons.

![widget](../../header-icons/close-button.svg "close button")

You can hide the widget by clicking on the _Close_ button.

You can move the widget by dragging its containing the window.

### <a name="status">4.1 Monitoring Status</a>

![widget](../../images/Status_widget_debuggingMd.svg "given Music block")

![widget](./status2.svg "status in tabular form")

The _Status widget_ is a tool for inspecting the status of Music
Blocks as it is running. By default, the key, BPM, and volume are
displayed. Also, each note is displayed as it is played. There is one
row per voice in the status table.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1732541757152077&run=True)

Additional _Print_ blocks can be added to the _Status_ widget to
display additional music factors, e.g., duplicate, transposition,
skip, [staccato and slur](#336-staccato-and-slur), and
[graphics](#36-adding-graphics) factors, e.g., x, y, heading, color,
shade, grey, and pensize.

![widget](../../images/Status_Widget_additional_programming_DebuggingMd.svg "additional programming within the Status
block")

You can do additional programming within the status block. In the
example above, `whole notes played` is multiplied by `4` (to calculate
quarter notes played) before being displayed.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1732553086132345&run=True)

### <a name="GENERATION"></a>4.2 Generating Chunks of Notes

Using the Phrase Maker, it is possible to generate chunks of
notes at a much faster speed.

#### <a name="pitch-time">4.2.1 The Phrase Maker</a>

![widget](./matrix1.svg "phrase maker")

Music Blocks provides a widget, the _Phrase maker_, as a scaffold
for getting started.

Once you've launched Music Blocks in your browser, start by clicking
on the _Phrase maker_ stack that appears in the middle of the
screen. (For the moment, ignore the _Start_ block.) You'll see a grid
organized vertically by pitch and horizontally by rhythm.

![widget](./matrix2.svg "Pitch and Rhythm block matrix")

The matrix in the figure above has three _Pitch_ blocks and one
_Rhythm_ block, which is used to create a 3 x 3 grid of pitch and
time.

Note that the default matrix has five _Pitch_ blocks, one _Drum_
block, and two _Mouse_ (movement) blocks. Hence, you will see eight
rows, one for each pitch, drum, and mouse (movement). (A ninth row at
the bottom is used for specifying the rhythms associated with each
note.) Also by default, there are two _Rhythm_ blocks, which specifies
six quarter `(1/4)` notes followed by one half `(1/2)` note.

![widget](./matrix3.svg "matrix")

By clicking on individual cells in the grid, you should hear
individual notes (or chords if you click on more than one cell in a
column). In the figure, three quarter notes are selected (black
cells). First `Re 4`, followed by `Mi 4`, followed by `Sol 4`.

![widget](../../header-icons/play-button.svg "play button")

If you click on the _Play_ button (found in the top row of the grid),
you will hear a sequence of notes played (from left to right): `Re 4`,
`Mi 4`, `Sol 4`.

![widget](../../header-icons/export-chunk.svg "save button")

Once you have a group of notes (a "chunk") that you like, click on the
_Save_ button (just to the right of the _Play_ button). This will
create a stack of blocks that can used to play these same notes
programmatically. (More on that below.)

You can rearrange the selected notes in the grid and save other chunks
as well.

![widget](../../header-icons/sort.svg "sort button")

The _Sort_ button will reorder the pitches in the matrix from highest
to lowest and eliminate any duplicate _Pitch_ blocks.

![widget](../../header-icons/erase-button.svg "erase button")

There is also an Erase button that will clear the grid.

Don't worry. You can reopen the matrix at anytime (it will remember
its previous state) and since you can define as many chunks as you
want, feel free to experiment.

Tip: You can put a chunk inside a _Phrase maker_ block to generate
the matrix to corresponds to that chunk.

![widget](./matrix4.svg "usage of octave for a pitch")

The chunk created when you click on the matrix is a stack of
blocks. The blocks are nested: an _Action_ block contains three _Note
value_ blocks, each of which contains a _Pitch_ block. The _Action_
block has a name automatically generated by the matrix, in this case,
chunk. (You can rename the action by clicking on the name.). Each note
has a duration (in this case 4, which represents a quarter note). Try
putting different numbers in and see (hear) what happens. Each note
block also has a pitch block (if it were a chord, there would be
multiple _Pitch_ blocks nested inside the Note block's clamp). Each
pitch block has a pitch name (`Re`, `Mi`, and `Sol`), and a pitch
octave; in this example, the octave is 4 for each pitch. (Try changing
the pitch names and the pitch octaves.)

To play the chuck, simply click on the action block (on the word
action). You should hear the notes play, ordered from top to bottom.

#### <a name="THE-RHYTHM-BLOCK">4.2.2 The Rhythm Block</a>

![widget](./matrix6.svg "the Rhythm block")

_Rhythm_ blocks are used to generate rhythm patterns in the
_Phrase maker_ block. The top argument to the _Rhythm_ block
is the number of notes. The bottom argument is the duration of the
note. In the top example above, three columns for quarter notes
would be generated in the matrix. In the middle example, one column
for an eighth note would be generated. In the bottom example, seven
columns for 16th notes would be generated.

![widget](./matrix7.svg "usage of Rhythm block")

![widget](./matrix8.svg "resulting notes in tabular format")

You can use as many _Rhythm_ blocks as you'd like inside the
_Phrase maker_ block. In the above example, two _Rhythm_
blocks are used, resulting in three quarter notes and six eighth
notes.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1725873372253840&run=True)

#### <a name="CREATING-TUPLETS">4.2.3 Creating Tuplets</a>

![widget](./matrix9.svg "simple tuplet")

![widget](./matrix10.svg "tuplet and rhythmic note values")

Tuplets are a collection of notes that get scaled to a specific
duration. Using tuplets makes it easy to create groups of notes that
are not based on a power of 2.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1725874435939635&run=True).

In the example above, three quarter notes&mdash;defined in the _Simple
Tuplet_ block&mdash;are played in the time of a single quarter
note. The result is three twelfth notes. (This form, which is quite
common in music, is called a _triplet_. Other common tuplets include a
_quintuplet_ and a _septuplet_.)

![widget](./matrix11.svg "usage of tuplet")

In the example above, the three quarter notes are defined in the
_Rhythm_ block embedded in the _Tuplet_ block. As with the _Simple
Tuplet_ example, they are played in the time of a single quarter
note. The result is three twelfth notes. This more complex form allows
for intermixing multiple rhythms within single tuplet.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1735745904945622&run=True)

![widget](./matrix12.svg "embedding rhythm and Tuplet block")

![widget](./matrix13.svg "tuplet and rhythmic note values")

In the example above, the two _Rhythm_ blocks are embedded in the
_Tuplet_ block, resulting in a more complex rhythm.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1725874743559698&run=True)

Note: You can mix and match _Rhythm_ blocks and _Tuplet_ blocks when
defining your matrix.

#### <a name="WHAT-IS-TUPLET">4.2.4 What is a Tuplet?</a>

![tuplet](../charts/TupletChart.svg "tuplet chart")

![tuplet](../charts/TripletChart.svg "triplet chart")

#### <a name="INDIVIDUAL-NOTES">4.2.5 Using Individual Notes</a>

![widget](./matrix14.svg)

You can also use individual notes when defining the grid. These blocks
will expand into _Rhythm_ blocks with the corresponding values.

#### <a name="USING-A-SCALE">4.2.6 Using a Scale of Pitches</a>

![widget](./matrix15.svg)

You can use the _Scalar step_ block to generate a scale of pitches in
the matrix. In the example above, the pitches comprising the G major
scale in the 4th octave are added to the grid. Note that in order to
put the highest note on top, the first pitch is the `Sol` in `Octave
5`. From there, we use `-1` as the argument to the _Scalar step_ block
inside the _Repeat_, working our way down to `Sol` in `Octave
4`. Another detail to note is the use of the _Mode length_ block.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1735824170382853&run=True)

#### <a name="LEGO-BRICKS">4.2.7 LEGO Bricks Widget</a>

![LEGO Bricks](../documentation/legobricks_block.svg "LEGO Bricks block")

The _LEGO Bricks_ widget represents a groundbreaking approach to music composition that bridges the physical and digital worlds. This innovative tool transforms tangible LEGO brick constructions into dynamic musical compositions through advanced computer vision and color detection algorithms.

![LEGO Bricks Widget](../documentation/legobricks_widget.svg "LEGO Bricks Widget Interface")

The widget operates by analyzing colored LEGO brick arrangements from uploaded images or live webcam feeds. Users can upload photos of their LEGO creations or use their device's camera to capture constructions in real-time. The widget features an intelligent color detection system that can adapt to different backgrounds and lighting conditions.

![LEGO Bricks Demo](../documentation/legobricks_demo.svg "LEGO Bricks Widget Demo Example")

**Key Features:**

- **Multiple Input Sources**: Upload images of LEGO brick patterns or use webcam for live construction analysis
- **Smart Background Detection**: Eye dropper tool allows selection of background color (green baseplates, white surfaces, etc.) for accurate color detection
- **Real-time Color Analysis**: As the widget scans across the image with vertical lines, it identifies different colored bricks and maps them to musical pitches
- **Customizable Scanning**: Adjustable scanning speed and column spacing for precise timing control
- **Interactive Color Selection**: Live preview tooltip shows detected colors while hovering over the image

**How It Works:**

The widget scans the uploaded image or webcam feed using vertical scanning lines that move from left to right. Each vertical line represents a moment in time, while the vertical position corresponds to different musical pitches. When the scanner encounters a LEGO brick that differs from the selected background color, it triggers a musical note corresponding to that color and vertical position.

**Musical Output:**

- **Real-time Audio Playback**: Hear your LEGO creation as music while the scanning progresses
- **Action Block Export**: Generate Music Blocks code that can be further edited and incorporated into larger compositions
- **Visual Feedback**: Color detection visualization shows which areas of the image are being interpreted as musical notes
- **Downloadable Results**: Save both the generated music blocks and visual analysis for future use

**Educational Value:**

The LEGO Bricks widget combines STEM learning with creative expression, teaching concepts of pattern recognition, color theory, rhythm and timing, and creative coding. It bridges physical construction with digital programming concepts, making it particularly effective for introducing younger learners to music composition while leveraging their natural affinity for construction play.

**Advanced Features:**

**Input Methods and Flexibility:**

- Image upload support for various formats (JPEG, PNG, WebP)
- Live webcam integration for real-time analysis
- Batch processing for creating longer musical compositions

**Color Detection System:**

- Adaptive color calibration for various lighting conditions
- Color family recognition to prevent minor shade variations
- User-configurable tolerance settings for different environments

**Scanning Technology:**

- Precise vertical line scanning with systematic left-to-right movement
- Height-to-pitch conversion for intuitive spatial-to-musical relationships
- Horizontal spacing check for natural rhythmic pattern generation

**Educational Applications:**

**Musical Pedagogy:**

- Pattern recognition skills through visual-spatial construction
- Rhythm and timing concepts via spatial arrangement
- Pitch relationships through vertical construction patterns
- Composition techniques using systematic building approaches

**Creative Development:**

- Synesthetic learning connecting visual, spatial, and auditory perception
- Problem-solving skills for achieving specific musical outcomes
- Collaborative creativity in group construction projects

This widget exemplifies Music Blocks' philosophy of making music programming accessible and engaging by connecting familiar physical activities with abstract musical concepts. It serves as an ideal introduction to musical notations for a blind or a visually challenged individual. We can make it a lot more better in future and make many more activities with it LegoBlocks.

### <a name="rhythms">4.3 Generating Rhythms</a>

The _Rhythm Maker_ block is used to launch a widget similar to the
_Phrase maker_ block. The widget can be used to generate rhythmic
patterns.

![widget](./rhythm1.svg "generating rhythms")

The argument to the _Rhythm Maker_ block specifies the duration that
will be subdivided to generate a rhythmic pattern. By default, it is 1
/ 1, e.g., a whole note.

The _Set Drum_ blocks contained in the clamp of the _Rhythm Maker_
block indicates the number of rhythms to be defined simultaneously. By
default, two rhythm "rulers" are defined. The embedded _Rhythm_ blocks
define the initial subdivision of each rhythm ruler.

![widget](./rhythm2.svg "rhythm maker")

When the _Rhythm Maker_ block is clicked, the _Rhythm Maker_ widget is
opened. It contains a row for each rhythm ruler. An input in the top
row of the widget is used to specify how many subdivisions will be
created within a cell when it is clicked. By default, 2 subdivisions
are created.

![widget](./rhythm3.svg "usage of rhythm maker")

As shown in the above figure, the top rhythm ruler has been divided
into two half-notes and the bottom rhythm ruler has been divided into
three third-notes. Clicking on the _Play_ button to the left of each row
will playback the rhythm using a drum for each beat. The _Play-all_
button on the upper-left of the widget will play back all rhythms
simultaneously.

![widget](./rhythm4.svg "divide cells in rhythm maker")

The rhythm can be further subdivided by clicking in individual
cells. In the example above, two quarter-notes have been created by
clicking on one of the half-notes.

![widget](./rhythm8.svg "tie cells in Rhythm Maker")

By dragging across multiple cells, they become tied. In the example
above, two third-notes have been tied into one two-thirds-note.

![widget](./rhythm5.svg "save stack button")

The _Save stack_ button will export rhythm stacks.

![widget](./rhythm6.svg "stacks of rhythms")

These stacks of rhythms can be used to define rhythmic patterns used
with the _Phrase maker_ block.

![widget](./rhythm7.svg "save drum machine button")

The _Save drum machine_ button will export _Start_ stacks that will
play the rhythms as drum machines.

Another feature of the _Rhythm Maker_ widget is the ability to tap out
a rhythm. By clicking on the _Tap_ button and then clicking on a cell
inside one of the rhythm rulers, you will be prompted (by four tones)
to begin tapping the mouse button to divide the cell into
sub-cells. Once the fourth tone has sounded, a progress bar will run
from left to right across the screen. Each click of the mouse will
define another beat within the cell. If you don't like your rhythm,
use the _Undo_ button and try again.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1725875683911786&run=True)

### <a name="modes">4.4 Musical Modes</a>

Musical modes are used to specify the relationship between
[intervals](#327-intervals) (or steps) in a scale. Since
Western music is based on 12 half-steps per octave, modes specify how
many half steps there are between each note in a scale.

By default, Music Blocks uses the _Major_ mode, which, in the
[Key](#343-setting-key-and-mode) of C, maps to the white keys on a
piano. The intervals in the _Major_ mode are `2, 2, 1, 2, 2, 2,
1`. Many other common modes are built into Music Blocks, including, of
course, _Minor_ mode, which uses `2, 1, 2, 2, 1, 2, 2` as its
intervals.

Note that not every mode uses 7 intervals per octave. For example, the
_Chromatic_ mode uses 11 intervals: `1, 1, 1, 1, 1, 1, 1, 1, 1,
1, 1, 1`. The _Japanese_ mode uses only 5 intervals: `1, 4,
2, 3, 2`. What is important is that the sum of the intervals
in an octave is 12 half-steps.

The _Mode length_ block will return the number of intervals (scalar
steps) in the current mode.

![widget](./mode1.svg "mode widget")

The _Mode_ widget lets you explore modes and generate custom
modes. You invoke the widget with the _Custom mode_ block. The mode
specified in the _Set key_ block will be the default mode when the
widget launches.

![widget](./mode_scalar_overview.svg "mode widget overview")

In the above example, the widget has been launched with _Major_ mode
(the default). Note that the notes included in the mode are indicated
by the protruding sectors with 'X's, which are arrayed in a circular
pattern. The number of slices in the wheel matches the current EDO
setting (12 by default).

In 12-EDO, the intervals in the _Major_ mode are `2, 2, 1, 2, 2, 2,
1` (half-steps), so the notes are `0`, `2`, `4`, `5`, `7`, `9`,`11`,
and `12` (one octave above `0`). Other EDOs use different step counts
that sum to their respective division count.

The widget controls are arranged in two areas. The left column contains:

_Play_, which will play a scale using the current mode;

_Clear_, which will reset all notes to blank;

_Rotate counter-clockwise_, which will rotate the mode
counter-clockwise (See the example below);

_Rotate clockwise_, which will rotate the mode clockwise (See the
example below);

_Invert_, which will invert the mode (See the example below); and

_Undo_, which will restore the mode to the previous version.

The bottom row contains:

_Temperament_ (hamburger icon), which opens the EDO/Temperament
dropdown to control how the octave is divided;

_Mode menu_ (pie-chart icon), which will open the mode selection
pie menu;

_Name field_, where you can type a name for a custom mode before
saving;

_Save_, which will save the current mode as a custom mode and export
an _Action_ block and a _Define Mode_ block to the workspace; and

_Delete_, which will remove the currently loaded custom mode from
saved modes.

![widget](./mode_scalar_edo_dropdown.svg "EDO/Temperament dropdown")

The _EDO/Temperament_ dropdown lets you select how many equal
divisions the octave is split into. The default is `12-EDO` (standard
Western tuning). Selecting a different tuning (the `5`, `7`, `17`, `19`, and
`31` EDOs, or a non-EDO temperament) redraws the pie wheel with that many
slices. The mode wheel shows numeric indices (`0`, `1`, `2`, ...) while the
note wheel uses `x` markers to indicate selected scale degrees.

Non-EDO temperaments (_5-limit Just Intonation_, _Pythagorean
Tuning_, _1/3 Comma Meantone_, _1/4 Comma Meantone_) use ratio-based
tuning rather than equal divisions. For these the pie wheel draws
each slice in proportion to that interval's real size, so a wide
interval such as a major third takes up visibly more of the circle
than a narrow one. Each slice spans the interval from its pitch to the
next, so the numeric labels sit in the centres of those intervals;
equal EDOs keep evenly sized slices and their original label positions.
Degree labels are hidden on slices too narrow to
hold them; the `x` markers on the outer ring still show which degrees
are selected.

State is cached per-EDO when switching between equally-tempered
settings, so switching back to a previous EDO restores your previous
notes. Selecting a non-EDO temperament replaces the current tuning
state entirely. When playing under non-EDO temperaments, frequencies
are computed from the temperament's ratios rather than
equal-temperament formulas.

A custom mode also remembers the tuning it was saved in. Opening a
mode adopts that mode's EDO and temperament, switching from the
current tuning if necessary. If the stored tuning cannot serve the
mode's pitch count, the widget falls back to equal divisions of that
EDO.

![widget](./mode_scalar_21edo.svg "widget with 1/4 Comma Meantone selected")

In the above example, the widget has been switched to the _1/4 Comma
Meantone_ temperament, which uses 21 pitches per octave based on
ratio-based tuning. The pie wheel now shows more slices, allowing
finer-grained mode construction.

You can also click on individual notes to activate or deactivate them.

The _Mode menu_ button opens a two-ring pie menu for selecting
built-in modes:

![widget](./mode_scalar_pie_menu.svg "mode pie menu")

The inner ring shows mode categories grouped by note count: `5`, `6`,
`7`, `7a`, `7b`, `8`, `12`, and `custom` (your saved modes). The
outer ring shows the modes within the selected category, with names
like _major_, _minor_, _Dorian_, etc. Clicking a mode applies it to
the wheel immediately. Use the _Play_ button to hear the scale.

To save a custom mode, type a name in the _Name_ field, adjust the
notes on the wheel, then click _Save_. Saving exports two blocks to
the workspace: an _Action_ block containing the mode pattern and a
_Define Mode_ block that registers it. Saved custom modes appear in
the mode pie menu under the `custom` category in the inner ring. To
delete a saved custom mode, load it via the pie menu and click
_Delete_.

Note that the mode inside the _Custom mode_ block is updated whenever
the mode is changed inside the widget.

![widget](./mode3.svg "creating Dorian mode")

In the above example, the _Major_ mode has been rotated counter-clockwise,
transforming it into _Dorian_.

![widget](./mode4.svg "creating Locrian mode")

In the above example, the _Major_ mode has been rotated
clockwise, transforming it into _Locrian_.

![widget](./mode5.svg "creating Phrygian mode")

In the above example, the _Major_ mode has been inverted, transforming
it into _Phrygian_.

Note: The built-in modes in Music Blocks can be found in
[musicutils-constants.js](https://github.com/sugarlabs/musicblocks/blob/master/js/utils/musicutils-constants.js) (`PITCH_COLLECTIONS`).

![widget](./mode6.svg "phrase maker block")

The _Save_ button creates an _Action_ block (with the mode name) and a
_Define Mode_ block on the workspace. The _Action_ block contains the
mode pattern and can be used with the _Phrase Maker_ block or any
pitch stack. The _Define Mode_ block registers the custom mode so it
can be used with the _Set Key_ block.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1725877046734200&run=True)

### <a name="meters">4.5 Meters</a>

![widget](./meter1.svg "meter widget block")

The _Meter Widget_ block is used to explore strong and weak
beats. Launch the widget with the meter you want to explore. (In the
example, the meter is 4 beats per measure, where each beat is one
quarter note.)

![widget](./meter2.svg "Meter Widget")

Inside the widget, you can click on a sector to indicate a strong
beat. (Clicking on the _X_ will revert the beat to a weak beat.) In
the figure, the first and third beats are strong.

The _Play_ button will play the beat, using a snare drum for strong
beats and a kick drum for weak beats.

![widget](./meter3.svg "on strong beat do blocks")

The _Save_ button will export _On strong beat do_ blocks for each strong beat.

### <a name="pitch-drum">4.6 The Pitch-Drum Matrix</a>

![alt 
 tag](./drum2.svg "Pitch-drum matrix")

The _Set Drum_ block is used to map the enclosed pitches into drum
sounds. Drum sounds are played in a monopitch using the specified drum
sample. In the example above, a `kick drum` will be substituted for
each occurrence of a `sol` `4`.

![widget](./drum5a.svg "pitch-drum matrix 1")

![widget](./drum5.svg "table for pitch-drum matrix")

![widget](./drum6.svg "table for pitch-drum matrix")

![widget](./drum7.svg "pitch-drum matrix 1")

As an experience for creating mapping with the _Set Drum_ block, we
provide the _Drum-Pitch_ Matrix. You use it to map between pitches and
drums. The output is a stack of _Set Drum_ blocks.

### <a name="stairs">4.7 Exploring Musical Proportions</a>

The _Pitch Staircase_ block is used to launch a widget similar to the
_Phrase maker_, which can be used to generate different pitches
using a given pitch and musical proportion.

The _Pitch_ blocks contained in the clamp of the _Pitch Staircase_
block define the pitches to be initialized simultaneously. By default,
one pitch is defined and it have default note "sol" and octave "3".

![widget](./pitchstaircase0.svg "generating arbitrary pitches")

When _Pitch Staircase_ block is clicked, the _Pitch Staircase_ widget is
initialized. The widget contains row for every _Pitch_ block contained
in the clamp of the _Pitch Staircase_ block. The input fields in the top
row of the widget specify the musical proportions used to create new
pitches in the staircase. The inputs correspond to the numerator and
denominator in the proportion respectively. By default the proportion
is 3:2.

![widget](./pitchstaircase1.svg "notes associated with the step in
the stairs")

![widget](./pitchstaircase2.svg "notes associated with the step in
the stairs")

![widget](./pitchstaircase3.svg "notes associated with the step in
the stairs")

Clicking on the _Play_ button to the left of each row will playback
the notes associated with that step in the stairs. The _Play-all_
button on the upper-left of the widget will play back all the pitch
steps simultaneously. A second _Play-all_ button to the right of the
stair plays in increasing order of frequency first, then in
decreasing order of frequency as well, completing a scale.

Clicking the wave icon shown in the widget will subdivide the pitch
stacks according to the musical proportions defined in the widget's
input fields. The _Save stack_ button will export pitch stacks. For
example, in the above configuration, the output from pressing the
_Save stack_ button is shown below:

![widget](./pitchstaircase4.svg "Pitch Stair block")

These stacks can be used with the _Phrase maker_ block to define
the rows in the matrix.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1736204720563059&run=True)

![widget](./pitchstaircase5.svg "Pitch Stair block")

### <a name="slider">4.8 Generating Arbitrary Pitches</a>

The _Pitch Slider_ block is used to launch a widget that is used to
generate arbitrary pitches. It differs from the _Pitch Staircase_
widget in that it is used to create frequencies that vary continuously
within the range of a specified octave.

Each _Sine_ block contained within the clamp of the _Pitch Slider_
block defines the initial pitch for an octave.

![widget](./pitchslider0.svg "Pitch Slider")

![widget](./pitchslider1.svg "Pitch Slider-One Column")

When the _Pitch Slider_ block is clicked, the _Pitch Slider_ widget is
initialized. The widget will have one column for each _Sine_ block in
the clamp. Every column has a slider that can be used to move up or
down in frequency, continuously or in intervals of 1/12th of the
starting frequency. The mouse is used to move the frequency up and
down continuously. Buttons are used for intervals. Arrow keys can also
be used to move up and down, or between columns. There is a save button to export a note block, and a reset button to restore the initial starting pitch.

![widget](./pitchslider0a.svg "Pitch Slider Block")

![widget](./pitchslider2.svg "Pitch Slider-Two Column")

Clicking in a column will extract the corresponding _Note_ blocks, for
example:

![widget](./pitchslider3.svg "Pitch Slider-Two Columns Adjusting")

![widget](./pitchslider4.svg " Pitch Slider block")

![widget](./pitchslider5.svg " Pitch Slider block")

### <a name="tempo">4.9 Changing Tempo</a>

The _Tempo_ block is used to launch a widget that enables the user to
visualize Tempo, defined in beats per minute (BPM). When the _Tempo_ block
is clicked, the _Tempo_ widget is initialized.

The _Master Beats per Minute_ block contained in the clamp of the
_Tempo_ block sets the initial tempo used by the widget. This
determines the speed at which the ball in the widget moves back and
forth. If BPM is `60`, then it will take one second for the ball to move
across the widget. A round-trip would take two seconds.

![widget](./tempo0.svg "changing tempo")

The top row of the widget holds the _Play/pause_ button, the _Speed
up_ and _Slow down_ buttons, and an input field for updating the
Tempo.

![widget](./tempo1.svg "changing tempo")

You can also update the tempo by clicking twice in spaced succession
in the widget: the new beats per minute (BPM) is determined as the
time between the two clicks. For example, if there is `1/2` second
between clicks, the new BPM will be set as `120`.

Additionally, you can use the _Tap Tempo_ button in the widget toolbar
to set the tempo by tapping a rhythm. Click the _Tap Tempo_ button
repeatedly and the tempo will be calculated from the average interval
between your taps. You can also press the `T` key on your keyboard as
an alternative to clicking the button. After a brief pause in tapping,
the tempo is automatically applied.

### <a name="timbre">4.10 Custom Timbres</a>

While Music Blocks comes with many built-in instruments, it is also
possible to create custom timbres with unique sound qualities.

![widget](./timbre1.svg "the Timbre widget")

The _Timbre_ block can be used to launch the _Timbre_ widget, which
lets you add synthesizers, oscillators, effects, and filters to create
a custom timbre, which can be used in your Music Blocks programs.

The name of the custom timbre is defined by the argument passed to the
block (by default, `custom`). This name is passed to the _Set timbre_
block in order to use your custom timbre.

![widget](./timbre2.svg "the Timbre widget toolbar")

The _Timbre_ widget has a number of different panels, each of which is
used to set the parameters of the components that define your custom
timbre.

- The _Play_ button, which lets you test the sound quality of your
  custom timbre. By default, it will play `Sol`, `Mi`, `Sol` using the
  combination of filters you define.

![widget](./timbre1a.svg "the notes inside Timbre block")

You can also put notes in the _Timbre_ block to use for testing your
sound. In the example above, a scale will be used for the test.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1736280874343528&run=True)

- The _Save_ button, which will save your custom timbre for use in
  your program.

![widget](./timbre3.svg "select synth")

- The _Synth_ button, which lets you choose between an AM synth, a FM
  synth, or a Duo synth.

![widget](./timbre4.svg "select osc")

- The _Oscillator_ button, which lets you choose between a sine wave,
  square wave, triangle wave, or sawtooth wave. You can also change
  the number of partials.

![widget](./timbre5.svg "set envelope")

- The _Envelope_ button, which lets you change the shape of the sound
  envelope, with controls for attack, decay, sustain, and release.

![widget](./timbre6.svg "select effect")

![widget](./timbre6a.svg "tremolo")

- The _Effects_ button, which lets you add effects to your custom
  timbre: tremelo, vibrato, chorus, phaser, and distortion. When an
  effect is selected, additional controls will appear in the widget.

![widget](./timbre7.svg "select filter")

- The _Filter_ button, which lets you choose between a number of
  different filter types.

- The _Add filter_ button, which lets you add addition filters to your
  custom timbre.

- The _Undo_ button.

As you add synthesizers, effects, and filters with the widget, blocks
corresponding to your choices are added to the _Timbre_ block. This
lets you reopen the widget to fine-tune your custom timbre.

### <a name="keyboard">4.11 The Music Keyboard</a>

The Music Keyboard is used to generate notes by pressing keys of a virtual
keyboard.

When there are no _Pitch_ blocks inside the widget clamp, a keyboard with
all keys between C4 and G5 is created.

![widget](./keyboard1.svg "keyboard block without clamp")

![widget](./keyboard2.svg "keyboard widget without clamp")

When there are _Pitch_ blocks inside the widget clamp, a keyboard with
only those pitches is created.

Click on the keys to hear sounds. Click on the Play button to playback
all of the notes played. Click on the Save button to output code (a
series of _Note_ blocks). The Clear button is used to delete all keys
pressed previously in order to start new.

The MIDI input allows for a using a MIDI device to generate notes.

The metronome feature will generate a beat to enable candence.

### <a name="temperament">4.12 Changing Temperament</a>

_Tempering_ is the process of altering the size of an interval by
making it narrower or wider than pure. It is also possible to change
and create different tuning systems.

![widget](./temperament1.svg "the Temperament block")

[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1725879922065766&run=True)

The _Temperament_ block is used to launch a widget that enables the
user to visualize and edit notes within an octave.

You can select a temperament system from the pie menu which is passed
as an argument to the block. This name is passed to the _Set
temperament_ block in order to play the notes in selected temperament
system. _Starting Pitch_ is the argument of pitch block inside
temperament block. In the above example, starting pitch is `C4`.

![widget](./temperament-visualizer.svg "the Temperament visualizer")

The visualizer compares the active temperament (inner dots) against a
12-EDO reference (outer ring with 12 ticks). Each pitch has a spoke to
its nearest 12-EDO step. Color shows the deviation: green (dashed) is
in tune (within `±1` cent), orange is sharp (`+` cents), red is flat
(`-` cents). The center shows the selected note, its deviation, and
its frequency; otherwise it shows `<temperament> vs 12-EDO`. A legend
below the circle explains the colors.

Click a dot to select it and hear its pitch; the selected dot gets a
yellow ring and its table row is highlighted. Drag a dot around the
circle to retune it (clamped between its neighbors). Right-click
(or long-press) a dot or row for `Set cents` and `Reset to 12-EDO`.
The tonic (`Step 0`) is locked and cannot be dragged, edited, or
removed.

To enter an exact value, double-click a cell in the table's
_Frequency (Hz)_, _Cents dev. from 12-EDO_, or _Ratio_ column. An
input field opens, bounded by the neighboring pitches; press `Enter`
to confirm or `Escape` to cancel.

When the circle has keyboard focus, the arrow keys step through the
pitches starting from `Step 0` and play each one; `Enter` or `Space`
replays the last keyboard-played pitch. This is separate from the
click selection (yellow ring).

![widget](./temperament-visualizer-table.svg "temperament pitch table")

The table below the circle lists every pitch, highest first. Columns
are _Pitch_ (note name with `^`/`v` deviation arrows), _Step_,
_Frequency (Hz)_, _Cents dev. from 12-EDO_, and _Ratio_. The frequency
of any note is `Starting Pitch Frequency` x `Ratio`.

![widget](./temperament-visualizer-17edo.svg "17-EDO in the visualizer")

The temperament selector (menu icon next to the name) switches systems
— for example Equal `5`, `17`, `19`, `31`-EDO, _Just Intonation_,
_Pythagorean_, or meantone — and redraws the circle and table. Edited
built-in temperaments are marked `modified` and saved as `custom`.

The widget controls are as follows:

_Play all pitches_, which plays the scale up one octave and back down;

_Save_, which saves the temperament and creates a _set temperament_
block that tunes the notes attached to it;

_Share_, which exports (`.scl`, JSON) or imports a temperament;

_Add pitch after_ / _Add pitch before_, which insert a new pitch
midway between the selected pitch and its clockwise (after) or
counter-clockwise (before) neighbor, or into the largest gap when
nothing is selected;

_Remove selected pitch_, which deletes the selected pitch — or the
last pitch when nothing is selected — except the tonic, which cannot
be removed;

_Create new temperament_, which opens the advanced Equal, Ratio,
Arbitrary, and Octave-Space editors; and

_Close_, which closes the widget.

### <a name="oscilloscope">4.13 The Oscilloscope</a>

Music Blocks has an Oscilloscope Widget to visualize the music as it
plays.

![widget](./oscilloscope1.svg "Oscilloscope")

![widget](./oscilloscope2.svg "Oscilloscope")

A separate wave will be displayed for each mouse.
[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1725883406989554&run=True)

You can pause the live waveform for detailed visual analysis by clicking the **Pause** button in the widget toolbar (or by pressing `Space` when the widget is active). While paused, you can use the **Zoom In** and **Zoom Out** buttons to inspect the waveform. Click the **Resume** button (or press `Space` again) to resume live monitoring.

### <a name="sampler">4.14 The Sampler</a>

![widget](../documentation/sampler_block.svg "Sampler")

You can import sound samples (.WAV files) and use them with the *Set
Instrument" block. The _Sampler_ widget lets you set the center pitch
of your sample so that it can be tuned.

The pitch selector displays both the note name (such as A4) and its corresponding frequency in Hertz (Hz). This helps you understand the mathematical relationship between musical notes and sound frequencies - each octave represents a doubling of frequency (e.g., A4 is 440 Hz while A5 is 880 Hz).

### How to import sound samples ?
By clicking the upload samples icon or by performing a drag and drop to sample canvas.  

![widget](./sampler1.svg "Sampler Widget")

You can then use the _Sample_ block as you would any input to the _Set
Instrument_ block.

![widget](./sampler2.svg "Sampler Widget")

[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1725883527894966&run=True)

### <a name="arpeggio">4.15 Arpeggio</a>

![widget](../documentation/arpeggiomatrix_block.svg "Arpeggio Widget")

You can design custom sequences to use with the _Arpeggio_ block using
the _Arpeggio_ widget. The widget lets you "paint" intervals that are
then saved to a "custom" chord, which can be used with the _Arpeggio_
block.

The numeric argument to the widget block, `12` in the figure
above, designates the number of columns. The widget always provides a
range of half-steps (one octave in the default a [12-step
equal-temperament tuning](#412-changing-temperament)). (If you are in
a temperament with more notes per octave, the grid will expand.) The
rows that represent notes in the current mode are highlighted.

![widget](./arpeggio_widget.svg "Arpeggio_widget")

The horizontal axis is time and the vertical axis is half-step offsets
from the base note.

The toolbar on the left includes buttons to play the sequence, save the pattern to a custom chord block, clear the grid, and move (shift) the active note pattern up or down by an octave.

The sequence in the pattern above is `do mi sol do do mi do sol mi
do do sol`.

![widget](../documentation/custom_arpeggio.svg "Custom Arpeggio")

[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1725883915389933&run=True)

## <a name="BEYOND-MUSIC-BLOCKS">5. Beyond Music Blocks</a>

[Previous Section (4. Widgets)](#4-widgets) | [Back to Table of Contents](#table-of-contents) | [Next Section (6. Appendix)](#6-appendix)

Music Blocks is a waypoint, not a destination. One of the goals is to
point the learner towards other powerful tools.

## <a name="LILYPOND">5.1 Lilypond</a>

One such tool is [Lilypond](http://lilypond.org), a music engraving program.

![lilypond](./lilypond1.svg "adding Save as Lilypond block")

The _Save as Lilypond_ option from the Save menu will transcribe your
composition (Only available in Advanced Mode).

Note that if you use a _Print_ block inside of a note, Lilypond will
create a "markup" or annotation for that note. It is a simple way to
add lyrics to your score.

![lilypond](./lilypond2.svg "Save as Lilypond icon")

```
\version "2.18.2"

mouse = {
c'8 c'8 c'8 c'8 c'4 c'4 g'8 g'8 g'8 g'8 g'4 g'4 a'8 a'8 a'8 a'8 a'4
a'4 g'8 g'8 g'8 g'8 g'4 g'4 f'8 f'8 f'8 f'8 f'4 f'4 e'8 e'8 e'8 e'8
e'4 e'4 d'8 d'8 d'8 d'8 d'4 d'4 c'8 c'8 c'8 c'8 c'4 c'4
}

\score {
<<
\new Staff = "treble" {
\clef "treble"
\set Staff.instrumentName = #"mouse" \mouse
}
>>
\layout { }
}
```

![sheet music](./hotdog.png "sheet music")

[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1523043053377623&run=True)

### <a name="RECORD-NOTATION">5.1.1 Recording Notation from a Program</a>

![record notation](./lilypond3.svg "Using the Record notation and Save as Lilypond blocks")

The _Save as Lilypond_ option from the Save menu works for a program
that plays the same music every time. For an interactive program, such
as a game, use the _Record notation_ block to record the music as it is
played. In the example above, each note's pitch follows the cursor, so
what is recorded and saved to `song.ly` is what you played.

The _Save as Lilypond_, _Save as ABC_ and _Save as MusicXML_ blocks
save what has been recorded so far, under the file name in the block.
A program can save more than once, for example at the end of each
level. Each mouse records its own part, and every run starts a new
recording. The _Save as SVG_ block saves the mouse artwork. These
blocks are on the _Extras_ palette (Only available in Advanced Mode).

## <a name="EXPORTS">5.2 Other Exports</a>

In addition to Lilypond, there are several other export formats
supported, including ABC, MusicXML, WAV, SVG, and PNG.

**ABC** notation is a shorthand form of musical notation. In basic
form it uses the letters A through G, letter notation, to represent
the given notes, with other elements used to place added value on
these – sharp, flat, the length of the note, key, ornamentation (See
https://en.wikipedia.org/wiki/ABC_notation).

When you save as ABC, the tune title comes from the project name.
Changing the download filename leaves that title intact. If the project
has no name, the title defaults to “Music Blocks composition”.

**MusicXML** is an XML-based file format for representing Western
musical notation. The format is open, fully documented, and can be
freely used under the W3C Community Final Specification Agreement
(See https://en.wikipedia.org/wiki/MusicXML).

**WAV** (Waveform Audio File Format) is an audio file format standard,
developed by IBM and Microsoft, for storing an audio bitstream on
PCs (See https://en.wikipedia.org/wiki/WAV).

**PNG** (Portable Network Graphics) is a raster-graphics file format
that supports lossless data compression (See
https://en.wikipedia.org/wiki/Portable_Network_Graphics). You can
save your artwork as PNG.

**SVG** (Scalable Vector Graphics) is an Extensible Markup Language
(XML)-based vector image format for two-dimensional graphics with
support for interactivity and animation (See
https://en.wikipedia.org/wiki/Scalable_Vector_Graphics). You can
also save your artwork as SVG.

Note that artwork saved as PNG or SVG can subsequently be imported
into Music Blocks to be used with either the _Show_ or _Avatar_
blocks.

**MIDI** (Musical Instrument Digital Interface) is a technical standard
for communicating musical performance data between electronic instruments,
computers, and other devices. It does not store actual sound but encodes
note, pitch, velocity, and instrument information, making it widely used
for digital music composition and playback (See <https://en.wikipedia.org/wiki/MIDI>).
Exported MIDI files can also be imported, allowing seamless editing and
reuse of musical data.

**Help artwork**

Note for translators: The artwork used by the help widget (and used in
this README file) can be created by typing _Alt-H_ into Music
Blocks. Artwork for each block will be generated and saved by the
browser.

## <a name="JAVASCRIPT">5.3 The JavaScript Editor</a>

There are practical limits to the size and complexity of Music Blocks
programs. At some point we expect Music Blocks programmers to move on
to text-based programming languages. To facilitate this transition,
there is a JavaScript widget that will convert your Music Blocks
program into JavaScript.

The JavaScript code is written and viewed on the **JavaScript Editor**
widget which can be opened by pressing on the "*Toggle JavaScript
Editor*" (`<>`) button in the auxiliary menu.

### Example code

For the block stacks (and mouse art generated after running),

![Example Project](../../js/js-export/samples/mode-up-down.png)

[RUN LIVE](https://musicblocks.sugarlabs.org/index.html?id=1725884337271676&run=True)

the following code is generated:

```
let action = async mouse => {
    await mouse.playNote(1 / 4, async () => {
        await mouse.playPitch("do", 4);
        console.log(mouse.NOTEVALUE);
        return mouse.ENDFLOW;
    });
    let box1 = 0;
    let box2 = 360 / mouse.MODELENGTH;
    for (let i0 = 0; i0 < mouse.MODELENGTH * 2; i0++) {
        await mouse.playNote(1 / 4, async () => {
            if (box1 < mouse.MODELENGTH) {
                await mouse.stepPitch(1);
                await mouse.turnRight(box2);
            } else {
                await mouse.stepPitch(-1);
                await mouse.turnLeft(box2);
            }
            await mouse.goForward(100);
            return mouse.ENDFLOW;
        });
        box1 = box1 + 1;
    }
    return mouse.ENDFLOW;
};
new Mouse(async mouse => {
    await mouse.clear();
    await mouse.setInstrument("guitar", async () => {
        await mouse.setColor(50);
        await action(mouse);
        return mouse.ENDFLOW;
    });
    return mouse.ENDMOUSE;
});
MusicBlocks.run();
```

Here's the complete [API](../../js/js-export/samples/sample.js) of
methods, getters, setters.

## <a name="APPENDIX">6. Appendix</a>

[Previous Section (5. Beyond Music Blocks)](#5-beyond-music-blocks) | [Back to Table of Contents](#table-of-contents)

### <a name="BEGINNER_PALETTES">6.1 Beginner Palettes</a>

Looking for a block? The tables below (one for beginner mode and one for advanced mode) list the blocks by the palette where they are found.

### Beginner mode

|    Music     |                         |     | Programming |                     |     |   Graphics   |                 |
| :----------: | :---------------------: | :-: | :---------: | :-----------------: | :-: | :----------: | :-------------: |
|  _Palette_   |        _Blocks_         |     |  _Palette_  |      _Blocks_       |     |  _Palette_   |    _Blocks_     |
|  **Rhythm**  |          note           |     |  **Flow**   |       repeat        |     | **Graphics** |     forward     |
|              |     note value drum     |     |             |       forever       |     |              |      back       |
|              |         silence         |     |             |       if then       |     |              |      left       |
|              |           tie           |     |             |    if then else     |     |              |      right      |
|              |       note value        |     |             |      backward       |     |              |     set xy      |
|  **Meter**   |          meter          |     | **Action**  |       action        |     |              |   set heading   |
|              |    beats per second     |     |             |        start        |     |              |       arc       |
|              | master beats per second |     |             |      broadcast      |     |              |    scroll xy    |
|              |    on every note do     |     |             |     on event do     |     |              |        x        |
|              |      notes played       |     |             |         do          |     |              |        y        |
|              |       beat count        |     |  **Boxes**  |    store in box1    |     |              |     heading     |
|  **Pitch**   |          pitch          |     |             |        box1         |     |   **Pen**    |    set color    |
|              |        pitch G4         |     |             |    store in box2    |     |              |    set shade    |
|              |    scalar step (+/-)    |     |             |        box2         |     |              |  set pen size   |
|              |      pitch number       |     |             |      store in       |     |              |    pen down     |
|              |          hertz          |     |             |         box         |     |              |     pen up      |
|              |         fourth          |     |             |         add         |     |              |      fill       |
|              |          fifth          |     |             |      add 1 to       |     |              |   background    |
|              |     pitch in hertz      |     | **Number**  |       number        |     |              |      color      |
|              |      pitch number       |     |             |       random        |     |  **Media**   |      print      |
|              | scalar change in pitch  |     |             | one of this or that |     |              |      text       |
|              |     change in pitch     |     |             |          +          |     |              |      show       |
| **Interval** |         set key         |     |             |          -          |     |              |     avatar      |
|              |       mode length       |     |             |          x          |     |              |     height      |
|              |       movable do        |     |             |          /          |     |              |      width      |
|              |          third          |     | **Boolean** |          =          |     |              | bottom (screen) |
|              |          sixth          |     |             |          <          |     |              |  top (screen)   |
|              |         chord I         |     |             |          >          |     |              |  left (screen)  |
|              |        chord IV         |     |             |                     |     |              | right (screen)  |
|              |         chord V         |     |             |                     |     | **Sensors**  |  mouse button   |
|              |     set temperament     |     |             |                     |     |              |    cursor x     |
|   **Tone**   |     set instrument      |     |             |                     |     |              |    cursor y     |
|              |         vibrato         |     |             |                     |     |              |      click      |
|              |         chorus          |     |             |                     |     |              |    loudness     |
|              |         tremolo         |     |             |                     |     | **Ensemble** |    set name     |
| **Ornament** |        staccato         |     |             |                     |     |              |   mouse name    |
|              |          slur           |     |             |                     |
|              |     neighbor (+/-)      |     |             |                     |
|  **Volume**  |        crescendo        |     |             |                     |
|              |       decrescendo       |     |             |                     |
|              |    set master volume    |     |             |                     |
|              |    set synth volume     |     |             |                     |
|              |     set drum volume     |     |             |                     |
|   **Drum**   |          drum           |     |             |                     |
|              |      sound effect       |     |             |                     |
|              |        set drum         |     |             |                     |
|  **Widget**  |         status          |     |             |                     |
|              |      phrase maker       |
|              |      C major scale      |
|              |      G major scale      |
|              |      rhythm maker       |
|              |     music keyboard      |
|              |      pitch slider       |
|              |          tempo          |
|              |       custom mode       |
|              |         rhythm          |
|              |      simple tuplet      |

### <a name="ADVANCED_PALETTES">6.2 Advanced Palettes</a>

|     Music     |                            |     |  Programming   |                     |     |   Graphics   |                    |
| :-----------: | :------------------------: | :-: | :------------: | :-----------------: | :-: | :----------: | :----------------: |
|   _Palette_   |          _Blocks_          |     |   _Palette_    |      _Blocks_       |     |  _Palette_   |      _Blocks_      |
|  **Rhythm**   |      note value sol4       |     |    **Flow**    |       repeat        |     | **Graphics** |      forward       |
|               |       note value G4        |     |                |       forever       |     |              |        back        |
|               |       note value +1        |     |                |       if then       |     |              |        left        |
|               |       note value 5 4       |     |                |    if then else     |     |              |       right        |
|               |        note value 7        |     |                |        while        |     |              |       set xy       |
|               |    note value 392 hertz    |     |                |        until        |     |              |    set heading     |
|               |            dot             |     |                |      wait for       |     |              |        arc         |
|               |  multiplicity note value   |     |                |        stop         |     |              |       bezier       |
|               |         skipnotes          |     |                |       switch        |     |              |  control point 1   |
|               |           swings           |     |                |        case         |     |              |  control point 2   |
|               |        milliseconds        |     |                |       default       |     |              |       clear        |
|   **Meter**   |           pickup           |     |                |      duplicate      |     |              |     scroll xy      |
|               |       on strong beat       |     |                |      backward       |     |              |        wrap        |
|               |      on weak beat do       |     |   **Action**   |       action        |     |              |         x          |
|               |          no clock          |     |                |        start        |     |              |         y          |
|               |     whole notes played     |     |                |     start drum      |     |              |      heading       |
|               |        note counter        |     |                |      broadcast      |     |   **Pen**    |     set color      |
|               |       measure count        |     |                |     on event do     |     |              |      set grey      |
|               |        beat factor         |     |                |         do          |     |              |     set shade      |
|               |       current meter        |     |                |        arg1         |     |              |      set hue       |
|   **Pitch**   |        scale degree        |     |                |         arg         |     |              |  set translucency  |
|               |         sharp flat         |     |                |      calculate      |     |              |    set pen size    |
|               |         accidental         |     |                |         do          |     |              |      pen down      |
|               |           unison           |     |                |      calculate      |     |              |       pen up       |
|               |           second           |     |                |         do          |     |              |        fill        |
|               |           third            |     |                |       action        |     |              |    hollow line     |
|               |           sixth            |     |                |      calculate      |     |              |     background     |
|               |          seventh           |     |                |    return to URL    |     |              |      set font      |
|               |         down third         |     |                |       return        |     |              |      pen size      |
|               |         down sixth         |     |   **Boxes**    |    store in box1    |     |              |       color        |
|               |           octave           |     |                |        box1         |     |              |       shade        |
|               |    semi-tone transpose     |     |                |    store in box2    |     |              |        grey        |
|               |          register          |     |                |        box2         |     |              |       black        |
|               |           invert           |     |                |      store in       |     |              |       white        |
|               |            sol             |     |                |    store in box     |     |              |        red         |
|               |             G              |     |                |         box         |     |              |       orange       |
|               |           sargam           |     |                |         box         |     |              |       yellow       |
|               |         accidental         |     |                |         add         |     |              |       green        |
|               |      number of octave      |     |                |      add 1 to       |     |              |        blue        |
|               |      number of pitch       |     |   **Number**   |       number        |     |              |       purple       |
|               |  set pitch number offset   |     |                |       random        |     |  **Media**   |        text        |
|               |            MIDI            |     |                | one of this or that |     |              |        show        |
| **Intervals** |          set key           |     |                |          +          |     |              |       avatar       |
|               |        current key         |     |                |          -          |     |              | note to frequency  |
|               |        current mode        |     |                |          -          |     |              |       hertz        |
|               |        mode length         |     |                |          x          |     |              |     stop media     |
|               |         movable Do         |     |                |          /          |     |              |     open file      |
|               |        define mode         |     |                |         abs         |     |              |       height       |
|               |   scalar interval (+/-)    |     |                |        sqrt         |     |              |       width        |
|               |  semi tone interval (+/-)  |     |                |          ^          |     |              |  bottom (screen)   |
|               |          major 3           |     |                |         mod         |     |              |    top (screen)    |
|               |  scalar interval measure   |     |                |         int         |     |              |   left (screen)    |
|               | semi-tone interval measure |     |  **Boolean**   |        true         |     |              |   right (screen)   |
|               |       interval name        |     |                |          =          |     | **Sensors**  |      keyboard      |
|               |           doubly           |     |                |          <          |     |              |      to ASCII      |
|               |      set temperament       |     |                |          >          |     |              |    mouse bottom    |
|   **Tone**    |       set instrument       |     |                |         or          |     |              |      cursor x      |
|               |         voice name         |     |                |         and         |     |              |      cursor y      |
|               |        audio sample        |     |                |         not         |     |              |        time        |
|               |          vibrato           |     |    **Heap**    |        push         |     |              |    pixel color     |
|               |           chorus           |     |                |         pop         |     |              |        red         |
|               |           phaser           |     |                |      set heap       |     |              |       green        |
|               |          tremolo           |     |                |     index heap      |     |              |        blue        |
|               |         distortion         |     |                |    reverse heap     |     |              |       click        |
|               |          harmonic          |     |                |     empty heap      |     |              |      loudness      |
|               |     weighted partials      |     |                |     heap empty?     |     | **Ensemble** |      set name      |
|               |          partial           |     |                |     heap length     |     |              |     mouse name     |
|               |          FM synth          |     |                |      show heap      |     |              |     new mouse      |
|               |          AM synth          |     | **Dictionary** |      get value      |     |              |    found mouse     |
|               |         duo synth          |     |                |      set value      |     |              |     mouse sync     |
| **Ornament**  |          staccato          |     |                |  get value by name  |     |              |  mouse note value  |
|               |            slur            |     |                |  set value by name  |     |              | mouse pitch number |
|               |       neighbor (+/-)       |     |                |     dictionary      |     |              | mouse notes played |
|               |       neighbor (+/-)       |     |   **Extras**   |        print        |     |              |      mouse x       |
|  **Volume**   |         crescendo          |     |                |       comment       |     |              |      mouse y       |
|               |        decrescendo         |     |                |        wait         |     |              |     set mouse      |
|               |    set relative volume     |     |                |    open project     |     |              |   mouse heading    |
|               |     set master volume      |     |                |     hide blocks     |     |              |    mouse color     |
|               |      set synth volume      |     |                |     show blocks     |     |              |    start mouse     |
|               |      set drum volume       |     |                |    no background    |     |              |     stop mouse     |
|               |            fff             |     |  **Program**   |      set heap       |     |              |  mouse index heap  |
|               |             ff             |     |                |      load heap      |
|               |             f              |     |                |      save heap      |
|               |             mf             |     |                |   set dictionary    |
|               |             mp             |     |                |   load dictionary   |
|               |             p              |     |                |  save heap to App   |
|               |             pp             |     |                | load heap from App  |
|               |            ppp             |     |                |    open palette     |
|               |       master volume        |     |                |    open project     |
|   **Drum**    |            drum            |     |                |     make block      |
|               |        sound effect        |     |                |   connect blocks    |
|               |          set drum          |     |                |     run blocks      |
|               |     map pitch to drum      |     |                |     move block      |
|               |         snare drum         |     |                |    delete block     |
|               |         kick drum          |
|               |         floor tom          |
|               |          cup drum          |
|               |        darbuka drum        |
|               |           hi hat           |
|               |       triangle drum        |
|               |       finger cymbals       |
|               |         ride bell          |
|               |          cow bell          |
|               |           crash            |
|               |            slap            |
|               |            clap            |
|               |           clang            |
|               |           chime            |
|               |          bubbles           |
|               |           bottle           |
|               |            dog             |
|               |          cricket           |
|               |            cat             |
|               |            duck            |
|               |           noise            |
|               |           effect           |
|               |            drum            |
|               |         noisename          |
|               |          tom tom           |
|  **Widget**   |           status           |
|               |        phrase maker        |
|               |       C major scale        |
|               |       G major scale        |
|               |        rhythm maker        |
|               |      pitch staircase       |
|               |       music keyboard       |
|               |     chromatic keyboard     |
|               |        pitch slider        |
|               |      pitch-drum maker      |
|               |       audio sampler        |
|               |           tempo            |
|               |           meter            |
|               |           timbre           |
|               |        temperament         |
|               |           rhythm           |
|               |       simple tuplet        |
|               |          triplet           |
|               |         quintuplet         |
|               |         septuplet          |
|               |           tuplet           |
|               |         whole note         |
|               |         half note          |
|               |        quarter note        |
|               |        eighth note         |
|               |         1/16 note          |
|               |         1/32 note          |
|               |         1/64 note          |
|               |        custom mode         |

[Back to Table of Contents](#table-of-contents)
