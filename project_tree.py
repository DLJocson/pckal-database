"""Print the current project directory structure to the console and a text file."""

import os
import sys

IGNORE_DIRS = {
    ".git",
    "node_modules",
    "__pycache__",
    ".venv",
    "venv",
    "env",
    ".idea",
    ".vscode",
    "dist",
    "build",
    ".next",
    "target",
}

IGNORE_FILES = {".DS_Store", "Thumbs.db"}


def print_tree(root: str, prefix: str = "", current: str = "", file=None) -> None:
    write = (lambda s: file.write(s + "\n")) if file else print
    path = os.path.join(root, current) if current else root
    try:
        entries = sorted(os.listdir(path))
    except (PermissionError, FileNotFoundError):
        return

    dirs = [e for e in entries if os.path.isdir(os.path.join(path, e)) and e not in IGNORE_DIRS]
    files = [e for e in entries if os.path.isfile(os.path.join(path, e)) and e not in IGNORE_FILES]
    children = dirs + files

    for i, name in enumerate(children):
        is_last = i == len(children) - 1
        connector = "└── " if is_last else "├── "
        write(f"{prefix}{connector}{name}")
        if os.path.isdir(os.path.join(path, name)):
            extension = "    " if is_last else "│   "
            print_tree(root, prefix + extension, os.path.join(current, name) if current else name, file=file)


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    root = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.getcwd()
    output_file = sys.argv[2] if len(sys.argv) > 2 else "project_structure.txt"

    import io

    buffer = io.StringIO()
    buffer.write(root + "\n")
    print_tree(root, file=buffer)

    tree = buffer.getvalue()
    with open(output_file, "w", encoding="utf-8") as f:
        f.write(tree)
    print(tree, end="")
    print(f"\nSaved to {os.path.abspath(output_file)}")


if __name__ == "__main__":
    main()
