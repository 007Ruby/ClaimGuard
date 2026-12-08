"""An in-memory IMAP server for tests. It answers only the commands mail_sync uses."""
import imaplib


class FakeImap:
    def __init__(self, folders=None, sent_name="[Gmail]/Sent Mail", password="app-password"):
        self.folders = folders or {"INBOX": {}, sent_name: {}}
        self.sent_name = sent_name
        self.uidvalidity = {name: 1 for name in self.folders}
        self.password = password
        self.selected = None
        self.calls = []

    def login(self, username, password):
        if password != self.password:
            raise imaplib.IMAP4.error("[AUTHENTICATIONFAILED] Invalid credentials")

    def add(self, folder, uid, raw):
        self.folders[folder][uid] = raw

    def list(self):
        lines = [b'(\\HasNoChildren) "/" "INBOX"']
        lines += [f'(\\HasNoChildren \\Sent) "/" "{self.sent_name}"'.encode()]
        return "OK", lines

    def select(self, name, readonly=False):
        self.calls.append(("select", name, readonly))
        self.selected = name.strip('"')
        return ("OK", [b"1"]) if self.selected in self.folders else ("NO", [b"No such folder"])

    def response(self, code):
        return code, [str(self.uidvalidity[self.selected]).encode()]

    def uid(self, command, *args):
        self.calls.append(("uid", command) + args)
        messages = self.folders[self.selected]
        if command == "SEARCH" and args[1] == "SINCE":
            found = sorted(messages)
        elif command == "SEARCH":
            first = int(args[2].split(":")[0])
            # Like a real server, "n:*" always includes the newest message.
            found = sorted(u for u in messages if u >= first) or sorted(messages)[-1:]
        else:
            uid = int(args[0])
            return "OK", [(f"1 (UID {uid} BODY[] {{1}}".encode(), messages[uid]), b")"]
        return "OK", [" ".join(str(u) for u in found).encode()]

    def logout(self):
        pass
