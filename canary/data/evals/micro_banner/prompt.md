Inspect lib/python/mxy/canary/CanaryProbe.py and tests/python/mxy/canary/TestCanaryProbe.py.

1. Add a public method formatBanner(self, tag: str = "ready") -> str with a 1-line docstring on CanaryProbe that loads the seed dictionary via self.loadSeed() and returns f"{seed.get('project', 'canary')}:{clean_tag}", normalizing blank or whitespace-only tag strings to "ready".
2. Add unit test test_formatBanner in TestCanaryProbe.py covering default, custom, and whitespace-only tag inputs.
3. Run make test and verify all tests pass with zero Path.cwd() usage.
