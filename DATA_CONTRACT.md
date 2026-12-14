# EvidenceBridge read-only data contract v1

Local proof of concept; not a new interoperability standard or W3C-conformant RDF implementation.

A record declares publisher, HTTPS source, indicator, geography, period, unit, method, revision, value, and baseline (required for temperature anomalies). Mark synthetic fixtures explicitly. A published alternative reference repeats indicator, geography, period, unit, method, revision, and source exactly; it also declares baseline, finite numeric value, kind=published_estimate, and approximate (boolean). Duplicate baseline labels within a source are unusable. Only global_surface_temperature_anomaly has alternate-reference handling in v1. There is no automatic conversion or discovery.

Direct comparison preserves the existing comparable/incompatible/unverified states. An independent alignment field can show reference_aligned or unavailable. A matching reference is descriptive only and never authorizes subtraction. The v1 receipt includes declared input snapshots, direct conclusion, sources and alignment. The UI and local-only get_comparison action read the same result. Copy completed JSON from Machine-readable receipt and run node replay-receipt.mjs receipt.json. Replay verifies deterministic consistency with supplied inputs, not factual correctness, provenance, timestamps, or authenticity; editing both inputs and result may pass. Test records are manually transcribed report facts from NASA and NOAA releases of Jan 10 2025, not live endpoints; attribution does not prove independence.

Run node --test compare.test.mjs climate.test.mjs reference-evidence.test.mjs. Test fixtures are controlled regression examples, not a statistical benchmark or independent held-out real datasets.
