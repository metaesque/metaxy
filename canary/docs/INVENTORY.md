# WORKSPACE INVENTORY: projects
Scope: canary | Listed Files: 20 (22.3K)

## canary (3 files, 2.1K)
- .gitignore | 844B 62L
- Makefile | 1.1K 28L
- project.json | 232B 12L | json:dict(schema_version,name,version,+4)

## canary/bin (1 files, 2.1K)
- canary_cli.py | 2.1K 74L | cli; fn:buildParser,runCli,main

## canary/data (1 files, 143B)
- seed.json | 143B 10L | json:dict(schema_version,project,status,+1)

## canary/data/evals/batch_journal (3 files, 6.3K)
- case.json | 501B 15L | json:dict(id,tier,project,+3)
- contract.py | 3.0K 83L | cli; fn:verifyContract
- prompt.md | 2.8K 13L

## canary/data/evals/micro_banner (3 files, 1.7K)
- case.json | 288B 11L | json:dict(id,tier,project,+3)
- contract.py | 940B 28L | cli; fn:verifyContract
- prompt.md | 560B 5L

## canary/docs (6 files, 5.1K)
- AGENTS.md | 1015B 17L
- CHANGELOG.md | 262B 7L
- CLI.md | 1.3K 25L
- DECISIONS.md | 720B 15L
- DESIGN.md | 702B 15L
- INTERFACE.md | 1.2K 22L

## canary/lib/python/mxy/canary (2 files, 2.0K)
- __init__.py | 226B 7L
- CanaryProbe.py | 1.8K 49L | ✓test; cls:CanaryProbe(4m:projectRoot,seedPath,loadSeed,evaluatePing)

## canary/tests/python/mxy/canary (1 files, 2.7K)
- TestCanaryProbe.py | 2.7K 71L | cli; cls:TestCanaryProbe(5m)
