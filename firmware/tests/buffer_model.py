"""Discrete-event policy model, NOT a hardware timing measurement."""
from collections import deque
for duration in (1, 5, 30, 120):
    q = deque()
    dropped = persisted = 0
    held = None
    ack_at = 0
    for second in range(86400):
        if held is not None and second >= ack_at:
            persisted += 1
            held = None
        if len(q) < 8:
            q.append(second)
        else:
            dropped += 1
        if held is None and q:
            held = q.popleft()
            ack_at = second + duration
        assert len(q) <= 8
        assert persisted + dropped + len(q) + (held is not None) == second + 1
    assert duration == 1 or dropped > 0
    print(f'PASS 24h model upload={duration}s persisted={persisted} dropped={dropped} retained={len(q)+(held is not None)}')
