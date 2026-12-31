"""HTTP server combining static web/ hosting with live Swagger OpenAPI REST API."""

from __future__ import annotations

import http.server
import json
from pathlib import Path
import socketserver
from typing import Type
from urllib.parse import parse_qs, urlsplit

from app.api.router import ApiRouter
from app.api.service import StarApiService


class ReusableThreadingTCPServer(socketserver.ThreadingTCPServer):
    """Responsive local server that can restart cleanly without port bind delays."""

    allow_reuse_address = True


def create_handler_class(
    web_root: Path, router: ApiRouter
) -> Type[http.server.SimpleHTTPRequestHandler]:
    """Build a request handler bound to web_root and ApiRouter via closure (DIP)."""
    directory = str(Path(web_root).resolve())

    class StarManagerHTTPRequestHandler(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs) -> None:
            super().__init__(*args, directory=directory, **kwargs)

        def do_OPTIONS(self) -> None:  # noqa: N802
            self.send_response(204)
            self._send_cors_headers()
            self.end_headers()

        def do_GET(self) -> None:  # noqa: N802
            parsed = urlsplit(self.path)
            path = parsed.path

            if path in {"/docs", "/docs/", "/swagger"}:
                self.send_response(302)
                self.send_header("Location", "/swagger/")
                self.end_headers()
                return

            result = router.dispatch("GET", path, parse_qs(parsed.query))
            if result is not None:
                status_code, payload = result
                body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
                self.send_response(status_code)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Content-Length", str(len(body)))
                self.send_header("Cache-Control", "no-store")
                self._send_cors_headers()
                self.end_headers()
                self.wfile.write(body)
                return

            super().do_GET()

        def _send_cors_headers(self) -> None:
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")

    return StarManagerHTTPRequestHandler


def create_api_server(
    host: str, port: int, web_root: Path
) -> ReusableThreadingTCPServer:
    """Instantiate the integrated web + Swagger REST API server."""
    service = StarApiService(web_root)
    router = ApiRouter(service)
    handler_cls = create_handler_class(web_root, router)
    return ReusableThreadingTCPServer((host, port), handler_cls)
