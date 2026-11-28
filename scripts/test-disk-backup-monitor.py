"""Check per-target monitoring with synthetic service receipts and snapshots."""

from datetime import datetime, timedelta
import importlib.util
import json
import os
from pathlib import Path
import socket
import tempfile
import unittest
from unittest.mock import patch


spec = importlib.util.spec_from_file_location("disk_backup_monitor", Path(__file__).with_name("disk-backup-monitor.py"))
monitor = importlib.util.module_from_spec(spec)
spec.loader.exec_module(monitor)


class MonitorTest(unittest.TestCase):
    def test_shared_monitor_detects_gitea_missing_and_success_independently(self):
        with tempfile.TemporaryDirectory() as scratch:
            state = Path(scratch)
            timer_file = state / "schedule.timer"
            timer_file.touch()
            now = datetime(2026, 11, 28, 6, 0, tzinfo=monitor.SHANGHAI)
            before = (now - timedelta(days=2)).timestamp()
            os.utime(timer_file, (before, before))
            service = {
                "LoadState": "loaded", "FragmentPath": str(timer_file), "ActiveState": "inactive",
                "SubState": "dead", "Result": "success", "NRestarts": "0",
            }
            timer = {
                "ActiveState": "active", "UnitFileState": "enabled", "NextElapseUSecRealtime": "tomorrow",
                "TimersCalendar": "OnCalendar=*-*-* 05:00:00 Asia/Shanghai",
            }
            start = now.replace(hour=5, minute=0)
            finish = start + timedelta(minutes=1)

            def record(result="success"):
                return {"id":"1" * 32, "started_at":start.isoformat(), "finished_at":finish.isoformat(),
                        "result":result, "exit_status":"0" if result == "success" else "1"}

            def snapshot(tag):
                return {"id":"b" * 64, "hostname":socket.gethostname(), "tags":[tag], "time":start.isoformat()}

            def write_receipt(name, result="success"):
                entry = record(result)
                payload = {"latest":entry}
                if result == "success":
                    payload["last_success"] = entry
                (state / name).write_text(json.dumps(payload))

            known_gitea = False
            rows = [snapshot("pi-coffee-awang-files")]

            def properties(unit, _names):
                if unit == monitor.TIMER_UNIT:
                    return timer
                if unit == monitor.TARGETS["gitea"][0] and not known_gitea:
                    return {"LoadState":"not-found"}
                return service

            with (patch.object(monitor, "STATE", state), patch.object(monitor, "TIMER_FILE", timer_file),
                  patch.object(monitor, "stamp", return_value=now), patch.object(monitor, "unit_properties", side_effect=properties),
                  patch.object(monitor, "settings", return_value={"restic":"/restic", "repository":"/repo"}),
                  patch.object(monitor, "backup_disk_available", return_value=True),
                  patch.object(monitor, "read_command", side_effect=lambda *_args: json.dumps(rows)),
                  patch.object(monitor, "log")):
                def observe():
                    monitor.check()
                    summary = json.loads((state / "status.json").read_text())
                    self.assertEqual(summary["status"], "verified")
                    return summary["gitea"]

                write_receipt("receipt.json")
                self.assertEqual(observe()["status"], "not_configured")
                known_gitea = True
                self.assertEqual(observe()["status"], "daily_backup_missing")
                write_receipt("gitea-receipt.json")
                self.assertEqual(observe()["status"], "success_without_readable_snapshot")
                rows.append(snapshot("gitea-router"))
                self.assertEqual(observe()["verified_snapshot"], "b" * 12)
                write_receipt("gitea-receipt.json", "exit-code")
                self.assertEqual(observe()["status"], "last_attempt_failed")

    def test_receipts_use_independent_files_and_pair_same_invocation(self):
        with tempfile.TemporaryDirectory() as scratch, patch.object(monitor, "STATE", Path(scratch)), patch.object(monitor, "log"):
            with patch.dict(os.environ, INVOCATION_ID="a" * 32, SERVICE_RESULT="success", EXIT_STATUS="0"):
                monitor.invocation("backup-start", "files")
                monitor.invocation("backup-end", "gitea")
                self.assertEqual(monitor.read_receipt("gitea")["latest"]["result"], "missing-start-receipt")
                monitor.invocation("backup-start", "gitea")
                monitor.invocation("backup-end", "gitea")
                self.assertNotIn("last_success", monitor.read_receipt("files"))
                self.assertEqual(monitor.read_receipt("gitea")["last_success"]["result"], "success")


if __name__ == "__main__":
    unittest.main()
