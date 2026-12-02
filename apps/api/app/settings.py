"""App settings an admin can change without a redeploy (voices, AI models, session length). Never secrets.

A value saved in the `settings` table wins; otherwise the environment variable, then the built-in default,
so nothing changes until an admin saves something.
"""

import logging
import os
import re
import time

from app import db

log = logging.getLogger("uvicorn.error")
CACHE_SECONDS = 60

_VOICE = re.compile(r"^[\w.:-]{1,100}$")  # Azure names like en-IN-AartiNeural, Plivo ids, HD "name:DragonHD..."
_MODEL = re.compile(r"^[\w.:-]{1,80}$")
_RATE = re.compile(r"^([+-]\d{1,2}%)?$")  # "" = normal speed
_TEXT = re.compile(r"^[^\x00-\x1f]{0,300}$")  # one line of plain text, no control characters
_VERSION = re.compile(r"^(\d{1,4}(\.\d{1,4}){0,2})?$")  # "" = no check, else 1, 1.2 or 1.2.3
_URL = re.compile(r"^https://[^\s\x00-\x1f]{1,290}$")

# key: (environment variable, default, check, help shown in admin)
SPEC: dict[str, tuple[str | None, str, object, str]] = {
    "tts_provider": ("TTS_PROVIDER", "plivo", {"plivo", "azure", "browser"},
                     "plivo: Plivo first, Azure if it fails. azure: Azure only. browser: no server voice (free; the device reads aloud)."),
    "plivo_voice": ("PLIVO_TTS_VOICE", "3gVUACYdS3ibtu8qPruB", _VOICE, "Plivo voice id for English (default: Prerna, en-IN)."),
    "plivo_voice_hindi": ("PLIVO_TTS_VOICE_HINDI", "6uWzc4xFj31t4jNJUaED", _VOICE, "Plivo voice id for Hindi script (default: Meera)."),
    "azure_voice": ("AZURE_TTS_VOICE", "en-IN-AartiNeural", _VOICE, "Azure voice for English, e.g. en-IN-NeerjaNeural."),
    "azure_voice_hindi": ("AZURE_TTS_VOICE_HINDI", "hi-IN-SwaraNeural", _VOICE, "Azure voice for Hindi script."),
    "azure_rate": ("AZURE_TTS_RATE", "", _RATE, "Azure speaking speed, e.g. +10% or -5%. Empty = normal. HD voices ignore it."),
    "openai_model": ("OPENAI_MODEL", "gpt-5.4-mini", _MODEL, "OpenAI model for conversations, feedback and quizzes."),
    "openai_stt_model": ("OPENAI_STT_MODEL", "gpt-transcribe", _MODEL, "OpenAI speech-to-text model."),
    "session_turns": (None, "10", range(3, 31), "Between 3 and 30. Each extra reply costs more AI and voice time."),
    # Limits
    "resume_max_mb": (None, "2", range(1, 11), "Largest resume a learner can upload, in MB (1-10)."),
    "resume_max_pages": (None, "5", range(1, 21), "Pages of the resume the AI reads (1-20)."),
    "word_chain_turn_seconds": (None, "15", range(5, 61), "Seconds to say a word in Word Chain (5-60)."),
    "daily_word_tries": (None, "6", range(3, 11), "Guesses allowed in Daily Word (3-10). Changing it mid-day affects today's game."),
    "requests_per_minute": (None, "60", range(10, 601), "API calls one learner can make per minute (10-600). Stops abuse."),
    # XP rewards
    "xp_daily_word_bonus": (None, "20", range(0, 201), "XP for using the Daily Word in a spoken sentence."),
    "xp_word_chain_win": (None, "20", range(0, 201), "Bonus XP for winning Word Chain."),
    "xp_quiz_correct": (None, "2", range(0, 51), "XP per correct quiz answer."),
    "twister_pass_mark": (None, "80", range(50, 101), "Accuracy % needed to unlock the next tongue twister level."),
    # Messages to learners
    "maintenance_mode": (None, "off", {"off", "on"}, "on: both apps show the message below and learners can't practise. Admin keeps working."),
    "maintenance_message": (None, "We're making Rakkoon better. Back soon!", _TEXT, "Shown while maintenance mode is on."),
    "announcement": (None, "", _TEXT, "A short message at the top of web and mobile. Empty = no banner."),
    # Server
    "api_url": (None, "", _URL, "Where web and mobile send API calls, e.g. https://api2.example.com. Only a server on this same "
                "database. Apps check it answers before switching. Empty = the address built into each app."),
    # Mobile app updates (compared with "version" in apps/mobile/app.json)
    "min_app_version": (None, "", _VERSION, "Older mobile apps must update before they can be used, e.g. 1.2.0. Empty = never forced."),
    "latest_app_version": (None, "", _VERSION, "Older mobile apps are offered an update they can skip, e.g. 1.3.0. Empty = no prompt."),
    "app_update_url": (None, "https://play.google.com/store/apps/details?id=com.rakkoon.app", _URL,
                       "Where the Update button opens (Play Store page or a direct APK link)."),
}

_cache: tuple[float, dict[str, str]] | None = None


def _saved() -> dict[str, str]:
    # shortcut: each server instance caches for CACHE_SECONDS, so other instances see a change within a minute.
    global _cache
    if _cache is None or time.monotonic() - _cache[0] > CACHE_SECONDS:
        try:
            with db.connect() as con:
                rows = {r["key"]: r["value"] for r in con.execute("select key, value from settings")}
        except Exception as e:  # a database blip must not silence the voice or the AI: fall back to defaults
            log.error("Settings unavailable (%s); using defaults.", type(e).__name__)
            rows = {}
        _cache = (time.monotonic(), rows)
    return _cache[1]


def clear_cache() -> None:
    global _cache
    _cache = None


def default(key: str) -> str:
    env, fallback, _, _ = SPEC[key]
    return (os.environ.get(env) or fallback).strip() if env else fallback


def get(key: str) -> str:
    return _saved().get(key) or default(key)


def get_int(key: str) -> int:
    return int(get(key))


def valid(key: str, value: str) -> bool:
    check = SPEC[key][2]
    if isinstance(check, set):
        return value in check
    if isinstance(check, range):
        return value.isdigit() and int(value) in check
    return bool(check.match(value))


def save(changes: dict[str, str]) -> None:
    """Store values; an empty value removes the override (back to the default). Caller validates first."""
    with db.connect() as con:
        for key, value in changes.items():
            if value == "":
                con.execute("delete from settings where key = ?", (key,))
            else:
                con.execute("insert into settings (key, value) values (?, ?) "
                            "on conflict (key) do update set value = excluded.value", (key, value))
    clear_cache()


def all_settings() -> list[dict]:
    saved = _saved()
    out = []
    for key, (_, _, check, help_text) in SPEC.items():
        out.append({"key": key, "value": get(key), "default": default(key), "saved": key in saved, "help": help_text,
                    "options": sorted(check) if isinstance(check, set) else None})
    return out
