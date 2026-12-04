"""Reference implementation of Rachunek zdrowia stada (pig herd-health partial budget,
robustness ladder with minimax regret, price risk, antimicrobial-use indicator)."""
from . import amu, ladder, model, prices, programme, spec

__version__ = "2.0.0"
__all__ = ["amu", "ladder", "model", "prices", "programme", "spec", "__version__"]
