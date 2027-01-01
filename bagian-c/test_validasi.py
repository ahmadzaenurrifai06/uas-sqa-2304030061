import pytest
from validasi import validasi_username

@pytest.mark.parametrize("n, hasil", [
    (4, False),
    (5, True),
    (10, True),
    (15, True),
    (16, False),
])
def test_batas(n, hasil):
    assert validasi_username("a" * n) == hasil