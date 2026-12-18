"""Reference implementation of Rachunek zdrowia stada (pig herd-health partial budget,
robustness ladder with minimax regret, price risk, antimicrobial-use indicator)."""
from . import amu, ladder, model, prices, programme, spec

__version__ = "2.3.0.dev0"
__all__ = ["amu", "ladder", "model", "prices", "programme", "spec", "__version__"]
