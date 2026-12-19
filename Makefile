.PHONY: test

test:
	PYTHONPATH=backend/src python3 -m unittest discover -s tests/unit -v
