# Notifications deferred

The mandatory scope revision removes all notification automation from this phase. There is no Twilio, Resend, delivery worker, callback, automated SOS, cardiac alarm policy or alert simulation. Six legacy function names are retained only as HTTP410 tombstones. Follow SECURITY_REVIEW.md to retire previously deployed functions; source removal alone cannot disable them remotely.

Emergency contacts and direct `tel:` calls remain, including112 in India. Contacts are **not automatically notified**. For urgent help, contact emergency services directly and do not wait for model output. Historical database alert/doctor structures are retained without active delivery paths. Future clinically meaningful automation needs separate design and validation.
