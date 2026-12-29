"""Unit tests for Repository domain model."""

from __future__ import annotations

import unittest

from app.models.repository import Repository


class TestRepositoryModel(unittest.TestCase):
    def test_defaults_and_to_dict(self) -> None:
        repo = Repository(
            name="demo",
            owner="alice",
            full_name="alice/demo",
            url="https://github.com/alice/demo",
        )
        payload = repo.to_dict()
        self.assertEqual(payload["name"], "demo")
        self.assertEqual(payload["owner"], "alice")
        self.assertEqual(payload["fullName"], "alice/demo")
        self.assertEqual(payload["language"], "Others")
        self.assertEqual(payload["topics"], [])
        self.assertEqual(payload["stars"], 0)
        self.assertEqual(payload["forks"], 0)
        self.assertFalse(payload["isArchived"])
        self.assertEqual(payload["createdAt"], "")
        self.assertEqual(payload["starredAt"], "")
        self.assertEqual(payload["updatedAt"], "")

    def test_from_dict_supports_camel_and_snake_case(self) -> None:
        camel = Repository.from_dict(
            {
                "name": "fast",
                "owner": "tiangolo",
                "fullName": "tiangolo/fast",
                "url": "https://github.com/tiangolo/fast",
                "description": "Fast API",
                "language": "Python",
                "topics": ["python", "api"],
                "stars": 1200,
                "forks": 99,
                "isArchived": True,
                "createdAt": "2019-01-01T00:00:00Z",
                "starredAt": "2026-08-01T00:00:00Z",
                "updatedAt": "2026-08-10T00:00:00Z",
            }
        )
        self.assertEqual(camel.full_name, "tiangolo/fast")
        self.assertTrue(camel.is_archived)
        self.assertEqual(camel.created_at, "2019-01-01T00:00:00Z")
        self.assertEqual(camel.starred_at, "2026-08-01T00:00:00Z")

        snake = Repository.from_dict(
            {
                "name": "verilog-core",
                "owner": "ee",
                "full_name": "ee/verilog-core",
                "url": "https://github.com/ee/verilog-core",
                "language": "",
                "is_archived": False,
                "created_at": "2022-05-05T00:00:00Z",
                "starred_at": "2026-09-01T00:00:00Z",
                "updated_at": "2026-09-02T00:00:00Z",
            }
        )
        self.assertEqual(snake.full_name, "ee/verilog-core")
        self.assertEqual(snake.language, "Others")
        self.assertEqual(snake.created_at, "2022-05-05T00:00:00Z")

    def test_round_trip_serialization(self) -> None:
        original = Repository(
            name="riscv",
            owner="lab",
            full_name="lab/riscv",
            url="https://github.com/lab/riscv",
            description="RISC-V RTL",
            language="Verilog",
            topics=["riscv", "rtl", "fpga"],
            stars=450,
            forks=42,
            is_archived=False,
            created_at="2023-01-10T10:00:00Z",
            starred_at="2026-10-01T12:00:00Z",
            updated_at="2026-10-05T12:00:00Z",
        )
        reconstructed = Repository.from_dict(original.to_dict())
        self.assertEqual(reconstructed, original)


if __name__ == "__main__":
    unittest.main()
