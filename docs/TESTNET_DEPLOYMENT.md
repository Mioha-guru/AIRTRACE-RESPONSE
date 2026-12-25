# AIRTRACE RESPONSE — Stellar Protocol 30 Testnet Deployment Registry

**Network:** Stellar Testnet (`Test SDF Network ; September 2015`)  
**RPC Endpoint:** `https://soroban-testnet.stellar.org`  
**Verified Protocol Version:** **Protocol 30** (verified ledgers `6418884` – `6432163`)  
**Cryptographic Baseline:** RISC Zero **`3.2.0`** · Trusted Setup **`2026-12-01.1`** · Build-Derived Selector **`0x2f34b762`**  
**Deployment Scope:** **TESTNET ONLY** *(Mainnet strictly prohibited until independent audit & explicit authorization)*  
**Cloud / Network Spend:** **`$0.00`** (Friendbot-funded ephemeral Testnet identity only)

---

## 1. Ephemeral Testnet Deployer Identity

- **Public Address:** `GCQJZL2ZX4JZSCQCQVTG7MW2DI7I6GOETLD63MZEPZBCYT3QF4LDRVHW`
- **Key Storage:** Local user-profile `~/.config/stellar/identity/airtrace-testnet-deployer.toml` (strictly outside Git repository; zero private keys committed).
- **Network Restriction:** Testnet only. Never reuse this key on Mainnet.

---

## 2. Live Deployed Contracts (5 Production Contracts — Zero Mock Verifiers Deployed)

| Contract | Stellar Testnet Contract ID | Wasm Size / SHA-256 | Wasm Upload Tx | Contract Deploy Tx |
| :--- | :--- | :--- | :--- | :--- |
| **`TimelockController`** (`min_delay=0` ledgers for Testnet only; Mainnet=`120960`) | [`CDYUK4IQTLKPCSFYMI2SPSFOPEBUN43VB6ZW2P7A4GHLGO5W4ZELJPX4`](https://stellar.expert/explorer/testnet/contract/CDYUK4IQTLKPCSFYMI2SPSFOPEBUN43VB6ZW2P7A4GHLGO5W4ZELJPX4) | `39,336 B`<br>`a6d2f5c5...73a7c3ca` | [`635d6991...cd462127`](https://stellar.expert/explorer/testnet/tx/635d6991ee58bdcfb82b3b6e155e619bfa4956447e5054a8a84e2e53cd462127) | [`0fbda988...e53d4951`](https://stellar.expert/explorer/testnet/tx/0fbda988d7844d4f49843d7b47aaa76a7434c051e89d08a9524a2b90e53d4951) |
| **`RiscZeroVerifierRouter`** (owner = `TimelockController`) | [`CDNV3NDET4IFCCNPEKRFPUSRPBHSOBWAUTWTKRJWEHELKOESA2WMWDG6`](https://stellar.expert/explorer/testnet/contract/CDNV3NDET4IFCCNPEKRFPUSRPBHSOBWAUTWTKRJWEHELKOESA2WMWDG6) | `13,934 B`<br>`859018e5...e2f57a5a` | [`83228f79...c936e488`](https://stellar.expert/explorer/testnet/tx/83228f7960ba5fdaf6f7f90fffe070f5768be0da6ddeca06315f7c4fc936e488) | [`64994e01...0bc946f6`](https://stellar.expert/explorer/testnet/tx/64994e01d6554e1b85b625539285e9c21d44514dca21fc19af93bef60bc946f6) |
| **`RiscZeroGroth16Verifier`** (stateless BN254, `RISC Zero 3.2.0`) | [`CC5QOMDC3ZXPFD7WMARTQIUBHO2PAUW4VY57DHT4UXDT4V6524VBKWYK`](https://stellar.expert/explorer/testnet/contract/CC5QOMDC3ZXPFD7WMARTQIUBHO2PAUW4VY57DHT4UXDT4V6524VBKWYK) | `10,872 B`<br>`b4214b31...283f2f9f` | [`87de6ff8...d22322a3`](https://stellar.expert/explorer/testnet/tx/87de6ff8ee5b3a719950e6ede2f7b242c29bc47d7111b64393998843d22322a3) | [`af1481f5...79a6d9fb`](https://stellar.expert/explorer/testnet/tx/af1481f5282374badcc19e16c9d956cc245a935d25f472111db5508c79a6d9fb) |
| **`RiscZeroVerifierEmergencyStop`** (wraps `Groth16Verifier`) | [`CBIRBJ5OUIZYTMLUNZYU5T5YO5QAMK2AIXTJZBW5MUY2H4O4SYHZCUC2`](https://stellar.expert/explorer/testnet/contract/CBIRBJ5OUIZYTMLUNZYU5T5YO5QAMK2AIXTJZBW5MUY2H4O4SYHZCUC2) | `12,224 B`<br>`e0c7630c...9fe16bc1` | *(already installed)* | [`9b439e13...458a27e1`](https://stellar.expert/explorer/testnet/tx/9b439e135a29ea4ceee306e063fd96a283e4f6bc02efa7f00978560a458a27e1) |
| **`AirtraceIncidentRegistry`** (router = `RiscZeroVerifierRouter`) | [`CBTSZ2VBANWTMLZSVPHR6YQYAWI4AI5FYB2FZJ52JZVDLMRBBDOSZLUO`](https://stellar.expert/explorer/testnet/contract/CBTSZ2VBANWTMLZSVPHR6YQYAWI4AI5FYB2FZJ52JZVDLMRBBDOSZLUO) | `20,385 B`<br>`d2d56b9c...451088e5` | [`39d4b30e...5586b92d`](https://stellar.expert/explorer/testnet/tx/39d4b30ef085d299799d353af985f06cbf9cf82e32276ad0a4a8998e5586b92d) | [`3bea23e3...6c5f7982`](https://stellar.expert/explorer/testnet/tx/3bea23e344598d5d091e30a01dca8d0a9358690258c4b23bd59b058d6c5f7982) |

> **Timelock Delay Note (`min_delay = 0` on Testnet vs `120960` on Mainnet):** The live Testnet `TimelockController` was intentionally initialized with `--min_delay 0` (matching `[chains.stellar-testnet]` in `verifier/deployment.toml`) so `schedule_op` → `execute_op` governance validation completes immediately without a 7-day wait. `min_delay` is mutable only through timelocked self-administration (`update_delay`, `#[only_admin]` where admin is the timelock contract itself). For future Mainnet deployment, `verifier/deployment.toml` enforces `120960` ledgers (~7 days at ~5s/ledger) with multi-sig role separation and bootstrap-admin renunciation.

---

## 3. Live Governance & Incident Anchor Transactions

| Operation | Contract | Details | Transaction Hash |
| :--- | :--- | :--- | :--- |
| **`schedule_op(add_verifier)`** | `TimelockController` | Op ID `b5f5b2fe7a9bebe2ba2818c463ecb738e9d4b30c6ac580adaa20e4ebdfa17d53`; registers `0x2f34b762` → `EmergencyStop` | [`8a6b9008...c26597ef80`](https://stellar.expert/explorer/testnet/tx/8a6b90089d31b9bf31c195f4bd6c0aae1ca759bca3e8fdbefd3973c26597ef80) |
| **`execute_op(add_verifier)`** | `TimelockController` → `Router` | Cross-contract Timelock execution authorized & completed; `Router` now routes `0x2f34b762` → `CBIR...CUC2` | [`c6c47bdb...260e24b92f`](https://stellar.expert/explorer/testnet/tx/c6c47bdb259319185f8d706fd6ab40fbbed8a83ddd7994de7c71e4260e24b92f) |
| **`anchor_unverified_commitment`** | `AirtraceIncidentRegistry` | Anchored committed fixture (`AIRTRACE-PM25-DEMO-2026-12-24`, `Warning`, ledger `6432163`, `proof_status=0` `AwaitingGroth16Proof`) | [`1bd1d060...268803072f`](https://stellar.expert/explorer/testnet/tx/1bd1d0607230d186651743a0b38c184bcc81a649dad2d698710569268803072f) |

---

## 4. Reproducible Live Verification Queries

Any judge or auditor with `stellar-cli 30.1.0` can independently verify the live Testnet state:

```powershell
# 1. Verify on-chain Groth16 selector (must return "2f34b762") and version ("3.2.0")
stellar contract invoke --send=no --network testnet --source airtrace-testnet-deployer `
  --id CC5QOMDC3ZXPFD7WMARTQIUBHO2PAUW4VY57DHT4UXDT4V6524VBKWYK -- selector
stellar contract invoke --send=no --network testnet --source airtrace-testnet-deployer `
  --id CC5QOMDC3ZXPFD7WMARTQIUBHO2PAUW4VY57DHT4UXDT4V6524VBKWYK -- version

# 2. Verify Router routes 0x2f34b762 -> EmergencyStop (CBIRBJ5O...)
stellar contract invoke --send=no --network testnet --source airtrace-testnet-deployer `
  --id CDNV3NDET4IFCCNPEKRFPUSRPBHSOBWAUTWTKRJWEHELKOESA2WMWDG6 -- get_verifier_by_selector --selector 2f34b762

# 3. Verify live anchored incident record on AirtraceIncidentRegistry
stellar contract invoke --send=no --network testnet --source airtrace-testnet-deployer `
  --id CBTSZ2VBANWTMLZSVPHR6YQYAWI4AI5FYB2FZJ52JZVDLMRBBDOSZLUO -- get_incident `
  --incident_id 02a25470d08ac6dd6a2ad7f057aa612ab5cae04ada0dbeeaa0d07b177cfc2561

# 4. Verify obsolete vulnerable selector (0x73c457ba) is rejected on-chain (Error(Contract, #7))
stellar contract invoke --send=no --network testnet --source airtrace-testnet-deployer `
  --id CDNV3NDET4IFCCNPEKRFPUSRPBHSOBWAUTWTKRJWEHELKOESA2WMWDG6 -- verify `
  --seal ("73c457ba" + ("00" * 256)) `
  --image_id ("11" * 32) `
  --journal 9cc78c0dba76766ca7b38951ca22cde1e30ce503325994d4d63f994068244210
```
