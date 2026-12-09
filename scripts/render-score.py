"""Render the MIDNIGHT soundtrack with FluidSynth and the supplied General MIDI bank."""

import argparse
from pathlib import Path
import struct
import subprocess
from tempfile import TemporaryDirectory

PPQ = 480
ROOT = Path(__file__).resolve().parents[1]

# Bass, piano voicing, and melody for each bar. The pitched parts share one triad.
DM = 38, (53, 57, 62)
BB = 34, (53, 58, 62)
F = 41, (53, 57, 60)
GM = 43, (55, 58, 62)
AM = 45, (52, 57, 60)
TITLE = [
    (DM, (69, 77, 74)), (BB, (74, 77, 70)), (F, (69, 72, 77)), (AM, (76, 72)),
    (DM, (74, 69, 65)), (GM, (67, 70, 74)), (BB, (77, 74, 70)), (AM, (72, 69)),
    (F, (72, 77, 81)), (BB, (77, 74, 70)), (GM, (74, 79, 82)), (AM, (81, 76, 72)),
    (DM, (69, 77, 74)), (BB, (74, 77, 70)), (GM, (67, 70, 74)), (AM, (72, 69)),
]
HEIST = [
    (DM, (62, 69)), (DM, (65,)), (BB, (65, 70)), (AM, (64, 69)),
    (DM, (69, 74)), (F, (72, 69)), (GM, (70,)), (AM, (69, 64)),
    (BB, (70, 77)), (F, (72, 69)), (DM, (65, 62)), (AM, (69,)),
    (GM, (67, 74)), (BB, (65, 70)), (DM, (62, 65)), (AM, (69, 64)),
]


def variable_length(value):
    encoded = [value & 127]
    while value > 127:
        value >>= 7
        encoded.append((value & 127) | 128)
    return bytes(reversed(encoded))


def write_score(path, name):
    title = name == "after-hours"
    defeat = name == "lights-out"
    tempo = round(60_000_000 / (78 if defeat else 74 if title else 94))
    events = [(0, 0, b"\xff\x51\x03" + tempo.to_bytes(3, "big"))]
    parts = [(0, 0, 91, 56), (1, 32, 91, 63), (2, 11, 64, 77), (3, 71 if title else 24, 76, 70)]
    if not title and not defeat:
        parts.append((9, 0, 54, 65))
    for channel, program, volume, pan in parts:
        events.extend((0, 1, bytes([code | channel, *values])) for code, values in [
            (0xC0, (program,)), (0xB0, (7, volume)), (0xB0, (10, pan)), (0xB0, (91, 36)),
        ])

    def note(channel, pitch, beat, duration, velocity):
        events.append((round(beat * PPQ), 2, bytes([0x90 | channel, pitch, velocity])))
        events.append((round((beat + duration) * PPQ), 0, bytes([0x80 | channel, pitch, 0])))

    score = TITLE if title else HEIST
    cycles = 1 if defeat else 2
    beats = 3 if defeat else len(score) * 4
    if defeat:
        note(1, 38, 0, 1.45, 59)
        for index, pitch in enumerate((69, 65, 62)):
            note(0, pitch, index * .42, .62, 68 - index * 6)
        note(2, 50, .72, .95, 44)

    for cycle in range(0 if defeat else cycles):
        for bar, ((root, chord), melody) in enumerate(score):
            beat = cycle * beats + bar * 4
            chord_notes = {pitch % 12 for pitch in (*chord, root)}
            assert all(pitch % 12 in chord_notes for pitch in melody), (name, bar, melody)
            for index, pitch in enumerate(chord):
                offset = index * .055 + (.12 if title else .53)
                note(0, pitch, beat + offset, 2.2 if title else .57, 53 + index * 3)
                if not title:
                    note(0, pitch, beat + 2.62 + index * .02, .63, 42 + index * 2)
            note(1, root, beat, 1.36 if title else .63, 67)
            note(1, root + 7, beat + (2 if title else 1.58), .62 if title else .31, 55)
            if not title:
                note(1, root + 12, beat + 3, .46, 51)
                for offset, pitch, velocity in ((0, 36, 49), (1, 37, 43), (2.5, 42, 29), (3, 37, 45)):
                    note(9, pitch, beat + offset, .09, velocity)
            slots = ((.48, .82), (1.58, .54), (2.56, .76)) if title else ((1, .4), (2.17, .56))
            for index, (pitch, (offset, length)) in enumerate(zip(melody, slots)):
                note(3, pitch, beat + offset, length, 61 + index * 3)
            if bar % (2 if title else 4) == 1:
                note(2, melody[-1] + 12, beat + 3, .43, 42)

    track = bytearray()
    previous = 0
    for tick, _, message in sorted(events):
        track.extend(variable_length(tick - previous) + message)
        previous = tick
    track.extend(variable_length(cycles * beats * PPQ - previous) + b"\xff\x2f\x00")
    path.write_bytes(b"MThd" + struct.pack(">IHHH", 6, 0, 1, PPQ) + b"MTrk" + struct.pack(">I", len(track)) + track)
    return beats * tempo / 1_000_000


def render(soundfont):
    out = ROOT / "public" / "audio"
    out.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as temporary:
        directory = Path(temporary)
        for name in ("after-hours", "under-glass", "lights-out"):
            midi = directory / f"{name}.mid"
            wav = directory / f"{name}.wav"
            duration = write_score(midi, name)
            subprocess.run(
                ["fluidsynth", "-ni", "-q", "-r", "44100", "-g", ".8", "-F", str(wav), str(soundfont), str(midi)],
                check=True,
            )
            # Use the second cycle so the opening already contains the preceding release tails.
            audio = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-ss",
                     str(0 if name == "lights-out" else duration), "-i", str(wav), "-t", str(duration),
                     "-af", "loudnorm=I=-19:TP=-2:LRA=9", "-ar", "44100"]
            subprocess.run(audio + ["-c:a", "libvorbis", "-q:a", "4", str(out / f"{name}.ogg")], check=True)
            subprocess.run(audio + ["-c:a", "aac", "-b:a", "112k", "-movflags", "+faststart", str(out / f"{name}.m4a")], check=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("soundfont", type=Path)
    render(parser.parse_args().soundfont.resolve())
