# WORKSPACE INVENTORY: projects
Scope: canary | Listed Files: 14 (13.3K)

## canary (3 files, 1.5K)
- .gitignore | 844B 62L
- Makefile | 487B 14L
- project.json | 232B 12L | json:dict(schema_version,name,version,+4)

## canary/bin (1 files, 2.1K)
- canary_cli.py | 2.1K 74L | cli; fn:buildParser,runCli,main

## canary/data (1 files, 143B)
- seed.json | 143B 10L | json:dict(schema_version,project,status,+1)

## canary/docs (6 files, 4.8K)
- AGENTS.md | 1015B 17L
- CHANGELOG.md | 262B 7L
- CLI.md | 919B 21L
- DECISIONS.md | 720B 15L
- DESIGN.md | 702B 15L
- INTERFACE.md | 1.2K 22L

## canary/lib/python/mxy/canary (2 files, 2.0K)
- __init__.py | 226B 7L
- CanaryProbe.py | 1.8K 49L | ✓test; cls:CanaryProbe(4m:projectRoot,seedPath,loadSeed,evaluatePing)

## canary/tests/python/mxy/canary (1 files, 2.7K)
- TestCanaryProbe.py | 2.7K 71L | cli; cls:TestCanaryProbe(5m)
