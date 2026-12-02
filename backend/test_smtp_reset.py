import os
import re
import socket
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
import json


class LocalSMTPServer:
    """Minimal RFC-compliant local SMTP server for end-to-end email delivery testing."""

    def __init__(self):
        self.sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        self.sock.bind(("127.0.0.1", 0))
        self.sock.listen(5)
        self.port = self.sock.getsockname()[1]
        self.messages = []
        self._stop = False
        self._thread = threading.Thread(target=self._serve, daemon=True)
        self._thread.start()

    def _serve(self):
        while not self._stop:
            try:
                self.sock.settimeout(0.5)
                conn, _ = self.sock.accept()
            except socket.timeout:
                continue
            except OSError:
                break
            self._handle_client(conn)

    def _handle_client(self, conn: socket.socket):
        with conn:
            conn.sendall(b"220 127.0.0.1 Meridian Test SMTP\r\n")
            buf = b""
            in_data = False
            data_lines = []
            while True:
                chunk = conn.recv(4096)
                if not chunk:
                    break
                buf += chunk
                while b"\r\n" in buf:
                    line_bytes, buf = buf.split(b"\r\n", 1)
                    line = line_bytes.decode("utf-8", errors="replace")
                    if in_data:
                        if line == ".":
                            in_data = False
                            self.messages.append("\r\n".join(data_lines))
                            data_lines = []
                            conn.sendall(b"250 OK queued\r\n")
                        else:
                            data_lines.append(line)
                        continue

                    upper = line.upper()
                    if upper.startswith("EHLO") or upper.startswith("HELO"):
                        conn.sendall(b"250-127.0.0.1\r\n250 AUTH PLAIN LOGIN\r\n")
                    elif upper.startswith("AUTH PLAIN"):
                        conn.sendall(b"235 Authentication successful\r\n")
                    elif upper.startswith("AUTH LOGIN"):
                        conn.sendall(b"334 VXNlcm5hbWU6\r\n")
                    elif upper.startswith("MAIL FROM") or upper.startswith("RCPT TO"):
                        conn.sendall(b"250 OK\r\n")
                    elif upper == "DATA":
                        in_data = True
                        conn.sendall(b"354 End data with <CR><LF>.<CR><LF>\r\n")
                    elif upper == "QUIT":
                        conn.sendall(b"221 Bye\r\n")
                        return
                    else:
                        # AUTH LOGIN username/password base64 lines
                        if upper.endswith("="):
                            conn.sendall(b"334 UGFzc3dvcmQ6\r\n")
                        else:
                            conn.sendall(b"235 Authentication successful\r\n")

    def close(self):
        self._stop = True
        self.sock.close()


def http_json(url: str, payload=None):
    headers = {"Content-Type": "application/json"}
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(url, data=data, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as err:
        return err.code, json.loads(err.read().decode("utf-8"))


def main():
    smtp = LocalSMTPServer()
    env = os.environ.copy()
    env.update(
        {
            "SMTP_HOST": "127.0.0.1",
            "SMTP_PORT": str(smtp.port),
            "SMTP_USERNAME": "mailer@meridianbank.io",
            "SMTP_PASSWORD": "test-smtp-password",
            "SMTP_FROM_EMAIL": "Meridian Digital Bank <no-reply@meridianbank.io>",
            "SMTP_USE_SSL": "false",
            "SMTP_USE_STARTTLS": "false",
        }
    )

    backend_dir = os.path.dirname(os.path.abspath(__file__))
    proc = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", "8099"],
        cwd=backend_dir,
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )

    try:
        base = "http://127.0.0.1:8099"
        for _ in range(30):
            try:
                code, body = http_json(f"{base}/api/health")
                if code == 200:
                    break
            except Exception:
                time.sleep(0.3)
        else:
            raise RuntimeError("Uvicorn test server failed to start")

        assert body["smtp_configured"] is True, f"Expected smtp_configured=True, got {body}"
        print("1. /api/health confirmed smtp_configured=True")

        # Request password reset
        code, res = http_json(
            f"{base}/api/auth/password-reset/request",
            {"email": "alex.mercer@meridianbank.io"},
        )
        assert code == 200, f"Reset request failed: {code} {res}"
        assert len(smtp.messages) == 1, f"Expected 1 SMTP email, got {len(smtp.messages)}"
        raw_email = smtp.messages[0]
        print("2. Real SMTP email received by local SMTP server")

        # Extract reset_token from email body (handles quoted-printable soft line breaks if any)
        normalized = raw_email.replace("=\r\n", "").replace("=\n", "")
        match = re.search(r"reset_token=([A-Za-z0-9_\-]+)", normalized)
        assert match, f"Could not find reset_token in email:\n{raw_email}"
        reset_token = match.group(1)
        print("3. Extracted reset_token from SMTP email:", reset_token[:10] + "...")

        # Complete password reset
        new_pw = "NewMeridian2026!"
        code, res = http_json(
            f"{base}/api/auth/password-reset/complete",
            {"token": reset_token, "new_password": new_pw},
        )
        assert code == 200, f"Reset complete failed: {code} {res}"
        print("4. Password reset completed:", res["message"])

        # Old password must fail
        code, _ = http_json(
            f"{base}/api/auth/login",
            {"email": "alex.mercer@meridianbank.io", "password": "Meridian2026!"},
        )
        assert code == 401, f"Expected old password to fail with 401, got {code}"

        # New password must succeed
        code, login_res = http_json(
            f"{base}/api/auth/login",
            {"email": "alex.mercer@meridianbank.io", "password": new_pw},
        )
        assert code == 200 and "access_token" in login_res, f"New password login failed: {code} {login_res}"
        print("5. Login with new password succeeded; old password rejected")

        # Token reuse must fail
        code, _ = http_json(
            f"{base}/api/auth/password-reset/complete",
            {"token": reset_token, "new_password": "AnotherPassword123!"},
        )
        assert code == 400, f"Expected reused token to fail with 400, got {code}"
        print("6. Token reuse properly rejected (400)")

        # Restore original password for Alex Mercer so client login stays consistent
        code, _ = http_json(
            f"{base}/api/auth/password-reset/request",
            {"email": "alex.mercer@meridianbank.io"},
        )
        assert code == 200 and len(smtp.messages) == 2
        norm2 = smtp.messages[1].replace("=\r\n", "").replace("=\n", "")
        tok2 = re.search(r"reset_token=([A-Za-z0-9_\-]+)", norm2).group(1)
        code, _ = http_json(
            f"{base}/api/auth/password-reset/complete",
            {"token": tok2, "new_password": "Meridian2026!"},
        )
        assert code == 200
        print("7. Restored Alex Mercer password to Meridian2026!")
        print("ALL SMTP & PASSWORD RESET TESTS PASSED!")
    finally:
        proc.terminate()
        proc.wait(timeout=5)
        smtp.close()


if __name__ == "__main__":
    main()
