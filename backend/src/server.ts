import { createApp } from './app';
import { CONFIG } from './config';

const app = createApp();

app.listen(CONFIG.port, () => {
  console.log(`[AIRTRACE-BACKEND] Listening on http://localhost:${CONFIG.port}`);
  console.log(`[AIRTRACE-BACKEND] Stellar Network: ${CONFIG.stellar.network} (${CONFIG.stellar.rpcUrl})`);
  console.log(`[AIRTRACE-BACKEND] Router: ${CONFIG.stellar.routerId}`);
  console.log(`[AIRTRACE-BACKEND] Groth16 Verifier (0x${CONFIG.stellar.risc0SelectorHex}): ${CONFIG.stellar.groth16VerifierId}`);
  console.log(`[AIRTRACE-BACKEND] Incident Registry: ${CONFIG.stellar.incidentRegistryId}`);
});
