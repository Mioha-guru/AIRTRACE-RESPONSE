import path from 'path';
import os from 'os';

export interface DeployedContractsConfig {
  network: 'testnet';
  rpcUrl: string;
  explorerBaseUrl: string;
  deployerPublicAddress: string;
  stellarIdentity: string;
  risc0Version: string;
  risc0TrustedSetup: string;
  risc0SelectorHex: string;
  timelockId: string;
  routerId: string;
  groth16VerifierId: string;
  emergencyStopId: string;
  incidentRegistryId: string;
}

const repoRoot = path.resolve(__dirname, '..', '..');
const cargoBin = path.join(os.homedir(), '.cargo', 'bin');

export const CONFIG = {
  port: Number(process.env.PORT ?? 4000),
  repoRoot,
  evalBinaryPath:
    process.env.AIRTRACE_EVAL_BIN ??
    path.join(
      repoRoot,
      'prover',
      'target',
      'release',
      process.platform === 'win32' ? 'airtrace-eval.exe' : 'airtrace-eval'
    ),
  stellarBinPath:
    process.env.STELLAR_CLI_BIN ??
    path.join(cargoBin, process.platform === 'win32' ? 'stellar.exe' : 'stellar'),
  storePath:
    process.env.AIRTRACE_STORE_PATH ??
    path.join(repoRoot, 'backend', 'data', 'store.json'),
  stellar: {
    network: 'testnet' as const,
    rpcUrl: process.env.STELLAR_RPC_URL ?? 'https://soroban-testnet.stellar.org',
    explorerBaseUrl: 'https://stellar.expert/explorer/testnet',
    deployerPublicAddress:
      process.env.STELLAR_DEPLOYER_ADDRESS ??
      'GCQJZL2ZX4JZSCQCQVTG7MW2DI7I6GOETLD63MZEPZBCYT3QF4LDRVHW',
    stellarIdentity:
      process.env.STELLAR_IDENTITY ?? 'airtrace-testnet-deployer',
    risc0Version: '3.2.0',
    risc0TrustedSetup: '2026-12-01.1',
    risc0SelectorHex: '2f34b762',
    timelockId:
      process.env.TIMELOCK_CONTRACT_ID ??
      'CDYUK4IQTLKPCSFYMI2SPSFOPEBUN43VB6ZW2P7A4GHLGO5W4ZELJPX4',
    routerId:
      process.env.ROUTER_CONTRACT_ID ??
      'CDNV3NDET4IFCCNPEKRFPUSRPBHSOBWAUTWTKRJWEHELKOESA2WMWDG6',
    groth16VerifierId:
      process.env.GROTH16_VERIFIER_CONTRACT_ID ??
      'CC5QOMDC3ZXPFD7WMARTQIUBHO2PAUW4VY57DHT4UXDT4V6524VBKWYK',
    emergencyStopId:
      process.env.EMERGENCY_STOP_CONTRACT_ID ??
      'CBIRBJ5OUIZYTMLUNZYU5T5YO5QAMK2AIXTJZBW5MUY2H4O4SYHZCUC2',
    incidentRegistryId:
      process.env.INCIDENT_REGISTRY_CONTRACT_ID ??
      'CBTSZ2VBANWTMLZSVPHR6YQYAWI4AI5FYB2FZJ52JZVDLMRBBDOSZLUO',
  } satisfies DeployedContractsConfig,
};
