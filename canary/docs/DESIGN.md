# canary Architecture and Design

canary is the minimal tracked formal project bundled inside metaesque/metaxy
alongside core to serve as an isolated proving ground for coding harnesses,
unit-test runners, and static verifiers.

## 1. Layout and File Classification

- **Tracked Seed Files:** project.json, Makefile, .gitignore, data/seed.json,
  bin/canary_cli.py, lib/python/mxy/canary/{__init__,CanaryProbe}.py,
  tests/python/mxy/canary/TestCanaryProbe.py, and docs/{AGENTS,CHANGELOG,
  DECISIONS,DESIGN,CLI,INTERFACE,INVENTORY}.md.
- **Gitignored Artifacts:** Regenerable canary_bundle*.txt packs, Python
  __pycache__ bytecode, temporary *.tmp/*.bak files, and data/local/ scratch
  directories.
