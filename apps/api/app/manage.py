"""Idempotent local database initialization and demo seeding: python -m app.manage."""
import argparse
from app.config import Settings
from app.store import Store


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["init", "seed"], default="seed", nargs="?")
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()
    store = Store(Settings().database_url)
    if args.command == "seed":
        print("Simulated demo factory:", store.load_demo(args.seed))
    else:
        print("SQLite schema initialized (versions 1 and 2; existing factory records preserved)")


if __name__ == "__main__":
    main()

