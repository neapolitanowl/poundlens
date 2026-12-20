.PHONY: test verify serve
test:
	PYTHONPATH=backend/src python3 -m unittest discover -s tests/unit -b
	PYTHONPATH=backend/src python3 -m unittest discover -s tests/integration -b
	node --test tests/web/*.test.mjs
verify:
	PYTHONPATH=backend/src python3 -m poundlens.release.verify apps/web/data
serve:
	bash scripts/serve.sh
