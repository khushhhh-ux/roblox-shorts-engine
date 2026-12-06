#!/usr/bin/env python3
"""
TTS Generator for roblox-shorts engine.
Uses Windows Edge TTS (built-in, free, no API key needed).
Outputs: voice.mp3 + voice/timing.json
"""

import asyncio
import json
import os
import sys
import edge_tts
from pathlib import Path

# Story text - each beat becomes one voice line
BEATS = [
    "In this town, every time you huss, a hammer appears over your head and slams down.",
    "A tiny huss makes a toy hammer. A real huss makes a sledgehammer that leaves a crater.",
    "Last week the mayor hussed at a ribbon cutting. Spent the ceremony in a 3-foot hole.",
    "So nobody husses. Construction workers wear triple hard hats. The cinema only shows silent films.",
    "And me? I'm the cameraman. I don't huss. I document. Zero huss streak: 847 days.",
    "My little brother? He's a builder. Carries a wrench everywhere. Fixed the slide, the gate, Mrs. Chen's toaster. 14 fixes this month.",
    "Then Tuesday. Scaffold collapse at the high-rise. Brother's on level 12. 5,000 pounds of steel on his leg.",
    "Then I got an idea. A hammer big enough could lift 5,000 pounds. But I'd have to huss.",
    "Try one. A whisper huss. 'Huss.' Toy hammer. Lifts my shoelace. 0.02 pounds.",
    "Try two. A mutter huss. 'Huss huss.' Mallet. Lifts my coffee thermos. 1.3 pounds.",
    "Try three. A fake huss. Forced. 'HUSS HUSS HUSS.' Sledgehammer. Crater. 47 pounds. Still not 5,000.",
    "I was out of tries. Except one. The thing I never say. 'I'm scared I'm not funny anymore.'",
    "POOF. A hammer the size of a school bus. Slammed the steel beam 20 feet up. Brother walked out.",
    "But I couldn't stop hussing. Kept going. 'Scared I'll never get a real job.' 'Scared Mom's disappointed.' Hammers wouldn't stop.",
    "Brother yelled up, 'Think of something boring!' 'Homework.' Nothing. 'Dentist.' Nothing.",
    "Then the whole town looked up. 400 people saw the hammer tower. And 400 people hussed at once.",
    "The sky filled with hammers. The mayor. The firefighter. My teacher from 3rd grade. We all floated down by dinner.",
    "Brother came down on a claw hammer. Gave me his wrench. 'Fixed it.'",
    "Now the mayor wears TWO hard hats. And I've got a wrench. Still 0 huss streak though. Tomorrow's day 848."
]

# Voice settings - Edge TTS voices
# Male narrator voices: en-US-GuyNeural, en-US-ChristopherNeural, en-US-EricNeural
# Kid-like: en-US-JennyNeural (higher pitch), en-US-AriaNeural
VOICE = "en-US-GuyNeural"  # Change to preferred voice
RATE = "+0%"  # Speed: -50% to +100%
VOLUME = "+0%"  # Volume: -50% to +100%

OUTPUT_DIR = Path(__file__).parent
VOICE_DIR = OUTPUT_DIR / "voice"
VOICE_DIR.mkdir(exist_ok=True)

MP3_PATH = VOICE_DIR / "voice.mp3"
TIMING_PATH = VOICE_DIR / "timing.json"


async def generate_tts():
    """Generate combined MP3 and word-level timing."""

    print(f"Generating TTS with voice: {VOICE}")
    print(f"Output: {MP3_PATH}")
    print(f"Timing: {TIMING_PATH}")
    print(f"Total lines: {len(BEATS)}")
    print("-" * 50)

    # Build SSML for word-level timing
    ssml_parts = ['<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-US">']

    for i, line in enumerate(BEATS):
        ssml_parts.append(f'<p><s xml:id="line{i}">{line}</s></p>')

    ssml_parts.append('</speak>')
    ssml = "\n".join(ssml_parts)

    # Generate audio with word boundaries
    communicate = edge_tts.Communicate(ssml, VOICE, rate=RATE, volume=VOLUME)

    # Collect word timings
    word_timings = []
    line_start_times = []
    current_line = 0
    line_word_start = None

    # Stream audio to file while collecting timings
    with open(MP3_PATH, "wb") as audio_file:
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                audio_file.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                # Word boundary events give us exact timing
                word_info = {
                    "word": chunk["text"],
                    "offset": chunk["offset"] / 10_000_000,  # Convert to seconds
                    "duration": chunk["duration"] / 10_000_000
                }
                word_timings.append(word_info)

    print(f"Audio saved: {MP3_PATH}")
    print(f"Word boundaries captured: {len(word_timings)}")

    # Now get sentence-level timing by re-running with sentence boundaries
    # Edge TTS doesn't give sentence boundaries directly, so we approximate
    # by grouping words per line

    lines_timing = []
    word_idx = 0

    for i, line in enumerate(BEATS):
        line_words = line.split()
        line_word_count = len(line_words)

        if word_idx < len(word_timings):
            line_start = word_timings[word_idx]["offset"]
            end_idx = min(word_idx + line_word_count, len(word_timings)) - 1
            line_end = word_timings[end_idx]["offset"] + word_timings[end_idx]["duration"]

            # Collect words for this line
            line_words_timing = []
            for j in range(line_word_count):
                if word_idx + j < len(word_timings):
                    w = word_timings[word_idx + j]
                    line_words_timing.append({
                        "word": w["word"],
                        "start": round(w["offset"] - line_start, 3),
                        "end": round(w["offset"] + w["duration"] - line_start, 3)
                    })

            lines_timing.append({
                "index": i,
                "text": line,
                "start": round(line_start, 3),
                "end": round(line_end, 3),
                "duration": round(line_end - line_start, 3),
                "words": line_words_timing
            })

            word_idx += line_word_count
        else:
            # Fallback
            lines_timing.append({
                "index": i,
                "text": line,
                "start": 0,
                "end": 0,
                "duration": 0,
                "words": []
            })

    total_duration = lines_timing[-1]["end"] if lines_timing else 0

    timing_data = {
        "duration": round(total_duration, 3),
        "lines": lines_timing
    }

    with open(TIMING_PATH, "w", encoding="utf-8") as f:
        json.dump(timing_data, f, indent=2)

    print(f"Timing saved: {TIMING_PATH}")
    print(f"Total duration: {total_duration:.2f}s ({total_duration/60:.1f} min)")
    print("-" * 50)

    # Print summary
    for line in lines_timing:
        print(f"  Line {line['index']+1:2d}: {line['start']:6.2f}s - {line['end']:6.2f}s ({line['duration']:.2f}s) | {line['text'][:60]}...")

    return timing_data


def main():
    try:
        asyncio.run(generate_tts())
        print("\n✅ Done! Run the render command:")
        print(f"  cd \"{OUTPUT_DIR}\"")
        print(f"  node render.mjs video --lite=0.6 --fps=30")
    except Exception as e:
        print(f"\n❌ Error: {e}")
        print("\nMake sure edge-tts is installed:")
        print("  pip install edge-tts --break-system-packages")
        sys.exit(1)


if __name__ == "__main__":
    main()