# Third-Party Open-Source Notices & Attribution

AIRTRACE RESPONSE (`Copyright 2026 Mioha-guru (AIRTRACE RESPONSE)`) is licensed
under the **Apache License, Version 2.0** (see [LICENSE](LICENSE) and
[NOTICE](NOTICE)).

In full compliance with upstream open-source licenses, AIRTRACE RESPONSE
preserves all original copyrights, licenses, and modification notices for the
following third-party components used or adapted in this repository:

---

## 1. NethermindEth / `stellar-risc0-verifier`

- **Upstream Repository:** https://github.com/NethermindEth/stellar-risc0-verifier
- **License:** Apache License 2.0 ([verifier/LICENSE](verifier/LICENSE))
- **Location in Repository:** `verifier/` (adapted verifier contracts; `verifier/contracts/incident-registry/` is original AIRTRACE RESPONSE application code licensed under Apache-2.0)
- **Attribution & Documented Deviations:** Preserved in [verifier/UPSTREAM_NOTICE.md](verifier/UPSTREAM_NOTICE.md) and detailed in [docs/VERIFIER_ADAPTATION.md](docs/VERIFIER_ADAPTATION.md), including:
  - Upgrade of Groth16 verifier parameters to RISC Zero `3.2.0` (`2026-12-01.1`, compile-time derived selector `0x2f34b762`).
  - Addition of `cargo:rerun-if-changed=parameters.json` in `verifier/contracts/groth16-verifier/build.rs`.
  - Compatibility adaptations for `soroban-sdk 30.1.0` and OpenZeppelin Stellar `TimelockController` without weakening authorization or governance checks.

## 2. RISC Zero (`risc0/risc0` & `risc0/risc0-ethereum`)

- **Upstream Repositories:** https://github.com/risc0/risc0 · https://github.com/risc0/risc0-ethereum
- **License:** Apache License 2.0
- **Pinned Components:** `risc0-zkvm 3.2.0`, `risc0-build 3.0.8`, `risc0-groth16 3.0.7` (Rust) / `0.3.0` (`rzup`), `cargo-risczero 3.2.0`, `r0vm 3.2.0`, trusted setup `2026-12-01.1`.

## 3. OpenZeppelin Stellar Contracts (`OpenZeppelin/stellar-contracts`)

- **Upstream Repository:** https://github.com/OpenZeppelin/stellar-contracts
- **License:** MIT License
- **Usage:** Governance primitives (`TimelockController`, `Ownable`, `Pausable`) integrated into the Stellar Soroban verifier router and emergency stop stack.

## 4. Stellar Soroban SDK & CLI (`stellar/rs-soroban-sdk`, `stellar/stellar-cli`)

- **Upstream Repositories:** https://github.com/stellar/rs-soroban-sdk · https://github.com/stellar/stellar-cli
- **License:** Apache License 2.0
- **Pinned Versions:** `soroban-sdk 30.1.0`, `stellar-cli 30.1.0` (Stellar Protocol 30, `wasm32v1-none`).

## 5. Standard Rust, Node.js, and React Dependencies

All transitive Cargo (`Cargo.lock`) and npm (`package-lock.json`) dependencies
remain governed by their respective open-source licenses (MIT, Apache-2.0,
BSD-3-Clause, ISC) as declared in their package manifests.
