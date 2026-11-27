#!/usr/bin/env python3
"""Mock of the KVB status backend for developing and debugging the practice app.

Implements the older status and message endpoints, not the current login or
disruption APIs, plus:
  * data is saved to a JSON file and survives restarts (the real dev backend forgets it)
  * every request and response is printed, so you see exactly what the app sends
  * /mock/... endpoints to inspect, reset, seed and block a practice (test the 401 logout)

No packages needed (Python 3.8+ standard library; macOS python3 is enough).

    python3 CrisisConnect-App/apps/mobile/tool/mock_server.py                  # port 8080, all interfaces
    python3 CrisisConnect-App/apps/mobile/tool/mock_server.py --port 8081 --data /tmp/mock.json

This legacy mock cannot serve the current app's backend login.
"""

from __future__ import annotations

import argparse
import json
import socket
import sys
import threading
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

STATUSES = {"OPERATIONAL", "LIMITED", "CLOSED"}
TYPES = {"INFO", "SURVEY"}
DEMO_PRACTICE = "Praxis Dr. Huber"

# ── storage ──────────────────────────────────────────────────────────────────


def now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"


def parse_instant(text: str) -> datetime:
    return datetime.fromisoformat(text.replace("Z", "+00:00"))


def empty_state() -> dict:
    return {"nextStatusId": 1, "nextMessageId": 1, "statuses": [], "messages": [], "blocked": []}


class Store:
    """All data in one dict, written to disk after every change."""

    def __init__(self, path: Path):
        self.path = path
        self.lock = threading.Lock()
        self.state = empty_state()
        if path.exists():
            self.state.update(json.loads(path.read_text(encoding="utf-8")))

    def save(self) -> None:
        tmp = self.path.with_suffix(".tmp")
        tmp.write_text(json.dumps(self.state, ensure_ascii=False, indent=2), encoding="utf-8")
        tmp.replace(self.path)

    def reset(self) -> None:
        self.state = empty_state()
        self.save()

    def add_message(self, msg: dict) -> dict:
        msg = dict(msg, id=str(self.state["nextMessageId"]), sentAt=now(), answers=[])
        self.state["nextMessageId"] += 1
        self.state["messages"].append(msg)
        return msg

    def seed(self) -> None:
        self.add_message({
            "type": "INFO", "title": "Notdienst-Regelung ab heute",
            "body": "Bitte beachten Sie die geänderten Notdienstzeiten.", "options": [],
            "recipients": None, "target": None,
        })
        self.add_message({
            "type": "SURVEY", "title": "Können Sie arbeiten?",
            "body": "Hochwasser im Raum Regensburg.",
            "options": ["Geöffnet", "Eingeschränkt", "Geschlossen"],
            "recipients": [DEMO_PRACTICE], "target": None,
        })
        self.save()


# ── validation helpers ───────────────────────────────────────────────────────


class ApiError(Exception):
    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status
        self.message = message


def require_str(obj: dict, key: str, lo: int, hi: int, nullable: bool = False):
    value = obj.get(key)
    if value is None:
        if nullable:
            return None
        raise ApiError(400, f"'{key}' is required")
    if not isinstance(value, str) or len(value.strip()) < lo or len(value) > hi:
        raise ApiError(400, f"'{key}' must be a string of {lo}-{hi} characters")
    return value


def require_number(obj: dict, key: str, lo: float, hi: float, exclusive_lo: bool = False) -> float:
    value = obj.get(key)
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ApiError(400, f"target.{key} must be a number")
    if value > hi or value < lo or (exclusive_lo and value == lo):
        raise ApiError(400, f"target.{key} is out of range")
    return value


# ── response shapes (exactly as in openapi.yaml) ─────────────────────────────


def recipients_count(msg: dict):
    return None if msg["recipients"] is None else len(msg["recipients"])


def message_summary(msg: dict) -> dict:
    return {
        "id": msg["id"], "type": msg["type"], "title": msg["title"], "body": msg["body"],
        "sentAt": msg["sentAt"], "options": msg["options"],
        "recipients": recipients_count(msg), "answered": len(msg["answers"]),
        "target": msg["target"],
    }


def practice_message(msg: dict, practice: str) -> dict:
    own = next((a["answer"] for a in msg["answers"] if a["practiceName"] == practice), None)
    return {
        "id": msg["id"], "type": msg["type"], "title": msg["title"], "body": msg["body"],
        "sentAt": msg["sentAt"], "options": msg["options"], "answer": own,
    }


def addressed_to(msg: dict, practice: str) -> bool:
    return msg["recipients"] is None or practice in msg["recipients"]


# ── HTTP handler ─────────────────────────────────────────────────────────────


class Handler(BaseHTTPRequestHandler):
    store: Store
    server_version = "KvbMockBackend/1.0"

    # quiet default log; we print our own
    def log_message(self, *_):
        pass

    # CORS so the Flutter web build can call the mock, too
    def cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, X-Practice-Name, Authorization")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")

    def do_OPTIONS(self):
        self.send_response(204)
        self.cors()
        self.end_headers()

    def do_GET(self):
        self.dispatch("GET")

    def do_POST(self):
        self.dispatch("POST")

    # ── plumbing

    def dispatch(self, method: str):
        url = urlsplit(self.path)
        parts = [p for p in url.path.split("/") if p]
        self.query = parse_qs(url.query)
        self.req_body = None
        raw = b""
        if method == "POST":
            length = int(self.headers.get("Content-Length") or 0)
            raw = self.rfile.read(length) if length else b""
        try:
            if method == "POST":
                try:
                    self.req_body = json.loads(raw.decode("utf-8")) if raw else {}
                except (ValueError, UnicodeDecodeError):
                    raise ApiError(400, "body is not valid JSON")
            with self.store.lock:
                status, payload = self.route(method, parts)
                if method == "POST" and 200 <= status < 300:
                    self.store.save()
        except ApiError as err:
            status, payload = err.status, {"error": err.message}
        except Exception as err:  # keep the server alive while debugging
            status, payload = 500, {"error": f"mock server bug: {err!r}"}
        self.reply(method, raw, status, payload)

    def reply(self, method: str, raw: bytes, status: int, payload):
        body = b"" if payload is None else json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.cors()
        if payload is not None:
            self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
        self.log_exchange(method, raw, status, body)

    def log_exchange(self, method, raw, status, body):
        if self.path.startswith("/api/practice/messages") and method == "GET" and status == 200 \
                and not self.server.verbose:  # type: ignore[attr-defined]
            return  # the app polls every 5 s; use --verbose to see these
        practice = self.headers.get("X-Practice-Name")
        who = f"  [{unquote(practice)}]" if practice else ""
        stamp = datetime.now().strftime("%H:%M:%S")
        print(f"{stamp} {method} {self.path} -> {status}{who}")
        if raw:
            print(f"         request:  {raw.decode('utf-8', 'replace')[:2000]}")
        if body and (status >= 400 or method == "POST"):
            print(f"         response: {body.decode('utf-8', 'replace')[:2000]}")
        sys.stdout.flush()

    def practice_name(self) -> str:
        header = self.headers.get("X-Practice-Name")
        if not header:
            raise ApiError(400, "X-Practice-Name header is missing")
        name = unquote(header).strip()
        if not name or len(name) > 200:
            raise ApiError(400, "X-Practice-Name must be 1-200 characters")
        if name in self.store.state["blocked"]:
            raise ApiError(401, f"practice '{name}' is blocked (mock)")
        return name

    # ── routes

    def route(self, method: str, parts: list[str]):
        s = self.store.state
        route = (method, "/".join(parts))
        n = len(parts)
        if route == ("GET", ""):
            return 200, {"mock": True, "endpoints": "see contracts/openapi.yaml", "debug": "/mock/state"}
        if route == ("GET", "api/status"):
            return 200, self.list_status()
        if route == ("POST", "api/status"):
            return 201, self.create_status()
        if route == ("GET", "api/kvb/messages"):
            return 200, [message_summary(m) for m in reversed(s["messages"])]
        if route == ("POST", "api/kvb/messages"):
            return 201, message_summary(self.create_message())
        if method == "GET" and n == 5 and parts[:3] == ["api", "kvb", "messages"] and parts[4] == "answers":
            return 200, self.answer_report(self.find_message(parts[3]))
        if route == ("GET", "api/practice/messages"):
            name = self.practice_name()
            return 200, [practice_message(m, name) for m in reversed(s["messages"]) if addressed_to(m, name)]
        if method == "POST" and n == 5 and parts[:3] == ["api", "practice", "messages"] and parts[4] == "answers":
            return self.answer(parts[3]), None
        # debug helpers (not part of the real API)
        if route == ("GET", "mock/state"):
            return 200, s
        if route == ("POST", "mock/reset"):
            self.store.reset()
            return 200, {"reset": True}
        if route == ("POST", "mock/seed"):
            self.store.seed()
            return 200, {"seeded": True}
        if route in (("POST", "mock/block"), ("POST", "mock/unblock")):
            body = self.req_body if isinstance(self.req_body, dict) else {}
            name = require_str(body, "practiceName", 1, 200).strip()
            if parts[1] == "block" and name not in s["blocked"]:
                s["blocked"].append(name)
            if parts[1] == "unblock":
                s["blocked"] = [b for b in s["blocked"] if b != name]
            return 200, {"blocked": s["blocked"]}
        raise ApiError(404, f"no route {method} {self.path}")

    def list_status(self):
        rows = self.store.state["statuses"]
        since = self.query.get("since", [None])[0]
        if since is not None:
            try:
                limit = parse_instant(since)
            except ValueError:
                raise ApiError(400, "'since' is not an ISO 8601 instant")
            rows = [r for r in rows if parse_instant(r["updatedAt"]) > limit]
        return list(reversed(rows))

    def create_status(self):
        b = self.req_body
        if not isinstance(b, dict):
            raise ApiError(400, "body must be an object")
        name = require_str(b, "practiceName", 1, 200).strip()
        if name in self.store.state["blocked"]:
            raise ApiError(401, f"practice '{name}' is blocked (mock)")
        status = b.get("status")
        if status not in STATUSES:
            raise ApiError(400, f"'status' must be one of {sorted(STATUSES)}")
        message = require_str(b, "message", 0, 255, nullable=True)
        row = {"id": self.store.state["nextStatusId"], "practiceName": name, "status": status,
               "message": message, "updatedAt": now()}
        self.store.state["nextStatusId"] += 1
        self.store.state["statuses"].append(row)
        return row

    def create_message(self):
        b = self.req_body
        if not isinstance(b, dict):
            raise ApiError(400, "body must be an object")
        mtype = b.get("type")
        if mtype not in TYPES:
            raise ApiError(400, "'type' must be INFO or SURVEY")
        title = require_str(b, "title", 1, 120)
        body = require_str(b, "body", 0, 2000, nullable=True)
        options = b.get("options") or []
        if not isinstance(options, list) or not all(isinstance(o, str) and 1 <= len(o) <= 60 for o in options):
            raise ApiError(400, "'options' must be strings of 1-60 characters")
        if mtype == "SURVEY" and not (2 <= len(options) <= 6 and len(set(options)) == len(options)):
            raise ApiError(400, "a SURVEY needs 2-6 distinct options")
        if mtype == "INFO" and options:
            raise ApiError(400, "an INFO message must not have options")
        recipients = b.get("recipients")
        if recipients is not None:
            if (not isinstance(recipients, list) or not 1 <= len(recipients) <= 20000
                    or not all(isinstance(r, str) and 1 <= len(r) <= 200 for r in recipients)):
                raise ApiError(400, "'recipients' must be 1-20000 names of 1-200 characters")
            recipients = list(dict.fromkeys(r.strip() for r in recipients))
        target = b.get("target")
        if target is not None:
            if not isinstance(target, dict):
                raise ApiError(400, "'target' must be an object")
            target = {
                "lat": require_number(target, "lat", -90, 90),
                "lon": require_number(target, "lon", -180, 180),
                "radiusKm": require_number(target, "radiusKm", 0, 500, exclusive_lo=True),
                "label": require_str(target, "label", 0, 120, nullable=True),
            }
        return self.store.add_message({"type": mtype, "title": title, "body": body, "options": options,
                                       "recipients": recipients, "target": target})

    def find_message(self, mid: str) -> dict:
        for m in self.store.state["messages"]:
            if m["id"] == mid:
                return m
        raise ApiError(404, f"unknown message {mid}")

    def answer_report(self, msg: dict) -> dict:
        counts = {o: 0 for o in msg["options"]}
        for a in msg["answers"]:
            counts[a["answer"]] = counts.get(a["answer"], 0) + 1
        answered = {a["practiceName"] for a in msg["answers"]}
        pending = None if msg["recipients"] is None else [r for r in msg["recipients"] if r not in answered]
        return {
            "id": msg["id"], "recipients": recipients_count(msg), "answered": len(msg["answers"]),
            "counts": counts,
            "answers": sorted(msg["answers"], key=lambda a: a["answeredAt"], reverse=True),
            "pending": pending,
        }

    def answer(self, mid: str) -> int:
        name = self.practice_name()
        msg = self.find_message(mid)
        if not addressed_to(msg, name):
            raise ApiError(404, f"message {mid} is not addressed to '{name}'")
        if msg["type"] != "SURVEY":
            raise ApiError(400, "message is not a SURVEY")
        b = self.req_body
        answer = require_str(b if isinstance(b, dict) else {}, "answer", 1, 60)
        if answer not in msg["options"]:
            raise ApiError(400, f"answer must be one of {msg['options']}")
        for a in msg["answers"]:
            if a["practiceName"] == name:
                a.update(answer=answer, answeredAt=now())
                return 200
        msg["answers"].append({"practiceName": name, "answer": answer, "answeredAt": now()})
        return 201


# ── main ─────────────────────────────────────────────────────────────────────


def lan_addresses() -> list[str]:
    addresses = set()
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("10.255.255.255", 1))
            addresses.add(s.getsockname()[0])
    except OSError:
        pass
    return sorted(a for a in addresses if not a.startswith("127."))


def main() -> None:
    default_data = Path(__file__).with_name("mock_server_data.json")
    parser = argparse.ArgumentParser(description="Mock KVB backend for the practice app")
    parser.add_argument("--port", type=int, default=8080, help="default 8080 (same as the real backend)")
    parser.add_argument("--host", default="0.0.0.0", help="default: all interfaces, so a phone can reach it")
    parser.add_argument("--data", type=Path, default=default_data, help=f"JSON file (default {default_data.name})")
    parser.add_argument("--reset", action="store_true", help="start with empty data")
    parser.add_argument("--no-seed", action="store_true", help="do not add demo messages to empty data")
    parser.add_argument("--verbose", action="store_true", help="also log the app's 5-second polling")
    args = parser.parse_args()

    store = Store(args.data)
    if args.reset:
        store.reset()
    if not store.state["messages"] and not args.no_seed:
        store.seed()

    Handler.store = store
    try:
        server = ThreadingHTTPServer((args.host, args.port), Handler)
    except OSError as err:
        sys.exit(f"Port {args.port} is busy ({err.strerror}). Stop the other server or use --port 8081.")
    server.verbose = args.verbose  # type: ignore[attr-defined]

    print(f"Mock KVB backend on port {args.port}. Data: {args.data}")
    print(f"  This Mac:     http://localhost:{args.port}/")
    for ip in lan_addresses():
        print(f"  Phone (WLAN): http://{ip}:{args.port}/   -> type '{ip}:{args.port}' as Server-Adresse")
    print("  Debug: GET /mock/state, POST /mock/reset | seed | block | unblock. Ctrl+C to stop.\n")
    sys.stdout.flush()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nstopped")


if __name__ == "__main__":
    main()
