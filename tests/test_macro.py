"""Unit and HTTP API tests for the Macro Engine and macro endpoints."""

from __future__ import annotations

import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from backend.config_store import ConfigStore  # noqa: E402
from backend.macro_engine import (  # noqa: E402
    MACRO_EXTRA_INFO,
    MacroEngine,
    normalize_macro_bindings,
    normalize_macro_events,
    normalize_macros,
)
from backend.server import StudioState, create_server, serve_in_thread  # noqa: E402
from tests.test_api import Client, FakeTransport  # noqa: E402


def test_normalize_macros_and_bindings() -> None:
    events = normalize_macro_events([
        {"type": "key_down", "vk": 65, "label": "A"},
        {"type": "delay", "ms": 999999},
        {"type": "key_up", "vk": 65, "label": "A"},
        {"type": "mouse_down", "button": "right"},
        {"type": "mouse_up", "button": "bad_btn"},
        {"type": "invalid", "vk": 10},
        {"type": "key_down", "vk": 999},
    ])
    assert len(events) == 5
    assert events[1] == {"type": "delay", "ms": 60000}
    assert events[3] == {"type": "mouse_down", "button": "right"}
    assert events[4] == {"type": "mouse_up", "button": "left"}

    macros = normalize_macros([{"id": "m1", "name": "Combo", "events": events}])
    assert len(macros) == 1 and macros[0]["id"] == "m1"

    bindings = normalize_macro_bindings({
        "del": {"macroId": "m1", "vk": 0x2E, "mode": "repeat", "repeatCount": 300, "enabled": True},
        "bad": {"macroId": "", "vk": 65},
    })
    assert list(bindings.keys()) == ["del"]
    assert bindings["del"]["repeatCount"] == 255


def test_macro_engine_playback_modes_and_recursion_guard() -> None:
    sent: list[dict] = []
    engine = MacroEngine(sender=lambda ev: sent.append(dict(ev)), enable_hook=False)
    engine.configure(
        macros=[
            {
                "id": "m1",
                "name": "AB",
                "events": [
                    {"type": "key_down", "vk": 65, "label": "A"},
                    {"type": "delay", "ms": 5},
                    {"type": "key_up", "vk": 65, "label": "A"},
                ],
            }
        ],
        bindings={
            "del": {"macroId": "m1", "vk": 0x2E, "mode": "repeat", "repeatCount": 2, "enabled": True},
        },
        enabled=True,
    )

    # Synthetic events tagged with MACRO_EXTRA_INFO must never be suppressed
    assert engine._handle_key_event(0x2E, True, MACRO_EXTRA_INFO) is False

    # Real press on bound Del triggers 2 repeats
    assert engine._handle_key_event(0x2E, True, 0) is True
    assert engine._handle_key_event(0x2E, False, 0) is True
    time.sleep(0.12)
    assert len(sent) == 4
    assert [e["type"] for e in sent] == ["key_down", "key_up", "key_down", "key_up"]

    # Recording mode suppresses trigger execution
    sent.clear()
    engine.set_recording(True)
    assert engine._handle_key_event(0x2E, True, 0) is False
    engine.set_recording(False)
    engine.shutdown()


def test_macro_api_endpoints_and_config_roundtrip(tmp_path: Path) -> None:
    sent: list[dict] = []
    store = ConfigStore(tmp_path / "cfg", apply_startup=False)
    engine = MacroEngine(sender=lambda ev: sent.append(dict(ev)), enable_hook=False)
    state = StudioState(
        transport=FakeTransport(),
        config_store=store,
        enumerator=lambda: [],
        static_dir=tmp_path / "nostatic",
        allow_auto_sync=False,
        legacy_gif=tmp_path / "missing.gif",
        macro_engine=engine,
    )
    server = create_server(0, state)
    serve_in_thread(server)
    c = Client(server.url)
    try:
        code, cfg = c.get("/api/config")
        assert code == 200 and cfg["macroEngineEnabled"] is True and cfg["macros"] == []

        cfg["macros"] = [
            {
                "id": "m-test",
                "name": "Test Click",
                "events": [
                    {"type": "mouse_down", "button": "left"},
                    {"type": "delay", "ms": 5},
                    {"type": "mouse_up", "button": "left"},
                ],
            }
        ]
        cfg["macroBindings"] = {
            "pgup": {"macroId": "m-test", "vk": 0x21, "mode": "once", "repeatCount": 1, "enabled": True}
        }
        code, saved = c.post("/api/config", cfg)
        assert code == 200 and len(saved["macros"]) == 1 and "pgup" in saved["macroBindings"]

        code, st = c.get("/api/macros/status")
        assert code == 200 and st["macroCount"] == 1 and st["bindingCount"] == 1

        code, res = c.post("/api/macros/play", {"macroId": "m-test", "mode": "once", "repeatCount": 1})
        assert code == 200 and res["ok"] is True
        time.sleep(0.08)
        assert [e["type"] for e in sent] == ["mouse_down", "mouse_up"]

        assert c.post("/api/macros/recording", {"active": True})[0] == 200
        assert c.get("/api/macros/status")[1]["recording"] is True
        assert c.post("/api/macros/recording", {"active": False})[0] == 200
        assert c.post("/api/macros/stop")[0] == 200
        assert c.post("/api/macros/play", {"macroId": "missing"})[0] == 404
    finally:
        state.shutdown()
        server.shutdown()
        server.server_close()
