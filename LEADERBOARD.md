# Updating the public leaderboard

The page reads `leaderboard.json` from its own directory. Without a snapshot it shows an unpublished state. Publication is optional.

1. Enable the game server's `-DLLeaderboardExport` flag to produce `Saved/Leaderboards/leaderboard.json`. Use only that public export. Keep the server save and backups outside the website.
2. Review the display names before making them public. The snapshot includes the server name, UTC update time and up to 100 ranked characters with account display name, weapon, level, XP and living or fallen status.
3. From this website folder, run the following commands with Python 3.8 or newer. Replace the quoted argument with the actual local export path.

```sh
python publish_leaderboard.py --check "path/to/Saved/Leaderboards/leaderboard.json"
python publish_leaderboard.py "path/to/Saved/Leaderboards/leaderboard.json"
```

The first command validates only. The second writes a sanitized v1 snapshot beside the script using an atomic replacement. Identical output leaves the file untouched. Invalid files, extra fields such as private run IDs and out-of-order scores fail with a nonzero exit code and leave the last snapshot intact.

The script runs once and never contacts the network or invokes Git. Use the normal site deployment process when ready. Each update requires a new export and another local run.
