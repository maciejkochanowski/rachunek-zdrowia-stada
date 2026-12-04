# rzs: Python reference implementation

Reference implementation of the model specified in `../spec/model-spec.json`, used to check the
JavaScript app (validation plan D4). No dependencies; tests need `pytest` and `hypothesis`.

```
pip install -e ".[test]"
pytest                                   # 400 examples per property
HYPOTHESIS_PROFILE=frozen pytest         # 10 000 examples per property, as frozen in the validation plan
python -m rzs.vectors --check            # stored cross-implementation vectors are current
```

Modules: `model` (v1.1 partial budget, ported from `src/model.js`), `ladder` (evidence boxes, bounds,
minimax regret), `prices` (seeded price risk), `amu` (treatment incidence), `programme` (cost per avoided
treatment day), `vectors` (shared test vectors).
